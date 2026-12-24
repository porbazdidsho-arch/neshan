import React, { useMemo, useState } from 'react';
import { Compass, Plus, Sparkles, X } from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import { AXES_META, OFFICIAL_DOMAINS } from '../engine/scoring';
import { CohortType, TalentDomainProfile } from '../types';
import { formatPersianNumber, toPersianDigits } from '../utils/jalali';
import { StatusLabel, TierBadge } from '../components/TierBadge';

export const DomainsPage: React.FC = () => {
  const {
    state,
    rankings,
    activeRole,
    canSeeRealPII,
    getDisplayNameForCode,
    openTalentDossier,
    updateState,
    notify,
  } = useNeshan();

  const [selectedDomainId, setSelectedDomainId] = useState<string>('ALL');
  const [cohortFilter, setCohortFilter] = useState<'ALL' | CohortType>('ALL');
  const [provinceFilter, setProvinceFilter] = useState<string>('ALL');
  const [profFilter, setProfFilter] = useState<string>('ALL');
  const [showAssignModal, setShowAssignModal] = useState(false);

  // Assign Domain Form
  const [targetTalentCode, setTargetTalentCode] = useState(state.talents[0]?.code ?? '');
  const [assignDomainId, setAssignDomainId] = useState(OFFICIAL_DOMAINS[0].id);
  const [assignProf, setAssignProf] = useState<TalentDomainProfile['proficiency']>('پیشرفته');
  const [assignScore, setAssignScore] = useState('86');
  const [assignEvidence, setAssignEvidence] = useState('');
  const [assignGap, setAssignGap] = useState('');
  const [assignPath, setAssignPath] = useState('');

  const canEditDomains =
    activeRole === 'super_admin' ||
    activeRole === 'talent_manager' ||
    activeRole === 'eval_manager' ||
    activeRole === 'edu_manager';

  // Aggregate counts per 10 official domains
  const domainSummaries = useMemo(() => {
    return OFFICIAL_DOMAINS.map((dom) => {
      const assigned = state.talents.flatMap((t) =>
        t.domains
          .filter((d) => d.domainId === dom.id)
          .map((d) => ({ talent: t, profile: d }))
      );
      const avg = assigned.length
        ? assigned.reduce((acc, x) => acc + x.profile.domainScore, 0) / assigned.length
        : 0;
      return {
        ...dom,
        count: assigned.length,
        avgScore: Math.round(avg * 10) / 10,
      };
    });
  }, [state.talents]);

  // Filterable Domain Discovery Matrix rows
  const matrixRows = useMemo(() => {
    return state.talents
      .flatMap((talent) =>
        talent.domains.map((dom) => ({
          talent,
          dom,
          domainDef: OFFICIAL_DOMAINS.find((od) => od.id === dom.domainId),
          rank: rankings[talent.code],
        }))
      )
      .filter((row) => {
        if (selectedDomainId !== 'ALL' && row.dom.domainId !== selectedDomainId) return false;
        if (cohortFilter !== 'ALL' && row.talent.cohort !== cohortFilter) return false;
        if (provinceFilter !== 'ALL' && row.talent.province !== provinceFilter) return false;
        if (profFilter !== 'ALL' && row.dom.proficiency !== profFilter) return false;
        return true;
      })
      .sort((a, b) => b.dom.domainScore - a.dom.domainScore);
  }, [state.talents, rankings, selectedDomainId, cohortFilter, provinceFilter, profFilter]);

  const handleAssignDomain = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetTalentCode || !assignEvidence.trim()) {
      notify('انتخاب نشان‌دار و درج شواهد احراز حوزه الزامی است.', 'error');
      return;
    }
    const score = Math.max(0, Math.min(100, Number(assignScore) || 80));
    const newProfile: TalentDomainProfile = {
      domainId: assignDomainId,
      proficiency: assignProf,
      domainScore: score,
      evidence: assignEvidence.trim(),
      successfulPrograms: [],
      trainingGaps: assignGap.trim() ? [assignGap.trim()] : ['نیاز به تمرین تخصصی تکمیلی'],
      growthPath: assignPath.trim() || 'ورود به کارگروه تخصصی استانی و منتورینگ قضایی',
    };

    updateState(
      (prev) => ({
        ...prev,
        talents: prev.talents.map((t) => {
          if (t.code !== targetTalentCode) return t;
          const others = t.domains.filter((d) => d.domainId !== assignDomainId);
          return { ...t, domains: [newProfile, ...others] };
        }),
      }),
      {
        action: `انتساب حوزه تخصصی ${assignDomainId} به ${targetTalentCode}`,
        category: 'چرخه‌عمر',
        targetCode: targetTalentCode,
        details: `سطح توانمندی: ${assignProf} · امتیاز حوزه: ${score}`,
      }
    );

    notify(`حوزه تخصصی برای ${targetTalentCode} ثبت شد.`, 'success');
    setShowAssignModal(false);
    setAssignEvidence('');
    setAssignGap('');
    setAssignPath('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F2942]">بانک استعدادها و ۱۰ حوزه تخصصی حقوقی و قضایی</h1>
          <p className="text-xs text-slate-500 mt-1">
            پروفایل چندحوزه‌ای نشان‌دارها شامل سطح توانمندی، شواهد احراز، نیازهای آموزشی و ماتریس کشف استعداد
          </p>
        </div>
        {canEditDomains && (
          <button
            type="button"
            onClick={() => setShowAssignModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-lg hover:bg-[#163A5C] self-start"
          >
            <Plus className="w-4 h-4" />
            <span>ثبت حوزه تخصصی برای نشان‌دار</span>
          </button>
        )}
      </div>

      {/* All 10 Specialized Legal Domains Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {domainSummaries.map((dom) => {
          const active = selectedDomainId === dom.id;
          return (
            <button
              key={dom.id}
              type="button"
              onClick={() => setSelectedDomainId(active ? 'ALL' : dom.id)}
              className={`p-3.5 rounded-xl border text-start transition-colors flex flex-col justify-between gap-2 ${
                active
                  ? 'bg-[#0F2942] text-white border-[#0F2942]'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-[#B48A3E]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <Compass className={`w-4 h-4 shrink-0 ${active ? 'text-[#E2C483]' : 'text-[#B48A3E]'}`} />
                <span className={`text-[11px] font-bold tabular-nums ${active ? 'text-[#E2C483]' : 'text-slate-500'}`}>
                  {toPersianDigits(dom.count)} نفر
                </span>
              </div>
              <div>
                <div className="text-xs font-bold leading-snug">{dom.title}</div>
                <div className={`text-[10px] mt-1 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  محورها: {dom.primaryAxes.map((a) => AXES_META[a].title).join('، ')}
                  {dom.avgScore > 0 ? ` · میانگین ${formatPersianNumber(dom.avgScore, 1)}` : ''}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Discovery Matrix Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3 text-xs">
        <span className="font-bold text-[#0F2942]">فیلتر ماتریس کشف استعداد:</span>
        <select
          value={selectedDomainId}
          onChange={(e) => setSelectedDomainId(e.target.value)}
          className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">همه ۱۰ حوزه تخصصی</option>
          {OFFICIAL_DOMAINS.map((d) => (
            <option key={d.id} value={d.id}>{d.title}</option>
          ))}
        </select>
        <select
          value={cohortFilter}
          onChange={(e) => setCohortFilter(e.target.value as 'ALL' | CohortType)}
          className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">هر دو جامعه (SD + SJ)</option>
          <option value="SD">فقط دانش‌آموزی (SD)</option>
          <option value="SJ">فقط دانشجویی (SJ)</option>
        </select>
        <select
          value={provinceFilter}
          onChange={(e) => setProvinceFilter(e.target.value)}
          className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">همه استان‌ها</option>
          {Object.keys(state.provinces).map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <select
          value={profFilter}
          onChange={(e) => setProfFilter(e.target.value)}
          className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">همه سطوح توانمندی</option>
          <option value="سرآمد">سرآمد</option>
          <option value="پیشرفته">پیشرفته</option>
          <option value="متوسط">متوسط</option>
          <option value="مقدماتی">مقدماتی</option>
        </select>
        <span className="ms-auto text-slate-500 tabular-nums">
          {toPersianDigits(matrixRows.length)} پروفایل یافت شد
        </span>
      </div>

      {/* Discovery Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-start">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="py-3 px-4 text-start">نشان‌دار</th>
              <th className="py-3 px-4 text-start">حوزه تخصصی</th>
              <th className="py-3 px-4 text-start">توانمندی و امتیاز</th>
              <th className="py-3 px-4 text-start">شواهد احراز</th>
              <th className="py-3 px-4 text-start">شکاف آموزشی و مسیر رشد</th>
              <th className="py-3 px-4 text-start">پرونده / مشاور هوشمند</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {matrixRows.map((row) => (
              <tr key={`${row.talent.code}-${row.dom.domainId}`} className="hover:bg-slate-50/70">
                <td className="py-3 px-4">
                  <div className="font-mono font-bold text-[#0F2942]">{row.talent.code}</div>
                  <div className="text-[11px] text-slate-500">
                    {canSeeRealPII ? getDisplayNameForCode(row.talent.code) : 'هویت محرمانه'} · {row.talent.province}
                  </div>
                  {row.rank && (
                    <div className="mt-1">
                      <TierBadge tier={row.rank.tier} tone={row.rank.tierTone} />
                    </div>
                  )}
                </td>
                <td className="py-3 px-4 font-bold text-[#0F2942]">
                  {row.domainDef?.title ?? row.dom.domainId}
                </td>
                <td className="py-3 px-4 space-y-1">
                  <div className="font-extrabold tabular-nums text-[#0F2942]">
                    {formatPersianNumber(row.dom.domainScore, 1)} از ۱۰۰
                  </div>
                  <StatusLabel
                    label={row.dom.proficiency}
                    tone={
                      row.dom.proficiency === 'سرآمد'
                        ? 'gold'
                        : row.dom.proficiency === 'پیشرفته'
                        ? 'emerald'
                        : 'blue'
                    }
                  />
                </td>
                <td className="py-3 px-4 text-slate-700 max-w-xs leading-relaxed">
                  {row.dom.evidence}
                </td>
                <td className="py-3 px-4 max-w-xs space-y-1">
                  <div className="text-[11px] text-amber-800">
                    <strong>نیاز آموزشی:</strong> {row.dom.trainingGaps.join('، ')}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    <strong>مسیر رشد:</strong> {row.dom.growthPath}
                  </div>
                </td>
                <td className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => openTalentDossier(row.talent.code)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#B48A3E]/15 text-[#8A6522] border border-[#B48A3E]/40 rounded-lg font-semibold hover:bg-[#B48A3E]/25 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>پرونده و تحلیل AI</span>
                  </button>
                </td>
              </tr>
            ))}
            {matrixRows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  موردی با فیلترهای انتخاب‌شده یافت نشد.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Assign Specialized Domain Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-5 shadow-xl text-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-[#0F2942]">انتساب حوزه تخصصی حقوقی به نشان‌دار</h3>
              <button type="button" onClick={() => setShowAssignModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleAssignDomain} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">کد نشان‌دار</label>
                  <select
                    value={targetTalentCode}
                    onChange={(e) => setTargetTalentCode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-mono"
                  >
                    {state.talents.map((t) => (
                      <option key={t.code} value={t.code}>{t.code}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">حوزه تخصصی (از ۱۰ حوزه)</label>
                  <select
                    value={assignDomainId}
                    onChange={(e) => setAssignDomainId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {OFFICIAL_DOMAINS.map((d) => (
                      <option key={d.id} value={d.id}>{d.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">سطح توانمندی</label>
                  <select
                    value={assignProf}
                    onChange={(e) => setAssignProf(e.target.value as TalentDomainProfile['proficiency'])}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="سرآمد">سرآمد</option>
                    <option value="پیشرفته">پیشرفته</option>
                    <option value="متوسط">متوسط</option>
                    <option value="مقدماتی">مقدماتی</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">امتیاز حوزه (۰ تا ۱۰۰)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={assignScore}
                    onChange={(e) => setAssignScore(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">شواهد احراز حوزه</label>
                <textarea
                  rows={2}
                  required
                  value={assignEvidence}
                  onChange={(e) => setAssignEvidence(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <input
                value={assignGap}
                onChange={(e) => setAssignGap(e.target.value)}
                placeholder="نیاز یا شکاف آموزشی اصلی..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
              <input
                value={assignPath}
                onChange={(e) => setAssignPath(e.target.value)}
                placeholder="مسیر پرورش پیشنهادی..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAssignModal(false)} className="px-4 py-2 border border-slate-200 rounded-lg">
                  انصراف
                </button>
                <button type="submit" className="px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg">
                  ذخیره در بانک حوزه‌ها
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
