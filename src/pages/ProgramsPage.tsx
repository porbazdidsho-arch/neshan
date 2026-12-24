import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Plus, Send, Trash2, X } from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import {
  AXES_META,
  computeMeanAndSd,
  equateScore,
  INDICATOR_MAP,
  OFFICIAL_INDICATORS,
  PROGRAM_CATEGORIES,
} from '../engine/scoring';
import { EvaluationRecord, ProgramCategory, ProgramEvent, ProgramRubricItem } from '../types';
import { generateProgramCode } from '../utils/codeGenerator';
import { formatJalaliShort, formatPersianNumber, toPersianDigits } from '../utils/jalali';
import { StatusLabel } from '../components/TierBadge';

export const ProgramsPage: React.FC = () => {
  const { state, activeRole, updateState, notify, currentActorName } = useNeshan();

  const [cohortFilter, setCohortFilter] = useState<'همه' | 'دانش‌آموزی' | 'دانشجویی' | 'مشترک'>('همه');
  const [catFilter, setCatFilter] = useState<'همه' | ProgramCategory>('همه');
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [showBuilder, setShowBuilder] = useState(false);

  // Dynamic Program Rubric Builder state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProgramCategory>('رقابتی');
  const [targetCohort, setTargetCohort] = useState<'دانش‌آموزی' | 'دانشجویی' | 'مشترک'>('دانشجویی');
  const [province, setProvince] = useState('تهران');
  const [objectives, setObjectives] = useState('');
  const [selectedEvaluators, setSelectedEvaluators] = useState<string[]>(['AR-000051', 'AR-000052']);
  const [rubric, setRubric] = useState<ProgramRubricItem[]>([
    { indicatorId: 'A2', axis: 'A', weight: 50 },
    { indicatorId: 'M2', axis: 'M', weight: 50 },
  ]);

  // Add Participant Score inside selected program
  const [partTalentCode, setPartTalentCode] = useState('');
  const [partScores, setPartScores] = useState<Record<string, string>>({});

  const canManage =
    activeRole === 'super_admin' ||
    activeRole === 'program_manager' ||
    activeRole === 'eval_manager';

  const filteredPrograms = useMemo(() => {
    return state.programs.filter((p) => {
      if (cohortFilter !== 'همه' && p.targetCohort !== cohortFilter) return false;
      if (catFilter !== 'همه' && p.category !== catFilter) return false;
      return true;
    });
  }, [state.programs, cohortFilter, catFilter]);

  const selectedProgram = useMemo(
    () => state.programs.find((p) => p.code === selectedCode) ?? null,
    [state.programs, selectedCode]
  );

  const rubricWeightSum = rubric.reduce((acc, r) => acc + r.weight, 0);

  const handleAddRubricRow = () => {
    const unused = OFFICIAL_INDICATORS.find((i) => !rubric.some((r) => r.indicatorId === i.id));
    if (!unused) return;
    setRubric([...rubric, { indicatorId: unused.id, axis: unused.axis, weight: 0 }]);
  };

  const handleCreateProgram = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('عنوان برنامه الزامی است.', 'error');
      return;
    }
    if (rubric.length === 0 || rubricWeightSum !== 100) {
      notify('مجموع وزن سنجه‌های فرم ارزیابی برنامه باید دقیقاً ۱۰۰٪ باشد.', 'error');
      return;
    }
    const newCode = generateProgramCode(
      state.programs.map((p) => p.code),
      state.codeTemplates.academicYear
    );
    const nowIso = new Date().toISOString();
    const newProgram: ProgramEvent = {
      code: newCode,
      title: title.trim(),
      category,
      targetCohort,
      startDate: nowIso,
      endDate: new Date(Date.now() + 14 * 86400000).toISOString(),
      province,
      objectives: objectives.trim() || 'ارزیابی تخصصی و مستند استعدادهای حقوقی و قضایی.',
      evaluatorCodes: selectedEvaluators.length ? selectedEvaluators : ['AR-000051'],
      rubric,
      participants: [],
      status: 'در حال اجرا',
      resources: ['شیوه‌نامه رسمی اجرای برنامه'],
    };

    updateState(
      (prev) => ({ ...prev, programs: [newProgram, ...prev.programs] }),
      {
        action: `تعریف برنامه جدید (${newCode})`,
        category: 'برنامه',
        targetCode: newCode,
        details: `${newProgram.title} — ${rubric.length} سنجه با وزن‌دهی ۱۰۰٪`,
      }
    );
    notify(`برنامه ${newCode} با فرم ارزیابی اختصاصی ایجاد شد.`, 'success');
    setShowBuilder(false);
    setTitle('');
    setObjectives('');
    setSelectedCode(newCode);
  };

  const handleAddParticipantScore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProgram || !partTalentCode) return;

    const scoresNum: Record<string, number> = {};
    let weightedRaw = 0;
    for (const r of selectedProgram.rubric) {
      const val = Math.max(0, Math.min(100, Number(partScores[r.indicatorId] ?? 80)));
      scoresNum[r.indicatorId] = val;
      weightedRaw += val * (r.weight / 100);
    }
    weightedRaw = Math.round(weightedRaw * 100) / 100;

    const allRaws = [
      ...selectedProgram.participants
        .filter((p) => p.talentCode !== partTalentCode)
        .map((p) => p.rawTotal),
      weightedRaw,
    ];
    const stats = computeMeanAndSd(allRaws);

    updateState((prev) => ({
      ...prev,
      programs: prev.programs.map((prog) => {
        if (prog.code !== selectedProgram.code) return prog;
        const others = prog.participants.filter((p) => p.talentCode !== partTalentCode);
        const updatedList = [
          ...others,
          {
            talentCode: partTalentCode,
            indicatorScores: scoresNum,
            rawTotal: weightedRaw,
            equatedTotal: equateScore(weightedRaw, stats.mean, stats.sd, stats.n),
            evaluatorCode: prog.evaluatorCodes[0] ?? 'AR-000051',
          },
        ].map((p) => ({
          ...p,
          equatedTotal: equateScore(p.rawTotal, stats.mean, stats.sd, stats.n),
        }));
        return {
          ...prog,
          participants: updatedList,
          status: prog.status === 'منتقل‌شده به کارنامه' ? 'در انتظار تأیید' : prog.status,
        };
      }),
    }));

    notify(`نمره شرکت‌کننده ${partTalentCode} ثبت و با مدل بیزین هم‌تراز شد.`, 'success');
    setPartTalentCode('');
    setPartScores({});
  };

  const handlePushToReportCards = () => {
    if (!selectedProgram || selectedProgram.participants.length === 0) {
      notify('ابتدا حداقل یک شرکت‌کننده و نمره در برنامه ثبت کنید.', 'warning');
      return;
    }

    const stats = computeMeanAndSd(selectedProgram.participants.map((p) => p.rawTotal));
    const nowIso = new Date().toISOString();
    const newEvals: EvaluationRecord[] = [];

    for (const part of selectedProgram.participants) {
      const talent = state.talents.find((t) => t.code === part.talentCode);
      if (!talent) continue;

      for (const r of selectedProgram.rubric) {
        const raw = part.indicatorScores[r.indicatorId] ?? part.rawTotal;
        const eq = equateScore(raw, stats.mean, stats.sd, stats.n);
        newEvals.push({
          id: `EV-PRG-${selectedProgram.code}-${part.talentCode}-${r.indicatorId}-${Date.now()}`,
          talentCode: part.talentCode,
          cohort: talent.cohort,
          cycleId: `PRG-${selectedProgram.code}`,
          programCode: selectedProgram.code,
          programTitle: selectedProgram.title,
          axis: r.axis,
          indicatorId: r.indicatorId,
          date: nowIso,
          raters: [
            {
              evaluatorCode: part.evaluatorCode,
              score: raw,
              evidence: `انتقال خودکار از برنامه ${selectedProgram.code} (میانگین برنامه: ${stats.mean}، انحراف معیار: ${stats.sd})`,
              submittedAt: nowIso,
            },
          ],
          adjudicationStatus: 'توافق ارزیابان',
          rawScore: raw,
          equatedScore: eq,
          programStats: stats,
          verificationStatus: r.axis === 'O' ? 'احرازشده' : undefined,
          finalized: true,
          approvedBy: currentActorName,
          approvedAt: nowIso,
          revisions: [],
        });
      }
    }

    updateState(
      (prev) => ({
        ...prev,
        evaluations: [...newEvals, ...prev.evaluations],
        programs: prev.programs.map((p) =>
          p.code === selectedProgram.code
            ? { ...p, status: 'منتقل‌شده به کارنامه', pushedToReportCardAt: nowIso }
            : p
        ),
      }),
      {
        action: `تأیید و انتقال خودکار نمرات برنامه ${selectedProgram.code} به کارنامه‌ها`,
        category: 'برنامه',
        targetCode: selectedProgram.code,
        details: `${newEvals.length} رکورد سنجه هم‌ترازشده برای ${selectedProgram.participants.length} نشان‌دار ثبت و رتبه‌بندی بازمحاسبه شد.`,
      }
    );

    notify(
      `نمرات هم‌ترازشده ${toPersianDigits(selectedProgram.participants.length)} نشان‌دار با موفقیت به کارنامه الکترونیکی منتقل شد!`,
      'success'
    );
  };

  if (selectedProgram) {
    const stats = computeMeanAndSd(selectedProgram.participants.map((p) => p.rawTotal));
    const eligibleTalents = state.talents.filter((t) => {
      if (selectedProgram.targetCohort === 'دانش‌آموزی') return t.cohort === 'SD';
      if (selectedProgram.targetCohort === 'دانشجویی') return t.cohort === 'SJ';
      return true;
    });

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedCode(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <ArrowRight className="w-4 h-4" />
              <span>بازگشت به برنامه‌ها</span>
            </button>
            <div>
              <h1 className="text-lg font-bold text-[#0F2942]">{selectedProgram.title}</h1>
              <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                <span className="font-mono font-bold text-[#0F2942]">{selectedProgram.code}</span>
                <span>·</span>
                <span>دسته: {selectedProgram.category}</span>
                <span>·</span>
                <span>مخاطب: {selectedProgram.targetCohort}</span>
              </div>
            </div>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={handlePushToReportCards}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800"
            >
              <Send className="w-3.5 h-3.5" />
              <span>تأیید و انتقال خودکار به کارنامه نشان‌دارها</span>
            </button>
          )}
        </div>

        {/* Program Stats & Rubric */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
            <div className="font-bold text-[#0F2942]">آمار هم‌ترازی بیزین برنامه</div>
            <div className="flex justify-between"><span className="text-slate-500">وضعیت</span><StatusLabel label={selectedProgram.status} tone={selectedProgram.status === 'منتقل‌شده به کارنامه' ? 'emerald' : 'amber'} /></div>
            <div className="flex justify-between"><span className="text-slate-500">تعداد شرکت‌کنندگان (n)</span><strong className="tabular-nums">{toPersianDigits(stats.n)}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">میانگین خام برنامه</span><strong className="tabular-nums">{formatPersianNumber(stats.mean, 1)}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">انحراف معیار (SD)</span><strong className="tabular-nums">{formatPersianNumber(stats.sd, 1)}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">ارزیابان مجاز</span><span className="font-mono">{selectedProgram.evaluatorCodes.join('، ')}</span></div>
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4">
            <div className="font-bold text-[#0F2942] mb-2">فرم ارزیابی اختصاصی برنامه (سنجه‌ها و وزن‌ها)</div>
            <p className="text-slate-600 mb-3">{selectedProgram.objectives}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {selectedProgram.rubric.map((r) => (
                <div key={r.indicatorId} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="flex justify-between font-bold text-[#0F2942]">
                    <span>{AXES_META[r.axis].title}</span>
                    <span className="tabular-nums text-[#B48A3E]">{toPersianDigits(r.weight)}٪</span>
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    {INDICATOR_MAP[r.indicatorId]?.title ?? r.indicatorId}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Participant Scores Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-200 font-bold text-xs text-[#0F2942]">
            شرکت‌کنندگان و مقایسه نمره خام در برابر نمره هم‌ترازشده (Empirical Bayes)
          </div>
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2.5 px-4 text-start">کد نشان‌دار</th>
                {selectedProgram.rubric.map((r) => (
                  <th key={r.indicatorId} className="py-2.5 px-3 text-start">
                    {INDICATOR_MAP[r.indicatorId]?.title} ({toPersianDigits(r.weight)}٪)
                  </th>
                ))}
                <th className="py-2.5 px-4 text-start">نمره خام</th>
                <th className="py-2.5 px-4 text-start">نمره هم‌ترازشده</th>
                <th className="py-2.5 px-4 text-start">کد ارزیاب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {selectedProgram.participants.map((p) => (
                <tr key={p.talentCode}>
                  <td className="py-2.5 px-4 font-mono font-bold text-[#0F2942]">{p.talentCode}</td>
                  {selectedProgram.rubric.map((r) => (
                    <td key={r.indicatorId} className="py-2.5 px-3 tabular-nums">
                      {toPersianDigits(p.indicatorScores[r.indicatorId] ?? '—')}
                    </td>
                  ))}
                  <td className="py-2.5 px-4 tabular-nums font-semibold">{formatPersianNumber(p.rawTotal, 1)}</td>
                  <td className="py-2.5 px-4 tabular-nums font-extrabold text-emerald-700">{formatPersianNumber(p.equatedTotal, 1)}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-500">{p.evaluatorCode}</td>
                </tr>
              ))}
              {selectedProgram.participants.length === 0 && (
                <tr>
                  <td colSpan={selectedProgram.rubric.length + 4} className="py-6 text-center text-slate-500">
                    هنوز شرکت‌کننده‌ای ثبت نشده است. از فرم پایین شرکت‌کننده اضافه کنید.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Add Participant Score Form */}
        {(canManage || activeRole === 'evaluator') && (
          <form onSubmit={handleAddParticipantScore} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
            <div className="font-bold text-[#0F2942]">ثبت نمره شرکت‌کننده جدید در این برنامه (ارزیابی کور)</div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">کد نشان‌دار</label>
                <select
                  required
                  value={partTalentCode}
                  onChange={(e) => setPartTalentCode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-mono"
                >
                  <option value="">انتخاب کد...</option>
                  {eligibleTalents.map((t) => (
                    <option key={t.code} value={t.code}>{t.code}</option>
                  ))}
                </select>
              </div>
              {selectedProgram.rubric.map((r) => (
                <div key={r.indicatorId}>
                  <label className="block font-semibold text-slate-600 mb-1 truncate">
                    {INDICATOR_MAP[r.indicatorId]?.title}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={partScores[r.indicatorId] ?? ''}
                    onChange={(e) =>
                      setPartScores((prev) => ({ ...prev, [r.indicatorId]: e.target.value }))
                    }
                    placeholder="۰ تا ۱۰۰"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>ثبت و هم‌ترازی نمره</span>
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F2942]">برنامه‌ها و رویدادهای سنجش و پرورش</h1>
          <p className="text-xs text-slate-500 mt-1">
            ۸ دسته رسمی برنامه، فرم‌ساز پویا برای سنجه‌های هر رویداد، و انتقال خودکار نمرات هم‌ترازشده به کارنامه
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowBuilder(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-lg hover:bg-[#163A5C] self-start"
          >
            <Plus className="w-4 h-4" />
            <span>تعریف برنامه و فرم ارزیابی جدید</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['همه', 'دانش‌آموزی', 'دانشجویی', 'مشترک'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCohortFilter(c)}
              className={`px-3 py-1.5 font-semibold rounded-md ${
                cohortFilter === c ? 'bg-white text-[#0F2942] shadow-xs' : 'text-slate-600'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'همه' | ProgramCategory)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-lg font-medium text-slate-700"
        >
          <option value="همه">همه ۸ دسته برنامه</option>
          {PROGRAM_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
      </div>

      {/* Program Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredPrograms.map((p) => (
          <div
            key={p.code}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#0F2942]/40 transition-colors"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#0F2942]">{p.code}</span>
                <StatusLabel
                  label={p.status}
                  tone={
                    p.status === 'منتقل‌شده به کارنامه'
                      ? 'emerald'
                      : p.status === 'در انتظار تأیید'
                      ? 'amber'
                      : 'blue'
                  }
                />
              </div>
              <h3 className="text-sm font-bold text-[#0F2942]">{p.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{p.objectives}</p>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 pt-1">
                <span>دسته: {p.category}</span>
                <span>·</span>
                <span>مخاطب: {p.targetCohort}</span>
                <span>·</span>
                <span>استان: {p.province}</span>
                <span>·</span>
                <span className="tabular-nums">{formatJalaliShort(p.startDate)}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <div className="text-slate-600 tabular-nums">
                {toPersianDigits(p.rubric.length)} سنجه · {toPersianDigits(p.participants.length)} شرکت‌کننده
              </div>
              <button
                type="button"
                onClick={() => setSelectedCode(p.code)}
                className="font-semibold text-[#0F2942] hover:text-[#B48A3E] hover:underline"
              >
                مدیریت نمرات و انتقال به کارنامه
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Dynamic Program Rubric Builder Modal */}
      {showBuilder && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full p-5 shadow-2xl max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-sm font-bold text-[#0F2942]">فرم‌ساز پویا: تعریف برنامه و سنجه‌های ارزیابی</h3>
              <button type="button" onClick={() => setShowBuilder(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreateProgram} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">عنوان برنامه یا رویداد</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثلاً: مسابقه ملی نگارش دادخواست و لایحه ۱۴۰۵"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">دسته برنامه (از ۸ دسته رسمی)</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProgramCategory)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {PROGRAM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">جامعه هدف</label>
                  <select
                    value={targetCohort}
                    onChange={(e) => setTargetCohort(e.target.value as 'دانش‌آموزی' | 'دانشجویی' | 'مشترک')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="دانش‌آموزی">دانش‌آموزی</option>
                    <option value="دانشجویی">دانشجویی</option>
                    <option value="مشترک">مشترک</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">استان میزبان</label>
                  <select
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {Object.keys(state.provinces).map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ارزیابان برنامه</label>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {state.evaluators.map((ev) => {
                      const active = selectedEvaluators.includes(ev.code);
                      return (
                        <button
                          key={ev.code}
                          type="button"
                          onClick={() =>
                            setSelectedEvaluators((prev) =>
                              active ? prev.filter((x) => x !== ev.code) : [...prev, ev.code]
                            )
                          }
                          className={`px-2 py-1 rounded border font-mono text-[11px] ${
                            active
                              ? 'bg-[#0F2942] text-white border-[#0F2942]'
                              : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {ev.code}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">اهداف برنامه</label>
                  <textarea
                    rows={2}
                    value={objectives}
                    onChange={(e) => setObjectives(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              {/* Dynamic Rubric Rows */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0F2942]">
                    سنجه‌های ارزیابی برنامه (مجموع وزن:{' '}
                    <span className={rubricWeightSum === 100 ? 'text-emerald-700' : 'text-rose-700'}>
                      {toPersianDigits(rubricWeightSum)}٪
                    </span>
                    )
                  </span>
                  <button
                    type="button"
                    onClick={handleAddRubricRow}
                    className="text-xs font-semibold text-[#0F2942] hover:underline"
                  >
                    + افزودن سنجه
                  </button>
                </div>
                {rubric.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select
                      value={row.indicatorId}
                      onChange={(e) => {
                        const ind = INDICATOR_MAP[e.target.value];
                        if (!ind) return;
                        setRubric((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, indicatorId: ind.id, axis: ind.axis } : item
                          )
                        );
                      }}
                      className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                    >
                      {OFFICIAL_INDICATORS.map((ind) => (
                        <option key={ind.id} value={ind.id}>
                          [{AXES_META[ind.axis].title}] {ind.title}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={row.weight}
                      onChange={(e) =>
                        setRubric((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, weight: Number(e.target.value) || 0 } : item
                          )
                        )
                      }
                      className="w-20 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg tabular-nums text-center font-bold"
                    />
                    <span className="text-slate-500">٪</span>
                    <button
                      type="button"
                      onClick={() => setRubric((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowBuilder(false)} className="px-4 py-2 border border-slate-200 rounded-lg">
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg hover:bg-[#163A5C]"
                >
                  ثبت برنامه جدید
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
