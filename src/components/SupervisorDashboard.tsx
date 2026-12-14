import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileWarning,
  Filter,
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

interface SupervisorDashboardProps {
  office: EducationOffice;
  userMode: UserMode;
  records: Record<string, SchoolReviewRecord>;
  onUpdateRecord: (schoolId: string, patch: Partial<SchoolReviewRecord>) => void;
  onBulkResetOffice: (office: EducationOffice) => void;
  onImportRecords: (imported: Record<string, SchoolReviewRecord>) => void;
  onOpenAuditor: () => void;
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
  미제출: 'bg-slate-100 text-slate-600 border-slate-300',
  검토대기: 'bg-blue-50 text-blue-700 border-blue-200',
  보완요청: 'bg-rose-50 text-rose-700 border-rose-300',
  검토완료: 'bg-emerald-50 text-emerald-700 border-emerald-300',
};

export const SupervisorDashboard: React.FC<SupervisorDashboardProps> = ({
  office,
  userMode,
  records,
  onUpdateRecord,
  onBulkResetOffice,
  onImportRecords,
  onOpenAuditor,
}) => {
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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
    const nextChecklist = { ...rec.checklist, [key]: !rec.checklist[key] };
    const checkedCount = Object.values(nextChecklist).filter(Boolean).length;
    let nextStatus = rec.status;
    if (checkedCount === 7 && rec.errorCount === 0 && rec.status !== '보완요청') {
      nextStatus = '검토완료';
    } else if (checkedCount > 0 && rec.status === '미제출') {
      nextStatus = '검토대기';
    }
    onUpdateRecord(rec.schoolId, { checklist: nextChecklist, status: nextStatus });
  };

  const handleCopySupplementNotice = (rec: SchoolReviewRecord) => {
    const missingItems = CHECKLIST_LABELS.filter((c) => !rec.checklist[c.key]).map((c) => `- ${c.label}`);
    const text = `[${OFFICE_LABELS[office]} 2027.3.1.자 전보서류 보완 요청]\n대상학교: ${rec.schoolName} (${rec.zone}구역 / ${rec.grade}급지)\n상태: ${rec.status}\n미비/오류 내역:\n${
      rec.supplementReason ? rec.supplementReason : '(보완 사유 미입력)'
    }\n${missingItems.length > 0 ? `\n미확인 서류 항목:\n${missingItems.join('\n')}` : ''}\n※ 비식별 관리번호 기준으로 확인 후 재제출(사송/NEIS 마감취소 후 수정) 바랍니다.`;
    navigator.clipboard?.writeText(text);
    setCopiedId(rec.schoolId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(records, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `전보검토현황_${office}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && typeof parsed === 'object') {
          onImportRecords(parsed);
        }
      } catch {
        alert('올바른 JSON 백업 파일이 아닙니다.');
      }
    };
    reader.readAsText(file);
  };

  const zones = office === '서부' ? [1, 2, 3, 4] : [1, 2, 3, 4, 5];

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>관내 초등학교 현황</span>
            <School className="w-4 h-4 text-busan-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{kpi.total}교</span>
            <span className="text-xs text-slate-500">({office} {zones.length}개 구역)</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            검토완료 {kpi.completed}교 · 대기 {kpi.waiting}교
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>검토 완료율</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-emerald-700">
              {kpi.total ? Math.round((kpi.completed / kpi.total) * 100) : 0}%
            </span>
            <span className="text-xs text-slate-500">
              ({kpi.completed}/{kpi.total}교)
            </span>
          </div>
          <div className="mt-2 w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-emerald-500 h-full transition-all"
              style={{ width: `${kpi.total ? (kpi.completed / kpi.total) * 100 : 0}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>보완요청 / 탐지 오류</span>
            <FileWarning className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-rose-600">{kpi.supplement}교</span>
            <span className="text-xs text-rose-500 font-semibold">오류 누적 {kpi.errors}건</span>
          </div>
          <div className="mt-2">
            <button
              type="button"
              onClick={onOpenAuditor}
              className="text-xs font-semibold text-busan-600 hover:underline"
            >
              서류 오류 자동검토기 바로가기 →
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>핵심 전보일정</span>
            <CalendarClock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-sm font-bold text-slate-900">
            1차 사송·충원: 12.17.(목)
          </div>
          <div className="text-xs text-slate-600 mt-1">
            최종마감: 12.30.(수) · 대사: 1.5./1.8.
          </div>
          <div className="text-xs text-amber-700 font-semibold mt-1">
            NEIS 전보 시행: 2027.1.20.(수)
          </div>
        </div>
      </div>

      {/* Main Split View: School Matrix + Detail Review Drawer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: School Review Matrix */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {OFFICE_LABELS[office]} 학교별 전보서류 검토 현황
              </h2>
              <p className="text-xs text-slate-500">
                {userMode === 'supervisor'
                  ? '장학사 전용: 학교 선택 후 7종 서류 체크, 보완요청 공문 문구 생성, 상태 확정이 가능합니다.'
                  : '실무사 보조모드: 학교별 접수 서류 사전 체크 및 오류 건수 기록 후 장학사께 보고하세요.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                현황 백업
              </button>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                불러오기
                <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => {
                  if (confirm(`${OFFICE_LABELS[office]} 검토 현황을 초기 상태로 되돌리시겠습니까?`)) {
                    onBulkResetOffice(office);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                초기화
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="p-3 bg-slate-50 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="relative col-span-2 sm:col-span-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="학교명 검색..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-busan-500"
              />
            </div>
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="ALL">전체 구역</option>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z}구역 {office === '서부' && z === 4 ? '(영도구)' : ''}
                </option>
              ))}
            </select>
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="ALL">전체 급지</option>
              {(['가', '나', '다', '라'] as const).map((g) => (
                <option key={g} value={g}>
                  {g}급지
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="ALL">전체 상태</option>
              {(['미제출', '검토대기', '보완요청', '검토완료'] as SchoolReviewStatus[]).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Table */}
          <div className="overflow-auto max-h-[540px]">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-600 sticky top-0 z-10 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">학교명</th>
                  <th className="py-2.5 px-2 font-semibold text-center">구역</th>
                  <th className="py-2.5 px-2 font-semibold text-center">급지</th>
                  <th className="py-2.5 px-2 font-semibold text-center">서류체크</th>
                  <th className="py-2.5 px-2 font-semibold text-center">오류/경고</th>
                  <th className="py-2.5 px-3 font-semibold text-center">검토상태</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.map(({ school, rec }) => {
                  const checkedCount = Object.values(rec.checklist).filter(Boolean).length;
                  const isSelected = selectedEntry?.school.id === school.id;
                  return (
                    <tr
                      key={school.id}
                      onClick={() => setSelectedSchoolId(school.id)}
                      className={`cursor-pointer transition ${
                        isSelected ? 'bg-blue-50/90' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-3 font-semibold text-slate-800">
                        <div>{school.name}</div>
                        {(school.adjusted2027 || school.notice2028) && (
                          <div className="text-[10px] font-medium text-amber-700">
                            {school.adjusted2027 ?? school.notice2028}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center text-slate-600">{school.zone}구역</td>
                      <td className="py-2.5 px-2 text-center">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 font-bold text-slate-700">
                          {school.grade}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono text-slate-600">
                        {checkedCount}/7
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {rec.errorCount > 0 ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                            <AlertTriangle className="w-3 h-3" />
                            {rec.errorCount}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_BADGE[rec.status]}`}
                        >
                          {rec.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      <Filter className="w-6 h-6 mx-auto mb-1 opacity-50" />
                      조건에 해당하는 학교가 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Selected School Detail Panel */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between space-y-4">
          {selectedEntry ? (
            <>
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-extrabold text-slate-900">
                        {selectedEntry.school.name}
                      </h3>
                      <span className="text-xs px-2 py-0.5 rounded bg-navy-900 text-white font-semibold">
                        {selectedEntry.school.zone}구역 · {selectedEntry.school.grade}급지
                      </span>
                    </div>
                    {selectedEntry.school.note && (
                      <p className="text-xs text-blue-700 mt-1">{selectedEntry.school.note}</p>
                    )}
                    {selectedEntry.school.adjusted2027 && (
                      <p className="text-xs text-amber-700 font-semibold mt-0.5">
                        2027 급지조정: {selectedEntry.school.adjusted2027} (제7조제2항 경과규정 확인)
                      </p>
                    )}
                  </div>
                  <select
                    value={selectedEntry.rec.status}
                    onChange={(e) =>
                      onUpdateRecord(selectedEntry.school.id, {
                        status: e.target.value as SchoolReviewStatus,
                      })
                    }
                    className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border ${STATUS_BADGE[selectedEntry.rec.status]}`}
                  >
                    <option value="미제출">미제출</option>
                    <option value="검토대기">검토대기</option>
                    <option value="보완요청">보완요청</option>
                    <option value="검토완료">검토완료</option>
                  </select>
                </div>

                {/* Applicant & Error counts */}
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                      전보대상(명)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={selectedEntry.rec.applicantCount}
                      onChange={(e) =>
                        onUpdateRecord(selectedEntry.school.id, {
                          applicantCount: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-rose-600 block mb-1">
                      오류 건수
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={selectedEntry.rec.errorCount}
                      onChange={(e) =>
                        onUpdateRecord(selectedEntry.school.id, {
                          errorCount: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-sm border border-rose-200 rounded-lg text-rose-700 font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-amber-600 block mb-1">
                      경고 건수
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={selectedEntry.rec.warningCount}
                      onChange={(e) =>
                        onUpdateRecord(selectedEntry.school.id, {
                          warningCount: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-sm border border-amber-200 rounded-lg text-amber-700 font-bold"
                    />
                  </div>
                </div>

                {/* 7-Item Checklist */}
                <div>
                  <div className="text-xs font-bold text-slate-700 mb-2">
                    제출 서류 7종 체크리스트 (서류작성요령 p.6 기준)
                  </div>
                  <div className="space-y-1.5">
                    {CHECKLIST_LABELS.map((item) => (
                      <label
                        key={item.key}
                        className="flex items-center gap-2.5 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={selectedEntry.rec.checklist[item.key]}
                          onChange={() => handleToggleChecklist(selectedEntry.rec, item.key)}
                          className="rounded text-busan-600 focus:ring-busan-500"
                        />
                        <span
                          className={
                            selectedEntry.rec.checklist[item.key]
                              ? 'line-through text-slate-400'
                              : 'text-slate-700 font-medium'
                          }
                        >
                          {item.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Quick Rule Citation + Supplement Reason */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">
                      보완 요청 사유 (비식별 코드 기준)
                    </label>
                    <select
                      value=""
                      onChange={(e) => {
                        if (!e.target.value) return;
                        const cur = selectedEntry.rec.supplementReason;
                        onUpdateRecord(selectedEntry.school.id, {
                          supplementReason: cur ? `${cur}\n${e.target.value}` : e.target.value,
                        });
                      }}
                      className="text-[11px] border border-slate-300 rounded px-1.5 py-0.5 text-slate-600"
                    >
                      <option value="">+ 근거조항 원클릭 삽입</option>
                      {REGULATION_ARTICLES.map((art) => (
                        <option key={art.id} value={`[${art.articleNo}] ${art.summary}`}>
                          {art.articleNo} - {art.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="예: 교원#03 - 보직교사와 학폭담당 가산점 중복(세부기준 제9조제2항제2호16,17) 정정 요망"
                    value={selectedEntry.rec.supplementReason}
                    onChange={(e) =>
                      onUpdateRecord(selectedEntry.school.id, { supplementReason: e.target.value })
                    }
                    className="w-full p-2.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-busan-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    장학사·실무사 내부 검토 메모
                  </label>
                  <input
                    type="text"
                    placeholder="예: 12.17 사송 접수 완료, 교감 유선 확인"
                    value={selectedEntry.rec.memo}
                    onChange={(e) =>
                      onUpdateRecord(selectedEntry.school.id, { memo: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">
                  최종수정: {selectedEntry.rec.updatedAt}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopySupplementNotice(selectedEntry.rec)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-navy-900 hover:bg-navy-800 text-white rounded-xl shadow-sm"
                >
                  <ClipboardCopy className="w-3.5 h-3.5" />
                  {copiedId === selectedEntry.school.id ? '복사 완료!' : '학교 보완요청서 복사'}
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Bottom: 2027 Transfer Timeline */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900 mb-3">
          2027.3.1.자 초등교원 전보 주요 일정 로드맵
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {TRANSFER_SCHEDULE_2027.filter((s) => s.isCritical).map((s) => (
            <div
              key={s.id}
              className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-busan-500 transition"
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-busan-700 mb-1">
                <span>{s.phase}</span>
                <span className="px-1.5 py-0.5 bg-blue-100 rounded">{s.actor}</span>
              </div>
              <div className="text-xs font-bold text-slate-900 leading-snug">{s.title}</div>
              <div className="text-[11px] font-semibold text-rose-700 mt-1">{s.dateLabel}</div>
              <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">{s.notes}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
