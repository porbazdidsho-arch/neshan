import React, { useState } from 'react';
import { ArrowLeftRight, CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import { LIFECYCLE_STAGE_TITLES } from '../engine/scoring';
import { TalentProfile } from '../types';
import { generateTalentCode } from '../utils/codeGenerator';
import { formatPersianNumber } from '../utils/jalali';

interface TransitionWizardModalProps {
  talent: TalentProfile;
  onClose: () => void;
  onCompleted: (newUniversityCode: string) => void;
}

export const TransitionWizardModal: React.FC<TransitionWizardModalProps> = ({
  talent,
  onClose,
  onCompleted,
}) => {
  const { state, rankings, updateState, notify, currentActorName } = useNeshan();
  const [step, setStep] = useState<1 | 2>(1);
  const [universityName, setUniversityName] = useState('دانشگاه تهران');
  const [faculty, setFaculty] = useState('دانشکده حقوق و علوم سیاسی');
  const [degree, setDegree] = useState('کارشناسی');
  const [major, setMajor] = useState('حقوق');
  const [semester, setSemester] = useState('1');
  const [advisorName, setAdvisorName] = useState('دکتر حمیدرضا بهرامی');
  const [notes, setNotes] = useState('ورود با حفظ شناسه دائمی و انتقال سوابق پرورشی دوره دانش‌آموزی.');

  const currentRank = rankings[talent.code];
  const previewNewCode = generateTalentCode(
    'SJ',
    state.talents.map((t) => t.code),
    state.codeTemplates.academicYear
  );

  const handleConfirmTransition = () => {
    const nowIso = new Date().toISOString();
    const archiveSnapshot = {
      archivedCode: talent.code,
      schoolInfo: talent.schoolInfo!,
      finalCompositeScore: currentRank?.compositeScore ?? 0,
      finalTier: currentRank?.tier ?? 'ثبت‌شده',
      archivedAt: nowIso,
      axisScores: currentRank?.axisScores ?? { A: null, M: null, E: null, O: null, C: null },
    };

    const newUniProfile: TalentProfile = {
      personUid: talent.personUid,
      code: previewNewCode,
      cohort: 'SJ',
      status: 'پذیرفته‌شده',
      referrerCodes: talent.referrerCodes,
      referredAt: nowIso,
      province: talent.province,
      city: talent.city,
      universityInfo: {
        universityName: universityName.trim(),
        faculty: faculty.trim(),
        degree,
        major: major.trim(),
        semester: Number.parseInt(semester, 10) || 1,
        gpa: 0,
        papersCount: 0,
        advisorName: advisorName.trim(),
        activities: [`انتقالی از دوره دانش‌آموزی (${talent.code})`],
      },
      schoolArchive: archiveSnapshot,
      currentStage: 4, // Starts university baseline evaluation fresh
      lifecycle: LIFECYCLE_STAGE_TITLES.map((title, idx) => ({
        stageNumber: idx + 1,
        title,
        owner: idx < 4 ? 'مدیر دانشجویی' : 'تعیین‌نشده',
        startedAt: idx < 4 ? nowIso : undefined,
        completedAt: idx < 3 ? nowIso : undefined,
        status: idx < 3 ? 'تکمیل‌شده' : idx === 3 ? 'در حال انجام' : 'در انتظار',
        documents: idx === 2 ? [`آرشیو انتقالی پرونده ${talent.code}`] : [],
      })),
      strengths: talent.strengths,
      weaknesses: talent.weaknesses,
      idpNotes: `پرونده دانشجویی با حفظ شناسه دائمی ${talent.personUid} فعال شد. رتبه‌بندی مستقل دانشگاهی پس از تکمیل ارزیابی پایه محاسبه می‌شود.`,
      ruleVersionId: state.ruleVersions.find((r) => r.active)?.id ?? 'rule-v1.0',
      domains: talent.domains,
      growthHistory: talent.growthHistory,
    };

    updateState(
      (prev) => ({
        ...prev,
        talents: [
          newUniProfile,
          ...prev.talents.map((t) =>
            t.code === talent.code
              ? {
                  ...t,
                  status: 'منتقل‌شده به دانشجویی' as const,
                }
              : t
          ),
        ],
        identityVault: prev.identityVault.map((v) =>
          v.personUid === talent.personUid
            ? {
                ...v,
                activeCodes: Array.from(new Set([...v.activeCodes, previewNewCode])),
              }
            : v
        ),
        transitions: [
          {
            id: `TRN-${Date.now()}`,
            personUid: talent.personUid,
            fromCode: talent.code,
            toCode: previewNewCode,
            transitionDate: nowIso,
            universityName: universityName.trim(),
            faculty: faculty.trim(),
            major: major.trim(),
            degree,
            approvedBy: currentActorName,
            notes: notes.trim(),
          },
          ...prev.transitions,
        ],
      }),
      {
        action: `انتقال دانش‌آموز ${talent.code} به دانشجو ${previewNewCode}`,
        category: 'انتقال',
        targetCode: previewNewCode,
        details: `شناسه دائمی ${talent.personUid} حفظ شد، پرونده SD بایگانی خواندنی گردید و رتبه مستقل دانشجویی آغاز شد.`,
        reason: notes.trim(),
      }
    );

    notify(`انتقال با موفقیت انجام شد. کد دانشجویی جدید: ${previewNewCode}`, 'success');
    onCompleted(previewNewCode);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 max-w-xl w-full p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-[#B48A3E]" />
            <h3 className="text-sm font-bold text-[#0F2942]">
              ویزارد رسمی انتقال دانش‌آموز به دانشجو
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center gap-3 mb-4 text-xs">
          <div className={`px-3 py-1 rounded-md font-semibold ${step === 1 ? 'bg-[#0F2942] text-white' : 'bg-emerald-50 text-emerald-800'}`}>
            ۱. مشخصات پذیرش دانشگاهی
          </div>
          <div className={`px-3 py-1 rounded-md font-semibold ${step === 2 ? 'bg-[#0F2942] text-white' : 'bg-slate-100 text-slate-500'}`}>
            ۲. تأیید بایگانی SD و صدور کد SJ
          </div>
        </div>

        {step === 1 ? (
          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
              <div>
                <div className="text-slate-500">پرونده دانش‌آموزی مبدأ</div>
                <div className="font-mono font-bold text-[#0F2942] mt-0.5">{talent.code}</div>
              </div>
              <div className="text-end">
                <div className="text-slate-500">شناسه دائمی (حفظ می‌شود)</div>
                <div className="font-mono font-semibold text-slate-800 mt-0.5">{talent.personUid}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">نام دانشگاه</label>
                <input
                  value={universityName}
                  onChange={(e) => setUniversityName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">دانشکده</label>
                <input
                  value={faculty}
                  onChange={(e) => setFaculty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">مقطع تحصیلی</label>
                <select
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="کارشناسی">کارشناسی</option>
                  <option value="کارشناسی ارشد پیوسته">کارشناسی ارشد پیوسته</option>
                  <option value="کارشناسی ارشد">کارشناسی ارشد</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">رشته تحصیلی</label>
                <input
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ترم ورودی</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">استاد معرف / مشاور</label>
                <input
                  value={advisorName}
                  onChange={(e) => setAdvisorName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">توضیحات انتقال</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={onClose} className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600">
                انصراف
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg"
              >
                مرحله بعد: بررسی و تأیید
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-amber-950">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-700" />
                <span>تضمین‌های ساختاری انتقال پرونده:</span>
              </div>
              <ul className="list-disc ps-4 space-y-1">
                <li>شناسه دائمی فرد (<strong className="font-mono">{talent.personUid}</strong>) بدون تغییر حفظ می‌شود.</li>
                <li>
                  پرونده دانش‌آموزی (<strong className="font-mono">{talent.code}</strong>) با امتیاز کل{' '}
                  <strong>{formatPersianNumber(currentRank?.compositeScore ?? 0, 1)}</strong> به‌صورت خواندنی بایگانی می‌گردد.
                </li>
                <li>
                  کد جدید دانشجویی (<strong className="font-mono text-[#0F2942]">{previewNewCode}</strong>) فعال و در جدول رتبه‌بندی مستقل دانشجویی ارزیابی خواهد شد.
                </li>
              </ul>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
              <div><strong>دانشگاه مقصد:</strong> {universityName} — {faculty}</div>
              <div><strong>مقطع و رشته:</strong> {degree} {major} (ترم {semester})</div>
              <div><strong>استاد معرف:</strong> {advisorName}</div>
            </div>

            <div className="flex justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600"
              >
                بازگشت و ویرایش
              </button>
              <button
                type="button"
                onClick={handleConfirmTransition}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 text-white font-semibold rounded-lg hover:bg-emerald-800"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>تأیید نهایی و صدور پرونده دانشجویی</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
