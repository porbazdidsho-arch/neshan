import React, { useMemo, useState } from 'react';
import { History, Search, Shield, UserCheck, Users } from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import { AuditLogEntry, RoleId } from '../types';
import { formatJalaliDateTime, toPersianDigits } from '../utils/jalali';
import { StatusLabel } from '../components/TierBadge';

type UsersTab = 'directory' | 'rbac' | 'audit';

export const UsersAccessPage: React.FC = () => {
  const { state, activeRole, updateState, notify } = useNeshan();
  const [tab, setTab] = useState<UsersTab>('directory');
  const [auditCategory, setAuditCategory] = useState<'ALL' | AuditLogEntry['category']>('ALL');
  const [auditSearch, setAuditSearch] = useState('');

  const canManage = activeRole === 'super_admin';

  const filteredLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return state.auditLogs.filter((log) => {
      if (auditCategory !== 'ALL' && log.category !== auditCategory) return false;
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q) ||
        (log.targetCode?.toLowerCase().includes(q) ?? false) ||
        (log.reason?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.auditLogs, auditCategory, auditSearch]);

  const toggleUserStatus = (userId: string) => {
    if (!canManage) {
      notify('تغییر وضعیت کاربران صرفاً در اختیار مدیر کل سامانه است.', 'warning');
      return;
    }
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    const nextStatus = user.status === 'فعال' ? 'تعلیق‌شده' : 'فعال';
    updateState(
      (prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)),
      }),
      {
        action: `تغییر وضعیت دسترسی کاربر ${user.username} به «${nextStatus}»`,
        category: 'احراز هویت',
        targetCode: user.linkedCode,
        details: `نقش: ${state.rolePermissions[user.role]?.label ?? user.role}`,
      }
    );
    notify(`وضعیت کاربر ${user.displayName} به «${nextStatus}» تغییر یافت.`, 'success');
  };

  const toggleRoleFlag = (
    roleId: RoleId,
    field: 'canViewRealPII' | 'canEditScores' | 'canApproveFinal' | 'requireTwoStepApproval'
  ) => {
    if (!canManage) {
      notify('ویرایش ماتریس مجوزها صرفاً در اختیار مدیر کل سامانه است.', 'warning');
      return;
    }
    if (roleId === 'evaluator' && field === 'canViewRealPII') {
      notify('به دلیل الزام امنیتی ارزیابی کور، نمایش هویت واقعی برای نقش ارزیاب تخصصی غیرقابل فعال‌سازی است.', 'error');
      return;
    }
    const current = state.rolePermissions[roleId][field];
    updateState(
      (prev) => ({
        ...prev,
        rolePermissions: {
          ...prev.rolePermissions,
          [roleId]: {
            ...prev.rolePermissions[roleId],
            [field]: !current,
          },
        },
      }),
      {
        action: `تغییر مجوز ${field} برای نقش ${state.rolePermissions[roleId].label}`,
        category: 'تنظیمات',
        details: `مقدار جدید: ${!current ? 'فعال' : 'غیرفعال'}`,
      }
    );
    notify('ماتریس مجوزهای RBAC به‌روزرسانی شد.', 'success');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#0F2942]">مدیریت کاربران، ۱۲ نقش کاربری و گزارش فعالیت‌ها</h1>
        <p className="text-xs text-slate-500 mt-1">
          مدیریت فهرست کاربران، ویرایشگر تعاملی ماتریس مجوزهای RBAC، تأیید دومرحله‌ای و جست‌وجوگر لاگ حسابرسی
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { id: 'directory', label: `کاربران سامانه (${toPersianDigits(state.users.length)})`, icon: Users },
            { id: 'rbac', label: 'ماتریس مجوزهای ۱۲ نقش (RBAC)', icon: Shield },
            { id: 'audit', label: `گزارش حسابرسی فعالیت‌ها (${toPersianDigits(state.auditLogs.length)})`, icon: History },
          ] as Array<{ id: UsersTab; label: string; icon: React.FC<{ className?: string }> }>
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors ${
                tab === item.id ? 'bg-white text-[#0F2942] shadow-xs' : 'text-slate-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: User Directory */}
      {tab === 'directory' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 text-start">نام نمایشی</th>
                <th className="py-3 px-4 text-start">نام کاربری</th>
                <th className="py-3 px-4 text-start">نقش سازمانی</th>
                <th className="py-3 px-4 text-start">کد مرتبط</th>
                <th className="py-3 px-4 text-start">استان</th>
                <th className="py-3 px-4 text-start">آخرین ورود</th>
                <th className="py-3 px-4 text-start">وضعیت / اقدام</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-semibold text-slate-900">{u.displayName}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{u.username}</td>
                  <td className="py-3 px-4 font-semibold text-[#0F2942]">
                    {state.rolePermissions[u.role]?.label ?? u.role}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600">{u.linkedCode ?? '—'}</td>
                  <td className="py-3 px-4 text-slate-600">{u.province}</td>
                  <td className="py-3 px-4 tabular-nums text-slate-500">
                    {formatJalaliDateTime(u.lastLoginAt)}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <StatusLabel label={u.status} tone={u.status === 'فعال' ? 'emerald' : 'rose'} />
                      {canManage && u.role !== 'super_admin' && (
                        <button
                          type="button"
                          onClick={() => toggleUserStatus(u.id)}
                          className="text-[11px] font-semibold text-[#0F2942] hover:underline"
                        >
                          {u.status === 'فعال' ? 'تعلیق' : 'فعال‌سازی'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: Interactive RBAC Permission Matrix */}
      {tab === 'rbac' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 text-start">نقش (از ۱۲ نقش رسمی)</th>
                <th className="py-3 px-3 text-center">تعداد منو</th>
                <th className="py-3 px-3 text-center">مشاهده هویت واقعی (PII)</th>
                <th className="py-3 px-3 text-center">ثبت/ویرایش نمره</th>
                <th className="py-3 px-3 text-center">تأیید نهایی</th>
                <th className="py-3 px-3 text-center">تأیید دومرحله‌ای</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Object.values(state.rolePermissions).map((cfg) => (
                <tr key={cfg.role} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#0F2942] flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-[#B48A3E]" />
                      <span>{cfg.label}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{cfg.description}</div>
                  </td>
                  <td className="py-3 px-3 text-center font-bold tabular-nums text-[#0F2942]">
                    {toPersianDigits(cfg.allowedMenus.length)} از ۱۱
                  </td>
                  {(
                    [
                      'canViewRealPII',
                      'canEditScores',
                      'canApproveFinal',
                      'requireTwoStepApproval',
                    ] as const
                  ).map((flag) => (
                    <td key={flag} className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => toggleRoleFlag(cfg.role, flag)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors ${
                          cfg[flag]
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        {cfg[flag] ? 'مجاز' : 'مسدود'}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: Searchable Audit Log Viewer */}
      {tab === 'audit' && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="جست‌وجو در سوابق فعالیت، کد هدف، عامل یا دلیل تغییر..."
                className="flex-1 focus:outline-none"
              />
            </div>
            <select
              value={auditCategory}
              onChange={(e) => setAuditCategory(e.target.value as 'ALL' | AuditLogEntry['category'])}
              className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
            >
              <option value="ALL">همه دسته‌های حسابرسی</option>
              <option value="تغییر نقش">تغییر نقش</option>
              <option value="افشای هویت">افشای هویت</option>
              <option value="تغییر نمره">تغییر نمره</option>
              <option value="چرخه‌عمر">چرخه‌عمر</option>
              <option value="برنامه">برنامه</option>
              <option value="انتقال">انتقال</option>
              <option value="تنظیمات">تنظیمات</option>
              <option value="احراز هویت">احراز هویت</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 text-start">زمان (شمسی)</th>
                  <th className="py-3 px-4 text-start">دسته</th>
                  <th className="py-3 px-4 text-start">کاربر / نقش</th>
                  <th className="py-3 px-4 text-start">اقدام و جزئیات</th>
                  <th className="py-3 px-4 text-start">کد هدف</th>
                  <th className="py-3 px-4 text-start">علت مکتوب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 tabular-nums text-slate-500 whitespace-nowrap">
                      {formatJalaliDateTime(log.timestamp)}
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusLabel
                        label={log.category}
                        tone={
                          log.category === 'افشای هویت'
                            ? 'rose'
                            : log.category === 'تغییر نمره'
                            ? 'amber'
                            : 'blue'
                        }
                      />
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{log.actorName}</td>
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-[#0F2942]">{log.action}</div>
                      <div className="text-[11px] text-slate-500">{log.details}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-700">{log.targetCode ?? '—'}</td>
                    <td className="py-2.5 px-4 text-slate-600">{log.reason ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
