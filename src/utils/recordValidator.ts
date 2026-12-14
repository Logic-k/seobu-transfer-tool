import { ELEMENTARY_SCHOOLS } from '../data/schools';
import type {
  SchoolChecklistState,
  SchoolReviewRecord,
  SchoolReviewStatus,
} from '../types/transfer';

export const DEFAULT_CHECKLIST: SchoolChecklistState = {
  form1_official: false,
  form1_1_roster: false,
  form1_2_rank: false,
  form1_3_bonus: false,
  form1_4_5_plan: false,
  form8_cover: false,
  neis_submitted: false,
};

const VALID_STATUSES: readonly SchoolReviewStatus[] = [
  '미제출',
  '검토대기',
  '보완요청',
  '검토완료',
];

const SCHOOL_BY_ID = new Map(ELEMENTARY_SCHOOLS.map((s) => [s.id, s]));

/**
 * 로컬 타임존(KST 등) 기준 YYYY-MM-DD 날짜 문자열을 반환합니다.
 * UTC 변환(`toISOString().slice(0, 10)`)으로 인한 오전 0~9시 날짜 어긋남을 방지합니다.
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toSafeNonNegInt(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.floor(val));
}

function sanitizeChecklist(rawChecklist: unknown): {
  checklist: SchoolChecklistState;
  wasRepaired: boolean;
} {
  if (!rawChecklist || typeof rawChecklist !== 'object' || Array.isArray(rawChecklist)) {
    return { checklist: { ...DEFAULT_CHECKLIST }, wasRepaired: true };
  }
  const src = rawChecklist as Record<string, unknown>;
  let wasRepaired = false;
  const checklist: SchoolChecklistState = {
    form1_official:
      typeof src.form1_official === 'boolean'
        ? src.form1_official
        : ((wasRepaired = true), false),
    form1_1_roster:
      typeof src.form1_1_roster === 'boolean'
        ? src.form1_1_roster
        : ((wasRepaired = true), false),
    form1_2_rank:
      typeof src.form1_2_rank === 'boolean'
        ? src.form1_2_rank
        : ((wasRepaired = true), false),
    form1_3_bonus:
      typeof src.form1_3_bonus === 'boolean'
        ? src.form1_3_bonus
        : ((wasRepaired = true), false),
    form1_4_5_plan:
      typeof src.form1_4_5_plan === 'boolean'
        ? src.form1_4_5_plan
        : ((wasRepaired = true), false),
    form8_cover:
      typeof src.form8_cover === 'boolean'
        ? src.form8_cover
        : ((wasRepaired = true), false),
    neis_submitted:
      typeof src.neis_submitted === 'boolean'
        ? src.neis_submitted
        : ((wasRepaired = true), false),
  };
  return { checklist, wasRepaired };
}

export interface SanitizeRecordsResult {
  valid: boolean;
  records: Record<string, SchoolReviewRecord>;
  acceptedCount: number;
  repairedCount: number;
  rejectedCount: number;
  errorReason?: string;
}

/**
 * localStorage 및 JSON 백업 가져오기 시 스키마를 검증·정규화합니다.
 * - 부분 필드·checklist 누락 레코드는 기본값으로 안전 복구합니다.
 * - 최상위가 plain object가 아니거나, 인식 가능한 학교 레코드가 전혀 없으면 valid: false를 반환합니다.
 */
export function sanitizeReviewRecords(raw: unknown): SanitizeRecordsResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      records: {},
      acceptedCount: 0,
      repairedCount: 0,
      rejectedCount: 0,
      errorReason: '최상위 JSON 구조가 학교별 키-값 객체(Object) 형식이 아닙니다.',
    };
  }

  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length === 0) {
    return {
      valid: true,
      records: {},
      acceptedCount: 0,
      repairedCount: 0,
      rejectedCount: 0,
    };
  }

  const normalized: Record<string, SchoolReviewRecord> = {};
  let acceptedCount = 0;
  let repairedCount = 0;
  let rejectedCount = 0;

  for (const [key, item] of entries) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      rejectedCount += 1;
      continue;
    }

    const src = item as Record<string, unknown>;
    const candidateId =
      typeof src.schoolId === 'string' && src.schoolId.trim()
        ? src.schoolId.trim()
        : key;
    const school = SCHOOL_BY_ID.get(candidateId);
    if (!school) {
      rejectedCount += 1;
      continue;
    }

    let repaired = false;
    const rawStatus = src.status;
    const status: SchoolReviewStatus = VALID_STATUSES.includes(
      rawStatus as SchoolReviewStatus
    )
      ? (rawStatus as SchoolReviewStatus)
      : ((repaired = true), '미제출');

    const { checklist, wasRepaired: checklistRepaired } = sanitizeChecklist(
      src.checklist
    );
    if (checklistRepaired) repaired = true;

    const applicantCount = toSafeNonNegInt(src.applicantCount);
    const errorCount = toSafeNonNegInt(src.errorCount);
    const warningCount = toSafeNonNegInt(src.warningCount);
    if (
      typeof src.applicantCount !== 'number' ||
      typeof src.errorCount !== 'number' ||
      typeof src.warningCount !== 'number'
    ) {
      repaired = true;
    }

    const memo = typeof src.memo === 'string' ? src.memo : '';
    const supplementReason =
      typeof src.supplementReason === 'string' ? src.supplementReason : '';
    const updatedAt =
      typeof src.updatedAt === 'string' && src.updatedAt.trim()
        ? src.updatedAt
        : '-';

    normalized[school.id] = {
      schoolId: school.id,
      schoolName: school.name,
      office: school.office,
      grade: school.grade,
      zone: school.zone,
      status,
      applicantCount,
      errorCount,
      warningCount,
      checklist,
      memo,
      supplementReason,
      updatedAt,
    };
    acceptedCount += 1;
    if (repaired) repairedCount += 1;
  }

  if (acceptedCount === 0) {
    return {
      valid: false,
      records: {},
      acceptedCount: 0,
      repairedCount: 0,
      rejectedCount,
      errorReason:
        '유효한 학교 검토 레코드를 찾을 수 없습니다. 올바른 전보검토현황 백업 JSON인지 확인하세요.',
    };
  }

  return {
    valid: true,
    records: normalized,
    acceptedCount,
    repairedCount,
    rejectedCount,
  };
}
