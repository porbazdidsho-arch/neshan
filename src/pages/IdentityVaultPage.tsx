import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Fingerprint, Lock, Search, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import { IdentityVaultRecord } from '../types';
import { formatJalaliShort, toPersianDigits } from '../utils/jalali';
import {
  maskNationalId,
  maskPersianName,
  maskPhone,
  validateIranianNationalId,
} from '../utils/validators';
import { StatusLabel } from '../components/TierBadge';

const REVEAL_REASONS = [
  'بررسی انضباطی و احراز اصالت',
  'صدور گواهی و ابلاغ رسمی',
  'پیگیری رضایت‌نامه ولی قانونی (زیر ۱۸ سال)',
  'تطبیق مدارک تحصیلی و دانشگاهی',
];

export const IdentityVaultPage: React.FC = () => {
  const { state, activeRole, activeRoleConfig, appendAudit, notify } = useNeshan();

  const [query, setQuery] = useState('');
  const [revealedUids, setRevealedUids] = useState<Record<string, boolean>>({});
  const [pendingReveal, setPendingReveal] = useState<IdentityVaultRecord | null>(null);
  const [selectedReason, setSelectedReason] = useState(REVEAL_REASONS[0]);
  const [extraNote, setExtraNote] = useState('');

  // Live Modulo-11 National ID Validator tester
  const [testNid, setTestNid] = useState('');
  const nidCheckResult = useMemo(
    () => (testNid.trim() ? validateIranianNationalId(testNid) : null),
    [testNid]
  );

  // Strict Access Gate: Only مدیر کل سامانه (or roles explicitly granted canRevealVault)
  const hasVaultAccess = activeRole === 'super_admin' && activeRoleConfig.canRevealVault;

  if (!hasVaultAccess) {
    return (
      <div className="bg-white border border-rose-200 rounded-xl p-8 max-w-2xl mx-auto text-center space-y-3">
        <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-700 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-bold text-rose-900">دسترسی به مخزن ایزوله هویت (PII Vault) مسدود است</h1>
        <p className="text-xs text-slate-600 leading-relaxed">
          مطابق بند ۹-۳ سند جامع سامانه ملی نشان، مخزن تطبیق کد و مشخصات هویتی واقعی کاملاً از محیط ارزیابی
          جداسازی شده و دسترسی کامل به آن صرفاً در اختیار <strong>مدیر کل سامانه</strong> با ثبت لاگ حسابرسی است.
        </p>
      </div>
    );
  }

  const filteredVault = state.identityVault.filter((rec) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      rec.personUid.toLowerCase().includes(q) ||
      rec.activeCodes.some((c) => c.toLowerCase().includes(q)) ||
      rec.fullName.toLowerCase().includes(q) ||
      rec.nationalId.includes(q)
    );
  });

  const handleConfirmReveal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingReveal) return;

    const fullReason = extraNote.trim()
      ? `${selectedReason} — ${extraNote.trim()}`
      : selectedReason;

    appendAudit({
      action: `افشای هویت واقعی از مخزن ایزوله (${pendingReveal.activeCodes.join(', ')})`,
      category: 'افشای هویت',
      targetCode: pendingReveal.activeCodes[0] ?? pendingReveal.personUid,
      details: `شناسه دائمی ${pendingReveal.personUid} توسط مدیر کل سامانه رمزگشایی و مشاهده شد.`,
      reason: fullReason,
    });

    setRevealedUids((prev) => ({ ...prev, [pendingReveal.personUid]: true }));
    notify(
      `هویت واقعی ${pendingReveal.activeCodes[0]} نمایش داده شد و گزارش این افشا در لاگ حسابرسی ثبت گردید.`,
      'warning'
    );
    setPendingReveal(null);
    setExtraNote('');
  };

  const codePools = [
    { label: 'نشانگر عام (MA)', count: state.referrers.filter((r) => r.code.startsWith('MA-')).length, tpl: state.codeTemplates.referrerGeneral },
    { label: 'نشانگر خاص (MK)', count: state.referrers.filter((r) => r.code.startsWith('MK-')).length, tpl: state.codeTemplates.referrerInstitutional },
    { label: 'نشانگر ویژه (MV)', count: state.referrers.filter((r) => r.code.startsWith('MV-')).length, tpl: state.codeTemplates.referrerSpecial },
    { label: 'دانش‌آموزی (SD)', count: state.talents.filter((t) => t.code.startsWith('SD-')).length, tpl: state.codeTemplates.talentSchool },
    { label: 'دانشجویی (SJ)', count: state.talents.filter((t) => t.code.startsWith('SJ-')).length, tpl: state.codeTemplates.talentUniversity },
    { label: 'ارزیاب (AR)', count: state.evaluators.length, tpl: state.codeTemplates.evaluator },
    { label: 'برنامه (PR)', count: state.programs.length, tpl: state.codeTemplates.program },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F2942]">مدیریت شناسه‌ها و مخزن ایزوله هویت (PII Vault)</h1>
          <p className="text-xs text-slate-500 mt-1">
            استخر کدهای یکتای تغییرناپذیر و بانک تطبیق کد و هویت واقعی با نمایش ماسک‌شده پیش‌فرض و ثبت اجباری لاگ حسابرسی
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2942] text-[#E2C483] text-xs font-semibold">
          <Fingerprint className="w-4 h-4" />
          <span>دسترسی انحصاری مدیر کل سامانه</span>
        </div>
      </div>

      {/* Code Pool Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {codePools.map((pool) => (
          <div key={pool.label} className="bg-white border border-slate-200 rounded-xl p-3 text-xs">
            <div className="text-slate-500 text-[11px]">{pool.label}</div>
            <div className="text-lg font-extrabold text-[#0F2942] tabular-nums mt-1">
              {toPersianDigits(pool.count)}
            </div>
            <div className="font-mono text-[10px] text-[#B48A3E] mt-1">{pool.tpl}</div>
          </div>
        ))}
      </div>

      {/* Search + Live Modulo-11 Validator */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجو در بانک تطبیق با کد دائمی (SD/SJ)، شناسه UID، نام یا کد ملی..."
            className="flex-1 text-xs focus:outline-none"
          />
          <span className="text-xs text-slate-500 tabular-nums shrink-0">
            {toPersianDigits(filteredVault.length)} پرونده هویتی
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
          <div className="font-bold text-[#0F2942]">آزمونگر برخط صحت کد ملی (پیمانه ۱۱)</div>
          <div className="flex items-center gap-2">
            <input
              value={testNid}
              onChange={(e) => setTestNid(e.target.value)}
              dir="ltr"
              placeholder="0024518239"
              className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono text-start"
            />
            {nidCheckResult && (
              <StatusLabel
                label={nidCheckResult.valid ? 'معتبر (پیمانه ۱۱)' : 'نامعتبر'}
                tone={nidCheckResult.valid ? 'emerald' : 'rose'}
              />
            )}
          </div>
          {nidCheckResult && !nidCheckResult.valid && (
            <div className="text-[11px] text-rose-700">{nidCheckResult.error}</div>
          )}
        </div>
      </div>

      {/* Isolated Identity Matching Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 bg-amber-50/50 flex items-center gap-2 text-xs text-amber-950">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            کلیه مشخصات هویتی به‌صورت پیش‌فرض <strong>ماسک‌شده (م*** ر*** / 0024***239)</strong> هستند. هرگونه
            افشای هویت نیازمند درج توجیه قانونی و ثبت دائمی در لاگ حسابرسی است.
          </span>
        </div>
        <table className="w-full text-xs text-start">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="py-3 px-4 text-start">شناسه دائمی (UID)</th>
              <th className="py-3 px-4 text-start">کدهای اختصاصی فعال</th>
              <th className="py-3 px-4 text-start">نام و نام خانوادگی</th>
              <th className="py-3 px-4 text-start">کد ملی (پیمانه ۱۱)</th>
              <th className="py-3 px-4 text-start">شماره تماس / سن</th>
              <th className="py-3 px-4 text-start">رضایت ولی (&lt;۱۸)</th>
              <th className="py-3 px-4 text-start">عملیات افشا / پوشاندن</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredVault.map((rec) => {
              const isRevealed = Boolean(revealedUids[rec.personUid]);
              return (
                <tr key={rec.personUid} className={isRevealed ? 'bg-amber-50/30' : 'hover:bg-slate-50/70'}>
                  <td className="py-3 px-4 font-mono text-slate-600">{rec.personUid}</td>
                  <td className="py-3 px-4 font-mono font-bold text-[#0F2942]">
                    {rec.activeCodes.join(' ، ')}
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {isRevealed ? rec.fullName : maskPersianName(rec.fullName)}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-800">
                    {isRevealed ? toPersianDigits(rec.nationalId) : toPersianDigits(maskNationalId(rec.nationalId))}
                  </td>
                  <td className="py-3 px-4 tabular-nums text-slate-600">
                    {isRevealed ? toPersianDigits(rec.phone) : toPersianDigits(maskPhone(rec.phone))} ·{' '}
                    {toPersianDigits(rec.age)} سال
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel
                      label={rec.guardian?.status ?? 'نیاز ندارد'}
                      tone={
                        rec.guardian?.status === 'تأییدشده'
                          ? 'emerald'
                          : rec.guardian?.status === 'در انتظار'
                          ? 'amber'
                          : 'slate'
                      }
                    />
                  </td>
                  <td className="py-3 px-4">
                    {isRevealed ? (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedUids((prev) => ({ ...prev, [rec.personUid]: false }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 border border-slate-200 text-slate-700 rounded-lg font-semibold hover:bg-slate-200 whitespace-nowrap"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>پوشاندن مجدد</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingReveal(rec)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#0F2942] text-white rounded-lg font-semibold hover:bg-[#163A5C] whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>مشاهده هویت واقعی (ثبت در لاگ حسابرسی)</span>
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Recent PII Reveal Audit Trail */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
        <div className="font-bold text-[#0F2942] flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          <span>آخرین سوابق حسابرسی افشای هویت از مخزن ایزوله</span>
        </div>
        {state.auditLogs.filter((l) => l.category === 'افشای هویت').length === 0 ? (
          <p className="text-slate-500">هنوز هیچ افشای هویتی ثبت نشده است.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {state.auditLogs
              .filter((l) => l.category === 'افشای هویت')
              .slice(0, 6)
              .map((log) => (
                <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
                  <span>
                    <strong>{log.action}</strong> — علت: {log.reason}
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    {log.actorName} · {formatJalaliShort(log.timestamp)}
                  </span>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Mandatory Justification Modal for PII Reveal */}
      {pendingReveal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-5 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-[#0F2942]">
                تأیید و ثبت دلیل افشای هویت ({pendingReveal.activeCodes.join('، ')})
              </h3>
              <button type="button" onClick={() => setPendingReveal(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <p className="text-slate-600 leading-relaxed">
              نام کاربر، تاریخ و ساعت شمسی و علت درخواست شما به‌صورت غیرقابل حذف در <strong>گزارش حسابرسی امنیتی (AuditLog)</strong> ثبت خواهد شد.
            </p>
            <form onSubmit={handleConfirmReveal} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">دلیل رسمی درخواست افشای هویت</label>
                <select
                  value={selectedReason}
                  onChange={(e) => setSelectedReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {REVEAL_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">توضیحات تکمیلی یا شماره نامه (اختیاری)</label>
                <input
                  value={extraNote}
                  onChange={(e) => setExtraNote(e.target.value)}
                  placeholder="مثلاً: نامه شماره ۴۵۲/ق"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingReveal(null)}
                  className="px-4 py-2 border border-slate-200 rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-700 text-white font-semibold rounded-lg hover:bg-rose-800"
                >
                  ثبت لاگ و نمایش هویت واقعی
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
