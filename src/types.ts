export type RoleId =
  | 'super_admin'
  | 'referrer_manager'
  | 'talent_manager'
  | 'school_manager'
  | 'university_manager'
  | 'eval_manager'
  | 'evaluator'
  | 'edu_manager'
  | 'program_manager'
  | 'referrer'
  | 'talent'
  | 'observer';

export type MenuId =
  | 'dashboard'
  | 'referrers'
  | 'talents'
  | 'evaluation'
  | 'programs'
  | 'education'
  | 'domains'
  | 'reports'
  | 'identity'
  | 'users'
  | 'settings';

export type AxisKey = 'A' | 'M' | 'E' | 'O' | 'C';

export type ReferrerLevel = 'عام' | 'خاص' | 'ویژه';
export type EntityKind = 'حقیقی' | 'حقوقی';
export type ReferrerStatus = 'تأییدشده' | 'در انتظار تأیید' | 'تعلیق‌شده';

export type CohortType = 'SD' | 'SJ';

export type TalentStatus =
  | 'معرفی‌شده'
  | 'در غربالگری'
  | 'پذیرفته‌شده'
  | 'در حال ارزیابی'
  | 'در حال آموزش'
  | 'رتبه‌بندی‌شده'
  | 'منتقل‌شده به دانشجویی'
  | 'متوقف‌شده';

export type ConsentStatus = 'تأییدشده' | 'در انتظار' | 'ارسال‌نشده' | 'نیاز ندارد';

export interface GuardianConsent {
  required: boolean;
  guardianName: string;
  relation: string;
  guardianPhone: string;
  status: ConsentStatus;
  verifiedAt?: string;
  documentRef?: string;
}

export interface IdentityVaultRecord {
  personUid: string;
  fullName: string;
  nationalId: string;
  birthYearShamsi: number;
  age: number;
  phone: string;
  email: string;
  province: string;
  city: string;
  guardian?: GuardianConsent;
  activeCodes: string[];
  createdAt: string;
}

export interface ReferrerLevelHistory {
  id: string;
  date: string;
  fromLevel: ReferrerLevel;
  toLevel: ReferrerLevel;
  reason: string;
  changedBy: string;
}

export interface Referrer {
  code: string; // MA-000125, MK-000214, MV-000031
  level: ReferrerLevel;
  entityKind: EntityKind;
  name: string;
  nationalId?: string; // 10-digit Modulo-11 for حقیقی
  legalEntityId?: string; // 11-digit for حقوقی
  institutionName?: string;
  liaisonName?: string;
  contractNumber?: string;
  province: string;
  city: string;
  region?: string;
  activityField: string;
  phone: string;
  email: string;
  joinedAt: string;
  status: ReferrerStatus;
  consistencyScore: number; // 0-100
  cooperationScore: number; // 0-100
  levelHistory: ReferrerLevelHistory[];
  notes?: string;
}

export type ReferralStatus = 'در انتظار غربالگری' | 'عبور از غربالگری' | 'پذیرفته‌شده' | 'ردشده';

export interface ReferralRecord {
  id: string;
  referrerCode: string;
  candidateCode?: string;
  candidateName: string;
  candidateNationalId: string;
  cohort: CohortType;
  province: string;
  city: string;
  institution: string;
  submittedAt: string;
  status: ReferralStatus;
  screeningNotes?: string;
}

export type StageStatus = 'تکمیل‌شده' | 'در حال انجام' | 'در انتظار' | 'متوقف‌شده' | 'بازگشت‌خورده';

export interface LifecycleStageRecord {
  stageNumber: number; // 1..9
  title: string;
  owner: string;
  startedAt?: string;
  completedAt?: string;
  status: StageStatus;
  documents: string[];
  reason?: string;
}

export interface SchoolAcademicInfo {
  schoolName: string;
  schoolType: string;
  educationDistrict: string;
  grade: string; // دهم، یازدهم، دوازدهم
  major: string; // علوم انسانی، ریاضی، علوم تجربی، معارف
  gpa: number;
  competitions: string[];
}

export interface UniversityAcademicInfo {
  universityName: string;
  faculty: string;
  degree: string; // کارشناسی، کارشناسی ارشد، دکتری
  major: string; // حقوق، فقه و مبانی حقوق، حقوق جزا، حقوق بین‌الملل
  semester: number;
  gpa: number;
  papersCount: number;
  advisorName: string;
  activities: string[];
}

export interface SchoolArchiveSnapshot {
  archivedCode: string;
  schoolInfo: SchoolAcademicInfo;
  finalCompositeScore: number;
  finalTier: string;
  archivedAt: string;
  axisScores: Record<AxisKey, number | null>;
}

export interface TransitionRecord {
  id: string;
  personUid: string;
  fromCode: string;
  toCode: string;
  transitionDate: string;
  universityName: string;
  faculty: string;
  major: string;
  degree: string;
  approvedBy: string;
  notes: string;
}

export interface TalentDomainProfile {
  domainId: string;
  proficiency: 'مقدماتی' | 'متوسط' | 'پیشرفته' | 'سرآمد';
  domainScore: number;
  evidence: string;
  successfulPrograms: string[];
  trainingGaps: string[];
  growthPath: string;
}

export interface GrowthHistoryPoint {
  period: string; // e.g. 'پاییز ۱۴۰۴'
  score: number;
  axisA: number;
  axisM: number;
  axisE: number;
}

export interface AiGrowthAdvice {
  generatedAt: string;
  source: 'gemini' | 'fallback';
  modelUsed?: string;
  summary: string;
  recommendedDomains: Array<{
    domain: string;
    rationale: string;
  }>;
  growthPlan: Array<{
    phase: string;
    focus: string;
    actions: string[];
  }>;
  suggestedCoursesAndPrograms: string[];
  riskAlerts: string[];
}

export interface TalentProfile {
  personUid: string;
  code: string; // SD-1405-00821 or SJ-1405-00321
  cohort: CohortType;
  status: TalentStatus;
  referrerCodes: string[];
  referredAt: string;
  province: string;
  city: string;
  schoolInfo?: SchoolAcademicInfo;
  universityInfo?: UniversityAcademicInfo;
  schoolArchive?: SchoolArchiveSnapshot;
  currentStage: number; // 1..9
  lifecycle: LifecycleStageRecord[];
  strengths: string[];
  weaknesses: string[];
  idpNotes: string;
  ruleVersionId: string;
  domains: TalentDomainProfile[];
  growthHistory: GrowthHistoryPoint[];
  aiAdvice?: AiGrowthAdvice;
}

export interface Evaluator {
  code: string; // AR-000051
  fullName: string;
  specialty: string;
  axes: AxisKey[];
  province: string;
  active: boolean;
  joinedAt: string;
}

export interface RaterScoreEntry {
  evaluatorCode: string;
  score: number;
  evidence: string;
  attachmentRef?: string;
  submittedAt: string;
  isAdjudicator?: boolean;
}

export type AdjudicationStatus =
  | 'تک‌ارزیاب'
  | 'توافق ارزیابان'
  | 'اختلاف معنادار — نیازمند ارزیاب سوم'
  | 'تعیین تکلیف شده با داور سوم';

export type VerificationStatus = 'احرازشده' | 'در انتظار' | 'ردشده';

export interface ScoreRevisionRecord {
  id: string;
  date: string;
  oldScore: number;
  newScore: number;
  reason: string;
  approvedBy: string;
}

export interface EvaluationRecord {
  id: string;
  talentCode: string;
  cohort: CohortType;
  cycleId: string; // prevents duplicate indicator scoring in same cycle
  programCode?: string;
  programTitle: string;
  axis: AxisKey;
  indicatorId: string;
  date: string;
  raters: RaterScoreEntry[];
  assignedAdjudicatorCode?: string;
  adjudicationStatus: AdjudicationStatus;
  rawScore: number;
  equatedScore: number;
  programStats?: { mean: number; sd: number; n: number };
  verificationStatus?: VerificationStatus; // Used on Axis O (اصالت)
  fraudFlag?: boolean; // Triggers تعلیق اصالت veto
  finalized: boolean;
  approvedBy?: string;
  approvedAt?: string;
  revisions: ScoreRevisionRecord[];
}

export interface AppealTicket {
  id: string;
  evaluationId: string;
  talentCode: string;
  indicatorId: string;
  submittedBy: string;
  submittedAt: string;
  reason: string;
  status: 'ثبت‌شده' | 'در حال بررسی' | 'پذیرفته‌شده' | 'ردشده';
  resolutionNotes?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  adjustedScore?: number;
}

export type ProgramCategory =
  | 'شناسایی استعداد'
  | 'ارزیابی علمی'
  | 'ارزیابی مهارتی'
  | 'تربیتی'
  | 'پژوهشی'
  | 'آموزشی'
  | 'رقابتی'
  | 'تخصصی';

export interface ProgramRubricItem {
  indicatorId: string;
  axis: AxisKey;
  weight: number; // sum = 100
}

export interface ProgramParticipantScore {
  talentCode: string;
  indicatorScores: Record<string, number>;
  rawTotal: number;
  equatedTotal: number;
  evaluatorCode: string;
  notes?: string;
}

export interface ProgramEvent {
  code: string; // PR-1405-0018
  title: string;
  category: ProgramCategory;
  targetCohort: 'دانش‌آموزی' | 'دانشجویی' | 'مشترک';
  startDate: string;
  endDate: string;
  province: string;
  objectives: string;
  evaluatorCodes: string[];
  rubric: ProgramRubricItem[];
  participants: ProgramParticipantScore[];
  status: 'برنامه‌ریزی' | 'در حال اجرا' | 'در انتظار تأیید' | 'منتقل‌شده به کارنامه';
  pushedToReportCardAt?: string;
  resources: string[];
}

export type CourseTrack = 'referrer' | 'school' | 'university';

export interface QuizQuestion {
  id: string;
  type: 'mcq' | 'essay';
  question: string;
  options?: string[];
  correctOptionIndex?: number;
  points: number;
}

export interface CourseContentItem {
  id: string;
  title: string;
  kind: 'جزوه PDF' | 'ویدئو آموزشی' | 'سند حقوقی' | 'یادداشت مدرس';
  durationOrPages: string;
  summary: string;
}

export interface CourseWebinar {
  id: string;
  title: string;
  instructor: string;
  scheduledAt: string;
  status: 'پیش‌رو' | 'برگزارشده';
}

export interface CourseQA {
  id: string;
  authorLabel: string;
  question: string;
  answer?: string;
  askedAt: string;
}

export interface CourseEnrollment {
  participantCode: string; // talent or referrer code
  progressPercent: number;
  quizScore?: number;
  essayAnswer?: string;
  essayGrade?: number;
  assignmentTitle?: string;
  assignmentSubmittedAt?: string;
  assignmentGrade?: number;
  evaluatorApproved: boolean;
  certificateIssuedAt?: string;
  pushedToReportCard?: boolean;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  track: CourseTrack;
  instructor: string;
  durationHours: number;
  description: string;
  linkedIndicatorIds: string[];
  contents: CourseContentItem[];
  quiz: QuizQuestion[];
  webinars: CourseWebinar[];
  qaList: CourseQA[];
  enrollments: CourseEnrollment[];
}

export interface RuleVersion {
  id: string;
  version: string; // v1.0, v1.1
  title: string;
  effectiveDate: string;
  active: boolean;
  weights: Record<AxisKey, number>; // sum = 1.0 (e.g. 0.25, 0.25, 0.20, 0.15, 0.15)
  discrepancyThreshold: number; // default 15
  cutoffs: {
    authenticityMin: number; // 70
    ethicsMin: number; // 65
    completenessMinPercent: number; // 60
  };
  tiers: {
    goldenMin: number; // 88
    silverMin: number; // 78
    bronzeMin: number; // 68
    baseMin: number; // 55
  };
  createdBy: string;
}

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  role: RoleId;
  linkedCode?: string; // AR-*, MA-*, SD-*, etc.
  province: string;
  status: 'فعال' | 'تعلیق‌شده';
  lastLoginAt: string;
}

export interface RolePermissionConfig {
  role: RoleId;
  label: string;
  description: string;
  allowedMenus: MenuId[];
  canViewRealPII: boolean;
  canRevealVault: boolean;
  canEditScores: boolean;
  canApproveFinal: boolean;
  requireTwoStepApproval: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorRole: RoleId;
  actorName: string;
  action: string;
  category: 'احراز هویت' | 'تغییر نقش' | 'افشای هویت' | 'تغییر نمره' | 'چرخه‌عمر' | 'تنظیمات' | 'انتقال' | 'برنامه';
  targetCode?: string;
  details: string;
  reason?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  type: 'معرفی جدید' | 'پرونده ناقص' | 'رضایت‌نامه ولی' | 'اختلاف ارزیابی' | 'مهلت اقدام';
  severity: 'info' | 'warning' | 'danger';
  createdAt: string;
  read: boolean;
  targetMenu: MenuId;
  targetCode?: string;
}

export interface CodeTemplateSettings {
  referrerGeneral: string;
  referrerInstitutional: string;
  referrerSpecial: string;
  talentSchool: string;
  talentUniversity: string;
  evaluator: string;
  program: string;
  academicYear: string;
}

export interface NotificationTemplate {
  id: string;
  eventName: string;
  channel: 'سامانه' | 'پیامک' | 'ایمیل';
  templateText: string;
  enabled: boolean;
}

export interface NeshanState {
  referrers: Referrer[];
  referrals: ReferralRecord[];
  talents: TalentProfile[];
  identityVault: IdentityVaultRecord[];
  evaluators: Evaluator[];
  evaluations: EvaluationRecord[];
  appeals: AppealTicket[];
  programs: ProgramEvent[];
  courses: Course[];
  transitions: TransitionRecord[];
  ruleVersions: RuleVersion[];
  users: UserAccount[];
  rolePermissions: Record<RoleId, RolePermissionConfig>;
  auditLogs: AuditLogEntry[];
  notifications: NotificationItem[];
  codeTemplates: CodeTemplateSettings;
  provinces: Record<string, string[]>;
  notificationTemplates: NotificationTemplate[];
  monthlyReferralStats: Array<{ month: string; school: number; university: number; accepted: number }>;
}

export interface ComputedTalentMetrics {
  talentCode: string;
  axisScores: Record<AxisKey, number | null>;
  indicatorScores: Record<string, { raw: number; equated: number; count: number; verificationStatus?: VerificationStatus }>;
  completedAxesCount: number;
  completenessPercent: number;
  compositeScore: number;
  hasFraudFlag: boolean;
  tier: string;
  tierTone: 'gold' | 'silver' | 'bronze' | 'base' | 'review' | 'suspended' | 'incomplete' | 'ethics';
  vetoReason?: string;
  isRanked: boolean;
}

export interface TalentRankingSummary extends ComputedTalentMetrics {
  overallRank: number | null;
  provinceRank: number | null;
  gradeOrDegreeRank: number | null;
  majorRank: number | null;
  axisRanks: Record<AxisKey, number | null>;
  cohortTotal: number;
}

export interface ReferrerScoreBreakdown {
  totalScore: number;
  volumeScore: number; // 10%
  screeningQualityScore: number; // 30%
  acceptedOutputScore: number; // 15%
  talentMeanScore: number; // 25%
  consistencyScore: number; // 10%
  cooperationScore: number; // 10%
  totalReferrals: number;
  passedScreening: number;
  acceptedTalents: number;
  rawPassRate: number;
  bayesianPassRate: number;
  bayesianTalentMean: number;
}
