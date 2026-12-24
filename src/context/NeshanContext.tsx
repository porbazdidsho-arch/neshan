import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createSeedState } from '../data/seed';
import { computeAllTalentRankings } from '../engine/scoring';
import {
  AuditLogEntry,
  IdentityVaultRecord,
  MenuId,
  NeshanState,
  RoleId,
  RolePermissionConfig,
  RuleVersion,
  TalentRankingSummary,
} from '../types';

const STORAGE_KEY = 'neshan_platform_state_v1';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info' | 'warning';
}

interface NeshanContextValue {
  state: NeshanState;
  isHydrated: boolean;
  activeRole: RoleId;
  activeRoleConfig: RolePermissionConfig;
  setActiveRole: (role: RoleId) => void;
  activeMenu: MenuId;
  setActiveMenu: (menu: MenuId) => void;
  selectedTalentCode: string | null;
  setSelectedTalentCode: (code: string | null) => void;
  openTalentDossier: (code: string) => void;
  selectedReferrerCode: string | null;
  setSelectedReferrerCode: (code: string | null) => void;
  openReferrerDossier: (code: string) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  rankings: Record<string, TalentRankingSummary>;
  activeRuleVersion: RuleVersion;
  canSeeRealPII: boolean;
  getIdentityByUid: (personUid: string) => IdentityVaultRecord | undefined;
  getIdentityByCode: (code: string) => IdentityVaultRecord | undefined;
  getDisplayNameForCode: (code: string) => string;
  updateState: (
    updater: (prev: NeshanState) => NeshanState,
    audit?: Omit<AuditLogEntry, 'id' | 'timestamp' | 'actorRole' | 'actorName'>
  ) => void;
  appendAudit: (audit: Omit<AuditLogEntry, 'id' | 'timestamp' | 'actorRole' | 'actorName'>) => void;
  resetDemoData: () => Promise<void>;
  restoreFullState: (newState: NeshanState) => void;
  toasts: ToastItem[];
  notify: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
  currentActorName: string;
}

const NeshanContext = createContext<NeshanContextValue | null>(null);

function loadInitialLocal(): NeshanState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as NeshanState;
      if (parsed && Array.isArray(parsed.talents) && Array.isArray(parsed.referrers)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  return createSeedState();
}

export const NeshanProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<NeshanState>(() => loadInitialLocal());
  const [isHydrated, setIsHydrated] = useState(false);
  const [activeRole, setActiveRoleRaw] = useState<RoleId>('super_admin');
  const [activeMenu, setActiveMenuRaw] = useState<MenuId>('dashboard');
  const [selectedTalentCode, setSelectedTalentCode] = useState<string | null>(null);
  const [selectedReferrerCode, setSelectedReferrerCode] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const syncTimer = useRef<number | null>(null);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'success') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Hydrate from Express backend on mount
  useEffect(() => {
    let active = true;
    fetch('/api/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((serverData: NeshanState | null) => {
        if (!active) return;
        if (serverData && Array.isArray(serverData.talents) && Array.isArray(serverData.referrers)) {
          setState(serverData);
          try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(serverData));
          } catch {
            // ignore storage quota
          }
        }
      })
      .catch(() => {
        // Offline / localStorage fallback stays active
      })
      .finally(() => {
        if (active) setIsHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const persistState = useCallback((next: NeshanState) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
    if (syncTimer.current) {
      window.clearTimeout(syncTimer.current);
    }
    syncTimer.current = window.setTimeout(() => {
      fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      }).catch(() => {
        // localStorage already persisted
      });
    }, 220);
  }, []);

  const activeRoleConfig = useMemo<RolePermissionConfig>(() => {
    return state.rolePermissions[activeRole] ?? state.rolePermissions.super_admin;
  }, [state.rolePermissions, activeRole]);

  const currentActorName = useMemo(() => {
    const user = state.users.find((u) => u.role === activeRole);
    return user ? `${user.displayName} (${activeRoleConfig.label})` : activeRoleConfig.label;
  }, [state.users, activeRole, activeRoleConfig.label]);

  const updateState = useCallback(
    (
      updater: (prev: NeshanState) => NeshanState,
      audit?: Omit<AuditLogEntry, 'id' | 'timestamp' | 'actorRole' | 'actorName'>
    ) => {
      setState((prev) => {
        let next = updater(prev);
        if (audit) {
          const entry: AuditLogEntry = {
            id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            timestamp: new Date().toISOString(),
            actorRole: activeRole,
            actorName: currentActorName,
            ...audit,
          };
          next = {
            ...next,
            auditLogs: [entry, ...next.auditLogs],
          };
        }
        persistState(next);
        return next;
      });
    },
    [activeRole, currentActorName, persistState]
  );

  const appendAudit = useCallback(
    (audit: Omit<AuditLogEntry, 'id' | 'timestamp' | 'actorRole' | 'actorName'>) => {
      updateState((prev) => prev, audit);
    },
    [updateState]
  );

  const setActiveMenu = useCallback(
    (menu: MenuId) => {
      if (!activeRoleConfig.allowedMenus.includes(menu)) {
        notify('نقش فعلی شما مجوز دسترسی به این بخش را ندارد.', 'warning');
        return;
      }
      setActiveMenuRaw(menu);
    },
    [activeRoleConfig.allowedMenus, notify]
  );

  const setActiveRole = useCallback(
    (role: RoleId) => {
      const nextConfig = state.rolePermissions[role];
      setActiveRoleRaw(role);
      if (nextConfig && !nextConfig.allowedMenus.includes(activeMenu)) {
        setActiveMenuRaw(nextConfig.allowedMenus[0] ?? 'dashboard');
      }
      setState((prev) => {
        const next: NeshanState = {
          ...prev,
          auditLogs: [
            {
              id: `AUD-${Date.now()}`,
              timestamp: new Date().toISOString(),
              actorRole: role,
              actorName: nextConfig?.label ?? role,
              action: `تغییر نقش آزمایشی به «${nextConfig?.label ?? role}»`,
              category: 'تغییر نقش',
              details:
                role === 'evaluator'
                  ? 'حالت ارزیابی کور فعال شد — کلیه مشخصات هویتی واقعی مخفی گردید.'
                  : `منوها و مجوزهای سامانه بر اساس نقش ${nextConfig?.label ?? role} تنظیم شد.`,
            },
            ...prev.auditLogs,
          ],
        };
        persistState(next);
        return next;
      });
      notify(
        role === 'evaluator'
          ? 'نقش به «ارزیاب تخصصی» تغییر یافت — حالت ارزیابی کور فعال و هویت واقعی مخفی شد.'
          : `نقش فعال سامانه به «${nextConfig?.label ?? role}» تغییر یافت.`,
        role === 'evaluator' ? 'warning' : 'info'
      );
    },
    [activeMenu, notify, persistState, state.rolePermissions]
  );

  const openTalentDossier = useCallback(
    (code: string) => {
      if (activeRole === 'evaluator') {
        setActiveMenuRaw('evaluation');
        notify('در نقش ارزیاب تخصصی، دسترسی صرفاً به محیط ارزیابی کور مجاز است.', 'warning');
        return;
      }
      setSelectedTalentCode(code);
      setActiveMenuRaw('talents');
    },
    [activeRole, notify]
  );

  const openReferrerDossier = useCallback((code: string) => {
    setSelectedReferrerCode(code);
    setActiveMenuRaw('referrers');
  }, []);

  const resetDemoData = useCallback(async () => {
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      const fresh: NeshanState = res.ok ? await res.json() : createSeedState();
      setState(fresh);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      setSelectedTalentCode(null);
      setSelectedReferrerCode(null);
      notify('داده‌های نمونه سامانه با موفقیت بازنشانی شدند.', 'success');
    } catch {
      const fresh = createSeedState();
      setState(fresh);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      notify('داده‌های نمونه به‌صورت محلی بازنشانی شدند.', 'success');
    }
  }, [notify]);

  const restoreFullState = useCallback(
    (newState: NeshanState) => {
      setState(newState);
      persistState(newState);
      notify('نسخه پشتیبان JSON با موفقیت بازیابی و اعمال شد.', 'success');
    },
    [notify, persistState]
  );

  const activeRuleVersion = useMemo(() => {
    return state.ruleVersions.find((r) => r.active) ?? state.ruleVersions[0];
  }, [state.ruleVersions]);

  const rankings = useMemo(() => {
    return computeAllTalentRankings(state.talents, state.evaluations, state.ruleVersions);
  }, [state.talents, state.evaluations, state.ruleVersions]);

  // Strict blind PII enforcement for ارزیاب تخصصی
  const canSeeRealPII = useMemo(() => {
    if (activeRole === 'evaluator') return false;
    return activeRoleConfig.canViewRealPII;
  }, [activeRole, activeRoleConfig.canViewRealPII]);

  const getIdentityByUid = useCallback(
    (personUid: string) => {
      return state.identityVault.find((v) => v.personUid === personUid);
    },
    [state.identityVault]
  );

  const getIdentityByCode = useCallback(
    (code: string) => {
      const talent = state.talents.find((t) => t.code === code);
      if (talent) {
        return state.identityVault.find((v) => v.personUid === talent.personUid);
      }
      return state.identityVault.find((v) => v.activeCodes.includes(code));
    },
    [state.identityVault, state.talents]
  );

  const getDisplayNameForCode = useCallback(
    (code: string) => {
      if (!canSeeRealPII) {
        return `داوطلب کد ${code}`;
      }
      const rec = getIdentityByCode(code);
      return rec?.fullName ?? `داوطلب کد ${code}`;
    },
    [canSeeRealPII, getIdentityByCode]
  );

  const value = useMemo<NeshanContextValue>(
    () => ({
      state,
      isHydrated,
      activeRole,
      activeRoleConfig,
      setActiveRole,
      activeMenu,
      setActiveMenu,
      selectedTalentCode,
      setSelectedTalentCode,
      openTalentDossier,
      selectedReferrerCode,
      setSelectedReferrerCode,
      openReferrerDossier,
      globalSearch,
      setGlobalSearch,
      rankings,
      activeRuleVersion,
      canSeeRealPII,
      getIdentityByUid,
      getIdentityByCode,
      getDisplayNameForCode,
      updateState,
      appendAudit,
      resetDemoData,
      restoreFullState,
      toasts,
      notify,
      dismissToast,
      currentActorName,
    }),
    [
      state,
      isHydrated,
      activeRole,
      activeRoleConfig,
      setActiveRole,
      activeMenu,
      setActiveMenu,
      selectedTalentCode,
      openTalentDossier,
      selectedReferrerCode,
      openReferrerDossier,
      globalSearch,
      rankings,
      activeRuleVersion,
      canSeeRealPII,
      getIdentityByUid,
      getIdentityByCode,
      getDisplayNameForCode,
      updateState,
      appendAudit,
      resetDemoData,
      restoreFullState,
      toasts,
      notify,
      dismissToast,
      currentActorName,
    ]
  );

  return <NeshanContext.Provider value={value}>{children}</NeshanContext.Provider>;
};

export function useNeshan(): NeshanContextValue {
  const ctx = useContext(NeshanContext);
  if (!ctx) {
    throw new Error('useNeshan must be used inside NeshanProvider');
  }
  return ctx;
}
