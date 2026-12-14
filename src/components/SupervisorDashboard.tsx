import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileWarning,
  Filter,
  FlaskConical,
  RotateCcw,
  School,
  Search,
  Upload,
} from 'lucide-react';
import { REGULATION_ARTICLES } from '../data/regulations';
import { ELEMENTARY_SCHOOLS, OFFICE_LABELS } from '../data/schools';
import { TRANSFER_SCHEDULE_2027 } from '../data/scheduleAndForms';
import {
  EducationOffice,
  SchoolChecklistState,
  SchoolReviewRecord,
  SchoolReviewStatus,
  UserMode,
} from '../types/transfer';
import { copyToClipboard, saveFileLocally } from '../utils/nativeBridge';
import {
  DEFAULT_CHECKLIST,
  getLocalDateString,
  sanitizeReviewRecords,
} from '../utils/recordValidator';
import { ConfirmDialogState } from './ToastBar';

interface SupervisorDashboardProps {
  office: EducationOffice;
  userMode: UserMode;
  records: Record<string, SchoolReviewRecord>;
  onUpdateRecord: (schoolId: string, patch: Partial<SchoolReviewRecord>) => void;
  onBulkResetOffice: (office: EducationOffice) => void;
  onLoadSampleOffice: (office: EducationOffice) => void;
  onImportRecords: (imported: Record<string, SchoolReviewRecord>) => void;
  onOpenAuditor: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string, canOpenDownloads?: boolean) => void;
  onRequestConfirm: (dlg: ConfirmDialogState) => void;
}

const CHECKLIST_LABELS: { key: keyof SchoolChecklistState; label: string }[] = [
  { key: 'form1_official', label: '서식1 표제공문(사송·직인)' },
  { key: 'form1_1_roster', label: '서식1-1 전보제청자 명부' },
  { key: 'form1_2_rank', label: '서식1-2 근평순위명부(구분별)' },
  { key: 'form1_3_bonus', label: '서식1-3 가산점 확인표' },
  { key: 'form1_4_5_plan', label: '서식1-4·1-5 충원계획표(A4+A3)' },
  { key: 'form8_cover', label: '서식8 노란표지·내신서(클립금지)' },
  { key: 'neis_submitted', label: 'NEIS 마감·제출 완료' },
];

const STATUS_BADGE: Record<SchoolReviewStatus, string> = {
  미제출: 'bg-slate-100 text-slate-700 border-slate-400',
  검토대기: 'bg-blue-50 text-busan-700 border-busan-500',
  보완요청: 'bg-rose-50 text-rose-800 border-rose-500',
  검토완료: 'bg-emerald-50 text-emerald-800 border-emerald-600',
};

export const SupervisorDashboard: React.FC<SupervisorDashboardProps> = ({
  office,
  userMode,
  records,
  onUpdateRecord,
  onBulkResetOffice,
  onLoadSampleOffice,
  onImportRecords,
  onOpenAuditor,
  onNotify,
  onRequestConfirm,
}) => {
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(null);

  useEffect(() => {
    setZoneFilter('ALL');
    setSelectedSchoolId(null);
  }, [office]);

  const officeSchools = useMemo(
    () => ELEMENTARY_SCHOOLS.filter((s) => s.office === office),
    [office]
  );

  const mergedRows = useMemo(() => {
    return officeSchools.map((s) => {
      const existing = records[s.id];
      const rec: SchoolReviewRecord = existing ?? {
        schoolId: s.id,
        schoolName: s.name,
        office: s.office,
        grade: s.grade,
        zone: s.zone,
        status: '미제출',
        applicantCount: 0,
        errorCount: 0,
        warningCount: 0,
        checklist: {
          form1_official: false,
          form1_1_roster: false,
          form1_2_rank: false,
          form1_3_bonus: false,
          form1_4_5_plan: false,
          form8_cover: false,
          neis_submitted: false,
        },
        memo: '',
        supplementReason: '',
        updatedAt: '-',
      };
      return { school: s, rec };
    });
  }, [officeSchools, records]);

  const filteredRows = useMemo(() => {
    return mergedRows.filter(({ school, rec }) => {
      if (search && !school.name.includes(search.trim())) return false;
      if (zoneFilter !== 'ALL' && school.zone !== Number(zoneFilter)) return false;
      if (gradeFilter !== 'ALL' && school.grade !== gradeFilter) return false;
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
      return true;
    });
  }, [mergedRows, search, zoneFilter, gradeFilter, statusFilter]);

  const kpi = useMemo(() => {
    const total = mergedRows.length;
    const completed = mergedRows.filter((r) => r.rec.status === '검토완료').length;
    const waiting = mergedRows.filter((r) => r.rec.status === '검토대기').length;
    const supplement = mergedRows.filter((r) => r.rec.status === '보완요청').length;
    const errors = mergedRows.reduce((a, r) => a + r.rec.errorCount, 0);
    return { total, completed, waiting, supplement, errors };
  }, [mergedRows]);

  const selectedEntry = useMemo(() => {
    const targetId = selectedSchoolId ?? filteredRows[0]?.school.id;
    return mergedRows.find((r) => r.school.id === targetId) ?? null;
  }, [selectedSchoolId, filteredRows, mergedRows]);

  const handleToggleChecklist = (rec: SchoolReviewRecord, key: keyof SchoolChecklistState) => {
    const baseChecklist = rec.checklist ?? DEFAULT_CHECKLIST;
    const nextChecklist = { ...baseChecklist, [key]: !baseChecklist[key] };
    const checkedCount = Object.values(nextChecklist).filter(Boolean).length;
    let nextStatus = rec.status;
    if (userMode === 'supervisor' && checkedCount === 7 && rec.errorCount === 0 && rec.status !== '보완요청') {
      nextStatus = '검토완료';
    } else if (checkedCount > 0 && rec.status === '미제출') {
      nextStatus = '검토대기';
    }
    onUpdateRecord(rec.schoolId, { checklist: nextChecklist, status: nextStatus });
  };

  const handleCopySupplementNotice = async (rec: SchoolReviewRecord) => {
    const missingItems = CHECKLIST_LABELS.filter((c) => !rec.checklist[c.key]).map((c) => `- ${c.label}`);
    const text = `[${OFFICE_LABELS[office]} 2027.3.1.자 전보서류 보완 요청]\n대상학교: ${rec.schoolName} (${rec.zone}구역 / ${rec.grade}급지)\n검토상태: ${rec.status}\n미비/오류 내역:\n${
      rec.supplementReason ? rec.supplementReason : '(보완 사유 미입력)'
    }\n${missingItems.length > 0 ? `\n미확인 서류 항목:\n${missingItems.join('\n')}` : ''}\n※ 비식별 관리번호 기준으로 확인 후 재제출(사송 및 NEIS 마감취소 후 수정) 바랍니다.`;

    const ok = await copyToClipboard(text);
    onNotify(
      ok ? 'success' : 'error',
      ok ? `${rec.schoolName} 보완요청서를 클립보드에 복사했습니다.` : '클립보드 복사에 실패했습니다.'
    );
  };

  const handleExportJson = async () => {
    try {
      const fileName = `전보검토현황_전체지원청_${getLocalDateString()}.json`;
      const bytes = new TextEncoder().encode(JSON.stringify(records, null, 2));
      const res = await saveFileLocally(fileName, bytes, 'application/json');
      onNotify(
        'success',
        res.savedInTauri ? `저장 완료: ${res.pathOrName}` : `다운로드 시작: ${res.pathOrName}`,
        res.savedInTauri
      );
    } catch (err) {
      onNotify('error', `현황 백업 저장 실패: ${err instanceof Error ? err.message : '알 수 없는 오류'}`);
    }
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = sanitizeReviewRecords(parsed);
        if (!res.valid) {
          onNotify('error', res.errorReason ?? '올바른 검토현황 JSON 형식이 아닙니다.');
          return;
        }
        onImportRecords(res.records);
        const detail =
          res.repairedCount > 0 || res.rejectedCount > 0
            ? ` (${res.acceptedCount}교 반영, 누락필드 복구 ${res.repairedCount}건, 무시 ${res.rejectedCount}건)`
            : ` (${res.acceptedCount}교 반영)`;
        onNotify('success', `[${file.name}] 검토 현황 백업을 불러왔습니다.${detail}`);
      } catch {
        onNotify('error', 'JSON 파일을 파싱하는 중 오류가 발생했습니다.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetOffice = () => {
    onRequestConfirm({
      title: '검토 현황 초기화 확인',
      message: `${OFFICE_LABELS[office]} 관내 학교 검토 체크 내역과 메모를 모두 초기화하시겠습니까?\n(필요 시 먼저 [현황 백업]을 저장해 두세요.)`,
      confirmLabel: '초기화 실행',
      onConfirm: () => {
        onBulkResetOffice(office);
        onNotify('info', `${OFFICE_LABELS[office]} 검토 현황이 초기화되었습니다.`);
      },
    });
  };

  const handleLoadSample = () => {
    const hasExisting = mergedRows.some((r) => r.rec.status !== '미제출' || r.rec.memo.trim() !== '');
    if (!hasExisting) {
      onLoadSampleOffice(office);
      onNotify('info', `${OFFICE_LABELS[office]} 예시 체험 데이터(11교)를 불러왔습니다. [초기화]로 언제든 비울 수 있습니다.`);
      return;
    }
    onRequestConfirm({
      title: '예시 체험 데이터 불러오기',
      message: `${OFFICE_LABELS[office]}의 기존 입력 내역을 덮어쓰고 예시 체험 데이터(검토완료·보완요청·대기 11교)를 불러올까요?`,
      confirmLabel: '예시 불러오기',
      onConfirm: () => {
        onLoadSampleOffice(office);
        onNotify('info', `${OFFICE_LABELS[office]} 예시 체험 데이터(11교)를 불러왔습니다.`);
      },
    });
  };

  const zones = office === '서부' ? [1, 2, 3, 4] : [1, 2, 3, 4, 5];

  return (
    <div className="space-y-4">
      {/* Official KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-300 rounded p-4 border-t-4 border-t-navy-900">
          <div className="flex items-center justify-between text-slate-600 text-xs font-bold">
            <span>관내 초등학교</span>
            <School className="w-4 h-4 text-navy-900" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-navy-900 tabular-nums">{kpi.total}교</span>
            <span className="text-xs text-slate-500">({office} {zones.length}구역)</span>
          </div>
          <div className="mt-1 text-xs text-slate-600 tabular-nums">
            완료 {kpi.completed}교 / 대기 {kpi.waiting}교
          </div>
        </div>

        <div className="bg-white border border-slate-300 rounded p-4 border-t-4 border-t-emerald-700">
          <div className="flex items-center justify-between text-slate-600 text-xs font-bold">
            <span>서류검토 완료율</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-emerald-800 tabular-nums">
              {kpi.total ? Math.round((kpi.completed / kpi.total) * 100) : 0}%
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              ({kpi.completed}/{kpi.total}교)
            </span>
          </div>
          <div className="mt-2 w-full bg-slate-200 h-2 rounded-sm overflow-hidden">
            <div
              className="bg-emerald-700 h-full transition-all"
              style={{ width: `${kpi.total ? (kpi.completed / kpi.total) * 100 : 0}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-300 rounded p-4 border-t-4 border-t-rose-700">
          <div className="flex items-center justify-between text-slate-600 text-xs font-bold">
            <span>보완요청 · 탐지 오류</span>
            <FileWarning className="w-4 h-4 text-rose-700" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-rose-700 tabular-nums">{kpi.supplement}교</span>
            <span className="text-xs text-rose-700 font-bold tabular-nums">오류 {kpi.errors}건</span>
          </div>
          <div className="mt-1">
            <button
              type="button"
              onClick={onOpenAuditor}
              className="text-xs font-bold text-busan-600 hover:underline"
            >
              서류 오류 자동검토기로 이동 →
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-300 rounded p-4 border-t-4 border-t-amber-600">
          <div className="flex items-center justify-between text-slate-600 text-xs font-bold">
            <span>핵심 전보일정 안내</span>
            <CalendarClock className="w-4 h-4 text-amber-700" />
          </div>
          <div className="mt-1.5 text-[13px] font-bold text-slate-900">
            1차 사송·충원: 12.17.(목)
          </div>
          <div className="text-xs text-slate-600 mt-0.5">
            최종마감: 12.30.(수) / 대사: 1.5.·1.8.
          </div>
          <div className="text-xs text-amber-800 font-bold mt-0.5">
            NEIS 전보 시행: 2027.1.20.(수)
          </div>
        </div>
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: School List */}
        <div className="xl:col-span-7 bg-white border border-slate-300 rounded flex flex-col">
          <div className="px-4 py-3 border-b border-slate-300 bg-[#f8fafc] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-navy-900">
                {OFFICE_LABELS[office]} 학교별 전보서류 접수·검토 대장
              </h2>
              <p className="text-xs text-slate-600">
                {userMode === 'supervisor'
                  ? '장학사 모드: 7종 서류 확인, 상태 최종 확정(검토완료/보완요청), 보완요청서 발급'
                  : '실무사 모드: 사송·NEIS 서류 1차 사전검토 및 특이사항 기록 후 장학사 보고'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 no-print">
              <button
                type="button"
                onClick={() => void handleExportJson()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded"
              >
                <Download className="w-3.5 h-3.5 text-navy-900" />
                전체 백업
              </button>
              <label className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-navy-900" />
                불러오기
                <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
              </label>
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-900 rounded"
                title="가상 예시 데이터로 대시보드 체험하기"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                예시 체험
              </button>
              {userMode === 'supervisor' && (
                <button
                  type="button"
                  onClick={handleResetOffice}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-rose-50 border border-rose-300 hover:bg-rose-100 text-rose-800 rounded"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  초기화
                </button>
              )}
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="p-2.5 bg-slate-100 border-b border-slate-300 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="relative col-span-2 sm:col-span-1">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
              <input
                type="text"
                aria-label="학교명 검색"
                placeholder="학교명 검색..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-2 py-1 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-busan-600"
              />
            </div>
            <select
              aria-label="구역 필터"
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="px-2 py-1 text-xs bg-white border border-slate-300 rounded font-medium"
            >
              <option value="ALL">전체 구역</option>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z}구역 {office === '서부' && z === 4 ? '(영도구)' : ''}
                </option>
              ))}
            </select>
            <select
              aria-label="급지 필터"
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="px-2 py-1 text-xs bg-white border border-slate-300 rounded font-medium"
            >
              <option value="ALL">전체 급지</option>
              {(['가', '나', '다', '라'] as const).map((g) => (
                <option key={g} value={g}>
                  {g}급지
                </option>
              ))}
            </select>
            <select
              aria-label="검토 상태 필터"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2 py-1 text-xs bg-white border border-slate-300 rounded font-medium"
            >
              <option value="ALL">전체 상태</option>
              {(['미제출', '검토대기', '보완요청', '검토완료'] as SchoolReviewStatus[]).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-auto max-h-[540px]">
            <table className="gov-table text-[13px]">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className="py-2 px-3 text-left">학교명</th>
                  <th className="py-2 px-2 text-center">구역</th>
                  <th className="py-2 px-2 text-center">급지</th>
                  <th className="py-2 px-2 text-center">체크</th>
                  <th className="py-2 px-2 text-center">오류</th>
                  <th className="py-2 px-2 text-center">검토상태</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map(({ school, rec }) => {
                  const checkedCount = Object.values(rec.checklist ?? DEFAULT_CHECKLIST).filter(Boolean).length;
                  const isSelected = selectedEntry?.school.id === school.id;
                  return (
                    <tr
                      key={school.id}
                      onClick={() => setSelectedSchoolId(school.id)}
                      className={`cursor-pointer ${isSelected ? '!bg-blue-100/80' : ''}`}
                    >
                      <td className="py-2 px-3 font-bold text-slate-900">
                        <div>{school.name}</div>
                        {(school.adjusted2027 || school.notice2028) && (
                          <div className="text-[11px] font-semibold text-amber-800">
                            {school.adjusted2027 ?? school.notice2028}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-2 text-center tabular-nums">{school.zone}구역</td>
                      <td className="py-2 px-2 text-center font-bold">{school.grade}</td>
                      <td className="py-2 px-2 text-center font-mono tabular-nums">{checkedCount}/7</td>
                      <td className="py-2 px-2 text-center tabular-nums">
                        {rec.errorCount > 0 ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-xs">
                            <AlertTriangle className="w-3 h-3" />
                            {rec.errorCount}
                          </span>
                        ) : (
                          <span className="text-slate-500">0</span>
                        )}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-xs font-bold border ${STATUS_BADGE[rec.status]}`}
                        >
                          {rec.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      <Filter className="w-5 h-5 mx-auto mb-1 opacity-50" />
                      조건에 해당하는 학교가 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: School Detail Inspector */}
        <div className="xl:col-span-5 bg-white border border-slate-300 rounded p-4 flex flex-col justify-between space-y-3">
          {selectedEntry ? (
            <>
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-300">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold text-navy-900">
                        {selectedEntry.school.name}
                      </h3>
                      <span className="text-xs px-2 py-0.5 rounded bg-navy-900 text-white font-bold">
                        {selectedEntry.school.zone}구역 · {selectedEntry.school.grade}급지
                      </span>
                    </div>
                    {selectedEntry.school.note && (
                      <p className="text-xs text-busan-700 font-medium mt-1">{selectedEntry.school.note}</p>
                    )}
                    {selectedEntry.school.adjusted2027 && (
                      <p className="text-xs text-amber-800 font-bold mt-0.5">
                        2027 급지조정: {selectedEntry.school.adjusted2027} (제7조제2항 확인)
                      </p>
                    )}
                  </div>
                  <select
                    aria-label={`${selectedEntry.school.name} 검토 상태`}
                    value={selectedEntry.rec.status}
                    onChange={(e) =>
                      onUpdateRecord(selectedEntry.school.id, {
                        status: e.target.value as SchoolReviewStatus,
                      })
                    }
                    className={`text-xs font-bold px-2.5 py-1.5 rounded border ${STATUS_BADGE[selectedEntry.rec.status]}`}
                  >
                    <option value="미제출">미제출</option>
                    <option value="검토대기">검토대기</option>
                    <option value="보완요청">보완요청</option>
                    <option value="검토완료" disabled={userMode !== 'supervisor'}>
                      검토완료 {userMode !== 'supervisor' ? '(장학사 전용)' : ''}
                    </option>
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">전보대상(명)</label>
                    <input
                      type="number"
                      aria-label="전보대상 인원"
                      min={0}
                      value={selectedEntry.rec.applicantCount}
                      onChange={(e) =>
                        onUpdateRecord(selectedEntry.school.id, {
                          applicantCount: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-[13px] border border-slate-300 rounded tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-rose-700 block mb-1">오류 건수</label>
                    <input
                      type="number"
                      aria-label="오류 건수"
                      min={0}
                      value={selectedEntry.rec.errorCount}
                      onChange={(e) =>
                        onUpdateRecord(selectedEntry.school.id, {
                          errorCount: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-[13px] border border-rose-300 rounded text-rose-700 font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-amber-700 block mb-1">경고 건수</label>
                    <input
                      type="number"
                      aria-label="경고 건수"
                      min={0}
                      value={selectedEntry.rec.warningCount}
                      onChange={(e) =>
                        onUpdateRecord(selectedEntry.school.id, {
                          warningCount: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-[13px] border border-amber-300 rounded text-amber-800 font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-navy-900 mb-1.5">
                    제출 서류 7종 점검표 (서류작성요령 p.6)
                  </div>
                  <div className="border border-slate-300 rounded divide-y divide-slate-200">
                    {CHECKLIST_LABELS.map((item) => (
                      <label
                        key={item.key}
                        className="flex items-center gap-2.5 px-3 py-2 hover:bg-slate-50 cursor-pointer text-[13px]"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(selectedEntry.rec.checklist?.[item.key])}
                          onChange={() => handleToggleChecklist(selectedEntry.rec, item.key)}
                          className="rounded text-busan-600"
                        />
                        <span
                          className={
                            selectedEntry.rec.checklist?.[item.key]
                              ? 'line-through text-slate-500'
                              : 'text-slate-800 font-medium'
                          }
                        >
                          {item.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-xs font-bold text-navy-900">
                      보완 요청 사유 (비식별 코드 기준)
                    </label>
                    <select
                      aria-label="근거조항 삽입"
                      value=""
                      onChange={(e) => {
                        if (!e.target.value) return;
                        const cur = selectedEntry.rec.supplementReason;
                        onUpdateRecord(selectedEntry.school.id, {
                          supplementReason: cur ? `${cur}\n${e.target.value}` : e.target.value,
                        });
                      }}
                      className="text-xs border border-slate-300 rounded px-2 py-0.5 bg-white text-slate-700"
                    >
                      <option value="">+ 근거조항 삽입</option>
                      {REGULATION_ARTICLES.map((art) => (
                        <option key={art.id} value={`[${art.articleNo}] ${art.summary}`}>
                          {art.articleNo} - {art.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    aria-label="보완 요청 사유"
                    rows={3}
                    placeholder="예: 교원#03 - 보직교사와 학폭담당 가산점 중복(세부기준 제9조제2항제2호16,17) 정정 요망"
                    value={selectedEntry.rec.supplementReason}
                    onChange={(e) =>
                      onUpdateRecord(selectedEntry.school.id, { supplementReason: e.target.value })
                    }
                    className="w-full p-2.5 text-[13px] border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-busan-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-navy-900 block mb-1">
                    내부 처리 메모
                  </label>
                  <input
                    type="text"
                    aria-label="내부 처리 메모"
                    placeholder="예: 12.17 사송 접수 완료, 교감 유선 확인"
                    value={selectedEntry.rec.memo}
                    onChange={(e) =>
                      onUpdateRecord(selectedEntry.school.id, { memo: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-[13px] border border-slate-300 rounded"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-300 flex flex-wrap items-center justify-between gap-2 no-print">
                <span className="text-xs text-slate-500 tabular-nums">
                  최종수정: {selectedEntry.rec.updatedAt}
                </span>
                <div className="flex items-center gap-2">
                  {userMode === 'supervisor' && selectedEntry.rec.status !== '검토완료' && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateRecord(selectedEntry.school.id, { status: '검토완료' });
                        onNotify('success', `${selectedEntry.school.name} 서류가 [검토완료]로 확정되었습니다.`);
                      }}
                      className="px-3 py-1.5 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded"
                    >
                      검토완료 확정
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopySupplementNotice(selectedEntry.rec)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-navy-900 hover:bg-navy-800 text-white rounded"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    보완요청서 복사
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Bottom: 2027 Critical Schedule Table */}
      <div className="bg-white border border-slate-300 rounded p-4">
        <h3 className="text-sm font-extrabold text-navy-900 mb-2.5">
          2027.3.1.자 유·초등교원 전보 주요 마일스톤
        </h3>
        <div className="overflow-x-auto">
          <table className="gov-table text-xs">
            <thead>
              <tr>
                <th className="py-2 px-3 text-left">구분</th>
                <th className="py-2 px-3 text-left">핵심 업무</th>
                <th className="py-2 px-3 text-left">기한(예정)</th>
                <th className="py-2 px-3 text-center">주체</th>
                <th className="py-2 px-3 text-left">유의사항</th>
              </tr>
            </thead>
            <tbody>
              {TRANSFER_SCHEDULE_2027.filter((s) => s.isCritical).map((s) => (
                <tr key={s.id}>
                  <td className="py-2 px-3 font-bold text-navy-900 whitespace-nowrap">{s.phase}</td>
                  <td className="py-2 px-3 font-bold text-slate-900">{s.title}</td>
                  <td className="py-2 px-3 font-bold text-rose-700 whitespace-nowrap">{s.dateLabel}</td>
                  <td className="py-2 px-3 text-center whitespace-nowrap">{s.actor}</td>
                  <td className="py-2 px-3 text-slate-700">{s.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
