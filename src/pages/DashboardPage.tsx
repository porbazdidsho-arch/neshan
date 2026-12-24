import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowUpLeft,
  Award,
  BookOpen,
  FileCheck2,
  GraduationCap,
  Send,
  UserCheck,
} from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import { AXES_META, AXIS_ORDER, LIFECYCLE_STAGE_TITLES } from '../engine/scoring';
import { RtlChartTooltip, RtlChartWrapper } from '../components/RtlChartWrapper';
import { formatJalaliShort, formatPersianNumber, toPersianDigits } from '../utils/jalali';

export const DashboardPage: React.FC = () => {
  const {
    state,
    rankings,
    setActiveMenu,
    openTalentDossier,
    openReferrerDossier,
    activeRoleConfig,
  } = useNeshan();

  // 6 KPI Hero Aggregates
  const kpis = useMemo(() => {
    const refGeneral = state.referrers.filter((r) => r.level === 'عام').length;
    const refInst = state.referrers.filter((r) => r.level === 'خاص').length;
    const refSpecial = state.referrers.filter((r) => r.level === 'ویژه').length;

    const schoolCount = state.talents.filter((t) => t.cohort === 'SD').length;
    const uniCount = state.talents.filter((t) => t.cohort === 'SJ').length;

    const refAccepted = state.referrals.filter(
      (r) => r.status === 'پذیرفته‌شده' || r.status === 'عبور از غربالگری'
    ).length;
    const refPending = state.referrals.filter((r) => r.status === 'در انتظار غربالگری').length;
    const refRejected = state.referrals.filter((r) => r.status === 'ردشده').length;

    const inEval = state.talents.filter((t) => t.status === 'در حال ارزیابی').length;
    const rankedFinal = Object.values(rankings).filter((r) => r.isRanked).length;

    const goldenCount = Object.values(rankings).filter((r) => r.tier === 'نشان زرین').length;
    const discrepancies = state.evaluations.filter(
      (e) => e.adjudicationStatus === 'اختلاف معنادار — نیازمند ارزیاب سوم'
    ).length;
    const pendingConsent = state.identityVault.filter(
      (v) => v.guardian?.required && v.guardian.status !== 'تأییدشده'
    ).length;
    const needsFollowUp = discrepancies + pendingConsent + Object.values(rankings).filter((r) => !r.isRanked).length;

    return {
      totalReferrers: state.referrers.length,
      refGeneral,
      refInst,
      refSpecial,
      totalTalents: state.talents.length,
      schoolCount,
      uniCount,
      totalReferrals: state.referrals.length,
      refAccepted,
      refPending,
      refRejected,
      inEval,
      rankedFinal,
      programsCount: state.programs.length,
      coursesCount: state.courses.length,
      goldenCount,
      needsFollowUp,
      discrepancies,
      pendingConsent,
    };
  }, [state, rankings]);

  // Chart 2: 5-Axis Averages by School (SD) vs University (SJ)
  const axisComparisonData = useMemo(() => {
    return AXIS_ORDER.map((axis) => {
      const sdVals = state.talents
        .filter((t) => t.cohort === 'SD')
        .map((t) => rankings[t.code]?.axisScores[axis])
        .filter((v): v is number => typeof v === 'number');
      const sjVals = state.talents
        .filter((t) => t.cohort === 'SJ')
        .map((t) => rankings[t.code]?.axisScores[axis])
        .filter((v): v is number => typeof v === 'number');

      const sdAvg = sdVals.length
        ? Math.round((sdVals.reduce((a, b) => a + b, 0) / sdVals.length) * 10) / 10
        : 0;
      const sjAvg = sjVals.length
        ? Math.round((sjVals.reduce((a, b) => a + b, 0) / sjVals.length) * 10) / 10
        : 0;

      return {
        axis: AXES_META[axis].title,
        دانش‌آموزی: sdAvg,
        دانشجویی: sjAvg,
      };
    });
  }, [state.talents, rankings]);

  // Chart 3: Provincial Distribution
  const provinceData = useMemo(() => {
    const provinces = Object.keys(state.provinces);
    return provinces
      .map((prov) => ({
        province: prov,
        نشان‌دارها: state.talents.filter((t) => t.province === prov).length,
        نشانگرها: state.referrers.filter((r) => r.province === prov).length,
      }))
      .sort((a, b) => b['نشان‌دارها'] - a['نشان‌دارها']);
  }, [state.provinces, state.talents, state.referrers]);

  // Chart 4: 9-Stage Lifecycle Distribution
  const lifecycleData = useMemo(() => {
    return LIFECYCLE_STAGE_TITLES.map((title, idx) => {
      const stageNum = idx + 1;
      const shortName = title.replace(/^[۰-۹]+\.\s*/, '');
      return {
        stage: `مرحله ${toPersianDigits(stageNum)}`,
        fullTitle: shortName,
        تعداد: state.talents.filter((t) => t.currentStage === stageNum).length,
      };
    });
  }, [state.talents]);

  const handleActionClick = (n: (typeof state.notifications)[number]) => {
    if (n.targetMenu === 'talents' && n.targetCode && activeRoleConfig.allowedMenus.includes('talents')) {
      openTalentDossier(n.targetCode);
    } else if (
      n.targetMenu === 'referrers' &&
      n.targetCode &&
      activeRoleConfig.allowedMenus.includes('referrers')
    ) {
      openReferrerDossier(n.targetCode);
    } else if (activeRoleConfig.allowedMenus.includes(n.targetMenu)) {
      setActiveMenu(n.targetMenu);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F2942]">داشبورد مدیریتی سامانه ملی نشان</h1>
          <p className="text-xs text-slate-500 mt-1">
            نمای کلان شبکه‌سازی نشانگرها، پایش پرونده‌های مستقل دانش‌آموزی و دانشجویی، و شاخص‌های ارزیابی پنج‌محوری
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span>دوره ارزیابی جاری: ۱۴۰۵</span>
          <span aria-hidden="true">·</span>
          <span>نسخه آیین‌نامه: {state.ruleVersions.find((r) => r.active)?.version ?? 'v1.0'}</span>
        </div>
      </div>

      {/* 6 KPI Hero Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. کل نشانگرها */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">کل نشانگرهای شبکه</span>
            <UserCheck className="w-4 h-4 text-[#0F2942]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#0F2942] tabular-nums">
              {formatPersianNumber(kpis.totalReferrers)}
            </span>
            <span className="text-xs text-slate-500">معرف فعال</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-600 tabular-nums">
            <span>عام: {toPersianDigits(kpis.refGeneral)}</span>
            <span aria-hidden="true">·</span>
            <span>خاص: {toPersianDigits(kpis.refInst)}</span>
            <span aria-hidden="true">·</span>
            <span>ویژه: {toPersianDigits(kpis.refSpecial)}</span>
          </div>
        </div>

        {/* 2. کل نشان‌دارها */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">کل نشان‌دارهای پرونده‌دار</span>
            <GraduationCap className="w-4 h-4 text-[#B48A3E]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#0F2942] tabular-nums">
              {formatPersianNumber(kpis.totalTalents)}
            </span>
            <span className="text-xs text-slate-500">استعداد حقوقی</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-600 tabular-nums">
            <span>دانش‌آموزی (SD): {toPersianDigits(kpis.schoolCount)}</span>
            <span aria-hidden="true">·</span>
            <span>دانشجویی (SJ): {toPersianDigits(kpis.uniCount)}</span>
          </div>
        </div>

        {/* 3. معرفی‌ها */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">وضعیت معرفی‌های ثبت‌شده</span>
            <Send className="w-4 h-4 text-blue-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#0F2942] tabular-nums">
              {formatPersianNumber(kpis.totalReferrals)}
            </span>
            <span className="text-xs text-slate-500">معرفی کل</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2 text-[11px] tabular-nums">
            <span className="text-emerald-700 font-medium">تأیید/عبور: {toPersianDigits(kpis.refAccepted)}</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-amber-700 font-medium">در انتظار: {toPersianDigits(kpis.refPending)}</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-rose-700 font-medium">ردشده: {toPersianDigits(kpis.refRejected)}</span>
          </div>
        </div>

        {/* 4. در حال ارزیابی و رتبه نهایی */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">ارزیابی و رتبه‌بندی قطعی</span>
            <FileCheck2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#0F2942] tabular-nums">
              {formatPersianNumber(kpis.rankedFinal)}
            </span>
            <span className="text-xs text-slate-500">دارای رتبه قطعی</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-600 tabular-nums">
            <span>در حال ارزیابی: {toPersianDigits(kpis.inEval)}</span>
            <span aria-hidden="true">·</span>
            <span>ارزیابان فعال: {toPersianDigits(state.evaluators.length)}</span>
          </div>
        </div>

        {/* 5. برنامه‌ها و دوره‌ها */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">برنامه‌های سنجش و دوره‌های آموزشی</span>
            <BookOpen className="w-4 h-4 text-indigo-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#0F2942] tabular-nums">
              {formatPersianNumber(kpis.programsCount + kpis.coursesCount)}
            </span>
            <span className="text-xs text-slate-500">رویداد و دوره فعال</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-600 tabular-nums">
            <span>برنامه و رویداد: {toPersianDigits(kpis.programsCount)}</span>
            <span aria-hidden="true">·</span>
            <span>دوره آموزشی: {toPersianDigits(kpis.coursesCount)}</span>
          </div>
        </div>

        {/* 6. ظرفیت ویژه و نیازمند پیگیری */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">ظرفیت ویژه و موارد نیازمند پیگیری</span>
            <Award className="w-4 h-4 text-[#B48A3E]" />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-2xl font-extrabold text-[#8A6522] tabular-nums">
              {formatPersianNumber(kpis.goldenCount)}
            </span>
            <span className="text-xs text-slate-600">نشان زرین</span>
            <span className="text-slate-300">|</span>
            <span className="text-lg font-bold text-rose-700 tabular-nums">
              {formatPersianNumber(kpis.needsFollowUp)}
            </span>
            <span className="text-xs text-rose-700">نیازمند پیگیری</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-600 tabular-nums">
            <span>اختلاف داوری: {toPersianDigits(kpis.discrepancies)}</span>
            <span aria-hidden="true">·</span>
            <span>رضایت‌نامه ولی: {toPersianDigits(kpis.pendingConsent)}</span>
          </div>
        </div>
      </div>

      {/* 4 RTL-Safe Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Chart 1: روند ماهانه معرفی‌ها */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#0F2942]">۱. روند ماهانه معرفی‌های ثبت‌شده</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              مقایسه معرفی‌های دانش‌آموزی، دانشجویی و مجموع پذیرفته‌شدگان در سال ۱۴۰۵
            </p>
          </div>
          <RtlChartWrapper height={255}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={state.monthlyReferralStats}
                margin={{ top: 8, right: 16, left: 8, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="schoolFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F2942" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0F2942" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="uniFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#B48A3E" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#B48A3E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(v) => toPersianDigits(v)}
                />
                <Tooltip content={<RtlChartTooltip unit="نفر" />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="school"
                  name="دانش‌آموزی"
                  stroke="#0F2942"
                  strokeWidth={2}
                  fill="url(#schoolFill)"
                />
                <Area
                  type="monotone"
                  dataKey="university"
                  name="دانشجویی"
                  stroke="#B48A3E"
                  strokeWidth={2}
                  fill="url(#uniFill)"
                />
                <Area
                  type="monotone"
                  dataKey="accepted"
                  name="پذیرفته‌شده"
                  stroke="#0F766E"
                  strokeWidth={2}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </RtlChartWrapper>
        </div>

        {/* Chart 2: میانگین ۵ محور ارزیابی به تفکیک دانش‌آموزی و دانشجویی (Grouped BarChart — NO radar) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#0F2942]">
              ۲. میانگین ۵ محور ارزیابی (دانش‌آموزی در برابر دانشجویی)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              نمرات هم‌ترازشده بر اساس آیین‌نامه فعال در مقیاس ۰ تا ۱۰۰
            </p>
          </div>
          <RtlChartWrapper height={255}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={axisComparisonData}
                margin={{ top: 8, right: 16, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="axis" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis
                  orientation="right"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(v) => toPersianDigits(v)}
                />
                <Tooltip content={<RtlChartTooltip unit="امتیاز" />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="دانش‌آموزی" fill="#0F2942" radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="دانشجویی" fill="#B48A3E" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </RtlChartWrapper>
        </div>

        {/* Chart 3: پراکندگی استانی (Horizontal BarChart) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#0F2942]">۳. پراکندگی استانی نشان‌دارها و نشانگرها</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              توزیع جغرافیایی شبکه استعدادیابی در ۶ استان فعال سامانه
            </p>
          </div>
          <RtlChartWrapper height={255}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={provinceData}
                margin={{ top: 8, right: 20, left: 12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(v) => toPersianDigits(v)}
                />
                <YAxis
                  type="category"
                  dataKey="province"
                  orientation="right"
                  width={92}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip content={<RtlChartTooltip unit="مورد" />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="نشان‌دارها" fill="#0F2942" radius={[4, 0, 0, 4]} barSize={12} />
                <Bar dataKey="نشانگرها" fill="#0F766E" radius={[4, 0, 0, 4]} barSize={12} />
              </BarChart>
            </ResponsiveContainer>
          </RtlChartWrapper>
        </div>

        {/* Chart 4: توزیع مراحل ۹گانه چرخه‌عمر */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#0F2942]">۴. توزیع مراحل ۹گانه چرخه‌عمر رشد استعداد</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تعداد پرونده‌های فعال از مرحله ۱ (معرفی اولیه) تا مرحله ۹ (هدایت تخصصی)
            </p>
          </div>
          <RtlChartWrapper height={255}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lifecycleData} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="stage" tick={{ fontSize: 10, fill: '#475569' }} />
                <YAxis
                  orientation="right"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(v) => toPersianDigits(v)}
                />
                <Tooltip content={<RtlChartTooltip unit="پرونده" />} />
                <Bar dataKey="تعداد" name="تعداد پرونده" fill="#1E40AF" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </RtlChartWrapper>
        </div>
      </div>

      {/* Actionable Notifications & Follow-ups Panel */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#0F2942]">اعلان‌ها، هشدارها و پیگیری‌های عملیاتی</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              معرفی‌های جدید، پرونده‌های ناقص، رضایت‌نامه‌های ولی در انتظار، ارزیابی‌های دارای اختلاف و مهلت‌های اقدام
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            {toPersianDigits(state.notifications.length)} مورد فعال
          </span>
        </div>
        <div className="divide-y divide-slate-100">
          {state.notifications.map((n) => (
            <div
              key={n.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    n.severity === 'danger'
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : n.severity === 'warning'
                      ? 'bg-amber-50 text-amber-700 border border-amber-200'
                      : 'bg-blue-50 text-blue-700 border border-blue-200'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-slate-900">{n.title}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-500">{n.type}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-400 tabular-nums">{formatJalaliShort(n.createdAt)}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.description}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleActionClick(n)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F2942] bg-slate-100 hover:bg-[#0F2942] hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 self-end sm:self-center"
              >
                <span>پیگیری مورد</span>
                <ArrowUpLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
