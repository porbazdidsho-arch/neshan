import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Printer, X } from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import { AXES_META, AXIS_ORDER, INDICATOR_MAP, OFFICIAL_INDICATORS } from '../engine/scoring';
import { TalentProfile } from '../types';
import { formatJalaliDate, formatPersianNumber, toPersianDigits } from '../utils/jalali';
import { JudicialEmblem } from './JudicialEmblem';
import { RtlChartTooltip, RtlChartWrapper } from './RtlChartWrapper';
import { TierBadge } from './TierBadge';

interface ElectronicReportCardProps {
  talent: TalentProfile;
  onClose: () => void;
}

export const ElectronicReportCard: React.FC<ElectronicReportCardProps> = ({ talent, onClose }) => {
  const { state, rankings, canSeeRealPII, getDisplayNameForCode, activeRole } = useNeshan();
  const rank = rankings[talent.code];
  const ruleVersion =
    state.ruleVersions.find((r) => r.id === talent.ruleVersionId) ??
    state.ruleVersions.find((r) => r.active) ??
    state.ruleVersions[0];

  const myEvaluations = state.evaluations.filter((e) => e.talentCode === talent.code);
  const canSeeEvaluatorCodes =
    activeRole === 'super_admin' ||
    activeRole === 'eval_manager' ||
    activeRole === 'talent_manager' ||
    activeRole === 'observer';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 overflow-y-auto p-3 sm:p-6">
      <div className="print-container bg-white border border-slate-200 rounded-xl max-w-4xl mx-auto shadow-2xl overflow-hidden">
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <span className="text-xs font-bold text-[#0F2942]">
            پیش‌نمایش رسمی کارنامه الکترونیکی نشان‌دار
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#0F2942] text-white rounded-lg hover:bg-[#163A5C]"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>چاپ / ذخیره PDF کارنامه</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Body */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Official Judicial Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-[#0F2942] pb-5">
            <div className="flex items-center gap-3.5">
              <JudicialEmblem className="w-12 h-12 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-[#B48A3E]">
                  اداره نشان‌گذاری و استعدادسنجی قوه قضاییه
                </div>
                <h2 className="text-lg font-extrabold text-[#0F2942]">
                  کارنامه الکترونیکی ارزیابی و رتبه‌بندی سامانه ملی نشان
                </h2>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  آیین‌نامه حاکم: {ruleVersion.version} ({ruleVersion.title}) · تاریخ صدور:{' '}
                  {formatJalaliDate(new Date())}
                </div>
              </div>
            </div>
            <div className="text-start sm:text-end space-y-1">
              <div className="text-sm font-mono font-extrabold text-[#0F2942]">{talent.code}</div>
              <div className="text-xs font-semibold text-slate-700">
                {canSeeRealPII ? getDisplayNameForCode(talent.code) : 'ارزیابی کور (نام محفوظ)'}
              </div>
              <div className="text-[11px] text-slate-500">
                جامعه {talent.cohort === 'SD' ? 'دانش‌آموزی (مستقل)' : 'دانشجویی (مستقل)'} · استان{' '}
                {talent.province}
              </div>
            </div>
          </div>

          {/* Composite Score, Tier, Completeness & Multi-Level Ranks */}
          {rank && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print-break-inside-avoid">
              <div className="p-4 bg-[#0F2942] text-white rounded-xl flex flex-col justify-between">
                <div className="text-xs text-slate-300">امتیاز کل ترکیبی هم‌ترازشده (S)</div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold tabular-nums text-[#E2C483]">
                    {formatPersianNumber(rank.compositeScore, 2)}
                  </span>
                  <span className="text-xs text-slate-300">از ۱۰۰</span>
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] border-t border-white/15 pt-2">
                  <span>درصد تکمیل محورها</span>
                  <span className="font-bold tabular-nums">{toPersianDigits(rank.completenessPercent)}٪</span>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col justify-between">
                <div className="text-xs font-semibold text-slate-500">سطح رسمی استعداد</div>
                <div className="my-2">
                  <TierBadge tier={rank.tier} tone={rank.tierTone} />
                </div>
                <div className="text-[11px] text-slate-600 leading-relaxed">
                  {rank.vetoReason
                    ? rank.vetoReason
                    : `محاسبه‌شده با وزن‌های علمی ${toPersianDigits(ruleVersion.weights.A * 100)}٪، مهارتی ${toPersianDigits(ruleVersion.weights.M * 100)}٪، اخلاقی ${toPersianDigits(ruleVersion.weights.E * 100)}٪، اصالت ${toPersianDigits(ruleVersion.weights.O * 100)}٪ و اجتماعی ${toPersianDigits(ruleVersion.weights.C * 100)}٪.`}
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-2">
                <div className="font-bold text-[#0F2942] mb-1">رتبه‌های چندسطحی در جامعه مرجع</div>
                <div className="flex justify-between">
                  <span className="text-slate-600">رتبه کل جامعه ({talent.cohort})</span>
                  <span className="font-bold tabular-nums">
                    {rank.overallRank ? `${toPersianDigits(rank.overallRank)} از ${toPersianDigits(rank.cohortTotal)}` : 'فاقد رتبه قطعی'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">رتبه استانی ({talent.province})</span>
                  <span className="font-bold tabular-nums">
                    {rank.provinceRank ? toPersianDigits(rank.provinceRank) : '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    رتبه مقطعی ({talent.cohort === 'SD' ? talent.schoolInfo?.grade : talent.universityInfo?.degree})
                  </span>
                  <span className="font-bold tabular-nums">
                    {rank.gradeOrDegreeRank ? toPersianDigits(rank.gradeOrDegreeRank) : '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    رتبه رشته‌ای ({talent.cohort === 'SD' ? talent.schoolInfo?.major : talent.universityInfo?.major})
                  </span>
                  <span className="font-bold tabular-nums">
                    {rank.majorRank ? toPersianDigits(rank.majorRank) : '—'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 5-Axis Breakdown with Independent Per-Axis Ranks */}
          {rank && (
            <div className="print-break-inside-avoid">
              <h3 className="text-sm font-bold text-[#0F2942] mb-3">عملکرد پنج محور و رتبه مستقل هر محور</h3>
              <div className="space-y-2.5">
                {AXIS_ORDER.map((axis) => {
                  const val = rank.axisScores[axis];
                  const axisRank = rank.axisRanks[axis];
                  const weightPct = Math.round(ruleVersion.weights[axis] * 100);
                  return (
                    <div key={axis} className="p-3 border border-slate-200 rounded-lg">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#0F2942]">محور {AXES_META[axis].title}</span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500">وزن {toPersianDigits(weightPct)}٪</span>
                        </div>
                        <div className="flex items-center gap-3 tabular-nums">
                          <span className="text-slate-500">
                            رتبه مستقل محور: <strong className="text-slate-800">{axisRank ? toPersianDigits(axisRank) : '—'}</strong>
                          </span>
                          <span className="font-extrabold text-[#0F2942]">
                            {val !== null ? formatPersianNumber(val, 1) : 'ارزیابی‌نشده'}
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${val ?? 0}%`,
                            backgroundColor: AXES_META[axis].color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 29-Indicator Coverage & Raw vs Equated Program History */}
          <div className="print-break-inside-avoid">
            <h3 className="text-sm font-bold text-[#0F2942] mb-3">
              ریز نمرات سنجه‌ها و تاریخچه برنامه‌ها (مقایسه نمره خام و هم‌ترازشده بیزین)
            </h3>
            <div className="border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3 text-start">محور</th>
                    <th className="py-2.5 px-3 text-start">سنجه رسمی</th>
                    <th className="py-2.5 px-3 text-start">برنامه / منبع</th>
                    <th className="py-2.5 px-3 text-start">نمره خام</th>
                    <th className="py-2.5 px-3 text-start">نمره هم‌ترازشده</th>
                    {canSeeEvaluatorCodes && <th className="py-2.5 px-3 text-start">کد ارزیابان</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {myEvaluations.map((ev) => (
                    <tr key={ev.id}>
                      <td className="py-2 px-3 font-semibold text-[#0F2942]">{AXES_META[ev.axis].title}</td>
                      <td className="py-2 px-3 text-slate-800">{INDICATOR_MAP[ev.indicatorId]?.title ?? ev.indicatorId}</td>
                      <td className="py-2 px-3 text-slate-600">{ev.programTitle}</td>
                      <td className="py-2 px-3 tabular-nums text-slate-600">{formatPersianNumber(ev.rawScore, 1)}</td>
                      <td className="py-2 px-3 tabular-nums font-bold text-[#0F2942]">
                        {formatPersianNumber(ev.equatedScore, 1)}
                      </td>
                      {canSeeEvaluatorCodes && (
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                          {ev.raters.map((r) => r.evaluatorCode).join('، ')}
                        </td>
                      )}
                    </tr>
                  ))}
                  {myEvaluations.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-slate-500">
                        هنوز نمره تأییدشده‌ای ثبت نشده است ({toPersianDigits(OFFICIAL_INDICATORS.length)} سنجه در انتظار ارزیابی).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Growth Trend Chart */}
          {talent.growthHistory.length > 1 && (
            <div className="print-break-inside-avoid">
              <h3 className="text-sm font-bold text-[#0F2942] mb-2">نمودار روند رشد امتیاز در دوره‌های متوالی</h3>
              <div className="border border-slate-200 rounded-xl p-4">
                <RtlChartWrapper height={200}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={talent.growthHistory} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis
                        orientation="right"
                        domain={[50, 100]}
                        tick={{ fontSize: 11, fill: '#475569' }}
                        tickFormatter={(v) => toPersianDigits(v)}
                      />
                      <Tooltip content={<RtlChartTooltip unit="امتیاز" />} />
                      <Line type="monotone" dataKey="score" name="امتیاز کل" stroke="#0F2942" strokeWidth={2.5} />
                      <Line type="monotone" dataKey="axisA" name="محور علمی" stroke="#B48A3E" strokeWidth={1.8} />
                      <Line type="monotone" dataKey="axisM" name="محور مهارتی" stroke="#1D4ED8" strokeWidth={1.8} />
                    </LineChart>
                  </ResponsiveContainer>
                </RtlChartWrapper>
              </div>
            </div>
          )}

          {/* Strengths, Weaknesses & IDP */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print-break-inside-avoid text-xs">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="font-bold text-emerald-800">نقاط قوت احرازشده</div>
              <ul className="list-disc ps-4 space-y-1 text-slate-700">
                {talent.strengths.length > 0 ? (
                  talent.strengths.map((s, i) => <li key={i}>{s}</li>)
                ) : (
                  <li>در انتظار تکمیل ارزیابی پایه</li>
                )}
              </ul>
              <div className="font-bold text-amber-800 pt-2">نیازهای پرورشی و فرصت‌های بهبود</div>
              <ul className="list-disc ps-4 space-y-1 text-slate-700">
                {talent.weaknesses.length > 0 ? (
                  talent.weaknesses.map((w, i) => <li key={i}>{w}</li>)
                ) : (
                  <li>ثبت نشده است</li>
                )}
              </ul>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="font-bold text-[#0F2942]">برنامه توسعه فردی (IDP) و مسیر پرورش</div>
              <p className="text-slate-700 leading-relaxed">{talent.idpNotes}</p>
              {talent.schoolArchive && (
                <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-600">
                  سوابق انتقالی از دوره دانش‌آموزی ({talent.schoolArchive.archivedCode}): امتیاز نهایی{' '}
                  {formatPersianNumber(talent.schoolArchive.finalCompositeScore, 1)} — سطح{' '}
                  {talent.schoolArchive.finalTier}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
