import React, { useMemo, useState } from 'react';
import { Download, Filter, Printer } from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import {
  AXES_META,
  AXIS_ORDER,
  calculateReferrerScore,
  computeMeanAndSd,
} from '../engine/scoring';
import { AxisKey, ReferrerLevel } from '../types';
import { formatJalaliDate, formatJalaliShort, formatPersianNumber, toPersianDigits } from '../utils/jalali';
import { JudicialEmblem } from '../components/JudicialEmblem';

type ReportId =
  | 'referrers'
  | 'referrals'
  | 'school'
  | 'university'
  | 'five_axis'
  | 'evaluators'
  | 'programs'
  | 'education'
  | 'growth'
  | 'top_talents'
  | 'geographic'
  | 'transitions';

const REPORT_LIST: Array<{ id: ReportId; title: string }> = [
  { id: 'referrers', title: '۱. گزارش نشانگرها' },
  { id: 'referrals', title: '۲. گزارش معرفی‌ها' },
  { id: 'school', title: '۳. گزارش دانش‌آموزی (SD)' },
  { id: 'university', title: '۴. گزارش دانشجویی (SJ)' },
  { id: 'five_axis', title: '۵. گزارش پنج‌محوری' },
  { id: 'evaluators', title: '۶. گزارش ارزیابان' },
  { id: 'programs', title: '۷. گزارش برنامه‌ها' },
  { id: 'education', title: '۸. گزارش آموزش' },
  { id: 'growth', title: '۹. گزارش رشد' },
  { id: 'top_talents', title: '۱۰. گزارش استعدادهای برتر' },
  { id: 'geographic', title: '۱۱. گزارش جغرافیایی' },
  { id: 'transitions', title: '۱۲. گزارش انتقال' },
];

export const ReportsPage: React.FC = () => {
  const { state, rankings, canSeeRealPII, getDisplayNameForCode, notify } = useNeshan();

  const [activeReport, setActiveReport] = useState<ReportId>('referrers');
  const [provinceFilter, setProvinceFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [instFilter, setInstFilter] = useState('');
  const [majorFilter, setMajorFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [refTypeFilter, setRefTypeFilter] = useState<'ALL' | ReferrerLevel>('ALL');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [axisFilter, setAxisFilter] = useState<'ALL' | AxisKey>('ALL');
  const [periodFilter, setPeriodFilter] = useState('1405');

  const talentScoresMap = useMemo(() => {
    const m: Record<string, number> = {};
    for (const [k, v] of Object.entries(rankings)) m[k] = v.compositeScore;
    return m;
  }, [rankings]);

  const citiesForProvince = useMemo(() => {
    if (provinceFilter === 'ALL') {
      return Object.values(state.provinces).flat();
    }
    return state.provinces[provinceFilter] ?? [];
  }, [provinceFilter, state.provinces]);

  // Build tabular dataset { headers, rows } dynamically for all 12 reports
  const reportTable = useMemo<{ headers: string[]; rows: string[][] }>(() => {
    const matchTalentFilters = (t: (typeof state.talents)[number]) => {
      if (provinceFilter !== 'ALL' && t.province !== provinceFilter) return false;
      if (cityFilter !== 'ALL' && t.city !== cityFilter) return false;
      const inst = t.cohort === 'SD' ? t.schoolInfo?.schoolName ?? '' : t.universityInfo?.universityName ?? '';
      if (instFilter.trim() && !inst.includes(instFilter.trim())) return false;
      const major = t.cohort === 'SD' ? t.schoolInfo?.major ?? '' : t.universityInfo?.major ?? '';
      if (majorFilter.trim() && !major.includes(majorFilter.trim())) return false;
      const grade = t.cohort === 'SD' ? t.schoolInfo?.grade ?? '' : t.universityInfo?.degree ?? '';
      if (gradeFilter.trim() && !grade.includes(gradeFilter.trim())) return false;
      if (tierFilter !== 'ALL' && rankings[t.code]?.tier !== tierFilter) return false;
      return true;
    };

    switch (activeReport) {
      case 'referrers': {
        const list = state.referrers
          .filter((r) => {
            if (provinceFilter !== 'ALL' && r.province !== provinceFilter) return false;
            if (cityFilter !== 'ALL' && r.city !== cityFilter) return false;
            if (refTypeFilter !== 'ALL' && r.level !== refTypeFilter) return false;
            return true;
          })
          .map((r) => ({ r, s: calculateReferrerScore(r, state.referrals, talentScoresMap) }))
          .sort((a, b) => b.s.totalScore - a.s.totalScore);
        return {
          headers: ['رتبه', 'کد نشانگر', 'نام / مرکز', 'سطح', 'استان', 'تعداد معرفی', 'پذیرفته‌شده', 'کیفیت بیزین', 'امتیاز کل'],
          rows: list.map((item, idx) => [
            toPersianDigits(idx + 1),
            item.r.code,
            item.r.name,
            item.r.level,
            item.r.province,
            toPersianDigits(item.s.totalReferrals),
            toPersianDigits(item.s.acceptedTalents),
            `${formatPersianNumber(item.s.bayesianPassRate, 1)}٪`,
            formatPersianNumber(item.s.totalScore, 1),
          ]),
        };
      }
      case 'referrals': {
        const filtered = state.referrals.filter((ref) => {
          if (provinceFilter !== 'ALL' && ref.province !== provinceFilter) return false;
          if (cityFilter !== 'ALL' && ref.city !== cityFilter) return false;
          if (instFilter.trim() && !ref.institution.includes(instFilter.trim())) return false;
          return true;
        });
        return {
          headers: ['شناسه معرفی', 'کد معرف', 'کد نشان‌دار', 'جامعه', 'استان', 'مرکز/مدرسه', 'تاریخ ثبت', 'وضعیت'],
          rows: filtered.map((r) => [
            r.id,
            r.referrerCode,
            r.candidateCode ?? '—',
            r.cohort === 'SD' ? 'دانش‌آموزی' : 'دانشجویی',
            r.province,
            r.institution,
            formatJalaliShort(r.submittedAt),
            r.status,
          ]),
        };
      }
      case 'school': {
        const list = state.talents.filter((t) => t.cohort === 'SD' && matchTalentFilters(t));
        return {
          headers: ['رتبه کل', 'کد SD', 'نام/شناسه', 'استان', 'مدرسه', 'پایه/رشته', 'مرحله', 'امتیاز کل', 'سطح'],
          rows: list.map((t) => {
            const rk = rankings[t.code];
            return [
              rk?.overallRank ? toPersianDigits(rk.overallRank) : '—',
              t.code,
              canSeeRealPII ? getDisplayNameForCode(t.code) : 'محرمانه',
              t.province,
              t.schoolInfo?.schoolName ?? '—',
              `${t.schoolInfo?.grade ?? ''} / ${t.schoolInfo?.major ?? ''}`,
              `مرحله ${toPersianDigits(t.currentStage)}`,
              formatPersianNumber(rk?.compositeScore ?? 0, 1),
              rk?.tier ?? '—',
            ];
          }),
        };
      }
      case 'university': {
        const list = state.talents.filter((t) => t.cohort === 'SJ' && matchTalentFilters(t));
        return {
          headers: ['رتبه کل', 'کد SJ', 'نام/شناسه', 'استان', 'دانشگاه', 'مقطع/رشته', 'مقالات', 'امتیاز کل', 'سطح'],
          rows: list.map((t) => {
            const rk = rankings[t.code];
            return [
              rk?.overallRank ? toPersianDigits(rk.overallRank) : '—',
              t.code,
              canSeeRealPII ? getDisplayNameForCode(t.code) : 'محرمانه',
              t.province,
              t.universityInfo?.universityName ?? '—',
              `${t.universityInfo?.degree ?? ''} / ${t.universityInfo?.major ?? ''}`,
              toPersianDigits(t.universityInfo?.papersCount ?? 0),
              formatPersianNumber(rk?.compositeScore ?? 0, 1),
              rk?.tier ?? '—',
            ];
          }),
        };
      }
      case 'five_axis': {
        const axes = axisFilter === 'ALL' ? AXIS_ORDER : [axisFilter];
        const filteredTalents = state.talents.filter(matchTalentFilters);
        return {
          headers: ['محور ارزیابی', 'وزن آیین‌نامه', 'میانگین دانش‌آموزی', 'میانگین دانشجویی', 'میانگین کل', 'تعداد پرونده ارزیابی‌شده'],
          rows: axes.map((ax) => {
            const sd = filteredTalents
              .filter((t) => t.cohort === 'SD')
              .map((t) => rankings[t.code]?.axisScores[ax])
              .filter((v): v is number => typeof v === 'number');
            const sj = filteredTalents
              .filter((t) => t.cohort === 'SJ')
              .map((t) => rankings[t.code]?.axisScores[ax])
              .filter((v): v is number => typeof v === 'number');
            const all = [...sd, ...sj];
            const avg = (arr: number[]) =>
              arr.length ? formatPersianNumber(arr.reduce((a, b) => a + b, 0) / arr.length, 1) : '—';
            return [
              AXES_META[ax].title,
              `${toPersianDigits(AXES_META[ax].defaultWeight * 100)}٪`,
              avg(sd),
              avg(sj),
              avg(all),
              toPersianDigits(all.length),
            ];
          }),
        };
      }
      case 'evaluators': {
        return {
          headers: ['کد ارزیاب', 'نام ارزیاب', 'تخصص', 'استان', 'کل ارزیابی‌ها', 'موارد اختلاف >۱۵', 'نرخ توافق'],
          rows: state.evaluators
            .filter((ev) => provinceFilter === 'ALL' || ev.province === provinceFilter)
            .map((ev) => {
              const mine = state.evaluations.filter((e) =>
                e.raters.some((r) => r.evaluatorCode === ev.code)
              );
              const disc = mine.filter(
                (e) =>
                  e.adjudicationStatus === 'اختلاف معنادار — نیازمند ارزیاب سوم' ||
                  e.adjudicationStatus === 'تعیین تکلیف شده با داور سوم'
              ).length;
              const rate = mine.length ? Math.round(((mine.length - disc) / mine.length) * 100) : 100;
              return [
                ev.code,
                ev.fullName,
                ev.specialty,
                ev.province,
                toPersianDigits(mine.length),
                toPersianDigits(disc),
                `${toPersianDigits(rate)}٪`,
              ];
            }),
        };
      }
      case 'programs': {
        return {
          headers: ['کد برنامه', 'عنوان برنامه', 'دسته', 'جامعه هدف', 'استان', 'شرکت‌کننده', 'میانگین خام', 'میانگین هم‌تراز', 'وضعیت'],
          rows: state.programs
            .filter((p) => provinceFilter === 'ALL' || p.province === provinceFilter)
            .map((p) => {
              const rawStats = computeMeanAndSd(p.participants.map((x) => x.rawTotal));
              const eqStats = computeMeanAndSd(p.participants.map((x) => x.equatedTotal));
              return [
                p.code,
                p.title,
                p.category,
                p.targetCohort,
                p.province,
                toPersianDigits(p.participants.length),
                formatPersianNumber(rawStats.mean, 1),
                formatPersianNumber(eqStats.mean, 1),
                p.status,
              ];
            }),
        };
      }
      case 'education': {
        return {
          headers: ['کد دوره', 'عنوان دوره', 'مسیر آموزشی', 'مدرس', 'فراگیران', 'میانگین پیشرفت', 'تأییدشده/گواهی'],
          rows: state.courses.map((c) => {
            const avgProg = c.enrollments.length
              ? Math.round(
                  c.enrollments.reduce((a, b) => a + b.progressPercent, 0) / c.enrollments.length
                )
              : 0;
            const approved = c.enrollments.filter((e) => e.evaluatorApproved).length;
            return [
              c.code,
              c.title,
              c.track === 'referrer' ? 'نشانگرها' : c.track === 'school' ? 'دانش‌آموزی' : 'دانشجویی',
              c.instructor,
              toPersianDigits(c.enrollments.length),
              `${toPersianDigits(avgProg)}٪`,
              toPersianDigits(approved),
            ];
          }),
        };
      }
      case 'growth': {
        const list = state.talents.filter(matchTalentFilters);
        return {
          headers: ['کد نشان‌دار', 'جامعه', 'استان', 'اولین امتیاز', 'آخرین امتیاز', 'میزان رشد', 'مرحله فعلی'],
          rows: list.map((t) => {
            const first = t.growthHistory[0]?.score ?? 0;
            const last = t.growthHistory[t.growthHistory.length - 1]?.score ?? 0;
            const delta = Math.round((last - first) * 10) / 10;
            return [
              t.code,
              t.cohort === 'SD' ? 'دانش‌آموزی' : 'دانشجویی',
              t.province,
              formatPersianNumber(first, 1),
              formatPersianNumber(last, 1),
              `${delta >= 0 ? '+' : ''}${formatPersianNumber(delta, 1)}`,
              `مرحله ${toPersianDigits(t.currentStage)}`,
            ];
          }),
        };
      }
      case 'top_talents': {
        const list = state.talents
          .filter((t) => {
            const tier = rankings[t.code]?.tier;
            return (tier === 'نشان زرین' || tier === 'نشان سیمین') && matchTalentFilters(t);
          })
          .sort((a, b) => (rankings[b.code]?.compositeScore ?? 0) - (rankings[a.code]?.compositeScore ?? 0));
        return {
          headers: ['کد نشان‌دار', 'جامعه', 'استان', 'رتبه کل', 'امتیاز کل (S)', 'سطح ظرفیت ویژه', 'تعداد حوزه تخصصی'],
          rows: list.map((t) => {
            const rk = rankings[t.code];
            return [
              t.code,
              t.cohort === 'SD' ? 'دانش‌آموزی' : 'دانشجویی',
              t.province,
              rk?.overallRank ? toPersianDigits(rk.overallRank) : '—',
              formatPersianNumber(rk?.compositeScore ?? 0, 2),
              rk?.tier ?? '—',
              toPersianDigits(t.domains.length),
            ];
          }),
        };
      }
      case 'geographic': {
        const provs = Object.keys(state.provinces).filter(
          (p) => provinceFilter === 'ALL' || p === provinceFilter
        );
        return {
          headers: ['استان', 'تعداد نشانگر', 'دانش‌آموزی (SD)', 'دانشجویی (SJ)', 'کل نشان‌دارها', 'تعداد نشان زرین'],
          rows: provs.map((p) => {
            const refs = state.referrers.filter((r) => r.province === p).length;
            const sd = state.talents.filter((t) => t.province === p && t.cohort === 'SD').length;
            const sj = state.talents.filter((t) => t.province === p && t.cohort === 'SJ').length;
            const gold = state.talents.filter(
              (t) => t.province === p && rankings[t.code]?.tier === 'نشان زرین'
            ).length;
            return [
              p,
              toPersianDigits(refs),
              toPersianDigits(sd),
              toPersianDigits(sj),
              toPersianDigits(sd + sj),
              toPersianDigits(gold),
            ];
          }),
        };
      }
      case 'transitions': {
        return {
          headers: ['شناسه انتقال', 'شناسه دائمی', 'کد دانش‌آموزی مبدأ', 'کد دانشجویی مقصد', 'دانشگاه و رشته', 'تاریخ انتقال', 'تأییدکننده'],
          rows: state.transitions.map((tr) => [
            tr.id,
            tr.personUid,
            tr.fromCode,
            tr.toCode,
            `${tr.universityName} — ${tr.degree} ${tr.major}`,
            formatJalaliShort(tr.transitionDate),
            tr.approvedBy,
          ]),
        };
      }
    }
  }, [
    activeReport,
    state,
    rankings,
    talentScoresMap,
    provinceFilter,
    cityFilter,
    instFilter,
    majorFilter,
    gradeFilter,
    refTypeFilter,
    tierFilter,
    axisFilter,
    canSeeRealPII,
    getDisplayNameForCode,
  ]);

  // Excel-compatible CSV export with UTF-8 BOM (\uFEFF)
  const handleExportCsv = () => {
    const escapeCell = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const csvLines = [
      reportTable.headers.map(escapeCell).join(','),
      ...reportTable.rows.map((r) => r.map(escapeCell).join(',')),
    ];
    const bom = '\uFEFF';
    const blob = new Blob([bom + csvLines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `neshan-report-${activeReport}-${periodFilter}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify('فایل خروجی اکسل (CSV با رمزگذاری UTF-8 BOM) با موفقیت دانلود شد.', 'success');
  };

  const currentReportTitle =
    REPORT_LIST.find((r) => r.id === activeReport)?.title ?? 'گزارش مدیریتی';

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F2942]">گزارش‌ها و تحلیل‌های مدیریتی (۱۲ گزارش رسمی)</h1>
          <p className="text-xs text-slate-500 mt-1">
            فیلتر چندبعدی، خروجی استاندارد Excel (UTF-8 BOM فارسی) و چاپ رسمی PDF راست‌به‌چپ
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800"
          >
            <Download className="w-3.5 h-3.5" />
            <span>خروجی Excel (UTF-8 BOM)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-lg hover:bg-[#163A5C]"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>چاپ / PDF رسمی</span>
          </button>
        </div>
      </div>

      {/* 12 Report Selector Chips */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {REPORT_LIST.map((rep) => (
          <button
            key={rep.id}
            type="button"
            onClick={() => setActiveReport(rep.id)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors text-start truncate ${
              activeReport === rep.id
                ? 'bg-[#0F2942] text-white border-[#0F2942]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-[#B48A3E]'
            }`}
          >
            {rep.title}
          </button>
        ))}
      </div>

      {/* Multi-Dimensional Filter Bar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-[#0F2942]">
          <Filter className="w-3.5 h-3.5 text-[#B48A3E]" />
          <span>فیلترهای چندبعدی گزارش</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
          >
            <option value="1405">سال تحصیلی ۱۴۰۵</option>
            <option value="1405-spring">فصل بهار ۱۴۰۵</option>
            <option value="1405-autumn">فصل پاییز ۱۴۰۵</option>
          </select>
          <select
            value={provinceFilter}
            onChange={(e) => {
              setProvinceFilter(e.target.value);
              setCityFilter('ALL');
            }}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">همه استان‌ها</option>
            {Object.keys(state.provinces).map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">همه شهرستان‌ها</option>
            {citiesForProvince.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            value={instFilter}
            onChange={(e) => setInstFilter(e.target.value)}
            placeholder="مدرسه یا دانشگاه..."
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
          />
          <input
            value={majorFilter}
            onChange={(e) => setMajorFilter(e.target.value)}
            placeholder="رشته تحصیلی..."
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
          />
          <input
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            placeholder="پایه یا مقطع..."
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
          />
          <select
            value={refTypeFilter}
            onChange={(e) => setRefTypeFilter(e.target.value as 'ALL' | ReferrerLevel)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">همه انواع نشانگر</option>
            <option value="عام">نشانگر عام (MA)</option>
            <option value="خاص">نشانگر خاص (MK)</option>
            <option value="ویژه">نشانگر ویژه (MV)</option>
          </select>
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">همه سطوح استعداد</option>
            <option value="نشان زرین">نشان زرین</option>
            <option value="نشان سیمین">نشان سیمین</option>
            <option value="نشان برنزی">نشان برنزی</option>
            <option value="مستعد پایه">مستعد پایه</option>
            <option value="ارزیابی ناقص (بدون رتبه قطعی)">ارزیابی ناقص</option>
          </select>
          <select
            value={axisFilter}
            onChange={(e) => setAxisFilter(e.target.value as 'ALL' | AxisKey)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">همه ۵ محور ارزیابی</option>
            {AXIS_ORDER.map((ax) => (
              <option key={ax} value={ax}>محور {AXES_META[ax].title}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Printable Official Report Output */}
      <div className="print-container bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <JudicialEmblem className="w-10 h-10 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-[#B48A3E]">
                اداره نشان‌گذاری و استعدادسنجی قوه قضاییه — سامانه ملی نشان
              </div>
              <h2 className="text-sm font-extrabold text-[#0F2942]">{currentReportTitle}</h2>
            </div>
          </div>
          <div className="text-end text-[11px] text-slate-500 tabular-nums">
            <div>تاریخ استخراج: {formatJalaliDate(new Date())}</div>
            <div>تعداد رکورد: {toPersianDigits(reportTable.rows.length)} ردیف</div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                {reportTable.headers.map((h) => (
                  <th key={h} className="py-3 px-4 font-semibold text-start whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reportTable.rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  {row.map((cell, ci) => (
                    <td key={ci} className="py-2.5 px-4 tabular-nums text-slate-800 whitespace-nowrap">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
              {reportTable.rows.length === 0 && (
                <tr>
                  <td colSpan={reportTable.headers.length} className="py-8 text-center text-slate-500">
                    هیچ رکوردی با فیلترهای انتخاب‌شده یافت نشد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
