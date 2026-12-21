import { describe, expect, it } from 'vitest';
import { BONUS_PRESETS_BY_ROLE } from '../../data/regulations';
import { TeacherRole } from '../../types/transfer';
import {
  buildSelectedBonusExplanations,
  calculateTransferBonusPoints,
  countOfficialMonths,
  countOfficialYearsFromMonths,
  formatExplanationScript,
  getBonusPdfEvidence,
} from '../bonusAutoCalculator';
import { getOfficialPdfPage } from '../verbatimPdfSearch';

describe('bonusAutoCalculator — official period & year counting', () => {
  it('1. applies 15-day rule for months and 6-month rule for years', () => {
    expect(countOfficialMonths('2025-03-01', '2026-02-28')).toBe(12);
    expect(countOfficialMonths('2025-03-01', '2025-08-31')).toBe(6);
    expect(countOfficialMonths('2025-03-01', '2025-03-15')).toBe(1);
    expect(countOfficialMonths('2025-03-01', '2025-03-14')).toBe(0);

    expect(countOfficialYearsFromMonths(5)).toBe(0);
    expect(countOfficialYearsFromMonths(6)).toBe(1);
    expect(countOfficialYearsFromMonths(17)).toBe(1);
    expect(countOfficialYearsFromMonths(18)).toBe(2);
    expect(countOfficialYearsFromMonths(30)).toBe(3);
  });
});

describe('bonusAutoCalculator — official exceptions, overlap matrix & caps', () => {
  it('2. resolves forms p.48 exact composite example (8.600 -> 5.000)', () => {
    const res = calculateTransferBonusPoints(
      '초등',
      [
        { id: 'aw', key: 'award', label: '표창(교육감)', score: 1.0, tierId: 'minister_etc' },
        { id: 'g6', key: 'grade6_homeroom', label: '6학년 담임', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
        { id: 'hd', key: 'head_teacher', label: '보직교사', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
        { id: 'vl', key: 'school_violence', label: '학폭담당', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
        { id: 'p1', key: 'preferential', label: '2자녀', score: 2.0, subType: 'child_2' },
        { id: 'p2', key: 'preferential', label: '만2세미만', score: 2.0, subType: 'pregnant_or_under2' },
      ],
      { scope: '관내', ageAsOf20270301: 41, totalCareerYears: 16 }
    );
    expect(res.rawTotal).toBe(8.6);
    expect(res.deductedOverlap).toBe(3.2); // 학폭 1.2 + 우대1건 2.0
    expect(res.deductedCap).toBe(0.4); // 6담임+보직 2.4 -> 연 2.0
    expect(res.deductedException).toBe(0);
    expect(res.finalScore).toBe(5.0);
    expect(res.matrix.cells['head_teacher']['school_violence'].liveStatus).toBe('conflict_active');
    expect(res.matrix.cells['grade6_homeroom']['head_teacher'].liveStatus).toBe('cap_active');
  });

  it('3. handles grade6 + head_teacher pre-2020 forbidden vs post-2020 annual 2.0 cap', () => {
    const pre2020 = calculateTransferBonusPoints(
      '초등',
      [
        { id: 'g6', key: 'grade6_homeroom', label: '6담임', score: 1.2, periodStart: '2019-03-01', periodEnd: '2020-02-29' },
        { id: 'hd', key: 'head_teacher', label: '보직', score: 1.2, periodStart: '2019-03-01', periodEnd: '2020-02-29' },
      ],
      { scope: '관내' }
    );
    expect(pre2020.finalScore).toBe(1.2);
    expect(pre2020.deductedOverlap).toBe(1.2);

    const post2020 = calculateTransferBonusPoints(
      '초등',
      [
        { id: 'g6', key: 'grade6_homeroom', label: '6담임', score: 1.2, periodStart: '2021-03-01', periodEnd: '2022-02-28' },
        { id: 'hd', key: 'head_teacher', label: '보직', score: 1.2, periodStart: '2021-03-01', periodEnd: '2022-02-28' },
      ],
      { scope: '관내' }
    );
    expect(post2020.finalScore).toBe(2.0);
    expect(post2020.deductedCap).toBe(0.4);
  });

  it('4. handles grade6 + school_violence pre-2023 forbidden vs post-2023 annual 2.0 cap', () => {
    const pre2023 = calculateTransferBonusPoints(
      '초등',
      [
        { id: 'g6', key: 'grade6_homeroom', label: '6담임', score: 1.2, periodStart: '2022-03-01', periodEnd: '2023-02-28' },
        { id: 'vl', key: 'school_violence', label: '학폭', score: 1.2, periodStart: '2022-03-01', periodEnd: '2023-02-28' },
      ],
      { scope: '관내' }
    );
    expect(pre2023.finalScore).toBe(1.2);
    expect(pre2023.deductedOverlap).toBe(1.2);

    const post2023 = calculateTransferBonusPoints(
      '초등',
      [
        { id: 'g6', key: 'grade6_homeroom', label: '6담임', score: 1.2, periodStart: '2023-03-01', periodEnd: '2024-02-29' },
        { id: 'vl', key: 'school_violence', label: '학폭', score: 1.2, periodStart: '2023-03-01', periodEnd: '2024-02-29' },
      ],
      { scope: '관내' }
    );
    expect(post2023.finalScore).toBe(2.0);
    expect(post2023.deductedCap).toBe(0.4);
  });

  it('5. caps combined grade1 + grade6 at 3.0 and excludes pre-2025 grade1', () => {
    const res = calculateTransferBonusPoints(
      '초등',
      [
        { id: 'g6', key: 'grade6_homeroom', label: '6담임', score: 2.4, periodStart: '2023-03-01', periodEnd: '2025-02-28' },
        { id: 'g1', key: 'grade1_homeroom', label: '1담임', score: 2.4, periodStart: '2024-03-01', periodEnd: '2026-02-28' },
      ],
      { scope: '관내' }
    );
    // g6 = 2.4, g1 raw 2.4 -> pre-2025 12m excluded -> eligible 1.2 -> combined 3.6 -> cap 3.0
    expect(res.rawTotal).toBe(4.8);
    expect(res.deductedException).toBe(1.2);
    expect(res.deductedCap).toBe(0.6);
    expect(res.finalScore).toBe(3.0);
  });

  it('6. handles 2027 school_bus x head_teacher overlap and pre-2027 exclusion', () => {
    const res = calculateTransferBonusPoints(
      '초등',
      [
        { id: 'hd', key: 'head_teacher', label: '보직', score: 1.2, periodStart: '2027-03-01', periodEnd: '2028-02-29' },
        { id: 'bus', key: 'school_bus', label: '통학차량', score: 1.2, periodStart: '2027-03-01', periodEnd: '2028-02-29' },
      ],
      { scope: '관내' }
    );
    expect(res.finalScore).toBe(1.2);
    expect(res.deductedOverlap).toBe(1.2);
    expect(res.matrix.cells['head_teacher']['school_bus'].liveStatus).toBe('conflict_active');

    const pre2027 = calculateTransferBonusPoints(
      '초등',
      [
        { id: 'bus', key: 'school_bus', label: '통학차량', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
      ],
      { scope: '관내' }
    );
    expect(pre2027.finalScore).toBe(0);
    expect(pre2027.deductedException).toBe(1.2);
  });

  it('7. clips afterschool_care at 2027-02-28 and resolves overlap with edu_welfare', () => {
    const res = calculateTransferBonusPoints(
      '초등',
      [
        { id: 'af', key: 'afterschool_care', label: '방과후', score: 2.0, tierId: 'afterschool_manager', periodStart: '2026-03-01', periodEnd: '2028-02-29' },
        { id: 'wf', key: 'edu_welfare', label: '교육복지', score: 2.0, periodStart: '2025-03-01', periodEnd: '2027-02-28' },
      ],
      { scope: '관내' }
    );
    // af raw 2.0 -> clipped to 1.0; wf = 2.0 -> wf wins, af 1.0 excluded by overlap
    expect(res.deductedException).toBe(1.0);
    expect(res.deductedOverlap).toBe(1.0);
    expect(res.finalScore).toBe(2.0);
  });

  it('8. handles Yeongdo scope, EduPower-after-designation, and deferred-legacy overlap', () => {
    const inter = calculateTransferBonusPoints(
      '초등',
      [{ id: 'yd', key: 'yeongdo', label: '영도구', score: 1.0, periodStart: '2025-03-01', periodEnd: '2027-02-28' }],
      { scope: '청간' }
    );
    expect(inter.finalScore).toBe(0);
    expect(inter.deductedException).toBe(1.0);

    const eduPower = calculateTransferBonusPoints(
      '초등',
      [{ id: 'yd', key: 'yeongdo', label: '영도구', score: 1.0, periodStart: '2025-03-01', periodEnd: '2027-02-28', isEduPowerAfterDesignation: true }],
      { scope: '관내' }
    );
    expect(eduPower.finalScore).toBe(0);

    const ov = calculateTransferBonusPoints(
      '초등',
      [
        { id: 'yd', key: 'yeongdo', label: '영도구', score: 1.0, periodStart: '2025-03-01', periodEnd: '2027-02-28' },
        { id: 'df', key: 'da_deferred_legacy', label: '다급지유예', score: 0.5, periodStart: '2009-03-01', periodEnd: '2010-02-28' },
      ],
      { scope: '관내' }
    );
    expect(ov.finalScore).toBe(1.0);
    expect(ov.deductedOverlap).toBe(0.5);
  });

  it('9. excludes items with receivedPromotionBonus flag', () => {
    const res = calculateTransferBonusPoints(
      '초등',
      [
        { id: 'hd', key: 'head_teacher', label: '보직', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28', receivedPromotionBonus: true },
        { id: 'rs', key: 'research_school', label: '연구', score: 1.0, periodStart: '2026-03-01', periodEnd: '2027-02-28', receivedPromotionBonus: true },
        { id: 'nw', key: 'new_school_prep', label: '개교', score: 1.0, receivedPromotionBonus: true },
      ],
      { scope: '관내' }
    );
    expect(res.finalScore).toBe(0);
    expect(res.deductedException).toBe(3.2);
  });

  it('10. enforces age & career prerequisites on allowance1 and elderly_55', () => {
    const res = calculateTransferBonusPoints(
      '초등',
      [{ id: 'a1', key: 'preferential', label: '교직수당가산금(1)', score: 1.0, subType: 'allowance1' }],
      { scope: '관내', ageAsOf20270301: 54, totalCareerYears: 31 }
    );
    expect(res.finalScore).toBe(0);

    const libAge = calculateTransferBonusPoints(
      '사서',
      [{ id: 'el', key: 'preferential', label: '고령자', score: 1.0, subType: 'elderly_55' }],
      { scope: '관내', ageAsOf20270301: 54, totalCareerYears: 25 }
    );
    expect(libAge.finalScore).toBe(0);
  });

  it('11. applies kindergarten rules (single+head cap 2.0, new+opening allowed, head x new forbidden)', () => {
    const res = calculateTransferBonusPoints(
      '유치원',
      [
        { id: 'sg', key: 'kinder_single_center', label: '단설', score: 1.5, periodStart: '2025-03-01', periodEnd: '2026-02-28' },
        { id: 'hd', key: 'head_teacher', label: '보직', score: 1.2, periodStart: '2025-03-01', periodEnd: '2026-02-28' },
        { id: 'nw', key: 'kinder_new_school', label: '신설', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
        { id: 'op', key: 'kinder_opening_prep', label: '개원추진', score: 1.0 },
      ],
      { scope: '관내' }
    );
    // sg(1.5) + hd(1.2) -> 2025SY capped to 2.0 (-0.7); nw(1.2) + op(1.0) allowed!
    expect(res.finalScore).toBe(4.2);
    expect(res.matrix.cells['kinder_single_center']['head_teacher'].liveStatus).toBe('cap_active');
    expect(res.matrix.cells['kinder_new_school']['kinder_opening_prep'].liveStatus).toBe('allowed_active');
  });

  it('12. enforces special crowded class caps (특수 3.0 vs 유치원특수 2.0) and contract exception', () => {
    const sp = calculateTransferBonusPoints(
      '특수',
      [{ id: 'c1', key: 'special_crowded_class', label: '과밀', score: 3.6, periodStart: '2026-03-01', periodEnd: '2029-02-28' }],
      { scope: '관내' }
    );
    expect(sp.finalScore).toBe(3.0);

    const ks = calculateTransferBonusPoints(
      '유치원특수',
      [{ id: 'c1', key: 'special_crowded_class', label: '과밀', score: 3.0, periodStart: '2026-03-01', periodEnd: '2028-08-31' }],
      { scope: '관내' }
    );
    expect(ks.finalScore).toBe(2.0);

    const tmp = calculateTransferBonusPoints(
      '특수',
      [{ id: 'c1', key: 'special_crowded_class', label: '과밀', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28', isTemporaryContractClass: true }],
      { scope: '관내' }
    );
    expect(tmp.finalScore).toBe(0);
  });

  it('13. enforces nutrition/librarian award caps (1.0/0.5) and 2027 librarian research school rules', () => {
    const lib = calculateTransferBonusPoints(
      '사서',
      [
        { id: 'a1', key: 'award', label: '국무총리', score: 1.0, tierId: 'pm_up' },
        { id: 'a2', key: 'award', label: '교육감', score: 0.5, tierId: 'minister_etc' },
        { id: 'r1', key: 'librarian_research_school', label: '연구(독서)', score: 1.0, tierId: 'reading', periodStart: '2026-03-01', periodEnd: '2028-02-29' },
      ],
      { scope: '관내' }
    );
    // Awards: 1.0 wins, 0.5 excluded; Research: 2026SY excluded, 2027SY = 0.5 -> total 1.5
    expect(lib.finalScore).toBe(1.5);
    expect(lib.matrix.mode).toBe('checklist');

    const nut = calculateTransferBonusPoints(
      '영양',
      [{ id: 'a1', key: 'award', label: '과다표창', score: 2.0 }],
      { scope: '관내' }
    );
    expect(nut.finalScore).toBe(1.0);
  });

  it('14. grounds every role bonus preset & matrix PDF citation in OFFICIAL_PDF_PAGES', () => {
    const roles: TeacherRole[] = ['초등', '특수', '유치원', '유치원특수', '보건', '영양', '사서', '수석', '전문상담'];
    for (const role of roles) {
      const presets = BONUS_PRESETS_BY_ROLE[role] ?? [];
      for (const p of presets) {
        const ev = getBonusPdfEvidence(role, p.key);
        const page = getOfficialPdfPage(ev.docId, ev.pdfPage);
        expect(page, `${role}/${p.key} -> ${ev.docId} p.${ev.pdfPage}`).not.toBeNull();
      }
      const res = calculateTransferBonusPoints(role, [], { scope: '관내' });
      expect(getOfficialPdfPage(res.matrix.matrixPdf.docId, res.matrix.matrixPdf.pdfPage)).not.toBeNull();
      for (const ec of res.matrix.exceptionCards) {
        expect(getOfficialPdfPage(ec.pdf.docId, ec.pdf.pdfPage)).not.toBeNull();
      }
    }
  });

  it('15. generates triggered & preventive explanations with verified PDF citations', () => {
    const res = calculateTransferBonusPoints(
      '초등',
      [
        { id: 'hd', key: 'head_teacher', label: '16) 보직교사 경력', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
        { id: 'vl', key: 'school_violence', label: '17) 학교폭력업무담당', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
        { id: 'g6', key: 'grade6_homeroom', label: '14) 6학년 담임경력', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
        { id: 'p1', key: 'preferential', label: '전보우대: 2자녀', score: 2.0, subType: 'child_2' },
        { id: 'p2', key: 'preferential', label: '전보우대: 만2세 미만', score: 2.0, subType: 'pregnant_or_under2' },
      ],
      { scope: '관내' }
    );
    const ex = buildSelectedBonusExplanations(res);
    expect(ex.nonOverlap.some((i) => i.severity === 'triggered' && i.deductedAmount === 1.2)).toBe(true);
    expect(ex.nonOverlap.some((i) => i.severity === 'triggered' && i.deductedAmount === 2.0)).toBe(true);
    expect(ex.nonOverlap.some((i) => i.severity === 'notice' && i.summary.includes('통학차량'))).toBe(true);
    expect(ex.caps.some((i) => i.severity === 'triggered' && i.deductedAmount === 0.4)).toBe(true);
    expect(ex.exceptions.some((i) => i.id === 'notice-exc-rounding')).toBe(true);

    for (const item of [...ex.nonOverlap, ...ex.caps, ...ex.exceptions]) {
      expect(getOfficialPdfPage(item.pdf.docId, item.pdf.pdfPage), item.id).not.toBeNull();
    }

    const script = formatExplanationScript(res);
    expect(script).toContain('4.000점');
    expect(script).toContain('중복할 수 없는 조항');
    expect(script).toContain('최대 상한 점수 조항');
  });

  it('16. emits preventive non-overlap notices when only one item of a forbidden pair is selected', () => {
    const single = calculateTransferBonusPoints(
      '초등',
      [{ id: 'hd', key: 'head_teacher', label: '16) 보직교사 경력', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' }],
      { scope: '관내' }
    );
    const ex = buildSelectedBonusExplanations(single);
    const headNotice = ex.nonOverlap.find((i) => i.id === 'notice-ov-head_teacher');
    expect(headNotice).toBeDefined();
    expect(headNotice!.summary).toContain('교과전담');
    expect(headNotice!.summary).toContain('학폭담당');
    expect(headNotice!.summary).toContain('통학차량');
    expect(ex.caps.some((i) => i.id === 'notice-cap-head_teacher')).toBe(true);
  });
});
