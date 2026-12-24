import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowLeftRight,
  ArrowRight,
  Award,
  CheckCircle2,
  FileText,
  Lock,
  PauseCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import { AXES_META, AXIS_ORDER, INDICATOR_MAP, OFFICIAL_DOMAINS } from '../engine/scoring';
import { AiGrowthAdvice, CohortType, TalentProfile } from '../types';
import { formatJalaliShort, formatPersianNumber, toPersianDigits } from '../utils/jalali';
import { ElectronicReportCard } from '../components/ElectronicReportCard';
import { StatusLabel, TierBadge } from '../components/TierBadge';
import { TransitionWizardModal } from '../components/TransitionWizardModal';

type TalentSubTab = 'SD' | 'SJ' | 'SD_RANK' | 'SJ_RANK';

export const TalentsPage: React.FC = () => {
  const {
    state,
    rankings,
    activeRole,
    canSeeRealPII,
    getDisplayNameForCode,
    getIdentityByUid,
    selectedTalentCode,
    setSelectedTalentCode,
    updateState,
    notify,
    currentActorName,
  } = useNeshan();

  const defaultTab: TalentSubTab = activeRole === 'university_manager' ? 'SJ' : 'SD';
  const [subTab, setSubTab] = useState<TalentSubTab>(defaultTab);
  const [showReportCard, setShowReportCard] = useState(false);
  const [showTransitionWizard, setShowTransitionWizard] = useState(false);

  // Lifecycle Action State
  const [stageReason, setStageReason] = useState('');
  const [idpDraft, setIdpDraft] = useState('');

  // Under-18 Guardian Consent Form State
  const [guardianName, setGuardianName] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('پدر');
  const [guardianPhone, setGuardianPhone] = useState('');

  // Gemini AI Advisor State
  const [aiLoading, setAiLoading] = useState(false);

  const selectedTalent = useMemo(() => {
    if (!selectedTalentCode) return null;
    return state.talents.find((t) => t.code === selectedTalentCode) ?? null;
  }, [selectedTalentCode, state.talents]);

  const canManageLifecycle =
    activeRole === 'super_admin' ||
    activeRole === 'talent_manager' ||
    activeRole === 'school_manager' ||
    activeRole === 'university_manager';

  const schoolTalents = useMemo(
    () => state.talents.filter((t) => t.cohort === 'SD'),
    [state.talents]
  );
  const uniTalents = useMemo(
    () => state.talents.filter((t) => t.cohort === 'SJ'),
    [state.talents]
  );

  const rankedList = (cohort: CohortType) => {
    return state.talents
      .filter((t) => t.cohort === cohort)
      .sort((a, b) => {
        const ra = rankings[a.code];
        const rb = rankings[b.code];
        if (ra?.isRanked && !rb?.isRanked) return -1;
        if (!ra?.isRanked && rb?.isRanked) return 1;
        return (rb?.compositeScore ?? 0) - (ra?.compositeScore ?? 0);
      });
  };

  // Dedicated Talent Dossier View
  if (selectedTalent) {
    const rank = rankings[selectedTalent.code];
    const vault = getIdentityByUid(selectedTalent.personUid);
    const isUnder18School =
      selectedTalent.cohort === 'SD' && (vault?.age ?? 18) < 18;
    const consentApproved =
      !isUnder18School || vault?.guardian?.status === 'تأییدشده';
    const consentGateBlocking =
      selectedTalent.currentStage === 2 && isUnder18School && !consentApproved;

    const handleSaveConsent = (e: React.FormEvent) => {
      e.preventDefault();
      if (!guardianName.trim() || !guardianPhone.trim()) {
        notify('تکمیل نام ولی/قیم و شماره تماس الزامی است.', 'error');
        return;
      }
      const nowIso = new Date().toISOString();
      updateState(
        (prev) => ({
          ...prev,
          identityVault: prev.identityVault.map((v) =>
            v.personUid === selectedTalent.personUid
              ? {
                  ...v,
                  guardian: {
                    required: true,
                    guardianName: guardianName.trim(),
                    relation: guardianRelation,
                    guardianPhone: guardianPhone.trim(),
                    status: 'تأییدشده',
                    verifiedAt: nowIso,
                    documentRef: `CONSENT-1405-${selectedTalent.code.slice(-3)}`,
                  },
                }
              : v
          ),
        }),
        {
          action: `ثبت و تأیید رضایت‌نامه کتبی ولی قانونی (${selectedTalent.code})`,
          category: 'چرخه‌عمر',
          targetCode: selectedTalent.code,
          details: `اطلاعات ولی (${guardianRelation}) ثبت و رضایت‌نامه زیر ۱۸ سال تأیید شد.`,
        }
      );
      notify('رضایت‌نامه کتبی ولی قانونی تأیید شد. اکنون عبور به مرحله ۳ مجاز است.', 'success');
    };

    const handleStageMutation = (mode: 'advance' | 'pause' | 'return') => {
      if (mode === 'advance' && consentGateBlocking) {
        notify(
          'عبور از مرحله ۲ به مرحله ۳ برای دانش‌آموز زیر ۱۸ سال بدون تأیید رضایت‌نامه کتبی ولی قانونی مسدود است!',
          'error'
        );
        return;
      }
      if ((mode === 'pause' || mode === 'return') && !stageReason.trim()) {
        notify('برای توقف یا بازگشت پرونده، درج علت الزامی است.', 'warning');
        return;
      }

      const nowIso = new Date().toISOString();
      const curr = selectedTalent.currentStage;
      const nextStage =
        mode === 'advance'
          ? Math.min(9, curr + 1)
          : mode === 'return'
          ? Math.max(1, curr - 1)
          : curr;

      updateState(
        (prev) => ({
          ...prev,
          talents: prev.talents.map((t) => {
            if (t.code !== selectedTalent.code) return t;
            const updatedLifecycle = t.lifecycle.map((st) => {
              if (mode === 'advance') {
                if (st.stageNumber === curr) {
                  return {
                    ...st,
                    status: 'تکمیل‌شده' as const,
                    completedAt: nowIso,
                    owner: currentActorName,
                    reason: stageReason.trim() || undefined,
                  };
                }
                if (st.stageNumber === nextStage) {
                  return {
                    ...st,
                    status: 'در حال انجام' as const,
                    startedAt: nowIso,
                    owner: currentActorName,
                  };
                }
              } else if (mode === 'pause' && st.stageNumber === curr) {
                return {
                  ...st,
                  status: 'متوقف‌شده' as const,
                  owner: currentActorName,
                  reason: stageReason.trim(),
                };
              } else if (mode === 'return') {
                if (st.stageNumber === curr) {
                  return {
                    ...st,
                    status: 'بازگشت‌خورده' as const,
                    reason: stageReason.trim(),
                    owner: currentActorName,
                  };
                }
                if (st.stageNumber === nextStage) {
                  return {
                    ...st,
                    status: 'در حال انجام' as const,
                    startedAt: nowIso,
                  };
                }
              }
              return st;
            });

            return {
              ...t,
              currentStage: nextStage,
              status:
                mode === 'pause'
                  ? 'متوقف‌شده'
                  : nextStage >= 8
                  ? 'رتبه‌بندی‌شده'
                  : nextStage >= 6
                  ? 'در حال آموزش'
                  : nextStage >= 4
                  ? 'در حال ارزیابی'
                  : 'پذیرفته‌شده',
              lifecycle: updatedLifecycle,
            };
          }),
        }),
        {
          action:
            mode === 'advance'
              ? `ارتقای چرخه‌عمر ${selectedTalent.code} به مرحله ${nextStage}`
              : mode === 'pause'
              ? `توقف پرونده ${selectedTalent.code} در مرحله ${curr}`
              : `بازگشت پرونده ${selectedTalent.code} به مرحله ${nextStage}`,
          category: 'چرخه‌عمر',
          targetCode: selectedTalent.code,
          details: `مرحله فعلی: ${curr} ← ${nextStage}`,
          reason: stageReason.trim() || undefined,
        }
      );

      setStageReason('');
      notify(
        mode === 'advance'
          ? `پرونده با موفقیت به مرحله ${toPersianDigits(nextStage)} منتقل شد.`
          : mode === 'pause'
          ? 'پرونده با ثبت علت متوقف شد.'
          : `پرونده به مرحله ${toPersianDigits(nextStage)} بازگشت داده شد.`,
        'success'
      );
    };

    const handleRunAiAdvisor = async () => {
      setAiLoading(true);
      try {
        // Strictly anonymized non-PII payload (NO real name or National ID!)
        const indicatorHighlights = Object.entries(rank?.indicatorScores ?? {}).map(([id, val]) => ({
          title: INDICATOR_MAP[id]?.title ?? id,
          equated: val.equated,
          axis: INDICATOR_MAP[id]?.axis ?? 'A',
        }));

        const completedPrograms = state.programs
          .filter((p) => p.participants.some((pt) => pt.talentCode === selectedTalent.code))
          .map((p) => p.title);

        const currentDomains = selectedTalent.domains.map(
          (d) => OFFICIAL_DOMAINS.find((od) => od.id === d.domainId)?.title ?? d.domainId
        );

        const res = await fetch('/api/ai/talent-advisor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: selectedTalent.code,
            cohort: selectedTalent.cohort,
            compositeScore: rank?.compositeScore ?? 0,
            tier: rank?.tier ?? 'ارزیابی ناقص',
            axisScores: rank?.axisScores ?? { A: null, M: null, E: null, O: null, C: null },
            indicatorHighlights,
            strengths: selectedTalent.strengths,
            weaknesses: selectedTalent.weaknesses,
            completedPrograms,
            currentDomains,
          }),
        });

        if (!res.ok) throw new Error('خطا در دریافت تحلیل هوشمند');
        const advice = (await res.json()) as AiGrowthAdvice;

        updateState(
          (prev) => ({
            ...prev,
            talents: prev.talents.map((t) =>
              t.code === selectedTalent.code ? { ...t, aiAdvice: advice } : t
            ),
          }),
          {
            action: `اجرای تحلیل هوشمند بی‌نام برای ${selectedTalent.code}`,
            category: 'چرخه‌عمر',
            targetCode: selectedTalent.code,
            details: `تحلیل از منبع ${advice.source === 'gemini' ? 'Gemini Server API' : 'موتور تحلیلی محلی'} تولید شد.`,
          }
        );
        notify('تحلیل هوشمند استعداد و برنامه ۹۰ روزه رشد با موفقیت تولید شد.', 'success');
      } catch {
        notify('خطا در ارتباط با سرویس تحلیل هوشمند.', 'error');
      } finally {
        setAiLoading(false);
      }
    };

    const handleSaveIdp = () => {
      if (!idpDraft.trim()) return;
      updateState((prev) => ({
        ...prev,
        talents: prev.talents.map((t) =>
          t.code === selectedTalent.code ? { ...t, idpNotes: idpDraft.trim() } : t
        ),
      }));
      notify('برنامه توسعه فردی (IDP) ذخیره شد.', 'success');
    };

    return (
      <div className="space-y-6">
        {/* Dossier Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedTalentCode(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
            >
              <ArrowRight className="w-4 h-4" />
              <span>بازگشت به فهرست</span>
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-[#0F2942]">
                  {canSeeRealPII ? getDisplayNameForCode(selectedTalent.code) : `پرونده کور ${selectedTalent.code}`}
                </h1>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#0F2942]/10 text-[#0F2942]">
                  {selectedTalent.code}
                </span>
                {rank && <TierBadge tier={rank.tier} tone={rank.tierTone} />}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                <span>جامعه {selectedTalent.cohort === 'SD' ? 'دانش‌آموزی' : 'دانشجویی'}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedTalent.province} / {selectedTalent.city}</span>
                <span aria-hidden="true">·</span>
                <span>شناسه دائمی: <span className="font-mono">{selectedTalent.personUid}</span></span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowReportCard(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-lg hover:bg-[#163A5C]"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>کارنامه الکترونیکی (چاپ PDF)</span>
            </button>
            <button
              type="button"
              onClick={handleRunAiAdvisor}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#B48A3E] text-white rounded-lg hover:bg-[#99722E] disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{aiLoading ? 'در حال تحلیل بی‌نام...' : 'تحلیل هوشمند استعداد و مسیر رشد'}</span>
            </button>
            {selectedTalent.cohort === 'SD' &&
              selectedTalent.status !== 'منتقل‌شده به دانشجویی' &&
              canManageLifecycle && (
                <button
                  type="button"
                  onClick={() => setShowTransitionWizard(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 text-[#0F2942] rounded-lg hover:bg-slate-50"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#B48A3E]" />
                  <span>انتقال دانش‌آموز به دانشجو</span>
                </button>
              )}
          </div>
        </div>

        {/* Summary & Academic Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-[#0F2942] border-b border-slate-100 pb-2">
              سوابق تحصیلی و معرفان
            </h2>
            {selectedTalent.cohort === 'SD' && selectedTalent.schoolInfo ? (
              <dl className="space-y-2">
                <div className="flex justify-between"><dt className="text-slate-500">مدرسه</dt><dd className="font-semibold">{selectedTalent.schoolInfo.schoolName}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">منطقه آموزش‌وپرورش</dt><dd>{selectedTalent.schoolInfo.educationDistrict}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">پایه و رشته</dt><dd className="font-semibold">{selectedTalent.schoolInfo.grade} · {selectedTalent.schoolInfo.major}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">معدل</dt><dd className="font-bold tabular-nums">{formatPersianNumber(selectedTalent.schoolInfo.gpa, 2)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">سن / رضایت‌نامه ولی</dt><dd className="font-semibold">{toPersianDigits(vault?.age ?? '—')} سال · {vault?.guardian?.status ?? 'نیاز ندارد'}</dd></div>
              </dl>
            ) : selectedTalent.universityInfo ? (
              <dl className="space-y-2">
                <div className="flex justify-between"><dt className="text-slate-500">دانشگاه</dt><dd className="font-semibold">{selectedTalent.universityInfo.universityName}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">دانشکده</dt><dd>{selectedTalent.universityInfo.faculty}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">مقطع و رشته</dt><dd className="font-semibold">{selectedTalent.universityInfo.degree} · {selectedTalent.universityInfo.major}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">ترم / معدل / مقالات</dt><dd className="tabular-nums font-semibold">ترم {toPersianDigits(selectedTalent.universityInfo.semester)} · {formatPersianNumber(selectedTalent.universityInfo.gpa, 2)} · {toPersianDigits(selectedTalent.universityInfo.papersCount)} مقاله</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">استاد معرف</dt><dd>{selectedTalent.universityInfo.advisorName}</dd></div>
              </dl>
            ) : null}
            <div className="pt-2 border-t border-slate-100">
              <div className="text-slate-500 mb-1">کد معرف(ان):</div>
              <div className="font-mono font-semibold text-[#0F2942]">{selectedTalent.referrerCodes.join(' ، ')}</div>
            </div>
            {selectedTalent.schoolArchive && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-950">
                <strong>آرشیو خواندنی دوره دانش‌آموزی ({selectedTalent.schoolArchive.archivedCode}):</strong>{' '}
                امتیاز کل {formatPersianNumber(selectedTalent.schoolArchive.finalCompositeScore, 1)} — {selectedTalent.schoolArchive.finalTier}
              </div>
            )}
          </div>

          {/* 5-Axis Summary */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#0F2942]">خلاصه ارزیابی پنج‌محوری هم‌ترازشده</h2>
                <p className="text-[11px] text-slate-500">
                  درصد تکمیل: {toPersianDigits(rank?.completenessPercent ?? 0)}٪ · رتبه در جامعه {selectedTalent.cohort}:{' '}
                  {rank?.overallRank ? `${toPersianDigits(rank.overallRank)} از ${toPersianDigits(rank.cohortTotal)}` : 'بدون رتبه قطعی'}
                </p>
              </div>
              <div className="text-end">
                <div className="text-2xl font-extrabold text-[#0F2942] tabular-nums">
                  {formatPersianNumber(rank?.compositeScore ?? 0, 1)}
                </div>
                <div className="text-[11px] text-slate-500">امتیاز کل S</div>
              </div>
            </div>

            {rank?.vetoReason && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-center gap-2">
                <AlertOctagon className="w-4 h-4 text-rose-700 shrink-0" />
                <span><strong>اعمال حدنصاب انصرافی:</strong> {rank.vetoReason}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {AXIS_ORDER.map((axis) => {
                const score = rank?.axisScores[axis];
                return (
                  <div key={axis} className="p-3 bg-slate-50 border border-slate-100 rounded-lg text-center">
                    <div className="text-xs font-semibold text-slate-600">{AXES_META[axis].title}</div>
                    <div className="text-xl font-extrabold text-[#0F2942] tabular-nums my-1">
                      {score !== null && score !== undefined ? formatPersianNumber(score, 1) : '—'}
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${score ?? 0}%`, backgroundColor: AXES_META[axis].color }}
                      />
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1 tabular-nums">
                      رتبه: {rank?.axisRanks[axis] ? toPersianDigits(rank.axisRanks[axis]) : '—'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mandatory Under-18 Parental Consent Gate Panel */}
        {consentGateBlocking && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-amber-950">
                  گیت اجباری حفاظت از دانش‌آموز زیر ۱۸ سال — رضایت‌نامه کتبی ولی قانونی الزامی است
                </h3>
                <p className="text-xs text-amber-900 mt-1">
                  سن ثبت‌شده این دانش‌آموز ({toPersianDigits(vault?.age)} سال) کمتر از ۱۸ سال است. مطابق ماده ۱۷ سند جامع،
                  عبور از مرحله ۲ (غربالگری اولیه) به مرحله ۳ (پذیرش و تشکیل پرونده) تا زمان ثبت مشخصات ولی و تأیید رضایت‌نامه کتبی مسدود است.
                </p>
              </div>
            </div>
            {canManageLifecycle && (
              <form onSubmit={handleSaveConsent} className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs pt-2 border-t border-amber-200">
                <input
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="نام و نام خانوادگی ولی/قیم"
                  className="px-3 py-2 bg-white border border-amber-300 rounded-lg"
                />
                <select
                  value={guardianRelation}
                  onChange={(e) => setGuardianRelation(e.target.value)}
                  className="px-3 py-2 bg-white border border-amber-300 rounded-lg"
                >
                  <option value="پدر">پدر</option>
                  <option value="مادر">مادر</option>
                  <option value="قیم قانونی">قیم قانونی</option>
                </select>
                <input
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  dir="ltr"
                  placeholder="0912xxxxxxx"
                  className="px-3 py-2 bg-white border border-amber-300 rounded-lg text-start tabular-nums"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg hover:bg-[#163A5C]"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>ثبت و تأیید رضایت‌نامه</span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* Interactive 9-Stage Talent Lifecycle Stepper */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#0F2942]">چرخه‌عمر ۹ مرحله‌ای شناسایی تا پرورش تخصصی</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ثبت مسئول، تاریخ شروع/پایان، وضعیت، مستندات و علت توقف یا بازگشت در هر مرحله
              </p>
            </div>
            <span className="text-xs font-bold text-[#0F2942]">
              مرحله فعال: {toPersianDigits(selectedTalent.currentStage)} از ۹
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-3 gap-3">
            {selectedTalent.lifecycle.map((st) => {
              const isCurrent = st.stageNumber === selectedTalent.currentStage;
              return (
                <div
                  key={st.stageNumber}
                  className={`p-3 rounded-lg border text-xs ${
                    isCurrent
                      ? 'bg-[#0F2942]/5 border-[#0F2942]'
                      : st.status === 'تکمیل‌شده'
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : st.status === 'متوقف‌شده' || st.status === 'بازگشت‌خورده'
                      ? 'bg-rose-50/50 border-rose-200'
                      : 'bg-slate-50/60 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-[#0F2942]">{st.title}</span>
                    <StatusLabel
                      label={st.status}
                      tone={
                        st.status === 'تکمیل‌شده'
                          ? 'emerald'
                          : st.status === 'در حال انجام'
                          ? 'blue'
                          : st.status === 'متوقف‌شده' || st.status === 'بازگشت‌خورده'
                          ? 'rose'
                          : 'slate'
                      }
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 space-y-0.5">
                    <div>مسئول: {st.owner}</div>
                    {st.startedAt && (
                      <div className="tabular-nums">
                        شروع: {formatJalaliShort(st.startedAt)}
                        {st.completedAt ? ` · پایان: ${formatJalaliShort(st.completedAt)}` : ''}
                      </div>
                    )}
                    {st.reason && <div className="text-rose-700 font-medium">علت: {st.reason}</div>}
                  </div>
                </div>
              );
            })}
          </div>

          {canManageLifecycle && (
            <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row items-stretch md:items-center gap-3 text-xs">
              <input
                value={stageReason}
                onChange={(e) => setStageReason(e.target.value)}
                placeholder="یادداشت مرحله یا علت توقف / بازگشت (برای توقف و بازگشت الزامی است)..."
                className="flex-1 px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F2942]"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStageMutation('advance')}
                  disabled={selectedTalent.currentStage >= 9}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 font-semibold rounded-lg transition-colors ${
                    consentGateBlocking
                      ? 'bg-amber-200 text-amber-950 cursor-not-allowed'
                      : 'bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-40'
                  }`}
                >
                  {consentGateBlocking ? <Lock className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>عبور به مرحله بعد</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStageMutation('pause')}
                  className="inline-flex items-center gap-1 px-3 py-2 font-semibold bg-amber-50 border border-amber-200 text-amber-900 rounded-lg hover:bg-amber-100"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  <span>توقف</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStageMutation('return')}
                  disabled={selectedTalent.currentStage <= 1}
                  className="inline-flex items-center gap-1 px-3 py-2 font-semibold bg-rose-50 border border-rose-200 text-rose-800 rounded-lg hover:bg-rose-100 disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>بازگشت</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Gemini AI Talent & Growth Advisor Output */}
        {selectedTalent.aiAdvice && (
          <div className="bg-white border border-[#B48A3E]/50 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#B48A3E]" />
                <h2 className="text-sm font-bold text-[#0F2942]">
                  گزارش مشاور هوشمند استعداد و برنامه توسعه فردی ۹۰ روزه
                </h2>
              </div>
              <span className="text-[11px] text-slate-500">
                منبع:{' '}
                {selectedTalent.aiAdvice.source === 'gemini'
                  ? `سرویس امن سمت سرور (${selectedTalent.aiAdvice.modelUsed})`
                  : 'موتور تحلیلی قواعد پایه (حالت آفلاین)'}{' '}
                · ارسال صرفاً داده‌های بی‌نام بدون PII
              </span>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-lg">
              {selectedTalent.aiAdvice.summary}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {selectedTalent.aiAdvice.recommendedDomains.map((d, i) => (
                <div key={i} className="p-3 border border-slate-200 rounded-lg">
                  <div className="font-bold text-[#0F2942] mb-1">حوزه پیشنهادی {toPersianDigits(i + 1)}: {d.domain}</div>
                  <p className="text-slate-600 leading-relaxed">{d.rationale}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {selectedTalent.aiAdvice.growthPlan.map((gp, i) => (
                <div key={i} className="p-3 bg-[#0F2942]/[0.03] border border-slate-200 rounded-lg space-y-1.5">
                  <div className="font-bold text-[#0F2942]">{gp.phase}</div>
                  <div className="text-[11px] font-semibold text-[#B48A3E]">تمرکز: {gp.focus}</div>
                  <ul className="list-disc ps-4 space-y-1 text-slate-700">
                    {gp.actions.map((a, idx) => <li key={idx}>{a}</li>)}
                  </ul>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3 border border-slate-200 rounded-lg">
                <div className="font-bold text-[#0F2942] mb-1.5">دوره‌ها و برنامه‌های پیشنهادی</div>
                <ul className="list-disc ps-4 space-y-1 text-slate-700">
                  {selectedTalent.aiAdvice.suggestedCoursesAndPrograms.map((c, i) => <li key={i}>{c}</li>)}
                </ul>
              </div>
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg">
                <div className="font-bold text-amber-950 mb-1.5">هشدارهای پرورشی و ریسک‌ها</div>
                <ul className="list-disc ps-4 space-y-1 text-amber-900">
                  {selectedTalent.aiAdvice.riskAlerts.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Editable IDP Notes */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-[#0F2942]">یادداشت مسیر رشد و برنامه توسعه فردی (IDP)</h2>
          <p className="text-slate-700 leading-relaxed">{selectedTalent.idpNotes}</p>
          {canManageLifecycle && (
            <div className="flex gap-2 pt-2">
              <input
                value={idpDraft}
                onChange={(e) => setIdpDraft(e.target.value)}
                placeholder="به‌روزرسانی برنامه توسعه فردی نشان‌دار..."
                className="flex-1 px-3 py-2 border border-slate-200 rounded-lg"
              />
              <button
                type="button"
                onClick={handleSaveIdp}
                className="px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg"
              >
                ذخیره IDP
              </button>
            </div>
          )}
        </div>

        {/* Modals */}
        {showReportCard && (
          <ElectronicReportCard talent={selectedTalent} onClose={() => setShowReportCard(false)} />
        )}
        {showTransitionWizard && (
          <TransitionWizardModal
            talent={selectedTalent}
            onClose={() => setShowTransitionWizard(false)}
            onCompleted={(newCode) => {
              setShowTransitionWizard(false);
              setSelectedTalentCode(newCode);
            }}
          />
        )}
      </div>
    );
  }

  // Main List & Independent Leaderboards View
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F2942]">مدیریت نشان‌دارها (دو جامعه مستقل دانش‌آموزی و دانشجویی)</h1>
          <p className="text-xs text-slate-500 mt-1">
            بانک داده و رتبه‌بندی دانش‌آموزی (SD) و دانشجویی (SJ) کاملاً مستقل بوده و هر فرد شناسه دائمی یکتا دارد
          </p>
        </div>
      </div>

      {/* Strictly Separated Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { id: 'SD', label: `دانش‌آموزی (SD) · ${toPersianDigits(schoolTalents.length)}` },
            { id: 'SJ', label: `دانشجویی (SJ) · ${toPersianDigits(uniTalents.length)}` },
            { id: 'SD_RANK', label: 'رتبه‌بندی مستقل دانش‌آموزی' },
            { id: 'SJ_RANK', label: 'رتبه‌بندی مستقل دانشجویی' },
          ] as Array<{ id: TalentSubTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSubTab(item.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              subTab === item.id
                ? 'bg-white text-[#0F2942] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* School / University Independent Tables */}
      {(subTab === 'SD' || subTab === 'SJ') && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 text-start">کد دائمی</th>
                <th className="py-3 px-4 text-start">نام / شناسه</th>
                {subTab === 'SD' ? (
                  <>
                    <th className="py-3 px-4 text-start">مدرسه و منطقه</th>
                    <th className="py-3 px-4 text-start">پایه و رشته</th>
                    <th className="py-3 px-4 text-start">رضایت‌نامه ولی</th>
                  </>
                ) : (
                  <>
                    <th className="py-3 px-4 text-start">دانشگاه و دانشکده</th>
                    <th className="py-3 px-4 text-start">مقطع، رشته و ترم</th>
                    <th className="py-3 px-4 text-start">مقالات</th>
                  </>
                )}
                <th className="py-3 px-4 text-start">مرحله ۹گانه</th>
                <th className="py-3 px-4 text-start">امتیاز و سطح</th>
                <th className="py-3 px-4 text-start">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(subTab === 'SD' ? schoolTalents : uniTalents).map((t) => {
                const rank = rankings[t.code];
                const vault = getIdentityByUid(t.personUid);
                return (
                  <tr key={t.code} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#0F2942]">{t.code}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {canSeeRealPII ? getDisplayNameForCode(t.code) : 'محرمانه (کد کور)'}
                      </div>
                      <div className="text-[11px] text-slate-500">{t.province} · {t.city}</div>
                    </td>
                    {subTab === 'SD' ? (
                      <>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800">{t.schoolInfo?.schoolName}</div>
                          <div className="text-[11px] text-slate-500">{t.schoolInfo?.educationDistrict}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {t.schoolInfo?.grade} · {t.schoolInfo?.major}
                        </td>
                        <td className="py-3 px-4">
                          <StatusLabel
                            label={vault?.guardian?.status ?? 'نیاز ندارد'}
                            tone={
                              vault?.guardian?.status === 'تأییدشده'
                                ? 'emerald'
                                : vault?.guardian?.status === 'در انتظار'
                                ? 'amber'
                                : 'slate'
                            }
                          />
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800">{t.universityInfo?.universityName}</div>
                          <div className="text-[11px] text-slate-500">{t.universityInfo?.faculty}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {t.universityInfo?.degree} {t.universityInfo?.major} (ترم {toPersianDigits(t.universityInfo?.semester)})
                        </td>
                        <td className="py-3 px-4 tabular-nums font-semibold">
                          {toPersianDigits(t.universityInfo?.papersCount ?? 0)}
                        </td>
                      </>
                    )}
                    <td className="py-3 px-4 tabular-nums text-slate-700">
                      مرحله {toPersianDigits(t.currentStage)} از ۹
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold tabular-nums text-[#0F2942]">
                          {formatPersianNumber(rank?.compositeScore ?? 0, 1)}
                        </span>
                        {rank && <TierBadge tier={rank.tier} tone={rank.tierTone} />}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedTalentCode(t.code)}
                        className="text-xs font-semibold text-[#0F2942] hover:text-[#B48A3E] hover:underline whitespace-nowrap"
                      >
                        پرونده و کارنامه
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Independent Cohort Leaderboards */}
      {(subTab === 'SD_RANK' || subTab === 'SJ_RANK') && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#B48A3E]" />
              <h2 className="text-sm font-bold text-[#0F2942]">
                جدول رتبه‌بندی مستقل {subTab === 'SD_RANK' ? 'جامعه دانش‌آموزی (SD)' : 'جامعه دانشجویی (SJ)'}
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              اعمال خودکار حدنصاب‌های انصرافی (اصالت ≥ ۷۰، اخلاق ≥ ۶۵، تکمیل ≥ ۶۰٪)
            </span>
          </div>
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 text-start">رتبه کل</th>
                <th className="py-3 px-4 text-start">کد نشان‌دار</th>
                <th className="py-3 px-4 text-start">استان / رتبه استانی</th>
                <th className="py-3 px-4 text-start">علمی</th>
                <th className="py-3 px-4 text-start">مهارتی</th>
                <th className="py-3 px-4 text-start">اخلاقی</th>
                <th className="py-3 px-4 text-start">اصالت</th>
                <th className="py-3 px-4 text-start">اجتماعی</th>
                <th className="py-3 px-4 text-start">امتیاز کل (S)</th>
                <th className="py-3 px-4 text-start">سطح رسمی</th>
                <th className="py-3 px-4 text-start">کارنامه</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rankedList(subTab === 'SD_RANK' ? 'SD' : 'SJ').map((t) => {
                const r = rankings[t.code];
                return (
                  <tr key={t.code} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-extrabold tabular-nums text-[#0F2942]">
                      {r?.overallRank ? (
                        <span className="inline-flex items-center gap-1">
                          {r.overallRank === 1 && <Award className="w-3.5 h-3.5 text-[#B48A3E]" />}
                          {toPersianDigits(r.overallRank)}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-[#0F2942]">{t.code}</div>
                      {canSeeRealPII && (
                        <div className="text-[11px] text-slate-500">{getDisplayNameForCode(t.code)}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums">
                      {t.province} ({r?.provinceRank ? `رتبه ${toPersianDigits(r.provinceRank)}` : '—'})
                    </td>
                    {AXIS_ORDER.map((ax) => (
                      <td key={ax} className="py-3 px-4 tabular-nums font-medium">
                        {r?.axisScores[ax] !== null && r?.axisScores[ax] !== undefined
                          ? formatPersianNumber(r.axisScores[ax]!, 1)
                          : '—'}
                      </td>
                    ))}
                    <td className="py-3 px-4 font-extrabold tabular-nums text-[#0F2942]">
                      {formatPersianNumber(r?.compositeScore ?? 0, 2)}
                    </td>
                    <td className="py-3 px-4">
                      {r && <TierBadge tier={r.tier} tone={r.tierTone} />}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedTalentCode(t.code)}
                        className="text-xs font-semibold text-[#B48A3E] hover:underline"
                      >
                        مشاهده
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
