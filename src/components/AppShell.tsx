import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileCheck2,
  Fingerprint,
  GraduationCap,
  LayoutDashboard,
  Menu,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import { MenuId, RoleId } from '../types';
import { formatJalaliShort, getTodayJalaliBanner, toPersianDigits } from '../utils/jalali';
import { JudicialEmblem } from './JudicialEmblem';

export const MENU_DEFINITIONS: Array<{
  id: MenuId;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'داشبورد مدیریتی', shortLabel: 'داشبورد', icon: LayoutDashboard },
  { id: 'referrers', label: 'مدیریت نشانگرها', shortLabel: 'نشانگرها', icon: UserCheck },
  { id: 'talents', label: 'مدیریت نشان‌دارها', shortLabel: 'نشان‌دارها', icon: GraduationCap },
  { id: 'evaluation', label: 'نظام ارزیابی و استعدادسنجی', shortLabel: 'ارزیابی', icon: FileCheck2 },
  { id: 'programs', label: 'برنامه‌ها و رویدادها', shortLabel: 'برنامه‌ها', icon: CalendarDays },
  { id: 'education', label: 'آموزش و توانمندسازی', shortLabel: 'آموزش', icon: BookOpen },
  { id: 'domains', label: 'بانک حوزه‌های تخصصی', shortLabel: 'حوزه‌ها', icon: Compass },
  { id: 'reports', label: 'گزارش‌ها و تحلیل‌ها', shortLabel: 'گزارش‌ها', icon: BarChart3 },
  { id: 'identity', label: 'مدیریت شناسه‌ها و هویت', shortLabel: 'هویت', icon: Fingerprint },
  { id: 'users', label: 'مدیریت کاربران و دسترسی‌ها', shortLabel: 'کاربران', icon: Users },
  { id: 'settings', label: 'تنظیمات سامانه', shortLabel: 'تنظیمات', icon: Settings },
];

const ALL_ROLE_IDS: RoleId[] = [
  'super_admin',
  'referrer_manager',
  'talent_manager',
  'school_manager',
  'university_manager',
  'eval_manager',
  'evaluator',
  'edu_manager',
  'program_manager',
  'referrer',
  'talent',
  'observer',
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    activeRole,
    activeRoleConfig,
    setActiveRole,
    activeMenu,
    setActiveMenu,
    globalSearch,
    setGlobalSearch,
    openTalentDossier,
    openReferrerDossier,
    canSeeRealPII,
    getDisplayNameForCode,
    resetDemoData,
    updateState,
    toasts,
    dismissToast,
  } = useNeshan();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const visibleMenus = useMemo(() => {
    return MENU_DEFINITIONS.filter((m) => activeRoleConfig.allowedMenus.includes(m.id));
  }, [activeRoleConfig.allowedMenus]);

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  // Live global search across Talent codes, Referrer codes, Programs (strictly hiding PII when evaluator)
  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      code: string;
      title: string;
      subtitle: string;
      kind: 'talent' | 'referrer' | 'program';
    }> = [];

    for (const t of state.talents) {
      const displayName = getDisplayNameForCode(t.code);
      const matchCode = t.code.toLowerCase().includes(q);
      const matchName = canSeeRealPII && displayName.toLowerCase().includes(q);
      if (matchCode || matchName) {
        results.push({
          code: t.code,
          title: canSeeRealPII ? `${displayName} (${t.code})` : `پرونده کور ${t.code}`,
          subtitle: t.cohort === 'SD' ? `دانش‌آموزی · ${t.province}` : `دانشجویی · ${t.province}`,
          kind: 'talent',
        });
      }
    }

    if (activeRoleConfig.allowedMenus.includes('referrers')) {
      for (const r of state.referrers) {
        if (r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)) {
          results.push({
            code: r.code,
            title: `${r.name} (${r.code})`,
            subtitle: `نشانگر ${r.level} · ${r.province}`,
            kind: 'referrer',
          });
        }
      }
    }

    for (const p of state.programs) {
      if (p.code.toLowerCase().includes(q) || p.title.toLowerCase().includes(q)) {
        results.push({
          code: p.code,
          title: `${p.title} (${p.code})`,
          subtitle: `برنامه ${p.category} · ${p.targetCohort}`,
          kind: 'program',
        });
      }
    }

    return results.slice(0, 8);
  }, [
    globalSearch,
    state.talents,
    state.referrers,
    state.programs,
    canSeeRealPII,
    getDisplayNameForCode,
    activeRoleConfig.allowedMenus,
  ]);

  const markAllRead = () => {
    updateState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const handleNotifClick = (n: (typeof state.notifications)[number]) => {
    updateState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((item) =>
        item.id === n.id ? { ...item, read: true } : item
      ),
    }));
    setNotifOpen(false);
    if (n.targetMenu === 'talents' && n.targetCode) {
      openTalentDossier(n.targetCode);
    } else if (n.targetMenu === 'referrers' && n.targetCode) {
      openReferrerDossier(n.targetCode);
    } else {
      setActiveMenu(n.targetMenu);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-40 lg:hidden no-print"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Right-Hand Collapsible RTL Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 start-0 z-50 h-screen bg-[#0F2942] text-white flex flex-col border-e border-slate-800/40 transition-all duration-200 shrink-0 ${
          collapsed ? 'w-[76px]' : 'w-[264px]'
        } ${mobileOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <JudicialEmblem className="w-9 h-9 shrink-0" />
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight text-white truncate">
                  سامانه ملی نشان
                </div>
                <div className="text-[11px] text-[#E2C483]/90 truncate">
                  اداره استعدادسنجی قوه قضاییه
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            title={collapsed ? 'باز کردن منو' : 'جمع کردن منو'}
          >
            {collapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links (All 11 Menus filtered by RBAC) */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1">
          {visibleMenus.map((item) => {
            const Icon = item.icon;
            const isActive = activeMenu === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveMenu(item.id);
                  setMobileOpen(false);
                }}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-start ${
                  isActive
                    ? 'bg-[#B48A3E] text-white shadow-xs'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Active Role Summary Footer */}
        {!collapsed && (
          <div className="p-3 border-t border-white/10 text-xs">
            <div className="flex items-center justify-between text-slate-300 mb-1">
              <span>نقش فعال</span>
              <span className="text-[#E2C483] font-semibold">
                {toPersianDigits(visibleMenus.length)} از ۱۱ منو
              </span>
            </div>
            <div className="font-semibold text-white truncate">{activeRoleConfig.label}</div>
            {activeRole === 'evaluator' && (
              <div className="mt-2 px-2 py-1.5 rounded bg-amber-500/20 border border-amber-400/30 text-amber-200 text-[11px] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>ارزیابی کور فعال (هویت مخفی)</span>
              </div>
            )}
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="باز کردن منو"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Jalali Date */}
            <div className="hidden xl:flex flex-col shrink-0">
              <span className="text-xs font-semibold text-[#0F2942] whitespace-nowrap">
                {getTodayJalaliBanner()}
              </span>
              <span className="text-[11px] text-slate-500 whitespace-nowrap">
                آیین‌نامه فعال: {state.ruleVersions.find((r) => r.active)?.version ?? 'v1.0'}
              </span>
            </div>

            {/* Global Code / Search Bar */}
            <div className="relative w-48 sm:w-64 md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                placeholder={
                  canSeeRealPII
                    ? 'جست‌وجوی کد (SD/SJ/MA/PR) یا نام...'
                    : 'جست‌وجوی صرفاً با کد اختصاصی...'
                }
                className="w-full ps-9 pe-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#0F2942] transition-colors"
              />
              {searchFocused && searchResults.length > 0 && (
                <div className="absolute start-0 end-0 top-full mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg py-1.5 z-50 max-h-72 overflow-y-auto">
                  {searchResults.map((res) => (
                    <button
                      key={`${res.kind}-${res.code}`}
                      type="button"
                      onMouseDown={() => {
                        setGlobalSearch('');
                        if (res.kind === 'talent') openTalentDossier(res.code);
                        else if (res.kind === 'referrer') openReferrerDossier(res.code);
                        else setActiveMenu('programs');
                      }}
                      className="w-full px-3 py-2 text-start hover:bg-slate-50 flex flex-col gap-0.5 border-b border-slate-100 last:border-b-0"
                    >
                      <span className="text-xs font-semibold text-[#0F2942]">{res.title}</span>
                      <span className="text-[11px] text-slate-500">{res.subtitle}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right/End Controls: Role Switcher, Notifications, Reset Demo */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Interactive 12-Role Demo Switcher */}
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="demo-role-switcher"
                className="hidden md:inline text-xs font-medium text-slate-500 whitespace-nowrap"
              >
                نقش کاربری:
              </label>
              <select
                id="demo-role-switcher"
                value={activeRole}
                onChange={(e) => setActiveRole(e.target.value as RoleId)}
                className="text-xs font-semibold bg-[#0F2942] text-white px-2.5 py-1.5 rounded-lg border border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#B48A3E] cursor-pointer max-w-[165px] sm:max-w-[200px]"
              >
                {ALL_ROLE_IDS.map((roleId) => (
                  <option key={roleId} value={roleId} className="bg-white text-slate-900">
                    {state.rolePermissions[roleId]?.label ?? roleId}
                  </option>
                ))}
              </select>
            </div>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-[#0F2942] transition-colors"
                title="اعلان‌ها و پیگیری‌ها"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {toPersianDigits(unreadCount)}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute end-0 top-full mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F2942]">
                      اعلان‌ها و پیگیری‌ها ({toPersianDigits(unreadCount)} خوانده‌نشده)
                    </span>
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-[11px] font-medium text-[#B48A3E] hover:underline"
                    >
                      علامت‌گذاری همه به عنوان خوانده‌شده
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {state.notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => handleNotifClick(n)}
                        className={`w-full px-4 py-3 text-start hover:bg-slate-50 transition-colors flex flex-col gap-1 ${
                          !n.read ? 'bg-amber-50/40' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                          <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                            {formatJalaliShort(n.createdAt)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">{n.description}</p>
                        <span className="text-[10px] font-medium text-[#0F2942]">{n.type}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Reset Demo Data Button */}
            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-[#0F2942] transition-colors whitespace-nowrap shrink-0"
              title="بازنشانی داده‌های نمونه"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">بازنشانی داده‌های نمونه</span>
            </button>
          </div>
        </header>

        {/* Blind Evaluator Banner when activeRole === 'evaluator' */}
        {activeRole === 'evaluator' && (
          <div className="no-print bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex items-center justify-between gap-4 text-xs text-amber-950">
            <div className="flex items-center gap-2 font-medium">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                حالت <strong>ارزیابی کور (Blind Evaluation)</strong> فعال است: کلیه نام‌های واقعی، کدهای ملی و
                مشخصات هویتی در سامانه مخفی شده و شما صرفاً با کدهای اختصاصی (SD / SJ) کار می‌کنید.
              </span>
            </div>
            <span className="font-mono text-[11px] font-semibold text-amber-800 shrink-0">
              AR-000051
            </span>
          </div>
        )}

        {/* Main Scrollable Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {/* Toast Stack */}
      <div className="no-print fixed bottom-4 start-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-lg shadow-lg border text-xs font-medium flex items-center justify-between gap-3 ${
              t.tone === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : t.tone === 'error'
                ? 'bg-rose-900 text-white border-rose-700'
                : t.tone === 'warning'
                ? 'bg-amber-900 text-white border-amber-700'
                : 'bg-[#0F2942] text-white border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 shrink-0 text-[#E2C483]" />
              <span>{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-white/70 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
