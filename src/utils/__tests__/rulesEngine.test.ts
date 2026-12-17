import { describe, expect, it } from 'vitest';
import {
  anonymizeName,
  auditStaffingPlan,
  auditTransferRoster,
  calculateEvalAverage,
  calculateGradePoint,
  evaluateFirstTransferTiming,
  evaluateInterDistrictEligibility,
  lookupRankScore,
  validateBonusPoints,
} from '../rulesEngine';

describe('근무평정 순위별 배점표 (<별표9>) 검증', () => {
  it('서류작성요령 p.39 예시(14명 중 1위)는 23.7점이어야 한다', () => {
    expect(lookupRankScore(14, 1).score).toBe(23.7);
  });

  it('6명 중 3위는 22.7점, 15명 중 8-9위는 22.3점, 40명 중 39위는 20.7점이어야 한다', () => {
    expect(lookupRankScore(6, 3).score).toBe(22.7);
    expect(lookupRankScore(15, 8).score).toBe(22.3);
    expect(lookupRankScore(15, 9).score).toBe(22.3);
    expect(lookupRankScore(40, 39).score).toBe(20.7);
    expect(lookupRankScore(1, 1).score).toBe(23.3);
  });

  it('근평 평균은 소수점 넷째자리에서 반올림하고, 근평 없을 시 85점이다', () => {
    expect(calculateEvalAverage(96.7, 95.0).average).toBe(95.85);
    expect(calculateEvalAverage(93.5, 92.8).average).toBe(93.15);
    expect(calculateEvalAverage(null, null).average).toBe(85);
  });
});

describe('급지점 및 급지 조정 경과규정(제7조제2항) 검증', () => {
  it('부민초(2027 나→가 상향) 기존 근무자는 나급지(4년 16점)를 적용한다', () => {
    const res = calculateGradePoint('초등', '가', 4, {
      adjusted2027: '나→가 (상향)',
      arrivedBefore2027: true,
    });
    expect(res.appliedGrade).toBe('나');
    expect(res.score).toBe(16);
  });

  it('특수교육순회교사 2년 이상 근무 시 24점이 적용된다', () => {
    const res = calculateGradePoint('특수', '라', 2, { isTouringSpecial: true });
    expect(res.score).toBe(24);
  });
});

describe('가산점 중복금지 및 2027 개정 규칙 검증', () => {
  it('전보우대 2종, 방과후+교육복지, 통학차량+보직, 1·6학년 합산 3점 초과를 모두 적발한다', () => {
    const res = validateBonusPoints(
      '초등',
      [
        { id: '1', key: 'preferential', label: '2자녀 부양자', score: 2, subType: 'child_2' },
        { id: '2', key: 'preferential', label: '만2세 미만 자녀', score: 2, subType: 'under2' },
        { id: '3', key: 'afterschool_care', label: '방과후 유공', score: 1, periodStart: '2025-03-01', periodEnd: '2026-02-28' },
        { id: '4', key: 'edu_welfare', label: '교육복지', score: 1, periodStart: '2025-03-01', periodEnd: '2026-02-28' },
        { id: '5', key: 'school_bus', label: '통학차량', score: 1.2, periodStart: '2027-03-01', periodEnd: '2028-02-28' },
        { id: '6', key: 'head_teacher', label: '보직교사', score: 1.2, periodStart: '2027-03-01', periodEnd: '2028-02-28' },
        { id: '7', key: 'grade6_homeroom', label: '6학년 담임', score: 2.4, periodStart: '2024-03-01', periodEnd: '2026-02-28' },
        { id: '8', key: 'grade1_homeroom', label: '1학년 담임', score: 1.2, periodStart: '2025-03-01', periodEnd: '2026-02-28' },
      ],
      { scope: '청간' }
    );
    const codes = res.issues.map((i) => i.code);
    expect(codes).toContain('BONUS_PREF_DUP');
    expect(codes).toContain('BONUS_AFTER_WELFARE_DUP');
    expect(codes).toContain('BONUS_BUS_HEAD_DUP');
    expect(codes).toContain('BONUS_G1_G6_CAP3');
  });
});

describe('최초 정기전보 도래시기(제8조제3항) 및 청간전보 자격(제13조)', () => {
  it('서류작성요령 p.33 예시: 가급지 2년6월 + 다급지 1년6월(25.9.1~27.2.28) 합산 시 27.3.1 전보 가능 & 가급지 점수', () => {
    const res = evaluateFirstTransferTiming({
      reason: 'overcapacity',
      isBothEduPowerSchools: false,
      prevGrade: '가',
      prevStartDate: '2023-03-01',
      prevEndDate: '2025-08-31',
      curGrade: '다',
      curStartDate: '2025-09-01',
      wantCombinePrev: true,
      childcareLeaveMonthsToAdd: 0,
    });
    expect(res.isEligible20270301).toBe(true);
    expect(res.appliedGradeForScore).toBe('가');
  });

  it('2018.3.1 이후 신규임용자가 최초 정기전보 도래 전 청간전보 시 차단한다', () => {
    const res = evaluateInterDistrictEligibility({
      role: '초등',
      appointedAfter20180301: true,
      wasIrregularInterDistrict: false,
      reachedFirstRegularTransfer: false,
      underDisciplinaryReview: false,
      has3Children: false,
      childBirthDatesAfterCutoff: false,
      hasSevereDisabledChild: false,
      residenceMonthsInTargetOffice: 36,
      isReTransferToPrevOffice: false,
      inDistrictTenureMonths: 24,
      hopeOfficeCount: 1,
    });
    expect(res.eligible).toBe(false);
    expect(res.blockReasons.length).toBeGreaterThan(0);
  });
});

describe('일괄 서류검토 및 충원계획표 산식 검증', () => {
  it('비식별화, 서부 4구역 누락, 교직수당가산금(1) 미충족, 순위점 불일치를 탐지한다', () => {
    expect(anonymizeName('홍길동', 0)).toBe('교원#01');
    const issues = auditTransferRoster(
      [
        {
          anonId: '홍길동',
          role: '초등',
          transferType: '정기',
          scope: '관내',
          grade: '나',
          yearsAtSchool: 4,
          totalCareerYears: 20,
          ageAsOf20270301: 45,
          score2024: 95,
          score2025: 95,
          reportedAvg: 95,
          reportedRank: 1,
          totalApplicantsInRole: 14,
          reportedRankPoint: 23.5, // 실제 23.7
          hasTeachingAllowance1: true, // 경력 30년 & 만55세 미달
          preferredSchoolsCount: 10,
          preferredZonesCount: 3, // 서부 4구역 미달
        },
      ],
      '서부'
    );
    const codes = issues.map((i) => i.code);
    expect(codes).toContain('RANK_POINT_MISMATCH');
    expect(codes).toContain('ALLOWANCE1_MISMATCH');
    expect(codes).toContain('HOPE_ZONES_MISMATCH');
  });

  it('충원세부계획표 잔류자/일반전입 산식 불일치 및 특수학급 50% 초과 예외를 처리한다', () => {
    const issues = auditStaffingPlan([
      {
        role: '특수',
        quota2027: 2,
        teachers2026: 2,
        intraOut: 2, // 100% 전출 -> 특수는 info 예외
        interOut: 0,
        otherOut: 0,
        vacanciesReturning: 0,
        inboundTransfer: 0,
        inboundNew: 0,
        inboundInvited: 0,
        inboundSpecial: 0,
        reportedRemaining: 0,
        reportedGeneralInbound: 2,
        reportedTotalInbound: 2,
      },
    ]);
    expect(issues.some((i) => i.code === 'PLAN_50_SPECIAL_EXEMPT' && i.severity === 'info')).toBe(true);
    expect(issues.some((i) => i.severity === 'error')).toBe(false);
  });
});

import { extractRelevantRegulationContext, validateLocalhostEndpoint } from '../localAi';
import {
  ANNEX1_PRINCIPAL_SCHOOLS,
  ANNEX2_VICE_PRINCIPAL_SCHOOLS,
  ANNEX4_ALL_KINDERGARTENS,
  ANNEX5_HEALTH_SCHOOLS,
  ANNEX6_NUTRITION_SCHOOLS,
  ANNEX7_LIBRARIAN_SCHOOLS,
} from '../../data/annexGrades';
import { ELEMENTARY_SCHOOLS } from '../../data/schools';
import { PREFERENTIAL_OPTIONS_BY_ROLE } from '../../data/regulations';

describe('로컬 AI 보안 검증 (localhost 전용)', () => {
  it('127.0.0.1 및 localhost 주소만 허용하고 외부 서버 주소를 차단한다', () => {
    expect(validateLocalhostEndpoint('http://127.0.0.1:11434/')).toBe('http://127.0.0.1:11434');
    expect(validateLocalhostEndpoint('http://localhost:1234')).toBe('http://localhost:1234');
    expect(() => validateLocalhostEndpoint('https://api.openai.com/v1')).toThrow();
    expect(() => validateLocalhostEndpoint('http://192.168.0.10:11434')).toThrow();
  });

  it('질문 키워드에 맞는 2027 규정 조문 컨텍스트를 발췌한다', () => {
    const ctx = extractRelevantRegulationContext('통학차량 담당 교사와 보직교사 중복');
    expect(ctx).toContain('통학차량');
  });
});

describe('2027 세부기준 <별표1~7> 정합성 및 직급별 급지·가산점 검증', () => {
  it('<별표1~7> 전체 학교·유치원 수가 PDF 원문 소계와 100% 일치한다', () => {
    expect(ANNEX1_PRINCIPAL_SCHOOLS.filter((s) => s.schoolType === '초등').length).toBe(294);
    expect(ANNEX1_PRINCIPAL_SCHOOLS.filter((s) => s.schoolType === '단설유치원').length).toBe(36);
    expect(ANNEX2_VICE_PRINCIPAL_SCHOOLS.filter((s) => s.schoolType === '초등').length).toBe(294);
    expect(ANNEX2_VICE_PRINCIPAL_SCHOOLS.filter((s) => s.schoolType === '단설유치원').length).toBe(36);
    expect(ELEMENTARY_SCHOOLS.length).toBe(294);
    expect(ANNEX4_ALL_KINDERGARTENS.length).toBe(138);
    expect(ANNEX4_ALL_KINDERGARTENS.filter((k) => k.office === '서부').length).toBe(22);
    expect(ANNEX5_HEALTH_SCHOOLS.length).toBe(301);
    expect(ANNEX6_NUTRITION_SCHOOLS.length).toBe(380);
    expect(ANNEX7_LIBRARIAN_SCHOOLS.length).toBe(294);
  });

  it('동일 학교(서부 낙동초)의 직급별 급지가 별표마다 정확히 다르다', () => {
    expect(ELEMENTARY_SCHOOLS.find((s) => s.office === '서부' && s.name === '낙동초')?.grade).toBe('가');
    expect(ANNEX5_HEALTH_SCHOOLS.find((s) => s.office === '서부' && s.name === '낙동')?.grade).toBe('라');
    expect(ANNEX6_NUTRITION_SCHOOLS.find((s) => s.office === '서부' && s.name === '낙동')?.grade).toBe('다');
    expect(ANNEX7_LIBRARIAN_SCHOOLS.find((s) => s.office === '서부' && s.name === '낙동')?.grade).toBe('라');
  });

  it('보건·영양·사서 전보우대 점수가 PDF(제40·47·53조)와 일치한다', () => {
    expect(PREFERENTIAL_OPTIONS_BY_ROLE['보건'].find((o) => o.id === 'child_1')?.score).toBe(0.5);
    expect(PREFERENTIAL_OPTIONS_BY_ROLE['보건'].find((o) => o.id === 'elderly_55')?.score).toBe(1);
    expect(PREFERENTIAL_OPTIONS_BY_ROLE['보건'].find((o) => o.id === 'elderly_parent')?.score).toBe(0.5);
    expect(PREFERENTIAL_OPTIONS_BY_ROLE['영양'].length).toBe(3);
    expect(PREFERENTIAL_OPTIONS_BY_ROLE['영양'].find((o) => o.id === 'elderly_parent')?.score).toBe(0.5);
    expect(PREFERENTIAL_OPTIONS_BY_ROLE['사서'].find((o) => o.id === 'elderly_55')?.score).toBe(1);
  });

  it('직급별 중복금지·상한초과·연령미달 오류를 정확히 탐지한다', () => {
    const kRes = validateBonusPoints(
      '유치원',
      [
        { id: 'k1', key: 'kinder_single_center', label: '단설', score: 1.5, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
        { id: 'k2', key: 'kinder_dispatch', label: '파견', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
      ],
      { scope: '관내' }
    );
    expect(kRes.issues.some((i) => i.code === 'KINDER_SINGLE_DISPATCH_DUP')).toBe(true);

    const ksRes = validateBonusPoints(
      '유치원특수',
      [{ id: 'ks1', key: 'special_crowded_class', label: '과밀학급', score: 2.5, periodStart: '2026-03-01', periodEnd: '2028-02-28' }],
      { scope: '관내' }
    );
    expect(ksRes.issues.some((i) => i.code === 'KINDER_SPEC_CROWDED_CAP2')).toBe(true);

    const nRes = validateBonusPoints(
      '영양',
      [{ id: 'n1', key: 'award', label: '표창', score: 2.0 }],
      { scope: '관내' }
    );
    expect(nRes.issues.some((i) => i.code === 'BONUS_AWARD_CAP')).toBe(true);

    const hRes = validateBonusPoints(
      '보건',
      [{ id: 'h1', key: 'preferential', label: '고령자', score: 1, subType: 'elderly_55' }],
      { scope: '관내', ageAsOf20270301: 52 }
    );
    expect(hRes.issues.some((i) => i.code === 'BONUS_ELDERLY_AGE')).toBe(true);

    const lRes = validateBonusPoints(
      '사서',
      [{ id: 'l1', key: 'librarian_research_school', label: '연구학교', score: 1.5, periodStart: '2027-03-01', periodEnd: '2028-02-28' }],
      { scope: '관내' }
    );
    expect(lRes.issues.some((i) => i.code === 'LIB_RESEARCH_CAP1')).toBe(true);
  });
});

import { QA_EVIDENCE_CARDS } from '../../data/qaKnowledgeBase';
import {
  detectPiiInQuery,
  parseJevKeyText,
  rankQaCardsLocally,
  validateJevEndpoint,
} from '../jevClient';

describe('교원·교장 문의 PDF 근거응대(Jev & 로컬 폴백) 검증', () => {
  it('PDF 3종 근거 카드 30건이 모두 출처(pdfRef)와 핵심답변을 보유한다', () => {
    expect(QA_EVIDENCE_CARDS.length).toBe(30);
    for (const c of QA_EVIDENCE_CARDS) {
      expect(c.pdfRef.trim().length).toBeGreaterThan(3);
      expect(c.directAnswer.trim().length).toBeGreaterThan(10);
      expect(c.followUpChecks.length).toBeGreaterThan(0);
    }
  });

  it('주민등록번호·전화번호·이메일 등 개인정보 감지 시 외부 전송을 차단한다', () => {
    expect(detectPiiInQuery('850101-1234567 교사의 가산점')).toContain('주민등록번호 형식');
    expect(detectPiiInQuery('연락처 010-1234-5678 문의')).toContain('전화·휴대전화번호');
    expect(detectPiiInQuery('teacher@pen.go.kr 답변')).toContain('이메일 주소');
    expect(detectPiiInQuery('과원으로 이동한 교사가 육아휴직 6개월 합산할 수 있나요?')).toEqual([]);
  });

  it('허용된 TypeSafe Jev 도메인만 통과시키고 키 텍스트를 안전하게 파싱한다', () => {
    expect(validateJevEndpoint('https://api.typesafe.ai/v1/systemone')).toBe('https://api.typesafe.ai/v1/systemone');
    expect(() => validateJevEndpoint('http://api.typesafe.ai/v1/systemone')).toThrow();
    expect(() => validateJevEndpoint('https://evil.example.com/v1')).toThrow();
    expect(parseJevKeyText('\uFEFFTYPESAFE_API_KEY="api_test_123"\n')).toBe('api_test_123');
    expect(parseJevKeyText('api_raw_key_456\r\n')).toBe('api_raw_key_456');
  });

  it('오프라인 로컬 매칭에서 스쿨버스/부장 질의 시 통학차량·보직 근거 카드를 우선 반환한다', () => {
    const res = rankQaCardsLocally('스쿨버스 업무를 맡은 부장교사 가산점 중복되나요?');
    expect(res.matches[0]?.card.id).toBe('qa-15-school-bus-merged');
    expect(res.matches.some((m) => m.card.id === 'qa-14-homeroom-head-violence')).toBe(true);
  });
});

import * as XLSX from 'xlsx';
import { getLocalDateString, sanitizeReviewRecords } from '../recordValidator';
import { parseRosterWorkbook } from '../excelHelper';

describe('QA 보고서 회귀 검증 (v1.0.3: D-01 ~ D-12 & 별표9 전수)', () => {
  it('D-01: 손상되거나 부분 누락된 JSON 백업을 안전 검증·복구하고 비정상 스키마를 거부한다', () => {
    expect(sanitizeReviewRecords(null).valid).toBe(false);
    expect(sanitizeReviewRecords([]).valid).toBe(false);
    expect(sanitizeReviewRecords('bad').valid).toBe(false);
    expect(sanitizeReviewRecords({ unknownSchoolId: { status: '검토완료' } }).valid).toBe(false);

    const targetSchool = ELEMENTARY_SCHOOLS[0];
    const partialRes = sanitizeReviewRecords({
      [targetSchool.id]: {
        schoolId: targetSchool.id,
        status: 'INVALID_STATUS',
        applicantCount: -3,
      },
    });
    expect(partialRes.valid).toBe(true);
    expect(partialRes.repairedCount).toBe(1);
    const rec = partialRes.records[targetSchool.id];
    expect(rec.status).toBe('미제출');
    expect(rec.applicantCount).toBe(0);
    expect(Object.keys(rec.checklist)).toHaveLength(7);
    expect(Object.values(rec.checklist).every((v) => typeof v === 'boolean')).toBe(true);
  });

  it('D-08: getLocalDateString은 로컬 달력 날짜(YYYY-MM-DD)를 정확히 반환한다', () => {
    const localEarlyMorning = new Date(2027, 2, 1, 0, 30, 0);
    expect(getLocalDateString(localEarlyMorning)).toBe('2027-03-01');
  });

  it('D-02 & D-05: 유치원특수·전문상담 파싱 및 남부 5구역 기본값 적용 시 오탐이 없어야 한다', () => {
    const rowsInput = [
      {
        관리번호: '교원#01',
        직위: '유치원특수',
        전보범위: '관내',
        전보종류: '정기',
        현임교급지: '나',
        현임교근무년수: 4,
        총교육경력: 10,
        만연령: 35,
        '2024근평': 95,
        '2025근평': 95,
        근평평균: 95,
        근평순위: 1,
        총전보대상자수: 1,
        내신순위점: 23.3,
        희망학교수: 15,
      },
      {
        관리번호: '교원#02',
        직위: '전문상담',
        전보범위: '관내',
        전보종류: '정기',
        현임교급지: '나',
        현임교근무년수: 4,
        총교육경력: 8,
        만연령: 33,
        '2024근평': 96,
        '2025근평': 96,
        근평평균: 96,
      },
      {
        관리번호: '교원#03',
        직위: '초등',
        전보범위: '관내',
        전보종류: '정기',
        현임교급지: '다',
        현임교근무년수: 3,
        총교육경력: 12,
        만연령: 37,
        '2024근평': 95,
        '2025근평': 95,
        근평평균: 95,
        근평순위: 1,
        총전보대상자수: 14,
        내신순위점: 23.7,
        희망학교수: 10,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(rowsInput);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '명부');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const parsed = parseRosterWorkbook(buf, true, '남부');
    expect(parsed.rows[0].role).toBe('유치원특수');
    expect(parsed.rows[0].preferredZonesCount).toBe(0);
    expect(parsed.rows[1].role).toBe('전문상담');
    expect(parsed.rows[1].preferredZonesCount).toBe(5);
    expect(parsed.rows[2].preferredZonesCount).toBe(5);

    const nambuIssues = auditTransferRoster(parsed.rows, '남부');
    expect(nambuIssues.some((i) => i.code === 'HOPE_ZONES_MISMATCH')).toBe(false);
  });

  it('D-03: 교육활동우수교원(15호)과 6학년 담임·보직·학폭 중복 및 인정기간 만료를 검출한다', () => {
    const res = validateBonusPoints(
      '초등',
      [
        {
          id: 'ex1',
          key: 'excellent_edu_legacy',
          label: '교육활동우수교원(15호)',
          score: 1.0,
          periodStart: '2018-03-01',
          periodEnd: '2019-06-30',
        },
        {
          id: 'g6',
          key: 'grade6_homeroom',
          label: '6학년 담임경력',
          score: 1.0,
          periodStart: '2018-03-01',
          periodEnd: '2019-02-28',
        },
        {
          id: 'hd',
          key: 'head_teacher',
          label: '보직교사 경력',
          score: 1.0,
          periodStart: '2018-03-01',
          periodEnd: '2019-02-28',
        },
        {
          id: 'sv',
          key: 'school_violence',
          label: '학교폭력업무담당',
          score: 1.0,
          periodStart: '2018-03-01',
          periodEnd: '2019-02-28',
        },
      ],
      { scope: '관내' }
    );
    const dupIssues = res.issues.filter((i) => i.code === 'BONUS_EXCELLENT_EDU_DUP');
    expect(dupIssues).toHaveLength(3);
    expect(res.issues.some((i) => i.code === 'BONUS_EXCELLENT_EDU_SUNSET')).toBe(true);
  });

  it('D-04: 충원계획표 기재 충원합계(reportedTotalInbound) 및 정원 합계 불일치를 검출한다', () => {
    const issues = auditStaffingPlan([
      {
        role: '초등',
        quota2027: 65,
        teachers2026: 69,
        intraOut: 13,
        interOut: 2,
        otherOut: 9,
        vacanciesReturning: 2,
        inboundTransfer: 2,
        inboundNew: 0,
        inboundInvited: 1,
        inboundSpecial: 1,
        reportedRemaining: 45,
        reportedGeneralInbound: 14,
        reportedTotalInbound: 18, // 실제 충원합계 20, 45+18 != 65
      },
    ]);
    const codes = issues.map((i) => i.code);
    expect(codes).toContain('PLAN_TOTAL_INBOUND_MISMATCH');
    expect(codes).toContain('PLAN_QUOTA_MISMATCH');
  });

  it('D-07: 특수·보건·영양·사서·전문상담 희망교·희망구역 누락을 검출한다', () => {
    const issues = auditTransferRoster(
      [
        {
          anonId: '교원#01',
          role: '특수',
          transferType: '정기',
          scope: '관내',
          grade: '나',
          yearsAtSchool: 4,
          totalCareerYears: 10,
          ageAsOf20270301: 35,
          score2024: 95,
          score2025: 95,
          hasTeachingAllowance1: false,
          preferredSchoolsCount: 0,
          preferredZonesCount: 3,
        },
        {
          anonId: '교원#02',
          role: '보건',
          transferType: '정기',
          scope: '관내',
          grade: '다',
          yearsAtSchool: 3,
          totalCareerYears: 10,
          ageAsOf20270301: 36,
          score2024: 96,
          score2025: 96,
          hasTeachingAllowance1: false,
          preferredSchoolsCount: 6,
          preferredZonesCount: 2,
        },
      ],
      '서부'
    );
    const codes = issues.map((i) => i.code);
    expect(codes).toContain('HOPE_SCHOOLS_EMPTY');
    expect(codes).toContain('HOPE_SCHOOLS_SPECIAL_CHECK');
    expect(codes.filter((c) => c === 'HOPE_ZONES_MISMATCH')).toHaveLength(2);
  });

  it('D-12: 최초 정기전보 도래시기 입력값이 공란이거나 역전되면 inputError를 반환한다', () => {
    const emptyDateRes = evaluateFirstTransferTiming({
      reason: 'overcapacity',
      isBothEduPowerSchools: false,
      prevGrade: '가',
      prevStartDate: '',
      prevEndDate: '',
      curGrade: '다',
      curStartDate: '',
      wantCombinePrev: false,
      childcareLeaveMonthsToAdd: 0,
    });
    expect(emptyDateRes.isEligible20270301).toBe(false);
    expect(emptyDateRes.inputError).toBeTruthy();

    const reversedPrevRes = evaluateFirstTransferTiming({
      reason: 'overcapacity',
      isBothEduPowerSchools: false,
      prevGrade: '가',
      prevStartDate: '2025-08-31',
      prevEndDate: '2023-03-01',
      curGrade: '다',
      curStartDate: '2025-09-01',
      wantCombinePrev: true,
      childcareLeaveMonthsToAdd: 0,
    });
    expect(reversedPrevRes.isEligible20270301).toBe(false);
    expect(reversedPrevRes.inputError).toBeTruthy();
  });

  it('<별표9> 1~40명 전체 행·열에서 결측 없이 [20.7, 23.7] 범위 및 단조 비증가를 만족한다', () => {
    for (let total = 1; total <= 40; total++) {
      let prevScore = 24;
      for (let rank = 1; rank <= total; rank++) {
        const res = lookupRankScore(total, rank);
        expect(res.score).not.toBeNull();
        const sc = res.score!;
        expect(sc).toBeGreaterThanOrEqual(20.7);
        expect(sc).toBeLessThanOrEqual(23.7);
        expect(sc).toBeLessThanOrEqual(prevScore);
        prevScore = sc;
      }
    }
  });
});

import {
  buildSavedQaItem,
  clearUnpinnedQaHistory,
  rehydrateQaResult,
  sanitizeImportedQaSearches,
  updateQaSearchMemo,
  upsertQaSearchEntry,
} from '../qaSavedSearches';

describe('2번탭 교원·교장 문의 검색 저장함·조회이력 검증', () => {
  it('동일 문의 재조회 시 중복을 제거하고 기존 고정(pinned) 및 메모를 유지한다', () => {
    const res1 = rankQaCardsLocally('스쿨버스 업무를 맡은 부장교사 가산점 중복되나요?');
    let list = upsertQaSearchEntry([], res1, {
      pin: true,
      memo: '2027 신설 규정 빈출',
      now: new Date(2026, 11, 14, 15, 10),
    });
    expect(list).toHaveLength(1);
    expect(list[0].pinned).toBe(true);
    expect(list[0].memo).toBe('2027 신설 규정 빈출');

    // 공백이 다른 동일 질의를 일반(pin 미지정) 재조회해도 기존 pinned와 memo 보존
    const res2 = rankQaCardsLocally('  스쿨버스  업무를 맡은 부장교사 가산점 중복되나요? ');
    list = upsertQaSearchEntry(list, res2, {
      now: new Date(2026, 11, 14, 15, 25),
    });
    expect(list).toHaveLength(1);
    expect(list[0].pinned).toBe(true);
    expect(list[0].memo).toBe('2027 신설 규정 빈출');
    expect(list[0].savedAt).toBe('2026-12-14 15:25');
  });

  it('저장 항목 및 메모에 개인식별정보가 포함되면 저장을 차단한다', () => {
    const cleanRes = rankQaCardsLocally('과원 전보 시 육아휴직 6개월 합산 가능한가요?');
    const piiQueryRes = { ...cleanRes, query: '850101-1234567 교사의 육아휴직 합산' };
    expect(() => buildSavedQaItem(piiQueryRes, { pinned: true })).toThrow();

    const list = upsertQaSearchEntry([], cleanRes, { pin: true });
    expect(() => updateQaSearchMemo(list, list[0].id, '연락처 010-1234-5678 확인')).toThrow();
  });

  it('rehydrateQaResult는 API 재호출 없이 저장 당시 근거 카드를 즉시 복원한다', () => {
    const res = rankQaCardsLocally('방과후 업무 담당 교사 가산점이 2027학년도에도 인정되나요?');
    const list = upsertQaSearchEntry([], res, { pin: true });
    const restored = rehydrateQaResult(list[0]);

    expect(restored.query).toBe(list[0].query);
    expect(restored.latencyMs).toBe(0);
    expect(restored.matches.length).toBeGreaterThan(0);
    expect(restored.matches[0].card.id).toBe(list[0].topCardIds[0]);
  });

  it('clearUnpinnedQaHistory는 일반 최근 기록만 비우고 고정된 북마크는 유지한다', () => {
    const q1 = rankQaCardsLocally('스쿨버스 담당 교사 가산점');
    const q2 = rankQaCardsLocally('급지 상향 부민초 경과조치');
    let list = upsertQaSearchEntry([], q1, { pin: true });
    list = upsertQaSearchEntry(list, q2, { pin: false });
    expect(list).toHaveLength(2);

    const cleared = clearUnpinnedQaHistory(list);
    expect(cleared).toHaveLength(1);
    expect(cleared[0].pinned).toBe(true);
    expect(cleared[0].query).toBe('스쿨버스 담당 교사 가산점');
  });

  it('백업 JSON 가져오기 시 개인정보 포함 항목과 비정상 스키마를 걸러낸다', () => {
    expect(sanitizeImportedQaSearches({ notAnArray: true }).valid).toBe(false);

    const validEntry = buildSavedQaItem(rankQaCardsLocally('서식8 표지 색상'), {
      pinned: true,
      memo: '노란색 확인',
    });
    const imported = sanitizeImportedQaSearches([
      validEntry,
      { id: 'bad-pii', query: '010-9999-8888 교사 문의', pinned: true },
      'invalid-row',
    ]);
    expect(imported.valid).toBe(true);
    expect(imported.items).toHaveLength(1);
    expect(imported.rejectedCount).toBe(2);
    expect(imported.items[0].memo).toBe('노란색 확인');
  });
});

import { searchExtendedOfficialData } from '../extendedKnowledgeSearch';

describe('1단계: 내장 2027 조문·서식·일정·별표1~8 통합 교차검색 검증', () => {
  it('학교명(낙동초) 질의 시 별표1~8 직급별 급지표를 즉시 조합하고 out_of_pdf를 해소한다', () => {
    const res = rankQaCardsLocally('낙동초의 초등·보건·영양·사서 직급별 급지는?');
    expect(res.answerStatus).toBe('clear_rule');
    expect(res.suggestedTab).toBe('regulations');
    const schoolHit = res.extendedHits?.find((h) => h.kind === 'school_grade');
    expect(schoolHit).toBeDefined();
    expect(schoolHit?.summary).toContain('초등(별표3): 가급지');
    expect(schoolHit?.summary).toContain('보건(별표5): 라');
    expect(schoolHit?.summary).toContain('영양(별표6·1군): 다');
    expect(schoolHit?.summary).toContain('사서(별표7): 라');
  });

  it('서식 1-5 질의 시 충원세부계획표 서식 작성요령(A3·사송)을 우선 반환한다', () => {
    const hits = searchExtendedOfficialData('서식 1-5 충원세부계획표 A3 제출 기준');
    const formHit = hits.find((h) => h.id === 'ext-form-서식 1-4 · 1-5');
    expect(formHit).toBeDefined();
    expect(formHit?.kind).toBe('form');
    expect(formHit?.relatedTab).toBe('forms');
  });

  it('전보유예·특례 제청 마감일 질의 시 2027 추진일정 카드를 반환한다', () => {
    const hits = searchExtendedOfficialData('전보유예 제청 마감일 언제인가요');
    expect(hits.some((h) => h.kind === 'schedule' && h.id === 'ext-sch-sch-3')).toBe(true);
  });

  it('조문 원문(다행복·IB학교 비정기) 질의 시 세부기준 제8조 공식 조문을 반환한다', () => {
    const hits = searchExtendedOfficialData('다행복학교 IB인증학교 지정 첫해 비정기 전출');
    const regHit = hits.find((h) => h.kind === 'regulation' && h.id === 'ext-reg-detail-art8');
    expect(regHit).toBeDefined();
    expect(regHit?.pdfRef).toContain('제8조');
  });
});

import {
  ASSISTANT_CHECKLIST,
  ASSISTANT_FLOW_STEPS,
  ASSISTANT_GLOSSARY,
  ASSISTANT_RESPONSE_TEMPLATES,
  HR_DOCUMENT_ANATOMIES,
} from '../../data/assistantWorkbook';
import {
  OFFICIAL_BOARDS,
  OFFICIAL_LAWS_AND_RULES,
  SEOBU_AND_PEN_QUICK_LINKS,
  STATIC_PORTAL_SNAPSHOT,
} from '../../data/lawAndPortalVault';
import {
  createAssistantExportPayload,
  parseAssistantImportJson,
  sanitizeAssistantWorkbookState,
} from '../assistantStorage';
import {
  createVaultExportPayload,
  parseVaultImportJson,
  sanitizeLawVaultState,
} from '../lawVaultStorage';

describe('실무사 업무가이드 & 법령·규약·내 자료실 검증', () => {
  it('실무사 워크북에 용어·6단계 체크리스트·핵심서식·초빙/승진/계약제/휴복직 해부가 모두 포함된다', () => {
    expect(ASSISTANT_GLOSSARY.length).toBeGreaterThanOrEqual(15);
    const stages = new Set(ASSISTANT_CHECKLIST.map((c) => c.stage));
    expect(stages.size).toBe(6);

    const docCodes = HR_DOCUMENT_ANATOMIES.map((d) => d.docCode);
    expect(docCodes).toContain('서식 1');
    expect(docCodes).toContain('서식 1-4 · 1-5');
    expect(docCodes).toContain('서식 8');
    expect(HR_DOCUMENT_ANATOMIES.some((d) => d.category === '초빙·시도간교류')).toBe(true);
    expect(HR_DOCUMENT_ANATOMIES.some((d) => d.category === '계약제·휴복직·복무')).toBe(true);
    expect(ASSISTANT_RESPONSE_TEMPLATES.some((t) => t.boundary === '장학사 확인후 안내')).toBe(
      true
    );
  });

  it('실무사 워크북 상태 정제(sanitizeAssistantWorkbookState)가 유효 항목만 보존한다', () => {
    const cleaned = sanitizeAssistantWorkbookState({
      checkedIds: ['chk-10-1', 'chk-10-1', '', 123],
      customTasks: [
        { id: 'c1', stage: '1단계', title: '초본 확인', memo: '완료대기', done: true },
        { title: '   ' },
      ],
      notes: { 'chk-10-1': '확인함', invalid: 99 },
    });
    expect(cleaned.checkedIds).toEqual(['chk-10-1']);
    expect(cleaned.customTasks).toHaveLength(1);
    expect(cleaned.customTasks[0].title).toBe('초본 확인');
    expect(cleaned.notes['chk-10-1']).toBe('확인함');
    expect(cleaned.notes.invalid).toBeUndefined();
  });

  it('부산·서부교육청 7개 공식 게시판과 상위 법령 URL이 모두 안전한 https:// 주소로 구성된다', () => {
    expect(OFFICIAL_BOARDS).toHaveLength(7);
    for (const b of OFFICIAL_BOARDS) {
      expect(b.listUrl.startsWith('https://')).toBe(true);
      expect(b.detailBaseUrl.startsWith('https://')).toBe(true);
      expect(Array.isArray(STATIC_PORTAL_SNAPSHOT[b.id])).toBe(true);
    }
    expect(OFFICIAL_LAWS_AND_RULES.length).toBeGreaterThanOrEqual(16);
    expect(HR_DOCUMENT_ANATOMIES.length).toBeGreaterThanOrEqual(18);
    expect(ASSISTANT_FLOW_STEPS).toHaveLength(5);
    for (const law of OFFICIAL_LAWS_AND_RULES) {
      expect(law.officialUrl.startsWith('https://')).toBe(true);
    }
    expect(SEOBU_AND_PEN_QUICK_LINKS.every((q) => q.url.startsWith('https://'))).toBe(true);
  });

  it('실무사 워크북 JSON 백업 내보내기/가져오기 및 2번 탭 법령·실무사서류 교차검색이 동작한다', () => {
    const wbState = sanitizeAssistantWorkbookState({
      checkedIds: ['chk-10-1'],
      customTasks: [
        { id: 'c1', stage: '1단계', title: '청간 초본 확인', memo: '형광펜 체크', done: false },
      ],
      notes: { 'chk-10-1': '확인 완료' },
    });
    const wbPayload = createAssistantExportPayload(wbState);
    const parsedWb = parseAssistantImportJson(wbPayload);
    expect(parsedWb.valid).toBe(true);
    if (parsedWb.valid) {
      expect(parsedWb.state.customTasks).toHaveLength(1);
      expect(parsedWb.state.notes['chk-10-1']).toBe('확인 완료');
    }
    expect(parseAssistantImportJson('{"foo":1}').valid).toBe(false);

    const lawHits = searchExtendedOfficialData('교육공무원법 휴직 복직 기간제교원');
    expect(lawHits.some((h) => h.kind === 'law' && h.relatedTab === 'lawVault')).toBe(true);

    const wbHits = searchExtendedOfficialData('보통고충심사청구 교육활동보호 사립유치원 인사서류');
    expect(wbHits.some((h) => h.kind === 'workbook' && h.relatedTab === 'assistantGuide')).toBe(
      true
    );
  });

  it('내 법령·규약 자료실 백업 JSON 내보내기/가져오기 및 URL 검증이 정확히 동작한다', () => {
    const state = sanitizeLawVaultState({
      pinnedIds: ['law-edu-public-act', 'law-edu-public-act'],
      memos: { 'law-edu-public-act': '제44조 휴직 확인', emptyMemo: '   ' },
      customEntries: [
        {
          id: 'pv-1',
          category: '웹링크',
          title: '안전 링크',
          refOrUrl: 'https://home.pen.go.kr/seobu/main.do',
          content: '서부청 메인',
          tags: ['서부청', '서부청'],
          pinned: true,
        },
        {
          id: 'pv-2',
          category: '웹링크',
          title: '위험 스킴 제거',
          refOrUrl: 'javascript:alert(1)',
          content: '차단 테스트',
        },
      ],
    });

    expect(state.pinnedIds).toEqual(['law-edu-public-act']);
    expect(state.memos.emptyMemo).toBeUndefined();
    expect(state.customEntries[0].tags).toEqual(['서부청']);
    expect(state.customEntries[1].refOrUrl).toBe('');

    const payload = createVaultExportPayload(state);
    const reimported = parseVaultImportJson(payload);
    expect(reimported.valid).toBe(true);
    if (reimported.valid) {
      expect(reimported.state.customEntries).toHaveLength(2);
      expect(reimported.state.memos['law-edu-public-act']).toBe('제44조 휴직 확인');
    }

    expect(parseVaultImportJson('{broken json').valid).toBe(false);
    expect(parseVaultImportJson('{"hello":"world"}').valid).toBe(false);
  });
});
