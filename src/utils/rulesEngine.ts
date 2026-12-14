import { RANK_SCORE_COLUMNS, RANK_SCORE_TABLE } from '../data/rankTable';
import { PREFERENTIAL_OPTIONS_BY_ROLE, ROLE_GRADE_POINT_SPECS } from '../data/regulations';
import { OFFICE_ZONE_COUNT } from '../data/schools';
import {
  AuditIssue,
  BonusInputItem,
  EducationOffice,
  GradeLevel,
  StaffingPlanRow,
  TeacherRole,
  TransferRosterRow,
  TransferScope,
} from '../types/transfer';

export function anonymizeName(raw: string | undefined | null, index: number): string {
  const num = String(index + 1).padStart(2, '0');
  if (!raw) return `교원#${num}`;
  const trimmed = raw.trim();
  if (/^교원#\d+/.test(trimmed) || /^대상#\d+/.test(trimmed)) {
    return trimmed;
  }
  return `교원#${num}`;
}

export function roundTo3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function calculateEvalAverage(
  score2024: number | null | undefined,
  score2025: number | null | undefined
): { average: number; methodNote: string } {
  const has24 = typeof score2024 === 'number' && !Number.isNaN(score2024) && score2024 > 0;
  const has25 = typeof score2025 === 'number' && !Number.isNaN(score2025) && score2025 > 0;

  if (has24 && has25) {
    return {
      average: roundTo3((score2024! + score2025!) / 2),
      methodNote: '최근 2년(2024·2025) 근평 평균 (소수점 셋째자리 반올림)',
    };
  }
  if (has24) {
    return {
      average: roundTo3(score2024!),
      methodNote: '현임교 1년 근평(2024)만 존재 → 해당 근평 적용',
    };
  }
  if (has25) {
    return {
      average: roundTo3(score2025!),
      methodNote: '현임교 1년 근평(2025)만 존재 → 해당 근평 적용',
    };
  }
  return {
    average: 85,
    methodNote: '현임교 근평 없음 → 최하점 85.000점 적용',
  };
}

function matchesRankRange(rangeStr: string, rank: number): boolean {
  if (rangeStr.includes('-')) {
    const [s, e] = rangeStr.split('-').map((n) => parseInt(n, 10));
    return rank >= s && rank <= e;
  }
  return parseInt(rangeStr, 10) === rank;
}

export function lookupRankScore(
  totalCount: number,
  rank: number
): { score: number | null; note: string } {
  if (totalCount < 1 || rank < 1 || rank > totalCount) {
    return { score: null, note: '총인원(1명 이상) 및 순위(1~총인원)를 확인하세요.' };
  }
  const row = RANK_SCORE_TABLE.find((r) => r.totalCount === totalCount);
  if (!row) {
    return {
      score: null,
      note: '40명 초과는 <별표9> 표 범위 외이므로 NEIS 자동계산 값을 확인하세요.',
    };
  }
  for (let i = 0; i < row.ranges.length; i++) {
    const cell = row.ranges[i];
    if (cell && matchesRankRange(cell, rank)) {
      return {
        score: RANK_SCORE_COLUMNS[i],
        note: `<별표9> ${totalCount}명 중 ${rank}위(${cell}) → ${RANK_SCORE_COLUMNS[i]}점`,
      };
    }
  }
  return { score: null, note: '배점표 매칭 실패' };
}

export function calculateNonHomeroomEvalPoint(
  role: TeacherRole,
  avgScore: number
): { score: number; gradeLabel: string; note: string } {
  if (role === '영양' || role === '전문상담') {
    if (avgScore >= 95) return { score: 3, gradeLabel: '수', note: '수(100~95) → 3점' };
    if (avgScore >= 90) return { score: 2, gradeLabel: '우', note: '우(95미만~90) → 2점' };
    if (avgScore >= 85) return { score: 1, gradeLabel: '미', note: '미(90미만~85) → 1점' };
    return { score: 0, gradeLabel: '양', note: '양(85미만) → 0점' };
  }
  // 보건·사서: 세부기준 제40조, 제53조는 '미 이하 1점', 서류작성요령 p.32 표는 양(85미만)=0점 병기
  if (avgScore >= 95) return { score: 3, gradeLabel: '수', note: '수(100~95) → 3점' };
  if (avgScore >= 90) return { score: 2, gradeLabel: '우', note: '우(95미만~90) → 2점' };
  if (avgScore >= 85) return { score: 1, gradeLabel: '미', note: '미(90미만~85) → 1점' };
  return {
    score: 1,
    gradeLabel: '미 이하(양)',
    note: '세부기준(제40조·제53조)상 "미 이하 1점" 적용 (단, 서류작성요령 p.32 표 양 0점 표기와 상이하므로 지원청 최종 확인 권장)',
  };
}

export interface GradePointResult {
  score: number;
  appliedGrade: GradeLevel;
  isRegularDue: boolean;
  requiredYears: number;
  note: string;
}

export function calculateGradePoint(
  role: TeacherRole,
  schoolGrade: GradeLevel,
  yearsAtSchool: number,
  options?: {
    adjusted2027?: string;
    arrivedBefore2027?: boolean;
    isTouringSpecial?: boolean;
    isRuralSchool?: boolean;
  }
): GradePointResult {
  let appliedGrade: GradeLevel = schoolGrade;
  let note = `${schoolGrade}급지 기준 적용`;

  if (options?.adjusted2027) {
    const isUpward = options.adjusted2027.includes('상향');
    const isDownward = options.adjusted2027.includes('하향');
    if (isUpward && options.arrivedBefore2027) {
      const prevGrade = options.adjusted2027.charAt(0) as GradeLevel;
      if (['가', '나', '다', '라'].includes(prevGrade)) {
        appliedGrade = prevGrade;
        note = `제7조제2항: 급지 상향(${options.adjusted2027}) 전 전입자이므로 종전 '${prevGrade}'급지 적용`;
      }
    } else if (isDownward) {
      note = `제7조제2항: 급지 하향(${options.adjusted2027}) 학교는 당해연도 전보자부터 조정 급지 적용`;
    }
  }

  const spec = ROLE_GRADE_POINT_SPECS[role];
  const requiredYears = spec.serviceLimit[appliedGrade];

  if (options?.isTouringSpecial && (role === '특수' || role === '유치원특수') && yearsAtSchool >= 2) {
    const touringScore = role === '특수' ? 24 : 15;
    return {
      score: touringScore,
      appliedGrade: '라',
      isRegularDue: true,
      requiredYears: 2,
      note: `특수교육순회교사 2년 이상 근무 → ${touringScore}점 적용`,
    };
  }

  const table = spec.points[appliedGrade];
  let score = 0;
  if (yearsAtSchool >= 4) score = table[3];
  else if (yearsAtSchool >= 3) score = table[2];
  else if (yearsAtSchool >= 2) score = table[1];
  else if (yearsAtSchool >= 1) score = table[0];
  else score = 0;

  let isRegularDue = yearsAtSchool >= requiredYears;
  if (!isRegularDue && options?.isRuralSchool && (appliedGrade === '가' || appliedGrade === '나') && yearsAtSchool >= 3) {
    note += ' / 농어촌학교 3년 이상 비정기 전보 가능(근무기간 준용 급지점)';
  }

  return {
    score,
    appliedGrade,
    isRegularDue,
    requiredYears,
    note: `${note} [${spec.pdfRef}]`,
  };
}

export interface BonusValidationResult {
  totalScore: number;
  issues: AuditIssue[];
}

function periodsOverlap(aStart?: string, aEnd?: string, bStart?: string, bEnd?: string): boolean {
  if (!aStart || !aEnd || !bStart || !bEnd) return true; // 기간 미기입 시 보수적으로 중복 의심
  return aStart <= bEnd && bStart <= aEnd;
}

export function validateBonusPoints(
  role: TeacherRole,
  items: BonusInputItem[],
  context: {
    scope: TransferScope;
    schoolGrade?: GradeLevel;
    hasTeachingAllowance1?: boolean;
    totalCareerYears?: number;
    ageAsOf20270301?: number;
  }
): BonusValidationResult {
  const issues: AuditIssue[] = [];
  const sum = items.reduce((acc, it) => acc + (Number(it.score) || 0), 0);

  // 1. 전보우대 중복 금지 (택1)
  const prefItems = items.filter((i) => i.key === 'preferential');
  const allowedPrefs = PREFERENTIAL_OPTIONS_BY_ROLE[role] ?? [];
  const prefPdfRef =
    role === '보건'
      ? '인사관리세부기준 제40조②2)6) (p.18)'
      : role === '영양'
      ? '인사관리세부기준 제47조②2)3) (p.20)'
      : role === '사서'
      ? '인사관리세부기준 제53조②2)3) (p.22)'
      : role === '특수'
      ? '인사관리세부기준 제25조②2)4) (p.12)'
      : role === '유치원특수'
      ? '인사관리세부기준 제33조②2)3) (p.15)'
      : '인사관리세부기준 제9조②2)5) (p.4) / 서류작성요령 p.5, p.47';

  if (prefItems.length > 1) {
    issues.push({
      id: 'bonus-pref-dup',
      severity: 'error',
      code: 'BONUS_PREF_DUP',
      category: '전보우대 중복',
      message: `전보우대 가산점이 ${prefItems.length}건 입력되었습니다. 전보우대는 중복 적용할 수 없습니다(택 1).`,
      ruleBasis: prefPdfRef,
      suggestion: '가장 점수가 높은 1개 전보우대 항목만 남기고 나머지는 삭제하세요.',
    });
  }

  for (const pf of prefItems) {
    if (pf.subType && allowedPrefs.length > 0 && !allowedPrefs.some((a) => a.id === pf.subType)) {
      issues.push({
        id: `pref-role-mismatch-${pf.id}`,
        severity: 'error',
        code: 'BONUS_PREF_ROLE_MISMATCH',
        category: '직급별 전보우대 오류',
        message: `'${role}' 직급에서는 "${pf.label}" 전보우대 항목이 인정되지 않습니다.`,
        ruleBasis: prefPdfRef,
        suggestion: `${role} 직급의 세부기준에 명시된 전보우대 항목으로 변경하세요.`,
      });
    }
    if (pf.subType === 'elderly_55' && typeof context.ageAsOf20270301 === 'number' && context.ageAsOf20270301 < 55) {
      issues.push({
        id: `elderly-ineligible-${pf.id}`,
        severity: 'error',
        code: 'BONUS_ELDERLY_AGE',
        category: '고령자 우대 연령 미달',
        message: `${role} 고령자 전보우대 요건(2027.1.1. 기준 만 55세 이상)을 충족하지 않습니다 (입력 연령 만 ${context.ageAsOf20270301}세).`,
        ruleBasis: prefPdfRef,
        suggestion: '2027.1.1. 기준 만 55세 미만인 경우 고령자 전보우대를 제외하세요.',
      });
    }
  }

  // 교직수당가산금(1) 자격 교차 점검
  const hasAllowance1Bonus = prefItems.some((i) => i.subType === 'allowance1');
  if (
    (hasAllowance1Bonus || context.hasTeachingAllowance1) &&
    typeof context.totalCareerYears === 'number' &&
    typeof context.ageAsOf20270301 === 'number'
  ) {
    if (context.totalCareerYears < 30 || context.ageAsOf20270301 < 55) {
      issues.push({
        id: 'allowance1-ineligible',
        severity: 'error',
        code: 'ALLOWANCE1_INELIGIBLE',
        category: '교직수당가산금(1) 요건',
        message: `교직수당가산금(1) 대상자로 체크되었으나 요건(교육경력 30년 이상 & 2027.3.1.자 만 55세 이상)을 충족하지 않습니다 (경력 ${context.totalCareerYears}년, 만 ${context.ageAsOf20270301}세).`,
        ruleBasis: '서류작성요령 p.4, p.57',
        suggestion: '기준일(2027.3.1.) 기준 경력과 연령을 재확인하고 미충족 시 "아니오"로 수정하세요.',
      });
    }
  }

  // 2. 표창 최상위 1종만 적용 + 직급별 상한(영양·사서 1점 / 그외 2점)
  const awards = items.filter((i) => i.key === 'award');
  const awardMax = role === '영양' || role === '사서' ? 1.0 : 2.0;
  const awardRef =
    role === '영양'
      ? '인사관리세부기준 제47조②2)1) (p.19: 국무총리↑ 1 / 장관·교육감·교육장 0.5)'
      : role === '사서'
      ? '인사관리세부기준 제53조②2)1) (p.22: 국무총리↑ 1 / 장관·교육감·교육장 0.5)'
      : '인사관리세부기준 제9조②2)1) (p.4: 국무총리↑ 2 / 장관·교육감·교육장 1)';
  if (awards.length > 1) {
    issues.push({
      id: 'bonus-award-dup',
      severity: 'error',
      code: 'BONUS_AWARD_DUP',
      category: '표창 중복',
      message: `표창 가산점이 ${awards.length}건 입력되었습니다. 현임교 근무기간 중 최상위 1종만 적용해야 합니다.`,
      ruleBasis: awardRef,
      suggestion: '현임교 재직 중 받은 최상위 표창 1건만 남기세요.',
    });
  }
  for (const aw of awards) {
    if (aw.score > awardMax + 1e-9) {
      issues.push({
        id: `bonus-award-cap-${aw.id}`,
        severity: 'error',
        code: 'BONUS_AWARD_CAP',
        category: '표창 배점 초과',
        message: `${role} 직급 표창 상한은 ${awardMax}점입니다 (현재 ${aw.score}점).`,
        ruleBasis: awardRef,
        suggestion:
          role === '영양' || role === '사서'
            ? '영양·사서는 국무총리↑ 1점, 장관·교육감·교육장 0.5점으로 수정하세요.'
            : '표창 배점(국무총리↑ 2점, 장관·교육감·교육장 1점)을 확인하세요.',
      });
    }
  }

  // 3. 소년체전 유공 최상위 1종만 적용
  const sports = items.filter((i) => i.key === 'sports');
  if (sports.length > 1) {
    issues.push({
      id: 'bonus-sports-dup',
      severity: 'error',
      code: 'BONUS_SPORTS_DUP',
      category: '소년체전 중복',
      message: `소년체전 유공 가산점이 ${sports.length}건 입력되었습니다. 최상위 1종만 적용 가능합니다.`,
      ruleBasis: '인사관리세부기준 제9조제2항제2호2)',
      suggestion: '최상위 입상 실적 1종만 남기세요.',
    });
  }

  // 4. 방과후·돌봄 유공 <-> 교육복지우선지원사업 중복 금지
  const afterschool = items.filter((i) => i.key === 'afterschool_care');
  const welfare = items.filter((i) => i.key === 'edu_welfare');
  if (afterschool.length > 0 && welfare.length > 0) {
    issues.push({
      id: 'bonus-after-welfare',
      severity: 'error',
      code: 'BONUS_AFTER_WELFARE_DUP',
      category: '가산점 중복금지',
      message: '방과후·돌봄 유공 가산점(8호)과 교육복지우선지원사업 가산점(11호)은 중복 적용할 수 없습니다.',
      ruleBasis: '인사관리세부기준 제9조제2항제2호11)',
      suggestion: '2017.3.1.부터 중복 금지이므로 둘 중 1개만 선택하세요.',
    });
  }

  // 방과후 업무담당 2027.2.28. 일몰 체크
  for (const af of afterschool) {
    if (af.periodEnd && af.periodEnd > '2027-02-28') {
      issues.push({
        id: `after-sunset-${af.id}`,
        severity: 'warning',
        code: 'AFTERSCHOOL_SUNSET',
        category: '2027 개정사항',
        message: '방과후학교 업무 담당 교사 가산점은 2027.2.28. 이전 취득 가산점까지만 인정됩니다.',
        ruleBasis: '2027 인사관리세부기준 제9조제2항제2호8) (개정 26.8.11.)',
        suggestion: '2027.3.1. 이후 기간은 산입하지 않도록 종료일을 확인하세요.',
      });
    }
  }

  // 5. 영도구 근무경력 <-> 전보유예기간 가산점 중복 금지 & 관내전보 한정
  const yeongdo = items.filter((i) => i.key === 'yeongdo');
  const deferredLegacy = items.filter((i) => i.key === 'da_deferred_legacy');
  if (yeongdo.length > 0 && deferredLegacy.length > 0) {
    issues.push({
      id: 'bonus-yeongdo-defer',
      severity: 'error',
      code: 'BONUS_YEONGDO_DEFER_DUP',
      category: '영도구 중복금지',
      message: '서부 영도구 학교 근무경력 가산점(10호)은 전보유예기간 가산점과 중복 적용할 수 없습니다.',
      ruleBasis: '인사관리세부기준 제9조제2항제2호10)',
      suggestion: '중복 적용 항목을 제거하세요.',
    });
  }
  if (yeongdo.length > 0 && (role === '보건' || role === '영양' || role === '사서')) {
    issues.push({
      id: 'bonus-yeongdo-role',
      severity: 'error',
      code: 'BONUS_YEONGDO_ROLE_MISMATCH',
      category: '직급별 가산점 오류',
      message: `서부 영도구 근무경력 가산점은 초등·유치원·특수(유특)·수석에 규정되어 있으며, '${role}' 세부기준에는 해당 가산점이 없습니다.`,
      ruleBasis: `${ROLE_GRADE_POINT_SPECS[role].pdfRef}`,
      suggestion: `${role} 세부기준에 있는 가산점 항목만 남기세요.`,
    });
  }
  if (yeongdo.length > 0 && context.scope === '청간') {
    issues.push({
      id: 'bonus-yeongdo-scope',
      severity: 'error',
      code: 'BONUS_YEONGDO_SCOPE',
      category: '적용범위 오류',
      message: '서부 영도구 학교 근무경력 가산점은 "관내 전보" 시에만 적용되며, 청간전보에는 적용할 수 없습니다.',
      ruleBasis: '인사관리세부기준 제9조②2)10) (p.5)',
      suggestion: '청간전보 내신서에서는 영도구 근무 가산점을 제외하세요.',
    });
  }

  // 6. 통학차량 업무담당(21호) <-> 보직교사(16호) 중복 금지 & 2027.3.1. 이후 체크
  const busItems = items.filter((i) => i.key === 'school_bus');
  const headItems = items.filter((i) => i.key === 'head_teacher');
  if (busItems.length > 0 && headItems.length > 0) {
    for (const b of busItems) {
      for (const h of headItems) {
        if (periodsOverlap(b.periodStart, b.periodEnd, h.periodStart, h.periodEnd)) {
          issues.push({
            id: `bus-head-${b.id}-${h.id}`,
            severity: 'error',
            code: 'BONUS_BUS_HEAD_DUP',
            category: '2027 신설 중복금지',
            message: '통학차량 업무 담당교사 가산점(21호)과 보직교사 경력(16호)은 중복 적용이 금지됩니다.',
            ruleBasis: '2027 인사관리세부기준 제9조제2항제2호21) (신설 26.8.11.)',
            suggestion: '동일 기간 중복 시 둘 중 1개만 입력해야 합니다.',
          });
        }
      }
    }
  }
  for (const b of busItems) {
    if (b.periodStart && b.periodStart < '2027-03-01') {
      issues.push({
        id: `bus-date-${b.id}`,
        severity: 'warning',
        code: 'BONUS_BUS_EFFECTIVE_DATE',
        category: '시행일 확인',
        message: '통학차량 업무 담당교사 가산점은 2027.3.1. 이후 담당교사부터 적용됩니다.',
        ruleBasis: '2027 인사관리세부기준 제9조제2항제2호21)',
        suggestion: '2027.3.1. 이전 경력은 산입할 수 없으므로 일자를 확인하세요.',
      });
    }
  }

  // 7. 초등 7x7 경력 중복 매트릭스 (교과전담, 6담임, 교육활동우수, 보직, 학폭, 1담임)
  const subjectItems = items.filter((i) => i.key === 'subject_teacher');
  const violenceItems = items.filter((i) => i.key === 'school_violence');
  const excItems = items.filter((i) => i.key === 'excellent_edu_legacy');
  const g6Items = items.filter((i) => i.key === 'grade6_homeroom');
  const g1Items = items.filter((i) => i.key === 'grade1_homeroom');

  // 4) 교과전담 <-> 15, 16, 17 불가
  for (const s of subjectItems) {
    for (const other of [...excItems, ...headItems, ...violenceItems]) {
      if (periodsOverlap(s.periodStart, s.periodEnd, other.periodStart, other.periodEnd)) {
        issues.push({
          id: `subj-dup-${s.id}-${other.id}`,
          severity: 'error',
          code: 'BONUS_SUBJECT_DUP',
          category: '교육활동경력 중복',
          message: `교과전담(4호)과 ${other.label}은 동일 기간 중복 적용할 수 없습니다.`,
          ruleBasis: '서류작성요령 p.37, p.44 가산점 중복표',
          suggestion: '중복 기간에 해당하는 1개 항목을 삭제하거나 기간을 분리하세요.',
        });
      }
    }
  }

  // 15) 교육활동우수교원(15호) <-> 14, 16, 17 불가 (4호는 위에서 점검) + 인정기간(2016.3.1.~2019.2.28.) 점검
  for (const ex of excItems) {
    if (ex.periodEnd && ex.periodEnd > '2019-02-28') {
      issues.push({
        id: `exc-sunset-${ex.id}`,
        severity: 'warning',
        code: 'BONUS_EXCELLENT_EDU_SUNSET',
        category: '인정기간 확인',
        message: '교육활동우수교원 가산점(15호)은 2016.3.1.~2019.2.28. 경력만 인정됩니다.',
        ruleBasis: '인사관리세부기준 제9조제2항제2호15)',
        suggestion: '2019.2.28. 이후 경력이 포함되지 않았는지 확인하세요.',
      });
    }
    for (const other of [...g6Items, ...headItems, ...violenceItems]) {
      if (periodsOverlap(ex.periodStart, ex.periodEnd, other.periodStart, other.periodEnd)) {
        issues.push({
          id: `exc-dup-${ex.id}-${other.id}`,
          severity: 'error',
          code: 'BONUS_EXCELLENT_EDU_DUP',
          category: '교육활동경력 중복',
          message: `교육활동우수교원(15호)과 ${other.label}은 동일 기간 중복 적용할 수 없습니다.`,
          ruleBasis: '인사관리세부기준 제9조제2항제2호15) / 서류작성요령 p.37, p.44 가산점 중복표',
          suggestion: '중복 기간에 해당하는 1개 항목을 삭제하거나 기간을 분리하세요.',
        });
      }
    }
  }

  // 16) 보직교사 <-> 17) 학폭담당 불가
  for (const h of headItems) {
    for (const v of violenceItems) {
      if (periodsOverlap(h.periodStart, h.periodEnd, v.periodStart, v.periodEnd)) {
        issues.push({
          id: `head-viol-${h.id}-${v.id}`,
          severity: 'error',
          code: 'BONUS_HEAD_VIOLENCE_DUP',
          category: '보직·학폭 중복',
          message: '보직교사 경력(16호)과 학교폭력업무담당(17호)은 중복 적용할 수 없습니다.',
          ruleBasis: '서류작성요령 p.48 [교육활동경력환산점] 예시',
          suggestion: '보직교사와 학폭담당 중 1개를 삭제하세요.',
        });
      }
    }
  }

  // 14) 6학년 담임 + 16) 보직교사: 2020.3.1. 이후 가능하나 연 2점 상한
  for (const g6 of g6Items) {
    for (const h of headItems) {
      if (periodsOverlap(g6.periodStart, g6.periodEnd, h.periodStart, h.periodEnd)) {
        if (g6.periodEnd && g6.periodEnd <= '2020-02-29') {
          issues.push({
            id: `g6-head-old-${g6.id}-${h.id}`,
            severity: 'error',
            code: 'BONUS_G6_HEAD_OLD',
            category: '기간별 중복금지',
            message: '6학년 담임과 보직교사는 2018.3.1.~2020.2.29. 기간 중 중복 불가입니다.',
            ruleBasis: '인사관리세부기준 제9조제2항제2호16)',
            suggestion: '2020.2.29. 이전 중복분은 1개만 인정하세요.',
          });
        } else if (g6.score + h.score > 2.0 + 1e-9 && (!g6.periodStart || g6.periodStart.slice(0, 4) === h.periodStart?.slice(0, 4))) {
          issues.push({
            id: `g6-head-cap-${g6.id}-${h.id}`,
            severity: 'warning',
            code: 'BONUS_ANNUAL_CAP_2',
            category: '연 2점 상한 확인',
            message: `6학년 담임과 보직교사 중복적용 시 연간 2.0점을 초과할 수 없습니다(현재 합 ${(g6.score + h.score).toFixed(1)}점).`,
            ruleBasis: '서류작성요령 p.45 [환산점 직접 수정]',
            suggestion: 'NEIS에서 각 1.000점 등 연 합계 2.0점 이하가 되도록 환산점을 직접 수정했는지 확인하세요.',
          });
        }
      }
    }
    for (const v of violenceItems) {
      if (periodsOverlap(g6.periodStart, g6.periodEnd, v.periodStart, v.periodEnd)) {
        if (g6.periodEnd && g6.periodEnd <= '2023-02-28') {
          issues.push({
            id: `g6-viol-old-${g6.id}-${v.id}`,
            severity: 'error',
            code: 'BONUS_G6_VIOL_OLD',
            category: '기간별 중복금지',
            message: '6학년 담임과 학폭담당은 2019.3.1.~2023.2.28. 기간 중 중복 불가입니다.',
            ruleBasis: '인사관리세부기준 제9조제2항제2호17)',
            suggestion: '2023.2.28. 이전 중복분은 1개만 인정하세요.',
          });
        } else if (g6.score + v.score > 2.0 + 1e-9 && (!g6.periodStart || g6.periodStart.slice(0, 4) === v.periodStart?.slice(0, 4))) {
          issues.push({
            id: `g6-viol-cap-${g6.id}-${v.id}`,
            severity: 'warning',
            code: 'BONUS_ANNUAL_CAP_2',
            category: '연 2점 상한 확인',
            message: `6학년 담임과 학폭담당 중복적용 시 연간 2.0점을 초과할 수 없습니다(현재 합 ${(g6.score + v.score).toFixed(1)}점).`,
            ruleBasis: '인사관리세부기준 제9조제2항제2호17)',
            suggestion: '연 합계 2.0점 이하가 되도록 환산점을 직접 수정하세요.',
          });
        }
      }
    }
  }

  // 14) 6학년 담임 + 20) 1학년 담임 합산 3점 상한
  const g1g6Sum = [...g6Items, ...g1Items].reduce((a, b) => a + b.score, 0);
  if (g1g6Sum > 3.0 + 1e-9) {
    issues.push({
      id: 'g1-g6-cap3',
      severity: 'error',
      code: 'BONUS_G1_G6_CAP3',
      category: '상한점 초과',
      message: `1학년 담임과 6학년 담임 가산점의 합(${g1g6Sum.toFixed(1)}점)이 상한 3.0점을 초과했습니다.`,
      ruleBasis: '인사관리세부기준 제9조제2항제2호14)·20)',
      suggestion: '합계 3.0점 이내로 조정하세요.',
    });
  }

  // 1학년 담임 + 보직/학폭 연 2점 상한 경고
  for (const g1 of g1Items) {
    for (const o of [...headItems, ...violenceItems]) {
      if (periodsOverlap(g1.periodStart, g1.periodEnd, o.periodStart, o.periodEnd) && g1.score + o.score > 2.0 + 1e-9) {
        issues.push({
          id: `g1-cap2-${g1.id}-${o.id}`,
          severity: 'warning',
          code: 'BONUS_G1_ANNUAL_CAP_2',
          category: '연 2점 상한 확인',
          message: `1학년 담임과 ${o.label} 중복 시 연간 2.0점을 초과할 수 없습니다.`,
          ruleBasis: '인사관리세부기준 제9조제2항제2호16)·17)',
          suggestion: '해당 학년도 합계가 2.0점을 넘지 않도록 환산점을 조정하세요.',
        });
      }
    }
  }

  // 일반 개별 상한점(3점) 초과 점검 (교과전담 22~24년 2점 포함)
  const subjRecentSum = subjectItems
    .filter((s) => !s.periodStart || s.periodStart >= '2022-03-01')
    .reduce((a, b) => a + b.score, 0);
  if (subjRecentSum > 2.0 + 1e-9 && subjectItems.every((s) => (s.periodStart ?? '2022-03-01') >= '2022-03-01')) {
    issues.push({
      id: 'subj-cap2',
      severity: 'error',
      code: 'BONUS_SUBJ_CAP2',
      category: '상한점 초과',
      message: `2022.3.1.~2024.2.29. 교과전담 가산점(${subjRecentSum.toFixed(1)}점)은 최대 2.0점을 초과할 수 없습니다.`,
      ruleBasis: '인사관리세부기준 제9조제2항제2호4)',
      suggestion: '2.0점 이하로 정정하세요.',
    });
  }

  if (role === '사서') {
    const researchSum = items
      .filter((i) => i.key === 'research_school' || i.key === 'librarian_research_school')
      .reduce((a, b) => a + b.score, 0);
    if (researchSum > 1.0 + 1e-9) {
      issues.push({
        id: 'lib-research-cap1',
        severity: 'error',
        code: 'LIB_RESEARCH_CAP1',
        category: '사서 연구학교 상한',
        message: '사서교사 연구학교 근무경력 가산점은 1점을 초과할 수 없습니다.',
        ruleBasis: '인사관리세부기준 제53조②2)2) (p.22)',
        suggestion: '1.0점 이내로 조정하세요.',
      });
    }
    for (const lr of items.filter((i) => i.key === 'librarian_research_school')) {
      if (lr.periodStart && lr.periodStart < '2027-03-01') {
        issues.push({
          id: `lib-res-date-${lr.id}`,
          severity: 'warning',
          code: 'LIB_RESEARCH_EFFECTIVE',
          category: '시행일 확인',
          message: '사서교사 연구학교 가산점은 2027.3.1. 이후 근무 교사부터 적용됩니다.',
          ruleBasis: '2027 인사관리세부기준 제53조②2)2) (p.22, 신설 26.8.11.)',
          suggestion: '2027.3.1. 이전 근무경력이라면 제외하세요.',
        });
      }
    }
  }

  // 유치원(제18조) · 유치원특수(제33조) 검증
  if (role === '유치원' || role === '유치원특수') {
    const singleItems = items.filter((i) => i.key === 'kinder_single_center');
    const dispatchItems = items.filter((i) => i.key === 'kinder_dispatch');
    const newKinderItems = items.filter((i) => i.key === 'kinder_new_school');
    const openPrepItems = items.filter((i) => i.key === 'kinder_opening_prep');

    for (const s of singleItems) {
      for (const d of dispatchItems) {
        if (periodsOverlap(s.periodStart, s.periodEnd, d.periodStart, d.periodEnd)) {
          issues.push({
            id: `kinder-single-disp-${s.id}-${d.id}`,
            severity: 'error',
            code: 'KINDER_SINGLE_DISPATCH_DUP',
            category: '유치원 가산점 중복금지',
            message: '단설유치원 근무경력과 시교육청 파견 근무경력은 중복 적용이 금지됩니다.',
            ruleBasis:
              role === '유치원'
                ? '인사관리세부기준 제18조①2)3) (p.9)'
                : '인사관리세부기준 제33조②2)7) (p.15)',
            suggestion: '동일 기간 중복 시 1개 항목만 선택하세요.',
          });
        }
      }
      if (role === '유치원') {
        for (const h of headItems) {
          if (
            periodsOverlap(s.periodStart, s.periodEnd, h.periodStart, h.periodEnd) &&
            s.score + h.score > 2.0 + 1e-9 &&
            (!s.periodStart || s.periodStart.slice(0, 4) === h.periodStart?.slice(0, 4))
          ) {
            issues.push({
              id: `kinder-head-single-${s.id}-${h.id}`,
              severity: 'warning',
              code: 'KINDER_HEAD_SINGLE_CAP2',
              category: '유치원 연 2점 상한',
              message: `단설유치원(1호)과 보직교사(7호) 중복 시 연 2.0점을 초과할 수 없습니다(현재 합 ${(s.score + h.score).toFixed(1)}점).`,
              ruleBasis: '인사관리세부기준 제18조①2)7) (p.10)',
              suggestion: '2022.3.1. 이후 중복 시 연간 2.0점 이하가 되도록 조정하세요.',
            });
          }
        }
      }
    }

    for (const h of headItems) {
      for (const n of [...newKinderItems, ...openPrepItems]) {
        if (periodsOverlap(h.periodStart, h.periodEnd, n.periodStart, n.periodEnd)) {
          issues.push({
            id: `kinder-head-new-${h.id}-${n.id}`,
            severity: 'error',
            code: 'KINDER_HEAD_NEW_DUP',
            category: '유치원 보직 중복금지',
            message: `유치원 보직교사는 신설유치원 근무·개원업무 추진위원 가산점과 중복할 수 없습니다.`,
            ruleBasis:
              role === '유치원'
                ? '인사관리세부기준 제18조①2)7) (p.10)'
                : '인사관리세부기준 제33조②2)10) (p.16)',
            suggestion: '보직교사와 신설·개원 가산점 중 1개만 적용하세요.',
          });
        }
      }
    }

    const kinderNewSum = newKinderItems.reduce((a, b) => a + b.score, 0);
    if (kinderNewSum > 2.0 + 1e-9) {
      issues.push({
        id: 'kinder-new-cap2',
        severity: 'error',
        code: 'KINDER_NEW_CAP2',
        category: '상한점 초과',
        message: `신설유치원 근무경력 가산점(${kinderNewSum.toFixed(1)}점)은 2.0점을 초과할 수 없습니다.`,
        ruleBasis: '인사관리세부기준 제18조①2)5) (p.9) / 제33조②2)8) (p.15)',
        suggestion: '2.0점 이하로 정정하세요.',
      });
    }

    const inclusiveSum = items.filter((i) => i.key === 'kinder_inclusive').reduce((a, b) => a + b.score, 0);
    if (inclusiveSum > 1.2 + 1e-9) {
      issues.push({
        id: 'kinder-incl-cap',
        severity: 'error',
        code: 'KINDER_INCLUSIVE_CAP',
        category: '통합학급 상한 초과',
        message: `통합학급 담임 가산점(${inclusiveSum.toFixed(2)}점)이 상한(특수학급 유 1.0 / 무 1.2)을 초과했습니다.`,
        ruleBasis: '인사관리세부기준 제18조①2)4) (p.9)',
        suggestion: '특수학급 있는 원 1.0점, 없는 원 1.2점 이내로 수정하세요.',
      });
    }
  }

  // 특수 · 유치원특수 공통 검증 (제25조, 제33조)
  if (role === '특수' || role === '유치원특수') {
    const specialCareerSum = items.filter((i) => i.key === 'special_edu_career').reduce((a, b) => a + b.score, 0);
    if (specialCareerSum > 3.0 + 1e-9) {
      issues.push({
        id: 'spec-career-cap3',
        severity: 'error',
        code: 'SPEC_CAREER_CAP3',
        category: '특수경력 상한 초과',
        message: `특수학교·특수학급·순회교사 경력 합계(${specialCareerSum.toFixed(1)}점)가 상한 3.0점을 초과했습니다.`,
        ruleBasis: role === '특수' ? '세부기준 제25조②2)2) (p.11)' : '세부기준 제33조②2)2) (p.15)',
        suggestion: '3.0점 이내로 조정하세요.',
      });
    }

    const crowdedItems = items.filter((i) => i.key === 'special_crowded_class');
    const crowdedSum = crowdedItems.reduce((a, b) => a + b.score, 0);
    const crowdedMax = role === '특수' ? 3.0 : 2.0;
    if (crowdedSum > crowdedMax + 1e-9) {
      issues.push({
        id: 'spec-crowded-cap',
        severity: 'error',
        code: role === '특수' ? 'SPEC_CROWDED_CAP3' : 'KINDER_SPEC_CROWDED_CAP2',
        category: '과밀학급 상한 초과',
        message: `${role} 과밀학급 담임 가산점(${crowdedSum.toFixed(1)}점)이 상한 ${crowdedMax.toFixed(1)}점을 초과했습니다.`,
        ruleBasis: role === '특수' ? '세부기준 제25조②2)15) (p.13)' : '세부기준 제33조②2)12) (p.16)',
        suggestion: `상한 ${crowdedMax.toFixed(1)}점 이내로 정정하세요.`,
      });
    }
    for (const cr of crowdedItems) {
      if (cr.periodStart && cr.periodStart < '2026-03-01') {
        issues.push({
          id: `spec-crowded-date-${cr.id}`,
          severity: 'warning',
          code: 'SPEC_CROWDED_DATE',
          category: '시행일 확인',
          message: '과밀학급 담임교사 가산점은 2026.3.1.부터 적용(순회학생 제외, 한시적 기간제 배치학급 불가)됩니다.',
          ruleBasis: role === '특수' ? '세부기준 제25조②2)15) (p.13)' : '세부기준 제33조②2)12) (p.16)',
          suggestion: '2026.3.1. 이전 기간은 제외하세요.',
        });
      }
    }
  }

  // 보건교사 검증 (제40조 p.17~18)
  if (role === '보건') {
    const dualSum = items.filter((i) => i.key === 'health_dual_school').reduce((a, b) => a + b.score, 0);
    if (dualSum > 3.0 + 1e-9) {
      issues.push({
        id: 'health-dual-cap3',
        severity: 'error',
        code: 'HEALTH_DUAL_CAP3',
        category: '상한점 초과',
        message: '보건 2개교 겸임 근무경력은 3.0점을 초과할 수 없습니다.',
        ruleBasis: '인사관리세부기준 제40조②2)1) (p.17)',
        suggestion: '3.0점 이내로 조정하세요.',
      });
    }
    const perfItems = items.filter((i) => i.key === 'health_research_perf');
    if (perfItems.length > 1) {
      issues.push({
        id: 'health-perf-dup',
        severity: 'error',
        code: 'HEALTH_RESEARCH_PERF_DUP',
        category: '연구실적 중복',
        message: '보건 연구실적은 현임교 근무기간 중 최상위 실적 1종만 적용할 수 있습니다.',
        ruleBasis: '인사관리세부기준 제40조②2)3) (p.17)',
        suggestion: '최상위 실적 1종만 남기세요.',
      });
    }
    const societySum = items.filter((i) => i.key === 'health_society').reduce((a, b) => a + b.score, 0);
    if (societySum > 2.0 + 1e-9) {
      issues.push({
        id: 'health-soc-cap2',
        severity: 'error',
        code: 'HEALTH_SOCIETY_CAP2',
        category: '상한점 초과',
        message: '보건(성)교육연구회 활동 경력은 2.0점을 초과할 수 없습니다.',
        ruleBasis: '인사관리세부기준 제40조②2)9) (p.18)',
        suggestion: '2.0점 이내로 조정하세요.',
      });
    }
    for (const inf of items.filter((i) => i.key === 'health_infectious')) {
      if (inf.periodEnd && inf.periodEnd > '2023-02-28') {
        issues.push({
          id: `health-inf-sunset-${inf.id}`,
          severity: 'warning',
          code: 'HEALTH_INFECTIOUS_SUNSET',
          category: '인정기간 확인',
          message: '감염병관리체계 보고학교 가산점은 2017.3.1.~2023.2.28. 취득 가산점만 인정됩니다.',
          ruleBasis: '인사관리세부기준 제40조②2)7) (p.18)',
          suggestion: '2023.2.28. 이후 기간은 산입할 수 없습니다.',
        });
      }
    }
    const hNewSum = items.filter((i) => i.key === 'health_new_school').reduce((a, b) => a + b.score, 0);
    if (hNewSum > 0.5 + 1e-9) {
      issues.push({
        id: 'health-new-cap',
        severity: 'error',
        code: 'HEALTH_NEW_CAP',
        category: '상한점 초과',
        message: '보건 신설학교 근무경력은 최초 1년에 한하여 0.5점만 인정됩니다.',
        ruleBasis: '인사관리세부기준 제40조②2)11) (p.18)',
        suggestion: '0.5점으로 정정하세요.',
      });
    }
  }

  return {
    totalScore: roundTo3(sum),
    issues,
  };
}

export interface FirstTransferTimingInput {
  reason: 'overcapacity' | 'other_school_reinstatement'; // 제8조제3항 1호(과원), 2호(타교 복직·복귀)
  isBothEduPowerSchools: boolean; // 교육력 제고 학교 간 전보 여부 (의무 합산)
  prevGrade: GradeLevel;
  prevStartDate: string; // YYYY-MM-DD
  prevEndDate: string;   // YYYY-MM-DD
  curGrade: GradeLevel;
  curStartDate: string;  // YYYY-MM-DD (보통 YYYY-09-01 또는 YYYY-03-01)
  wantCombinePrev: boolean;
  childcareLeaveMonthsToAdd: number; // 0~6개월
}

export interface FirstTransferTimingResult {
  mustCombine: boolean;
  combineApplied: boolean;
  prevMonths: number;
  curMonthsAsOf20270228: number;
  effectiveMonths: number;
  requiredYears: number;
  isEligible20270301: boolean;
  appliedGradeForScore: GradeLevel;
  explanation: string;
  inputError?: string;
}

function isValidIsoDate(str: string | undefined): boolean {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str.trim())) return false;
  const d = new Date(str.trim());
  return !Number.isNaN(d.getTime());
}

function diffMonthsInclusive(startStr: string, endStr: string): number {
  const s = new Date(startStr);
  const e = new Date(endStr);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  // 교육공무원 경력 계산 근사: (연차*12 + 월차 + (일수차>=25 ? 1 : 0))
  let months = (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth());
  if (e.getDate() - s.getDate() >= 25) {
    months += 1;
  } else if (s.getDate() === 1 && e.getDate() >= 28) {
    months += 1;
  }
  return Math.max(0, months);
}

const GRADE_RANK: Record<GradeLevel, number> = { 가: 1, 나: 2, 다: 3, 라: 4 };

export function evaluateFirstTransferTiming(
  input: FirstTransferTimingInput
): FirstTransferTimingResult {
  const mustCombine = input.isBothEduPowerSchools;
  const combineApplied = mustCombine || input.wantCombinePrev;

  let inputError: string | undefined;
  if (!isValidIsoDate(input.curStartDate)) {
    inputError = '현임교 발령(전입)일자를 YYYY-MM-DD 형식으로 입력하세요.';
  } else if (input.curStartDate > '2027-02-28') {
    inputError = '현임교 시작일은 기준일(2027-02-28) 이후일 수 없습니다.';
  } else if (combineApplied || input.prevStartDate || input.prevEndDate) {
    if (!isValidIsoDate(input.prevStartDate) || !isValidIsoDate(input.prevEndDate)) {
      inputError = '전임교 경력 입력(합산) 시 전임교 시작일과 종료일을 모두 올바르게 입력하세요.';
    } else if (input.prevEndDate < input.prevStartDate) {
      inputError = '전임교 종료일이 시작일보다 앞설 수 없습니다.';
    }
  }

  const prevMonths = inputError ? 0 : diffMonthsInclusive(input.prevStartDate, input.prevEndDate);
  const curBaseMonths = inputError ? 0 : diffMonthsInclusive(input.curStartDate, '2027-02-28');
  const childcareAdd = Math.min(6, Math.max(0, input.childcareLeaveMonthsToAdd));
  const curMonthsAsOf20270228 = inputError ? 0 : curBaseMonths + childcareAdd;

  const spec = ROLE_GRADE_POINT_SPECS['초등'];
  const baseGradeForPeriod: GradeLevel = combineApplied ? input.prevGrade : input.curGrade;
  const requiredYears = spec.serviceLimit[baseGradeForPeriod];
  const effectiveMonths = combineApplied ? prevMonths + curMonthsAsOf20270228 : curMonthsAsOf20270228;
  const isEligible20270301 = !inputError && effectiveMonths >= requiredYears * 12;

  // 합산 시 전임교와 현임교 중 낮은 급지(급지점수가 낮은 급지: 가 < 나 < 다 < 라) 적용
  const appliedGradeForScore: GradeLevel = combineApplied
    ? GRADE_RANK[input.prevGrade] <= GRADE_RANK[input.curGrade]
      ? input.prevGrade
      : input.curGrade
    : input.curGrade;

  const prevY = Math.floor(prevMonths / 12);
  const prevM = prevMonths % 12;
  const curY = Math.floor(curMonthsAsOf20270228 / 12);
  const curM = curMonthsAsOf20270228 % 12;
  const effY = Math.floor(effectiveMonths / 12);
  const effM = effectiveMonths % 12;

  let explanation = '';
  if (inputError) {
    explanation = `[입력값 확인 필요] ${inputError}`;
  } else if (combineApplied) {
    explanation = `전임교(${input.prevGrade}급지, ${prevY}년 ${prevM}월) + 현임교(${input.curGrade}급지, ${curY}년 ${curM}월) 합산 = ${effY}년 ${effM}월. `;
    explanation += `전임교 기준(${input.prevGrade}급지 ${requiredYears}년) 대비 ${isEligible20270301 ? '2027.3.1.자 최초 정기전보 도래(전보 가능)' : '근무연한 미달로 2027.3.1.자 전보 불가'}. `;
    if (isEligible20270301) {
      explanation += `전임교(${input.prevGrade})와 현임교(${input.curGrade}) 중 낮은 급지인 '${appliedGradeForScore}'급지 점수 적용.`;
    }
  } else {
    explanation = `전임교 합산 미선택 시 현임교(${input.curGrade}급지) 근무기간 ${curY}년 ${curM}월. `;
    explanation += `현임교 기준(${input.curGrade}급지 ${requiredYears}년) 대비 ${isEligible20270301 ? '2027.3.1.자 정기전보 가능' : '근무연한 미달로 전보 불가'}.`;
  }

  if (!inputError && mustCombine) {
    explanation = '[교육력 제고 학교 간 전보: 전임교 경력 의무 합산] ' + explanation;
  }

  return {
    mustCombine,
    combineApplied,
    prevMonths,
    curMonthsAsOf20270228,
    effectiveMonths,
    requiredYears,
    isEligible20270301,
    appliedGradeForScore,
    explanation,
    inputError,
  };
}

export interface InterDistrictInput {
  role: TeacherRole;
  appointedAfter20180301: boolean;
  wasIrregularInterDistrict: boolean;
  reachedFirstRegularTransfer: boolean;
  underDisciplinaryReview: boolean;
  has3Children: boolean;
  childBirthDatesAfterCutoff: boolean; // 초등·수석 2009.1.1.이후 / 그 외 2018.1.1.이후 또는 초2이하
  hasSevereDisabledChild: boolean;
  residenceMonthsInTargetOffice: number;
  isReTransferToPrevOffice: boolean; // 직전 지원청으로 재청간전보 여부
  inDistrictTenureMonths: number;
  hopeOfficeCount: 1 | 2;
}

export interface InterDistrictResult {
  eligible: boolean;
  blockReasons: string[];
  priorityTier: 1 | 2 | 3 | 4;
  priorityLabel: string;
  mustFillTenureColumn: boolean;
  notes: string[];
}

export function evaluateInterDistrictEligibility(
  input: InterDistrictInput
): InterDistrictResult {
  const blockReasons: string[] = [];
  const notes: string[] = [];

  if ((input.appointedAfter20180301 || input.wasIrregularInterDistrict) && !input.reachedFirstRegularTransfer) {
    blockReasons.push(
      '비정기 청간 전보자 및 2018.3.1. 이후 신규임용 교사는 최초 정기전보 시기 이전에 청간전보를 희망할 수 없습니다(제13조제1항).'
    );
  }
  if (input.underDisciplinaryReview) {
    blockReasons.push(
      '징계위원회에 회부 중인 교사는 징계절차가 종료되기 전까지 청간전보 불가합니다(서식 2-1 작성요령).'
    );
  }

  let priorityTier: 1 | 2 | 3 | 4 = 4;
  let priorityLabel = '4순위: 생년월일이 빠른 자';

  const qualifies3Child = input.has3Children && input.childBirthDatesAfterCutoff;
  if (input.has3Children && !input.childBirthDatesAfterCutoff) {
    const cutoffDesc =
      input.role === '초등' || input.role === '수석'
        ? '2009.1.1. 이후 출생 자녀 1명 이상 포함'
        : '2018.1.1. 이후 출생 자녀 또는 초등학교 2학년 이하 자녀 1명 이상 포함';
    notes.push(`3자녀 부양자 특례 요건 미충족: ${input.role} 직급은 ${cutoffDesc}이 필요합니다.`);
  }

  if (qualifies3Child || input.hasSevereDisabledChild) {
    priorityTier = 1;
    priorityLabel = '1순위: 3자녀 이상 부양자 또는 중증 장애 자녀 부양자';
  } else if (input.residenceMonthsInTargetOffice > 0) {
    priorityTier = 2;
    priorityLabel = '2순위: 희망하는 교육지원청 관내 계속 장기거주자';
  } else if (input.inDistrictTenureMonths > 0) {
    priorityTier = 3;
    priorityLabel = '3순위: 관내 장기근속자';
  }

  const mustFillTenureColumn = input.residenceMonthsInTargetOffice === 0 || input.hopeOfficeCount === 2;
  if (mustFillTenureColumn) {
    notes.push('희망 교육지원청 계속 거주기간이 00.00.00이거나 희망지원청이 2개일 경우 관내 근속기간을 반드시 기재해야 합니다.');
  }
  if (input.isReTransferToPrevOffice) {
    notes.push('직전 교육지원청으로 재청간전보 희망 시 직전 청간전보된 시점부터 거주기간을 산정합니다(2015.3.1. 이후 적용).');
  }

  return {
    eligible: blockReasons.length === 0,
    blockReasons,
    priorityTier,
    priorityLabel,
    mustFillTenureColumn,
    notes,
  };
}

const ROLE_ORDER: Record<TeacherRole, number> = {
  수석: 1,
  초등: 2,
  특수: 3,
  보건: 4,
  영양: 5,
  사서: 6,
  전문상담: 7,
  유치원: 8,
  유치원특수: 9,
};

/**
 * 서식 1-1, 1-2, 1-3, 8 일괄 오류검토 엔진 (비식별 코드 기준)
 */
export function auditTransferRoster(
  rows: TransferRosterRow[],
  office: EducationOffice
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const expectedZoneCount = OFFICE_ZONE_COUNT[office];

  let prevRoleOrder = 0;
  let prevElemAvg = Number.POSITIVE_INFINITY;

  rows.forEach((row, idx) => {
    const ref = anonymizeName(row.anonId, idx);

    // 1. 서식 1-1 직위 기재 순서 확인 (수석→초등→특수→보건→영양→사서→상담)
    const curOrder = ROLE_ORDER[row.role] ?? 99;
    if (curOrder < prevRoleOrder) {
      issues.push({
        id: `order-${idx}`,
        rowRef: ref,
        severity: 'warning',
        code: 'ROSTER_ROLE_ORDER',
        category: '서식1-1 정렬순서',
        message: `직위 기재 순서가 잘못되었습니다. (수석→초등→특수→보건→영양→사서→상담 순 권장, 현재 '${row.role}')`,
        ruleBasis: '서류작성요령 p.8 (서식 1-1 작성요령)',
        suggestion: '직위 순서 및 근평순위명부 순으로 행 순서를 정렬하세요.',
      });
    }
    prevRoleOrder = curOrder;

    // 2. 근평 평균 검증 (초등·특수·유치원 등)
    const { average } = calculateEvalAverage(row.score2024, row.score2025);
    if (typeof row.reportedAvg === 'number' && Math.abs(row.reportedAvg - average) > 0.002) {
      issues.push({
        id: `avg-${idx}`,
        rowRef: ref,
        severity: 'error',
        code: 'EVAL_AVG_MISMATCH',
        category: '근평 평균 오차',
        message: `기재된 근평 평균(${row.reportedAvg})과 산출 평균(${average.toFixed(3)})이 일치하지 않습니다.`,
        ruleBasis: '서류작성요령 p.5, p.9 (셋째자리까지, 넷째자리 반올림)',
        suggestion: `2024·2025 근평 평균을 ${average.toFixed(3)}으로 수정하세요.`,
      });
    }

    // 초등·특수 통합 순위명부 내림차순 확인
    if ((row.role === '초등' || row.role === '특수') && typeof row.reportedAvg === 'number') {
      if (row.reportedAvg > prevElemAvg + 0.001) {
        issues.push({
          id: `rank-sort-${idx}`,
          rowRef: ref,
          severity: 'warning',
          code: 'RANK_NOT_DESC',
          category: '서식1-2 순위순서',
          message: `근무평정 순위명부(초등-특수포함)가 고득점 순으로 정렬되지 않았습니다(${row.reportedAvg} > 직전 ${prevElemAvg}).`,
          ruleBasis: '서류작성요령 p.9 (서식 1-2)',
          suggestion: '근평 평균 다점자 순으로 순번을 재정렬하세요.',
        });
      }
      prevElemAvg = row.reportedAvg;
    }

    // 3. <별표9> 배점 일치 확인 (초등·특수·유치원)
    if (
      (row.role === '초등' || row.role === '특수' || row.role === '유치원' || row.role === '유치원특수') &&
      row.reportedRank &&
      row.totalApplicantsInRole &&
      typeof row.reportedRankPoint === 'number'
    ) {
      const lookup = lookupRankScore(row.totalApplicantsInRole, row.reportedRank);
      if (lookup.score !== null && Math.abs(lookup.score - row.reportedRankPoint) > 0.01) {
        issues.push({
          id: `rankpt-${idx}`,
          rowRef: ref,
          severity: 'error',
          code: 'RANK_POINT_MISMATCH',
          category: '내신순위점 오류',
          message: `총 ${row.totalApplicantsInRole}명 중 ${row.reportedRank}위 배점은 ${lookup.score}점이나 ${row.reportedRankPoint}점으로 기재되었습니다.`,
          ruleBasis: '인사관리세부기준 <별표9> (p.34)',
          suggestion: `NEIS 근평성적환산점을 ${lookup.score}점으로 정정하세요.`,
        });
      }
    }

    // 4. 보건·영양·사서 수/우/미/양 배점 검증
    if (
      (row.role === '보건' || row.role === '영양' || row.role === '사서') &&
      typeof row.reportedRankPoint === 'number'
    ) {
      const expected = calculateNonHomeroomEvalPoint(row.role, average);
      if (Math.abs(expected.score - row.reportedRankPoint) > 0.01) {
        issues.push({
          id: `nonhome-rankpt-${idx}`,
          rowRef: ref,
          severity: 'error',
          code: 'NONHOMEROOM_RANK_MISMATCH',
          category: '비교과 내신순위점 오류',
          message: `${row.role}교사 근평평균(${average.toFixed(2)}) 환산점은 ${expected.score}점(${expected.gradeLabel})이나 ${row.reportedRankPoint}점으로 기재되었습니다.`,
          ruleBasis: '서류작성요령 p.32 / 세부기준 제40조·제47조·제53조',
          suggestion: `내신순위점을 ${expected.score}점으로 정정하세요.`,
        });
      }
    }

    // 5. 교직수당가산금(1) 자격 검증 (30년 이상 & 만 55세 이상)
    if (row.hasTeachingAllowance1 && (row.totalCareerYears < 30 || row.ageAsOf20270301 < 55)) {
      issues.push({
        id: `allow1-${idx}`,
        rowRef: ref,
        severity: 'error',
        code: 'ALLOWANCE1_MISMATCH',
        category: '교직수당가산금(1) 오류',
        message: `교직수당가산금(1) 대상자로 표시되었으나 요건 미충족(경력 ${row.totalCareerYears}년, 만 ${row.ageAsOf20270301}세).`,
        ruleBasis: '서류작성요령 p.4, p.57 (30년 이상 & 2027.3.1.자 만 55세 이상)',
        suggestion: 'NEIS 기본사항에서 교직가산금지급대상을 "아니오"로 수정하세요.',
      });
    }

    // 6. 정기전보 소요연한 미달인데 '정기'로 표기된 경우
    const spec = ROLE_GRADE_POINT_SPECS[row.role];
    const reqYears = spec.serviceLimit[row.grade];
    if (row.transferType === '정기' && row.yearsAtSchool < reqYears) {
      issues.push({
        id: `years-${idx}`,
        rowRef: ref,
        severity: 'warning',
        code: 'REGULAR_YEARS_SHORT',
        category: '전보구분·근무연한',
        message: `'${row.grade}'급지 정기전보 소요연한은 ${reqYears}년이나 현임교 근무기간이 ${row.yearsAtSchool}년입니다(전임교 합산·신설교 예외 확인 필요).`,
        ruleBasis: '인사관리세부기준 제8조(전보 대상)',
        suggestion: '제8조제3항 전임교 합산 사유가 없다면 비정기/특례/초빙 여부를 확인하세요.',
      });
    }

    // 7. 희망교 및 희망구역 개수 검증
    if (row.role === '유치원' || row.role === '유치원특수') {
      if (row.transferType === '정기' && row.preferredSchoolsCount !== 15) {
        issues.push({
          id: `kinder-hope-${idx}`,
          rowRef: ref,
          severity: 'warning',
          code: 'KINDER_HOPE_COUNT',
          category: '희망유치원 수',
          message: `유치원 정기전보는 전입 가능 유치원 15개를 입력해야 하나 ${row.preferredSchoolsCount}개가 입력되었습니다.`,
          ruleBasis: '서류작성요령 p.4, p.31',
          suggestion: '희망유치원 15개(구역 미기재) 입력 여부를 확인하세요.',
        });
      }
      if (row.preferredZonesCount > 0) {
        issues.push({
          id: `kinder-zone-${idx}`,
          rowRef: ref,
          severity: 'error',
          code: 'KINDER_ZONE_FORBIDDEN',
          category: '유치원 구역 오기재',
          message: '유치원(특수 포함) 전보내신서에는 희망구역을 기재하지 않습니다.',
          ruleBasis: '서류작성요령 p.4 하단 주석',
          suggestion: '희망구역 입력값을 삭제하세요.',
        });
      }
    } else if (row.transferType === '초빙') {
      if (row.preferredSchoolsCount !== 1) {
        issues.push({
          id: `invite-hope-${idx}`,
          rowRef: ref,
          severity: 'error',
          code: 'INVITED_HOPE_COUNT',
          category: '초빙 희망교 오류',
          message: `초빙교사는 희망학교 1교(관내 또는 청간 택1)만 입력해야 하나 ${row.preferredSchoolsCount}교가 입력되었습니다.`,
          ruleBasis: '서류작성요령 p.4, p.51',
          suggestion: '전보구분(초빙) 및 희망교 1교 입력을 확인하세요.',
        });
      }
    } else if (row.transferType === '특별전보') {
      if (row.preferredSchoolsCount > 0) {
        issues.push({
          id: `special-punish-hope-${idx}`,
          rowRef: ref,
          severity: 'error',
          code: 'SPECIAL_PUNISH_HOPE',
          category: '특별전보 희망교 금지',
          message: '세부기준 제67조에 의한 특별전보 대상자는 희망교를 기재하지 않습니다.',
          ruleBasis: '서류작성요령 p.4, p.51',
          suggestion: '희망교 기재를 삭제하세요.',
        });
      }
    } else if (row.transferType === '특례') {
      const reason = row.specialReason || '';
      const is1Hope = /영어|발명|운동부|신설|3자녀/.test(reason);
      const is5Hope = /통폐합|휴폐교|폐교|학급감축|감축|가족|분리|중증/.test(reason);
      if (is1Hope && row.preferredSchoolsCount !== 1) {
        issues.push({
          id: `spec1-${idx}`,
          rowRef: ref,
          severity: 'error',
          code: 'SPECIAL_1HOPE_COUNT',
          category: '전보특례 희망교 수',
          message: `전보특례(${reason})는 희망교 1개만 입력해야 합니다(현재 ${row.preferredSchoolsCount}개).`,
          ruleBasis: '서류작성요령 p.4 (제12조 ①,②,⑧항)',
          suggestion: '지원청 사전협의된 1개교만 남기고 희망구역은 비우세요.',
        });
      } else if (is5Hope && row.preferredSchoolsCount > 5) {
        issues.push({
          id: `spec5-${idx}`,
          rowRef: ref,
          severity: 'error',
          code: 'SPECIAL_5HOPE_COUNT',
          category: '전보특례 희망교 수',
          message: `전보특례(${reason})는 5순위까지만 등록 가능합니다(현재 ${row.preferredSchoolsCount}개).`,
          ruleBasis: '서류작성요령 p.4, p.51 (제12조 ③,④,⑤,⑦항)',
          suggestion: '5순위까지 등록하고 인사학교군은 미기재 처리하세요.',
        });
      }
      if (reason.includes('영어') && row.grade === '가') {
        issues.push({
          id: `eng-ga-${idx}`,
          rowRef: ref,
          severity: 'warning',
          code: 'ENG_SPECIAL_GA_TO_GA',
          category: '영어특례 급지제한',
          message: '영어 교과전담 전보특례는 "가" 급지에서 "가" 급지로의 전보특례가 금지됩니다.',
          ruleBasis: '인사관리세부기준 제12조제1항제1호',
          suggestion: '희망교가 가급지인지 확인하세요.',
        });
      }
    } else if (row.role === '초등' || row.role === '수석') {
      // 일반 관내·청간 정기/비정기
      const zoneTarget = row.scope === '관내' ? expectedZoneCount : (row.hopeOffice ? OFFICE_ZONE_COUNT[row.hopeOffice] : 5);
      if (row.preferredSchoolsCount < 10) {
        issues.push({
          id: `hope10-${idx}`,
          rowRef: ref,
          severity: 'error',
          code: 'HOPE_SCHOOLS_UNDER_10',
          category: '희망교 누락',
          message: `희망학교 10개를 모두 입력해야 하나 ${row.preferredSchoolsCount}개만 입력되었습니다.`,
          ruleBasis: '서류작성요령 p.4, p.51, p.57',
          suggestion: '10순위까지 누락 없이 입력되었는지 확인하세요.',
        });
      }
      if (row.preferredZonesCount !== zoneTarget) {
        issues.push({
          id: `zone-${idx}`,
          rowRef: ref,
          severity: 'error',
          code: 'HOPE_ZONES_MISMATCH',
          category: '희망구역 수 오류',
          message: `${row.scope}전보 희망구역은 ${zoneTarget}개(${row.scope === '관내' ? `${office} ${zoneTarget}구역` : '희망청 기준'}) 모두 입력해야 하나 ${row.preferredZonesCount}개입니다.`,
          ruleBasis: '서류작성요령 p.4, p.51',
          suggestion: `희망구역 ${zoneTarget}개 전체 순위를 입력했는지 확인하세요.`,
        });
      }
    } else if (
      row.role === '특수' ||
      row.role === '보건' ||
      row.role === '영양' ||
      row.role === '사서' ||
      row.role === '전문상담'
    ) {
      const zoneTarget =
        row.scope === '관내'
          ? expectedZoneCount
          : row.hopeOffice
          ? OFFICE_ZONE_COUNT[row.hopeOffice]
          : 5;
      if (row.preferredSchoolsCount <= 0) {
        issues.push({
          id: `hope-empty-${idx}`,
          rowRef: ref,
          severity: 'error',
          code: 'HOPE_SCHOOLS_EMPTY',
          category: '희망교 누락',
          message: `${row.role}교사 ${row.transferType}전보는 희망학교를 입력해야 하나 0개로 기재되었습니다.`,
          ruleBasis: '서류작성요령 p.4, p.51',
          suggestion: '전입 가능 학교(최대 10순위)를 누락 없이 입력했는지 확인하세요.',
        });
      } else if (row.preferredSchoolsCount < 10) {
        issues.push({
          id: `hope-spec-${idx}`,
          rowRef: ref,
          severity: 'warning',
          code: 'HOPE_SCHOOLS_SPECIAL_CHECK',
          category: '희망교 수 확인',
          message: `${row.role}교사 희망학교가 ${row.preferredSchoolsCount}개(10개 미만) 입력되었습니다. 전입 가능교 전체 입력 여부를 확인하세요.`,
          ruleBasis: '서류작성요령 p.4, p.51',
          suggestion: '전입 가능 학교 수가 10교 이상인 경우 10순위까지 모두 입력해야 합니다.',
        });
      }
      if (row.preferredZonesCount !== zoneTarget) {
        issues.push({
          id: `zone-spec-${idx}`,
          rowRef: ref,
          severity: row.role === '특수' ? 'error' : 'warning',
          code: 'HOPE_ZONES_MISMATCH',
          category: '희망구역 수 오류',
          message: `${row.role}교사 ${row.scope}전보 희망구역(${row.preferredZonesCount}개)이 ${row.scope === '관내' ? `${office} ${zoneTarget}구역` : '희망청 기준'}(${zoneTarget}개)과 다릅니다.`,
          ruleBasis: '서류작성요령 p.4, p.51',
          suggestion: `희망구역 ${zoneTarget}개(또는 시단위 전보 기준 예외 여부)를 확인하세요.`,
        });
      }
    }

    // 8. 가산점 텍스트 내 중복 의심 키워드 검사 (전보우대 중복, 보직+학폭, 방과후+교육복지 등)
    const bonusText = row.bonusDetailsText || '';
    if (bonusText) {
      const prefMatches = [
        /국가유공자/.test(bonusText),
        /순직/.test(bonusText),
        /교직수당|가산금/.test(bonusText),
        /장애|노부모/.test(bonusText),
        /[123]자녀|다자녀/.test(bonusText),
        /임신|만\s*2세/.test(bonusText),
      ].filter(Boolean).length;
      if (prefMatches >= 2) {
        issues.push({
          id: `txt-pref-${idx}`,
          rowRef: ref,
          severity: 'error',
          code: 'TEXT_PREF_DUP',
          category: '가산점 중복 의심',
          message: `가산점 내역("${bonusText}")에 전보우대 항목이 2종 이상 포함되어 있습니다. 전보우대는 중복 적용 불가입니다.`,
          ruleBasis: '인사관리세부기준 제9조제2항제2호5) / 서류작성요령 p.48',
          suggestion: '전보우대 중 최상위 1종만 남기고 삭제하세요.',
        });
      }
      if (/방과후|돌봄/.test(bonusText) && /교육복지/.test(bonusText)) {
        issues.push({
          id: `txt-after-wel-${idx}`,
          rowRef: ref,
          severity: 'error',
          code: 'TEXT_AFTER_WELFARE_DUP',
          category: '가산점 중복 의심',
          message: '가산점 내역에 방과후·돌봄 유공과 교육복지우선지원사업이 함께 기재되었습니다.',
          ruleBasis: '인사관리세부기준 제9조제2항제2호11)',
          suggestion: '2017.3.1. 이후 중복 적용 불가 항목입니다.',
        });
      }
      if (/통학차량/.test(bonusText) && /보직/.test(bonusText)) {
        issues.push({
          id: `txt-bus-head-${idx}`,
          rowRef: ref,
          severity: 'warning',
          code: 'TEXT_BUS_HEAD_DUP',
          category: '2027 신설 중복 점검',
          message: '통학차량 담당(21호)과 보직교사(16호)가 함께 기재되었습니다. 동일 기간 중복 시 불가입니다.',
          ruleBasis: '2027 인사관리세부기준 제9조제2항제2호21)',
          suggestion: '동일 학년도 중복 입력이 아닌지 증빙 기간을 확인하세요.',
        });
      }
    }
  });

  return issues;
}

/**
 * 서식 1-4 / 1-5 충원(세부)계획표 수식 및 50% 초과 검증
 */
export function auditStaffingPlan(rows: StaffingPlanRow[]): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const r of rows) {
    const outSum = r.intraOut + r.interOut + r.otherOut;
    const calcRemaining = r.teachers2026 - outSum;
    const calcGeneralInbound =
      r.quota2027 -
      (calcRemaining + r.vacanciesReturning + r.inboundTransfer + r.inboundNew + r.inboundInvited + r.inboundSpecial);
    const calcTotalInbound =
      r.vacanciesReturning + r.inboundTransfer + r.inboundNew + r.inboundInvited + r.inboundSpecial + calcGeneralInbound;

    if (typeof r.reportedRemaining === 'number' && r.reportedRemaining !== calcRemaining) {
      issues.push({
        id: `plan-rem-${r.role}`,
        rowRef: `${r.role}교사`,
        severity: 'error',
        code: 'PLAN_REMAINING_MISMATCH',
        category: '잔류자 산식 오류',
        message: `${r.role} 잔류자 기재값(${r.reportedRemaining}명)이 산식 결과(2026교사 ${r.teachers2026} - 감소계 ${outSum} = ${calcRemaining}명)와 다릅니다.`,
        ruleBasis: '서류작성요령 p.13 (5. 잔류자 자동계산)',
        suggestion: '감소 인원 또는 복직 동시전보(1. 2026년 교사수) 반영 여부를 재확인하세요.',
      });
    }

    if (calcRemaining < 0) {
      issues.push({
        id: `plan-neg-rem-${r.role}`,
        rowRef: `${r.role}교사`,
        severity: 'error',
        code: 'PLAN_NEGATIVE_REMAINING',
        category: '잔류자 음수 오류',
        message: `${r.role} 감소계(${outSum}명)가 2026 교사수(${r.teachers2026}명)를 초과했습니다.`,
        ruleBasis: '서류작성요령 p.13 (1. 2026년 교사수 누락 흔한 오류)',
        suggestion: '정원외교사 복직·복귀 동시전보자 인원을 [1. 2026년 교사수]에 합산했는지 확인하세요.',
      });
    }

    if (calcGeneralInbound < 0) {
      issues.push({
        id: `plan-neg-gen-${r.role}`,
        rowRef: `${r.role}교사`,
        severity: 'error',
        code: 'PLAN_OVER_QUOTA',
        category: '일반전입 음수(과원)',
        message: `${r.role} 일반전입 계산값이 ${calcGeneralInbound}명(음수)입니다. 2027 정원(${r.quota2027}명) 대비 잔류·충원 합계가 초과됩니다.`,
        ruleBasis: '서류작성요령 p.13 (10. 일반전입 산식)',
        suggestion: '2027 예상 교사정원, 공석 복직자, 또는 학급감축 과원 전출(기타감소) 반영을 확인하세요.',
      });
    }

    if (typeof r.reportedGeneralInbound === 'number' && r.reportedGeneralInbound !== calcGeneralInbound) {
      issues.push({
        id: `plan-gen-diff-${r.role}`,
        rowRef: `${r.role}교사`,
        severity: 'error',
        code: 'PLAN_GENERAL_MISMATCH',
        category: '일반전입 산식 불일치',
        message: `${r.role} 일반전입 기재값(${r.reportedGeneralInbound}) ≠ 산식 결과(${calcGeneralInbound}).`,
        ruleBasis: '서류작성요령 p.13',
        suggestion: '충원세부계획표 엑셀 수식 훼손 여부를 점검하세요.',
      });
    }

    if (typeof r.reportedTotalInbound === 'number' && r.reportedTotalInbound !== calcTotalInbound) {
      issues.push({
        id: `plan-tot-in-${r.role}`,
        rowRef: `${r.role}교사`,
        severity: 'error',
        code: 'PLAN_TOTAL_INBOUND_MISMATCH',
        category: '충원합계 산식 불일치',
        message: `${r.role} 충원합계 기재값(${r.reportedTotalInbound}명) ≠ 산식 결과(${calcTotalInbound}명).`,
        ruleBasis: '서류작성요령 p.13 (11. 충원합계)',
        suggestion: '공석복직·전입·신규·초빙·특례·일반전입 합계 수식을 점검하세요.',
      });
    }

    if (
      typeof r.reportedRemaining === 'number' ||
      typeof r.reportedTotalInbound === 'number'
    ) {
      const effRemaining =
        typeof r.reportedRemaining === 'number' ? r.reportedRemaining : calcRemaining;
      const effTotalInbound =
        typeof r.reportedTotalInbound === 'number' ? r.reportedTotalInbound : calcTotalInbound;
      if (effTotalInbound + effRemaining !== r.quota2027) {
        issues.push({
          id: `plan-quota-${r.role}`,
          rowRef: `${r.role}교사`,
          severity: 'error',
          code: 'PLAN_QUOTA_MISMATCH',
          category: '정원 합계 불일치',
          message: `${r.role} 기재 충원합계(${effTotalInbound}) + 잔류자(${effRemaining}) ≠ 2027 정원(${r.quota2027}).`,
          ruleBasis: '서류작성요령 p.13 (11. 충원합계)',
          suggestion: '기재된 잔류자·충원합계와 2027 교사정원의 합계를 일치시키세요.',
        });
      }
    }

    // 50% 초과 제한 점검 (특수학급 담당 교사는 50% 초과 허용 - 제24조제3호)
    const transferOut = r.intraOut + r.interOut;
    if (r.teachers2026 > 0 && transferOut / r.teachers2026 > 0.5) {
      if (r.role === '특수' || r.role === '유치원특수') {
        issues.push({
          id: `plan-50-special-${r.role}`,
          rowRef: `${r.role}교사`,
          severity: 'info',
          code: 'PLAN_50_SPECIAL_EXEMPT',
          category: '50% 초과 예외',
          message: `${r.role}교사 전출 비율(${transferOut}/${r.teachers2026})이 50%를 초과하나, 세부기준 제24조제3호·제32조제3호에 따라 특수학급 담당교사는 50% 초과 허용됩니다.`,
          ruleBasis: '인사관리세부기준 제24조제3호 / 제32조제3호',
          suggestion: '특수교사 예외 적용 확인.',
        });
      } else {
        issues.push({
          id: `plan-50-${r.role}`,
          rowRef: `${r.role}교사`,
          severity: 'warning',
          code: 'PLAN_OVER_50_PERCENT',
          category: '50% 초과 제한',
          message: `${r.role}교사 전출 예정(${transferOut}명)이 2026년 교사수(${r.teachers2026}명)의 50%를 초과합니다.`,
          ruleBasis: '인사관리세부기준 제8조제2항',
          suggestion: '50% 초과 전보유예 대상자 선정(서식 3·제8조제2항) 또는 부득이한 사유 확인이 필요합니다.',
        });
      }
    }
  }

  return issues;
}
