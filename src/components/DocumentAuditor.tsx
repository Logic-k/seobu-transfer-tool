import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  FileSpreadsheet,
  Info,
  Plus,
  RotateCcw,
  Shield,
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
import { copyToClipboard } from '../utils/nativeBridge';
import { ELEMENTARY_SCHOOLS } from '../data/schools';
import { ConfirmDialogState } from './ToastBar';

interface DocumentAuditorProps {
  office: EducationOffice;
  onApplyErrorsToSchool?: (
    schoolId: string,
    applicantCount: number,
    errorCount: number,
    warningCount: number,
    summaryText: string
  ) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string, canOpenDownloads?: boolean) => void;
  onRequestConfirm?: (dialog: ConfirmDialogState) => void;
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
    reportedRankPoint: 23.1,
    reportedBonusTotal: 4.4,
    bonusDetailsText: '보직교사(1.2), 학교폭력업무(1.2), 2자녀부양(2)',
    hasTeachingAllowance1: true,
    preferredSchoolsCount: 10,
    preferredZonesCount: 3,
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
    bonusDetailsText: '방과후유공(1), 교육복지담당(1)',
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
    reportedRankPoint: 3,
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
  onNotify,
  onRequestConfirm,
}) => {
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [tab, setTab] = useState<AuditorTab>('roster');
  const [autoAnonymize, setAutoAnonymize] = useState(true);
  const [rosterRows, setRosterRows] = useState<TransferRosterRow[]>(SAMPLE_ROSTER_ROWS);
  const [uploadNotice, setUploadNotice] = useState<string>(
    '샘플 데이터 4건이 로드되어 있습니다. 엑셀 업로드 또는 표 셀을 직접 수정해 보세요.'
  );

  const officeSchools = useMemo(
    () => ELEMENTARY_SCHOOLS.filter((s) => s.office === office),
    [office]
  );

  const [targetSchoolId, setTargetSchoolId] = useState<string>(
    () => officeSchools[0]?.id ?? ''
  );

  useEffect(() => {
    if (officeSchools.length > 0) {
      setTargetSchoolId(officeSchools[0].id);
    }
  }, [officeSchools]);

  const [staffingRows, setStaffingRows] = useState<StaffingPlanRow[]>(getSampleStaffingPlan);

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

  const handleDownloadTemplate = async () => {
    try {
      const res = await downloadRosterTemplateExcel();
      onNotify(
        'success',
        res.savedInTauri
          ? `표준 엑셀 서식 저장 완료: ${res.pathOrName}`
          : `표준 엑셀 서식 다운로드 시작: ${res.pathOrName}`,
        res.savedInTauri
      );
    } catch (err) {
      onNotify(
        'error',
        `엑셀 서식 저장 실패: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
      );
    }
  };

  const processExcelFile = (file: File) => {
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      onNotify('error', '지원하지 않는 파일 형식입니다. (.xlsx, .xls, .csv 파일만 가능)');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const buffer = reader.result as ArrayBuffer;
        const { rows, anonymizedCount } = parseRosterWorkbook(buffer, autoAnonymize, office);
        setRosterRows(rows);
        const msg = `[${file.name}] 로컬 파싱 완료 (${rows.length}건, 자동 비식별화 ${anonymizedCount}건)`;
        setUploadNotice(msg);
        onNotify('success', msg);
      } catch {
        onNotify(
          'error',
          '엑셀/CSV 파일을 읽는 중 오류가 발생했습니다. [표준 엑셀 서식]으로 컬럼 형식을 확인해 주세요.'
        );
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processExcelFile(file);
    e.target.value = '';
  };

  const handleDropExcel = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processExcelFile(file);
    }
  };

  const supplementText = useMemo(() => {
    const errs = [...rosterIssues, ...staffingIssues].filter(
      (i) => i.severity === 'error' || i.severity === 'warning'
    );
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
    const schoolName = officeSchools.find((s) => s.id === targetSchoolId)?.name ?? '해당 학교';

    const executeApply = () => {
      onApplyErrorsToSchool(targetSchoolId, rosterRows.length, errCnt, warnCnt, supplementText);
      onNotify('success', `${schoolName} 검토 카드에 오류 ${errCnt}건·경고 ${warnCnt}건을 반영했습니다.`);
    };

    if (onRequestConfirm) {
      onRequestConfirm({
        title: '대시보드 학교 카드 반영 확인',
        message: `[${schoolName}] 학교 카드의 기존 인원·오류·경고·보완사유를 아래 검토 결과로 덮어쓰시겠습니까?\n\n• 전보대상: ${rosterRows.length}명\n• 오류: ${errCnt}건 / 경고: ${warnCnt}건`,
        confirmLabel: '반영하기',
        onConfirm: executeApply,
      });
      return;
    }
    executeApply();
  };

  const handleCopySupplement = async () => {
    const ok = await copyToClipboard(supplementText);
    onNotify(
      ok ? 'success' : 'error',
      ok ? '보완요청서를 클립보드에 복사했습니다.' : '복사에 실패했습니다.'
    );
  };

  const handleAddStaffingRole = () => {
    const candidates: TeacherRole[] = ['초등', '특수', '보건', '영양', '사서', '전문상담', '수석'];
    const existing = new Set(staffingRows.map((r) => r.role));
    const nextRole = candidates.find((c) => !existing.has(c)) ?? '보건';
    setStaffingRows((prev) => [
      ...prev,
      {
        role: nextRole,
        quota2027: 1,
        teachers2026: 1,
        intraOut: 0,
        interOut: 0,
        otherOut: 0,
        vacanciesReturning: 0,
        inboundTransfer: 0,
        inboundNew: 0,
        inboundInvited: 0,
        inboundSpecial: 0,
        reportedRemaining: 1,
        reportedGeneralInbound: 0,
        reportedTotalInbound: 0,
      },
    ]);
  };

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="glass-card rounded-2xl p-1.5 flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTab('roster')}
            className={`px-3.5 py-2 rounded text-xs font-bold border ${
              tab === 'roster'
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            1. 명부·근평·가산점 일괄 검토 ({rosterIssues.length}건)
          </button>
          <button
            type="button"
            onClick={() => setTab('staffing')}
            className={`px-3.5 py-2 rounded text-xs font-bold border ${
              tab === 'staffing'
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            2. 충원(세부)계획표(1-4·1-5) 산식 검증 ({staffingIssues.length}건)
          </button>
          <button
            type="button"
            onClick={() => setTab('envelope')}
            className={`px-3.5 py-2 rounded text-xs font-bold border ${
              tab === 'envelope'
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            3. 봉투·사송 체크 &amp; 보완요청서 생성
          </button>
        </div>

        <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-emerald-900 bg-emerald-50 border border-emerald-400 rounded cursor-pointer">
          <Shield className="w-3.5 h-3.5 text-emerald-700" />
          <input
            type="checkbox"
            checked={autoAnonymize}
            onChange={(e) => setAutoAnonymize(e.target.checked)}
          />
          업로드 시 성명 자동 비식별화
        </label>
      </div>

      {/* TAB 1 */}
      {tab === 'roster' && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOver(true);
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={handleDropExcel}
            className={`border rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 transition-colors ${
              isDraggingOver
                ? 'bg-teal-50/90 border-teal-600 border-dashed shadow-md'
                : 'glass-card'
            }`}
          >
            <div>
              <h3 className="text-sm font-extrabold text-navy-900">
                전보제청자 명부·근평순위·가산점·희망지 일괄 오류검토
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {uploadNotice}{' '}
                <span className="text-busan-700 font-semibold">(엑셀·CSV 파일을 여기에 끌어다 놓을 수 있습니다)</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => void handleDownloadTemplate()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                표준 엑셀 서식 저장
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-busan-600 hover:bg-busan-700 text-white rounded cursor-pointer">
                <Upload className="w-4 h-4" />
                엑셀(.xlsx/.csv) 불러오기
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => {
                  setRosterRows(SAMPLE_ROSTER_ROWS);
                  setUploadNotice('검증용 샘플 데이터 4건이 다시 로드되었습니다.');
                  onNotify('info', '오류검증 샘플 데이터 4건을 불러왔습니다.');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-amber-50 border border-amber-400 hover:bg-amber-100 text-amber-900 rounded"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                샘플 초기화
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-300 rounded overflow-hidden">
            <div className="px-3 py-2 bg-[#f8fafc] border-b border-slate-300 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-navy-900">
                비식별 대상자 명부 ({rosterRows.length}명) — 수치 수정 시 즉시 재검증
              </span>
              <div className="flex items-center gap-1.5">
                {rosterRows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setRosterRows([]);
                      setUploadNotice('명부를 비웠습니다. 엑셀 파일을 불러오거나 [행 추가]를 누르세요.');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-300 hover:bg-rose-50 hover:text-rose-700 text-slate-700 rounded text-xs font-bold"
                  >
                    목록 비우기
                  </button>
                )}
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
                      bonusDetailsText: '',
                      hasTeachingAllowance1: false,
                      preferredSchoolsCount: 10,
                      preferredZonesCount: office === '서부' ? 4 : 5,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-navy-900 hover:bg-navy-800 text-white rounded text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> 행 추가
              </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="gov-table text-xs">
                <thead>
                  <tr>
                    <th className="py-2 px-2">코드</th>
                    <th className="py-2 px-2">직위</th>
                    <th className="py-2 px-2">구분</th>
                    <th className="py-2 px-2">범위</th>
                    <th className="py-2 px-2">2024근평</th>
                    <th className="py-2 px-2">2025근평</th>
                    <th className="py-2 px-2">기재평균</th>
                    <th className="py-2 px-2">순위/총원</th>
                    <th className="py-2 px-2">기재순위점</th>
                    <th className="py-2 px-2">가산점 내역</th>
                    <th className="py-2 px-2">가산금(1)</th>
                    <th className="py-2 px-2">희망교/구역</th>
                    <th className="py-2 px-2">삭제</th>
                  </tr>
                </thead>
                <tbody>
                  {rosterRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 px-2 font-bold text-navy-900 whitespace-nowrap">{row.anonId}</td>
                      <td className="py-1.5 px-1.5">
                        <select
                          value={row.role}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) => (i === idx ? { ...x, role: e.target.value as TeacherRole } : x))
                            )
                          }
                          className="border border-slate-300 rounded px-1 py-0.5 bg-white"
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
                      <td className="py-1.5 px-1.5">
                        <select
                          value={row.transferType}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx ? { ...x, transferType: e.target.value as TransferCategory } : x
                              )
                            )
                          }
                          className="border border-slate-300 rounded px-1 py-0.5 bg-white"
                        >
                          {(['정기', '비정기', '특례', '초빙', '특별전보'] as TransferCategory[]).map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 px-1.5">
                        <select
                          value={row.scope}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) => (i === idx ? { ...x, scope: e.target.value as TransferScope } : x))
                            )
                          }
                          className="border border-slate-300 rounded px-1 py-0.5 bg-white"
                        >
                          <option value="관내">관내</option>
                          <option value="청간">청간</option>
                        </select>
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          step="0.1"
                          value={row.score2024 ?? ''}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx
                                  ? { ...x, score2024: e.target.value === '' ? null : Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                          className="w-14 border border-slate-300 rounded px-1 py-0.5 tabular-nums"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          step="0.1"
                          value={row.score2025 ?? ''}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx
                                  ? { ...x, score2025: e.target.value === '' ? null : Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                          className="w-14 border border-slate-300 rounded px-1 py-0.5 tabular-nums"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          step="0.01"
                          value={row.reportedAvg ?? ''}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx
                                  ? { ...x, reportedAvg: e.target.value === '' ? null : Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                          className="w-16 border border-slate-300 rounded px-1 py-0.5 tabular-nums"
                        />
                      </td>
                      <td className="py-1.5 px-1.5 whitespace-nowrap">
                        <input
                          type="number"
                          min={1}
                          value={row.reportedRank ?? ''}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx ? { ...x, reportedRank: Number(e.target.value) || null } : x
                              )
                            )
                          }
                          className="w-10 border border-slate-300 rounded px-1 py-0.5 tabular-nums"
                        />
                        /
                        <input
                          type="number"
                          min={1}
                          value={row.totalApplicantsInRole ?? ''}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx
                                  ? { ...x, totalApplicantsInRole: Number(e.target.value) || null }
                                  : x
                              )
                            )
                          }
                          className="w-10 border border-slate-300 rounded px-1 py-0.5 tabular-nums"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          step="0.1"
                          value={row.reportedRankPoint ?? ''}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx
                                  ? { ...x, reportedRankPoint: e.target.value === '' ? null : Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                          className="w-14 border border-slate-300 rounded px-1 py-0.5 tabular-nums"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="text"
                          value={row.bonusDetailsText ?? ''}
                          onChange={(e) =>
                            setRosterRows((p) =>
                              p.map((x, i) =>
                                i === idx ? { ...x, bonusDetailsText: e.target.value } : x
                              )
                            )
                          }
                          className="w-40 border border-slate-300 rounded px-1.5 py-0.5"
                          placeholder="예: 보직(1.2), 6학년(1.2)"
                        />
                      </td>
                      <td className="py-1.5 px-1.5 text-center">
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
                      <td className="py-1.5 px-1.5 whitespace-nowrap">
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
                          className="w-10 border border-slate-300 rounded px-1 py-0.5 tabular-nums"
                        />
                        /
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
                          className="w-10 border border-slate-300 rounded px-1 py-0.5 tabular-nums"
                        />
                      </td>
                      <td className="py-1.5 px-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => setRosterRows((p) => p.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-700 hover:bg-rose-50 rounded"
                          title="행 삭제"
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

          <div className="bg-white border border-slate-300 rounded p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-navy-900">
              자동 오류검토 결과 ({rosterIssues.length}건)
            </h3>
            {rosterIssues.length === 0 ? (
              <div className="p-3.5 rounded bg-emerald-50 border border-emerald-400 text-emerald-900 text-[13px] flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                검출된 오류가 없습니다.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                {rosterIssues.map((iss) => (
                  <div
                    key={iss.id}
                    className={`p-3 rounded border text-xs space-y-1 ${
                      iss.severity === 'error'
                        ? 'bg-rose-50 border-rose-400 text-rose-950'
                        : 'bg-amber-50 border-amber-400 text-amber-950'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="inline-flex items-center gap-1">
                        {iss.severity === 'error' ? (
                          <AlertCircle className="w-4 h-4 text-rose-700" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-700" />
                        )}
                        [{iss.rowRef}] {iss.category}
                      </span>
                      <span className="text-[11px] font-mono opacity-75">{iss.code}</span>
                    </div>
                    <p>{iss.message}</p>
                    <p className="opacity-85">근거: {iss.ruleBasis}</p>
                    <p className="font-bold">조치: {iss.suggestion}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2 */}
      {tab === 'staffing' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-navy-900">
                  서식 1-4 · 1-5 충원(세부)계획표 산식 및 50% 초과 검증 (요령 p.11~13)
                </h3>
                <p className="text-xs text-slate-600">
                  잔류자 = 2026교사수 - (관내+청간+기타감소) · 일반전입 = 2027정원 - (잔류자+공석+타시도+신규+초빙+특례)
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setStaffingRows(getSampleStaffingPlan());
                    onNotify('info', '충원계획표 예시 데이터를 복원했습니다.');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 border border-amber-400 hover:bg-amber-100 text-amber-900 rounded text-xs font-bold"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> 샘플 복원
                </button>
                <button
                  type="button"
                  onClick={handleAddStaffingRole}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-navy-900 hover:bg-navy-800 text-white rounded text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" /> 직위 추가
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="gov-table text-xs text-center">
                <thead>
                  <tr>
                    <th className="py-2 px-2">구분</th>
                    <th className="py-2 px-1.5">27정원</th>
                    <th className="py-2 px-1.5">26교사</th>
                    <th className="py-2 px-1.5">관내</th>
                    <th className="py-2 px-1.5">청간</th>
                    <th className="py-2 px-1.5">기타감소</th>
                    <th className="py-2 px-1.5">기재잔류</th>
                    <th className="py-2 px-1.5">공석</th>
                    <th className="py-2 px-1.5">타시도</th>
                    <th className="py-2 px-1.5">신규</th>
                    <th className="py-2 px-1.5">초빙</th>
                    <th className="py-2 px-1.5">특례</th>
                    <th className="py-2 px-1.5">기재일반</th>
                    <th className="py-2 px-1.5">기재충원계</th>
                    <th className="py-2 px-1.5">삭제</th>
                  </tr>
                </thead>
                <tbody>
                  {staffingRows.map((r, idx) => (
                    <tr key={`${r.role}-${idx}`}>
                      <td className="py-1.5 px-1.5 font-bold bg-[#f8fafc]">
                        <select
                          aria-label={`${idx + 1}행 교사 구분`}
                          value={r.role}
                          onChange={(e) =>
                            setStaffingRows((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, role: e.target.value as TeacherRole } : x
                              )
                            )
                          }
                          className="border border-slate-300 rounded px-1 py-0.5 bg-white font-bold"
                        >
                          {(['초등', '특수', '보건', '영양', '사서', '전문상담', '수석'] as TeacherRole[]).map(
                            (roleOpt) => (
                              <option key={roleOpt} value={roleOpt}>
                                {roleOpt}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                      {(
                        [
                          'quota2027',
                          'teachers2026',
                          'intraOut',
                          'interOut',
                          'otherOut',
                          'reportedRemaining',
                          'vacanciesReturning',
                          'inboundTransfer',
                          'inboundNew',
                          'inboundInvited',
                          'inboundSpecial',
                          'reportedGeneralInbound',
                          'reportedTotalInbound',
                        ] as (keyof StaffingPlanRow)[]
                      ).map((field) => (
                        <td key={field} className="py-1 px-1">
                          <input
                            type="number"
                            aria-label={`${r.role} ${field}`}
                            value={Number(r[field] ?? 0)}
                            onChange={(e) =>
                              setStaffingRows((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, [field]: Number(e.target.value) || 0 } : x
                                )
                              )
                            }
                            className="w-12 text-center border border-slate-300 rounded py-0.5 tabular-nums"
                          />
                        </td>
                      ))}
                      <td className="py-1 px-1">
                        <button
                          type="button"
                          onClick={() => setStaffingRows((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-700 hover:bg-rose-50 rounded"
                          title="직위 행 삭제"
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

          <div className="bg-white border border-slate-300 rounded p-4 space-y-2">
            <h3 className="text-sm font-extrabold text-navy-900">충원계획표 검증 결과</h3>
            {staffingIssues.length === 0 ? (
              <div className="p-3.5 rounded bg-emerald-50 border border-emerald-400 text-emerald-900 text-[13px] flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                정원·잔류·충원 합계 및 50% 기준이 모두 정상입니다.
              </div>
            ) : (
              staffingIssues.map((iss) => (
                <div
                  key={iss.id}
                  className={`p-3 rounded border text-xs ${
                    iss.severity === 'error'
                      ? 'bg-rose-50 border-rose-400 text-rose-950'
                      : iss.severity === 'info'
                      ? 'bg-blue-50 border-blue-400 text-blue-950'
                      : 'bg-amber-50 border-amber-400 text-amber-950'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <Info className="w-4 h-4 shrink-0" />
                    [{iss.rowRef}] {iss.category}: {iss.message}
                  </div>
                  <div className="mt-1">근거: {iss.ruleBasis} · 조치: {iss.suggestion}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3 */}
      {tab === 'envelope' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-300 rounded p-4 space-y-2.5 min-w-0">
            <h3 className="text-sm font-extrabold text-navy-900 border-b border-slate-200 pb-2">
              사송 봉투·날인·출력 형식 육안 검토 체크리스트 (요령 p.4~7)
            </h3>
            <div className="border border-slate-300 rounded divide-y divide-slate-200">
              {[
                { id: 'no_edufine', label: '1. K-에듀파인 전자발송이 아닌 [비전자발송-인편] 직인 시행문 출력본인지 확인' },
                { id: 'yellow_cover', label: '2. 서식 8 전보내신서 표지가 반드시 [노란색 용지]로 출력되었는지 확인' },
                { id: 'no_stapler', label: '3. 스테이플러·클립을 사용하지 않고 봉투에 제출했는지 확인' },
                { id: 'seal_mismatch', label: '4. 지원청 제출용 내신서에는 교장·교감만 날인하고 교사 본인은 날인하지 않았는지 확인' },
                { id: 'a4_a3_plan', label: '5. 충원세부계획표(서식 1-5)는 예시자료 삭제 후 A4 + A3 확대복사본 모두 직인 제출했는지 확인' },
                { id: 'hwp_non_homeroom', label: '6. 수석·보건·영양·사서·상담·유치원 내신서가 한글파일 작성본인지 확인' },
                { id: 'zero_school_neis', label: '7. 전보대상자가 0명인 학교도 NEIS 내신서 마감등록 및 제출을 완료했는지 확인' },
              ].map((item) => (
                <label
                  key={item.id}
                  className="flex items-start gap-2.5 p-2.5 hover:bg-slate-50 cursor-pointer text-[13px]"
                >
                  <input
                    type="checkbox"
                    checked={!!paperChecks[item.id]}
                    onChange={(e) =>
                      setPaperChecks((prev) => ({ ...prev, [item.id]: e.target.checked }))
                    }
                    className="mt-0.5"
                  />
                  <span className={paperChecks[item.id] ? 'line-through text-slate-500' : 'text-slate-800'}>
                    {item.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-300 rounded p-4 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <h3 className="text-sm font-extrabold text-navy-900">보완요청서 자동 생성 &amp; 현황판 연동</h3>
              <select
                aria-label="현황판 반영 대상 학교"
                value={targetSchoolId}
                onChange={(e) => setTargetSchoolId(e.target.value)}
                className="text-xs font-bold border border-slate-300 rounded px-2.5 py-1 bg-white max-w-full sm:max-w-[240px] min-w-0"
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
              className="w-full p-3 text-xs bg-[#f8fafc] border border-slate-300 rounded font-mono leading-relaxed"
            />
            <div className="flex flex-wrap justify-end gap-2 no-print">
              {onApplyErrorsToSchool && (
                <button
                  type="button"
                  onClick={handleSyncToDashboard}
                  className="px-3.5 py-2 text-xs font-bold bg-amber-400 hover:bg-amber-300 text-navy-900 rounded border border-amber-500"
                >
                  장학사 대시보드 학교 카드에 반영
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleCopySupplement()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-navy-900 hover:bg-navy-800 text-white rounded"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                보완요청서 복사
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
