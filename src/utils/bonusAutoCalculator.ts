import {
  BonusCategoryKey,
  BonusInputItem,
  GradeLevel,
  TeacherRole,
  TransferScope,
} from '../types/transfer';
import { PREFERENTIAL_OPTIONS_BY_ROLE } from '../data/regulations';
import { roundTo3 } from './rulesEngine';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BonusPdfEvidence {
  docId: 'doc_detail' | 'doc_forms' | 'doc_criteria';
  pdfPage: number; // actual PDF page index in OFFICIAL_PDF_PAGES
  printedPage: number; // printed page number shown on footer
  articleRef: string;
  verbatimQuote: string;
  highlightTerms: string[];
}

export interface BonusTierOption {
  id: string;
  label: string;
  rate: number;
  unit: 'fixed' | 'year' | 'month';
  note?: string;
}

export interface BonusCalculationContext {
  scope: TransferScope;
  schoolGrade?: GradeLevel;
  totalCareerYears?: number;
  ageAsOf20270301?: number;
  ageAsOf20270101?: number;
}

export type BonusItemStatus =
  | 'applied'
  | 'capped'
  | 'partial_overlap'
  | 'excluded_overlap'
  | 'ineligible';

export interface BonusExceptionLog {
  id: string;
  itemId: string;
  itemLabel: string;
  type: 'cutoff' | 'exception' | 'overlap' | 'cap' | 'annual_cap' | 'allowed_overlap';
  deducted: number;
  message: string;
  pdf: BonusPdfEvidence;
}

export interface BonusItemBreakdown {
  id: string;
  key: BonusCategoryKey;
  label: string;
  tierLabel?: string;
  rawScore: number;
  eligibleScore: number;
  appliedScore: number;
  deductedException: number;
  deductedOverlap: number;
  deductedCap: number;
  status: BonusItemStatus;
  countedMonths: number | null;
  countedYears: number | null;
  clippedMonths: number;
  formulaText: string;
  exceptionNotes: string[];
  pdf: BonusPdfEvidence;
  /** School-year scores remaining after Phase A/B/C/D (for display/debugging) */
  schoolYearApplied?: Record<number, number>;
}

export type MatrixRuleKind =
  | 'self'
  | 'allowed'
  | 'conditional'
  | 'forbidden'
  | 'allowed_2027';

export type MatrixLiveStatus =
  | 'none'
  | 'conflict_active'
  | 'cap_active'
  | 'allowed_active'
  | 'rule_only';

export interface BonusMatrixCell {
  rowKey: BonusCategoryKey;
  colKey: BonusCategoryKey;
  ruleKind: MatrixRuleKind;
  liveStatus: MatrixLiveStatus;
  badgeText: string;
  summary: string;
  activeDetail?: string;
  deductedTotal: number;
  pdf: BonusPdfEvidence;
}

export interface BonusMatrixAxisItem {
  key: BonusCategoryKey;
  shortLabel: string;
  fullLabel: string;
  active: boolean;
}

export interface BonusChecklistRow {
  key: BonusCategoryKey;
  label: string;
  rateAndCap: string;
  exceptionRule: string;
  liveStatus: 'none' | BonusItemStatus;
  rawScore: number;
  appliedScore: number;
  deductedTotal: number;
  pdf: BonusPdfEvidence;
}

export interface BonusMatrixData {
  mode: 'grid' | 'checklist';
  title: string;
  subtitle: string;
  matrixPdf: BonusPdfEvidence;
  axes: BonusMatrixAxisItem[];
  cells: Record<string, Record<string, BonusMatrixCell>>;
  checklistRows: BonusChecklistRow[];
  exceptionCards: {
    id: string;
    title: string;
    rule: string;
    liveStatus: 'none' | 'ok' | 'conflict' | 'excluded';
    liveNote: string;
    pdf: BonusPdfEvidence;
  }[];
}

export interface BonusCalculationResult {
  role: TeacherRole;
  scope: TransferScope;
  rawTotal: number;
  deductedException: number;
  deductedOverlap: number;
  deductedCap: number;
  finalScore: number;
  itemBreakdowns: BonusItemBreakdown[];
  exceptionsApplied: BonusExceptionLog[];
  matrix: BonusMatrixData;
}

// ---------------------------------------------------------------------------
// Verified Official PDF Page Constants (doc_detail / doc_forms: actual = printed + 4)
// ---------------------------------------------------------------------------

export const PDF_MATRIX_FORMS_P48: BonusPdfEvidence = {
  docId: 'doc_forms',
  pdfPage: 48,
  printedPage: 44,
  articleRef: '전보서류작성요령 인쇄 p.44 (PDF 48쪽)',
  verbatimQuote:
    '※ 1·6학년 담임교사와 보직교사 경력, 1·6학년 담임교사와 학폭담당교사 경력 중복적용 시, 연 2점을 초과할 수 없음',
  highlightTerms: ['중복여부', '교과전담', '보직교사', '학폭담당', '통학차량', '연 2점'],
};

export const PDF_CAP_FORMS_P49: BonusPdfEvidence = {
  docId: 'doc_forms',
  pdfPage: 49,
  printedPage: 45,
  articleRef: '전보서류작성요령 인쇄 p.45 (PDF 49쪽)',
  verbatimQuote:
    '연 단위로 부여되는 가산점의 경우, 근무기간 만 6개월 이상을 1년으로 간주 (월 단위 가산점은 근무기간 만큼만 부여, 15일 이상인 경우 1개월로 산정)',
  highlightTerms: ['만 6개월', '15일 이상', '1개월', '2.0점', '2.4점', '직접 수정'],
};

export const PDF_EXAMPLE_FORMS_P52: BonusPdfEvidence = {
  docId: 'doc_forms',
  pdfPage: 52,
  printedPage: 48,
  articleRef: '전보서류작성요령 인쇄 p.48 (PDF 52쪽)',
  verbatimQuote:
    '① 2026학년도에 학교폭력 업무담당교사(1.2점), 6학년 담임교사(1.2점), 보직교사(1.2점) 가산점이 모두 입력되어 있음 ② 학교폭력 업무담당교사, 보직교사 가산점 중에서 하나를 삭제하고 연간 2점을 초과하지 않도록 환산점 조정 필요',
  highlightTerms: ['학교폭력', '6학년', '보직교사', '연간 2점', '전보우대'],
};

export const PDF_PREF_FORMS_P51: BonusPdfEvidence = {
  docId: 'doc_forms',
  pdfPage: 51,
  printedPage: 47,
  articleRef: '전보서류작성요령 인쇄 p.47 (PDF 51쪽)',
  verbatimQuote: '★ 전보우대 가산점 중복 적용 금지 ※ 세부기준 확인 후 해당자만 입력(인사관리세부기준 4쪽 참조)',
  highlightTerms: ['전보우대', '중복 적용 금지', '장애교사', '노부모'],
};

// ---------------------------------------------------------------------------
// Official Date & Period Helpers
// ---------------------------------------------------------------------------

function parseIsoDate(str?: string): { y: number; m: number; d: number } | null {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str.trim())) return null;
  const [y, m, d] = str.trim().split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return { y, m, d };
}

function lastDayOfMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * 공식 월 단위 산정 (전보서류작성요령 인쇄 p.45 / PDF 49쪽):
 * - 1개월 미만 잔여일수가 15일 이상이면 1개월로 산정
 * - 예: 2025-03-01 ~ 2026-02-28 = 12개월
 * - 예: 2025-03-01 ~ 2025-08-31 = 6개월
 * - 예: 2025-03-01 ~ 2025-03-15 = 1개월 (15일 포함)
 * - 예: 2025-03-01 ~ 2025-03-14 = 0개월 (14일)
 */
export function countOfficialMonths(startStr?: string, endStr?: string): number {
  const s = parseIsoDate(startStr);
  const e = parseIsoDate(endStr);
  if (!s || !e) return 0;
  const startMs = Date.UTC(s.y, s.m - 1, s.d);
  const endMs = Date.UTC(e.y, e.m - 1, e.d);
  if (endMs < startMs) return 0;

  // Inclusive end (+1 day for clean calendar diff)
  const endPlus = new Date(Date.UTC(e.y, e.m - 1, e.d + 1));
  const ey = endPlus.getUTCFullYear();
  const em = endPlus.getUTCMonth() + 1;
  const ed = endPlus.getUTCDate();

  let fullMonths = (ey - s.y) * 12 + (em - s.m);
  let remDays = ed - s.d;
  if (remDays < 0) {
    fullMonths -= 1;
    // days in previous month of endPlus
    const prevY = em === 1 ? ey - 1 : ey;
    const prevM = em === 1 ? 12 : em - 1;
    remDays += lastDayOfMonth(prevY, prevM);
  }
  if (remDays >= 15) {
    fullMonths += 1;
  }
  return Math.max(0, fullMonths);
}

/**
 * 공식 연 단위 산정 (세부기준 제9조②2) 등):
 * - 만 6개월 이상은 1년으로 간주 (6~17개월=1년, 18~29개월=2년, 30~41개월=3년)
 */
export function countOfficialYearsFromMonths(months: number): number {
  if (months < 6) return 0;
  return Math.floor((months + 6) / 12);
}

export interface ClippedPeriodResult {
  start: string | null;
  end: string | null;
  totalMonths: number;
  clippedMonths: number;
  excludedMonths: number;
}

export function clipPeriod(
  startStr?: string,
  endStr?: string,
  minDate?: string,
  maxDate?: string
): ClippedPeriodResult {
  const s = parseIsoDate(startStr);
  const e = parseIsoDate(endStr);
  if (!s || !e || endStr! < startStr!) {
    return { start: null, end: null, totalMonths: 0, clippedMonths: 0, excludedMonths: 0 };
  }
  const totalMonths = countOfficialMonths(startStr, endStr);
  const effStart = minDate && minDate > startStr! ? minDate : startStr!;
  const effEnd = maxDate && maxDate < endStr! ? maxDate : endStr!;
  if (effEnd < effStart) {
    return {
      start: null,
      end: null,
      totalMonths,
      clippedMonths: 0,
      excludedMonths: totalMonths,
    };
  }
  const clippedMonths = countOfficialMonths(effStart, effEnd);
  return {
    start: effStart,
    end: effEnd,
    totalMonths,
    clippedMonths,
    excludedMonths: Math.max(0, totalMonths - clippedMonths),
  };
}

export interface SchoolYearSegment {
  schoolYear: number;
  start: string;
  end: string;
  months: number;
}

/**
 * 학년도 분할 (학년도 Y = Y-03-01 ~ (Y+1)-02-말일)
 */
export function splitPeriodBySchoolYear(
  startStr?: string,
  endStr?: string
): SchoolYearSegment[] {
  const s = parseIsoDate(startStr);
  const e = parseIsoDate(endStr);
  if (!s || !e || endStr! < startStr!) return [];

  const firstSy = s.m >= 3 ? s.y : s.y - 1;
  const lastSy = e.m >= 3 ? e.y : e.y - 1;
  const segs: SchoolYearSegment[] = [];

  for (let sy = firstSy; sy <= lastSy; sy++) {
    const syStart = `${sy}-03-01`;
    const febLast = lastDayOfMonth(sy + 1, 2);
    const syEnd = `${sy + 1}-02-${String(febLast).padStart(2, '0')}`;
    const segStart = startStr! > syStart ? startStr! : syStart;
    const segEnd = endStr! < syEnd ? endStr! : syEnd;
    if (segEnd >= segStart) {
      const months = countOfficialMonths(segStart, segEnd);
      if (months > 0) {
        segs.push({ schoolYear: sy, start: segStart, end: segEnd, months });
      }
    }
  }
  return segs;
}

export function computeOverlapMonths(
  s1?: string,
  e1?: string,
  s2?: string,
  e2?: string
): number {
  if (!s1 || !e1 || !s2 || !e2) return 0;
  const ovStart = s1 > s2 ? s1 : s2;
  const ovEnd = e1 < e2 ? e1 : e2;
  if (ovEnd < ovStart) return 0;
  return countOfficialMonths(ovStart, ovEnd);
}

// ---------------------------------------------------------------------------
// Tier Options (Role-Aware)
// ---------------------------------------------------------------------------

export function getBonusTierOptions(
  role: TeacherRole,
  key: BonusCategoryKey
): BonusTierOption[] {
  if (key === 'award') {
    if (role === '영양' || role === '사서') {
      return [
        { id: 'pm_up', label: '국무총리 이상 표창 (1.0점)', rate: 1.0, unit: 'fixed' },
        { id: 'minister_etc', label: '장관·교육감·교육장 표창 (0.5점)', rate: 0.5, unit: 'fixed' },
      ];
    }
    return [
      { id: 'pm_up', label: '국무총리 이상 표창 (2.0점)', rate: 2.0, unit: 'fixed' },
      { id: 'minister_etc', label: '장관·교육감·교육장 표창 (1.0점)', rate: 1.0, unit: 'fixed' },
    ];
  }
  if (key === 'sports') {
    return [
      { id: 'nat_gold', label: '전국 규모 금 (3.0점)', rate: 3.0, unit: 'fixed' },
      { id: 'nat_silver', label: '전국 규모 은 (2.0점)', rate: 2.0, unit: 'fixed' },
      { id: 'nat_bronze', label: '전국 규모 동 (1.5점)', rate: 1.5, unit: 'fixed' },
      { id: 'city_gold', label: '시·도(부산) 규모 금 (1.5점)', rate: 1.5, unit: 'fixed' },
      { id: 'city_silver', label: '시·도(부산) 규모 은 (1.0점)', rate: 1.0, unit: 'fixed' },
      { id: 'city_bronze', label: '시·도(부산) 규모 동 (0.5점)', rate: 0.5, unit: 'fixed' },
    ];
  }
  if (key === 'afterschool_care') {
    return [
      {
        id: 'afterschool_manager',
        label: '방과후학교 업무 담당 (교당 1명, 27.2.28.한)',
        rate: 1.0,
        unit: 'year',
      },
      {
        id: 'afterschool_unpaid',
        label: '무보수 방과후학교 지도 (22.2.28.한)',
        rate: 1.0,
        unit: 'year',
      },
      {
        id: 'care_manager',
        label: '돌봄교실 업무 담당 (23.2.28.한)',
        rate: 1.0,
        unit: 'year',
      },
    ];
  }
  if (key === 'special_edu_career') {
    return [
      { id: 'special_school_class', label: '특수학교·특수학급 경력 (연 1.0점)', rate: 1.0, unit: 'year' },
      { id: 'special_touring', label: '특수교육순회교사 경력 (월 0.1점)', rate: 0.1, unit: 'month' },
    ];
  }
  if (key === 'kinder_inclusive') {
    return [
      { id: 'with_special', label: '특수학급 있는 유치원 (월 0.03, 상한 1.0)', rate: 0.03, unit: 'month' },
      { id: 'without_special', label: '특수학급 없는 유치원 (월 0.05, 상한 1.2)', rate: 0.05, unit: 'month' },
    ];
  }
  if (key === 'health_research_perf') {
    return [
      { id: 'nat_12', label: '전국 1·2등급 (2.0점)', rate: 2.0, unit: 'fixed' },
      { id: 'nat_3', label: '전국 3등급 (1.0점)', rate: 1.0, unit: 'fixed' },
      { id: 'city_123', label: '시·도 1·2·3등급 (1.0점)', rate: 1.0, unit: 'fixed' },
      { id: 'phd', label: '직무관련 박사논문 (2.0점)', rate: 2.0, unit: 'fixed' },
      { id: 'master', label: '직무관련 석사논문 (1.0점)', rate: 1.0, unit: 'fixed' },
    ];
  }
  if (key === 'health_research_spec') {
    return [
      { id: 'health_related', label: '보건 관련 연구·선도·건강검사·흡연예방 (연 1.0)', rate: 1.0, unit: 'year' },
      { id: 'other_research', label: '보건 관련 외 연구학교 (23.3.~ 연 0.5)', rate: 0.5, unit: 'year' },
      { id: 'bnue_attached', label: '부산교대부설초 근무 (26.3.~ 연 1.0)', rate: 1.0, unit: 'year' },
    ];
  }
  if (key === 'nutrition_2_3_meals') {
    return [
      { id: 'normal_23', label: '2·3식 급식학교 일반 (연 2.0점)', rate: 2.0, unit: 'year' },
      { id: 'two_person_23', label: '2·3식 급식학교 2인 배치교 (23.3.~ 연 1.0점)', rate: 1.0, unit: 'year' },
    ];
  }
  if (key === 'librarian_research_school') {
    return [
      { id: 'reading', label: '독서교육 영역 연구학교 (연 0.5점)', rate: 0.5, unit: 'year' },
      { id: 'other', label: '그 외 영역 연구학교 (연 0.3점)', rate: 0.3, unit: 'year' },
    ];
  }
  return [];
}

// ---------------------------------------------------------------------------
// Official PDF Evidence Lookup (100% verified against OFFICIAL_PDF_PAGES)
// ---------------------------------------------------------------------------

export function getBonusPdfEvidence(
  role: TeacherRole,
  key: BonusCategoryKey
): BonusPdfEvidence {
  const isElemLike = role === '초등' || role === '수석' || role === '전문상담';

  if (role === '유치원') {
    switch (key) {
      case 'kinder_single_center':
        return {
          docId: 'doc_detail',
          pdfPage: 13,
          printedPage: 9,
          articleRef: '세부기준 제18조①2)1) (인쇄 p.9 / PDF 13쪽)',
          verbatimQuote: '단설 유치원 근무경력 : 1년에 1.5점(2025.3.1. 이후 근무 교사부터 적용) ※ 2025.2.28. 이전 : 1년에 1점',
          highlightTerms: ['단설 유치원', '1.5점', '2025.3.1.'],
        };
      case 'kinder_dispatch':
        return {
          docId: 'doc_detail',
          pdfPage: 13,
          printedPage: 9,
          articleRef: '세부기준 제18조①2)3) (인쇄 p.9 / PDF 13쪽)',
          verbatimQuote: '시교육청(직속기관 포함) 파견 근무경력 : 월 0.1점(단, 1)과 가산점 중복 금지)',
          highlightTerms: ['시교육청', '파견', '중복 금지'],
        };
      case 'kinder_inclusive':
        return {
          docId: 'doc_detail',
          pdfPage: 13,
          printedPage: 9,
          articleRef: '세부기준 제18조①2)4) (인쇄 p.9 / PDF 13쪽)',
          verbatimQuote: '통합학급 담임 경력 : (1) 특수학급이 있는 유치원 : 월 0.03점(상한 1점) (2) 특수학급이 없는 유치원 : 월 0.05점(상한 1.2점)',
          highlightTerms: ['통합학급', '0.03점', '0.05점', '1.2점'],
        };
      case 'kinder_new_school':
        return {
          docId: 'doc_detail',
          pdfPage: 13,
          printedPage: 9,
          articleRef: '세부기준 제18조①2)5) (인쇄 p.9 / PDF 13쪽)',
          verbatimQuote: '신설 유치원 근무경력 : 월 0.1점(단, 2점을 초과할 수 없음, 2023.3.1. 이후 신설 첫해 전입자만 적용)',
          highlightTerms: ['신설 유치원', '월 0.1점', '2점'],
        };
      case 'kinder_opening_prep':
        return {
          docId: 'doc_detail',
          pdfPage: 14,
          printedPage: 10,
          articleRef: '세부기준 제18조①2)6) (인쇄 p.10 / PDF 14쪽)',
          verbatimQuote: '신설 유치원 개원업무 추진위원으로 위촉되어 전보한 교사 : 1점(승진가산점 미부여, 5)와 가산점 중복 적용) (개정 ’26.8.11.)',
          highlightTerms: ['개원업무', '추진위원', '중복 적용'],
        };
      case 'head_teacher':
        return {
          docId: 'doc_detail',
          pdfPage: 14,
          printedPage: 10,
          articleRef: '세부기준 제18조①2)7) (인쇄 p.10 / PDF 14쪽)',
          verbatimQuote: '보직교사 경력 : 월 0.1점(상한 3점) ※ 2018.3.1.~2022.2.28. : 1), 5), 6)과 중복 금지 ※ 2022.3.1. 이후 : 5), 6)과 중복 금지, 1)과 중복 가능(단, 연 2점을 초과할 수 없음)',
          highlightTerms: ['보직교사', '중복 금지', '연 2점'],
        };
      case 'kinder_single_class':
        return {
          docId: 'doc_detail',
          pdfPage: 14,
          printedPage: 10,
          articleRef: '세부기준 제18조①2)8) (인쇄 p.10 / PDF 14쪽)',
          verbatimQuote: '단일학급(1학급) 근무경력 : 1년에 0.5점(단, 2019.3.1. 이후 근무 교사부터 적용)',
          highlightTerms: ['단일학급', '0.5점'],
        };
      case 'kinder_class_reduction':
        return {
          docId: 'doc_detail',
          pdfPage: 14,
          printedPage: 10,
          articleRef: '세부기준 제18조①2)9) (인쇄 p.10 / PDF 14쪽)',
          verbatimQuote: '학급감축으로 인한 전보 대상자 : 2점 (개정 ’25.8.12.)',
          highlightTerms: ['학급감축', '2점'],
        };
      default:
        break;
    }
  }

  if (role === '특수') {
    switch (key) {
      case 'award':
        return {
          docId: 'doc_detail',
          pdfPage: 15,
          printedPage: 11,
          articleRef: '세부기준 제25조②2)1) (인쇄 p.11 / PDF 15쪽)',
          verbatimQuote: '표창(현임교 근무기간 중 최상위 1종만 적용): 국무총리 이상 2점 / 장관·교육감·교육장 1점',
          highlightTerms: ['표창', '최상위 1종', '국무총리'],
        };
      case 'special_edu_career':
        return {
          docId: 'doc_detail',
          pdfPage: 15,
          printedPage: 11,
          articleRef: '세부기준 제25조②2)2) (인쇄 p.11 / PDF 15쪽)',
          verbatimQuote: '특수학교 근무경력 및 특수학급 담당 경력(1년에 1점), 특수교육순회교사 담당 경력(월 0.1점)(단, 3점을 초과할 수 없음)',
          highlightTerms: ['특수학교', '특수학급', '특수교육순회교사', '3점'],
        };
      case 'subject_teacher':
        return {
          docId: 'doc_detail',
          pdfPage: 15,
          printedPage: 11,
          articleRef: '세부기준 제25조②2)3) (인쇄 p.11 / PDF 15쪽)',
          verbatimQuote: '현임교(특수학교) 교과전담교사 경력(2022.3.1.~2024.2.29.): 월 0.1점(상한 2점) ※ 2022.2.28. 이전: 상한 3점',
          highlightTerms: ['교과전담', '2점', '3점'],
        };
      case 'preferential':
        return {
          docId: 'doc_detail',
          pdfPage: 16,
          printedPage: 12,
          articleRef: '세부기준 제25조②2)4) (인쇄 p.12 / PDF 16쪽)',
          verbatimQuote: '전보 우대(전보 우대 가산점 중복 적용 금지): 국가유공자(2)·순직교원(2)·교직수당가산금(1)·장애/노부모/장애가족(1)·1자녀(1)·2자녀(2)·3자녀↑(3)·임신/만2세미만(2)',
          highlightTerms: ['전보 우대', '중복 적용 금지'],
        };
      case 'special_crowded_class':
        return {
          docId: 'doc_detail',
          pdfPage: 17,
          printedPage: 13,
          articleRef: '세부기준 제25조②2)15) (인쇄 p.13 / PDF 17쪽)',
          verbatimQuote: '과밀학급 담임교사 경력 : 월 0.1점(단, 3점을 초과할 수 없음, 배치일 기준, 2026.3.1.부터 적용) ※ 순회 학생 제외, 한시적 기간제 교사 배치 학급 적용 불가',
          highlightTerms: ['과밀학급', '3점', '한시적 기간제', '2026.3.1.'],
        };
      case 'grade6_homeroom':
      case 'grade1_homeroom':
        return {
          docId: 'doc_detail',
          pdfPage: key === 'grade6_homeroom' ? 16 : 17,
          printedPage: key === 'grade6_homeroom' ? 12 : 13,
          articleRef:
            key === 'grade6_homeroom'
              ? '세부기준 제25조②2)9) (인쇄 p.12 / PDF 16쪽)'
              : '세부기준 제25조②2)16) (인쇄 p.13 / PDF 17쪽)',
          verbatimQuote:
            '당해 특수학교 6·1학년 담임교사 경력: 월 0.1점(각 상한 3점, 2026.3.1. 이후 9)+16) 합산 3점을 초과할 수 없음)',
          highlightTerms: ['6학년 담임', '1학년 담임', '합이 3점'],
        };
      case 'head_teacher':
        return {
          docId: 'doc_detail',
          pdfPage: 17,
          printedPage: 13,
          articleRef: '세부기준 제25조②2)11) (인쇄 p.13 / PDF 17쪽)',
          verbatimQuote: '보직교사 경력(승진가산점 미부여, 2018.3.1. 이후): 월 0.1점(상한 3점) ※ 3) 교과전담과 가산점 중복 금지',
          highlightTerms: ['보직교사', '중복 금지', '승진'],
        };
      default:
        break;
    }
  }

  if (role === '유치원특수') {
    switch (key) {
      case 'award':
      case 'special_edu_career':
      case 'preferential':
      case 'yeongdo':
      case 'research_school':
      case 'kinder_single_center':
      case 'kinder_dispatch':
      case 'kinder_new_school':
        return {
          docId: 'doc_detail',
          pdfPage: 19,
          printedPage: 15,
          articleRef: '세부기준 제33조②2) (인쇄 p.15 / PDF 19쪽)',
          verbatimQuote:
            '유치원특수 가산점: 표창(2/1), 특수학교·학급(연1)/순회(월0.1) 상한3, 전보우대(중복금지), 영도구(관내 연0.5), 연구학교(연1 상한3), 단설(연1), 파견(월0.1, 6호 중복금지), 신설(월0.1 상한2)',
          highlightTerms: ['단설 유치원', '파견', '중복 금지', '영도구', '전보 우대'],
        };
      case 'kinder_opening_prep':
      case 'head_teacher':
      case 'proactive_admin':
      case 'special_crowded_class':
      case 'kinder_class_reduction':
        return {
          docId: 'doc_detail',
          pdfPage: 20,
          printedPage: 16,
          articleRef: '세부기준 제33조②2)9)~13) (인쇄 p.16 / PDF 20쪽)',
          verbatimQuote:
            '개원추진위원(1점, 8호 중복적용), 보직교사(월0.1 상한3, 8·9호 중복금지), 적극행정(1점), 과밀학급 담임(월0.1 상한 2점, 2026.3.1.~, 한시적 기간제 불가), 학급감축(2점)',
          highlightTerms: ['개원업무', '보직교사', '중복 금지', '과밀학급', '2점'],
        };
      default:
        break;
    }
  }

  if (role === '보건') {
    switch (key) {
      case 'health_dual_school':
      case 'award':
      case 'health_research_perf':
      case 'health_research_spec':
      case 'health_large_school':
        return {
          docId: 'doc_detail',
          pdfPage: 21,
          printedPage: 17,
          articleRef: '세부기준 제40조②2)1)~5) (인쇄 p.17 / PDF 21쪽)',
          verbatimQuote:
            '1) 2개교 겸임(연1 상한3) 2) 표창(2/1) 3) 연구실적(최상위 1종) 4) 보건연구(연1)/그외(연0.5, 교대부설초 연1, 상한3) 5) 32학급↑·800명↑(25.3.1.~ 연0.5, 2인 배치교 유예 제외)',
          highlightTerms: ['겸임', '연구실적', '32학급', '800명', '2인 배치교'],
        };
      case 'preferential':
      case 'health_infectious':
      case 'excellent_edu_legacy':
      case 'health_society':
      case 'proactive_admin':
      case 'health_new_school':
        return {
          docId: 'doc_detail',
          pdfPage: 22,
          printedPage: 18,
          articleRef: '세부기준 제40조②2)6)~11) (인쇄 p.18 / PDF 22쪽)',
          verbatimQuote:
            '6) 전보우대(중복금지): 장애가족(1)·1자녀(0.5)·2자녀(1)·3자녀↑(1.5)·고령자 만55세↑(1)·노부모(0.5) 7) 감염병(17.3~23.2한) 9) 연구회(상한2) 11) 신설(최초 1년 0.5)',
          highlightTerms: ['전보 우대', '고령자', '만 55세', '감염병', '신설 학교'],
        };
      default:
        break;
    }
  }

  if (role === '영양') {
    if (key === 'award') {
      return {
        docId: 'doc_detail',
        pdfPage: 23,
        printedPage: 19,
        articleRef: '세부기준 제47조②2)1) (인쇄 p.19 / PDF 23쪽)',
        verbatimQuote: '표창(현임교 근무기간 중 최상위 1종만 적용, 2023.3.1. 이후): 국무총리 이상 1점 / 장관·교육감·교육장 0.5점',
        highlightTerms: ['표창', '최상위 1종', '0.5'],
      };
    }
    return {
      docId: 'doc_detail',
      pdfPage: 24,
      printedPage: 20,
      articleRef: '세부기준 제47조②2)2)~5) (인쇄 p.20 / PDF 24쪽)',
      verbatimQuote:
        '급식연구(연1), 신설(23.3.~ 2/이전 1), 현대화(개시 3개월↑ 1), 공동급식(연0.5), 2·3식(연2/2인교 연1), 직영전환(1), 유치원포함(25.3.~ 연0.3), 전보우대(중복금지: 노부모0.5·장애가족1·3자녀1), 파견(월0.2), 적극행정(1)',
      highlightTerms: ['급식시설', '현대화', '2․3식', '전보 우대', '노부모 봉양자'],
    };
  }

  if (role === '사서') {
    return {
      docId: 'doc_detail',
      pdfPage: 26,
      printedPage: 22,
      articleRef: '세부기준 제53조②2) (인쇄 p.22 / PDF 26쪽)',
      verbatimQuote:
        '표창(26.3.~ 최상위 1종: 국무총리↑ 1 / 그외 0.5), 40학급↑·1,000명↑(연0.5), 독서환경개선(1), 신설(최초 1년 1), [2027신설] 연구학교(독서 연0.5/그외 연0.3, 상한 1점, 27.3.1.~), 전보우대(중복금지: 장애가족1·3자녀1·고령자1·노부모0.5), 적극행정(1)',
      highlightTerms: ['표창', '연구학교', '독서교육', '2027.3.1.', '고령자'],
    };
  }

  // Elementary / Master / Counselor (제9조 p.8~10)
  const prefix =
    role === '수석' ? '세부기준 제58조②→제9조 준용 · ' : role === '전문상담' ? '별도 지침 확인(제9조 참고) · ' : '';
  switch (key) {
    case 'award':
      return {
        docId: 'doc_detail',
        pdfPage: 8,
        printedPage: 4,
        articleRef: `${prefix}제9조②2)1) (인쇄 p.4 / PDF 8쪽)`,
        verbatimQuote: '표창(현임교 근무기간 중 최상위 1종만 적용): 국무총리 이상 2점 / 장관·교육감·교육장 1점',
        highlightTerms: ['표창', '최상위 1종', '국무총리'],
      };
    case 'sports':
      return {
        docId: 'doc_detail',
        pdfPage: 8,
        printedPage: 4,
        articleRef: `${prefix}제9조②2)2) (인쇄 p.4 / PDF 8쪽)`,
        verbatimQuote: '소년체전 유공(현임교 근무기간 중 최상위 1종만 적용): 전국 금3·은2·동1.5 / 시·도 금1.5·은1·동0.5',
        highlightTerms: ['소년체전', '최상위 1종', '전국 규모'],
      };
    case 'subject_teacher':
      return {
        docId: 'doc_detail',
        pdfPage: 8,
        printedPage: 4,
        articleRef: `${prefix}제9조②2)4) (인쇄 p.4 / PDF 8쪽)`,
        verbatimQuote: '교과전담교사 경력(2022.3.1.~2024.2.29.): 월 0.1점(상한 2점) ※ 2022.2.28. 이전: 월 0.1점(상한 3점)',
        highlightTerms: ['교과전담교사', '2022.3.1.', '2점', '3점'],
      };
    case 'preferential':
      return {
        docId: 'doc_detail',
        pdfPage: 8,
        printedPage: 4,
        articleRef: `${prefix}제9조②2)5) (인쇄 p.4 / PDF 8쪽)`,
        verbatimQuote:
          '전보 우대(전보 우대 가산점 중복 적용 금지): 국가유공자(2), 순직교원(2), 교직수당가산금(1)(경력30년↑·만55세↑), 장애·노부모·장애가족(1), 1자녀(1), 2자녀(2), 3자녀↑(3), 임신/만2세미만(2)',
        highlightTerms: ['전보 우대', '중복 적용 금지', '교직수당', '만 2세'],
      };
    case 'dispatch_relief':
      return {
        docId: 'doc_detail',
        pdfPage: 8,
        printedPage: 4,
        articleRef: `${prefix}제9조②2)6) (인쇄 p.4 / PDF 8쪽)`,
        verbatimQuote: '보결 수업 담당 및 교과전담 또는 담임을 위한 파견 경력 : 월 0.1점(단, 3점을 초과할 수 없음)',
        highlightTerms: ['보결 수업', '파견 경력', '3점'],
      };
    case 'da_deferred_legacy':
      return {
        docId: 'doc_detail',
        pdfPage: 8,
        printedPage: 4,
        articleRef: `${prefix}제9조②2)7) (인쇄 p.4 / PDF 8쪽)`,
        verbatimQuote: '‘다’ 급지 학교 50% 초과로 인한 전보유예 근무경력 : 1년에 0.5점(단, 2010.2.28. 이전 취득 가산점만 인정)',
        highlightTerms: ['전보유예', '2010.2.28.'],
      };
    case 'afterschool_care':
      return {
        docId: 'doc_detail',
        pdfPage: 9,
        printedPage: 5,
        articleRef: `${prefix}제9조②2)8) (인쇄 p.5 / PDF 9쪽)`,
        verbatimQuote:
          '방과후학교·돌봄교실 유공: 1년에 1점(상한 3점). 방과후 업무 담당(2027.2.28. 이전 취득분만 인정, 개정 ’26.8.11.), 무보수 방과후(2022.2.28.한), 돌봄(2023.2.28.한). 방과후·돌봄 간 중복 금지',
        highlightTerms: ['방과후학교', '2027.2.28.', '돌봄교실', '중복 금지'],
      };
    case 'yeongdo':
      return {
        docId: 'doc_detail',
        pdfPage: 9,
        printedPage: 5,
        articleRef: `${prefix}제9조②2)10) (인쇄 p.5 / PDF 9쪽)`,
        verbatimQuote:
          '서부교육지원청 관내 영도구 지역 학교 근무경력(교육력 제고 학교는 지정 이전 전입자): 1년에 0.5점(전보유예기간 가산점과 중복 불가, 관내 전보 시에만 적용)',
        highlightTerms: ['영도구', '관내 전보', '전보유예기간', '중복'],
      };
    case 'edu_welfare':
      return {
        docId: 'doc_detail',
        pdfPage: 9,
        printedPage: 5,
        articleRef: `${prefix}제9조②2)11) (인쇄 p.5 / PDF 9쪽)`,
        verbatimQuote:
          '교육복지우선지원사업 업무 담당 교사: 교당 1명, 1년에 1점(상한 3점) ※ 8)과 중복 금지(단, 2017.3.1.부터 적용)',
        highlightTerms: ['교육복지우선지원사업', '8)과 중복 금지', '3점'],
      };
    case 'research_school':
      return {
        docId: 'doc_detail',
        pdfPage: 9,
        printedPage: 5,
        articleRef: `${prefix}제9조②2)12) (인쇄 p.5 / PDF 9쪽)`,
        verbatimQuote: '연구학교 운영 유공 교사로서 승진 관련 가산점을 부여받지 않은 자: 1년에 1점(상한 3점, 2009.3.1. 이후)',
        highlightTerms: ['연구학교', '승진', '3점'],
      };
    case 'grade6_homeroom':
      return {
        docId: 'doc_detail',
        pdfPage: 9,
        printedPage: 5,
        articleRef: `${prefix}제9조②2)14) (인쇄 p.5 / PDF 9쪽)`,
        verbatimQuote: '당해 학교 근무기간 중 6학년 담임교사 경력: 월 0.1점(상한 3점) ※ 2025.3.1. 이후: 14), 20) 가산점의 합이 3점을 초과할 수 없음',
        highlightTerms: ['6학년 담임', '3점', '14), 20)'],
      };
    case 'excellent_edu_legacy':
      return {
        docId: 'doc_detail',
        pdfPage: 9,
        printedPage: 5,
        articleRef: `${prefix}제9조②2)15) (인쇄 p.5 / PDF 9쪽)`,
        verbatimQuote: '교육활동 우수교사: 1년에 1점(상한 3점, 2019.3.1. 이전 취득 가산점만 인정. 4), 14)와 가산점 중복 금지)',
        highlightTerms: ['교육활동 우수교사', '2019.3.1.', '중복 금지'],
      };
    case 'head_teacher':
      return {
        docId: 'doc_detail',
        pdfPage: 9,
        printedPage: 5,
        articleRef: `${prefix}제9조②2)16) (인쇄 p.5 / PDF 9쪽)`,
        verbatimQuote:
          '보직교사 경력(승진가산점 미부여, 2018.3.1.~): 월 0.1점(상한 3점) ※ 2018.3~2020.2: 4,14,15 불가 ※ 2020.3~: 4,15 불가, 14,20 가능(연 2점 상한)',
        highlightTerms: ['보직교사', '2018.3.1.', '연 2점', '중복 금지'],
      };
    case 'school_violence':
      return {
        docId: 'doc_detail',
        pdfPage: 10,
        printedPage: 6,
        articleRef: `${prefix}제9조②2)17) (인쇄 p.6 / PDF 10쪽)`,
        verbatimQuote:
          '학교폭력업무담당교사: 월 0.1점(상한 3점) ※ 2019.3~2023.2: 4,14,15,16 불가 ※ 2023.3~: 4,15,16 불가, 14(및 25.3.~ 20) 가능(연 2점 상한)',
        highlightTerms: ['2023.3.1.', '중복 금지', '연 2점', '16)과 가산점 중복'],
      };
    case 'new_school_prep':
      return {
        docId: 'doc_detail',
        pdfPage: 10,
        printedPage: 6,
        articleRef: `${prefix}제9조②2)18) (인쇄 p.6 / PDF 10쪽)`,
        verbatimQuote: '신설 학교 개교업무 추진위원으로 위촉되어 전보한 교사: 1점(승진 관련 가산점 미부여, 2022.3.1.자 신설 학교부터 적용)',
        highlightTerms: ['개교업무', '추진위원', '1점'],
      };
    case 'proactive_admin':
      return {
        docId: 'doc_detail',
        pdfPage: 10,
        printedPage: 6,
        articleRef: `${prefix}제9조②2)19) (인쇄 p.6 / PDF 10쪽)`,
        verbatimQuote: '적극행정 우수공무원 최우수 또는 우수 등급 해당자로서 전보 가산점을 선택한 교사: 1점',
        highlightTerms: ['적극행정', '1점'],
      };
    case 'grade1_homeroom':
      return {
        docId: 'doc_detail',
        pdfPage: 10,
        printedPage: 6,
        articleRef: `${prefix}제9조②2)20) (인쇄 p.6 / PDF 10쪽)`,
        verbatimQuote: '당해 학교 근무기간 중 1학년 담임교사 경력: 월 0.1점(상한 3점, 2025.3.1.부터 적용) ※ 14), 20) 가산점의 합이 3점을 초과할 수 없음',
        highlightTerms: ['1학년 담임', '2025.3.1.', '합이 3점'],
      };
    case 'school_bus':
      return {
        docId: 'doc_detail',
        pdfPage: 10,
        printedPage: 6,
        articleRef: `${prefix}제9조②2)21) (인쇄 p.6 / PDF 10쪽)`,
        verbatimQuote: '통학차량 업무 담당 교사: 교당 1명, 월 0.1점(상한 3점, 2027.3.1. 이후 적용. 16)과 가산점 중복 금지) (신설 ’26.8.11.)',
        highlightTerms: ['통학차량', '2027.3.1.', '16)과 가산점 중복 금지'],
      };
    case 'merged_school':
      return {
        docId: 'doc_detail',
        pdfPage: 10,
        printedPage: 6,
        articleRef: `${prefix}제9조②2)22) (인쇄 p.6 / PDF 10쪽)`,
        verbatimQuote: '학교 통·폐합으로 인한 통합학교 업무 담당 교사(최초 1년에 한함): 교당 2명 이내, 1년에 1점(2027.3.1.자부터 적용) (신설 ’26.8.11.)',
        highlightTerms: ['통합학교', '2027.3.1.', '1점'],
      };
    default:
      return isElemLike
        ? {
            docId: 'doc_detail',
            pdfPage: 8,
            printedPage: 4,
            articleRef: `${prefix}제9조②2) (인쇄 p.4 / PDF 8쪽)`,
            verbatimQuote: '가산점(단, 근무 기간 만 6개월 이상은 1년으로 간주)',
            highlightTerms: ['가산점', '만 6개월'],
          }
        : {
            docId: 'doc_detail',
            pdfPage: 8,
            printedPage: 4,
            articleRef: '세부기준 제9조②2) (인쇄 p.4 / PDF 8쪽)',
            verbatimQuote: '가산점(단, 근무 기간 만 6개월 이상은 1년으로 간주)',
            highlightTerms: ['가산점', '만 6개월'],
          };
  }
}

// ---------------------------------------------------------------------------
// Internal Working Item Representation
// ---------------------------------------------------------------------------

interface WorkingItem {
  item: BonusInputItem;
  idx: number;
  pdf: BonusPdfEvidence;
  tierLabel?: string;
  rawScore: number;
  eligibleScore: number;
  countedMonths: number | null;
  countedYears: number | null;
  clippedMonths: number;
  deductedException: number;
  deductedOverlap: number;
  deductedCap: number;
  formulaSteps: string[];
  exceptionNotes: string[];
  ineligible: boolean;
  /** School-year buckets (only for period-based items that can overlap by year) */
  syScores: Map<number, number>;
  /** For undated overlap checks */
  undatedBucketScore: number;
  /** Remaining active score across syScores + undatedBucketScore */
  activeRemaining: () => number;
  hasDate: boolean;
}

function getPairRule(
  role: TeacherRole,
  a: BonusCategoryKey,
  b: BonusCategoryKey
): {
  kind: MatrixRuleKind;
  badge: string;
  summary: string;
  pdf: BonusPdfEvidence;
} {
  if (a === b) {
    return {
      kind: 'self',
      badge: '—',
      summary: '동일 항목',
      pdf: getBonusPdfEvidence(role, a),
    };
  }
  const pair = new Set<BonusCategoryKey>([a, b]);
  const has = (x: BonusCategoryKey, y: BonusCategoryKey) => pair.has(x) && pair.has(y);

  if (role === '유치원' || role === '유치원특수') {
    if (has('kinder_single_center', 'kinder_dispatch')) {
      return {
        kind: 'forbidden',
        badge: '불가',
        summary: '단설유치원 근무와 시교육청 파견은 중복 적용 불가',
        pdf: getBonusPdfEvidence(role, 'kinder_dispatch'),
      };
    }
    if (has('head_teacher', 'kinder_new_school') || has('head_teacher', 'kinder_opening_prep')) {
      return {
        kind: 'forbidden',
        badge: '불가',
        summary: '유치원 보직교사는 신설유치원 근무·개원추진위원과 중복 불가',
        pdf: getBonusPdfEvidence(role, 'head_teacher'),
      };
    }
    if (has('kinder_new_school', 'kinder_opening_prep')) {
      return {
        kind: 'allowed_2027',
        badge: '허용*',
        summary: '[2027 개정 명문화] 개원업무 추진위원(1점)과 신설유치원 근무경력은 중복 적용 허용',
        pdf: getBonusPdfEvidence(role, 'kinder_opening_prep'),
      };
    }
    if (role === '유치원' && has('head_teacher', 'kinder_single_center')) {
      return {
        kind: 'conditional',
        badge: '조건부',
        summary: '2018.3.1.~2022.2.28. 불가 / 2022.3.1. 이후 가능(단, 연 2.0점 상한)',
        pdf: getBonusPdfEvidence(role, 'head_teacher'),
      };
    }
    return {
      kind: 'allowed',
      badge: '가능',
      summary: '규정상 중복 적용 가능',
      pdf: getBonusPdfEvidence(role, a),
    };
  }

  // Elementary / Master / Counselor / Special
  if (has('afterschool_care', 'edu_welfare')) {
    return {
      kind: 'forbidden',
      badge: '불가',
      summary: '방과후·돌봄(8호)과 교육복지우선지원사업(11호)은 2017.3.1.부터 중복 금지',
      pdf: getBonusPdfEvidence(role, 'edu_welfare'),
    };
  }
  if (
    has('subject_teacher', 'excellent_edu_legacy') ||
    has('subject_teacher', 'head_teacher') ||
    (role !== '특수' && has('subject_teacher', 'school_violence'))
  ) {
    return {
      kind: 'forbidden',
      badge: '불가',
      summary: '교과전담과 교육활동우수·보직교사·(초등)학폭담당은 동일 기간 중복 불가',
      pdf: PDF_MATRIX_FORMS_P48,
    };
  }
  if (
    has('excellent_edu_legacy', 'grade6_homeroom') ||
    has('excellent_edu_legacy', 'head_teacher') ||
    has('excellent_edu_legacy', 'school_violence')
  ) {
    return {
      kind: 'forbidden',
      badge: '불가',
      summary: '교육활동우수(19.3.1.이전)는 교과전담·6담임·보직·학폭과 중복 불가',
      pdf: PDF_MATRIX_FORMS_P48,
    };
  }
  if (has('head_teacher', 'school_violence')) {
    return {
      kind: 'forbidden',
      badge: '불가',
      summary: '보직교사(16호)와 학교폭력업무담당(17호)은 중복 적용 불가 (요령 p.48)',
      pdf: PDF_EXAMPLE_FORMS_P52,
    };
  }
  if (has('head_teacher', 'school_bus')) {
    return {
      kind: 'forbidden',
      badge: '불가*',
      summary: '[2027 신설] 통학차량 업무담당(21호)과 보직교사(16호)는 중복 적용 금지',
      pdf: getBonusPdfEvidence(role, 'school_bus'),
    };
  }
  if (has('grade6_homeroom', 'head_teacher')) {
    return {
      kind: 'conditional',
      badge: '조건부',
      summary: '18.3.1.~20.2.29. 불가 / 20.3.1. 이후 가능 (단, 연 2.0점 상한)',
      pdf: PDF_MATRIX_FORMS_P48,
    };
  }
  if (has('grade6_homeroom', 'school_violence')) {
    return {
      kind: 'conditional',
      badge: '조건부',
      summary: '19.3.1.~23.2.28. 불가 / 23.3.1. 이후 가능 (단, 연 2.0점 상한)',
      pdf: PDF_MATRIX_FORMS_P48,
    };
  }
  if (has('grade1_homeroom', 'head_teacher') || has('grade1_homeroom', 'school_violence')) {
    return {
      kind: 'conditional',
      badge: '연2점',
      summary: '2025.3.1. 이후 중복 가능 (단, 연간 합계 2.0점 상한)',
      pdf: PDF_MATRIX_FORMS_P48,
    };
  }
  if (has('grade6_homeroom', 'grade1_homeroom')) {
    return {
      kind: 'conditional',
      badge: '합3점',
      summary: '1학년·6학년 담임 중복 가능 (단, 14호+20호 합산 3.0점 상한)',
      pdf: getBonusPdfEvidence(role, 'grade1_homeroom'),
    };
  }
  return {
    kind: 'allowed',
    badge: '가능',
    summary: '규정상 중복 적용 가능 (개별 상한점 별도 적용)',
    pdf: PDF_MATRIX_FORMS_P48,
  };
}

// ---------------------------------------------------------------------------
// Core Period-Based Score Calculator (Phase A)
// ---------------------------------------------------------------------------

function computeAutoRawForItem(
  role: TeacherRole,
  item: BonusInputItem
): {
  rawScore: number;
  eligibleScore: number;
  countedMonths: number | null;
  countedYears: number | null;
  clippedMonths: number;
  syScores: Map<number, number>;
  tierLabel?: string;
  formulaSteps: string[];
  cutoffNotes: string[];
} {
  const syScores = new Map<number, number>();
  const formulaSteps: string[] = [];
  const cutoffNotes: string[] = [];
  const tiers = getBonusTierOptions(role, item.key);
  const chosenTier =
    tiers.find((t) => t.id === item.tierId) ??
    (item.key === 'award'
      ? tiers.find((t) => Math.abs(t.rate - item.score) < 1e-6)
      : undefined) ??
    tiers[0];
  const tierLabel = chosenTier?.label;

  const hasValidPeriod = Boolean(
    item.periodStart && item.periodEnd && parseIsoDate(item.periodStart) && parseIsoDate(item.periodEnd) && item.periodEnd >= item.periodStart
  );

  // Explicit manual override bypasses auto calculation
  if (item.manualScoreOverride) {
    const sc = Math.max(0, roundTo3(item.score));
    if (hasValidPeriod) {
      const segs = splitPeriodBySchoolYear(item.periodStart, item.periodEnd);
      const totalM = segs.reduce((a, b) => a + b.months, 0) || 1;
      let acc = 0;
      segs.forEach((sg, i) => {
        const part = i === segs.length - 1 ? roundTo3(sc - acc) : roundTo3((sc * sg.months) / totalM);
        syScores.set(sg.schoolYear, part);
        acc = roundTo3(acc + part);
      });
      formulaSteps.push(`직접 입력값 ${sc.toFixed(3)}점 적용`);
      return {
        rawScore: sc,
        eligibleScore: sc,
        countedMonths: countOfficialMonths(item.periodStart, item.periodEnd),
        countedYears: countOfficialYearsFromMonths(countOfficialMonths(item.periodStart, item.periodEnd)),
        clippedMonths: 0,
        syScores,
        tierLabel,
        formulaSteps,
        cutoffNotes,
      };
    }
    return {
      rawScore: sc,
      eligibleScore: sc,
      countedMonths: null,
      countedYears: null,
      clippedMonths: 0,
      syScores,
      tierLabel,
      formulaSteps: [`직접 입력값 ${sc.toFixed(3)}점 적용`],
      cutoffNotes,
    };
  }

  // Fixed-score / tiered items (no period required)
  if (
    item.key === 'award' ||
    item.key === 'sports' ||
    item.key === 'preferential' ||
    item.key === 'new_school_prep' ||
    item.key === 'proactive_admin' ||
    item.key === 'kinder_opening_prep' ||
    item.key === 'kinder_class_reduction' ||
    item.key === 'health_research_perf' ||
    item.key === 'nutrition_direct_switch' ||
    item.key === 'nutrition_ra_deferred_legacy' ||
    item.key === 'librarian_reading_env'
  ) {
    let sc = Math.max(0, roundTo3(item.score));
    if (item.key === 'award' && item.tierId && chosenTier) {
      sc = chosenTier.rate;
      formulaSteps.push(`표창 등급(${chosenTier.label}) → ${sc.toFixed(3)}점`);
    } else if (item.key === 'sports' && item.tierId && chosenTier) {
      sc = chosenTier.rate;
      formulaSteps.push(`소년체전(${chosenTier.label}) → ${sc.toFixed(3)}점`);
    } else if (item.key === 'health_research_perf' && item.tierId && chosenTier) {
      sc = chosenTier.rate;
      formulaSteps.push(`보건 연구실적(${chosenTier.label}) → ${sc.toFixed(3)}점`);
    } else if (item.key === 'preferential') {
      const opt = PREFERENTIAL_OPTIONS_BY_ROLE[role]?.find((o) => o.id === item.subType);
      if (opt) {
        sc = opt.score;
        formulaSteps.push(`전보우대(${opt.label}) → ${sc.toFixed(3)}점`);
      } else {
        formulaSteps.push(`전보우대 ${sc.toFixed(3)}점`);
      }
    } else {
      formulaSteps.push(`고정/입력 배점 ${sc.toFixed(3)}점`);
    }
    return {
      rawScore: sc,
      eligibleScore: sc,
      countedMonths: null,
      countedYears: null,
      clippedMonths: 0,
      syScores,
      tierLabel,
      formulaSteps,
      cutoffNotes,
    };
  }

  // If period is missing on period-based item, trust input score safely
  if (!hasValidPeriod) {
    const sc = Math.max(0, roundTo3(item.score));
    formulaSteps.push(`기간 미입력 → 입력값 ${sc.toFixed(3)}점 기준 산정`);
    return {
      rawScore: sc,
      eligibleScore: sc,
      countedMonths: null,
      countedYears: null,
      clippedMonths: 0,
      syScores,
      tierLabel,
      formulaSteps,
      cutoffNotes,
    };
  }

  const s = item.periodStart!;
  const e = item.periodEnd!;
  const totalM = countOfficialMonths(s, e);
  const totalY = countOfficialYearsFromMonths(totalM);

  // Helper for monthly items with optional effective window
  const runMonthly = (
    rate: number,
    minDate?: string,
    maxDate?: string,
    windowLabel?: string
  ) => {
    const raw = roundTo3(totalM * rate);
    const clipped = clipPeriod(s, e, minDate, maxDate);
    const eligible = roundTo3(clipped.clippedMonths * rate);
    if (clipped.start && clipped.end) {
      const segs = splitPeriodBySchoolYear(clipped.start, clipped.end);
      for (const sg of segs) {
        syScores.set(sg.schoolYear, roundTo3((syScores.get(sg.schoolYear) ?? 0) + sg.months * rate));
      }
    }
    formulaSteps.push(`입력 기간 ${s}~${e} = ${totalM}개월 × 월 ${rate}점 = ${raw.toFixed(3)}점`);
    if (clipped.excludedMonths > 0) {
      cutoffNotes.push(
        `${windowLabel ?? '인정기간'} 외 ${clipped.excludedMonths}개월 제외 (−${roundTo3(raw - eligible).toFixed(3)}점)`
      );
      formulaSteps.push(
        `인정 기간 ${clipped.start ? `${clipped.start}~${clipped.end}` : '없음'} (${clipped.clippedMonths}개월 × ${rate}) = ${eligible.toFixed(3)}점`
      );
    }
    return {
      rawScore: raw,
      eligibleScore: eligible,
      countedMonths: totalM,
      countedYears: null as number | null,
      clippedMonths: clipped.excludedMonths,
      syScores,
      tierLabel,
      formulaSteps,
      cutoffNotes,
    };
  };

  // Helper for annual items (만 6개월 이상 = 1년)
  const runAnnual = (
    rate: number,
    minDate?: string,
    maxDate?: string,
    windowLabel?: string
  ) => {
    const raw = roundTo3(totalY * rate);
    const clipped = clipPeriod(s, e, minDate, maxDate);
    const eligYears = countOfficialYearsFromMonths(clipped.clippedMonths);
    const eligible = roundTo3(eligYears * rate);
    if (clipped.start && clipped.end && eligYears > 0) {
      const segs = splitPeriodBySchoolYear(clipped.start, clipped.end);
      // Allocate annual credits cleanly across segments with >=6m or proportional fallback
      let remainingYears = eligYears;
      segs.forEach((sg, i) => {
        if (remainingYears <= 0) return;
        const y = i === segs.length - 1 ? remainingYears : sg.months >= 6 ? 1 : 0;
        const give = Math.min(remainingYears, y);
        if (give > 0) {
          syScores.set(sg.schoolYear, roundTo3((syScores.get(sg.schoolYear) ?? 0) + give * rate));
          remainingYears -= give;
        }
      });
      if (remainingYears > 0 && segs.length > 0) {
        const lastSy = segs[segs.length - 1].schoolYear;
        syScores.set(lastSy, roundTo3((syScores.get(lastSy) ?? 0) + remainingYears * rate));
      }
    }
    formulaSteps.push(
      `입력 기간 ${s}~${e} = ${totalM}개월 (만 6개월↑=1년 → ${totalY}년) × 연 ${rate}점 = ${raw.toFixed(3)}점`
    );
    if (clipped.excludedMonths > 0 || raw !== eligible) {
      cutoffNotes.push(
        `${windowLabel ?? '인정기간'} 외 ${clipped.excludedMonths}개월 제외 (${eligYears}년 인정, −${roundTo3(raw - eligible).toFixed(3)}점)`
      );
    }
    return {
      rawScore: raw,
      eligibleScore: eligible,
      countedMonths: totalM,
      countedYears: totalY,
      clippedMonths: clipped.excludedMonths,
      syScores,
      tierLabel,
      formulaSteps,
      cutoffNotes,
    };
  };

  // Category-specific exact rules
  switch (item.key) {
    case 'subject_teacher':
      // 2022.2.28. 이전 월 0.1(상한3) / 2022.3.1.~2024.2.29. 월 0.1(상한2) / 2024.3.1. 이후 제외
      return runMonthly(0.1, undefined, '2024-02-29', '교과전담 인정기간(~2024.2.29.)');
    case 'dispatch_relief':
    case 'grade6_homeroom':
    case 'kinder_dispatch':
    case 'kinder_new_school':
    case 'librarian_new_school':
      return runMonthly(0.1);
    case 'head_teacher':
      return runMonthly(0.1, '2018-03-01', undefined, '보직교사 적용일(2018.3.1.~)');
    case 'school_violence':
      return runMonthly(0.1, '2019-03-01', undefined, '학폭담당 적용일(2019.3.1.~)');
    case 'grade1_homeroom':
      return runMonthly(
        0.1,
        role === '특수' ? '2026-03-01' : '2025-03-01',
        undefined,
        role === '특수' ? '특수 1학년 담임 시행일(2026.3.1.~)' : '1학년 담임 시행일(2025.3.1.~)'
      );
    case 'school_bus':
      return runMonthly(0.1, '2027-03-01', undefined, '2027 신설 통학차량 시행일(2027.3.1.~)');
    case 'special_crowded_class':
      return runMonthly(0.1, '2026-03-01', undefined, '과밀학급 담임 시행일(2026.3.1.~)');
    case 'special_edu_career': {
      const mode = item.tierId === 'special_touring' ? 'special_touring' : 'special_school_class';
      return mode === 'special_touring' ? runMonthly(0.1) : runAnnual(1.0);
    }
    case 'afterschool_care': {
      const tierId = item.tierId ?? 'afterschool_manager';
      if (tierId === 'afterschool_unpaid') {
        return runAnnual(1.0, undefined, '2022-02-28', '무보수 방과후 일몰(~2022.2.28.)');
      }
      if (tierId === 'care_manager') {
        return runAnnual(1.0, undefined, '2023-02-28', '돌봄교실 일몰(~2023.2.28.)');
      }
      return runAnnual(1.0, undefined, '2027-02-28', '방과후 업무담당 일몰(~2027.2.28.)');
    }
    case 'da_deferred_legacy':
      return runAnnual(0.5, undefined, '2010-02-28', '다급지 유예 인정기간(~2010.2.28.)');
    case 'yeongdo':
      return runAnnual(0.5);
    case 'edu_welfare':
      return runAnnual(1.0);
    case 'research_school':
      return runAnnual(1.0, '2009-03-01', undefined, '연구학교 적용일(2009.3.1.~)');
    case 'excellent_edu_legacy':
      return runAnnual(1.0, undefined, '2019-02-28', '교육활동우수 일몰(~2019.2.28.)');
    case 'merged_school':
      return runAnnual(1.0, '2027-03-01', undefined, '2027 신설 통합학교 시행일(2027.3.1.~)');
    case 'kinder_single_center': {
      // 유치원: 2025.3.1. 이후 연 1.5점 / 이전 연 1.0점; 유치원특수: 연 1.0점
      if (role === '유치원특수') {
        return runAnnual(1.0);
      }
      const pre = clipPeriod(s, e, undefined, '2025-02-28');
      const post = clipPeriod(s, e, '2025-03-01', undefined);
      const preY = countOfficialYearsFromMonths(pre.clippedMonths);
      const postY = countOfficialYearsFromMonths(post.clippedMonths);
      const score = roundTo3(preY * 1.0 + postY * 1.5);
      // allocate by school year
      if (pre.start && pre.end && preY > 0) {
        const segs = splitPeriodBySchoolYear(pre.start, pre.end);
        let rem = preY;
        for (const sg of segs) {
          if (rem <= 0) break;
          const g = Math.min(rem, sg.months >= 6 ? 1 : 0);
          if (g > 0) {
            syScores.set(sg.schoolYear, roundTo3((syScores.get(sg.schoolYear) ?? 0) + g * 1.0));
            rem -= g;
          }
        }
      }
      if (post.start && post.end && postY > 0) {
        const segs = splitPeriodBySchoolYear(post.start, post.end);
        let rem = postY;
        for (const sg of segs) {
          if (rem <= 0) break;
          const g = Math.min(rem, sg.months >= 6 ? 1 : 0);
          if (g > 0) {
            syScores.set(sg.schoolYear, roundTo3((syScores.get(sg.schoolYear) ?? 0) + g * 1.5));
            rem -= g;
          }
        }
      }
      formulaSteps.push(
        `단설유치원(~25.2.28: ${preY}년×1.0 + 25.3.1.~: ${postY}년×1.5) = ${score.toFixed(3)}점`
      );
      return {
        rawScore: score,
        eligibleScore: score,
        countedMonths: totalM,
        countedYears: preY + postY,
        clippedMonths: 0,
        syScores,
        tierLabel,
        formulaSteps,
        cutoffNotes,
      };
    }
    case 'kinder_inclusive': {
      const rate = item.tierId === 'with_special' ? 0.03 : 0.05;
      return runMonthly(rate, '2025-03-01', undefined, '유치원 통합학급 현행 기준(2025.3.1.~)');
    }
    case 'kinder_single_class':
      return runAnnual(0.5, '2019-03-01', undefined, '단일학급 시행일(2019.3.1.~)');
    case 'health_dual_school':
      return runAnnual(1.0);
    case 'health_research_spec': {
      const rate = item.tierId === 'other_research' ? 0.5 : 1.0;
      return runAnnual(rate);
    }
    case 'health_large_school':
      return runAnnual(0.5, '2025-03-01', undefined, '32학급/800명↑ 현행기준(2025.3.1.~)');
    case 'health_infectious':
      return runAnnual(1.0, '2017-03-01', '2023-02-28', '감염병 보고학교 인정기간(2017.3.1.~2023.2.28.)');
    case 'health_society':
      return runAnnual(1.0, '2022-03-01', undefined, '보건연구회 시행일(2022.3.1.~)');
    case 'health_new_school': {
      // 최초 1년만 0.5점
      const score = totalM >= 6 ? 0.5 : 0;
      formulaSteps.push(`보건 신설학교 최초 1년(${totalM}개월) → ${score.toFixed(3)}점`);
      return {
        rawScore: score,
        eligibleScore: score,
        countedMonths: totalM,
        countedYears: totalM >= 6 ? 1 : 0,
        clippedMonths: 0,
        syScores,
        tierLabel,
        formulaSteps,
        cutoffNotes,
      };
    }
    case 'nutrition_new_facility': {
      const sc = s >= '2023-03-01' ? 2.0 : 1.0;
      formulaSteps.push(`급식시설 신설(${s >= '2023-03-01' ? '23.3.1. 이후 2.0점' : '이전 1.0점'}) → ${sc.toFixed(3)}점`);
      return { rawScore: sc, eligibleScore: sc, countedMonths: totalM, countedYears: null, clippedMonths: 0, syScores, tierLabel, formulaSteps, cutoffNotes };
    }
    case 'nutrition_modern':
      return {
        rawScore: 1.0,
        eligibleScore: 1.0,
        countedMonths: totalM,
        countedYears: null,
        clippedMonths: 0,
        syScores,
        tierLabel,
        formulaSteps: [`급식시설 현대화(개시 3개월↑ 요건 확인) → 1.000점`],
        cutoffNotes,
      };
    case 'nutrition_shared':
      return runAnnual(0.5);
    case 'nutrition_2_3_meals': {
      const rate = item.tierId === 'two_person_23' ? 1.0 : 2.0;
      return runAnnual(rate);
    }
    case 'nutrition_kinder_incl': {
      const pre = clipPeriod(s, e, '2023-03-01', '2025-02-28');
      const post = clipPeriod(s, e, '2025-03-01', undefined);
      const preY = countOfficialYearsFromMonths(pre.clippedMonths);
      const postY = countOfficialYearsFromMonths(post.clippedMonths);
      const sc = roundTo3(preY * 0.5 + postY * 0.3);
      formulaSteps.push(`유치원 포함 급식교(23~25.2: ${preY}년×0.5 + 25.3.~: ${postY}년×0.3) = ${sc.toFixed(3)}점`);
      return {
        rawScore: sc,
        eligibleScore: sc,
        countedMonths: totalM,
        countedYears: preY + postY,
        clippedMonths: Math.max(0, totalM - pre.clippedMonths - post.clippedMonths),
        syScores,
        tierLabel,
        formulaSteps,
        cutoffNotes,
      };
    }
    case 'nutrition_dispatch':
      return runMonthly(0.2, '2019-03-01', undefined, '영양 파견 월0.2 시행일(2019.3.1.~)');
    case 'librarian_large':
      return runAnnual(0.5);
    case 'librarian_research_school': {
      const rate = item.tierId === 'other' ? 0.3 : 0.5;
      return runAnnual(rate, '2027-03-01', undefined, '2027 신설 사서 연구학교 시행일(2027.3.1.~)');
    }
    default: {
      const sc = Math.max(0, roundTo3(item.score));
      formulaSteps.push(`입력 점수 ${sc.toFixed(3)}점`);
      return {
        rawScore: sc,
        eligibleScore: sc,
        countedMonths: totalM,
        countedYears: totalY,
        clippedMonths: 0,
        syScores,
        tierLabel,
        formulaSteps,
        cutoffNotes,
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Main Auto-Calculator Engine
// ---------------------------------------------------------------------------

export function calculateTransferBonusPoints(
  role: TeacherRole,
  items: BonusInputItem[],
  context: BonusCalculationContext
): BonusCalculationResult {
  const exceptionsApplied: BonusExceptionLog[] = [];
  const activePairDeductions = new Map<string, number>();
  const activePairNotes = new Map<string, string[]>();
  const activePairStatus = new Map<string, MatrixLiveStatus>();

  const pairKey = (a: BonusCategoryKey, b: BonusCategoryKey) =>
    a < b ? `${a}__${b}` : `${b}__${a}`;

  const recordPairEvent = (
    a: BonusCategoryKey,
    b: BonusCategoryKey,
    status: MatrixLiveStatus,
    deducted: number,
    note: string
  ) => {
    const k = pairKey(a, b);
    const prev = activePairStatus.get(k);
    if (
      status === 'conflict_active' ||
      (status === 'cap_active' && prev !== 'conflict_active') ||
      (status === 'allowed_active' && !prev)
    ) {
      activePairStatus.set(k, status);
    }
    if (deducted > 0) {
      activePairDeductions.set(k, roundTo3((activePairDeductions.get(k) ?? 0) + deducted));
    }
    const list = activePairNotes.get(k) ?? [];
    if (!list.includes(note)) list.push(note);
    activePairNotes.set(k, list);
  };

  // Phase A: Build working items & compute auto raw + date-cutoff clipping
  const working: WorkingItem[] = items.map((item, idx) => {
    const pdf = getBonusPdfEvidence(role, item.key);
    const auto = computeAutoRawForItem(role, item);
    const hasDate = Boolean(
      item.periodStart && item.periodEnd && parseIsoDate(item.periodStart) && parseIsoDate(item.periodEnd) && item.periodEnd >= item.periodStart
    );
    const cutoffDed = roundTo3(Math.max(0, auto.rawScore - auto.eligibleScore));

    const w: WorkingItem = {
      item,
      idx,
      pdf,
      tierLabel: auto.tierLabel,
      rawScore: auto.rawScore,
      eligibleScore: auto.eligibleScore,
      countedMonths: auto.countedMonths,
      countedYears: auto.countedYears,
      clippedMonths: auto.clippedMonths,
      deductedException: cutoffDed,
      deductedOverlap: 0,
      deductedCap: 0,
      formulaSteps: [...auto.formulaSteps],
      exceptionNotes: [...auto.cutoffNotes],
      ineligible: auto.eligibleScore <= 0 && auto.rawScore > 0,
      syScores: auto.syScores,
      undatedBucketScore: auto.syScores.size === 0 ? auto.eligibleScore : 0,
      hasDate,
      activeRemaining() {
        let s = this.undatedBucketScore;
        for (const v of this.syScores.values()) s += v;
        return roundTo3(Math.max(0, s));
      },
    };

    if (cutoffDed > 0) {
      exceptionsApplied.push({
        id: `cutoff-${item.id}`,
        itemId: item.id,
        itemLabel: item.label,
        type: 'cutoff',
        deducted: cutoffDed,
        message: auto.cutoffNotes[0] ?? '인정기간 외 경력이 제외되었습니다.',
        pdf,
      });
    }
    return w;
  });

  const excludeWholeItem = (
    w: WorkingItem,
    bucket: 'exception' | 'overlap' | 'cap',
    logType: BonusExceptionLog['type'],
    reason: string,
    pdfOverride?: BonusPdfEvidence
  ) => {
    const rem = w.activeRemaining();
    if (rem <= 0) return 0;
    w.syScores.clear();
    w.undatedBucketScore = 0;
    if (bucket === 'exception') {
      w.deductedException = roundTo3(w.deductedException + rem);
      w.ineligible = true;
    } else if (bucket === 'overlap') {
      w.deductedOverlap = roundTo3(w.deductedOverlap + rem);
    } else {
      w.deductedCap = roundTo3(w.deductedCap + rem);
    }
    w.exceptionNotes.push(reason);
    exceptionsApplied.push({
      id: `${logType}-${w.item.id}-${exceptionsApplied.length}`,
      itemId: w.item.id,
      itemLabel: w.item.label,
      type: logType,
      deducted: rem,
      message: reason,
      pdf: pdfOverride ?? w.pdf,
    });
    return rem;
  };

  const deductPartialFromItem = (
    w: WorkingItem,
    amount: number,
    bucket: 'overlap' | 'cap',
    logType: BonusExceptionLog['type'],
    reason: string,
    targetSy?: number,
    pdfOverride?: BonusPdfEvidence
  ) => {
    const amt = roundTo3(Math.max(0, amount));
    if (amt <= 0) return 0;
    let actuallyDeducted = 0;
    if (typeof targetSy === 'number' && w.syScores.has(targetSy)) {
      const cur = w.syScores.get(targetSy) ?? 0;
      const take = Math.min(cur, amt);
      if (take > 0) {
        w.syScores.set(targetSy, roundTo3(cur - take));
        actuallyDeducted = roundTo3(take);
      }
    } else {
      let left = amt;
      if (w.undatedBucketScore > 0) {
        const take = Math.min(w.undatedBucketScore, left);
        w.undatedBucketScore = roundTo3(w.undatedBucketScore - take);
        left = roundTo3(left - take);
        actuallyDeducted = roundTo3(actuallyDeducted + take);
      }
      // deduct from latest school years first
      const years = Array.from(w.syScores.keys()).sort((a, b) => b - a);
      for (const y of years) {
        if (left <= 0) break;
        const cur = w.syScores.get(y) ?? 0;
        const take = Math.min(cur, left);
        if (take > 0) {
          w.syScores.set(y, roundTo3(cur - take));
          left = roundTo3(left - take);
          actuallyDeducted = roundTo3(actuallyDeducted + take);
        }
      }
    }
    if (actuallyDeducted <= 0) return 0;
    if (bucket === 'overlap') {
      w.deductedOverlap = roundTo3(w.deductedOverlap + actuallyDeducted);
    } else {
      w.deductedCap = roundTo3(w.deductedCap + actuallyDeducted);
    }
    w.exceptionNotes.push(reason);
    exceptionsApplied.push({
      id: `${logType}-${w.item.id}-${exceptionsApplied.length}`,
      itemId: w.item.id,
      itemLabel: w.item.label,
      type: logType,
      deducted: actuallyDeducted,
      message: reason,
      pdf: pdfOverride ?? w.pdf,
    });
    return actuallyDeducted;
  };

  // Phase B: Eligibility & Exception Exclusions
  const rolePrefOptions = PREFERENTIAL_OPTIONS_BY_ROLE[role] ?? PREFERENTIAL_OPTIONS_BY_ROLE['초등'];
  for (const w of working) {
    if (w.activeRemaining() <= 0) continue;
    const it = w.item;

    if (it.key === 'yeongdo') {
      if (role === '보건' || role === '영양' || role === '사서') {
        excludeWholeItem(w, 'exception', 'exception', `${role} 직급 세부기준에는 영도구 근무 가산점이 없습니다.`);
        continue;
      }
      if (context.scope === '청간') {
        excludeWholeItem(w, 'exception', 'exception', '청간전보 예외: 영도구 근무 가산점은 관내 전보 시에만 적용됩니다.');
        continue;
      }
      if (it.isEduPowerAfterDesignation) {
        excludeWholeItem(w, 'exception', 'exception', '교육력 제고 학교 지정 이후 전입자는 영도구 가산점 부여 대상에서 제외됩니다.');
        continue;
      }
    }

    if (it.receivedPromotionBonus) {
      if (
        it.key === 'head_teacher' ||
        it.key === 'research_school' ||
        it.key === 'new_school_prep' ||
        it.key === 'kinder_opening_prep' ||
        (it.key === 'afterschool_care' && it.tierId === 'afterschool_unpaid')
      ) {
        excludeWholeItem(w, 'exception', 'exception', '승진 관련 가산점 기 부여자는 전보 가산점 중복 부여 불가(제외).');
        continue;
      }
    }

    if (it.key === 'special_crowded_class' && it.isTemporaryContractClass) {
      excludeWholeItem(w, 'exception', 'exception', '과밀학급 예외: 한시적 기간제 교사 배치 학급은 적용 불가(제외).');
      continue;
    }

    if (it.key === 'health_large_school' && it.isHealthTwoPersonDeferred) {
      excludeWholeItem(w, 'exception', 'exception', '보건 32학급/800명↑ 예외: 2인 배치교에서 전보유예 시 적용 제외.');
      continue;
    }

    if (it.key === 'nutrition_modern' && it.modernizationUnder3Months) {
      excludeWholeItem(w, 'exception', 'exception', '급식시설 현대화 예외: 급식개시일 이전 3개월 미만 근무자는 제외.');
      continue;
    }

    if (it.key === 'preferential') {
      if (it.subType && !rolePrefOptions.some((o) => o.id === it.subType)) {
        excludeWholeItem(w, 'exception', 'exception', `'${role}' 직급에 규정되지 않은 전보우대 항목입니다.`);
        continue;
      }
      if (it.subType === 'allowance1') {
        const age = context.ageAsOf20270301;
        const career = context.totalCareerYears;
        if ((typeof career === 'number' && career < 30) || (typeof age === 'number' && age < 55)) {
          excludeWholeItem(
            w,
            'exception',
            'exception',
            `교직수당가산금(1) 요건 미충족(경력 30년↑ & 27.3.1. 만 55세↑ 필요 / 현재 경력 ${career ?? '-'}년, 만 ${age ?? '-'}세).`
          );
          continue;
        }
      }
      if (it.subType === 'elderly_55') {
        const age = context.ageAsOf20270101 ?? context.ageAsOf20270301;
        if (typeof age === 'number' && age < 55) {
          excludeWholeItem(
            w,
            'exception',
            'exception',
            `고령자 전보우대 요건 미충족(2027.1.1. 기준 만 55세 이상 필요 / 현재 만 ${age}세).`
          );
          continue;
        }
      }
    }
  }

  // Phase C-1: Single-choice Mutual Exclusions (최상위 1종 / 택1)
  const keepSingleHighest = (
    list: WorkingItem[],
    reasonPrefix: string,
    maxCap?: number,
    pdfOverride?: BonusPdfEvidence
  ) => {
    const alive = list.filter((w) => w.activeRemaining() > 0);
    if (alive.length === 0) return;
    alive.sort((a, b) => b.activeRemaining() - a.activeRemaining() || a.idx - b.idx);
    const winner = alive[0];
    if (typeof maxCap === 'number' && winner.activeRemaining() > maxCap + 1e-9) {
      deductPartialFromItem(
        winner,
        winner.activeRemaining() - maxCap,
        'cap',
        'cap',
        `${reasonPrefix} 상한(${maxCap.toFixed(1)}점) 초과분 절사`,
        undefined,
        pdfOverride
      );
    }
    for (let i = 1; i < alive.length; i++) {
      excludeWholeItem(
        alive[i],
        'overlap',
        'overlap',
        `${reasonPrefix}: 중복 적용 금지 → 최상위 '${winner.item.label}'(${winner.activeRemaining().toFixed(1)}점) 유지`,
        pdfOverride
      );
    }
  };

  keepSingleHighest(
    working.filter((w) => w.item.key === 'preferential'),
    '전보우대 택1',
    undefined,
    PDF_PREF_FORMS_P51
  );
  const awardMax = role === '영양' || role === '사서' ? 1.0 : 2.0;
  keepSingleHighest(
    working.filter((w) => w.item.key === 'award'),
    '표창 최상위 1종',
    awardMax
  );
  keepSingleHighest(
    working.filter((w) => w.item.key === 'sports'),
    '소년체전 최상위 1종',
    3.0
  );
  keepSingleHighest(
    working.filter((w) => w.item.key === 'health_research_perf'),
    '보건 연구실적 최상위 1종',
    2.0
  );

  // 방과후·돌봄(8호) 내부 중복금지 & 교육복지(11호) 상호 중복금지 (2017.3.1. 이후)
  const afItems = working.filter((w) => w.item.key === 'afterschool_care' && w.activeRemaining() > 0);
  const wfItems = working.filter((w) => w.item.key === 'edu_welfare' && w.activeRemaining() > 0);
  if (afItems.length > 0 && wfItems.length > 0) {
    const afTotal = afItems.reduce((a, b) => a + b.activeRemaining(), 0);
    const wfTotal = wfItems.reduce((a, b) => a + b.activeRemaining(), 0);
    if (wfTotal > afTotal) {
      let ded = 0;
      for (const a of afItems) {
        ded += excludeWholeItem(
          a,
          'overlap',
          'overlap',
          '방과후·돌봄(8호) ↔ 교육복지(11호) 중복 금지: 더 높은 교육복지 유지',
          getBonusPdfEvidence(role, 'edu_welfare')
        );
      }
      recordPairEvent(
        'afterschool_care',
        'edu_welfare',
        'conflict_active',
        ded,
        `중복 충돌 자동 차감(−${roundTo3(ded).toFixed(3)}점): 교육복지(${wfTotal.toFixed(1)}점) 유지`
      );
    } else {
      let ded = 0;
      for (const w of wfItems) {
        ded += excludeWholeItem(
          w,
          'overlap',
          'overlap',
          '방과후·돌봄(8호) ↔ 교육복지(11호) 중복 금지: 더 높은 방과후·돌봄 유지',
          getBonusPdfEvidence(role, 'edu_welfare')
        );
      }
      recordPairEvent(
        'afterschool_care',
        'edu_welfare',
        'conflict_active',
        ded,
        `중복 충돌 자동 차감(−${roundTo3(ded).toFixed(3)}점): 방과후·돌봄(${afTotal.toFixed(1)}점) 유지`
      );
    }
  }

  // 영도구(10호) ↔ 전보유예기간 가산점(7호) 중복 금지
  const ydItems = working.filter((w) => w.item.key === 'yeongdo' && w.activeRemaining() > 0);
  const dfItems = working.filter((w) => w.item.key === 'da_deferred_legacy' && w.activeRemaining() > 0);
  if (ydItems.length > 0 && dfItems.length > 0) {
    const ydSum = ydItems.reduce((a, b) => a + b.activeRemaining(), 0);
    const dfSum = dfItems.reduce((a, b) => a + b.activeRemaining(), 0);
    if (dfSum > ydSum) {
      ydItems.forEach((y) =>
        excludeWholeItem(y, 'overlap', 'overlap', '영도구(10호) ↔ 전보유예기간(7호) 중복 금지: 유예 가산점 유지')
      );
    } else {
      dfItems.forEach((d) =>
        excludeWholeItem(d, 'overlap', 'overlap', '영도구(10호) ↔ 전보유예기간(7호) 중복 금지: 영도구 가산점 유지')
      );
    }
  }

  // Phase C-2: School-Year & Undated Overlap Matrix Resolution
  const resolveForbiddenPair = (
    keyA: BonusCategoryKey,
    keyB: BonusCategoryKey,
    maxSyInclusive: number | null, // null = always forbidden; number = forbidden for sy <= maxSyInclusive
    ruleText: string,
    pdf: BonusPdfEvidence
  ) => {
    const listA = working.filter((w) => w.item.key === keyA && w.activeRemaining() > 0);
    const listB = working.filter((w) => w.item.key === keyB && w.activeRemaining() > 0);
    if (listA.length === 0 || listB.length === 0) return;

    // 1) Collect overlapping school years
    const allYears = new Set<number>();
    for (const a of listA) for (const y of a.syScores.keys()) allYears.add(y);
    for (const b of listB) for (const y of b.syScores.keys()) allYears.add(y);

    for (const sy of Array.from(allYears).sort((x, y) => x - y)) {
      if (maxSyInclusive !== null && sy > maxSyInclusive) continue;
      const aInSy = listA.filter((w) => (w.syScores.get(sy) ?? 0) > 0);
      const bInSy = listB.filter((w) => (w.syScores.get(sy) ?? 0) > 0);
      if (aInSy.length === 0 || bInSy.length === 0) continue;

      const sumA = aInSy.reduce((s, w) => s + (w.syScores.get(sy) ?? 0), 0);
      const sumB = bInSy.reduce((s, w) => s + (w.syScores.get(sy) ?? 0), 0);
      // Keep higher scoring side (tie-break: keep earlier item list)
      const keepA = sumA > sumB || (Math.abs(sumA - sumB) < 1e-9 && aInSy[0].idx < bInSy[0].idx);
      const losers = keepA ? bInSy : aInSy;
      const winnerLabel = keepA ? aInSy[0].item.label : bInSy[0].item.label;
      let ded = 0;
      for (const lw of losers) {
        ded += deductPartialFromItem(
          lw,
          lw.syScores.get(sy) ?? 0,
          'overlap',
          'overlap',
          `${sy}학년도 ${ruleText} → '${winnerLabel}' 유지`,
          sy,
          pdf
        );
      }
      if (ded > 0) {
        recordPairEvent(
          keyA,
          keyB,
          'conflict_active',
          ded,
          `${sy}학년도 중복 차감(−${roundTo3(ded).toFixed(3)}점) · '${winnerLabel}' 유지`
        );
      }
    }

    // 2) If either side has undated active score (and maxSyInclusive === null), resolve conservatively
    if (maxSyInclusive === null) {
      const aUndated = listA.filter((w) => w.undatedBucketScore > 0);
      const bUndated = listB.filter((w) => w.undatedBucketScore > 0);
      if (aUndated.length > 0 && bUndated.length > 0) {
        const sumA = aUndated.reduce((s, w) => s + w.undatedBucketScore, 0);
        const sumB = bUndated.reduce((s, w) => s + w.undatedBucketScore, 0);
        const keepA = sumA > sumB || (Math.abs(sumA - sumB) < 1e-9 && aUndated[0].idx < bUndated[0].idx);
        const losers = keepA ? bUndated : aUndated;
        const winnerLabel = keepA ? aUndated[0].item.label : bUndated[0].item.label;
        let ded = 0;
        for (const lw of losers) {
          ded += deductPartialFromItem(
            lw,
            lw.undatedBucketScore,
            'overlap',
            'overlap',
            `${ruleText} → '${winnerLabel}' 유지`,
            undefined,
            pdf
          );
        }
        if (ded > 0) {
          recordPairEvent(
            keyA,
            keyB,
            'conflict_active',
            ded,
            `중복 차감(−${roundTo3(ded).toFixed(3)}점) · '${winnerLabel}' 유지`
          );
        }
      }
    }
  };

  if (role === '유치원' || role === '유치원특수') {
    resolveForbiddenPair(
      'kinder_single_center',
      'kinder_dispatch',
      null,
      '단설유치원↔시교육청 파견 중복 불가',
      getBonusPdfEvidence(role, 'kinder_dispatch')
    );
    resolveForbiddenPair(
      'head_teacher',
      'kinder_new_school',
      null,
      '유치원 보직교사↔신설유치원 중복 불가',
      getBonusPdfEvidence(role, 'head_teacher')
    );
    resolveForbiddenPair(
      'head_teacher',
      'kinder_opening_prep',
      null,
      '유치원 보직교사↔개원추진위원 중복 불가',
      getBonusPdfEvidence(role, 'head_teacher')
    );
    if (role === '유치원') {
      resolveForbiddenPair(
        'head_teacher',
        'kinder_single_center',
        2021,
        '보직교사↔단설유치원(2018.3~2022.2) 중복 불가',
        getBonusPdfEvidence(role, 'head_teacher')
      );

      // Conditional annual 2.0 cap for 2022+ (single center + head teacher)
      const singleList = working.filter((w) => w.item.key === 'kinder_single_center' && w.activeRemaining() > 0);
      const headList = working.filter((w) => w.item.key === 'head_teacher' && w.activeRemaining() > 0);
      const sySet = new Set<number>();
      for (const s of singleList) for (const y of s.syScores.keys()) if (y >= 2022) sySet.add(y);
      for (const sy of Array.from(sySet).sort((x, y) => x - y)) {
        const sIn = singleList.filter((w) => (w.syScores.get(sy) ?? 0) > 0);
        const hIn = headList.filter((w) => (w.syScores.get(sy) ?? 0) > 0);
        if (sIn.length === 0 || hIn.length === 0) continue;
        const tot =
          sIn.reduce((a, w) => a + (w.syScores.get(sy) ?? 0), 0) +
          hIn.reduce((a, w) => a + (w.syScores.get(sy) ?? 0), 0);
        if (tot > 2.0 + 1e-9) {
          let excess = roundTo3(tot - 2.0);
          let ded = 0;
          for (const hw of [...hIn, ...sIn]) {
            if (excess <= 0) break;
            const take = deductPartialFromItem(
              hw,
              excess,
              'cap',
              'annual_cap',
              `${sy}학년도 단설유치원+보직교사 연 2.0점 상한 적용(합 ${tot.toFixed(1)} → 2.0점)`,
              sy,
              getBonusPdfEvidence(role, 'head_teacher')
            );
            ded = roundTo3(ded + take);
            excess = roundTo3(excess - take);
          }
          recordPairEvent(
            'kinder_single_center',
            'head_teacher',
            'cap_active',
            ded,
            `${sy}학년도 연 2.0점 상한 절사(−${ded.toFixed(3)}점)`
          );
        } else {
          recordPairEvent(
            'kinder_single_center',
            'head_teacher',
            'allowed_active',
            0,
            `${sy}학년도 합계 ${tot.toFixed(1)}점 (연 2.0점 상한 이내 동시 적용)`
          );
        }
      }
    }

    // Explicitly log 2027 allowed overlap: kinder_new_school + kinder_opening_prep
    const kn = working.filter((w) => w.item.key === 'kinder_new_school' && w.activeRemaining() > 0);
    const ko = working.filter((w) => w.item.key === 'kinder_opening_prep' && w.activeRemaining() > 0);
    if (kn.length > 0 && ko.length > 0) {
      const note = '[2027 개정] 신설유치원 근무경력과 개원업무 추진위원 중복 적용 허용';
      recordPairEvent('kinder_new_school', 'kinder_opening_prep', 'allowed_active', 0, note);
      exceptionsApplied.push({
        id: 'kinder-new-open-allowed',
        itemId: ko[0].item.id,
        itemLabel: ko[0].item.label,
        type: 'allowed_overlap',
        deducted: 0,
        message: note,
        pdf: getBonusPdfEvidence(role, 'kinder_opening_prep'),
      });
    }
  } else if (role === '초등' || role === '수석' || role === '전문상담' || role === '특수') {
    // Forbidden pairs (exact order: resolve head×violence, head×bus, subject/excellent conflicts first!)
    resolveForbiddenPair('subject_teacher', 'excellent_edu_legacy', null, '교과전담↔교육활동우수 중복 불가', PDF_MATRIX_FORMS_P48);
    resolveForbiddenPair('subject_teacher', 'head_teacher', null, '교과전담↔보직교사 중복 불가', PDF_MATRIX_FORMS_P48);
    if (role !== '특수') {
      resolveForbiddenPair('subject_teacher', 'school_violence', null, '교과전담↔학폭담당 중복 불가', PDF_MATRIX_FORMS_P48);
    }
    resolveForbiddenPair('excellent_edu_legacy', 'grade6_homeroom', null, '교육활동우수↔6학년 담임 중복 불가', PDF_MATRIX_FORMS_P48);
    resolveForbiddenPair('excellent_edu_legacy', 'head_teacher', null, '교육활동우수↔보직교사 중복 불가', PDF_MATRIX_FORMS_P48);
    resolveForbiddenPair('excellent_edu_legacy', 'school_violence', null, '교육활동우수↔학폭담당 중복 불가', PDF_MATRIX_FORMS_P48);
    resolveForbiddenPair('head_teacher', 'school_violence', null, '보직교사(16호)↔학폭담당(17호) 중복 불가', PDF_EXAMPLE_FORMS_P52);
    resolveForbiddenPair('head_teacher', 'school_bus', null, '[2027 신설] 통학차량 담당(21호)↔보직교사(16호) 중복 불가', getBonusPdfEvidence(role, 'school_bus'));

    // Period-conditional forbidden overlaps
    resolveForbiddenPair('grade6_homeroom', 'head_teacher', 2019, '6학년 담임↔보직교사(2018.3~2020.2) 중복 불가', PDF_MATRIX_FORMS_P48);
    resolveForbiddenPair('grade6_homeroom', 'school_violence', 2022, '6학년 담임↔학폭담당(2019.3~2023.2) 중복 불가', PDF_MATRIX_FORMS_P48);

    // Annual 2.0-point cap for {grade6_homeroom, grade1_homeroom} + {head_teacher, school_violence}
    const hmKeys: BonusCategoryKey[] = ['grade6_homeroom', 'grade1_homeroom'];
    const dutyKeys: BonusCategoryKey[] = ['head_teacher', 'school_violence'];
    const allYears = new Set<number>();
    for (const w of working) {
      if (w.activeRemaining() > 0 && (hmKeys.includes(w.item.key) || dutyKeys.includes(w.item.key))) {
        for (const y of w.syScores.keys()) allYears.add(y);
      }
    }
    for (const sy of Array.from(allYears).sort((x, y) => x - y)) {
      const hmIn = working.filter((w) => hmKeys.includes(w.item.key) && (w.syScores.get(sy) ?? 0) > 0);
      const dutyIn = working.filter((w) => dutyKeys.includes(w.item.key) && (w.syScores.get(sy) ?? 0) > 0);
      if (hmIn.length === 0 || dutyIn.length === 0) continue;

      const sumHm = hmIn.reduce((a, w) => a + (w.syScores.get(sy) ?? 0), 0);
      const sumDuty = dutyIn.reduce((a, w) => a + (w.syScores.get(sy) ?? 0), 0);
      const combined = roundTo3(sumHm + sumDuty);
      if (combined > 2.0 + 1e-9) {
        let excess = roundTo3(combined - 2.0);
        let ded = 0;
        // Deduct from duty item first (or homeroom if still excess) so total for the year = 2.000
        for (const w of [...dutyIn, ...hmIn]) {
          if (excess <= 0) break;
          const take = deductPartialFromItem(
            w,
            excess,
            'cap',
            'annual_cap',
            `${sy}학년도 담임+보직/학폭 연 2.0점 상한 적용(합 ${combined.toFixed(1)} → 2.0점)`,
            sy,
            PDF_CAP_FORMS_P49
          );
          ded = roundTo3(ded + take);
          excess = roundTo3(excess - take);
        }
        for (const h of hmIn) {
          for (const d of dutyIn) {
            recordPairEvent(
              h.item.key,
              d.item.key,
              'cap_active',
              ded,
              `${sy}학년도 합산 ${combined.toFixed(1)}점 → 연 2.0점 상한 적용(−${ded.toFixed(3)}점)`
            );
          }
        }
      } else {
        for (const h of hmIn) {
          for (const d of dutyIn) {
            recordPairEvent(
              h.item.key,
              d.item.key,
              'allowed_active',
              0,
              `${sy}학년도 합산 ${combined.toFixed(1)}점 (연 2.0점 상한 이내 동시 적용)`
            );
          }
        }
      }
    }

    // Track allowed active overlaps for school_bus × non-head & grade6 × grade1
    const markAllowedIfBothActive = (a: BonusCategoryKey, b: BonusCategoryKey, note: string) => {
      const aAct = working.some((w) => w.item.key === a && w.activeRemaining() > 0);
      const bAct = working.some((w) => w.item.key === b && w.activeRemaining() > 0);
      if (aAct && bAct && !activePairStatus.has(pairKey(a, b))) {
        recordPairEvent(a, b, 'allowed_active', 0, note);
      }
    };
    markAllowedIfBothActive('grade6_homeroom', 'school_bus', '6학년 담임과 통학차량 담당 동시 적용 가능');
    markAllowedIfBothActive('grade1_homeroom', 'school_bus', '1학년 담임과 통학차량 담당 동시 적용 가능');
    markAllowedIfBothActive('school_violence', 'school_bus', '학폭담당과 통학차량 담당 동시 적용 가능');
  }

  // Phase D: Category & Combined Caps
  const applyGroupCap = (
    keys: BonusCategoryKey[],
    maxCap: number,
    capLabel: string,
    pdfOverride?: BonusPdfEvidence
  ) => {
    const group = working.filter((w) => keys.includes(w.item.key) && w.activeRemaining() > 0);
    const total = roundTo3(group.reduce((a, w) => a + w.activeRemaining(), 0));
    if (total <= maxCap + 1e-9) return 0;

    let excess = roundTo3(total - maxCap);
    let totalDed = 0;
    // Deduct from last entered items first
    for (let i = group.length - 1; i >= 0 && excess > 0; i--) {
      const w = group[i];
      const rem = w.activeRemaining();
      const take = deductPartialFromItem(
        w,
        Math.min(rem, excess),
        'cap',
        'cap',
        `${capLabel} 상한(${maxCap.toFixed(1)}점) 초과분 절사`,
        undefined,
        pdfOverride
      );
      totalDed = roundTo3(totalDed + take);
      excess = roundTo3(excess - take);
    }
    return totalDed;
  };

  // Combined 6th + 1st homeroom cap = 3.0 (초등, 특수, 수석, 전문상담)
  if (role === '초등' || role === '특수' || role === '수석' || role === '전문상담') {
    const g6g1Ded = applyGroupCap(
      ['grade6_homeroom', 'grade1_homeroom'],
      3.0,
      '1·6학년 담임 합산',
      getBonusPdfEvidence(role, 'grade1_homeroom')
    );
    if (g6g1Ded > 0) {
      recordPairEvent(
        'grade6_homeroom',
        'grade1_homeroom',
        'cap_active',
        g6g1Ded,
        `14호+20호 합산 3.0점 상한 절사(−${g6g1Ded.toFixed(3)}점)`
      );
    } else if (
      working.some((w) => w.item.key === 'grade6_homeroom' && w.activeRemaining() > 0) &&
      working.some((w) => w.item.key === 'grade1_homeroom' && w.activeRemaining() > 0)
    ) {
      recordPairEvent('grade6_homeroom', 'grade1_homeroom', 'allowed_active', 0, '14호+20호 합산 3.0점 이내 동시 적용');
    }
  }

  // 교과전담 기간별 상한: 2022.3.1.~2024.2.29. 합계 2.0점, 전체 3.0점
  const subjRecentItems = working.filter(
    (w) => w.item.key === 'subject_teacher' && w.activeRemaining() > 0 && w.item.periodStart && w.item.periodStart >= '2022-03-01'
  );
  if (subjRecentItems.length > 0) {
    const rSum = roundTo3(subjRecentItems.reduce((a, w) => a + w.activeRemaining(), 0));
    if (rSum > 2.0 + 1e-9) {
      let ex = roundTo3(rSum - 2.0);
      for (let i = subjRecentItems.length - 1; i >= 0 && ex > 0; i--) {
        const take = deductPartialFromItem(
          subjRecentItems[i],
          ex,
          'cap',
          'cap',
          '2022.3.1.~2024.2.29. 교과전담 상한(2.0점) 초과분 절사'
        );
        ex = roundTo3(ex - take);
      }
    }
  }
  applyGroupCap(['subject_teacher'], 3.0, '교과전담');
  applyGroupCap(['dispatch_relief'], 3.0, '보결·파견 경력');
  applyGroupCap(['afterschool_care'], 3.0, '방과후·돌봄 유공');
  applyGroupCap(['edu_welfare'], 3.0, '교육복지우선지원사업');
  applyGroupCap(['research_school'], 3.0, '연구학교 운영 유공');
  applyGroupCap(['excellent_edu_legacy'], 3.0, '교육활동 우수교사');
  applyGroupCap(['head_teacher'], 3.0, '보직교사 경력');
  applyGroupCap(['school_violence'], 3.0, '학교폭력업무담당');
  applyGroupCap(['school_bus'], 3.0, '통학차량 업무담당');
  applyGroupCap(['new_school_prep'], 1.0, '신설학교 개교위원');
  applyGroupCap(['proactive_admin'], 1.0, '적극행정 우수공무원');
  applyGroupCap(['merged_school'], 1.0, '통합학교 업무담당(최초 1년)');
  applyGroupCap(['special_edu_career'], 3.0, '특수학교·학급·순회 경력');
  applyGroupCap(
    ['special_crowded_class'],
    role === '유치원특수' ? 2.0 : 3.0,
    `${role} 과밀학급 담임`
  );
  applyGroupCap(['kinder_new_school'], 2.0, '신설유치원 근무경력');
  applyGroupCap(['kinder_opening_prep'], 1.0, '신설유치원 개원추진위원');
  applyGroupCap(['kinder_class_reduction'], 2.0, '학급감축 전보대상자');
  // 유치원 통합학급: 특수학급 유 1.0 / 무 1.2
  const inclItems = working.filter((w) => w.item.key === 'kinder_inclusive' && w.activeRemaining() > 0);
  if (inclItems.length > 0) {
    const inclCap = inclItems.every((w) => w.item.tierId === 'with_special') ? 1.0 : 1.2;
    applyGroupCap(['kinder_inclusive'], inclCap, '유치원 통합학급 담임');
  }
  applyGroupCap(['health_dual_school'], 3.0, '보건 2개교 겸임');
  applyGroupCap(['health_research_spec'], 3.0, '보건 연구·선도·흡연예방');
  applyGroupCap(['health_society'], 2.0, '보건(성)교육연구회');
  applyGroupCap(['health_new_school'], 0.5, '보건 신설학교(최초 1년)');
  applyGroupCap(['nutrition_new_facility'], 2.0, '급식시설 신설학교');
  applyGroupCap(['nutrition_modern'], 1.0, '급식시설 현대화');
  applyGroupCap(['nutrition_direct_switch'], 1.0, '급식시설 직영전환');
  applyGroupCap(['librarian_research_school'], 1.0, '사서 연구학교 근무경력');
  applyGroupCap(['librarian_reading_env'], 1.0, '독서환경개선사업');
  applyGroupCap(['librarian_new_school'], 1.0, '사서 신설학교(최초 1년)');

  // Phase E: Final Breakdowns & Totals
  const itemBreakdowns: BonusItemBreakdown[] = working.map((w) => {
    const appliedScore = w.activeRemaining();
    let status: BonusItemStatus = 'applied';
    if (w.ineligible && appliedScore === 0) {
      status = 'ineligible';
    } else if (appliedScore === 0 && w.deductedOverlap > 0) {
      status = 'excluded_overlap';
    } else if (w.deductedOverlap > 0) {
      status = 'partial_overlap';
    } else if (w.deductedCap > 0) {
      status = 'capped';
    } else if (w.deductedException > 0 && appliedScore === 0) {
      status = 'ineligible';
    } else if (w.deductedException > 0) {
      status = 'capped';
    }

    const schoolYearApplied: Record<number, number> = {};
    for (const [sy, v] of w.syScores.entries()) {
      if (v > 0) schoolYearApplied[sy] = roundTo3(v);
    }

    return {
      id: w.item.id,
      key: w.item.key,
      label: w.item.label,
      tierLabel: w.tierLabel,
      rawScore: roundTo3(w.rawScore),
      eligibleScore: roundTo3(w.eligibleScore),
      appliedScore: roundTo3(appliedScore),
      deductedException: roundTo3(w.deductedException),
      deductedOverlap: roundTo3(w.deductedOverlap),
      deductedCap: roundTo3(w.deductedCap),
      status,
      countedMonths: w.countedMonths,
      countedYears: w.countedYears,
      clippedMonths: w.clippedMonths,
      formulaText: w.formulaSteps.join(' → '),
      exceptionNotes: w.exceptionNotes,
      pdf: w.pdf,
      schoolYearApplied: Object.keys(schoolYearApplied).length > 0 ? schoolYearApplied : undefined,
    };
  });

  const rawTotal = roundTo3(itemBreakdowns.reduce((a, b) => a + b.rawScore, 0));
  const deductedException = roundTo3(itemBreakdowns.reduce((a, b) => a + b.deductedException, 0));
  const deductedOverlap = roundTo3(itemBreakdowns.reduce((a, b) => a + b.deductedOverlap, 0));
  const deductedCap = roundTo3(itemBreakdowns.reduce((a, b) => a + b.deductedCap, 0));
  const finalScore = roundTo3(itemBreakdowns.reduce((a, b) => a + b.appliedScore, 0));

  // Build Interactive Matrix
  const matrix = buildBonusMatrix(
    role,
    context.scope,
    itemBreakdowns,
    activePairStatus,
    activePairDeductions,
    activePairNotes
  );

  return {
    role,
    scope: context.scope,
    rawTotal,
    deductedException,
    deductedOverlap,
    deductedCap,
    finalScore,
    itemBreakdowns,
    exceptionsApplied,
    matrix,
  };
}

// ---------------------------------------------------------------------------
// Matrix Builder (Grid for 초등·특수·유치원·유특 / Checklist for 보건·영양·사서)
// ---------------------------------------------------------------------------

function buildBonusMatrix(
  role: TeacherRole,
  scope: TransferScope,
  breakdowns: BonusItemBreakdown[],
  activePairStatus: Map<string, MatrixLiveStatus>,
  activePairDeductions: Map<string, number>,
  activePairNotes: Map<string, string[]>
): BonusMatrixData {
  const pairKey = (a: BonusCategoryKey, b: BonusCategoryKey) =>
    a < b ? `${a}__${b}` : `${b}__${a}`;

  const activeKeys = new Set(breakdowns.map((b) => b.key));
  const byKey = (k: BonusCategoryKey) => breakdowns.filter((b) => b.key === k);

  // Exception summary cards (common across roles)
  const prefItems = byKey('preferential');
  const awardItems = byKey('award');
  const ydItems = byKey('yeongdo');

  const exceptionCards: BonusMatrixData['exceptionCards'] = [
    {
      id: 'exc-pref',
      title: '전보우대 택1 (중복 금지)',
      rule: '2종 이상 입력 시 최고 배점 1종만 반영, 나머지는 자동 제외',
      liveStatus:
        prefItems.length === 0
          ? 'none'
          : prefItems.some((p) => p.status === 'excluded_overlap')
          ? 'conflict'
          : prefItems.some((p) => p.status === 'ineligible')
          ? 'excluded'
          : 'ok',
      liveNote:
        prefItems.length === 0
          ? '입력 없음'
          : prefItems.some((p) => p.status === 'excluded_overlap')
          ? `중복 ${prefItems.length}건 감지 → 최고 ${prefItems.reduce((a, b) => Math.max(a, b.appliedScore), 0).toFixed(1)}점만 반영`
          : prefItems.some((p) => p.status === 'ineligible')
          ? '연령/경력 요건 미충족 제외됨'
          : `${prefItems[0].appliedScore.toFixed(1)}점 정상 반영`,
      pdf: getBonusPdfEvidence(role, 'preferential'),
    },
    {
      id: 'exc-award',
      title: `표창 최상위 1종 (상한 ${role === '영양' || role === '사서' ? '1.0' : '2.0'}점)`,
      rule: '현임교 근무기간 중 최상위 표창 1건만 반영',
      liveStatus:
        awardItems.length === 0
          ? 'none'
          : awardItems.some((a) => a.status === 'excluded_overlap' || a.status === 'capped')
          ? 'conflict'
          : 'ok',
      liveNote:
        awardItems.length === 0
          ? '입력 없음'
          : `총 ${awardItems.length}건 입력 → ${awardItems.reduce((a, b) => a + b.appliedScore, 0).toFixed(1)}점 반영`,
      pdf: getBonusPdfEvidence(role, 'award'),
    },
  ];

  if (role !== '보건' && role !== '영양' && role !== '사서') {
    exceptionCards.push({
      id: 'exc-yeongdo',
      title: '서부 영도구 근무경력 (관내 한정)',
      rule: '연 0.5점 · 관내전보만 인정 · 청간/교육력제고 지정후 전입/유예가산점 중복 제외',
      liveStatus:
        ydItems.length === 0
          ? 'none'
          : ydItems.some((y) => y.appliedScore === 0)
          ? 'excluded'
          : 'ok',
      liveNote:
        ydItems.length === 0
          ? scope === '청간'
            ? '현재 청간전보 (적용 불가)'
            : '입력 없음'
          : ydItems.some((y) => y.appliedScore === 0)
          ? ydItems.map((y) => y.exceptionNotes[0]).filter(Boolean)[0] ?? '예외 제외됨'
          : `${ydItems.reduce((a, b) => a + b.appliedScore, 0).toFixed(1)}점 정상 반영`,
      pdf: getBonusPdfEvidence(role, 'yeongdo'),
    });
  }

  // Checklist Matrix mode for 보건 / 영양 / 사서
  if (role === '보건' || role === '영양' || role === '사서') {
    const checklistDefs: Record<'보건' | '영양' | '사서', { key: BonusCategoryKey; label: string; rateAndCap: string; exceptionRule: string }[]> = {
      보건: [
        { key: 'health_dual_school', label: '1) 2개교 겸임 근무', rateAndCap: '연 1.0점 · 상한 3.0', exceptionRule: '분교 순회 포함' },
        { key: 'award', label: '2) 표창', rateAndCap: '2.0 / 1.0점 · 최상위 1종', exceptionRule: '현임교 근무 중 취득' },
        { key: 'health_research_perf', label: '3) 연구실적', rateAndCap: '전국 2·1 / 시도 1 · 최상위 1종', exceptionRule: '박사2·석사1 포함' },
        { key: 'health_research_spec', label: '4) 보건·일반 연구학교', rateAndCap: '연 1.0 / 그외 0.5 · 상한 3.0', exceptionRule: '교대부설초 26.3.~ 연1' },
        { key: 'health_large_school', label: '5) 32학급↑ / 800명↑', rateAndCap: '25.3.~ 연 0.5점', exceptionRule: '2인 배치교 유예 시 제외' },
        { key: 'preferential', label: '6) 전보우대 6종', rateAndCap: '0.5~1.5점 · 택1', exceptionRule: '고령자 만55세↑(27.1.1. 기준)' },
        { key: 'health_infectious', label: '7) 감염병관리체계 보고교', rateAndCap: '연 1.0점', exceptionRule: '17.3.1.~23.2.28. 취득분만' },
        { key: 'excellent_edu_legacy', label: '8) 교육활동 우수교사', rateAndCap: '연 1.0점 · 상한 3.0', exceptionRule: '19.3.1. 이전 취득분만' },
        { key: 'health_society', label: '9) 보건(성)교육연구회', rateAndCap: '22.3.~ 연 1.0점 · 상한 2.0', exceptionRule: '-' },
        { key: 'proactive_admin', label: '10) 적극행정 우수', rateAndCap: '1.0점', exceptionRule: '최우수·우수 선택자' },
        { key: 'health_new_school', label: '11) 신설학교 근무', rateAndCap: '최초 1년 0.5점', exceptionRule: '23.3.1. 이후 전입자' },
      ],
      영양: [
        { key: 'award', label: '1) 표창', rateAndCap: '1.0 / 0.5점 · 최상위 1종', exceptionRule: '23.3.1. 이후 적용' },
        { key: 'research_school', label: '2) 급식관련 연구학교', rateAndCap: '연 1.0점', exceptionRule: '승진가산점 미부여' },
        { key: 'nutrition_new_facility', label: '2) 급식시설 신설학교', rateAndCap: '23.3.~ 2.0 / 이전 1.0', exceptionRule: '-' },
        { key: 'nutrition_modern', label: '2) 급식시설 현대화', rateAndCap: '1.0점', exceptionRule: '개시일 전 3개월↑ 근무 필수' },
        { key: 'nutrition_shared', label: '2) 공동급식교', rateAndCap: '연 0.5점', exceptionRule: '공동관리교 포함' },
        { key: 'nutrition_2_3_meals', label: '2) 2·3식 급식학교', rateAndCap: '연 2.0 / 2인교 연 1.0', exceptionRule: '23.3.~ 2인교 기준' },
        { key: 'nutrition_direct_switch', label: '2) 직영전환 학교', rateAndCap: '1.0점', exceptionRule: '-' },
        { key: 'nutrition_kinder_incl', label: '2) 유치원 포함 급식교', rateAndCap: '25.3.~ 연 0.3점', exceptionRule: '23~25.2 연 0.5점' },
        { key: 'preferential', label: '3) 전보우대 3종', rateAndCap: '0.5~1.0점 · 택1', exceptionRule: '노부모0.5·장애가족1·3자녀1' },
        { key: 'nutrition_dispatch', label: '4) 시교육청 파견', rateAndCap: '19.3.~ 월 0.2점', exceptionRule: '-' },
        { key: 'proactive_admin', label: '5) 적극행정 우수', rateAndCap: '1.0점', exceptionRule: '최우수·우수 선택자' },
      ],
      사서: [
        { key: 'award', label: '1) 표창', rateAndCap: '1.0 / 0.5점 · 최상위 1종', exceptionRule: '26.3.1. 이후 적용' },
        { key: 'librarian_large', label: '2) 40학급↑ / 1,000명↑', rateAndCap: '연 0.5점', exceptionRule: '-' },
        { key: 'librarian_reading_env', label: '2) 독서환경개선사업', rateAndCap: '1.0점', exceptionRule: '-' },
        { key: 'librarian_new_school', label: '2) 신설학교 근무', rateAndCap: '최초 1년 1.0점', exceptionRule: '-' },
        { key: 'librarian_research_school', label: '2) [2027신설] 연구학교', rateAndCap: '독서0.5/그외0.3 · 상한 1.0', exceptionRule: '27.3.1. 이후 근무자부터' },
        { key: 'preferential', label: '3) 전보우대 4종', rateAndCap: '0.5~1.0점 · 택1', exceptionRule: '고령자 만55세↑(27.1.1. 기준)' },
        { key: 'proactive_admin', label: '4) 적극행정 우수', rateAndCap: '1.0점', exceptionRule: '최우수·우수 선택자' },
      ],
    };

    const checklistRows: BonusChecklistRow[] = checklistDefs[role].map((def) => {
      const hits = byKey(def.key);
      const rawScore = roundTo3(hits.reduce((a, b) => a + b.rawScore, 0));
      const appliedScore = roundTo3(hits.reduce((a, b) => a + b.appliedScore, 0));
      const deductedTotal = roundTo3(Math.max(0, rawScore - appliedScore));
      let liveStatus: 'none' | BonusItemStatus = 'none';
      if (hits.length > 0) {
        if (hits.some((h) => h.status === 'ineligible')) liveStatus = 'ineligible';
        else if (hits.some((h) => h.status === 'excluded_overlap')) liveStatus = 'excluded_overlap';
        else if (hits.some((h) => h.status === 'partial_overlap')) liveStatus = 'partial_overlap';
        else if (hits.some((h) => h.status === 'capped')) liveStatus = 'capped';
        else liveStatus = 'applied';
      }
      return {
        ...def,
        liveStatus,
        rawScore,
        appliedScore,
        deductedTotal,
        pdf: getBonusPdfEvidence(role, def.key),
      };
    });

    const matrixPdf = getBonusPdfEvidence(role, 'award');
    return {
      mode: 'checklist',
      title: `${role} 가산점 상한·예외·택1 판정 매트릭스`,
      subtitle: `${matrixPdf.articleRef} — 입력된 항목의 상한 절사·예외 제외·택1 판정 상태를 실시간으로 표시합니다.`,
      matrixPdf,
      axes: [],
      cells: {},
      checklistRows,
      exceptionCards,
    };
  }

  // Interactive Grid Matrix for 초등·수석·전문상담 / 특수 / 유치원·유치원특수
  const gridDefs: BonusMatrixAxisItem[] =
    role === '유치원' || role === '유치원특수'
      ? [
          { key: 'kinder_single_center', shortLabel: '단설유치원', fullLabel: '단설유치원 근무경력', active: activeKeys.has('kinder_single_center') },
          { key: 'kinder_dispatch', shortLabel: '교육청파견', fullLabel: '시교육청 파견 근무경력', active: activeKeys.has('kinder_dispatch') },
          { key: 'kinder_new_school', shortLabel: '신설유치원', fullLabel: '신설유치원 근무경력', active: activeKeys.has('kinder_new_school') },
          { key: 'kinder_opening_prep', shortLabel: '개원추진', fullLabel: '신설유치원 개원업무 추진위원', active: activeKeys.has('kinder_opening_prep') },
          { key: 'head_teacher', shortLabel: '보직교사', fullLabel: '보직교사 경력', active: activeKeys.has('head_teacher') },
        ]
      : role === '특수'
      ? [
          { key: 'subject_teacher', shortLabel: '3) 교과전담', fullLabel: '3) 특수학교 교과전담', active: activeKeys.has('subject_teacher') },
          { key: 'afterschool_care', shortLabel: '5) 방과후', fullLabel: '5) 방과후·돌봄 유공', active: activeKeys.has('afterschool_care') },
          { key: 'edu_welfare', shortLabel: '7) 교육복지', fullLabel: '7) 교육복지우선지원', active: activeKeys.has('edu_welfare') },
          { key: 'grade6_homeroom', shortLabel: '9) 6학년', fullLabel: '9) 특수학교 6학년 담임', active: activeKeys.has('grade6_homeroom') },
          { key: 'excellent_edu_legacy', shortLabel: '10) 우수교사', fullLabel: '10) 교육활동 우수(19.3이전)', active: activeKeys.has('excellent_edu_legacy') },
          { key: 'head_teacher', shortLabel: '11) 보직', fullLabel: '11) 보직교사 경력', active: activeKeys.has('head_teacher') },
          { key: 'school_violence', shortLabel: '12) 학폭', fullLabel: '12) 학교폭력업무담당', active: activeKeys.has('school_violence') },
          { key: 'grade1_homeroom', shortLabel: '16) 1학년', fullLabel: '16) 특수학교 1학년 담임', active: activeKeys.has('grade1_homeroom') },
        ]
      : [
          { key: 'subject_teacher', shortLabel: '4) 교과전담', fullLabel: '4) 교과전담교사', active: activeKeys.has('subject_teacher') },
          { key: 'afterschool_care', shortLabel: '8) 방과후', fullLabel: '8) 방과후·돌봄 유공', active: activeKeys.has('afterschool_care') },
          { key: 'edu_welfare', shortLabel: '11) 교육복지', fullLabel: '11) 교육복지우선지원', active: activeKeys.has('edu_welfare') },
          { key: 'grade6_homeroom', shortLabel: '14) 6학년', fullLabel: '14) 6학년 담임', active: activeKeys.has('grade6_homeroom') },
          { key: 'excellent_edu_legacy', shortLabel: '15) 우수교사', fullLabel: '15) 교육활동 우수(19.3이전)', active: activeKeys.has('excellent_edu_legacy') },
          { key: 'head_teacher', shortLabel: '16) 보직', fullLabel: '16) 보직교사 경력', active: activeKeys.has('head_teacher') },
          { key: 'school_violence', shortLabel: '17) 학폭', fullLabel: '17) 학교폭력업무담당', active: activeKeys.has('school_violence') },
          { key: 'grade1_homeroom', shortLabel: '20) 1학년', fullLabel: '20) 1학년 담임(25.3~)', active: activeKeys.has('grade1_homeroom') },
          { key: 'school_bus', shortLabel: '21) 통학차량', fullLabel: '21) 통학차량 담당(27.3~)', active: activeKeys.has('school_bus') },
        ];

  const cells: Record<string, Record<string, BonusMatrixCell>> = {};
  for (const r of gridDefs) {
    cells[r.key] = {};
    for (const c of gridDefs) {
      const rule = getPairRule(role, r.key, c.key);
      const pk = pairKey(r.key, c.key);
      const liveStatus = r.key === c.key ? 'none' : activePairStatus.get(pk) ?? 'none';
      const deductedTotal = r.key === c.key ? 0 : activePairDeductions.get(pk) ?? 0;
      const noteList = activePairNotes.get(pk) ?? [];
      cells[r.key][c.key] = {
        rowKey: r.key,
        colKey: c.key,
        ruleKind: rule.kind,
        liveStatus,
        badgeText: rule.badge,
        summary: rule.summary,
        activeDetail: noteList.length > 0 ? noteList.join(' / ') : undefined,
        deductedTotal,
        pdf: rule.pdf,
      };
    }
  }

  const isKinder = role === '유치원' || role === '유치원특수';
  return {
    mode: 'grid',
    title: isKinder
      ? `${role} 가산점 중복·예외 판정 매트릭스 (5×5)`
      : role === '특수'
      ? '특수교사 가산점 중복·상한 판정 매트릭스 (8×8)'
      : `${role} 가산점 중복·상한 판정 매트릭스 (9×9)`,
    subtitle: isKinder
      ? '인사관리세부기준 제18조/제33조 기준 — 셀을 클릭하면 근거 조문과 공식 PDF 원문을 바로 확인합니다.'
      : '전보서류작성요령 인쇄 p.44·48 / 세부기준 제9조 기준 — 입력 항목 간 충돌·연 2점 상한·동시적용 상태를 실시간 표시합니다.',
    matrixPdf: isKinder ? getBonusPdfEvidence(role, 'head_teacher') : PDF_MATRIX_FORMS_P48,
    axes: gridDefs,
    cells,
    checklistRows: [],
    exceptionCards,
  };
}

// ---------------------------------------------------------------------------
// Copyable Anonymized Calculation Evidence Report
// ---------------------------------------------------------------------------

export function formatBonusEvidenceReport(result: BonusCalculationResult): string {
  const lines: string[] = [
    `[2027학년도 전보내신서 가산점 자동계산 산출 근거서 (비식별)]`,
    `직급: ${result.role} / 전보범위: ${result.scope}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `• 원점수 합계: ${result.rawTotal.toFixed(3)}점`,
    `• 중복 차감: −${result.deductedOverlap.toFixed(3)}점`,
    `• 상한 절사: −${result.deductedCap.toFixed(3)}점`,
    `• 예외·기간 제외: −${result.deductedException.toFixed(3)}점`,
    `▶ 최종 전보내신서 반영 가산점: ${result.finalScore.toFixed(3)}점`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    ``,
    `[항목별 산출 내역 및 공식 PDF 근거]`,
  ];

  const statusText: Record<BonusItemStatus, string> = {
    applied: '적용',
    capped: '상한 절사',
    partial_overlap: '일부 중복차감',
    excluded_overlap: '중복 제외',
    ineligible: '예외 제외',
  };

  result.itemBreakdowns.forEach((b, idx) => {
    lines.push(
      `${idx + 1}. ${b.label} [${statusText[b.status]}] 원점수 ${b.rawScore.toFixed(3)} → 반영 ${b.appliedScore.toFixed(3)}점`
    );
    lines.push(`   산식: ${b.formulaText}`);
    if (b.exceptionNotes.length > 0) {
      lines.push(`   판정: ${b.exceptionNotes.join(' / ')}`);
    }
    lines.push(`   근거: ${b.pdf.articleRef}`);
  });

  if (result.exceptionsApplied.length > 0) {
    lines.push(``, `[적용된 예외·중복·상한 판정 요약]`);
    result.exceptionsApplied.forEach((e) => {
      const sign = e.deducted > 0 ? ` (−${e.deducted.toFixed(3)}점)` : '';
      lines.push(`- [${e.itemLabel}] ${e.message}${sign} — ${e.pdf.articleRef}`);
    });
  }

  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Plain-Language Rule Explanations (Non-Overlap / Caps / Exceptions)
// ---------------------------------------------------------------------------

export interface BonusRuleExplanationItem {
  id: string;
  category: 'non_overlap' | 'cap' | 'exception';
  severity: 'triggered' | 'notice';
  title: string;
  summary: string;
  detail: string;
  deductedAmount: number;
  relatedLabels: string[];
  pdf: BonusPdfEvidence;
}

export interface BonusRuleExplanationBundle {
  nonOverlap: BonusRuleExplanationItem[];
  caps: BonusRuleExplanationItem[];
  exceptions: BonusRuleExplanationItem[];
}

interface CapMeta {
  title: string;
  summary: string;
  detail: string;
  pdfOverride?: BonusPdfEvidence;
}

function getCategoryCapMeta(role: TeacherRole, key: BonusCategoryKey): CapMeta | null {
  switch (key) {
    case 'award':
      return role === '영양' || role === '사서'
        ? {
            title: '표창 최대 상한 1.0점 (최상위 1종)',
            summary: '국무총리 이상 1.0점 / 장관·교육감·교육장 0.5점',
            detail: `${role} 직급은 초등(2점/1점)과 다르게 표창 배점이 1.0점/0.5점이며, 현임교 근무기간 중 최상위 1건만 반영됩니다.`,
          }
        : {
            title: '표창 최대 상한 2.0점 (최상위 1종)',
            summary: '국무총리 이상 2.0점 / 장관·교육감·교육장 1.0점',
            detail: '현임교 근무기간 중 여러 표창을 받았더라도 최상위 1종만 인정되어 2.0점을 초과할 수 없습니다.',
          };
    case 'sports':
      return {
        title: '소년체전 유공 최대 상한 3.0점 (최상위 1종)',
        summary: '전국 금3·은2·동1.5 / 시·도 금1.5·은1·동0.5',
        detail: '현임교 근무기간 중 여러 입상 실적이 있어도 최상위 실적 1종만 반영됩니다.',
      };
    case 'subject_teacher':
      return {
        title: '교과전담교사 기간별 최대 상한 (2.0점 / 3.0점)',
        summary: '2022.3.1.~2024.2.29. 월 0.1점(상한 2.0점) / 2022.2.28. 이전(상한 3.0점)',
        detail: '2024.3.1. 이후 교과전담 경력은 가산점이 부여되지 않으며, 기간별 상한을 초과할 수 없습니다.',
      };
    case 'dispatch_relief':
      return {
        title: '보결·파견 경력 최대 상한 3.0점',
        summary: '월 0.1점 · 최대 3.0점',
        detail: '보결 수업 담당 및 교과전담·담임 파견 경력 합계는 3.0점을 초과할 수 없습니다.',
      };
    case 'afterschool_care':
      return {
        title: '방과후·돌봄 유공 최대 상한 3.0점',
        summary: '연 1.0점 · 최대 3.0점 (방과후·돌봄 간 중복 금지)',
        detail: '무보수 방과후(~22.2.28.), 돌봄(~23.2.28.), 방과후 업무담당(~27.2.28.)을 합산해 3.0점을 넘을 수 없습니다.',
      };
    case 'edu_welfare':
      return {
        title: '교육복지우선지원사업 최대 상한 3.0점',
        summary: '연 1.0점 · 최대 3.0점 (교당 1명, 8호와 중복 금지)',
        detail: '2019.3.1. 이후 교당 1명 기준 연 1.0점씩 부여되며 총 3.0점을 초과할 수 없습니다.',
      };
    case 'research_school':
      return {
        title: '연구학교 운영 유공 최대 상한 3.0점',
        summary: '연 1.0점 · 최대 3.0점 (승진가산점 미부여 조건)',
        detail: '2009.3.1. 이후 연구학교 운영 유공 교사에 한해 총 3.0점까지 인정됩니다.',
      };
    case 'grade6_homeroom':
      return {
        title: '6학년 담임경력 상한 3.0점 (1학년과 합산 3.0점 · 보직/학폭과 연 2.0점)',
        summary: '월 0.1점 · 개별/합산 3.0점 상한',
        detail:
          role === '특수'
            ? '특수학교 6학년 담임은 1학년 담임(16호)과 합산해 3.0점을 초과할 수 없습니다(2026.3.1.~).'
            : '1학년 담임(20호)과 합산해 3.0점을 초과할 수 없으며, 보직(16호)·학폭(17호)과 중복 시 연간 합계 2.0점을 초과할 수 없습니다.',
      };
    case 'grade1_homeroom':
      return {
        title: '1학년 담임경력 상한 3.0점 (6학년과 합산 3.0점 · 보직/학폭과 연 2.0점)',
        summary: role === '특수' ? '2026.3.1.~ 월 0.1점 · 합산 3.0점 상한' : '2025.3.1.~ 월 0.1점 · 합산 3.0점 상한',
        detail: '6학년 담임과 합산 3.0점 상한이 적용되며, 보직교사·학폭담당과 같은 학년도에 중복되면 연 2.0점 상한으로 절사됩니다.',
      };
    case 'excellent_edu_legacy':
      return {
        title: '교육활동 우수교사 최대 상한 3.0점',
        summary: '연 1.0점 · 최대 3.0점 (2019.3.1. 이전 취득분만 인정)',
        detail: '2019.2.28. 이전 취득분에 한해 최대 3.0점까지 인정됩니다.',
      };
    case 'head_teacher':
      return {
        title: '보직교사 경력 최대 상한 3.0점 (연 2.0점 중복 상한 주의)',
        summary: '월 0.1점 · 최대 3.0점',
        detail:
          role === '유치원'
            ? '2022.3.1. 이후 단설유치원(1호)과 중복 가능하나 연간 합계 2.0점을 초과할 수 없습니다.'
            : '1·6학년 담임과 중복 적용 시 연간 합계 2.0점을 초과할 수 없으므로 NEIS 환산점을 직접 수정해야 합니다.',
        pdfOverride: role === '유치원' ? undefined : PDF_CAP_FORMS_P49,
      };
    case 'school_violence':
      return {
        title: '학교폭력업무담당 최대 상한 3.0점 (담임과 중복 시 연 2.0점 상한)',
        summary: '월 0.1점 · 최대 3.0점 (36학급 미만 1명 / 이상 2명)',
        detail: '2023.3.1. 이후 6학년 담임, 2025.3.1. 이후 1학년 담임과 중복 가능하나 연간 2.0점을 초과할 수 없습니다.',
        pdfOverride: PDF_CAP_FORMS_P49,
      };
    case 'school_bus':
      return {
        title: '[2027 신설] 통학차량 업무담당 최대 상한 3.0점',
        summary: '교당 1명 · 월 0.1점 · 최대 3.0점',
        detail: '2027.3.1. 이후 통학차량 업무 담당교사부터 월 0.1점씩 최대 3.0점까지 부여됩니다.',
      };
    case 'merged_school':
      return {
        title: '[2027 신설] 통합학교 업무담당 최대 1.0점 (최초 1년)',
        summary: '교당 2명 이내 · 연 1.0점 (통·폐합 최초 1년에 한함)',
        detail: '2027.3.1.자 통합학교 업무 담당교사부터 최초 1년에 한해 1.0점만 인정됩니다.',
      };
    case 'new_school_prep':
    case 'proactive_admin':
    case 'kinder_opening_prep':
      return {
        title: `${key === 'proactive_admin' ? '적극행정 우수공무원' : '개교·개원업무 추진위원'} 고정 1.0점 상한`,
        summary: '최대 1.0점',
        detail: '항목당 1.0점이 상한이며 중복 가산할 수 없습니다.',
      };
    case 'special_edu_career':
      return {
        title: '특수학교·학급·순회 경력 최대 상한 3.0점',
        summary: '특수학교·학급 연 1.0점 / 순회 월 0.1점 · 합산 상한 3.0점',
        detail: '특수학교·특수학급·순회교사 경력을 합산하여 최대 3.0점까지 인정됩니다.',
      };
    case 'special_crowded_class':
      return {
        title: `${role} 과밀학급 담임 최대 상한 ${role === '유치원특수' ? '2.0' : '3.0'}점`,
        summary: `2026.3.1.~ 월 0.1점 · 최대 ${role === '유치원특수' ? '2.0' : '3.0'}점`,
        detail:
          role === '유치원특수'
            ? '유치원특수 과밀학급은 초등특수(3.0점)와 달리 최대 2.0점까지만 인정됩니다.'
            : '초등특수 과밀학급 담임은 배치일 기준 최대 3.0점까지 인정됩니다.',
      };
    case 'kinder_new_school':
      return {
        title: '신설유치원 근무경력 최대 상한 2.0점',
        summary: '월 0.1점 · 최대 2.0점 (신설 첫해 전입자만)',
        detail: '2023.3.1. 이후 신설 첫해 전입자에 한해 최대 2.0점까지 인정됩니다.',
      };
    case 'kinder_inclusive':
      return {
        title: '유치원 통합학급 담임 최대 상한 (1.0점 / 1.2점)',
        summary: '특수학급 유: 월 0.03(상한 1.0) / 특수학급 무: 월 0.05(상한 1.2)',
        detail: '2025.3.1. 이후 근무분 기준으로 유치원 내 특수학급 설치 여부에 따라 단가와 상한이 다릅니다.',
      };
    case 'kinder_class_reduction':
      return {
        title: '학급감축 전보대상자 2.0점 상한',
        summary: '고정 2.0점',
        detail: '학급감축으로 인한 전보 대상자에게 2.0점이 부여됩니다.',
      };
    case 'health_dual_school':
      return {
        title: '보건 2개교 겸임 근무 최대 상한 3.0점',
        summary: '연 1.0점 · 최대 3.0점 (분교 순회 포함)',
        detail: '겸임 근무경력은 총 3.0점을 초과할 수 없습니다.',
      };
    case 'health_research_perf':
      return {
        title: '보건 연구실적 최대 상한 2.0점 (최상위 1종)',
        summary: '전국 1·2등급/박사 2.0점 · 전국 3등급/시·도/석사 1.0점',
        detail: '현임교 근무기간 중 최상위 실적 1종만 인정됩니다.',
      };
    case 'health_research_spec':
      return {
        title: '보건 연구·선도·건강검사·흡연예방 최대 상한 3.0점',
        summary: '보건관련 연 1.0점 / 그외 연 0.5점(교대부설초 연 1.0) · 상한 3.0점',
        detail: '모든 연구·선도·표본·흡연예방 경력을 합쳐 3.0점을 초과할 수 없습니다.',
      };
    case 'health_society':
      return {
        title: '보건(성)교육연구회 활동 최대 상한 2.0점',
        summary: '2022.3.1.~ 연 1.0점 · 최대 2.0점',
        detail: '연구회 활동 경력은 최대 2.0점까지 인정됩니다.',
      };
    case 'health_new_school':
      return {
        title: '보건 신설학교 근무 최대 0.5점 (최초 1년)',
        summary: '2023.3.1.~ 최초 1년에 한해 0.5점',
        detail: '최초 1년을 초과한 근무분에는 신설학교 가산점이 부여되지 않습니다.',
      };
    case 'nutrition_new_facility':
      return {
        title: '급식시설 신설학교 상한 2.0점 (23.3.1.~)',
        summary: '2023.3.1. 이후 2.0점 / 이전 1.0점',
        detail: '신설 시점에 따라 2.0점 또는 1.0점이 1회 부여됩니다.',
      };
    case 'nutrition_modern':
    case 'nutrition_direct_switch':
      return {
        title: `${key === 'nutrition_modern' ? '급식시설 현대화' : '직영전환 학교'} 최대 1.0점`,
        summary: '고정 1.0점',
        detail: '해당 요건 충족 시 1.0점이 상한입니다.',
      };
    case 'librarian_research_school':
      return {
        title: '[2027 신설] 사서 연구학교 최대 상한 1.0점',
        summary: '독서교육 영역 연 0.5점 / 그 외 연 0.3점 · 상한 1.0점',
        detail: '2027.3.1. 이후 근무 교사부터 적용되며 누적 1.0점을 초과할 수 없습니다.',
      };
    case 'librarian_reading_env':
    case 'librarian_new_school':
      return {
        title: `${key === 'librarian_reading_env' ? '독서환경개선사업' : '사서 신설학교(최초 1년)'} 최대 1.0점`,
        summary: '고정 1.0점',
        detail: '최대 1.0점을 초과할 수 없습니다.',
      };
    default:
      return null;
  }
}

function getForbiddenPartnersLabelMap(role: TeacherRole): Partial<Record<BonusCategoryKey, string[]>> {
  if (role === '유치원' || role === '유치원특수') {
    return {
      kinder_single_center:
        role === '유치원'
          ? ['시교육청 파견(3호)', '보직교사(2018.3~2022.2 기간만 불가 / 이후 연 2점 상한)']
          : ['시교육청 파견(7호)'],
      kinder_dispatch: [role === '유치원' ? '단설유치원 근무(1호)' : '단설유치원 근무(6호)'],
      kinder_new_school: ['보직교사(7호/10호)'],
      kinder_opening_prep: ['보직교사(7호/10호)'],
      head_teacher: ['신설유치원 근무', '개원업무 추진위원', ...(role === '유치원' ? ['단설유치원(2018.3~2022.2 불가, 이후 연2점 상한)'] : [])],
    };
  }
  if (role === '특수') {
    return {
      subject_teacher: ['교육활동우수(10호)', '보직교사(11호)'],
      afterschool_care: ['교육복지우선지원사업(7호)', '방과후·돌봄 상호 간'],
      edu_welfare: ['방과후·돌봄 유공(5호)'],
      grade6_homeroom: ['교육활동우수(10호)', '1학년 담임(16호)과 합산 3점 상한'],
      excellent_edu_legacy: ['교과전담(3호)', '6학년 담임(9호)', '보직교사(11호)', '학폭담당(12호)'],
      head_teacher: ['교과전담(3호)', '교육활동우수(10호)', '학폭담당(12호)'],
      school_violence: ['교육활동우수(10호)', '보직교사(11호)'],
      yeongdo: ['전보유예기간 가산점'],
    };
  }
  return {
    subject_teacher: ['15) 교육활동우수', '16) 보직교사', '17) 학폭담당'],
    afterschool_care: ['11) 교육복지우선지원사업 (2017.3.1.~)', '방과후·돌봄 상호 간'],
    edu_welfare: ['8) 방과후·돌봄 유공 (2017.3.1.~)'],
    grade6_homeroom: ['15) 교육활동우수', '16) 보직(18.3~20.2 불가 / 20.3~ 연2점)', '17) 학폭(19.3~23.2 불가 / 23.3~ 연2점)'],
    excellent_edu_legacy: ['4) 교과전담', '14) 6학년 담임', '16) 보직교사', '17) 학폭담당'],
    head_teacher: ['4) 교과전담', '15) 교육활동우수', '17) 학폭담당', '21) 통학차량 담당(2027 신설)'],
    school_violence: ['4) 교과전담', '15) 교육활동우수', '16) 보직교사'],
    school_bus: ['16) 보직교사 (2027.3.1. 신설 중복금지)'],
    yeongdo: ['7) 전보유예기간 가산점'],
    da_deferred_legacy: ['10) 서부 영도구 근무경력'],
  };
}

export function buildSelectedBonusExplanations(
  result: BonusCalculationResult
): BonusRuleExplanationBundle {
  const nonOverlap: BonusRuleExplanationItem[] = [];
  const caps: BonusRuleExplanationItem[] = [];
  const exceptions: BonusRuleExplanationItem[] = [];

  const uniqueKeys = Array.from(new Set(result.itemBreakdowns.map((b) => b.key)));
  const role = result.role;

  // 1) Triggered items from exceptionsApplied (shown first so staff see actual deductions immediately)
  for (const log of result.exceptionsApplied) {
    if (log.type === 'overlap') {
      nonOverlap.push({
        id: `trig-ov-${log.id}`,
        category: 'non_overlap',
        severity: 'triggered',
        title: `중복 불가 차감 발생 · ${log.itemLabel}`,
        summary: `−${log.deducted.toFixed(3)}점 자동 차감됨`,
        detail: log.message,
        deductedAmount: log.deducted,
        relatedLabels: [log.itemLabel],
        pdf: log.pdf,
      });
    } else if (log.type === 'allowed_overlap') {
      nonOverlap.push({
        id: `trig-allow-${log.id}`,
        category: 'non_overlap',
        severity: 'notice',
        title: `[2027 개정 중복 허용] ${log.itemLabel}`,
        summary: '차감 없음 (동시 인정)',
        detail: log.message,
        deductedAmount: 0,
        relatedLabels: [log.itemLabel],
        pdf: log.pdf,
      });
    } else if (log.type === 'annual_cap' || log.type === 'cap') {
      caps.push({
        id: `trig-cap-${log.id}`,
        category: 'cap',
        severity: 'triggered',
        title: `${log.type === 'annual_cap' ? '연간 합산 상한 절사' : '최대 상한 절사'} · ${log.itemLabel}`,
        summary: `−${log.deducted.toFixed(3)}점 절사됨`,
        detail: log.message,
        deductedAmount: log.deducted,
        relatedLabels: [log.itemLabel],
        pdf: log.pdf,
      });
    } else {
      exceptions.push({
        id: `trig-exc-${log.id}`,
        category: 'exception',
        severity: 'triggered',
        title: `${log.type === 'cutoff' ? '시행일·일몰 기간 제외' : '예외·자격 요건 제외'} · ${log.itemLabel}`,
        summary: `−${log.deducted.toFixed(3)}점 제외됨`,
        detail: log.message,
        deductedAmount: log.deducted,
        relatedLabels: [log.itemLabel],
        pdf: log.pdf,
      });
    }
  }

  // 2) Preventive non-overlap notices for selected items
  const forbiddenMap = getForbiddenPartnersLabelMap(role);
  for (const key of uniqueKeys) {
    const sample = result.itemBreakdowns.find((b) => b.key === key)!;
    if (key === 'preferential') {
      nonOverlap.push({
        id: `notice-ov-pref`,
        category: 'non_overlap',
        severity: 'notice',
        title: '전보우대 가산점은 중복 적용 불가 (택1)',
        summary: '2종 이상 해당하더라도 가장 유리한 1종만 선택·반영',
        detail: '국가유공자·순직교원·교직수당가산금(1)·장애/노부모/장애가족·다자녀·임신/만2세 미만 등 전보우대 항목끼리는 중복 가산할 수 없습니다.',
        deductedAmount: 0,
        relatedLabels: [sample.label],
        pdf: PDF_PREF_FORMS_P51,
      });
      continue;
    }
    if (key === 'award') {
      nonOverlap.push({
        id: 'notice-ov-award',
        category: 'non_overlap',
        severity: 'notice',
        title: '표창 가산점은 최상위 1종만 인정 (중복 합산 불가)',
        summary: '현임교 근무 중 받은 표창 중 최고 등급 1건만 반영',
        detail: '장관 표창과 교육감 표창을 모두 받았더라도 합산하지 않고 최상위 1종만 기재·인정합니다.',
        deductedAmount: 0,
        relatedLabels: [sample.label],
        pdf: sample.pdf,
      });
      continue;
    }
    if (key === 'sports' || key === 'health_research_perf') {
      nonOverlap.push({
        id: `notice-ov-${key}`,
        category: 'non_overlap',
        severity: 'notice',
        title: `${key === 'sports' ? '소년체전 유공' : '보건 연구실적'}은 최상위 1종만 인정`,
        summary: '복수 실적 중복 합산 금지',
        detail: '현임교 근무기간 중 가장 높은 등급 1종만 반영됩니다.',
        deductedAmount: 0,
        relatedLabels: [sample.label],
        pdf: sample.pdf,
      });
      continue;
    }
    const partners = forbiddenMap[key];
    if (partners && partners.length > 0) {
      nonOverlap.push({
        id: `notice-ov-${key}`,
        category: 'non_overlap',
        severity: 'notice',
        title: `[중복 불가 안내] ${sample.label}`,
        summary: `동시 적용 불가: ${partners.join(' · ')}`,
        detail: `이 항목을 선택한 경우 위 항목과 동일 기간(학년도)에 중복 산정할 수 없습니다. 중복 입력 시 유리한 1종만 남기고 차감합니다.`,
        deductedAmount: 0,
        relatedLabels: [sample.label],
        pdf: key === 'head_teacher' || key === 'school_violence' || key === 'subject_teacher' ? PDF_MATRIX_FORMS_P48 : sample.pdf,
      });
    }
  }

  // 3) Active ceiling rules for every selected bonus category
  for (const key of uniqueKeys) {
    const meta = getCategoryCapMeta(role, key);
    if (!meta) continue;
    const sample = result.itemBreakdowns.find((b) => b.key === key)!;
    caps.push({
      id: `notice-cap-${key}`,
      category: 'cap',
      severity: 'notice',
      title: meta.title,
      summary: meta.summary,
      detail: meta.detail,
      deductedAmount: 0,
      relatedLabels: [sample.label],
      pdf: meta.pdfOverride ?? sample.pdf,
    });
  }

  // 4) Relevant exception / cutoff / proviso notices
  for (const key of uniqueKeys) {
    const sample = result.itemBreakdowns.find((b) => b.key === key)!;
    if (key === 'head_teacher' || key === 'research_school' || key === 'new_school_prep' || key === 'kinder_opening_prep') {
      exceptions.push({
        id: `notice-exc-promo-${key}`,
        category: 'exception',
        severity: 'notice',
        title: `[승진가산점 예외] ${sample.label}`,
        summary: '승진 관련 가산점을 이미 부여받은 경우 전보 가산점 제외',
        detail: '세부기준상 동일 경력에 대해 승진가산점을 부여받지 않은 교사에 한해 전보 가산점을 적용합니다.',
        deductedAmount: 0,
        relatedLabels: [sample.label],
        pdf: sample.pdf,
      });
    }
    if (key === 'afterschool_care') {
      exceptions.push({
        id: 'notice-exc-afterschool',
        category: 'exception',
        severity: 'notice',
        title: '[2027 일몰] 방과후·돌봄 유공 인정기한 주의',
        summary: '방과후 담당 ~2027.2.28. / 무보수 ~2022.2.28. / 돌봄 ~2023.2.28.',
        detail: '2026.8.11. 개정으로 방과후학교 업무 담당 교사 가산점은 2027.2.28. 이전 취득 가산점까지만 인정됩니다.',
        deductedAmount: 0,
        relatedLabels: [sample.label],
        pdf: sample.pdf,
      });
    }
    if (key === 'school_bus' || key === 'merged_school' || key === 'librarian_research_school') {
      exceptions.push({
        id: `notice-exc-2027-${key}`,
        category: 'exception',
        severity: 'notice',
        title: `[2027 신설 시행일] ${sample.label}`,
        summary: '2027.3.1. 이후 근무·담당 경력부터 적용',
        detail: '2027.2.28. 이전 경력은 신설 조항 소급 산입이 불가능합니다.',
        deductedAmount: 0,
        relatedLabels: [sample.label],
        pdf: sample.pdf,
      });
    }
    if (key === 'yeongdo') {
      exceptions.push({
        id: 'notice-exc-yeongdo',
        category: 'exception',
        severity: 'notice',
        title: '[관내 한정·예외] 서부 영도구 근무경력',
        summary: '관내 전보만 인정 (청간 제외 · 교육력제고 지정 이전 전입자만)',
        detail: '청간전보 내신서에는 반영할 수 없으며, 교육력 제고 학교의 경우 지정 이전 전입자에 한해 연 0.5점을 부여합니다.',
        deductedAmount: 0,
        relatedLabels: [sample.label],
        pdf: sample.pdf,
      });
    }
    if (key === 'special_crowded_class') {
      exceptions.push({
        id: 'notice-exc-crowded',
        category: 'exception',
        severity: 'notice',
        title: '[과밀학급 제외 요건] 순회학생·한시적 기간제 학급 불가',
        summary: '2026.3.1. 이후 배치일 기준 · 법정 정원 초과 학급만 인정',
        detail: '순회 학생은 학생 수에서 제외하며, 한시적 기간제 교사가 배치된 학급은 가산점 대상에서 제외됩니다.',
        deductedAmount: 0,
        relatedLabels: [sample.label],
        pdf: sample.pdf,
      });
    }
    if (key === 'health_large_school') {
      exceptions.push({
        id: 'notice-exc-health-large',
        category: 'exception',
        severity: 'notice',
        title: '[보건 예외] 2인 배치교 전보유예 시 제외',
        summary: '2025.3.1. 이후 32학급↑ 또는 800명↑ 학교 기준',
        detail: '보건교사 2인 배치교에서 전보유예를 선택한 경우 해당 가산점이 제외됩니다.',
        deductedAmount: 0,
        relatedLabels: [sample.label],
        pdf: sample.pdf,
      });
    }
    if (key === 'nutrition_modern') {
      exceptions.push({
        id: 'notice-exc-nut-modern',
        category: 'exception',
        severity: 'notice',
        title: '[영양 예외] 급식개시일 이전 3개월 이상 근무 필수',
        summary: '15일 이상은 1개월로 간주',
        detail: '급식개시일 이전 3개월 미만 근무자는 급식시설 현대화 가산점(1점)을 받을 수 없습니다.',
        deductedAmount: 0,
        relatedLabels: [sample.label],
        pdf: sample.pdf,
      });
    }
  }

  // Always show official rounding principle when period items are selected
  if (result.itemBreakdowns.some((b) => b.countedMonths !== null)) {
    exceptions.push({
      id: 'notice-exc-rounding',
      category: 'exception',
      severity: 'notice',
      title: '월·연 단위 기간 환산 공식 원칙',
      summary: '월 단위: 15일 이상 = 1개월 / 연 단위: 만 6개월 이상 = 1년',
      detail: '월 단위 가산점은 실제 근무 개월 수만큼만 부여(15일↑=1개월)하며, 연 단위 가산점은 만 6개월 이상 근무 시 1년으로 간주합니다.',
      deductedAmount: 0,
      relatedLabels: ['공통 기준'],
      pdf: PDF_CAP_FORMS_P49,
    });
  }

  return { nonOverlap, caps, exceptions };
}

export function formatExplanationScript(result: BonusCalculationResult): string {
  const bundle = buildSelectedBonusExplanations(result);
  const lines: string[] = [
    `[교원·교장 설명용 가산점 산출·근거 안내문]`,
    `대상 직급: ${result.role} (${result.scope} 전보) / 선택 항목: ${result.itemBreakdowns.length}건`,
    ``,
    `1. 최종 반영 가산점 안내`,
    `   선택하신 항목의 원점수 합계는 ${result.rawTotal.toFixed(3)}점이나,`,
    `   중복 불가 차감(−${result.deductedOverlap.toFixed(3)}점), 상한 절사(−${result.deductedCap.toFixed(3)}점), 예외·기간 제외(−${result.deductedException.toFixed(3)}점)를 반영하여`,
    `   최종 전보내신서 반영 가산점은 ${result.finalScore.toFixed(3)}점입니다.`,
    ``,
    `2. 중복할 수 없는 조항 및 근거`,
  ];

  if (bundle.nonOverlap.length === 0) {
    lines.push(`   - 선택하신 항목에 해당하는 중복 제한 조항이 없습니다.`);
  } else {
    bundle.nonOverlap.forEach((it) => {
      const tag = it.severity === 'triggered' ? '[실제 차감]' : '[주의 안내]';
      lines.push(`   - ${tag} ${it.title}: ${it.detail} (${it.pdf.articleRef})`);
    });
  }

  lines.push(``, `3. 최대 상한 점수 조항 및 근거`);
  if (bundle.caps.length === 0) {
    lines.push(`   - 선택하신 항목에 해당하는 별도 상한 조항이 없습니다.`);
  } else {
    bundle.caps.forEach((it) => {
      const tag = it.severity === 'triggered' ? '[실제 절사]' : '[상한 기준]';
      lines.push(`   - ${tag} ${it.title}: ${it.detail} (${it.pdf.articleRef})`);
    });
  }

  lines.push(``, `4. 예외 · 시행일 · 자격 조항 및 근거`);
  if (bundle.exceptions.length === 0) {
    lines.push(`   - 해당 예외·기간 제한 조항이 없습니다.`);
  } else {
    bundle.exceptions.forEach((it) => {
      const tag = it.severity === 'triggered' ? '[실제 제외]' : '[확인 기준]';
      lines.push(`   - ${tag} ${it.title}: ${it.detail} (${it.pdf.articleRef})`);
    });
  }

  return lines.join('\n');
}
