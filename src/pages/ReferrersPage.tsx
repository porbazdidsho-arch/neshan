import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  Plus,
  Send,
  TrendingUp,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import { calculateReferrerScore, REFERRER_BENCHMARKS } from '../engine/scoring';
import { CohortType, EntityKind, Referrer, ReferrerLevel } from '../types';
import { generatePersonUid, generateReferrerCode, generateTalentCode } from '../utils/codeGenerator';
import { formatJalaliShort, formatPersianNumber, toPersianDigits } from '../utils/jalali';
import { validateIranianNationalId, validateLegalEntityId } from '../utils/validators';
import { StatusLabel } from '../components/TierBadge';
import { LIFECYCLE_STAGE_TITLES } from '../engine/scoring';

type RefTab = 'all' | 'عام' | 'خاص' | 'ویژه' | 'ranking';

export const ReferrersPage: React.FC = () => {
  const {
    state,
    rankings,
    activeRole,
    selectedReferrerCode,
    setSelectedReferrerCode,
    openTalentDossier,
    updateState,
    notify,
  } = useNeshan();

  const [tab, setTab] = useState<RefTab>('all');
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showReferralModal, setShowReferralModal] = useState(false);
  const [showLevelModal, setShowLevelModal] = useState(false);

  // Registration Form State
  const [entityKind, setEntityKind] = useState<EntityKind>('حقیقی');
  const [regLevel, setRegLevel] = useState<ReferrerLevel>('عام');
  const [regName, setRegName] = useState('');
  const [regNationalId, setRegNationalId] = useState('');
  const [regLegalId, setRegLegalId] = useState('');
  const [regLiaison, setRegLiaison] = useState('');
  const [regContract, setRegContract] = useState('');
  const [regProvince, setRegProvince] = useState('تهران');
  const [regCity, setRegCity] = useState('تهران');
  const [regField, setRegField] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regError, setRegError] = useState('');

  // New Referral Form State
  const [candName, setCandName] = useState('');
  const [candNid, setCandNid] = useState('');
  const [candCohort, setCandCohort] = useState<CohortType>('SD');
  const [candProvince, setCandProvince] = useState('تهران');
  const [candCity, setCandCity] = useState('تهران');
  const [candInst, setCandInst] = useState('');
  const [candAge, setCandAge] = useState('17');
  const [candNotes, setCandNotes] = useState('');
  const [candError, setCandError] = useState('');

  // Level Promotion/Demotion Form
  const [targetNewLevel, setTargetNewLevel] = useState<ReferrerLevel>('ویژه');
  const [levelReason, setLevelReason] = useState('');

  const talentScoresByCode = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [code, summary] of Object.entries(rankings)) {
      map[code] = summary.compositeScore;
    }
    return map;
  }, [rankings]);

  const scoredReferrers = useMemo(() => {
    return state.referrers
      .map((ref) => ({
        referrer: ref,
        breakdown: calculateReferrerScore(ref, state.referrals, talentScoresByCode),
      }))
      .sort((a, b) => b.breakdown.totalScore - a.breakdown.totalScore);
  }, [state.referrers, state.referrals, talentScoresByCode]);

  const filteredList = useMemo(() => {
    if (tab === 'all' || tab === 'ranking') return scoredReferrers;
    return scoredReferrers.filter((item) => item.referrer.level === tab);
  }, [scoredReferrers, tab]);

  const selectedEntry = useMemo(() => {
    if (!selectedReferrerCode) return null;
    return scoredReferrers.find((x) => x.referrer.code === selectedReferrerCode) ?? null;
  }, [selectedReferrerCode, scoredReferrers]);

  const canManage = activeRole === 'super_admin' || activeRole === 'referrer_manager';
  const canSubmitReferral = canManage || activeRole === 'referrer';

  const handleRegisterReferrer = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');

    if (!regName.trim() || !regPhone.trim()) {
      setRegError('تکمیل نام و شماره تماس الزامی است.');
      return;
    }

    let normalizedNid: string | undefined;
    let normalizedLegal: string | undefined;

    if (entityKind === 'حقیقی') {
      const check = validateIranianNationalId(regNationalId);
      if (!check.valid) {
        setRegError(check.error ?? 'کد ملی نامعتبر است.');
        return;
      }
      if (state.referrers.some((r) => r.nationalId === check.normalized)) {
        setRegError('این کد ملی قبلاً به عنوان نشانگر در سامانه ثبت شده است (جلوگیری از تکرار).');
        return;
      }
      normalizedNid = check.normalized;
    } else {
      const check = validateLegalEntityId(regLegalId);
      if (!check.valid) {
        setRegError(check.error ?? 'شناسه ملی حقوقی نامعتبر است.');
        return;
      }
      if (state.referrers.some((r) => r.legalEntityId === check.normalized)) {
        setRegError('این شناسه ملی حقوقی قبلاً در سامانه ثبت شده است.');
        return;
      }
      if (!regLiaison.trim()) {
        setRegError('درج نام مسئول ارتباط برای نشانگر حقوقی الزامی است.');
        return;
      }
      normalizedLegal = check.normalized;
    }

    const effectiveLevel: ReferrerLevel = entityKind === 'حقوقی' ? 'خاص' : regLevel;
    const newCode = generateReferrerCode(
      effectiveLevel,
      state.referrers.map((r) => r.code)
    );

    const newRef: Referrer = {
      code: newCode,
      level: effectiveLevel,
      entityKind,
      name: regName.trim(),
      nationalId: normalizedNid,
      legalEntityId: normalizedLegal,
      institutionName: entityKind === 'حقوقی' ? regName.trim() : undefined,
      liaisonName: entityKind === 'حقوقی' ? regLiaison.trim() : undefined,
      contractNumber: entityKind === 'حقوقی' ? regContract.trim() || 'TF-1405-NEW' : undefined,
      province: regProvince,
      city: regCity,
      activityField: regField.trim() || (entityKind === 'حقوقی' ? 'مرکز علمی همکار' : 'معرف حقوقی'),
      phone: regPhone.trim(),
      email: `${newCode.toLowerCase()}@neshan-demo.ir`,
      joinedAt: new Date().toISOString(),
      status: 'تأییدشده',
      consistencyScore: 72,
      cooperationScore: 75,
      levelHistory: [],
    };

    updateState(
      (prev) => ({ ...prev, referrers: [newRef, ...prev.referrers] }),
      {
        action: `ثبت نشانگر جدید (${newCode})`,
        category: 'تنظیمات',
        targetCode: newCode,
        details: `نشانگر ${entityKind} سطح ${effectiveLevel} در استان ${regProvince} ثبت شد.`,
      }
    );

    notify(`نشانگر جدید با کد دائمی ${newCode} ثبت شد.`, 'success');
    setShowRegisterModal(false);
    setRegName('');
    setRegNationalId('');
    setRegLegalId('');
    setRegLiaison('');
    setRegContract('');
    setRegPhone('');
    setRegField('');
  };

  const handleSubmitReferral = (e: React.FormEvent) => {
    e.preventDefault();
    setCandError('');
    if (!selectedEntry) return;

    if (!candName.trim() || !candInst.trim()) {
      setCandError('نام داوطلب و نام مدرسه/دانشگاه الزامی است.');
      return;
    }

    const nidCheck = validateIranianNationalId(candNid);
    if (!nidCheck.valid) {
      setCandError(nidCheck.error ?? 'کد ملی داوطلب نامعتبر است.');
      return;
    }

    // Duplicate prevention against both vault & referrals
    const existingVault = state.identityVault.find((v) => v.nationalId === nidCheck.normalized);
    if (existingVault) {
      setCandError(
        `کد ملی واردشده قبلاً با شناسه ${existingVault.activeCodes.join('، ')} در سامانه وجود دارد (مسدودسازی ثبت تکراری).`
      );
      return;
    }

    const parsedAge = Math.max(13, Math.min(45, Number.parseInt(candAge, 10) || (candCohort === 'SD' ? 16 : 21)));
    const newTalentCode = generateTalentCode(
      candCohort,
      state.talents.map((t) => t.code),
      state.codeTemplates.academicYear
    );
    const newUid = generatePersonUid(state.identityVault.map((v) => v.personUid));
    const nowIso = new Date().toISOString();

    const needsConsent = candCohort === 'SD' && parsedAge < 18;

    updateState(
      (prev) => ({
        ...prev,
        referrals: [
          {
            id: `REF-${Date.now()}`,
            referrerCode: selectedEntry.referrer.code,
            candidateCode: newTalentCode,
            candidateName: candName.trim(),
            candidateNationalId: nidCheck.normalized,
            cohort: candCohort,
            province: candProvince,
            city: candCity,
            institution: candInst.trim(),
            submittedAt: nowIso,
            status: 'در انتظار غربالگری',
            screeningNotes: candNotes.trim() || 'ثبت مستقیم از پرونده نشانگر',
          },
          ...prev.referrals,
        ],
        identityVault: [
          {
            personUid: newUid,
            fullName: candName.trim(),
            nationalId: nidCheck.normalized,
            birthYearShamsi: 1405 - parsedAge,
            age: parsedAge,
            phone: '09120009999',
            email: `${newTalentCode.toLowerCase()}@neshan-demo.ir`,
            province: candProvince,
            city: candCity,
            guardian: needsConsent
              ? {
                  required: true,
                  guardianName: '',
                  relation: 'پدر',
                  guardianPhone: '',
                  status: 'در انتظار',
                }
              : undefined,
            activeCodes: [newTalentCode],
            createdAt: nowIso,
          },
          ...prev.identityVault,
        ],
        talents: [
          {
            personUid: newUid,
            code: newTalentCode,
            cohort: candCohort,
            status: 'در غربالگری',
            referrerCodes: [selectedEntry.referrer.code],
            referredAt: nowIso,
            province: candProvince,
            city: candCity,
            schoolInfo:
              candCohort === 'SD'
                ? {
                    schoolName: candInst.trim(),
                    schoolType: 'دولتی / نمونه',
                    educationDistrict: `ناحیه ۱ ${candCity}`,
                    grade: 'یازدهم',
                    major: 'علوم انسانی',
                    gpa: 19.0,
                    competitions: [],
                  }
                : undefined,
            universityInfo:
              candCohort === 'SJ'
                ? {
                    universityName: candInst.trim(),
                    faculty: 'دانشکده حقوق',
                    degree: 'کارشناسی',
                    major: 'حقوق',
                    semester: 3,
                    gpa: 18.0,
                    papersCount: 0,
                    advisorName: selectedEntry.referrer.name,
                    activities: [],
                  }
                : undefined,
            currentStage: 2,
            lifecycle: LIFECYCLE_STAGE_TITLES.map((title, idx) => ({
              stageNumber: idx + 1,
              title,
              owner: idx < 2 ? 'مدیر نشان‌دارها' : 'تعیین‌نشده',
              startedAt: idx < 2 ? nowIso : undefined,
              completedAt: idx === 0 ? nowIso : undefined,
              status: idx === 0 ? 'تکمیل‌شده' : idx === 1 ? 'در حال انجام' : 'در انتظار',
              documents: idx === 0 ? ['فرم معرفی اولیه'] : [],
            })),
            strengths: [],
            weaknesses: [],
            idpNotes: needsConsent
              ? 'در انتظار ثبت رضایت‌نامه ولی قانونی (زیر ۱۸ سال) برای ورود به مرحله پذیرش.'
              : 'در مرحله غربالگری اولیه.',
            ruleVersionId: prev.ruleVersions.find((r) => r.active)?.id ?? 'rule-v1.0',
            domains: [],
            growthHistory: [],
          },
          ...prev.talents,
        ],
        notifications: [
          {
            id: `NOT-${Date.now()}`,
            title: `معرفی جدید ثبت شد (${newTalentCode})`,
            description: `نشانگر ${selectedEntry.referrer.code} داوطلب جدیدی در جامعه ${
              candCohort === 'SD' ? 'دانش‌آموزی' : 'دانشجویی'
            } معرفی کرد.`,
            type: needsConsent ? 'رضایت‌نامه ولی' : 'معرفی جدید',
            severity: needsConsent ? 'warning' : 'info',
            createdAt: nowIso,
            read: false,
            targetMenu: 'talents',
            targetCode: newTalentCode,
          },
          ...prev.notifications,
        ],
      }),
      {
        action: `ثبت معرفی جدید توسط ${selectedEntry.referrer.code}`,
        category: 'چرخه‌عمر',
        targetCode: newTalentCode,
        details: `کد دائمی ${newTalentCode} تخصیص داده شد (کنترل پیمانه ۱۱ و عدم تکرار انجام شد).`,
      }
    );

    notify(`معرفی جدید با کد دائمی ${newTalentCode} ثبت و به مرحله غربالگری ارسال شد.`, 'success');
    setShowReferralModal(false);
    setCandName('');
    setCandNid('');
    setCandInst('');
    setCandNotes('');
  };

  const handleChangeLevel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntry || !levelReason.trim()) return;
    const oldLevel = selectedEntry.referrer.level;
    if (oldLevel === targetNewLevel) return;

    updateState(
      (prev) => ({
        ...prev,
        referrers: prev.referrers.map((r) =>
          r.code === selectedEntry.referrer.code
            ? {
                ...r,
                level: targetNewLevel,
                levelHistory: [
                  {
                    id: `lh-${Date.now()}`,
                    date: new Date().toISOString(),
                    fromLevel: oldLevel,
                    toLevel: targetNewLevel,
                    reason: levelReason.trim(),
                    changedBy: activeRole === 'super_admin' ? 'مدیر کل سامانه' : 'مدیر نشانگرها',
                  },
                  ...r.levelHistory,
                ],
              }
            : r
        ),
      }),
      {
        action: `تغییر سطح نشانگر ${selectedEntry.referrer.code}`,
        category: 'تنظیمات',
        targetCode: selectedEntry.referrer.code,
        details: `سطح نشانگر از «${oldLevel}» به «${targetNewLevel}» تغییر یافت.`,
        reason: levelReason.trim(),
      }
    );
    notify(`سطح نشانگر ${selectedEntry.referrer.code} به «${targetNewLevel}» تغییر یافت.`, 'success');
    setShowLevelModal(false);
    setLevelReason('');
  };

  // Dedicated Referrer Dossier View
  if (selectedEntry) {
    const { referrer, breakdown } = selectedEntry;
    const bench = REFERRER_BENCHMARKS[referrer.level];
    const myReferrals = state.referrals.filter((r) => r.referrerCode === referrer.code);
    const myTalents = state.talents.filter((t) => t.referrerCodes.includes(referrer.code));

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedReferrerCode(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
            >
              <ArrowRight className="w-4 h-4" />
              <span>بازگشت به فهرست نشانگرها</span>
            </button>
            <div>
              <h1 className="text-lg font-bold text-[#0F2942]">{referrer.name}</h1>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                <span className="font-mono font-semibold text-[#0F2942]">{referrer.code}</span>
                <span aria-hidden="true">·</span>
                <span>نشانگر {referrer.level} ({referrer.entityKind})</span>
                <span aria-hidden="true">·</span>
                <span>{referrer.province} / {referrer.city}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canSubmitReferral && (
              <button
                type="button"
                onClick={() => setShowReferralModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-lg hover:bg-[#163A5C]"
              >
                <Send className="w-3.5 h-3.5" />
                <span>ثبت معرفی جدید</span>
              </button>
            )}
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setTargetNewLevel(referrer.level === 'ویژه' ? 'عام' : 'ویژه');
                  setShowLevelModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-200 text-slate-800 rounded-lg hover:bg-slate-50"
              >
                <TrendingUp className="w-3.5 h-3.5 text-[#B48A3E]" />
                <span>ارتقا / تنزل سطح</span>
              </button>
            )}
          </div>
        </div>

        {/* Identity & Fair Scoring Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#0F2942] border-b border-slate-100 pb-2">
              مشخصات پرونده نشانگر
            </h2>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">وضعیت همکاری</dt>
                <dd><StatusLabel label={referrer.status} tone="emerald" /></dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">نوع شخصیت</dt>
                <dd className="font-semibold">{referrer.entityKind}</dd>
              </div>
              {referrer.entityKind === 'حقیقی' ? (
                <div className="flex justify-between">
                  <dt className="text-slate-500">کد ملی (پیمانه ۱۱)</dt>
                  <dd className="font-mono tabular-nums">{toPersianDigits(referrer.nationalId)}</dd>
                </div>
              ) : (
                <>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">شناسه ملی حقوقی</dt>
                    <dd className="font-mono tabular-nums">{toPersianDigits(referrer.legalEntityId)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">مسئول ارتباط</dt>
                    <dd className="font-medium">{referrer.liaisonName}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">شماره تفاهم‌نامه</dt>
                    <dd className="font-mono">{referrer.contractNumber}</dd>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <dt className="text-slate-500">حوزه فعالیت</dt>
                <dd className="font-medium text-end max-w-[180px]">{referrer.activityField}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">تلفن تماس</dt>
                <dd className="tabular-nums">{toPersianDigits(referrer.phone)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">تاریخ عضویت</dt>
                <dd className="tabular-nums">{formatJalaliShort(referrer.joinedAt)}</dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#0F2942]">
                  موتور امتیازدهی عادلانه نشانگر (تعدیل لگاریتمی و بیزین)
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  معیار تیپ «{referrer.level}»: سقف حجم {toPersianDigits(bench.refCap)} · سقف خروجی{' '}
                  {toPersianDigits(bench.accCap)} · ضرایب هموارسازی ({toPersianDigits(bench.alphaR)} /{' '}
                  {toPersianDigits(bench.alphaS)})
                </p>
              </div>
              <div className="text-end">
                <div className="text-2xl font-extrabold text-[#0F2942] tabular-nums">
                  {formatPersianNumber(breakdown.totalScore, 1)}
                </div>
                <div className="text-[11px] text-[#B48A3E] font-semibold">از ۱۰۰ امتیاز</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                { label: 'کیفیت غربالگری بیزین (وزن ۳۰٪)', val: breakdown.screeningQualityScore, sub: `خام: ${toPersianDigits(breakdown.rawPassRate)}٪ ← تعدیل‌شده: ${toPersianDigits(breakdown.bayesianPassRate)}٪` },
                { label: 'میانگین امتیاز نشان‌دارها (وزن ۲۵٪)', val: breakdown.talentMeanScore, sub: `مبنای پیشین m0=۶۵ · تعدیل‌شده: ${toPersianDigits(breakdown.bayesianTalentMean)}` },
                { label: 'خروجی پذیرفته‌شده لگاریتمی (وزن ۱۵٪)', val: breakdown.acceptedOutputScore, sub: `${toPersianDigits(breakdown.acceptedTalents)} نشان‌دار پذیرفته‌شده` },
                { label: 'حجم معرفی لگاریتمی (وزن ۱۰٪)', val: breakdown.volumeScore, sub: `${toPersianDigits(breakdown.totalReferrals)} معرفی اولیه` },
                { label: 'استمرار و نظم معرفی (وزن ۱۰٪)', val: breakdown.consistencyScore, sub: 'پایش فصلی تداوم همکاری' },
                { label: 'همکاری آموزشی و ارزیابی (وزن ۱۰٪)', val: breakdown.cooperationScore, sub: 'مشارکت در دوره‌ها و داوری' },
              ].map((item) => (
                <div key={item.label} className="p-3 bg-slate-50 border border-slate-100 rounded-lg">
                  <div className="flex justify-between font-semibold text-slate-800 mb-1">
                    <span>{item.label}</span>
                    <span className="tabular-nums text-[#0F2942]">{formatPersianNumber(item.val, 1)}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mb-1.5">
                    <div
                      className="h-full bg-[#0F2942] rounded-full"
                      style={{ width: `${Math.min(100, item.val)}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500">{item.sub}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Referred Talents & Referrals History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 font-bold text-xs text-[#0F2942]">
              نشان‌دارهای معرفی‌شده دارای پرونده ({toPersianDigits(myTalents.length)})
            </div>
            <div className="divide-y divide-slate-100">
              {myTalents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">هنوز نشان‌دار فعالی ثبت نشده است.</div>
              ) : (
                myTalents.map((t) => {
                  const r = rankings[t.code];
                  return (
                    <div key={t.code} className="px-4 py-3 flex items-center justify-between text-xs hover:bg-slate-50">
                      <div>
                        <div className="font-bold text-[#0F2942] font-mono">{t.code}</div>
                        <div className="text-[11px] text-slate-500">
                          {t.cohort === 'SD' ? t.schoolInfo?.schoolName : t.universityInfo?.universityName} · مرحله{' '}
                          {toPersianDigits(t.currentStage)}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold tabular-nums text-slate-800">
                          {r ? formatPersianNumber(r.compositeScore, 1) : '—'}
                        </span>
                        <button
                          type="button"
                          onClick={() => openTalentDossier(t.code)}
                          className="text-xs font-semibold text-[#B48A3E] hover:underline"
                        >
                          مشاهده پرونده
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 font-bold text-xs text-[#0F2942]">
              تاریخچه معرفی‌ها ({toPersianDigits(myReferrals.length)} مورد)
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {myReferrals.map((ref) => (
                <div key={ref.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-800">{ref.candidateName}</div>
                    <div className="text-[11px] text-slate-500">
                      {ref.institution} · {formatJalaliShort(ref.submittedAt)}
                    </div>
                  </div>
                  <StatusLabel
                    label={ref.status}
                    tone={
                      ref.status === 'پذیرفته‌شده'
                        ? 'emerald'
                        : ref.status === 'عبور از غربالگری'
                        ? 'blue'
                        : ref.status === 'ردشده'
                        ? 'rose'
                        : 'amber'
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Level Change History */}
        {referrer.levelHistory.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h3 className="text-xs font-bold text-[#0F2942] mb-3">سوابق ارتقا و تنزل سطح نشانگر</h3>
            <div className="space-y-2 text-xs">
              {referrer.levelHistory.map((h) => (
                <div key={h.id} className="p-2.5 bg-slate-50 rounded-lg flex flex-wrap justify-between gap-2">
                  <span>
                    تغییر از <strong>{h.fromLevel}</strong> به <strong>{h.toLevel}</strong> — علت: {h.reason}
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    {h.changedBy} · {formatJalaliShort(h.date)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modal: Submit New Referral */}
        {showReferralModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-5 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <h3 className="text-sm font-bold text-[#0F2942]">
                  ثبت معرفی جدید توسط {referrer.code}
                </h3>
                <button type="button" onClick={() => setShowReferralModal(false)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSubmitReferral} className="space-y-3 text-xs">
                {candError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-medium">
                    {candError}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">نام و نام خانوادگی داوطلب</label>
                    <input
                      value={candName}
                      onChange={(e) => setCandName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F2942]"
                      placeholder="مثلاً: کیانا شریفی"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">کد ملی داوطلب (اعتبارسنجی پیمانه ۱۱)</label>
                    <input
                      value={candNid}
                      onChange={(e) => setCandNid(e.target.value)}
                      dir="ltr"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-start focus:outline-none focus:border-[#0F2942]"
                      placeholder="0012345679"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">جامعه هدف</label>
                    <select
                      value={candCohort}
                      onChange={(e) => setCandCohort(e.target.value as CohortType)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="SD">دانش‌آموزی (SD)</option>
                      <option value="SJ">دانشجویی (SJ)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">سن داوطلب (جهت کنترل گیت زیر ۱۸ سال)</label>
                    <input
                      type="number"
                      min={13}
                      max={45}
                      value={candAge}
                      onChange={(e) => setCandAge(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">استان</label>
                    <select
                      value={candProvince}
                      onChange={(e) => {
                        setCandProvince(e.target.value);
                        setCandCity(state.provinces[e.target.value]?.[0] ?? e.target.value);
                      }}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    >
                      {Object.keys(state.provinces).map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">مدرسه یا دانشگاه</label>
                    <input
                      value={candInst}
                      onChange={(e) => setCandInst(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      placeholder="نام مدرسه یا دانشکده"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">شواهد اولیه و یادداشت معرف</label>
                  <textarea
                    rows={2}
                    value={candNotes}
                    onChange={(e) => setCandNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    placeholder="سوابق المپیاد، مناظره، پژوهش یا توانمندی استدلالی..."
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowReferralModal(false)}
                    className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg hover:bg-[#163A5C]"
                  >
                    ثبت معرفی و صدور کد
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Promotion / Demotion */}
        {showLevelModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-5 shadow-xl">
              <h3 className="text-sm font-bold text-[#0F2942] mb-3">
                ارتقا یا تنزل سطح نشانگر ({referrer.code})
              </h3>
              <form onSubmit={handleChangeLevel} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">سطح جدید</label>
                  <select
                    value={targetNewLevel}
                    onChange={(e) => setTargetNewLevel(e.target.value as ReferrerLevel)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="عام">نشانگر عام</option>
                    <option value="خاص">نشانگر خاص</option>
                    <option value="ویژه">نشانگر ویژه</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">دلیل رسمی تغییر سطح (ثبت در لاگ حسابرسی)</label>
                  <textarea
                    required
                    rows={3}
                    value={levelReason}
                    onChange={(e) => setLevelReason(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    placeholder="استناد به شاخص‌های کیفیت معرفی، خروجی نشان زرین یا مصوبه کمیته..."
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowLevelModal(false)}
                    className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg"
                  >
                    ثبت تغییر سطح
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F2942]">مدیریت نشانگرها (شبکه معرفان استعداد)</h1>
          <p className="text-xs text-slate-500 mt-1">
            مدیریت نشانگرهای عام (MA)، خاص/حقوقی (MK) و ویژه (MV) همراه با موتور امتیازدهی عادلانه بیزین
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowRegisterModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-lg hover:bg-[#163A5C] transition-colors self-start"
          >
            <UserPlus className="w-4 h-4" />
            <span>ثبت نشانگر جدید (حقیقی / حقوقی)</span>
          </button>
        )}
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { id: 'all', label: `همه (${toPersianDigits(state.referrers.length)})` },
            { id: 'عام', label: 'عام (MA)' },
            { id: 'خاص', label: 'خاص / حقوقی (MK)' },
            { id: 'ویژه', label: 'ویژه (MV)' },
            { id: 'ranking', label: 'رتبه‌بندی عملکرد (مدل بیزین)' },
          ] as Array<{ id: RefTab; label: string }>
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

      {tab === 'ranking' && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 text-xs text-amber-950 leading-relaxed">
          <strong className="font-bold text-[#0F2942]">تضمین عدالت در رتبه‌بندی نشانگرها:</strong> وزن‌ها شامل ۳۰٪ نرخ عبور غربالگری با هموارسازی بیزین (p₀=۰٫۵۰)، ۲۵٪ میانگین بیزین امتیاز نشان‌دارها (m₀=۶۵)، ۱۵٪ خروجی پذیرفته‌شده لگاریتمی، ۱۰٪ حجم لگاریتمی متناسب با سقف تیپ (عام ۱۵، ویژه ۳۰، خاص ۱۰۰)، ۱۰٪ استمرار و ۱۰٪ همکاری است. به همین دلیل نشانگر ارسال‌کننده انبوه بی‌کیفیت (MA-000126) و تازه‌وارد ۱ از ۱ (MA-000127) نمی‌توانند به‌صورت کاذب صدر جدول را تصاحب کنند.
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-start">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="py-3 px-4 font-semibold text-start">رتبه</th>
              <th className="py-3 px-4 font-semibold text-start">کد اختصاصی</th>
              <th className="py-3 px-4 font-semibold text-start">نام شخص / مرکز</th>
              <th className="py-3 px-4 font-semibold text-start">سطح و نوع</th>
              <th className="py-3 px-4 font-semibold text-start">استان</th>
              <th className="py-3 px-4 font-semibold text-start">معرفی / پذیرش</th>
              <th className="py-3 px-4 font-semibold text-start">کیفیت بیزین</th>
              <th className="py-3 px-4 font-semibold text-start">امتیاز کل</th>
              <th className="py-3 px-4 font-semibold text-start">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredList.map(({ referrer, breakdown }, index) => (
              <tr key={referrer.code} className="hover:bg-slate-50/80 transition-colors">
                <td className="py-3 px-4 font-bold tabular-nums text-[#0F2942]">
                  {toPersianDigits(index + 1)}
                </td>
                <td className="py-3 px-4 font-mono font-semibold text-[#0F2942]">{referrer.code}</td>
                <td className="py-3 px-4">
                  <div className="font-semibold text-slate-900">{referrer.name}</div>
                  <div className="text-[11px] text-slate-500">{referrer.activityField}</div>
                </td>
                <td className="py-3 px-4">
                  <StatusLabel
                    label={`${referrer.level} · ${referrer.entityKind}`}
                    tone={
                      referrer.level === 'ویژه'
                        ? 'gold'
                        : referrer.level === 'خاص'
                        ? 'blue'
                        : 'slate'
                    }
                  />
                </td>
                <td className="py-3 px-4 text-slate-600">{referrer.province}</td>
                <td className="py-3 px-4 tabular-nums">
                  <span className="font-semibold text-slate-800">{toPersianDigits(breakdown.totalReferrals)}</span>
                  <span className="text-slate-400"> / </span>
                  <span className="text-emerald-700 font-semibold">{toPersianDigits(breakdown.acceptedTalents)}</span>
                </td>
                <td className="py-3 px-4 tabular-nums">
                  <span className="font-semibold">{formatPersianNumber(breakdown.bayesianPassRate, 1)}٪</span>
                  <span className="text-[11px] text-slate-400 ms-1">
                    (خام {toPersianDigits(breakdown.rawPassRate)}٪)
                  </span>
                </td>
                <td className="py-3 px-4">
                  <span className="inline-flex items-center gap-1 font-extrabold tabular-nums text-[#0F2942]">
                    {index === 0 && <Award className="w-3.5 h-3.5 text-[#B48A3E]" />}
                    {formatPersianNumber(breakdown.totalScore, 1)}
                  </span>
                </td>
                <td className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => setSelectedReferrerCode(referrer.code)}
                    className="text-xs font-semibold text-[#0F2942] hover:text-[#B48A3E] underline-offset-2 hover:underline whitespace-nowrap"
                  >
                    پرونده و معرفی
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Registration Modal (حقیقی vs حقوقی) */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-xl w-full p-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-sm font-bold text-[#0F2942]">ثبت نشانگر جدید در شبکه ملی نشان</h3>
              <button type="button" onClick={() => setShowRegisterModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Entity Kind Segmented Control */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg mb-4">
              <button
                type="button"
                onClick={() => {
                  setEntityKind('حقیقی');
                  setRegLevel('عام');
                }}
                className={`py-2 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 ${
                  entityKind === 'حقیقی' ? 'bg-white text-[#0F2942] shadow-xs' : 'text-slate-600'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>شخص حقیقی (کد ملی)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEntityKind('حقوقی');
                  setRegLevel('خاص');
                }}
                className={`py-2 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 ${
                  entityKind === 'حقوقی' ? 'bg-white text-[#0F2942] shadow-xs' : 'text-slate-600'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>شخص حقوقی / مرکز (شناسه ملی)</span>
              </button>
            </div>

            <form onSubmit={handleRegisterReferrer} className="space-y-3 text-xs">
              {regError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-medium">
                  {regError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    {entityKind === 'حقیقی' ? 'نام و نام خانوادگی نشانگر' : 'نام رسمی مدرسه، دانشگاه یا مؤسسه'}
                  </label>
                  <input
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F2942]"
                    placeholder={entityKind === 'حقیقی' ? 'مثلاً: دکتر حسین رضوانی' : 'مثلاً: دانشکده حقوق دانشگاه شهید بهشتی'}
                  />
                </div>

                {entityKind === 'حقیقی' ? (
                  <>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">کد ملی (الگوریتم پیمانه ۱۱)</label>
                      <input
                        value={regNationalId}
                        onChange={(e) => setRegNationalId(e.target.value)}
                        dir="ltr"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-start"
                        placeholder="0012345679"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">سطح نشانگر حقیقی</label>
                      <select
                        value={regLevel}
                        onChange={(e) => setRegLevel(e.target.value as ReferrerLevel)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="عام">نشانگر عام (MA)</option>
                        <option value="ویژه">نشانگر ویژه (MV)</option>
                      </select>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">شناسه ملی اشخاص حقوقی (۱۱ رقمی)</label>
                      <input
                        value={regLegalId}
                        onChange={(e) => setRegLegalId(e.target.value)}
                        dir="ltr"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-start"
                        placeholder="14003829101"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">نام مسئول ارتباط</label>
                      <input
                        value={regLiaison}
                        onChange={(e) => setRegLiaison(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                        placeholder="نام رابط رسمی مرکز"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-slate-700 mb-1">شماره تفاهم‌نامه / قرارداد همکاری</label>
                      <input
                        value={regContract}
                        onChange={(e) => setRegContract(e.target.value)}
                        dir="ltr"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-start"
                        placeholder="TF-1405-055"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">استان</label>
                  <select
                    value={regProvince}
                    onChange={(e) => {
                      setRegProvince(e.target.value);
                      setRegCity(state.provinces[e.target.value]?.[0] ?? e.target.value);
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {Object.keys(state.provinces).map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">شهرستان</label>
                  <select
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {(state.provinces[regProvince] ?? [regProvince]).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">شماره تماس</label>
                  <input
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-start tabular-nums"
                    placeholder="09120000000"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">حوزه فعالیت</label>
                  <input
                    value={regField}
                    onChange={(e) => setRegField(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    placeholder="آموزش حقوق، دبیر علوم انسانی، دانشکده..."
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg hover:bg-[#163A5C]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>ثبت و تخصیص کد دائمی</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
