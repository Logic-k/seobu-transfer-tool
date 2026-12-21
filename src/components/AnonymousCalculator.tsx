import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  CalendarCheck,
  CheckCircle2,
  Compass,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ANNEX4_ALL_KINDERGARTENS,
  ANNEX5_HEALTH_SCHOOLS,
  ANNEX6_NUTRITION_SCHOOLS,
  ANNEX7_LIBRARIAN_SCHOOLS,
} from '../data/annexGrades';
import {
  BONUS_PRESETS_BY_ROLE,
  PREFERENTIAL_OPTIONS_BY_ROLE,
} from '../data/regulations';
import { ELEMENTARY_SCHOOLS } from '../data/schools';
import {
  BonusCategoryKey,
  BonusInputItem,
  EducationOffice,
  GradeLevel,
  TeacherRole,
  TransferScope,
} from '../types/transfer';
import {
  calculateTransferBonusPoints,
} from '../utils/bonusAutoCalculator';
import {
  calculateEvalAverage,
  calculateGradePoint,
  calculateNonHomeroomEvalPoint,
  evaluateFirstTransferTiming,
  evaluateInterDistrictEligibility,
  lookupRankScore,
  roundTo3,
  validateBonusPoints,
} from '../utils/rulesEngine';

interface AnonymousCalculatorProps {
  office: EducationOffice;
  onOpenBonusCalc?: () => void;
}

type CalcTab = 'score' | 'firstTiming' | 'interDistrict';

interface CalcSchoolOption {
  id: string;
  name: string;
  office: EducationOffice;
  grade: GradeLevel;
  badgeText: string;
  adjusted2027?: string;
  annexRef: string;
}

function buildSchoolOptionsForRole(role: TeacherRole): { annexTitle: string; options: CalcSchoolOption[] } {
  if (role === '유치원' || role === '유치원특수') {
    return {
      annexTitle: '<별표4> 2027학년도 유치원 교사 인사 급지표 (p.29)',
      options: ANNEX4_ALL_KINDERGARTENS.map((k) => ({
        id: k.id,
        name: k.name,
        office: k.office,
        grade: k.grade,
        badgeText: `[${k.office}] ${k.name} (${k.grade}급지${k.note ? ` · ${k.note}` : ''})`,
        annexRef: '세부기준 <별표4> (p.29)',
      })),
    };
  }
  if (role === '보건') {
    return {
      annexTitle: '<별표5> 2027학년도 보건교사 인사 급지표 (301교, p.30)',
      options: ANNEX5_HEALTH_SCHOOLS.map((s) => ({
        id: s.id,
        name: s.name,
        office: s.office,
        grade: s.grade,
        badgeText: `[${s.office}] ${s.name} (${s.grade}급지${s.note ? ` · ${s.note}` : ''})`,
        annexRef: '세부기준 <별표5> (p.30)',
      })),
    };
  }
  if (role === '영양') {
    return {
      annexTitle: '<별표6> 2027학년도 영양교사 인사 급지표 (1·2·3군 380교, p.31)',
      options: ANNEX6_NUTRITION_SCHOOLS.map((s) => {
        const adj = s.note?.includes('2027 급지상향')
          ? s.note.replace('2027 급지상향 ', '')
          : s.note?.includes('2027 급지하향')
          ? s.note.replace('2027 급지하향 ', '')
          : undefined;
        return {
          id: s.id,
          name: s.name,
          office: s.office,
          grade: s.grade,
          badgeText: `[${s.office} ${s.group ?? ''}] ${s.name} (${s.grade}급지${s.note ? ` · ${s.note}` : ''})`,
          adjusted2027: adj,
          annexRef: '세부기준 <별표6> (p.31)',
        };
      }),
    };
  }
  if (role === '사서') {
    return {
      annexTitle: '<별표7> 2027학년도 사서교사 인사 급지표 (294교, p.32)',
      options: ANNEX7_LIBRARIAN_SCHOOLS.map((s) => ({
        id: s.id,
        name: s.name,
        office: s.office,
        grade: s.grade,
        badgeText: `[${s.office}] ${s.name} (${s.grade}급지${s.note ? ` · ${s.note}` : ''})`,
        annexRef: '세부기준 <별표7> (p.32)',
      })),
    };
  }
  return {
    annexTitle: '<별표3>·<별표8> 초등교사 인사 급지·구역표 (294교, p.28·33)',
    options: ELEMENTARY_SCHOOLS.map((s) => ({
      id: s.id,
      name: s.name,
      office: s.office,
      grade: s.grade,
      badgeText: `[${s.office} ${s.zone}구역] ${s.name} (${s.grade}급지${s.adjusted2027 ? ` · ${s.adjusted2027}` : ''})`,
      adjusted2027: s.adjusted2027,
      annexRef: '세부기준 <별표3> (p.28)',
    })),
  };
}

export const AnonymousCalculator: React.FC<AnonymousCalculatorProps> = ({ office, onOpenBonusCalc }) => {
  const [tab, setTab] = useState<CalcTab>('score');

  const [anonCode, setAnonCode] = useState('대상#01');
  const [role, setRole] = useState<TeacherRole>('초등');
  const [scope, setScope] = useState<TransferScope>('관내');

  const roleSchoolBundle = useMemo(() => buildSchoolOptionsForRole(role), [role]);
  const rolePresets = useMemo(() => BONUS_PRESETS_BY_ROLE[role] ?? BONUS_PRESETS_BY_ROLE['초등'], [role]);
  const rolePrefOptions = useMemo(
    () => PREFERENTIAL_OPTIONS_BY_ROLE[role] ?? PREFERENTIAL_OPTIONS_BY_ROLE['초등'],
    [role]
  );

  const [schoolId, setSchoolId] = useState<string>(() => {
    return ELEMENTARY_SCHOOLS.find((s) => s.office === office)?.id ?? ELEMENTARY_SCHOOLS[0].id;
  });

  useEffect(() => {
    const firstInOffice =
      roleSchoolBundle.options.find((s) => s.office === office) ?? roleSchoolBundle.options[0];
    if (firstInOffice) {
      setSchoolId(firstInOffice.id);
    }
  }, [office, roleSchoolBundle]);

  const [arrivedBefore2027, setArrivedBefore2027] = useState(true);
  const [yearsAtSchool, setYearsAtSchool] = useState(4);
  const [totalCareerYears, setTotalCareerYears] = useState(15);
  const [ageAsOf20270301, setAgeAsOf20270301] = useState(40);
  const [isTouringSpecial, setIsTouringSpecial] = useState(false);
  const [isRuralSchool, setIsRuralSchool] = useState(false);

  const [score2024, setScore2024] = useState<string>('95.0');
  const [score2025, setScore2025] = useState<string>('96.0');
  const [totalCount, setTotalCount] = useState<number>(14);
  const [rank, setRank] = useState<number>(1);

  const [bonusItems, setBonusItems] = useState<BonusInputItem[]>([
    { id: 'b-init-1', key: 'award', label: '1) 표창 (교육감 표창)', score: 1.0 },
    {
      id: 'b-init-2',
      key: 'grade6_homeroom',
      label: '14) 6학년 담임경력',
      score: 1.2,
      periodStart: '2025-03-01',
      periodEnd: '2026-02-28',
    },
  ]);
  const [newPresetKey, setNewPresetKey] = useState<BonusCategoryKey>('head_teacher');
  const [newPrefId, setNewPrefId] = useState<string>('child_1');

  useEffect(() => {
    if (rolePresets.length > 0 && !rolePresets.some((p) => p.key === newPresetKey)) {
      setNewPresetKey(rolePresets[0].key);
    }
  }, [rolePresets, newPresetKey]);

  useEffect(() => {
    if (rolePrefOptions.length > 0 && !rolePrefOptions.some((p) => p.id === newPrefId)) {
      setNewPrefId(rolePrefOptions[0].id);
    }
  }, [rolePrefOptions, newPrefId]);

  const selectedSchool = useMemo(
    () => roleSchoolBundle.options.find((s) => s.id === schoolId) ?? roleSchoolBundle.options[0],
    [roleSchoolBundle, schoolId]
  );

  const gradeResult = useMemo(
    () =>
      calculateGradePoint(role, selectedSchool.grade, yearsAtSchool, {
        adjusted2027: selectedSchool.adjusted2027,
        arrivedBefore2027,
        isTouringSpecial,
        isRuralSchool,
      }),
    [role, selectedSchool, yearsAtSchool, arrivedBefore2027, isTouringSpecial, isRuralSchool]
  );

  const evalAvg = useMemo(() => {
    const s24 = score2024.trim() === '' ? null : Number(score2024);
    const s25 = score2025.trim() === '' ? null : Number(score2025);
    return calculateEvalAverage(s24, s25);
  }, [score2024, score2025]);

  const rankPointInfo = useMemo(() => {
    if (role === '보건' || role === '영양' || role === '사서' || role === '전문상담') {
      const res = calculateNonHomeroomEvalPoint(role, evalAvg.average);
      return { score: res.score, note: `${res.gradeLabel} → ${res.note}` };
    }
    const res = lookupRankScore(totalCount, rank);
    return { score: res.score ?? 0, note: res.note };
  }, [role, evalAvg.average, totalCount, rank]);

  const bonusCheck = useMemo(
    () =>
      validateBonusPoints(role, bonusItems, {
        scope,
        schoolGrade: gradeResult.appliedGrade,
        totalCareerYears,
        ageAsOf20270301,
      }),
    [role, bonusItems, scope, gradeResult.appliedGrade, totalCareerYears, ageAsOf20270301]
  );

  const bonusAuto = useMemo(
    () =>
      calculateTransferBonusPoints(role, bonusItems, {
        scope,
        schoolGrade: gradeResult.appliedGrade,
        totalCareerYears,
        ageAsOf20270301,
      }),
    [role, bonusItems, scope, gradeResult.appliedGrade, totalCareerYears, ageAsOf20270301]
  );

  const totalTransferPoint = roundTo3(
    gradeResult.score + rankPointInfo.score + bonusAuto.finalScore
  );

  // Tab 2: First Transfer Timing
  const [ftReason, setFtReason] = useState<'overcapacity' | 'other_school_reinstatement'>('overcapacity');
  const [ftEduPower, setFtEduPower] = useState(false);
  const [ftPrevGrade, setFtPrevGrade] = useState<GradeLevel>('가');
  const [ftPrevStart, setFtPrevStart] = useState('2023-03-01');
  const [ftPrevEnd, setFtPrevEnd] = useState('2025-08-31');
  const [ftCurGrade, setFtCurGrade] = useState<GradeLevel>('다');
  const [ftCurStart, setFtCurStart] = useState('2025-09-01');
  const [ftWantCombine, setFtWantCombine] = useState(true);
  const [ftChildcareMonths, setFtChildcareMonths] = useState(0);

  const ftResult = useMemo(
    () =>
      evaluateFirstTransferTiming({
        reason: ftReason,
        isBothEduPowerSchools: ftEduPower,
        prevGrade: ftPrevGrade,
        prevStartDate: ftPrevStart,
        prevEndDate: ftPrevEnd,
        curGrade: ftCurGrade,
        curStartDate: ftCurStart,
        wantCombinePrev: ftWantCombine,
        childcareLeaveMonthsToAdd: ftChildcareMonths,
      }),
    [ftReason, ftEduPower, ftPrevGrade, ftPrevStart, ftPrevEnd, ftCurGrade, ftCurStart, ftWantCombine, ftChildcareMonths]
  );

  // Tab 3: Inter-District
  const [idRole, setIdRole] = useState<TeacherRole>('초등');
  const [idAfter2018, setIdAfter2018] = useState(false);
  const [idIrregularPrev, setIdIrregularPrev] = useState(false);
  const [idReachedFirst, setIdReachedFirst] = useState(true);
  const [idDisciplinary, setIdDisciplinary] = useState(false);
  const [id3Child, setId3Child] = useState(false);
  const [id3ChildBirthOk, setId3ChildBirthOk] = useState(true);
  const [idDisabledChild, setIdDisabledChild] = useState(false);
  const [idResMonths, setIdResMonths] = useState(36);
  const [idReTransfer, setIdReTransfer] = useState(false);
  const [idTenureMonths, setIdTenureMonths] = useState(60);
  const [idHopeCount, setIdHopeCount] = useState<1 | 2>(1);

  const idResult = useMemo(
    () =>
      evaluateInterDistrictEligibility({
        role: idRole,
        appointedAfter20180301: idAfter2018,
        wasIrregularInterDistrict: idIrregularPrev,
        reachedFirstRegularTransfer: idReachedFirst,
        underDisciplinaryReview: idDisciplinary,
        has3Children: id3Child,
        childBirthDatesAfterCutoff: id3ChildBirthOk,
        hasSevereDisabledChild: idDisabledChild,
        residenceMonthsInTargetOffice: idResMonths,
        isReTransferToPrevOffice: idReTransfer,
        inDistrictTenureMonths: idTenureMonths,
        hopeOfficeCount: idHopeCount,
      }),
    [
      idRole,
      idAfter2018,
      idIrregularPrev,
      idReachedFirst,
      idDisciplinary,
      id3Child,
      id3ChildBirthOk,
      idDisabledChild,
      idResMonths,
      idReTransfer,
      idTenureMonths,
      idHopeCount,
    ]
  );

  const handleAddBonusPreset = () => {
    const p = rolePresets.find((x) => x.key === newPresetKey);
    if (!p) return;
    const defaultStart = p.key === 'school_bus' || p.key === 'librarian_research_school' || p.key === 'merged_school'
      ? '2027-03-01'
      : '2026-03-01';
    const defaultEnd = p.key === 'school_bus' || p.key === 'librarian_research_school' || p.key === 'merged_school'
      ? '2028-02-28'
      : '2027-02-28';
    setBonusItems((prev) => [
      ...prev,
      {
        id: `b-${Date.now()}-${Math.random()}`,
        key: p.key,
        label: p.label,
        score: p.defaultScore,
        periodStart: p.hasPeriod ? defaultStart : undefined,
        periodEnd: p.hasPeriod ? defaultEnd : undefined,
      },
    ]);
  };

  const handleAddPreferential = () => {
    const p = rolePrefOptions.find((x) => x.id === newPrefId);
    if (!p) return;
    setBonusItems((prev) => [
      ...prev,
      {
        id: `pref-${Date.now()}-${Math.random()}`,
        key: 'preferential',
        label: `전보우대: ${p.label}`,
        score: p.score,
        subType: p.id,
      },
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="glass-card rounded-2xl p-1.5 flex flex-wrap gap-1.5 no-print">
        <button
          type="button"
          onClick={() => setTab('score')}
          className={`px-3.5 py-2 rounded text-xs font-bold border inline-flex items-center gap-1.5 ${
            tab === 'score'
              ? 'bg-navy-900 text-white border-navy-900'
              : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
          }`}
        >
          <Calculator className="w-4 h-4" />
          1. 무기명 전보사정점 계산·오류진단
        </button>
        <button
          type="button"
          onClick={() => setTab('firstTiming')}
          className={`px-3.5 py-2 rounded text-xs font-bold border inline-flex items-center gap-1.5 ${
            tab === 'firstTiming'
              ? 'bg-navy-900 text-white border-navy-900'
              : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          2. 최초 정기전보 도래시기 판정 (제8조③)
        </button>
        <button
          type="button"
          onClick={() => setTab('interDistrict')}
          className={`px-3.5 py-2 rounded text-xs font-bold border inline-flex items-center gap-1.5 ${
            tab === 'interDistrict'
              ? 'bg-navy-900 text-white border-navy-900'
              : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
          }`}
        >
          <Compass className="w-4 h-4" />
          3. 청간전보 자격·순위 판정 (제13조)
        </button>
      </div>

      {/* TAB 1 */}
      {tab === 'score' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7 space-y-4 min-w-0">
            <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h3 className="text-sm font-extrabold text-navy-900">
                  1. 비식별 기본조건 입력 (성명 입력 없음)
                </h3>
                <span className="text-xs px-2 py-0.5 rounded border border-emerald-500 bg-emerald-50 text-emerald-800 font-bold">
                  무기명 시뮬레이션
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[13px]">
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">관리코드</label>
                  <input
                    type="text"
                    aria-label="관리코드"
                    value={anonCode}
                    onChange={(e) => setAnonCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">교사 구분</label>
                  <select
                    aria-label="교사 구분"
                    value={role}
                    onChange={(e) => setRole(e.target.value as TeacherRole)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {(['초등', '특수', '유치원', '유치원특수', '보건', '영양', '사서', '전문상담', '수석'] as TeacherRole[]).map(
                      (r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">전보 범위</label>
                  <select
                    aria-label="전보 범위"
                    value={scope}
                    onChange={(e) => setScope(e.target.value as TransferScope)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="관내">관내 전보</option>
                    <option value="청간">청간 전보</option>
                  </select>
                </div>
                <div className="col-span-2 min-w-0">
                  <label className="font-bold text-slate-700 block mb-1 text-xs">
                    현임교 선택 — {roleSchoolBundle.annexTitle}
                  </label>
                  <select
                    aria-label="현임교 선택"
                    value={schoolId}
                    onChange={(e) => setSchoolId(e.target.value)}
                    className="w-full min-w-0 px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  >
                    <optgroup label={`[${office}교육지원청 관내]`}>
                      {roleSchoolBundle.options
                        .filter((s) => s.office === office)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.badgeText}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="[타 교육지원청]">
                      {roleSchoolBundle.options
                        .filter((s) => s.office !== office)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.badgeText}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">현임교 근무(년)</label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={yearsAtSchool}
                    onChange={(e) => setYearsAtSchool(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">총 교육경력(년)</label>
                  <input
                    type="number"
                    min={0}
                    max={45}
                    value={totalCareerYears}
                    onChange={(e) => setTotalCareerYears(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">27.3.1. 만연령</label>
                  <input
                    type="number"
                    min={20}
                    max={65}
                    value={ageAsOf20270301}
                    onChange={(e) => setAgeAsOf20270301(Math.max(20, Number(e.target.value) || 20))}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded tabular-nums"
                  />
                </div>
                <div className="flex flex-col justify-end gap-1 col-span-2 sm:col-span-1 text-xs">
                  {selectedSchool.adjusted2027 && (
                    <label className="inline-flex items-center gap-1.5 font-bold text-amber-800">
                      <input
                        type="checkbox"
                        checked={arrivedBefore2027}
                        onChange={(e) => setArrivedBefore2027(e.target.checked)}
                      />
                      급지조정 전 전입
                    </label>
                  )}
                  {(role === '특수' || role === '유치원특수') && (
                    <label className="inline-flex items-center gap-1.5 font-bold text-busan-700">
                      <input
                        type="checkbox"
                        checked={isTouringSpecial}
                        onChange={(e) => setIsTouringSpecial(e.target.checked)}
                      />
                      특수교육순회교사
                    </label>
                  )}
                  <label className="inline-flex items-center gap-1.5 text-slate-700">
                    <input
                      type="checkbox"
                      checked={isRuralSchool}
                      onChange={(e) => setIsRuralSchool(e.target.checked)}
                    />
                    농어촌학교(가·나)
                  </label>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
              <h3 className="text-sm font-extrabold text-navy-900 border-b border-slate-200 pb-2">
                2. 근무평정 및 내신순위점 산출 (2024·2025 근평 적용)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[13px]">
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">2024 근평(25.2.28)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="공란 가능"
                    value={score2024}
                    onChange={(e) => setScore2024(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">2025 근평(26.2.28)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="공란 가능"
                    value={score2025}
                    onChange={(e) => setScore2025(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">
                    총인원{' '}
                    {role === '보건' || role === '영양' || role === '사서' || role === '전문상담'
                      ? '(비교과 등급제)'
                      : '(별표9)'}
                  </label>
                  <input
                    type="number"
                    aria-label="총인원"
                    min={1}
                    max={40}
                    value={totalCount}
                    onChange={(e) => {
                      const nextTotal = Math.max(1, Number(e.target.value) || 1);
                      setTotalCount(nextTotal);
                      setRank((prevRank) => Math.min(nextTotal, prevRank));
                    }}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">개인 순위</label>
                  <input
                    type="number"
                    aria-label="개인 순위"
                    min={1}
                    max={totalCount}
                    value={rank}
                    onChange={(e) => setRank(Math.min(totalCount, Math.max(1, Number(e.target.value) || 1)))}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded tabular-nums"
                  />
                </div>
              </div>
              <div className="text-xs text-slate-700 bg-[#f8fafc] border border-slate-300 px-3 py-2 rounded">
                산출 평균: <strong className="text-navy-900 tabular-nums">{evalAvg.average.toFixed(3)}점</strong> ({evalAvg.methodNote})
              </div>
            </div>

            <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <h3 className="text-sm font-extrabold text-navy-900">
                  3. 가산점 항목 입력 및 중복·상한 검증 ({bonusItems.length}건)
                </h3>
                {bonusItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setBonusItems([])}
                    className="text-xs font-bold text-slate-600 hover:text-rose-700 px-2 py-0.5 border border-slate-300 rounded bg-slate-50"
                  >
                    목록 비우기
                  </button>
                )}
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
                  <select
                    aria-label="가산점 항목 선택"
                    value={newPresetKey}
                    onChange={(e) => setNewPresetKey(e.target.value as BonusCategoryKey)}
                    className="flex-1 min-w-0 w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  >
                    {rolePresets.map((p) => (
                      <option key={p.key} value={p.key}>
                        [{role}] {p.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddBonusPreset}
                    className="px-3 py-1.5 bg-navy-900 hover:bg-navy-800 text-white rounded font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" /> 가산점 추가
                  </button>
                </div>
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
                  <select
                    aria-label="전보우대 항목 선택"
                    value={newPrefId}
                    onChange={(e) => setNewPrefId(e.target.value)}
                    className="flex-1 min-w-0 w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  >
                    {rolePrefOptions.map((p) => (
                      <option key={p.id} value={p.id}>
                        전보우대({p.score}점): {p.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddPreferential}
                    className="px-3 py-1.5 bg-busan-600 hover:bg-busan-700 text-white rounded font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" /> 우대 추가
                  </button>
                </div>
                <div className="text-[11px] text-slate-600">
                  ※ 현재 <strong>{role}</strong> 직급 기준(세부기준 PDF)에 맞는 가산점·전보우대만 표시됩니다. 전보우대는 1종만 선택 가능하며, 2종 이상 추가 시 아래 실시간 오류 진단에서 즉시 검출됩니다.
                  {role === '전문상담' && (
                    <span className="block text-busan-700 font-semibold mt-0.5">
                      · 전문상담교사는 비교과 등급제(수·우·미·양) 내신순위점을 적용하며, 급지·가산점은 배치학교 기준에 준합니다.
                    </span>
                  )}
                </div>
              </div>

              <div className="border border-slate-300 rounded divide-y divide-slate-200">
                {bonusItems.length === 0 && (
                  <div className="p-3 text-xs text-slate-500 text-center">추가된 가산점이 없습니다.</div>
                )}
                {bonusItems.map((b) => (
                  <div
                    key={b.id}
                    className="p-2.5 bg-white flex flex-wrap items-center gap-2 text-xs"
                  >
                    <span className="font-bold text-slate-800 flex-1 min-w-[160px]">{b.label}</span>
                    {b.periodStart !== undefined && (
                      <div className="flex items-center gap-1">
                        <input
                          type="date"
                          value={b.periodStart}
                          onChange={(e) =>
                            setBonusItems((prev) =>
                              prev.map((x) => (x.id === b.id ? { ...x, periodStart: e.target.value } : x))
                            )
                          }
                          className="px-1.5 py-1 border border-slate-300 rounded bg-white text-xs"
                        />
                        <span>~</span>
                        <input
                          type="date"
                          value={b.periodEnd}
                          onChange={(e) =>
                            setBonusItems((prev) =>
                              prev.map((x) => (x.id === b.id ? { ...x, periodEnd: e.target.value } : x))
                            )
                          }
                          className="px-1.5 py-1 border border-slate-300 rounded bg-white text-xs"
                        />
                      </div>
                    )}
                    <input
                      type="number"
                      step="0.1"
                      value={b.score}
                      onChange={(e) =>
                        setBonusItems((prev) =>
                          prev.map((x) => (x.id === b.id ? { ...x, score: Number(e.target.value) || 0 } : x))
                        )
                      }
                      className="w-20 px-2 py-1 border border-slate-300 rounded bg-white text-right font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setBonusItems((prev) => prev.filter((x) => x.id !== b.id))}
                      className="p-1 text-rose-700 hover:bg-rose-50 rounded border border-transparent hover:border-rose-300"
                      title="항목 삭제"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Result Panel */}
          <div className="xl:col-span-5 space-y-4 min-w-0">
            <div className="bg-navy-900 text-white border border-white/20 rounded-3xl p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-white/20 pb-2">
                <span className="text-xs text-blue-200 font-bold">
                  {anonCode} ({role} · {scope}) 사정점 산출 결과
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-xs font-bold border ${
                    gradeResult.isRegularDue
                      ? 'bg-emerald-900/80 text-emerald-200 border-emerald-500'
                      : 'bg-amber-900/80 text-amber-200 border-amber-500'
                  }`}
                >
                  {gradeResult.isRegularDue
                    ? `정기전보 도래(${gradeResult.requiredYears}년↑)`
                    : `연한 미달(${gradeResult.requiredYears}년 필요)`}
                </span>
              </div>
              <div className="text-3xl font-extrabold tracking-tight tabular-nums">
                {totalTransferPoint.toFixed(3)} <span className="text-base font-medium text-blue-200">점</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="bg-navy-800 border border-navy-700 p-2.5 rounded min-w-0">
                  <div className="text-slate-300">급지점 ({gradeResult.appliedGrade})</div>
                  <div className="text-base font-bold mt-0.5 tabular-nums">{gradeResult.score}</div>
                </div>
                <div className="bg-navy-800 border border-navy-700 p-2.5 rounded min-w-0">
                  <div className="text-slate-300">내신순위점</div>
                  <div className="text-base font-bold mt-0.5 tabular-nums">{rankPointInfo.score}</div>
                </div>
                <div className="bg-navy-800 border border-navy-700 p-2.5 rounded min-w-0">
                  <div className="text-slate-300 flex flex-wrap items-center justify-between gap-1">
                    <span>가산점 (자동정산)</span>
                    {bonusAuto.rawTotal !== bonusAuto.finalScore && (
                      <span className="px-1.5 py-0.5 text-[10px] rounded bg-amber-600 text-white font-bold">
                        조정반영
                      </span>
                    )}
                  </div>
                  <div className="text-base font-bold mt-0.5 tabular-nums flex flex-wrap items-center gap-1.5">
                    <span>{bonusAuto.finalScore.toFixed(3)}</span>
                    {bonusAuto.rawTotal !== bonusAuto.finalScore && (
                      <span className="text-[10px] font-medium text-amber-300">
                        (원 {bonusAuto.rawTotal.toFixed(1)})
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-xs text-blue-100 space-y-1 border-t border-navy-700 pt-2">
                <div>• 급지 근거: {selectedSchool.annexRef} · {selectedSchool.name}({selectedSchool.office})</div>
                <div>• 급지 판정: {gradeResult.note}</div>
                <div>• 순위 판정: {rankPointInfo.note}</div>
                {onOpenBonusCalc && (
                  <button
                    type="button"
                    onClick={onOpenBonusCalc}
                    className="mt-2 w-full py-2 px-3 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/50 text-teal-200 font-bold text-xs transition"
                  >
                    가산점 자동계산 · 매트릭스 원문 근거 자세히 보기 →
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-300 rounded p-4 space-y-2.5">
              <h3 className="text-sm font-extrabold text-navy-900">
                실시간 규정 오류 진단 ({bonusCheck.issues.length}건)
              </h3>
              {bonusCheck.issues.length === 0 ? (
                <div className="p-3.5 rounded bg-emerald-50 border border-emerald-400 text-[13px] text-emerald-900 flex items-center gap-2 font-medium">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  <span>현재 가산점 및 교직수당가산금(1) 조건에서 중복·상한 오류가 없습니다.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {bonusCheck.issues.map((iss) => (
                    <div
                      key={iss.id}
                      className={`p-3 rounded border text-xs space-y-1 ${
                        iss.severity === 'error'
                          ? 'bg-rose-50 border-rose-400 text-rose-950'
                          : 'bg-amber-50 border-amber-400 text-amber-950'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        {iss.severity === 'error' ? (
                          <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                        )}
                        [{iss.category}] {iss.message}
                      </div>
                      <div className="opacity-85">근거: {iss.ruleBasis}</div>
                      <div className="font-bold">조치: {iss.suggestion}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2 */}
      {tab === 'firstTiming' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-navy-900 border-b border-slate-200 pb-2">
              최초 정기전보 도래시기 산정기 (인사관리세부기준 제8조제3항 · 요령 p.33)
            </h3>
            <div className="grid grid-cols-2 gap-3 text-[13px]">
              <div className="col-span-2">
                <label className="font-bold text-slate-700 block mb-1 text-xs">전보 사유</label>
                <select
                  value={ftReason}
                  onChange={(e) => setFtReason(e.target.value as 'overcapacity' | 'other_school_reinstatement')}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="overcapacity">1호: 통·폐합, 휴·폐교, 학교분리, 학급감축 과원 전보</option>
                  <option value="other_school_reinstatement">2호: 수급상 불가피한 휴직·파견교사의 타교 복직·복귀</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="inline-flex items-center gap-2 font-bold text-amber-900 bg-amber-50 border border-amber-300 px-3 py-2 rounded w-full text-xs">
                  <input
                    type="checkbox"
                    checked={ftEduPower}
                    onChange={(e) => setFtEduPower(e.target.checked)}
                  />
                  교육력 제고 학교 간 전보임 (본인 희망 무관 반드시 전임교 경력 합산)
                </label>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-xs">전임교 급지</label>
                <select
                  value={ftPrevGrade}
                  onChange={(e) => setFtPrevGrade(e.target.value as GradeLevel)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  {(['가', '나', '다', '라'] as GradeLevel[]).map((g) => (
                    <option key={g} value={g}>
                      {g}급지
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-xs">현임교 급지</label>
                <select
                  value={ftCurGrade}
                  onChange={(e) => setFtCurGrade(e.target.value as GradeLevel)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  {(['가', '나', '다', '라'] as GradeLevel[]).map((g) => (
                    <option key={g} value={g}>
                      {g}급지
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-xs">전임교 시작일</label>
                <input
                  type="date"
                  value={ftPrevStart}
                  onChange={(e) => setFtPrevStart(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-xs">전임교 종료일</label>
                <input
                  type="date"
                  value={ftPrevEnd}
                  onChange={(e) => setFtPrevEnd(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-xs">현임교 발령일</label>
                <input
                  type="date"
                  value={ftCurStart}
                  onChange={(e) => setFtCurStart(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-xs">육아휴직 합산(0~6월)</label>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={ftChildcareMonths}
                  onChange={(e) => setFtChildcareMonths(Math.min(6, Math.max(0, Number(e.target.value) || 0)))}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded tabular-nums"
                />
              </div>
              <div className="col-span-2">
                <label className="inline-flex items-center gap-2 font-bold text-slate-800 text-xs">
                  <input
                    type="checkbox"
                    checked={ftWantCombine}
                    disabled={ftEduPower}
                    onChange={(e) => setFtWantCombine(e.target.checked)}
                  />
                  본인이 전임교 근무경력 합산(1회 한정)을 희망함
                </label>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-navy-900 border-b border-slate-200 pb-2">
              판정 결과 (2027.3.1. 기준)
            </h3>
            <div
              className={`p-4 rounded border ${
                ftResult.inputError
                  ? 'bg-amber-50 border-amber-500 text-amber-950'
                  : ftResult.isEligible20270301
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                  : 'bg-rose-50 border-rose-500 text-rose-950'
              }`}
            >
              <div className="text-base font-extrabold">
                {ftResult.inputError
                  ? '⚠ 입력일자 확인 필요'
                  : ftResult.isEligible20270301
                  ? '○ 2027.3.1.자 정기전보 가능'
                  : '× 2027.3.1.자 정기전보 불가 (연한 미달)'}
              </div>
              <p className="text-[13px] mt-1.5 leading-relaxed">{ftResult.explanation}</p>
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 bg-[#f8fafc] rounded border border-slate-300">
                <div className="text-slate-600">전임교 경력</div>
                <div className="text-base font-bold tabular-nums">{ftResult.prevMonths}개월</div>
              </div>
              <div className="p-3 bg-[#f8fafc] rounded border border-slate-300">
                <div className="text-slate-600">현임교 경력</div>
                <div className="text-base font-bold tabular-nums">{ftResult.curMonthsAsOf20270228}개월</div>
              </div>
              <div className="p-3 bg-[#f8fafc] rounded border border-slate-300">
                <div className="text-slate-600">적용 급지점</div>
                <div className="text-base font-bold text-busan-700">{ftResult.appliedGradeForScore}급지</div>
              </div>
            </div>
            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 p-3 rounded">
              참고: 9.1.자는 정기전보가 시행되지 않으므로(요령 p.33), 1회 합산 기회를 사용하지 않을 경우 현임교 급지 연한 충족 후 도래하는 3.1.자가 최초 정기전보 도래시기입니다.
            </div>
          </div>
        </div>
      )}

      {/* TAB 3 */}
      {tab === 'interDistrict' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-300 rounded p-4 space-y-3 text-[13px]">
            <h3 className="text-sm font-extrabold text-navy-900 border-b border-slate-200 pb-2">
              청간전보 자격·명부 순위 판정기 (세부기준 제13조 · 서식 2-1)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-xs">교사 구분</label>
                <select
                  value={idRole}
                  onChange={(e) => setIdRole(e.target.value as TeacherRole)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  {(['초등', '수석', '특수', '유치원', '유치원특수', '보건', '영양', '사서', '전문상담'] as TeacherRole[]).map(
                    (r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-xs">희망 교육지원청 수</label>
                <select
                  value={idHopeCount}
                  onChange={(e) => setIdHopeCount(Number(e.target.value) as 1 | 2)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value={1}>1희망만 기재</option>
                  <option value={2}>1희망 + 2희망 기재</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-xs">희망청 계속 거주(개월)</label>
                <input
                  type="number"
                  min={0}
                  value={idResMonths}
                  onChange={(e) => setIdResMonths(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded tabular-nums"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-xs">현 지원청 관내근속(개월)</label>
                <input
                  type="number"
                  min={0}
                  value={idTenureMonths}
                  onChange={(e) => setIdTenureMonths(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded tabular-nums"
                />
              </div>
            </div>
            <div className="space-y-1.5 pt-2 text-xs border-t border-slate-200">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={idAfter2018} onChange={(e) => setIdAfter2018(e.target.checked)} />
                2018.3.1. 이후 신규임용 교사
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={idIrregularPrev} onChange={(e) => setIdIrregularPrev(e.target.checked)} />
                직전에 비정기 청간전보로 현임교에 전입한 교사
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={idReachedFirst} onChange={(e) => setIdReachedFirst(e.target.checked)} />
                최초의 정기전보 시기가 도래함 (가·나 4년 / 다·라 3년 등)
              </label>
              <label className="flex items-center gap-2 text-rose-800 font-bold">
                <input type="checkbox" checked={idDisciplinary} onChange={(e) => setIdDisciplinary(e.target.checked)} />
                징계위원회에 회부 중임 (절차 미종료)
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={id3Child} onChange={(e) => setId3Child(e.target.checked)} />
                3자녀 이상 부양자
              </label>
              {id3Child && (
                <label className="flex items-center gap-2 pl-5 text-busan-700 font-bold">
                  <input
                    type="checkbox"
                    checked={id3ChildBirthOk}
                    onChange={(e) => setId3ChildBirthOk(e.target.checked)}
                  />
                  {idRole === '초등' || idRole === '수석'
                    ? '2009.1.1. 이후 출생 자녀 1명 이상 포함'
                    : '2018.1.1. 이후 출생 또는 초2 이하 자녀 1명 이상 포함'}
                </label>
              )}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={idDisabledChild}
                  onChange={(e) => setIdDisabledChild(e.target.checked)}
                />
                중증 장애 자녀 부양자
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={idReTransfer} onChange={(e) => setIdReTransfer(e.target.checked)} />
                직전 교육지원청으로 재청간전보 희망
              </label>
            </div>
          </div>

          <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-navy-900 border-b border-slate-200 pb-2">
              청간전보 판정 결과
            </h3>
            <div
              className={`p-4 rounded border ${
                idResult.eligible
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                  : 'bg-rose-50 border-rose-500 text-rose-950'
              }`}
            >
              <div className="text-base font-extrabold">
                {idResult.eligible ? '청간전보 신청 가능' : '청간전보 신청 불가'}
              </div>
              {idResult.blockReasons.map((r, i) => (
                <p key={i} className="text-xs mt-1.5 font-bold">
                  • {r}
                </p>
              ))}
            </div>
            <div className="p-3.5 rounded bg-blue-50 border border-blue-300">
              <div className="text-xs text-busan-700 font-bold">서식 2-1 명부 등재 순위</div>
              <div className="text-sm font-extrabold text-navy-900 mt-1">{idResult.priorityLabel}</div>
            </div>
            <ul className="space-y-1 text-xs text-slate-700">
              {idResult.notes.map((n, i) => (
                <li key={i}>• {n}</li>
              ))}
              <li>• 초본 제출 시 주소 이전 내역 전체가 나타나야 하며, 해당 기간 노란색 형광펜 색칠 필수(각 2부).</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
