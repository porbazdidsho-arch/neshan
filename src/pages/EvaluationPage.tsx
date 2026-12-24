import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  EyeOff,
  FileWarning,
  Gavel,
  Scale,
  ShieldAlert,
  UserPlus,
  X,
} from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import {
  AXES_META,
  AXIS_ORDER,
  equateScore,
  INDICATOR_MAP,
  OFFICIAL_INDICATORS,
  resolveMultiRaterScore,
} from '../engine/scoring';
import { AxisKey, EvaluationRecord, VerificationStatus } from '../types';
import { generateEvaluatorCode } from '../utils/codeGenerator';
import { formatJalaliShort, formatPersianNumber, toPersianDigits } from '../utils/jalali';
import { StatusLabel } from '../components/TierBadge';

type EvalTab = 'framework' | 'blind_entry' | 'adjudication' | 'appeals' | 'evaluators';

export const EvaluationPage: React.FC = () => {
  const {
    state,
    activeRole,
    activeRuleVersion,
    updateState,
    notify,
    currentActorName,
  } = useNeshan();

  const defaultTab: EvalTab = activeRole === 'evaluator' ? 'blind_entry' : 'adjudication';
  const [tab, setTab] = useState<EvalTab>(defaultTab);

  // Blind Score Entry Form (ZERO PII!)
  const [selectedCode, setSelectedCode] = useState(state.talents[0]?.code ?? '');
  const [selectedAxis, setSelectedAxis] = useState<AxisKey>('A');
  const [selectedIndicator, setSelectedIndicator] = useState('A1');
  const [selectedEvaluator, setSelectedEvaluator] = useState(state.evaluators[0]?.code ?? 'AR-000051');
  const [cycleId, setCycleId] = useState('CYC-1405-1');
  const [programTitle, setProgramTitle] = useState('ارزیابی دوره‌ای پاییز ۱۴۰۵');
  const [scoreInput, setScoreInput] = useState('82');
  const [evidenceInput, setEvidenceInput] = useState('');
  const [attachmentRef, setAttachmentRef] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('احرازشده');
  const [fraudFlag, setFraudFlag] = useState(false);

  // 3rd Rater Adjudication Modal State
  const [adjudicatingEval, setAdjudicatingEval] = useState<EvaluationRecord | null>(null);
  const [adjEvaluatorCode, setAdjEvaluatorCode] = useState('AR-000054');
  const [adjScore, setAdjScore] = useState('78');
  const [adjEvidence, setAdjEvidence] = useState('');

  // Post-Approval Revision Modal State
  const [revisingEval, setRevisingEval] = useState<EvaluationRecord | null>(null);
  const [revNewScore, setRevNewScore] = useState('');
  const [revReason, setRevReason] = useState('');

  // New Appeal Form
  const [showAppealModal, setShowAppealModal] = useState(false);
  const [appealEvalId, setAppealEvalId] = useState(state.evaluations[0]?.id ?? '');
  const [appealReason, setAppealReason] = useState('');

  // New Evaluator Form
  const [showNewEvalModal, setShowNewEvalModal] = useState(false);
  const [newEvalName, setNewEvalName] = useState('');
  const [newEvalSpec, setNewEvalSpec] = useState('');
  const [newEvalProv, setNewEvalProv] = useState('تهران');

  const canEnterBlindScore =
    activeRole === 'super_admin' ||
    activeRole === 'eval_manager' ||
    activeRole === 'evaluator' ||
    activeRole === 'program_manager';

  const canAdjudicateOrApprove =
    activeRole === 'super_admin' || activeRole === 'eval_manager';

  const axisIndicators = useMemo(
    () => OFFICIAL_INDICATORS.filter((i) => i.axis === selectedAxis),
    [selectedAxis]
  );

  const discrepancyCount = useMemo(
    () =>
      state.evaluations.filter(
        (e) => e.adjudicationStatus === 'اختلاف معنادار — نیازمند ارزیاب سوم'
      ).length,
    [state.evaluations]
  );

  const handleAxisChange = (axis: AxisKey) => {
    setSelectedAxis(axis);
    const firstInd = OFFICIAL_INDICATORS.find((i) => i.axis === axis);
    if (firstInd) setSelectedIndicator(firstInd.id);
  };

  const handleSubmitBlindScore = (e: React.FormEvent) => {
    e.preventDefault();
    const numericScore = Number(scoreInput);
    if (Number.isNaN(numericScore) || numericScore < 0 || numericScore > 100) {
      notify('نمره باید عددی بین ۰ تا ۱۰۰ باشد.', 'error');
      return;
    }
    if (!evidenceInput.trim()) {
      notify('ثبت مستندات و شواهد ارزیابی مطابق ماده ۱۶-۱ الزامی است.', 'error');
      return;
    }

    const talent = state.talents.find((t) => t.code === selectedCode);
    if (!talent) return;

    const existing = state.evaluations.find(
      (ev) =>
        ev.talentCode === selectedCode &&
        ev.cycleId === cycleId &&
        ev.indicatorId === selectedIndicator
    );

    // Prevent duplicate scoring by same evaluator in same cycle
    if (existing && existing.raters.some((r) => r.evaluatorCode === selectedEvaluator)) {
      notify(
        `ارزیاب ${selectedEvaluator} قبلاً برای سنجه ${selectedIndicator} در دوره ${cycleId} نمره ثبت کرده است (جلوگیری از محاسبه تکراری).`,
        'error'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const newRater = {
      evaluatorCode: selectedEvaluator,
      score: numericScore,
      evidence: evidenceInput.trim(),
      attachmentRef: attachmentRef.trim() || undefined,
      submittedAt: nowIso,
    };

    const progMean = 73;
    const progSd = 11.5;
    const progN = 24;

    if (existing) {
      // Append as 2nd (or 3rd) rater & recompute adjudication
      const updatedRaters = [...existing.raters, newRater];
      const resolved = resolveMultiRaterScore(
        updatedRaters,
        activeRuleVersion.discrepancyThreshold
      );
      const eq = equateScore(resolved.rawScore, progMean, progSd, progN);

      updateState(
        (prev) => ({
          ...prev,
          evaluations: prev.evaluations.map((ev) =>
            ev.id === existing.id
              ? {
                  ...ev,
                  raters: updatedRaters,
                  rawScore: resolved.rawScore,
                  equatedScore: eq,
                  adjudicationStatus: resolved.status,
                  finalized: !resolved.blocked,
                  verificationStatus:
                    selectedAxis === 'O' ? verificationStatus : ev.verificationStatus,
                  fraudFlag: selectedAxis === 'O' ? fraudFlag : ev.fraudFlag,
                }
              : ev
          ),
          notifications: resolved.blocked
            ? [
                {
                  id: `NOT-${Date.now()}`,
                  title: `اختلاف معنادار ارزیابی (${selectedCode})`,
                  description: `اختلاف ${toPersianDigits(resolved.discrepancy)} نمره‌ای در سنجه ${
                    INDICATOR_MAP[selectedIndicator]?.title
                  } ثبت شد؛ تعیین ارزیاب سوم الزامی است.`,
                  type: 'اختلاف ارزیابی',
                  severity: 'danger',
                  createdAt: nowIso,
                  read: false,
                  targetMenu: 'evaluation',
                  targetCode: selectedCode,
                },
                ...prev.notifications,
              ]
            : prev.notifications,
        }),
        {
          action: `ثبت نمره کور ارزیاب ${selectedEvaluator} برای ${selectedCode}`,
          category: 'تغییر نمره',
          targetCode: selectedCode,
          details: `سنجه ${selectedIndicator} — نمره ${numericScore} | وضعیت داوری: ${resolved.status}`,
        }
      );

      if (resolved.blocked) {
        notify(
          `هشدار: اختلاف بین دو ارزیاب (${toPersianDigits(resolved.discrepancy)} نمره) بیشتر از آستانه ${toPersianDigits(
            activeRuleVersion.discrepancyThreshold
          )} است! تأیید مسدود و به داور سوم ارجاع شد.`,
          'warning'
        );
      } else {
        notify('نمره ارزیاب دوم ثبت و با هم‌ترازی بیزین در کارنامه اعمال شد.', 'success');
      }
    } else {
      const eq = equateScore(numericScore, progMean, progSd, progN);
      const created: EvaluationRecord = {
        id: `EV-${Date.now()}`,
        talentCode: selectedCode,
        cohort: talent.cohort,
        cycleId,
        programTitle: programTitle.trim() || 'ارزیابی دوره‌ای',
        axis: selectedAxis,
        indicatorId: selectedIndicator,
        date: nowIso,
        raters: [newRater],
        adjudicationStatus: 'تک‌ارزیاب',
        rawScore: numericScore,
        equatedScore: eq,
        programStats: { mean: progMean, sd: progSd, n: progN },
        verificationStatus: selectedAxis === 'O' ? verificationStatus : undefined,
        fraudFlag: selectedAxis === 'O' ? fraudFlag : false,
        finalized: true,
        approvedBy: currentActorName,
        approvedAt: nowIso,
        revisions: [],
      };

      updateState(
        (prev) => ({
          ...prev,
          evaluations: [created, ...prev.evaluations],
        }),
        {
          action: `ثبت ارزیابی کور جدید (${selectedCode} / ${selectedIndicator})`,
          category: 'تغییر نمره',
          targetCode: selectedCode,
          details: `ارزیاب ${selectedEvaluator} · نمره خام ${numericScore} · هم‌ترازشده ${eq}`,
        }
      );
      notify(`نمره کور ثبت شد (خام: ${toPersianDigits(numericScore)} ← هم‌ترازشده: ${toPersianDigits(eq)}).`, 'success');
    }

    setEvidenceInput('');
    setAttachmentRef('');
  };

  const handleSubmitThirdRater = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjudicatingEval) return;
    const score = Number(adjScore);
    if (Number.isNaN(score) || score < 0 || score > 100) {
      notify('نمره داور سوم باید بین ۰ تا ۱۰۰ باشد.', 'error');
      return;
    }
    if (adjudicatingEval.raters.some((r) => r.evaluatorCode === adjEvaluatorCode)) {
      notify('داور سوم باید ارزیاب مستقل و متفاوت از دو ارزیاب اولیه باشد.', 'error');
      return;
    }

    const nowIso = new Date().toISOString();
    const updatedRaters = [
      ...adjudicatingEval.raters,
      {
        evaluatorCode: adjEvaluatorCode,
        score,
        evidence: adjEvidence.trim() || 'داوری سوم رسمی جهت خنثی‌سازی نمره پرت و رفع اختلاف.',
        submittedAt: nowIso,
        isAdjudicator: true,
      },
    ];
    const resolved = resolveMultiRaterScore(
      updatedRaters,
      activeRuleVersion.discrepancyThreshold
    );
    const stats = adjudicatingEval.programStats ?? { mean: 73, sd: 11.5, n: 24 };
    const eq = equateScore(resolved.rawScore, stats.mean, stats.sd, stats.n);

    updateState(
      (prev) => ({
        ...prev,
        evaluations: prev.evaluations.map((ev) =>
          ev.id === adjudicatingEval.id
            ? {
                ...ev,
                raters: updatedRaters,
                assignedAdjudicatorCode: adjEvaluatorCode,
                rawScore: resolved.rawScore,
                equatedScore: eq,
                adjudicationStatus: resolved.status,
                finalized: true,
                approvedBy: currentActorName,
                approvedAt: nowIso,
              }
            : ev
        ),
      }),
      {
        action: `تعیین تکلیف با داور سوم (${adjEvaluatorCode}) برای ${adjudicatingEval.talentCode}`,
        category: 'تغییر نمره',
        targetCode: adjudicatingEval.talentCode,
        details: `نمره داور سوم: ${score} | میانگین دو نمره نزدیک‌تر: ${resolved.rawScore} | هم‌ترازشده: ${eq}`,
        reason: adjEvidence.trim() || 'اعمال الگوریتم رفع اختلاف > ۱۵ نمره',
      }
    );

    notify(
      `داوری سوم ثبت شد! میانگین دو نمره نزدیک‌تر (${toPersianDigits(resolved.rawScore)}) با هم‌ترازی (${toPersianDigits(eq)}) نهایی گردید.`,
      'success'
    );
    setAdjudicatingEval(null);
    setAdjEvidence('');
  };

  const handleSubmitRevision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisingEval) return;
    const newRaw = Number(revNewScore);
    if (Number.isNaN(newRaw) || newRaw < 0 || newRaw > 100 || !revReason.trim()) {
      notify('وارد کردن نمره معتبر (۰ تا ۱۰۰) و علت مکتوب الزامی است.', 'error');
      return;
    }
    const stats = revisingEval.programStats ?? { mean: 73, sd: 11.5, n: 24 };
    const newEq = equateScore(newRaw, stats.mean, stats.sd, stats.n);
    const nowIso = new Date().toISOString();

    updateState(
      (prev) => ({
        ...prev,
        evaluations: prev.evaluations.map((ev) =>
          ev.id === revisingEval.id
            ? {
                ...ev,
                rawScore: newRaw,
                equatedScore: newEq,
                revisions: [
                  {
                    id: `REV-${Date.now()}`,
                    date: nowIso,
                    oldScore: ev.rawScore,
                    newScore: newRaw,
                    reason: revReason.trim(),
                    approvedBy: currentActorName,
                  },
                  ...ev.revisions,
                ],
              }
            : ev
        ),
      }),
      {
        action: `اصلاح نمره نهایی‌شده (${revisingEval.talentCode} / ${revisingEval.indicatorId})`,
        category: 'تغییر نمره',
        targetCode: revisingEval.talentCode,
        details: `تغییر نمره خام از ${revisingEval.rawScore} به ${newRaw} (هم‌ترازشده جدید: ${newEq})`,
        reason: revReason.trim(),
      }
    );

    notify('اصلاح نمره با مجوز ثبت و در تاریخچه حسابرسی قفل شد.', 'success');
    setRevisingEval(null);
    setRevReason('');
    setRevNewScore('');
  };

  const handleCreateAppeal = (e: React.FormEvent) => {
    e.preventDefault();
    const ev = state.evaluations.find((x) => x.id === appealEvalId);
    if (!ev || !appealReason.trim()) return;
    updateState(
      (prev) => ({
        ...prev,
        appeals: [
          {
            id: `APL-${Date.now().toString().slice(-4)}`,
            evaluationId: ev.id,
            talentCode: ev.talentCode,
            indicatorId: ev.indicatorId,
            submittedBy: currentActorName,
            submittedAt: new Date().toISOString(),
            reason: appealReason.trim(),
            status: 'ثبت‌شده',
          },
          ...prev.appeals,
        ],
      }),
      {
        action: `ثبت درخواست اعتراض نمره (${ev.talentCode})`,
        category: 'تغییر نمره',
        targetCode: ev.talentCode,
        details: `اعتراض به سنجه ${ev.indicatorId}`,
        reason: appealReason.trim(),
      }
    );
    notify('درخواست اعتراض و بازبینی با موفقیت ثبت شد.', 'success');
    setShowAppealModal(false);
    setAppealReason('');
  };

  const handleResolveAppeal = (appealId: string, accept: boolean) => {
    const appeal = state.appeals.find((a) => a.id === appealId);
    if (!appeal) return;
    const nowIso = new Date().toISOString();

    updateState(
      (prev) => {
        const targetEval = prev.evaluations.find((e) => e.id === appeal.evaluationId);
        const adjustedRaw = targetEval ? Math.min(100, targetEval.rawScore + 4) : undefined;
        const stats = targetEval?.programStats ?? { mean: 73, sd: 11.5, n: 24 };
        const adjustedEq =
          adjustedRaw !== undefined ? equateScore(adjustedRaw, stats.mean, stats.sd, stats.n) : undefined;

        return {
          ...prev,
          appeals: prev.appeals.map((a) =>
            a.id === appealId
              ? {
                  ...a,
                  status: accept ? 'پذیرفته‌شده' : 'ردشده',
                  resolvedBy: currentActorName,
                  resolvedAt: nowIso,
                  adjustedScore: accept ? adjustedRaw : undefined,
                  resolutionNotes: accept
                    ? 'پس از بازبینی مستندات، اعتراض وارد تشخیص داده شد و نمره اصلاح گردید.'
                    : 'پس از تطبیق پاسخنامه با کلید ارزیابی، نمره اولیه تأیید شد.',
                }
              : a
          ),
          evaluations:
            accept && targetEval && adjustedRaw !== undefined && adjustedEq !== undefined
              ? prev.evaluations.map((e) =>
                  e.id === targetEval.id
                    ? {
                        ...e,
                        rawScore: adjustedRaw,
                        equatedScore: adjustedEq,
                        revisions: [
                          {
                            id: `REV-${Date.now()}`,
                            date: nowIso,
                            oldScore: e.rawScore,
                            newScore: adjustedRaw,
                            reason: `پذیرش اعتراض ${appeal.id}`,
                            approvedBy: currentActorName,
                          },
                          ...e.revisions,
                        ],
                      }
                    : e
                )
              : prev.evaluations,
        };
      },
      {
        action: `${accept ? 'پذیرش' : 'رد'} اعتراض ${appeal.id}`,
        category: 'تغییر نمره',
        targetCode: appeal.talentCode,
        details: `رسیدگی به اعتراض سنجه ${appeal.indicatorId}`,
      }
    );
    notify(accept ? 'اعتراض پذیرفته شد و نمره کارنامه به‌روزرسانی گردید.' : 'نتیجه رد اعتراض ثبت شد.', 'success');
  };

  const handleAddEvaluator = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvalName.trim() || !newEvalSpec.trim()) return;
    const code = generateEvaluatorCode(state.evaluators.map((ev) => ev.code));
    updateState(
      (prev) => ({
        ...prev,
        evaluators: [
          ...prev.evaluators,
          {
            code,
            fullName: newEvalName.trim(),
            specialty: newEvalSpec.trim(),
            axes: ['A', 'M', 'E'],
            province: newEvalProv,
            active: true,
            joinedAt: new Date().toISOString(),
          },
        ],
      }),
      {
        action: `افزودن ارزیاب تخصصی جدید (${code})`,
        category: 'تنظیمات',
        targetCode: code,
        details: `تخصص: ${newEvalSpec.trim()}`,
      }
    );
    notify(`ارزیاب تخصصی با کد ${code} ثبت شد.`, 'success');
    setShowNewEvalModal(false);
    setNewEvalName('');
    setNewEvalSpec('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F2942]">نظام ارزیابی و استعدادسنجی (۵ محور و ۲۹ سنجه)</h1>
          <p className="text-xs text-slate-500 mt-1">
            ارزیابی کور با کد اختصاصی، هم‌ترازی آماری بیزین تجربی، کشف اختلاف معنادار (&gt;{' '}
            {toPersianDigits(activeRuleVersion.discrepancyThreshold)} نمره) و داوری سوم مستقل
          </p>
        </div>
        {discrepancyCount > 0 && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{toPersianDigits(discrepancyCount)} مورد اختلاف معنادار در انتظار داور سوم</span>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { id: 'adjudication', label: `تأیید، هم‌ترازی و داوری سوم (${toPersianDigits(discrepancyCount)})` },
            { id: 'blind_entry', label: 'ثبت نمرات کور (بدون PII)' },
            { id: 'framework', label: '۵ محور و ۲۹ سنجه رسمی' },
            { id: 'appeals', label: `اعتراض و بازبینی (${toPersianDigits(state.appeals.length)})` },
            { id: 'evaluators', label: `مدیریت ارزیابان (${toPersianDigits(state.evaluators.length)})` },
          ] as Array<{ id: EvalTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-white text-[#0F2942] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Multi-Rater Adjudication, Equating & Immutable Score Revisions */}
      {tab === 'adjudication' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-3 text-start">کد نشان‌دار</th>
                  <th className="py-3 px-3 text-start">محور / سنجه</th>
                  <th className="py-3 px-3 text-start">برنامه</th>
                  <th className="py-3 px-3 text-start">نمرات ارزیابان (AR)</th>
                  <th className="py-3 px-3 text-start">خام / هم‌تراز</th>
                  <th className="py-3 px-3 text-start">وضعیت داوری / اصالت</th>
                  <th className="py-3 px-3 text-start">اقدام</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.evaluations.map((ev) => {
                  const isBlocked =
                    ev.adjudicationStatus === 'اختلاف معنادار — نیازمند ارزیاب سوم';
                  return (
                    <tr
                      key={ev.id}
                      className={isBlocked ? 'bg-rose-50/60' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-3 px-3 font-mono font-bold text-[#0F2942]">
                        {ev.talentCode}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">
                          {INDICATOR_MAP[ev.indicatorId]?.title ?? ev.indicatorId}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          محور {AXES_META[ev.axis].title} · دوره {ev.cycleId}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 max-w-[160px] truncate">
                        {ev.programTitle}
                      </td>
                      <td className="py-3 px-3 tabular-nums">
                        <div className="flex flex-wrap gap-1.5">
                          {ev.raters.map((r, i) => (
                            <span
                              key={i}
                              className={`px-1.5 py-0.5 rounded border text-[11px] font-mono ${
                                r.isAdjudicator
                                  ? 'bg-[#B48A3E]/15 border-[#B48A3E] text-[#8A6522] font-bold'
                                  : 'bg-slate-100 border-slate-200 text-slate-700'
                              }`}
                            >
                              {r.evaluatorCode}: {toPersianDigits(r.score)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-3 tabular-nums">
                        <div className="text-slate-500">
                          خام: <strong className="text-slate-800">{formatPersianNumber(ev.rawScore, 1)}</strong>
                        </div>
                        <div className="text-[#0F2942] font-bold">
                          هم‌تراز: {formatPersianNumber(ev.equatedScore, 1)}
                        </div>
                      </td>
                      <td className="py-3 px-3 space-y-1">
                        <StatusLabel
                          label={ev.adjudicationStatus}
                          tone={
                            isBlocked
                              ? 'rose'
                              : ev.adjudicationStatus === 'تعیین تکلیف شده با داور سوم'
                              ? 'gold'
                              : 'emerald'
                          }
                        />
                        {ev.axis === 'O' && ev.verificationStatus && (
                          <div className="text-[11px] text-slate-600">
                            احراز اصالت: <strong>{ev.verificationStatus}</strong>
                            {ev.fraudFlag && <span className="text-rose-700 font-bold ms-1">(پرچم تخلف)</span>}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {isBlocked && canAdjudicateOrApprove ? (
                          <button
                            type="button"
                            onClick={() => {
                              const used = new Set(ev.raters.map((r) => r.evaluatorCode));
                              const avail = state.evaluators.find((x) => !used.has(x.code));
                              setAdjEvaluatorCode(avail?.code ?? 'AR-000054');
                              setAdjScore('76');
                              setAdjudicatingEval(ev);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-700 text-white rounded-lg text-[11px] font-semibold hover:bg-rose-800 whitespace-nowrap"
                          >
                            <Gavel className="w-3.5 h-3.5" />
                            <span>تعیین داور سوم</span>
                          </button>
                        ) : ev.finalized && canAdjudicateOrApprove ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRevisingEval(ev);
                              setRevNewScore(String(ev.rawScore));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 rounded-lg text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>بازبینی با مجوز</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">قفل‌شده</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Blind Evaluation Workspace (STRICTLY CODE ONLY — ZERO PII!) */}
      {tab === 'blind_entry' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 max-w-3xl space-y-4">
          <div className="p-3 rounded-lg bg-[#0F2942]/5 border border-[#0F2942]/20 flex items-center gap-2.5 text-xs text-[#0F2942]">
            <EyeOff className="w-4 h-4 shrink-0 text-[#B48A3E]" />
            <span>
              <strong>محیط ارزیابی کور (Blind Evaluation):</strong> در این فرم هیچ‌گونه نام واقعی یا کد ملی نمایش داده نمی‌شود و ارزیاب صرفاً بر اساس کد دائمی (SD / SJ) و مستندات نمره‌دهی می‌کند.
            </span>
          </div>

          {!canEnterBlindScore ? (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
              نقش فعلی شما مجوز ثبت نمره ارزیابی ندارد. برای آزمایش، نقش را به «ارزیاب تخصصی» یا «مدیر ارزیابی» تغییر دهید.
            </div>
          ) : (
            <form onSubmit={handleSubmitBlindScore} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">کد نشان‌دار (کور — بدون نام)</label>
                  <select
                    value={selectedCode}
                    onChange={(e) => setSelectedCode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-mono font-semibold text-[#0F2942]"
                  >
                    {state.talents.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.code} ({t.cohort === 'SD' ? 'دانش‌آموزی' : 'دانشجویی'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">کد ارزیاب تخصصی (AR)</label>
                  <select
                    value={selectedEvaluator}
                    onChange={(e) => setSelectedEvaluator(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-mono"
                  >
                    {state.evaluators.map((ev) => (
                      <option key={ev.code} value={ev.code}>
                        {ev.code} — {ev.specialty}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">محور ارزیابی</label>
                  <select
                    value={selectedAxis}
                    onChange={(e) => handleAxisChange(e.target.value as AxisKey)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {AXIS_ORDER.map((ax) => (
                      <option key={ax} value={ax}>
                        محور {AXES_META[ax].title} (وزن {toPersianDigits(activeRuleVersion.weights[ax] * 100)}٪)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">سنجه رسمی (از ۲۹ سنجه)</label>
                  <select
                    value={selectedIndicator}
                    onChange={(e) => setSelectedIndicator(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {axisIndicators.map((ind) => (
                      <option key={ind.id} value={ind.id}>
                        {ind.id} — {ind.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">دوره ارزیابی (جلوگیری از ثبت تکراری)</label>
                  <select
                    value={cycleId}
                    onChange={(e) => setCycleId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-mono"
                  >
                    <option value="CYC-1405-1">CYC-1405-1 (دوره اول ۱۴۰۵)</option>
                    <option value="CYC-1405-2">CYC-1405-2 (دوره تکمیلی ۱۴۰۵)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">عنوان برنامه / آزمون</label>
                  <input
                    value={programTitle}
                    onChange={(e) => setProgramTitle(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">نمره خام (۰ تا ۱۰۰)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={scoreInput}
                    onChange={(e) => setScoreInput(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">شناسه مستند / پیوست</label>
                  <input
                    value={attachmentRef}
                    onChange={(e) => setAttachmentRef(e.target.value)}
                    placeholder="مثلاً: DOC-1405-419"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              {/* Authenticity Axis Special Controls */}
              {selectedAxis === 'O' && (
                <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-lg grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-amber-950 mb-1">وضعیت احراز اصالت (محور O)</label>
                    <select
                      value={verificationStatus}
                      onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus)}
                      className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg"
                    >
                      <option value="احرازشده">احرازشده</option>
                      <option value="در انتظار">در انتظار راستی‌آزمایی</option>
                      <option value="ردشده">ردشده (اعمال تعلیق اصالت)</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 pt-5">
                    <input
                      id="fraud-flag-toggle"
                      type="checkbox"
                      checked={fraudFlag}
                      onChange={(e) => setFraudFlag(e.target.checked)}
                      className="w-4 h-4 accent-rose-700"
                    />
                    <label htmlFor="fraud-flag-toggle" className="font-bold text-rose-800 cursor-pointer">
                      ثبت پرچم تخلف / جعل اصالت (گیت وتو فوری)
                    </label>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  شواهد، مستندات و توضیحات ارزیاب (الزامی)
                </label>
                <textarea
                  rows={3}
                  required
                  value={evidenceInput}
                  onChange={(e) => setEvidenceInput(e.target.value)}
                  placeholder="تشریح دقیق استدلال ارزیاب بر مبنای پاسخنامه، دفاع شفاهی یا مستندات پرونده..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F2942] text-white font-semibold rounded-lg hover:bg-[#163A5C]"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>ثبت نمره کور و محاسبه هم‌ترازی بیزین</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: All 5 Axes & 29 Official Indicators + Cutoffs */}
      {tab === 'framework' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {AXIS_ORDER.map((ax) => {
              const meta = AXES_META[ax];
              const inds = OFFICIAL_INDICATORS.filter((i) => i.axis === ax);
              return (
                <div key={ax} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#0F2942]">محور {meta.title} ({ax})</h3>
                      <p className="text-[11px] text-slate-500">{meta.description}</p>
                    </div>
                    <span className="text-sm font-extrabold text-[#B48A3E] tabular-nums">
                      {toPersianDigits(Math.round(activeRuleVersion.weights[ax] * 100))}٪
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs">
                    {inds.map((ind, idx) => (
                      <li key={ind.id} className="flex items-center justify-between text-slate-700 py-1 border-b border-slate-50 last:border-b-0">
                        <span>
                          <span className="text-slate-400 tabular-nums me-1.5">{toPersianDigits(idx + 1)}.</span>
                          {ind.title}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">{ind.id}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}

            {/* Psychometric Formula & Conjunctive Cutoffs Card */}
            <div className="bg-[#0F2942] text-white rounded-xl p-4 space-y-3 text-xs">
              <div className="flex items-center gap-2 text-[#E2C483] font-bold">
                <Scale className="w-4 h-4" />
                <span>فرمول امتیاز کل و حدنصاب‌های انصرافی ({activeRuleVersion.version})</span>
              </div>
              <div dir="ltr" className="p-2.5 rounded bg-white/10 font-mono text-[11px] text-center">
                S = {activeRuleVersion.weights.A}A + {activeRuleVersion.weights.M}M + {activeRuleVersion.weights.E}E + {activeRuleVersion.weights.O}O + {activeRuleVersion.weights.C}C
              </div>
              <ul className="space-y-1.5 text-[11px] text-slate-200 leading-relaxed">
                <li>• تخلف یا اصالت &lt; {toPersianDigits(activeRuleVersion.cutoffs.authenticityMin)} ← <strong>تعلیق اصالت</strong></li>
                <li>• تکمیل محورها &lt; {toPersianDigits(activeRuleVersion.cutoffs.completenessMinPercent)}٪ ← <strong>ارزیابی ناقص (بدون رتبه)</strong></li>
                <li>• اخلاق &lt; {toPersianDigits(activeRuleVersion.cutoffs.ethicsMin)} ← <strong>نیازمند مداخله تربیتی</strong></li>
                <li>• نشان زرین: S ≥ {toPersianDigits(activeRuleVersion.tiers.goldenMin)}، A/M/E ≥ ۸۰، O ≥ ۸۵</li>
                <li>• نشان سیمین: S ≥ {toPersianDigits(activeRuleVersion.tiers.silverMin)}، E ≥ ۷۵، O ≥ ۸۰</li>
                <li>• نشان برنزی: S ≥ {toPersianDigits(activeRuleVersion.tiers.bronzeMin)}، E ≥ ۷۰</li>
                <li>• مستعد پایه: S ≥ {toPersianDigits(activeRuleVersion.tiers.baseMin)} | نیازمند بازنگری: S &lt; {toPersianDigits(activeRuleVersion.tiers.baseMin)}</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Appeals Workflow */}
      {tab === 'appeals' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-bold text-[#0F2942]">کارتابل اعتراضات و درخواست‌های بازبینی نمره</h2>
            <button
              type="button"
              onClick={() => setShowAppealModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-lg"
            >
              <FileWarning className="w-3.5 h-3.5" />
              <span>ثبت درخواست اعتراض جدید</span>
            </button>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {state.appeals.map((ap) => (
              <div key={ap.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#0F2942]">{ap.id}</span>
                    <span>·</span>
                    <span className="font-mono font-semibold">{ap.talentCode}</span>
                    <span>·</span>
                    <span className="font-semibold text-slate-800">{INDICATOR_MAP[ap.indicatorId]?.title ?? ap.indicatorId}</span>
                    <StatusLabel
                      label={ap.status}
                      tone={
                        ap.status === 'پذیرفته‌شده'
                          ? 'emerald'
                          : ap.status === 'ردشده'
                          ? 'rose'
                          : 'amber'
                      }
                    />
                  </div>
                  <p className="text-slate-600">{ap.reason}</p>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    ثبت‌کننده: {ap.submittedBy} · تاریخ: {formatJalaliShort(ap.submittedAt)}
                  </div>
                  {ap.resolutionNotes && (
                    <div className="text-[11px] text-[#0F2942] font-medium">نتیجه رسیدگی: {ap.resolutionNotes}</div>
                  )}
                </div>
                {canAdjudicateOrApprove && (ap.status === 'ثبت‌شده' || ap.status === 'در حال بررسی') && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResolveAppeal(ap.id, true)}
                      className="px-3 py-1.5 bg-emerald-700 text-white rounded-lg font-semibold hover:bg-emerald-800"
                    >
                      پذیرش و اصلاح نمره
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveAppeal(ap.id, false)}
                      className="px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg font-semibold hover:bg-rose-100"
                    >
                      رد اعتراض
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: Evaluators Management */}
      {tab === 'evaluators' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-bold text-[#0F2942]">فهرست ارزیابان تخصصی (کد AR)</h2>
            {canAdjudicateOrApprove && (
              <button
                type="button"
                onClick={() => setShowNewEvalModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-lg"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>ثبت ارزیاب جدید</span>
              </button>
            )}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 text-start">کد ارزیاب</th>
                  <th className="py-3 px-4 text-start">نام ارزیاب</th>
                  <th className="py-3 px-4 text-start">تخصص اصلی</th>
                  <th className="py-3 px-4 text-start">محورهای مجاز</th>
                  <th className="py-3 px-4 text-start">تعداد ارزیابی</th>
                  <th className="py-3 px-4 text-start">نرخ توافق</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.evaluators.map((ev) => {
                  const myEvals = state.evaluations.filter((e) =>
                    e.raters.some((r) => r.evaluatorCode === ev.code)
                  );
                  const agreed = myEvals.filter(
                    (e) => e.adjudicationStatus !== 'اختلاف معنادار — نیازمند ارزیاب سوم'
                  ).length;
                  const rate = myEvals.length ? Math.round((agreed / myEvals.length) * 100) : 100;
                  return (
                    <tr key={ev.code}>
                      <td className="py-3 px-4 font-mono font-bold text-[#0F2942]">{ev.code}</td>
                      <td className="py-3 px-4 font-semibold">{ev.fullName}</td>
                      <td className="py-3 px-4 text-slate-600">{ev.specialty}</td>
                      <td className="py-3 px-4">{ev.axes.map((a) => AXES_META[a].title).join('، ')}</td>
                      <td className="py-3 px-4 tabular-nums font-bold">{toPersianDigits(myEvals.length)}</td>
                      <td className="py-3 px-4 tabular-nums font-semibold text-emerald-700">{toPersianDigits(rate)}٪</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: 3rd Rater Adjudication */}
      {adjudicatingEval && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-5 shadow-xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-rose-800 font-bold">
                <ShieldAlert className="w-4 h-4" />
                <span>داوری سوم رفع اختلاف معنادار ({adjudicatingEval.talentCode})</span>
              </div>
              <button type="button" onClick={() => setAdjudicatingEval(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg space-y-1">
              <div><strong>سنجه:</strong> {INDICATOR_MAP[adjudicatingEval.indicatorId]?.title}</div>
              <div>
                <strong>نمرات دارای اختلاف:</strong>{' '}
                {adjudicatingEval.raters.map((r) => `${r.evaluatorCode} (${toPersianDigits(r.score)})`).join(' در برابر ')}
              </div>
              <div className="text-[11px] text-rose-900">
                پس از ثبت نمره ارزیاب سوم، سامانه به‌صورت خودکار <strong>میانگین دو نمره نزدیک‌تر</strong> را به عنوان نمره قطعی محاسبه می‌کند.
              </div>
            </div>
            <form onSubmit={handleSubmitThirdRater} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">انتخاب ارزیاب سوم مستقل (Adjudicator)</label>
                <select
                  value={adjEvaluatorCode}
                  onChange={(e) => setAdjEvaluatorCode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-mono"
                >
                  {state.evaluators
                    .filter((ev) => !adjudicatingEval.raters.some((r) => r.evaluatorCode === ev.code))
                    .map((ev) => (
                      <option key={ev.code} value={ev.code}>
                        {ev.code} — {ev.specialty}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">نمره داور سوم (۰ تا ۱۰۰)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={adjScore}
                  onChange={(e) => setAdjScore(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">گزارش مستند داوری سوم</label>
                <textarea
                  rows={2}
                  required
                  value={adjEvidence}
                  onChange={(e) => setAdjEvidence(e.target.value)}
                  placeholder="دلیل فنی رأی داور سوم..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAdjudicatingEval(null)} className="px-4 py-2 border border-slate-200 rounded-lg">
                  انصراف
                </button>
                <button type="submit" className="px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg">
                  ثبت و تعیین تکلیف نهایی
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Post-Approval Immutable Revision */}
      {revisingEval && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-5 shadow-xl space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#0F2942]">
              درخواست بازبینی و اصلاح نمره نهایی‌شده ({revisingEval.talentCode})
            </h3>
            <p className="text-slate-600">
              نمره فعلی خام: <strong className="tabular-nums">{formatPersianNumber(revisingEval.rawScore, 1)}</strong>. هرگونه تغییر با ذکر علت در لاگ حسابرسی تغییرناپذیر ثبت می‌شود.
            </p>
            <form onSubmit={handleSubmitRevision} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">نمره خام جدید</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={revNewScore}
                  onChange={(e) => setRevNewScore(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">علت رسمی تغییر و شماره مجوز (الزامی)</label>
                <textarea
                  rows={3}
                  required
                  value={revReason}
                  onChange={(e) => setRevReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRevisingEval(null)} className="px-4 py-2 border border-slate-200 rounded-lg">
                  انصراف
                </button>
                <button type="submit" className="px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg">
                  ثبت اصلاح با لاگ حسابرسی
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Appeal */}
      {showAppealModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-5 shadow-xl space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#0F2942]">ثبت درخواست اعتراض و بازبینی نمره</h3>
            <form onSubmit={handleCreateAppeal} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">انتخاب رکورد ارزیابی</label>
                <select
                  value={appealEvalId}
                  onChange={(e) => setAppealEvalId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {state.evaluations.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.talentCode} — {INDICATOR_MAP[e.indicatorId]?.title} (نمره {toPersianDigits(e.rawScore)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">شرح مستند اعتراض</label>
                <textarea
                  rows={3}
                  required
                  value={appealReason}
                  onChange={(e) => setAppealReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowAppealModal(false)} className="px-4 py-2 border border-slate-200 rounded-lg">
                  انصراف
                </button>
                <button type="submit" className="px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg">
                  ثبت اعتراض
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Evaluator */}
      {showNewEvalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-5 shadow-xl space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#0F2942]">ثبت ارزیاب تخصصی جدید (کد AR)</h3>
            <form onSubmit={handleAddEvaluator} className="space-y-3">
              <input
                required
                value={newEvalName}
                onChange={(e) => setNewEvalName(e.target.value)}
                placeholder="نام و نام خانوادگی ارزیاب"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
              <input
                required
                value={newEvalSpec}
                onChange={(e) => setNewEvalSpec(e.target.value)}
                placeholder="تخصص علمی/قضایی"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
              <select
                value={newEvalProv}
                onChange={(e) => setNewEvalProv(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {Object.keys(state.provinces).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowNewEvalModal(false)} className="px-4 py-2 border border-slate-200 rounded-lg">
                  انصراف
                </button>
                <button type="submit" className="px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg">
                  ثبت و صدور کد AR
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
