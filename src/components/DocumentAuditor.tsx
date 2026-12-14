import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  FileSpreadsheet,
  Info,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  EducationOffice,
  StaffingPlanRow,
  TeacherRole,
  TransferCategory,
  TransferRosterRow,
  TransferScope,
} from '../types/transfer';
import { auditStaffingPlan, auditTransferRoster } from '../utils/rulesEngine';
import {
  downloadRosterTemplateExcel,
  getSampleStaffingPlan,
  parseRosterWorkbook,
} from '../utils/excelHelper';
import { ELEMENTARY_SCHOOLS } from '../data/schools';

interface DocumentAuditorProps {
  office: EducationOffice;
  onApplyErrorsToSchool?: (schoolId: string, applicantCount: number, errorCount: number, warningCount: number, summaryText: string) => void;
}

type AuditorTab = 'roster' | 'staffing' | 'envelope';

const SAMPLE_ROSTER_ROWS: TransferRosterRow[] = [
  {
    anonId: '교원#01',
    role: '초등',
    transferType: '정기',
    scope: '관내',
    grade: '나',
    yearsAtSchool: 4,
    totalCareerYears: 16,
    ageAsOf20270301: 39,
    score2024: 96.7,
    score2025: 95.0,
    reportedAvg: 95.85,
    reportedRank: 1,
    totalApplicantsInRole: 8,
    reportedRankPoint: 23.5,
    reportedBonusTotal: 2.2,
    bonusDetailsText: '교육감표창(1), 6학년담임(1.2)',
    hasTeachingAllowance1: false,
    preferredSchoolsCount: 10,
    preferredZonesCount: 4,
  },
  {
    anonId: '교원#02',
    role: '초등',
    transferType: '정기',
    scope: '관내',
    grade: '나',
    yearsAtSchool: 4,
    totalCareerYears: 24,
    ageAsOf20270301: 49,
    score2024: 94.5,
    score2025: 94.5,
    reportedAvg: 94.5,
    reportedRank: 2,
    totalApplicantsInRole: 8,
    reportedRankPoint: 23.1, // 오류: 8명 중 2위는 23.3
    reportedBonusTotal: 4.4,
    bonusDetailsText: '보직교사(1.2), 학교폭력업무(1.2), 2자녀부양(2)',
    hasTeachingAllowance1: true, // 오류: 30년/만55세 미달
    preferredSchoolsCount: 10,
    preferredZonesCount: 3, // 오류: 서부 4구역 누락
  },
  {
    anonId: '교원#03',
    role: '특수',
    transferType: '특례',
    scope: '관내',
    grade: '다',
    yearsAtSchool: 2,
    totalCareerYears: 9,
    ageAsOf20270301: 33,
    score2024: 93.5,
    score2025: 92.8,
    reportedAvg: 93.15,
    reportedRank: 3,
    totalApplicantsInRole: 8,
    reportedRankPoint: 22.9,
    reportedBonusTotal: 2.0,
    bonusDetailsText: '방과후유공(1), 교육복지담당(1)', // 오류: 방과후+교육복지 중복
    hasTeachingAllowance1: false,
    preferredSchoolsCount: 5,
    preferredZonesCount: 0,
    specialReason: '특수교류',
  },
  {
    anonId: '교원#04',
    role: '보건',
    transferType: '정기',
    scope: '관내',
    grade: '나',
    yearsAtSchool: 4,
    totalCareerYears: 20,
    ageAsOf20270301: 46,
    score2024: 92,
    score2025: 90,
    reportedAvg: 91,
    reportedRankPoint: 3, // 오류: 평균 91(우)는 2점
    reportedBonusTotal: 1.5,
    bonusDetailsText: '1자녀(0.5), 감염병관리(1)',
    hasTeachingAllowance1: false,
    preferredSchoolsCount: 10,
    preferredZonesCount: 4,
  },
];

export const DocumentAuditor: React.FC<DocumentAuditorProps> = ({
  office,
  onApplyErrorsToSchool,
}) => {
  const [tab, setTab] = useState<AuditorTab>('roster');
  const [autoAnonymize, setAutoAnonymize] = useState(true);
  const [rosterRows, setRosterRows] = useState<TransferRosterRow[]>(SAMPLE_ROSTER_ROWS);
  const [uploadNotice, setUploadNotice] = useState<string>('샘플 데이터 4건이 로드되어 있습니다. 엑셀 업로드 또는 직접 수정해 보세요.');
  const [targetSchoolId, setTargetSchoolId] = useState<string>(
    () => ELEMENTARY_SCHOOLS.find((s) => s.office === office)?.id ?? ''
  );

  const [staffingRows, setStaffingRows] = useState<StaffingPlanRow[]>(getSampleStaffingPlan);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const [paperChecks, setPaperChecks] = useState<Record<string, boolean>>({
    no_edufine: false,
    yellow_cover: false,
    no_stapler: false,
    seal_mismatch: false,
    a4_a3_plan: false,
    hwp_non_homeroom: false,
    zero_school_neis: false,
  });

  const rosterIssues = useMemo(() => auditTransferRoster(rosterRows, office), [rosterRows, office]);
  const staffingIssues = useMemo(() => auditStaffingPlan(staffingRows), [staffingRows]);

  const officeSchools = useMemo(
    () => ELEMENTARY_SCHOOLS.filter((s) => s.office === office),
    [office]
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const buffer = reader.result as ArrayBuffer;
        const { rows, anonymizedCount } = parseRosterWorkbook(buffer, autoAnonymize);
        setRosterRows(rows);
        setUploadNotice(
          `[${file.name}] 로컬 파싱 완료 (${rows.length}건, 자동 비식별 처리 ${anonymizedCount}건 · 외부 서버 전송 없음)`
        );
      } catch {
        alert('엑셀/CSV 파일을 읽는 중 오류가 발생했습니다. 표준 서식을 다운로드해 컬럼 형식을 확인해 주세요.');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const supplementText = useMemo(() => {
    const errs = [...rosterIssues, ...staffingIssues].filter((i) => i.severity === 'error' || i.severity === 'warning');
    if (errs.length === 0) return '검출된 오류·경고 사항이 없습니다.';
    const schoolName = officeSchools.find((s) => s.id === targetSchoolId)?.name ?? '대상학교';
    return `[${office}교육지원청 2027.3.1.자 전보서류 검토 결과 및 보완 요청]\n대상학교: ${schoolName}\n검출 건수: 오류 ${errs.filter((e) => e.severity === 'error').length}건, 경고 ${errs.filter((e) => e.severity === 'warning').length}건\n\n${errs
      .map(
        (e, i) =>
          `${i + 1}. [${e.rowRef ?? '공통'}] ${e.category}: ${e.message}\n   - 근거: ${e.ruleBasis}\n   - 보완방법: ${e.suggestion}`
      )
      .join('\n')}`;
  }, [rosterIssues, staffingIssues, office, officeSchools, targetSchoolId]);

  const handleSyncToDashboard = () => {
    if (!onApplyErrorsToSchool || !targetSchoolId) return;
    const errCnt = [...rosterIssues, ...staffingIssues].filter((i) => i.severity === 'error').length;
    const warnCnt = [...rosterIssues, ...staffingIssues].filter((i) => i.severity === 'warning').length;
    onApplyErrorsToSchool(
      targetSchoolId,
      rosterRows.length,
      errCnt,
      warnCnt,
      supplementText
    );
    alert('대시보드의 해당 학교 검토 카드에 오류 건수와 보완요청 문구가 반영되었습니다.');
  };

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-wrap items-center justify-between gap-2 shadow-sm">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('roster')}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${
              tab === 'roster' ? 'bg-navy-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            1. 명부·근평·가산점 일괄 검토 ({rosterIssues.length}건)
          </button>
          <button
            type="button"
            onClick={() => setTab('staffing')}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${
              tab === 'staffing' ? 'bg-navy-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            2. 충원(세부)계획표(1-4·1-5) 산식 검증 ({staffingIssues.length}건)
          </button>
          <button
            type="button"
            onClick={() => setTab('envelope')}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${
              tab === 'envelope' ? 'bg-navy-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            3. 봉투·사송 체크 & 보완요청서 생성
          </button>
        </div>

        <div className="flex items-center gap-2 px-2 text-xs">
          <Shield className="w-4 h-4 text-emerald-600" />
          <label className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 cursor-pointer">
            <input
              type="checkbox"
              checked={autoAnonymize}
              onChange={(e) => setAutoAnonymize(e.target.checked)}
            />
            업로드 시 성명 자동 비식별화
          </label>
        </div>
      </div>

      {/* TAB 1: Roster Auditor */}
      {tab === 'roster' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-bold text-slate-900">
                전보제청자 명부·근평순위·가산점·희망지 일괄 오류검토
              </div>
              <div className="text-xs text-slate-500">{uploadNotice}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadRosterTemplateExcel}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                표준 엑셀 템플릿 다운로드
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-busan-600 hover:bg-busan-700 text-white rounded-xl cursor-pointer shadow-sm">
                <Upload className="w-4 h-4" />
                엑셀(.xlsx/.csv) 로컬 검토
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => setRosterRows(SAMPLE_ROSTER_ROWS)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-xl"
              >
                <Sparkles className="w-3.5 h-3.5" />
                오류샘플 불러오기
              </button>
            </div>
          </div>

          {/* Editable Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-3 bg-slate-50 border-b flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                비식별 대상자 목록 ({rosterRows.length}명) — 셀을 직접 수정하면 즉시 재검토됩니다
              </span>
              <button
                type="button"
                onClick={() =>
                  setRosterRows((prev) => [
                    ...prev,
                    {
                      anonId: `교원#${String(prev.length + 1).padStart(2, '0')}`,
                      role: '초등',
                      transferType: '정기',
                      scope: '관내',
                      grade: '나',
                      yearsAtSchool: 4,
                      totalCareerYears: 12,
                      ageAsOf20270301: 37,
                      score2024: 95,
                      score2025: 95,
                      reportedAvg: 95,
                      reportedRank: 1,
                      totalApplicantsInRole: 10,
                      reportedRankPoint: 23.7,
                      hasTeachingAllowance1: false,
                      preferredSchoolsCount: 10,
                      preferredZonesCount: office === '서부' ? 4 : 5,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-navy-900 text-white rounded-lg text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> 행 추가
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-600 border-b">
                  <tr>
                    <th className="py-2 px-2">관리코드</th>
                    <th className="py-2 px-2">직위</th>
                    <th className="py-2 px-2">구분</th>
                    <th className="py-2 px-2">범위</th>
                    <th className="py-2 px-2">급지/년</th>
                    <th className="py-2 px-2">24·25근평</th>
                    <th className="py-2 px-2">기재평균</th>
                    <th className="py-2 px-2">순위/총원</th>
                    <th className="py-2 px-2">기재순위점</th>
                    <th className="py-2 px-2">가산금(1)</th>
                    <th className="py-2 px-2">희망교/구역</th>
                    <th className="py-2 px-2">삭제</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rosterRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-1.5 px-2 font-bold text-navy-900">{row.anonId}</td>
                      <td className="py-1.5 px-2">
                        <select
                          value={row.role}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) => (i === idx ? { ...x, role: e.target.value as TeacherRole } : x))
                            )
                          }
                          className="border rounded px-1 py-0.5 bg-white"
                        >
                          {(['수석', '초등', '특수', '보건', '영양', '사서', '전문상담', '유치원', '유치원특수'] as TeacherRole[]).map(
                            (r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                      <td className="py-1.5 px-2">
                        <select
                          value={row.transferType}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx ? { ...x, transferType: e.target.value as TransferCategory } : x
                              )
                            )
                          }
                          className="border rounded px-1 py-0.5 bg-white"
                        >
                          {(['정기', '비정기', '특례', '초빙', '특별전보'] as TransferCategory[]).map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 px-2">
                        <select
                          value={row.scope}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) => (i === idx ? { ...x, scope: e.target.value as TransferScope } : x))
                            )
                          }
                          className="border rounded px-1 py-0.5 bg-white"
                        >
                          <option value="관내">관내</option>
                          <option value="청간">청간</option>
                        </select>
                      </td>
                      <td className="py-1.5 px-2 whitespace-nowrap">
                        {row.grade} / {row.yearsAtSchool}년
                      </td>
                      <td className="py-1.5 px-2 whitespace-nowrap">
                        {row.score2024 ?? '-'} / {row.score2025 ?? '-'}
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="number"
                          step="0.01"
                          value={row.reportedAvg ?? ''}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) => (i === idx ? { ...x, reportedAvg: Number(e.target.value) } : x))
                            )
                          }
                          className="w-16 border rounded px-1 py-0.5"
                        />
                      </td>
                      <td className="py-1.5 px-2 whitespace-nowrap">
                        {row.reportedRank ?? '-'} / {row.totalApplicantsInRole ?? '-'}
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="number"
                          step="0.1"
                          value={row.reportedRankPoint ?? ''}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx ? { ...x, reportedRankPoint: Number(e.target.value) } : x
                              )
                            )
                          }
                          className="w-16 border rounded px-1 py-0.5"
                        />
                      </td>
                      <td className="py-1.5 px-2 text-center">
                        <input
                          type="checkbox"
                          checked={row.hasTeachingAllowance1}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx ? { ...x, hasTeachingAllowance1: e.target.checked } : x
                              )
                            )
                          }
                        />
                      </td>
                      <td className="py-1.5 px-2 whitespace-nowrap">
                        <input
                          type="number"
                          value={row.preferredSchoolsCount}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx ? { ...x, preferredSchoolsCount: Number(e.target.value) || 0 } : x
                              )
                            )
                          }
                          className="w-11 border rounded px-1 py-0.5"
                        />
                        {' / '}
                        <input
                          type="number"
                          value={row.preferredZonesCount}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx ? { ...x, preferredZonesCount: Number(e.target.value) || 0 } : x
                              )
                            )
                          }
                          className="w-11 border rounded px-1 py-0.5"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <button
                          type="button"
                          onClick={() => setRosterRows((p) => p.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Issue Report */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              자동 오류검토 결과 ({rosterIssues.length}건)
            </h3>
            {rosterIssues.length === 0 ? (
              <div className="p-4 rounded-xl bg-emerald-50 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                검출된 오류가 없습니다.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {rosterIssues.map((iss) => (
                  <div
                    key={iss.id}
                    className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                      iss.severity === 'error'
                        ? 'bg-rose-50 border-rose-200 text-rose-950'
                        : 'bg-amber-50 border-amber-200 text-amber-950'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="inline-flex items-center gap-1">
                        {iss.severity === 'error' ? (
                          <AlertCircle className="w-4 h-4 text-rose-600" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-600" />
                        )}
                        [{iss.rowRef}] {iss.category}
                      </span>
                      <span className="text-[10px] opacity-70">{iss.code}</span>
                    </div>
                    <p>{iss.message}</p>
                    <p className="text-[11px] opacity-80">근거: {iss.ruleBasis}</p>
                    <p className="text-[11px] font-bold">조치: {iss.suggestion}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Staffing Plan Auditor */}
      {tab === 'staffing' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              서식 1-4 · 1-5 충원(세부)계획표 수식 및 50% 초과 검증 (요령 p.11~13)
            </h3>
            <p className="text-xs text-slate-500">
              산식: 잔류자 = 2026교사수 - (관내+청간+기타감소) / 일반전입 = 2027정원 - (잔류자+공석+타시도+신규+초빙·특례)
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-center border border-slate-200">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="py-2 px-2 border">교사구분</th>
                    <th className="py-2 px-2 border">27정원</th>
                    <th className="py-2 px-2 border">26교사수</th>
                    <th className="py-2 px-2 border">관내전보</th>
                    <th className="py-2 px-2 border">청간전보</th>
                    <th className="py-2 px-2 border">기타감소</th>
                    <th className="py-2 px-2 border">기재잔류자</th>
                    <th className="py-2 px-2 border">공석</th>
                    <th className="py-2 px-2 border">초빙·특례</th>
                    <th className="py-2 px-2 border">기재일반전입</th>
                  </tr>
                </thead>
                <tbody>
                  {staffingRows.map((r, idx) => (
                    <tr key={r.role}>
                      <td className="py-1.5 px-2 border font-bold bg-slate-50">{r.role}</td>
                      {(
                        [
                          'quota2027',
                          'teachers2026',
                          'intraOut',
                          'interOut',
                          'otherOut',
                          'reportedRemaining',
                          'vacanciesReturning',
                          'inboundInvited',
                          'reportedGeneralInbound',
                        ] as (keyof StaffingPlanRow)[]
                      ).map((field) => (
                        <td key={field} className="py-1 px-1 border">
                          <input
                            type="number"
                            value={Number(r[field] ?? 0)}
                            onChange={(e) =>
                              setStaffingRows((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, [field]: Number(e.target.value) || 0 } : x
                                )
                              )
                            }
                            className="w-14 text-center border rounded py-0.5"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">충원계획표 검증 결과</h3>
            {staffingIssues.length === 0 ? (
              <div className="p-4 rounded-xl bg-emerald-50 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                정원·잔류·충원 합계 및 50% 기준이 모두 정상입니다.
              </div>
            ) : (
              staffingIssues.map((iss) => (
                <div
                  key={iss.id}
                  className={`p-3 rounded-xl border text-xs ${
                    iss.severity === 'error'
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : iss.severity === 'info'
                      ? 'bg-blue-50 border-blue-200 text-blue-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <Info className="w-4 h-4 shrink-0" />
                    [{iss.rowRef}] {iss.category}: {iss.message}
                  </div>
                  <div className="text-[11px] mt-1">근거: {iss.ruleBasis} · 조치: {iss.suggestion}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Envelope Check & Supplement Generator */}
      {tab === 'envelope' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              사송 봉투·날인·출력 형식 육안 검토 체크리스트 (서류작성요령 p.4~7)
            </h3>
            {[
              { id: 'no_edufine', label: '1. K-에듀파인 전자발송이 아닌 [비전자발송-인편] 직인 시행문 출력본인지 확인' },
              { id: 'yellow_cover', label: '2. 서식 8 전보내신서 표지가 반드시 [노란색 용지]로 출력되었는지 확인' },
              { id: 'no_stapler', label: '3. 스테이플러·클립을 사용하지 않고 봉투에 제출했는지 확인' },
              { id: 'seal_mismatch', label: '4. 지원청 제출용 내신서에는 교장·교감만 날인하고 교사 본인은 날인하지 않았는지 확인(교사 날인본은 학교 보관)' },
              { id: 'a4_a3_plan', label: '5. 충원세부계획표(서식 1-5)는 예시자료 삭제 후 A4 + A3 확대복사본 모두 직인을 찍어 제출했는지 확인' },
              { id: 'hwp_non_homeroom', label: '6. 수석·보건·영양·사서·상담·유치원 내신서가 NEIS 출력이 아닌 한글파일 작성본인지 확인' },
              { id: 'zero_school_neis', label: '7. 전보대상자가 0명인 학교도 NEIS 내신서 마감등록 및 제출을 완료했는지 확인' },
            ].map((item) => (
              <label
                key={item.id}
                className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs"
              >
                <input
                  type="checkbox"
                  checked={!!paperChecks[item.id]}
                  onChange={(e) =>
                    setPaperChecks((prev) => ({ ...prev, [item.id]: e.target.checked }))
                  }
                  className="mt-0.5"
                />
                <span className={paperChecks[item.id] ? 'line-through text-slate-400' : 'text-slate-700'}>
                  {item.label}
                </span>
              </label>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">보완요청서 자동 생성 & 대시보드 연동</h3>
              <select
                value={targetSchoolId}
                onChange={(e) => setTargetSchoolId(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              >
                {officeSchools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.zone}구역/{s.grade})
                  </option>
                ))}
              </select>
            </div>
            <textarea
              readOnly
              rows={12}
              value={supplementText}
              className="w-full p-3 text-xs bg-slate-50 border border-slate-300 rounded-xl font-mono leading-relaxed"
            />
            <div className="flex flex-wrap justify-end gap-2">
              {onApplyErrorsToSchool && (
                <button
                  type="button"
                  onClick={handleSyncToDashboard}
                  className="px-3.5 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-600 text-navy-900 rounded-xl"
                >
                  장학사 대시보드 학교 카드에 반영
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(supplementText);
                  setCopiedNotice(true);
                  setTimeout(() => setCopiedNotice(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-navy-900 hover:bg-navy-800 text-white rounded-xl"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                {copiedNotice ? '복사 완료!' : '보완요청서 복사'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
