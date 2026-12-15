export type EducationOffice = '서부' | '남부' | '북부' | '동래' | '해운대';

export type GradeLevel = '가' | '나' | '다' | '라';

export type TeacherRole =
  | '초등'
  | '특수'
  | '유치원'
  | '유치원특수'
  | '보건'
  | '영양'
  | '사서'
  | '전문상담'
  | '수석';

export type TransferCategory =
  | '정기'
  | '비정기'
  | '특례'
  | '초빙'
  | '특별전보';

export type TransferScope = '관내' | '청간';

export type UserMode = 'assistant' | 'supervisor';

export type TabId =
  | 'dashboard'
  | 'qaAssistant'
  | 'regulations'
  | 'calculator'
  | 'auditor'
  | 'forms'
  | 'resources'
  | 'localAi';

export interface JevConfig {
  enabled: boolean;
  apiKey: string;
  endpoint: string;
  model: string;
}

export interface QaEvidenceCard {
  id: string;
  category: string;
  title: string;
  pdfRef: string;
  directAnswer: string;
  verbatimBasis: string;
  followUpChecks: string[];
  keywords: string[];
  jevCriterion: string;
  relatedTab?: TabId;
}

export interface SavedQaSearchItem {
  id: string;
  query: string;
  pinned: boolean;
  memo: string;
  savedAt: string; // 로컬 YYYY-MM-DD HH:mm
  mode: 'jev' | 'local';
  answerStatus: 'clear_rule' | 'need_condition_check' | 'out_of_pdf';
  statusConfidence: number;
  suggestedTab: TabId | 'none';
  topCardIds: string[];
  topCardScores: number[];
  topCardTitle: string;
  topPdfRef: string;
}

export type TextScale = 'normal' | 'large' | 'xlarge' | 'xxlarge';

export type UiTheme = 'glass' | 'classic';

export type LocalAiProvider = 'ollama' | 'openai_compatible';

export interface LocalAiConfig {
  enabled: boolean;
  provider: LocalAiProvider;
  baseUrl: string;
  model: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
  canOpenDownloads?: boolean;
}

export interface SchoolRecord {
  id: string;
  name: string;
  office: EducationOffice;
  grade: GradeLevel;
  zone: number; // 서부 1~4, 타지원청 1~5
  /** 2027.3.1.자 급지 조정 (예: '나→가') */
  adjusted2027?: string;
  /** 2028.3.1.자 급지 하향 예고 (예: '가→나') */
  notice2028?: string;
  /** 특수비고 (폐교, 신설대체이전, 영도구 등) */
  note?: string;
  isYeongdo?: boolean;
  isClosed2027?: boolean;
}

export interface KindergartenRecord {
  id: string;
  name: string;
  office: EducationOffice;
  grade: GradeLevel;
  type: '단설' | '병설';
  hasSpecialClass: boolean;
  statusNote?: string;
}

export interface AnnexSchoolEntry {
  id: string;
  annex: '별표1' | '별표2' | '별표4' | '별표5' | '별표6' | '별표7';
  office: EducationOffice;
  grade: GradeLevel;
  group?: '1군' | '2군' | '3군';
  name: string;
  schoolType?: '초등' | '단설유치원' | '병설유치원' | '특수학교' | '중학교' | '고등학교';
  hasSpecialClass?: boolean;
  note?: string;
}

export interface RegulationArticle {
  id: string;
  source: '인사관리기준' | '인사관리세부기준' | '서류작성요령';
  pdfRef: string;
  chapter: string;
  articleNo: string;
  title: string;
  roles: (TeacherRole | '공통' | '교감' | '교장')[];
  summary: string;
  content: string;
  keyRules: string[];
  is2027Amended?: boolean;
  amendmentNote?: string;
}

export type BonusCategoryKey =
  | 'award'
  | 'sports'
  | 'subject_teacher'
  | 'preferential'
  | 'dispatch_relief'
  | 'da_deferred_legacy'
  | 'afterschool_care'
  | 'yeongdo'
  | 'edu_welfare'
  | 'research_school'
  | 'grade6_homeroom'
  | 'excellent_edu_legacy'
  | 'head_teacher'
  | 'school_violence'
  | 'new_school_prep'
  | 'proactive_admin'
  | 'grade1_homeroom'
  | 'school_bus'
  | 'merged_school'
  | 'special_edu_career'
  | 'special_crowded_class'
  | 'health_dual_school'
  | 'health_research_spec'
  | 'health_large_school'
  | 'health_infectious'
  | 'health_society'
  | 'health_research_perf'
  | 'health_new_school'
  | 'nutrition_new_facility'
  | 'nutrition_modern'
  | 'nutrition_shared'
  | 'nutrition_2_3_meals'
  | 'nutrition_direct_switch'
  | 'nutrition_kinder_incl'
  | 'nutrition_dispatch'
  | 'nutrition_ra_deferred_legacy'
  | 'librarian_large'
  | 'librarian_reading_env'
  | 'librarian_new_school'
  | 'librarian_research_school'
  | 'kinder_single_center'
  | 'kinder_inclusive'
  | 'kinder_single_class'
  | 'kinder_class_reduction'
  | 'kinder_dispatch'
  | 'kinder_new_school'
  | 'kinder_opening_prep';

export interface BonusInputItem {
  id: string;
  key: BonusCategoryKey;
  label: string;
  score: number;
  periodStart?: string; // YYYY-MM-DD
  periodEnd?: string;   // YYYY-MM-DD
  months?: number;
  subType?: string;     // 예: 전보우대 세부 구분(국가유공자, 2자녀, 만2세미만 등)
}

export type IssueSeverity = 'error' | 'warning' | 'info';

export interface AuditIssue {
  id: string;
  rowRef?: string; // 비식별 관리번호 예: 교원#01
  severity: IssueSeverity;
  code: string;
  category: string;
  message: string;
  ruleBasis: string;
  suggestion: string;
}

export interface TransferRosterRow {
  anonId: string; // 성명 대신 교원#01 등 비식별 코드
  role: TeacherRole;
  transferType: TransferCategory;
  scope: TransferScope;
  grade: GradeLevel;
  yearsAtSchool: number;
  totalCareerYears: number;
  ageAsOf20270301: number;
  score2024: number | null;
  score2025: number | null;
  reportedAvg?: number | null;
  reportedRank?: number | null;
  totalApplicantsInRole?: number | null;
  reportedRankPoint?: number | null;
  reportedBonusTotal?: number | null;
  bonusDetailsText?: string;
  hasTeachingAllowance1: boolean; // 교직수당가산금(1)
  preferredSchoolsCount: number;
  preferredZonesCount: number;
  specialReason?: string;
  hopeOffice?: EducationOffice;
  rawBonusKeys?: BonusCategoryKey[];
  preferentialType?: string;
}

export interface StaffingPlanRow {
  role: TeacherRole;
  quota2027: number;
  teachers2026: number;
  intraOut: number;
  interOut: number;
  otherOut: number;
  vacanciesReturning: number;
  inboundTransfer: number;
  inboundNew: number;
  inboundInvited: number;
  inboundSpecial: number;
  reportedRemaining?: number;
  reportedGeneralInbound?: number;
  reportedTotalInbound?: number;
}

export type SchoolReviewStatus = '미제출' | '검토대기' | '보완요청' | '검토완료';

export interface SchoolChecklistState {
  form1_official: boolean;   // 서식1 표제공문(사송)
  form1_1_roster: boolean;   // 서식1-1 전보제청자 명부
  form1_2_rank: boolean;     // 서식1-2 근무평정 순위명부
  form1_3_bonus: boolean;    // 서식1-3 가산점 확인표
  form1_4_5_plan: boolean;   // 서식1-4, 1-5 충원(세부)계획표(A4+A3)
  form8_cover: boolean;      // 서식8 표지(노란색) 및 내신서(스테이플러/클립 금지)
  neis_submitted: boolean;   // NEIS 마감·제출 완료
}

export interface SchoolReviewRecord {
  schoolId: string;
  schoolName: string;
  office: EducationOffice;
  grade: GradeLevel;
  zone: number;
  status: SchoolReviewStatus;
  applicantCount: number;
  errorCount: number;
  warningCount: number;
  checklist: SchoolChecklistState;
  memo: string;
  supplementReason: string;
  updatedAt: string;
}

export interface ScheduleItem {
  id: string;
  phase: string;
  title: string;
  dateLabel: string;
  targetDate: string; // YYYY-MM-DD (for sorting/D-day)
  actor: '본청' | '지원청' | '학교' | '지원청·학교';
  forms?: string;
  notes: string;
  isCritical?: boolean;
}

export interface FormGuideItem {
  formNo: string;
  pdfRef?: string;
  title: string;
  targetRole: string;
  submitMethod: '사송(인편)' | 'K-에듀파인 전자공문' | '교육행정데이터통합관리' | '학교보관' | '학교간 공문';
  storagePlace: string;
  paperRule: string;
  keyCheckpoints: string[];
}

export interface ResourceLinkItem {
  id: string;
  category: '공고/요령' | '기준/법령' | '서식/프로그램' | '포털/시스템';
  title: string;
  date: string;
  department: string;
  postUrl: string;
  fileName?: string;
  directFileUrl?: string;
  fileKeyUrl?: string;
  fileSize?: string;
  description: string;
}
