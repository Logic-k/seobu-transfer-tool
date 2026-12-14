import React, { useMemo, useState } from 'react';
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
import { PREFERENTIAL_OPTIONS } from '../data/regulations';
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
}

type CalcTab = 'score' | 'firstTiming' | 'interDistrict';

const BONUS_PRESETS: { key: BonusCategoryKey; label: string; defaultScore: number; hasPeriod?: boolean }[] = [
  { key: 'award', label: '1) 표창 (국무총리↑ 2 / 장관·교육감·교육장 1)', defaultScore: 1 },
  { key: 'sports', label: '2) 소년체전 유공 (최상위 1종)', defaultScore: 1.5 },
  { key: 'subject_teacher', label: '4) 교과전담교사 (월 0.1)', defaultScore: 1.2, hasPeriod: true },
  { key: 'afterschool_care', label: '8) 방과후·돌봄 유공 (연 1점, 27.2.28.한)', defaultScore: 1, hasPeriod: true },
  { key: 'yeongdo', label: '10) 서부 영도구 근무 (관내전보시 연 0.5)', defaultScore: 0.5, hasPeriod: true },
  { key: 'edu_welfare', label: '11) 교육복지우선지원사업 (연 1점)', defaultScore: 1, hasPeriod: true },
  { key: 'research_school', label: '12) 연구학교 운영 유공 (연 1점)', defaultScore: 1, hasPeriod: true },
  { key: 'grade6_homeroom', label: '14) 6학년 담임경력 (월 0.1)', defaultScore: 1.2, hasPeriod: true },
  { key: 'head_teacher', label: '16) 보직교사 경력 (월 0.1)', defaultScore: 1.2, hasPeriod: true },
  { key: 'school_violence', label: '17) 학교폭력업무담당 (월 0.1)', defaultScore: 1.2, hasPeriod: true },
  { key: 'grade1_homeroom', label: '20) 1학년 담임경력 (월 0.1)', defaultScore: 1.2, hasPeriod: true },
  { key: 'school_bus', label: '21) [2027신설] 통학차량 담당 (월 0.1)', defaultScore: 1.0, hasPeriod: true },
  { key: 'merged_school', label: '22) [2027신설] 통합학교 담당 (연 1점)', defaultScore: 1.0, hasPeriod: true },
  { key: 'new_school_prep', label: '18) 신설교 개교업무 추진위원 (1점)', defaultScore: 1.0 },
  { key: 'proactive_admin', label: '19) 적극행정 우수공무원 (1점)', defaultScore: 1.0 },
];

export const AnonymousCalculator: React.FC<AnonymousCalculatorProps> = ({ office }) => {
  const [tab, setTab] = useState<CalcTab>('score');

  // Tab 1: Score Calculator (Zero-PII)
  const [anonCode, setAnonCode] = useState('대상#01');
  const [role, setRole] = useState<TeacherRole>('초등');
  const [scope, setScope] = useState<TransferScope>('관내');
  const [schoolId, setSchoolId] = useState<string>(() => {
    return ELEMENTARY_SCHOOLS.find((s) => s.office === office)?.id ?? ELEMENTARY_SCHOOLS[0].id;
  });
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

  const selectedSchool = useMemo(
    () => ELEMENTARY_SCHOOLS.find((s) => s.id === schoolId) ?? ELEMENTARY_SCHOOLS[0],
    [schoolId]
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

  const totalTransferPoint = roundTo3(
    gradeResult.score + rankPointInfo.score + bonusCheck.totalScore
  );

  // Tab 2: First Transfer Timing (제8조제3항)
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

  // Tab 3: Inter-District (제13조)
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
    const p = BONUS_PRESETS.find((x) => x.key === newPresetKey);
    if (!p) return;
    setBonusItems((prev) => [
      ...prev,
      {
        id: `b-${Date.now()}-${Math.random()}`,
        key: p.key,
        label: p.label,
        score: p.defaultScore,
        periodStart: p.hasPeriod ? '2026-03-01' : undefined,
        periodEnd: p.hasPeriod ? '2027-02-28' : undefined,
      },
    ]);
  };

  const handleAddPreferential = () => {
    const p = PREFERENTIAL_OPTIONS.find((x) => x.id === newPrefId);
    if (!p) return;
    const score =
      role === '보건'
        ? p.healthScore
        : role === '영양'
        ? p.nutritionScore
        : role === '사서'
        ? p.librarianScore
        : p.elemScore;
    setBonusItems((prev) => [
      ...prev,
      {
        id: `pref-${Date.now()}-${Math.random()}`,
        key: 'preferential',
        label: `전보우대: ${p.label}`,
        score,
        subType: p.id,
      },
    ]);
  };

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-wrap gap-2 shadow-sm">
        <button
          type="button"
          onClick={() => setTab('score')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
            tab === 'score' ? 'bg-navy-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Calculator className="w-4 h-4" />
          무기명 전보사정점 계산·오류진단
        </button>
        <button
          type="button"
          onClick={() => setTab('firstTiming')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
            tab === 'firstTiming' ? 'bg-navy-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          최초 정기전보 도래시기 판정 (제8조③)
        </button>
        <button
          type="button"
          onClick={() => setTab('interDistrict')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
            tab === 'interDistrict' ? 'bg-navy-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Compass className="w-4 h-4" />
          청간전보 자격·순위 판정 (제13조)
        </button>
      </div>

      {/* TAB 1: Anonymous Score Calculator */}
      {tab === 'score' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 space-y-4">
            {/* Basic Anonymous Info */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  1. 비식별 기본조건 입력 (성명 입력 없음)
                </h3>
                <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                  Zero-PII 무기명
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">관리코드</label>
                  <input
                    type="text"
                    value={anonCode}
                    onChange={(e) => setAnonCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">교사 구분</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as TeacherRole)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  >
                    {(['초등', '특수', '유치원', '유치원특수', '보건', '영양', '사서', '수석'] as TeacherRole[]).map(
                      (r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">전보 범위</label>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as TransferScope)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="관내">관내 전보</option>
                    <option value="청간">청간 전보</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="font-semibold text-slate-600 block mb-1">현임교 선택 (294교)</label>
                  <select
                    value={schoolId}
                    onChange={(e) => setSchoolId(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  >
                    {ELEMENTARY_SCHOOLS.map((s) => (
                      <option key={s.id} value={s.id}>
                        [{s.office} {s.zone}구역] {s.name} ({s.grade}급지
                        {s.adjusted2027 ? ` · ${s.adjusted2027}` : ''})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">현임교 근무(년)</label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={yearsAtSchool}
                    onChange={(e) => setYearsAtSchool(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">총 교육경력(년)</label>
                  <input
                    type="number"
                    min={0}
                    max={45}
                    value={totalCareerYears}
                    onChange={(e) => setTotalCareerYears(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">27.3.1. 만연령</label>
                  <input
                    type="number"
                    min={20}
                    max={65}
                    value={ageAsOf20270301}
                    onChange={(e) => setAgeAsOf20270301(Math.max(20, Number(e.target.value) || 20))}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex flex-col justify-end gap-1 col-span-2 sm:col-span-1">
                  {selectedSchool.adjusted2027 && (
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800">
                      <input
                        type="checkbox"
                        checked={arrivedBefore2027}
                        onChange={(e) => setArrivedBefore2027(e.target.checked)}
                      />
                      급지조정 전 전입자
                    </label>
                  )}
                  {(role === '특수' || role === '유치원특수') && (
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-800">
                      <input
                        type="checkbox"
                        checked={isTouringSpecial}
                        onChange={(e) => setIsTouringSpecial(e.target.checked)}
                      />
                      특수교육순회교사
                    </label>
                  )}
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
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

            {/* Evaluation Score Input */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                2. 근무평정 및 내신순위점 산출 (2024·2025 근평 적용)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">2024 근평(25.2.28)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="미존재시 공란"
                    value={score2024}
                    onChange={(e) => setScore2024(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">2025 근평(26.2.28)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="미존재시 공란"
                    value={score2025}
                    onChange={(e) => setScore2025(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">전보대상 총인원</label>
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={totalCount}
                    onChange={(e) => setTotalCount(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">개인 순위</label>
                  <input
                    type="number"
                    min={1}
                    max={totalCount}
                    value={rank}
                    onChange={(e) => setRank(Math.min(totalCount, Math.max(1, Number(e.target.value) || 1)))}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg">
                산출 평균: <strong className="text-slate-900">{evalAvg.average.toFixed(3)}점</strong> ({evalAvg.methodNote})
              </div>
            </div>

            {/* Bonus Builder */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                3. 가산점 항목 입력 및 중복·상한 자동 검증
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="flex gap-1.5">
                  <select
                    value={newPresetKey}
                    onChange={(e) => setNewPresetKey(e.target.value as BonusCategoryKey)}
                    className="flex-1 px-2 py-1.5 border border-slate-300 rounded-lg bg-white"
                  >
                    {BONUS_PRESETS.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddBonusPreset}
                    className="px-2.5 py-1.5 bg-busan-600 text-white rounded-lg font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> 추가
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <select
                    value={newPrefId}
                    onChange={(e) => setNewPrefId(e.target.value)}
                    className="flex-1 px-2 py-1.5 border border-slate-300 rounded-lg bg-white"
                  >
                    {PREFERENTIAL_OPTIONS.map((p) => (
                      <option key={p.id} value={p.id}>
                        전보우대: {p.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddPreferential}
                    className="px-2.5 py-1.5 bg-amber-600 text-white rounded-lg font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> 우대
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {bonusItems.map((b) => (
                  <div
                    key={b.id}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center gap-2 text-xs"
                  >
                    <span className="font-semibold text-slate-800 flex-1 min-w-[160px]">{b.label}</span>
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
                          className="px-1.5 py-1 border border-slate-300 rounded bg-white text-[11px]"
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
                          className="px-1.5 py-1 border border-slate-300 rounded bg-white text-[11px]"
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
                      className="w-20 px-2 py-1 border border-slate-300 rounded bg-white text-right font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => setBonusItems((prev) => prev.filter((x) => x.id !== b.id))}
                      className="p-1 text-rose-600 hover:bg-rose-100 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Result & Live Audit */}
          <div className="xl:col-span-5 space-y-4">
            <div className="bg-navy-900 text-white rounded-2xl p-6 shadow-lg space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-blue-200 font-semibold">
                  {anonCode} ({role} · {scope}) 사정점 합계
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    gradeResult.isRegularDue
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                      : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                  }`}
                >
                  {gradeResult.isRegularDue
                    ? `정기전보 도래(${gradeResult.requiredYears}년 이상)`
                    : `정기전보 연한 미달(${gradeResult.requiredYears}년 필요)`}
                </span>
              </div>
              <div className="text-4xl font-extrabold tracking-tight">
                {totalTransferPoint.toFixed(3)} <span className="text-lg font-medium text-blue-200">점</span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-navy-700 text-xs">
                <div className="bg-navy-800/80 p-2.5 rounded-xl">
                  <div className="text-slate-300">급지점 ({gradeResult.appliedGrade})</div>
                  <div className="text-lg font-bold mt-0.5">{gradeResult.score}</div>
                </div>
                <div className="bg-navy-800/80 p-2.5 rounded-xl">
                  <div className="text-slate-300">내신순위점</div>
                  <div className="text-lg font-bold mt-0.5">{rankPointInfo.score}</div>
                </div>
                <div className="bg-navy-800/80 p-2.5 rounded-xl">
                  <div className="text-slate-300">가산점 합계</div>
                  <div className="text-lg font-bold mt-0.5">{bonusCheck.totalScore}</div>
                </div>
              </div>
              <div className="text-[11px] text-blue-100 space-y-1">
                <div>• 급지 판정: {gradeResult.note}</div>
                <div>• 순위 판정: {rankPointInfo.note}</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                실시간 규정 오류 진단 ({bonusCheck.issues.length}건)
              </h3>
              {bonusCheck.issues.length === 0 ? (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>현재 입력된 가산점 및 교직수당가산금(1) 조건에서 중복·상한 오류가 발견되지 않았습니다.</span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {bonusCheck.issues.map((iss) => (
                    <div
                      key={iss.id}
                      className={`p-3 rounded-xl border text-xs space-y-1 ${
                        iss.severity === 'error'
                          ? 'bg-rose-50 border-rose-200 text-rose-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        {iss.severity === 'error' ? (
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        )}
                        [{iss.category}] {iss.message}
                      </div>
                      <div className="text-[11px] opacity-80">근거: {iss.ruleBasis}</div>
                      <div className="text-[11px] font-semibold">조치: {iss.suggestion}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: First Regular Transfer Timing (p.33) */}
      {tab === 'firstTiming' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              최초 정기전보 도래시기 산정기 (인사관리세부기준 제8조제3항 · 요령 p.33)
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="font-semibold text-slate-600 block mb-1">전보 사유</label>
                <select
                  value={ftReason}
                  onChange={(e) => setFtReason(e.target.value as 'overcapacity' | 'other_school_reinstatement')}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="overcapacity">1호: 통·폐합, 휴·폐교, 학교분리, 학급감축 과원 전보</option>
                  <option value="other_school_reinstatement">2호: 수급상 불가피한 휴직·파견교사의 타교 복직·복귀</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="inline-flex items-center gap-2 font-semibold text-amber-800 bg-amber-50 px-3 py-2 rounded-lg w-full">
                  <input
                    type="checkbox"
                    checked={ftEduPower}
                    onChange={(e) => setFtEduPower(e.target.checked)}
                  />
                  교육력 제고 학교 간 전보임 (해당 시 본인 희망과 무관하게 반드시 전임교 경력 합산)
                </label>
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">전임교 급지</label>
                <select
                  value={ftPrevGrade}
                  onChange={(e) => setFtPrevGrade(e.target.value as GradeLevel)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  {(['가', '나', '다', '라'] as GradeLevel[]).map((g) => (
                    <option key={g} value={g}>
                      {g}급지
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">현임교 급지</label>
                <select
                  value={ftCurGrade}
                  onChange={(e) => setFtCurGrade(e.target.value as GradeLevel)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  {(['가', '나', '다', '라'] as GradeLevel[]).map((g) => (
                    <option key={g} value={g}>
                      {g}급지
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">전임교 시작일</label>
                <input
                  type="date"
                  value={ftPrevStart}
                  onChange={(e) => setFtPrevStart(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">전임교 종료일</label>
                <input
                  type="date"
                  value={ftPrevEnd}
                  onChange={(e) => setFtPrevEnd(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">현임교 발령일</label>
                <input
                  type="date"
                  value={ftCurStart}
                  onChange={(e) => setFtCurStart(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">육아휴직 합산(0~6월)</label>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={ftChildcareMonths}
                  onChange={(e) => setFtChildcareMonths(Math.min(6, Math.max(0, Number(e.target.value) || 0)))}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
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

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">판정 결과 (2027.3.1. 기준)</h3>
            <div
              className={`p-4 rounded-xl border ${
                ftResult.isEligible20270301
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-rose-50 border-rose-300 text-rose-900'
              }`}
            >
              <div className="text-lg font-extrabold">
                {ftResult.isEligible20270301
                  ? '○ 2027.3.1.자 정기전보 가능'
                  : '× 2027.3.1.자 정기전보 불가 (연한 미달)'}
              </div>
              <p className="text-xs mt-2 leading-relaxed">{ftResult.explanation}</p>
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border">
                <div className="text-slate-500">전임교 경력</div>
                <div className="text-base font-bold">{ftResult.prevMonths}개월</div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border">
                <div className="text-slate-500">현임교 경력</div>
                <div className="text-base font-bold">{ftResult.curMonthsAsOf20270228}개월</div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border">
                <div className="text-slate-500">적용 급지점</div>
                <div className="text-base font-bold text-busan-700">{ftResult.appliedGradeForScore}급지</div>
              </div>
            </div>
            <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl">
              참고: 9.1.자는 정기전보가 시행되지 않으므로(서류작성요령 p.33), 1회 합산 기회를 쓰지 않을 경우 현임교 급지 연한을 채운 뒤 도래하는 3.1.자가 최초 정기전보 도래시기입니다.
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Inter-District Eligibility (제13조) */}
      {tab === 'interDistrict' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs">
            <h3 className="text-base font-bold text-slate-900">
              청간전보 자격·명부 순위 판정기 (세부기준 제13조 · 서식 2-1)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">교사 구분</label>
                <select
                  value={idRole}
                  onChange={(e) => setIdRole(e.target.value as TeacherRole)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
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
                <label className="font-semibold text-slate-600 block mb-1">희망 교육지원청 수</label>
                <select
                  value={idHopeCount}
                  onChange={(e) => setIdHopeCount(Number(e.target.value) as 1 | 2)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value={1}>1희망만 기재</option>
                  <option value={2}>1희망 + 2희망 기재</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">희망청 계속 거주(개월)</label>
                <input
                  type="number"
                  min={0}
                  value={idResMonths}
                  onChange={(e) => setIdResMonths(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">현 지원청 관내근속(개월)</label>
                <input
                  type="number"
                  min={0}
                  value={idTenureMonths}
                  onChange={(e) => setIdTenureMonths(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="space-y-2 pt-2">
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
              <label className="flex items-center gap-2 text-rose-700 font-semibold">
                <input type="checkbox" checked={idDisciplinary} onChange={(e) => setIdDisciplinary(e.target.checked)} />
                징계위원회에 회부 중임 (절차 미종료)
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={id3Child} onChange={(e) => setId3Child(e.target.checked)} />
                3자녀 이상 부양자
              </label>
              {id3Child && (
                <label className="flex items-center gap-2 pl-5 text-blue-700 font-semibold">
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

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">청간전보 판정 결과</h3>
            <div
              className={`p-4 rounded-xl border ${
                idResult.eligible
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-rose-50 border-rose-300 text-rose-900'
              }`}
            >
              <div className="text-base font-extrabold">
                {idResult.eligible ? '청간전보 신청 가능' : '청간전보 신청 불가'}
              </div>
              {idResult.blockReasons.map((r, i) => (
                <p key={i} className="text-xs mt-1.5 font-semibold">
                  • {r}
                </p>
              ))}
            </div>
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
              <div className="text-xs text-blue-700 font-semibold">서식 2-1 명부 등재 순위</div>
              <div className="text-base font-extrabold text-navy-900 mt-1">{idResult.priorityLabel}</div>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600">
              {idResult.notes.map((n, i) => (
                <li key={i}>• {n}</li>
              ))}
              <li>• 초본 제출 시 주소 이전 내역 전체가 나타나야 하며, 해당 기간은 노란색 형광펜 색칠 필수(각 2부).</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
