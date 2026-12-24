import type {
  AdjudicationStatus,
  AiGrowthAdvice,
  AxisKey,
  ComputedTalentMetrics,
  EvaluationRecord,
  ProgramCategory,
  RaterScoreEntry,
  ReferralRecord,
  Referrer,
  ReferrerLevel,
  ReferrerScoreBreakdown,
  RuleVersion,
  TalentProfile,
  TalentRankingSummary,
} from '../types.ts';

export interface AxisDefinition {
  key: AxisKey;
  title: string;
  defaultWeight: number;
  description: string;
  color: string;
}

export interface IndicatorDefinition {
  id: string;
  axis: AxisKey;
  title: string;
  isVerifiable?: boolean;
}

export interface DomainDefinition {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  primaryAxes: AxisKey[];
}

export const AXES_META: Record<AxisKey, AxisDefinition> = {
  A: {
    key: 'A',
    title: 'علمی',
    defaultWeight: 0.25,
    description: 'دانش، تحلیل، استدلال و توان علمی حقوقی و قضایی',
    color: '#0F2942',
  },
  M: {
    key: 'M',
    title: 'مهارتی',
    defaultWeight: 0.25,
    description: 'مهارت عملی، فن بیان، دفاع شفاهی، مذاکره و حل مسئله',
    color: '#1D4ED8',
  },
  E: {
    key: 'E',
    title: 'اخلاقی',
    defaultWeight: 0.2,
    description: 'صداقت، امانت‌داری، مسئولیت‌پذیری، عدالت‌خواهی و نظم',
    color: '#0F766E',
  },
  O: {
    key: 'O',
    title: 'اصالت',
    defaultWeight: 0.15,
    description: 'صحت مدارک، اصالت آثار، اعتبار دستاوردها و احراز مالکیت',
    color: '#B48A3E',
  },
  C: {
    key: 'C',
    title: 'اجتماعی',
    defaultWeight: 0.15,
    description: 'مهارت ارتباطی، مشارکت اجتماعی، همکاری و مسئولیت اجتماعی',
    color: '#4338CA',
  },
};

export const AXIS_ORDER: AxisKey[] = ['A', 'M', 'E', 'O', 'C'];

export const OFFICIAL_INDICATORS: IndicatorDefinition[] = [
  // علمی (6)
  { id: 'A1', axis: 'A', title: 'دانش حقوقی و قضایی' },
  { id: 'A2', axis: 'A', title: 'قدرت تحلیل و استدلال' },
  { id: 'A3', axis: 'A', title: 'درک مفاهیم و مسائل حقوقی' },
  { id: 'A4', axis: 'A', title: 'قدرت استنباط و تشخیص' },
  { id: 'A5', axis: 'A', title: 'توانایی نگارش و پژوهش' },
  { id: 'A6', axis: 'A', title: 'قدرت حل مسائل علمی' },
  // مهارتی (6)
  { id: 'M1', axis: 'M', title: 'فن بیان و سخنوری' },
  { id: 'M2', axis: 'M', title: 'قدرت دفاع و استدلال شفاهی' },
  { id: 'M3', axis: 'M', title: 'مذاکره و اقناع' },
  { id: 'M4', axis: 'M', title: 'حل مسئله و تفکر انتقادی' },
  { id: 'M5', axis: 'M', title: 'تصمیم‌گیری و مدیریت موقعیت' },
  { id: 'M6', axis: 'M', title: 'کار گروهی' },
  // اخلاقی (6)
  { id: 'E1', axis: 'E', title: 'صداقت و امانت‌داری' },
  { id: 'E2', axis: 'E', title: 'مسئولیت‌پذیری' },
  { id: 'E3', axis: 'E', title: 'رعایت حقوق دیگران' },
  { id: 'E4', axis: 'E', title: 'عدالت‌خواهی' },
  { id: 'E5', axis: 'E', title: 'نظم و انضباط' },
  { id: 'E6', axis: 'E', title: 'پایبندی به تعهدات' },
  // اصالت (5)
  { id: 'O1', axis: 'O', title: 'صحت مدارک تحصیلی', isVerifiable: true },
  { id: 'O2', axis: 'O', title: 'اصالت آثار علمی و پژوهشی', isVerifiable: true },
  { id: 'O3', axis: 'O', title: 'اعتبار دستاوردها', isVerifiable: true },
  { id: 'O4', axis: 'O', title: 'صحت سوابق و اطلاعات ثبت‌شده', isVerifiable: true },
  { id: 'O5', axis: 'O', title: 'احراز مالکیت و انتساب آثار', isVerifiable: true },
  // اجتماعی (6)
  { id: 'C1', axis: 'C', title: 'مهارت ارتباطی' },
  { id: 'C2', axis: 'C', title: 'مشارکت اجتماعی' },
  { id: 'C3', axis: 'C', title: 'همکاری گروهی' },
  { id: 'C4', axis: 'C', title: 'مسئولیت اجتماعی' },
  { id: 'C5', axis: 'C', title: 'تعامل با محیط' },
  { id: 'C6', axis: 'C', title: 'مشارکت در فعالیت‌های جمعی' },
];

export const INDICATOR_MAP: Record<string, IndicatorDefinition> = Object.fromEntries(
  OFFICIAL_INDICATORS.map((ind) => [ind.id, ind])
);

export const OFFICIAL_DOMAINS: DomainDefinition[] = [
  {
    id: 'DOM-01',
    title: 'تحلیل و استدلال حقوقی',
    shortTitle: 'تحلیل حقوقی',
    description: 'توانایی کشف منطق قوانین، تحلیل آراء قضایی و ساخت استدلال مستحکم',
    primaryAxes: ['A', 'M'],
  },
  {
    id: 'DOM-02',
    title: 'قضاوت و تشخیص موضوع',
    shortTitle: 'قضاوت و تشخیص',
    description: 'انصاف، تشخیص موضوعات پیچیده، استنباط بی‌طرفانه و تصمیم‌گیری دقیق',
    primaryAxes: ['A', 'E'],
  },
  {
    id: 'DOM-03',
    title: 'نگارش و پژوهش حقوقی',
    shortTitle: 'نگارش و پژوهش',
    description: 'تدوین مقاله، یادداشت حقوقی، گزارش پژوهشی و مستندسازی اصیل',
    primaryAxes: ['A', 'O'],
  },
  {
    id: 'DOM-04',
    title: 'دفاع و وکالت',
    shortTitle: 'دفاع و وکالت',
    description: 'لایحه نویسی، دفاع شفاهی در دادگاه شبیه‌سازی‌شده (موت‌کورت) و اقناع',
    primaryAxes: ['M', 'A'],
  },
  {
    id: 'DOM-05',
    title: 'مذاکره و حل اختلاف',
    shortTitle: 'مذاکره و صلح',
    description: 'میانجی‌گری، داوری، اقناع طرفین و دستیابی به توافق عادلانه',
    primaryAxes: ['M', 'C'],
  },
  {
    id: 'DOM-06',
    title: 'حقوق بین‌الملل',
    shortTitle: 'حقوق بین‌الملل',
    description: 'معاهدات، سازمان‌های بین‌المللی، داوری تجاری و حقوق بشردوستانه',
    primaryAxes: ['A', 'M'],
  },
  {
    id: 'DOM-07',
    title: 'حقوق عمومی و حکمرانی',
    shortTitle: 'حقوق عمومی',
    description: 'حقوق اساسی، حقوق اداری، تقنین و نظام تنظیم‌گری و حکمرانی',
    primaryAxes: ['A', 'E'],
  },
  {
    id: 'DOM-08',
    title: 'حقوق کیفری',
    shortTitle: 'حقوق کیفری',
    description: 'جرم‌شناسی، آیین دادرسی کیفری، ادله اثبات و سیاست جنایی',
    primaryAxes: ['A', 'E'],
  },
  {
    id: 'DOM-09',
    title: 'حقوق خصوصی',
    shortTitle: 'حقوق خصوصی',
    description: 'قراردادها، مسئولیت مدنی، حقوق تجارت، مالکیت فکری و خانواده',
    primaryAxes: ['A', 'M'],
  },
  {
    id: 'DOM-10',
    title: 'ارتباطات و تعامل اجتماعی',
    shortTitle: 'ارتباطات اجتماعی',
    description: 'رهبری تیمی، ترویج سواد حقوقی، کنشگری مسئولانه و شبکه‌سازی',
    primaryAxes: ['C', 'M'],
  },
];

export const LIFECYCLE_STAGE_TITLES: string[] = [
  '۱. معرفی اولیه',
  '۲. غربالگری اولیه',
  '۳. پذیرش و تشکیل پرونده',
  '۴. ارزیابی پایه',
  '۵. تعیین مسیر آموزشی',
  '۶. آموزش و توانمندسازی',
  '۷. ارزیابی تکمیلی',
  '۸. رتبه‌بندی و تعیین سطح',
  '۹. هدایت و پرورش تخصصی',
];

export const PROGRAM_CATEGORIES: ProgramCategory[] = [
  'شناسایی استعداد',
  'ارزیابی علمی',
  'ارزیابی مهارتی',
  'تربیتی',
  'پژوهشی',
  'آموزشی',
  'رقابتی',
  'تخصصی',
];

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Empirical Bayes Score Equating:
 * w = n / (n + k)
 * adjMean = w * progMean + (1 - w) * mu0
 * adjSd = Math.max(w * progSd + (1 - w) * sd0, 5.0)
 * equated = clamp(mu0 + ((raw - adjMean) / adjSd) * sd0, 0, 100)
 */
export function equateScore(
  raw: number,
  progMean: number,
  progSd: number,
  n: number,
  mu0 = 75,
  sd0 = 12,
  k = 10
): number {
  const safeN = Math.max(n, 0);
  const w = safeN / (safeN + k);
  const adjMean = w * progMean + (1 - w) * mu0;
  const adjSd = Math.max(w * progSd + (1 - w) * sd0, 5.0);
  const equated = mu0 + ((raw - adjMean) / adjSd) * sd0;
  return round2(clamp(equated, 0, 100));
}

export function computeMeanAndSd(values: number[]): { mean: number; sd: number; n: number } {
  const n = values.length;
  if (n === 0) return { mean: 75, sd: 12, n: 0 };
  const mean = values.reduce((acc, v) => acc + v, 0) / n;
  if (n === 1) return { mean: round2(mean), sd: 12, n: 1 };
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  return { mean: round2(mean), sd: round2(Math.sqrt(variance)), n };
}

/**
 * Multi-Rater Resolution & 3rd-Rater Adjudication:
 * - 1 rater: single score
 * - 2 raters: if |r1 - r2| <= threshold => mean & 'توافق ارزیابان'
 *             if |r1 - r2| > threshold => mean (provisional) & 'اختلاف معنادار — نیازمند ارزیاب سوم' (blocks approval)
 * - 3+ raters: mean of the two closest scores (neutralizes outlier) & 'تعیین تکلیف شده با داور سوم'
 */
export function resolveMultiRaterScore(
  raters: RaterScoreEntry[],
  threshold = 15
): { rawScore: number; status: AdjudicationStatus; discrepancy: number; blocked: boolean } {
  if (raters.length === 0) {
    return { rawScore: 0, status: 'تک‌ارزیاب', discrepancy: 0, blocked: false };
  }
  if (raters.length === 1) {
    return {
      rawScore: round2(raters[0].score),
      status: 'تک‌ارزیاب',
      discrepancy: 0,
      blocked: false,
    };
  }
  if (raters.length === 2) {
    const diff = round2(Math.abs(raters[0].score - raters[1].score));
    const avg = round2((raters[0].score + raters[1].score) / 2);
    if (diff > threshold) {
      return {
        rawScore: avg,
        status: 'اختلاف معنادار — نیازمند ارزیاب سوم',
        discrepancy: diff,
        blocked: true,
      };
    }
    return {
      rawScore: avg,
      status: 'توافق ارزیابان',
      discrepancy: diff,
      blocked: false,
    };
  }
  // 3 or more raters: pick the two closest scores
  const scores = raters.map((r) => r.score).sort((a, b) => a - b);
  let bestPair: [number, number] = [scores[0], scores[1]];
  let minDiff = Math.abs(scores[1] - scores[0]);
  for (let i = 0; i < scores.length - 1; i++) {
    const d = Math.abs(scores[i + 1] - scores[i]);
    if (d < minDiff) {
      minDiff = d;
      bestPair = [scores[i], scores[i + 1]];
    }
  }
  const fullSpread = round2(scores[scores.length - 1] - scores[0]);
  return {
    rawScore: round2((bestPair[0] + bestPair[1]) / 2),
    status: 'تعیین تکلیف شده با داور سوم',
    discrepancy: fullSpread,
    blocked: false,
  };
}

/**
 * Fair Referrer Scoring Engine:
 * Weights: 10% log-capped volume + 30% Bayesian screening pass rate (p0=0.50) +
 *          15% log-capped accepted output + 25% Bayesian mean talent score (m0=65) +
 *          10% consistency + 10% training/evaluation cooperation.
 * Benchmarks:
 *   عام: refCap=15, accCap=8, alphaR=4, alphaS=3
 *   ویژه: refCap=30, accCap=15, alphaR=5, alphaS=3
 *   خاص: refCap=100, accCap=40, alphaR=10, alphaS=5
 */
export const REFERRER_BENCHMARKS: Record<
  ReferrerLevel,
  { refCap: number; accCap: number; alphaR: number; alphaS: number }
> = {
  'عام': { refCap: 15, accCap: 8, alphaR: 4, alphaS: 3 },
  'ویژه': { refCap: 30, accCap: 15, alphaR: 5, alphaS: 3 },
  'خاص': { refCap: 100, accCap: 40, alphaR: 10, alphaS: 5 },
};

export function calculateReferrerScore(
  referrer: Referrer,
  allReferrals: ReferralRecord[],
  talentScoresByCode: Record<string, number>
): ReferrerScoreBreakdown {
  const bench = REFERRER_BENCHMARKS[referrer.level];
  const mine = allReferrals.filter((r) => r.referrerCode === referrer.code);
  const N = mine.length;
  const P = mine.filter(
    (r) => r.status === 'عبور از غربالگری' || r.status === 'پذیرفته‌شده'
  ).length;
  const acceptedRefs = mine.filter((r) => r.status === 'پذیرفته‌شده');
  const A = acceptedRefs.length;

  const volumeScore = round2(
    clamp((Math.log(1 + N) / Math.log(1 + bench.refCap)) * 100, 0, 100)
  );
  const p0 = 0.5;
  const bayesianPassRate = (P + bench.alphaR * p0) / (N + bench.alphaR);
  const screeningQualityScore = round2(bayesianPassRate * 100);

  const acceptedOutputScore = round2(
    clamp((Math.log(1 + A) / Math.log(1 + bench.accCap)) * 100, 0, 100)
  );

  const m0 = 65;
  const linkedScores = acceptedRefs
    .map((r) => (r.candidateCode ? talentScoresByCode[r.candidateCode] : undefined))
    .filter((v): v is number => typeof v === 'number' && v > 0);
  const sumTalentScores = linkedScores.reduce((acc, v) => acc + v, 0);
  const bayesianTalentMean =
    (sumTalentScores + bench.alphaS * m0) / (linkedScores.length + bench.alphaS);
  const talentMeanScore = round2(clamp(bayesianTalentMean, 0, 100));

  const consistencyScore = round2(clamp(referrer.consistencyScore, 0, 100));
  const cooperationScore = round2(clamp(referrer.cooperationScore, 0, 100));

  const totalScore = round2(
    0.1 * volumeScore +
      0.3 * screeningQualityScore +
      0.15 * acceptedOutputScore +
      0.25 * talentMeanScore +
      0.1 * consistencyScore +
      0.1 * cooperationScore
  );

  return {
    totalScore,
    volumeScore,
    screeningQualityScore,
    acceptedOutputScore,
    talentMeanScore,
    consistencyScore,
    cooperationScore,
    totalReferrals: N,
    passedScreening: P,
    acceptedTalents: A,
    rawPassRate: N > 0 ? round2((P / N) * 100) : 0,
    bayesianPassRate: round2(bayesianPassRate * 100),
    bayesianTalentMean: round2(bayesianTalentMean),
  };
}

export function computeTalentMetrics(
  talent: TalentProfile,
  allEvaluations: EvaluationRecord[],
  ruleVersion: RuleVersion
): ComputedTalentMetrics {
  const mine = allEvaluations.filter(
    (e) =>
      e.talentCode === talent.code &&
      e.adjudicationStatus !== 'اختلاف معنادار — نیازمند ارزیاب سوم'
  );

  const hasFraudFlag = allEvaluations.some(
    (e) => e.talentCode === talent.code && (e.fraudFlag || e.verificationStatus === 'ردشده')
  );

  // Deduplicate by (cycleId, indicatorId) keeping the latest entry
  const uniqueByCycleInd = new Map<string, EvaluationRecord>();
  for (const ev of mine) {
    uniqueByCycleInd.set(`${ev.cycleId}::${ev.indicatorId}`, ev);
  }
  const deduped = Array.from(uniqueByCycleInd.values());

  // Aggregate per indicator
  const indBucket: Record<
    string,
    { rawSum: number; eqSum: number; count: number; verificationStatus?: EvaluationRecord['verificationStatus'] }
  > = {};
  for (const ev of deduped) {
    if (!indBucket[ev.indicatorId]) {
      indBucket[ev.indicatorId] = { rawSum: 0, eqSum: 0, count: 0 };
    }
    indBucket[ev.indicatorId].rawSum += ev.rawScore;
    indBucket[ev.indicatorId].eqSum += ev.equatedScore;
    indBucket[ev.indicatorId].count += 1;
    if (ev.verificationStatus) {
      indBucket[ev.indicatorId].verificationStatus = ev.verificationStatus;
    }
  }

  const indicatorScores: ComputedTalentMetrics['indicatorScores'] = {};
  for (const [indId, bucket] of Object.entries(indBucket)) {
    indicatorScores[indId] = {
      raw: round2(bucket.rawSum / bucket.count),
      equated: round2(bucket.eqSum / bucket.count),
      count: bucket.count,
      verificationStatus: bucket.verificationStatus,
    };
  }

  // Axis averages from equated indicator scores
  const axisScores: Record<AxisKey, number | null> = {
    A: null,
    M: null,
    E: null,
    O: null,
    C: null,
  };

  for (const axis of AXIS_ORDER) {
    const axisInds = OFFICIAL_INDICATORS.filter((i) => i.axis === axis);
    const vals = axisInds
      .map((i) => indicatorScores[i.id]?.equated)
      .filter((v): v is number => typeof v === 'number');
    if (vals.length > 0) {
      axisScores[axis] = round2(vals.reduce((a, b) => a + b, 0) / vals.length);
    }
  }

  const completedAxesCount = AXIS_ORDER.filter((k) => axisScores[k] !== null).length;
  const completenessPercent = round2((completedAxesCount / 5) * 100);

  // Weighted composite score S (normalized by active weights if partial, or full sum)
  let weightedSum = 0;
  let availableWeight = 0;
  for (const axis of AXIS_ORDER) {
    const score = axisScores[axis];
    if (score !== null) {
      weightedSum += score * ruleVersion.weights[axis];
      availableWeight += ruleVersion.weights[axis];
    }
  }
  const compositeScore = availableWeight > 0 ? round2(weightedSum / availableWeight) : 0;

  const A = axisScores.A ?? 0;
  const M = axisScores.M ?? 0;
  const E = axisScores.E ?? 0;
  const O = axisScores.O ?? 0;

  // Conjunctive Cutoffs & 5 Tiers
  let tier = 'نیازمند بازنگری';
  let tierTone: ComputedTalentMetrics['tierTone'] = 'review';
  let vetoReason: string | undefined;
  let isRanked = true;

  if (hasFraudFlag || (axisScores.O !== null && O < ruleVersion.cutoffs.authenticityMin)) {
    tier = 'تعلیق اصالت';
    tierTone = 'suspended';
    vetoReason = hasFraudFlag
      ? 'پرچم تخلف یا رد احراز اصالت مدارک/آثار فعال است.'
      : `نمره محور اصالت (${O}) کمتر از حدنصاب مصوب (${ruleVersion.cutoffs.authenticityMin}) است.`;
    isRanked = false;
  } else if (completenessPercent < ruleVersion.cutoffs.completenessMinPercent) {
    tier = 'ارزیابی ناقص (بدون رتبه قطعی)';
    tierTone = 'incomplete';
    vetoReason = `تکمیل محورهای ارزیابی (${completenessPercent}٪) کمتر از حدنصاب (${ruleVersion.cutoffs.completenessMinPercent}٪) است.`;
    isRanked = false;
  } else if (axisScores.E !== null && E < ruleVersion.cutoffs.ethicsMin) {
    tier = 'نیازمند مداخله تربیتی (عدم احراز حدنصاب اخلاقی)';
    tierTone = 'ethics';
    vetoReason = `نمره محور اخلاقی (${E}) کمتر از حدنصاب (${ruleVersion.cutoffs.ethicsMin}) است.`;
    isRanked = false;
  } else if (
    compositeScore >= ruleVersion.tiers.goldenMin &&
    A >= 80 &&
    M >= 80 &&
    E >= 80 &&
    O >= 85
  ) {
    tier = 'نشان زرین';
    tierTone = 'gold';
  } else if (compositeScore >= ruleVersion.tiers.silverMin && E >= 75 && O >= 80) {
    tier = 'نشان سیمین';
    tierTone = 'silver';
  } else if (compositeScore >= ruleVersion.tiers.bronzeMin && E >= 70) {
    tier = 'نشان برنزی';
    tierTone = 'bronze';
  } else if (compositeScore >= ruleVersion.tiers.baseMin) {
    tier = 'مستعد پایه';
    tierTone = 'base';
  } else {
    tier = 'نیازمند بازنگری';
    tierTone = 'review';
  }

  return {
    talentCode: talent.code,
    axisScores,
    indicatorScores,
    completedAxesCount,
    completenessPercent,
    compositeScore,
    hasFraudFlag,
    tier,
    tierTone,
    vetoReason,
    isRanked,
  };
}

/**
 * Strictly independent cohort rankings (SD vs SJ)
 */
export function computeAllTalentRankings(
  talents: TalentProfile[],
  evaluations: EvaluationRecord[],
  ruleVersions: RuleVersion[]
): Record<string, TalentRankingSummary> {
  const activeRule = ruleVersions.find((r) => r.active) ?? ruleVersions[0];
  const ruleById = Object.fromEntries(ruleVersions.map((r) => [r.id, r]));

  const metricsList = talents.map((t) => ({
    talent: t,
    metrics: computeTalentMetrics(t, evaluations, ruleById[t.ruleVersionId] ?? activeRule),
  }));

  const result: Record<string, TalentRankingSummary> = {};

  for (const cohort of ['SD', 'SJ'] as const) {
    const cohortItems = metricsList.filter((x) => x.talent.cohort === cohort);
    const rankedItems = cohortItems
      .filter((x) => x.metrics.isRanked)
      .sort((a, b) => b.metrics.compositeScore - a.metrics.compositeScore);

    const overallRankMap = new Map<string, number>();
    rankedItems.forEach((item, idx) => overallRankMap.set(item.talent.code, idx + 1));

    // Per-axis independent ranks inside cohort
    const axisRankMaps: Record<AxisKey, Map<string, number>> = {
      A: new Map(),
      M: new Map(),
      E: new Map(),
      O: new Map(),
      C: new Map(),
    };
    for (const axis of AXIS_ORDER) {
      const axisSorted = cohortItems
        .filter((x) => x.metrics.axisScores[axis] !== null && !x.metrics.hasFraudFlag)
        .sort((a, b) => (b.metrics.axisScores[axis] ?? 0) - (a.metrics.axisScores[axis] ?? 0));
      axisSorted.forEach((item, idx) => axisRankMaps[axis].set(item.talent.code, idx + 1));
    }

    for (const item of cohortItems) {
      const t = item.talent;
      const m = item.metrics;

      const provincePeers = rankedItems.filter((x) => x.talent.province === t.province);
      const provIdx = provincePeers.findIndex((x) => x.talent.code === t.code);

      const gradeOrDegree = cohort === 'SD' ? t.schoolInfo?.grade : t.universityInfo?.degree;
      const gradePeers = rankedItems.filter((x) =>
        cohort === 'SD'
          ? x.talent.schoolInfo?.grade === gradeOrDegree
          : x.talent.universityInfo?.degree === gradeOrDegree
      );
      const gradeIdx = gradePeers.findIndex((x) => x.talent.code === t.code);

      const major = cohort === 'SD' ? t.schoolInfo?.major : t.universityInfo?.major;
      const majorPeers = rankedItems.filter((x) =>
        cohort === 'SD' ? x.talent.schoolInfo?.major === major : x.talent.universityInfo?.major === major
      );
      const majorIdx = majorPeers.findIndex((x) => x.talent.code === t.code);

      result[t.code] = {
        ...m,
        overallRank: overallRankMap.get(t.code) ?? null,
        provinceRank: provIdx >= 0 ? provIdx + 1 : null,
        gradeOrDegreeRank: gradeIdx >= 0 ? gradeIdx + 1 : null,
        majorRank: majorIdx >= 0 ? majorIdx + 1 : null,
        axisRanks: {
          A: axisRankMaps.A.get(t.code) ?? null,
          M: axisRankMaps.M.get(t.code) ?? null,
          E: axisRankMaps.E.get(t.code) ?? null,
          O: axisRankMaps.O.get(t.code) ?? null,
          C: axisRankMaps.C.get(t.code) ?? null,
        },
        cohortTotal: rankedItems.length,
      };
    }
  }

  return result;
}

export function buildDeterministicGrowthAdvice(payload: {
  code: string;
  cohort: 'SD' | 'SJ';
  compositeScore: number;
  tier: string;
  axisScores: Record<AxisKey, number | null>;
  strengths: string[];
  weaknesses: string[];
}): AiGrowthAdvice {
  const { code, cohort, compositeScore, tier, axisScores, strengths, weaknesses } = payload;
  const cohortLabel = cohort === 'SD' ? 'دانش‌آموزی' : 'دانشجویی';
  const sortedAxes = AXIS_ORDER.filter((k) => axisScores[k] !== null).sort(
    (a, b) => (axisScores[b] ?? 0) - (axisScores[a] ?? 0)
  );
  const topAxis = sortedAxes[0] ?? 'A';
  const weakAxis = sortedAxes[sortedAxes.length - 1] ?? 'M';

  const domainPicks = OFFICIAL_DOMAINS.filter(
    (d) => d.primaryAxes.includes(topAxis) || d.primaryAxes.includes('A')
  ).slice(0, 3);

  const riskAlerts: string[] = [];
  if ((axisScores.E ?? 100) < 75) {
    riskAlerts.push('نمره محور اخلاقی به آستانه حساس نزدیک است؛ کارگاه اخلاق حرفه‌ای و منتورینگ تربیتی ضروری است.');
  }
  if ((axisScores.O ?? 100) < 80) {
    riskAlerts.push('مستندسازی و احراز اصالت آثار پژوهشی نیازمند تکمیل مدارک معتبر است.');
  }
  if (Math.abs((axisScores.A ?? 75) - (axisScores.M ?? 75)) > 12) {
    riskAlerts.push('ناهمترازی معنادار میان توان علمی و مهارت عملی (بیان/دفاع) مشاهده می‌شود.');
  }
  if (riskAlerts.length === 0) {
    riskAlerts.push('تعادل پنج‌محوری مطلوب است؛ تداوم حضور در برنامه‌های رقابتی جهت تثبیت سطح پیشنهاد می‌شود.');
  }

  return {
    generatedAt: new Date().toISOString(),
    source: 'fallback',
    summary: `تحلیل نیمرخ روان‌سنجی نشان‌دار ${code} در جامعه ${cohortLabel} (امتیاز کل ${compositeScore} — سطح «${tier}») نشان می‌دهد بیشترین ظرفیت در محور ${AXES_META[topAxis].title} و مهم‌ترین فرصت ارتقا در محور ${AXES_META[weakAxis].title} قرار دارد. ${strengths[0] ? `نقطه قوت برجسته: ${strengths[0]}.` : ''}`,
    recommendedDomains: domainPicks.map((d) => ({
      domain: d.title,
      rationale: `همراستایی بالا با امتیاز محور ${AXES_META[topAxis].title} و ظرفیت کاربردی در مسیر ${cohortLabel}.`,
    })),
    growthPlan: [
      {
        phase: 'ماه اول (روز ۱ تا ۳۰) — تثبیت پایه و رفع شکاف',
        focus: `تقویت هدفمند محور ${AXES_META[weakAxis].title}`,
        actions: [
          `تکمیل دوره آموزشی مرتبط با ${weaknesses[0] || AXES_META[weakAxis].title}`,
          'ثبت حداقل ۲ تمرین عملی یا یادداشت تحلیلی زیر نظر مربی تخصصی',
        ],
      },
      {
        phase: 'ماه دوم (روز ۳۱ تا ۶۰) — تمرین میدانی و شبیه‌سازی',
        focus: 'تبدیل دانش نظری به مهارت دفاع و استدلال',
        actions: [
          cohort === 'SD'
            ? 'شرکت فعال در موت‌کورت دانش‌آموزی و رقابت طرح دعوا'
            : 'شرکت در موت‌کورت تخصصی و کارگاه نگارش دادخواست و لایحه',
          'دریافت بازخورد ساختاریافته از دو ارزیاب کور',
        ],
      },
      {
        phase: 'ماه سوم (روز ۶۱ تا ۹۰) — ارزیابی تکمیلی و تثبیت سطح',
        focus: 'مستندسازی دستاوردها و ارتقای رتبه استانی/کشوری',
        actions: [
          'تکمیل کارپوشه آثار اصیل و اخذ تأییدیه اصالت',
          'حضور در ارزیابی تکمیلی برای بازمحاسبه امتیاز هم‌ترازشده',
        ],
      },
    ],
    suggestedCoursesAndPrograms:
      cohort === 'SD'
        ? [
            'دوره تفکر انتقادی و استدلال حقوقی دانش‌آموزی',
            'رقابت طرح دعوا و موت‌کورت دانش‌آموزی',
            'کارگاه فن بیان، سخنوری و مناظره قضایی',
          ]
        : [
            'دوره تحلیل پرونده‌های حقوقی و کیفری پیشرفته',
            'موت‌کورت تخصصی و نگارش دادخواست و لایحه',
            'کارگاه مذاکره، حل اختلاف و اخلاق حرفه‌ای قضایی',
          ],
    riskAlerts,
  };
}
