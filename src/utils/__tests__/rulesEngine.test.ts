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
