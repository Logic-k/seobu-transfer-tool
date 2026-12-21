import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  Download,
  FileCheck2,
  FileWarning,
  Filter,
  FlaskConical,
  Kanban,
  List,
  Maximize2,
  RotateCcw,
  Search,
  TrendingUp,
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
import {
  DonutProgressRing,
  GradientAreaChart,
  onSpotlightMouseMove,
  SlidingSegmented,
  StatusPieRing,
} from './RenderLoopPrimitives';
import { FocusDetailSheet } from './FocusDetailSheet';
import { ConfirmDialogState } from './ToastBar';

interface SupervisorDashboardProps {
  office: EducationOffice;
  userMode: UserMode;
  records: Record<string, SchoolReviewRecord>;
  externalSelectedSchoolId?: string | null;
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
  미제출: 'bg-slate-200/75 text-slate-700 border-slate-300',
  검토대기: 'bg-blue-500/15 text-busan-700 border-blue-400/50',
  보완요청: 'bg-rose-500/15 text-rose-800 border-rose-400/50',
  검토완료: 'bg-emerald-500/15 text-emerald-800 border-emerald-500/50',
};


function useCountUp(target: number, durationMs = 500): number {
  const [val, setVal] = useState(target);

  useEffect(() => {
    const startVal = val;
    if (startVal === target) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(startVal + (target - startVal) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return val;
}

type KpiCardKey = 'completed' | 'waiting' | 'supplement' | 'errors';

export const SupervisorDashboard: React.FC<SupervisorDashboardProps> = ({
  office,
  userMode,
  records,
  externalSelectedSchoolId,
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
  const [activeKpi, setActiveKpi] = useState<KpiCardKey>('completed');
  const [chartMode, setChartMode] = useState<'area' | 'bar'>('area');
  const [ledgerView, setLedgerView] = useState<'list' | 'kanban'>('list');
  const [showChartDone, setShowChartDone] = useState(true);
  const [showChartPending, setShowChartPending] = useState(true);
  const [chartHover, setChartHover] = useState<string | null>(null);
  const [flipCard1, setFlipCard1] = useState(false);
  const [flipCard2, setFlipCard2] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);

  useEffect(() => {
    setZoneFilter('ALL');
    setSelectedSchoolId(null);
  }, [office]);

  useEffect(() => {
    if (externalSelectedSchoolId) {
      setSelectedSchoolId(externalSelectedSchoolId);
    }
  }, [externalSelectedSchoolId]);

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
        checklist: { ...DEFAULT_CHECKLIST },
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
    const rate = total > 0 ? (completed / total) * 100 : 0;
    return { total, completed, waiting, supplement, errors, rate };
  }, [mergedRows]);

  const animRate = useCountUp(kpi.rate);
  const animCompleted = Math.round(useCountUp(kpi.completed));
  const animWaiting = Math.round(useCountUp(kpi.waiting));
  const animSupplement = Math.round(useCountUp(kpi.supplement));
  const animErrors = Math.round(useCountUp(kpi.errors));

  const zones = office === '서부' ? [1, 2, 3, 4] : [1, 2, 3, 4, 5];

  const zoneStats = useMemo(() => {
    return zones.map((z) => {
      const items = mergedRows.filter((r) => r.school.zone === z);
      const done = items.filter((r) => r.rec.status === '검토완료').length;
      const sup = items.filter((r) => r.rec.status === '보완요청').length;
      const pct = items.length > 0 ? Math.round((done / items.length) * 100) : 0;
      return { zone: z, total: items.length, done, pending: items.length - done, sup, pct };
    });
  }, [mergedRows, zones]);

  const chartSeries = useMemo(() => {
    const g12 = mergedRows.filter((r) => r.school.grade === '가' || r.school.grade === '나');
    const g34 = mergedRows.filter((r) => r.school.grade === '다' || r.school.grade === '라');
    const g12Done = g12.filter((r) => r.rec.status === '검토완료').length;
    const g34Done = g34.filter((r) => r.rec.status === '검토완료').length;

    const bars = [
      ...zoneStats.map((zs) => ({
        label: `${zs.zone}구역`,
        done: zs.done,
        pending: zs.pending,
      })),
      { label: '가·나', done: g12Done, pending: g12.length - g12Done },
      { label: '다·라', done: g34Done, pending: g34.length - g34Done },
    ];
    const maxTotal = Math.max(10, ...bars.map((b) => b.done + b.pending));
    return { bars, maxTotal };
  }, [zoneStats, mergedRows]);

  const selectedEntry = useMemo(() => {
    const targetId = selectedSchoolId ?? filteredRows[0]?.school.id;
    return mergedRows.find((r) => r.school.id === targetId) ?? null;
  }, [selectedSchoolId, filteredRows, mergedRows]);

  const selectedIdx = useMemo(() => {
    if (!selectedEntry) return -1;
    return filteredRows.findIndex((r) => r.school.id === selectedEntry.school.id);
  }, [filteredRows, selectedEntry]);

  const handleStepFocus = (delta: -1 | 1) => {
    if (selectedIdx < 0) return;
    const nextIdx = selectedIdx + delta;
    if (nextIdx < 0 || nextIdx >= filteredRows.length) return;
    setSelectedSchoolId(filteredRows[nextIdx].school.id);
  };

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
    const missingItems = CHECKLIST_LABELS.filter((c) => !rec.checklist?.[c.key]).map((c) => `- ${c.label}`);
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
      message: `${OFFICE_LABELS[office]} 관내 학교 검토 체크 내역과 메모를 모두 초기화하시겠습니까?\n(필요 시 먼저 [전체 백업]을 저장해 두세요.)`,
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

  const handleSelectKpiCard = (key: KpiCardKey, targetStatus: string) => {
    setActiveKpi(key);
    setStatusFilter((prev) => (prev === targetStatus && targetStatus !== 'ALL' ? 'ALL' : targetStatus));
  };

  return (
    <div className="space-y-4">
      {/* Top Bento Row: District Summary + 2x2 Interactive KPI + Stacked Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* 1. District Overview & Donut Completion Ring */}
        <div
          onMouseMove={onSpotlightMouseMove}
          style={{ animationDelay: '0ms' }}
          className="xl:col-span-7 2xl:col-span-4 min-w-0 glass-card rl-ambient-header rl-spotlight rl-stagger rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-600">
                  {OFFICE_LABELS[office]} 서류검토
                </span>
                <span className="px-2.5 py-0.5 rounded-full glass-sub text-xs font-extrabold text-navy-900 shrink-0">
                  {office} {zones.length}구역
                </span>
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold tracking-tight text-navy-900 tabular-nums">
                  {animRate.toFixed(1)}%
                </span>
                <span className="text-xs font-bold text-slate-600 tabular-nums">
                  ({animCompleted} / {kpi.total}교)
                </span>
              </div>
              <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-900 text-xs font-bold">
                <span>대기 {animWaiting}교</span>
                <span className="opacity-75">· 보완 {animSupplement}교</span>
              </div>
            </div>
            <DonutProgressRing
              percent={animRate}
              size={68}
              strokeWidth={6}
              label={`${OFFICE_LABELS[office]} 완료율 ${Math.round(animRate)}%`}
            />
          </div>

          <div className="flex flex-wrap gap-2 no-print">
            <button
              type="button"
              onClick={() => setFocusOpen(true)}
              disabled={!selectedEntry}
              className="rl-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold bg-teal-700 hover:bg-teal-800 text-white shadow-sm disabled:opacity-45"
              title="학교를 한 곳씩 큰 글씨 화면으로 차분히 검토합니다"
            >
              <BookOpen className="w-3.5 h-3.5" />
              학교 하나씩 자세히 검토
            </button>
            <button
              type="button"
              onClick={onOpenAuditor}
              className="rl-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-navy-900 hover:bg-navy-800 text-white shadow-sm"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              오류 자동검토
            </button>
            <button
              type="button"
              onClick={() => void handleExportJson()}
              className="rl-press inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-bold glass-sub hover:bg-white text-slate-800"
            >
              <Download className="w-3.5 h-3.5 text-navy-900" />
              전체 백업
            </button>
            <label className="rl-press inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-bold glass-sub hover:bg-white text-slate-800 cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-navy-900" />
              불러오기
              <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
            </label>
            <button
              type="button"
              onClick={handleLoadSample}
              className="rl-press inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-bold bg-amber-50/90 border border-amber-300 hover:bg-amber-100 text-amber-900"
              title="가상 예시 데이터로 대시보드 체험하기"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              예시 체험
            </button>
            {userMode === 'supervisor' && (
              <button
                type="button"
                onClick={handleResetOffice}
                className="rl-press inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-bold bg-rose-50/90 border border-rose-300 hover:bg-rose-100 text-rose-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                초기화
              </button>
            )}
          </div>

          {/* Zone Mini Cards */}
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-2">
              <span>구역별 접수 현황 (클릭 시 표 필터링)</span>
              <span className="text-teal-800 font-extrabold">
                {zoneFilter === 'ALL' ? '전체 구역' : `${zoneFilter}구역 선택됨`}
              </span>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(108px,1fr))] gap-2">
              {zoneStats.map((zs) => {
                const selected = zoneFilter === String(zs.zone);
                return (
                  <button
                    key={zs.zone}
                    type="button"
                    onClick={() =>
                      setZoneFilter((prev) => (prev === String(zs.zone) ? 'ALL' : String(zs.zone)))
                    }
                    className={`rl-press glass-sub rounded-2xl p-2.5 text-left hover:scale-[1.02] hover:-translate-y-0.5 ${
                      selected ? 'ring-2 ring-teal-600 bg-white/90' : ''
                    }`}
                  >
                    <div className="text-xs font-extrabold text-navy-900">
                      {zs.zone}구역{office === '서부' && zs.zone === 4 ? '(영도)' : ''}
                    </div>
                    <div className="text-sm font-extrabold mt-0.5 tabular-nums text-slate-900">
                      {zs.done}/{zs.total}
                    </div>
                    <div
                      className={`text-[11px] font-bold mt-0.5 ${
                        zs.sup > 0 ? 'text-rose-700' : 'text-teal-700'
                      }`}
                    >
                      {zs.sup > 0 ? `보완 ${zs.sup}교` : `${zs.pct}% 완료`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 2. 2x2 Interactive KPI Cards */}
        <div className="xl:col-span-5 2xl:col-span-4 min-w-0 grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-3">
          <button
            type="button"
            aria-pressed={activeKpi === 'completed'}
            onMouseMove={onSpotlightMouseMove}
            style={{ animationDelay: '65ms' }}
            onClick={() => handleSelectKpiCard('completed', '검토완료')}
            className={`rl-stagger rl-spotlight rl-press rl-card-lift rounded-3xl p-4 text-left flex flex-col justify-between min-h-[128px] ${
              activeKpi === 'completed'
                ? 'kpi-active-glass'
                : 'glass-card glass-card-hover'
            }`}
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <span
                className={`text-xs font-bold ${
                  activeKpi === 'completed' ? 'text-white/90' : 'text-slate-600'
                }`}
              >
                검토 완료
              </span>
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  activeKpi === 'completed'
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-500/15 text-emerald-700'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="text-2xl font-extrabold tabular-nums">{animCompleted}교</div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    activeKpi === 'completed'
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-500/15 text-emerald-800'
                  }`}
                >
                  {Math.round(kpi.rate)}%
                </span>
                <span
                  className={`text-[11px] ${
                    activeKpi === 'completed' ? 'text-white/85' : 'text-slate-600'
                  }`}
                >
                  최종 확정
                </span>
              </div>
            </div>
          </button>

          <button
            type="button"
            aria-pressed={activeKpi === 'waiting'}
            onMouseMove={onSpotlightMouseMove}
            style={{ animationDelay: '95ms' }}
            onClick={() => handleSelectKpiCard('waiting', '검토대기')}
            className={`rl-stagger rl-spotlight rl-press rl-card-lift rounded-3xl p-4 text-left flex flex-col justify-between min-h-[128px] ${
              activeKpi === 'waiting'
                ? 'kpi-active-glass'
                : 'glass-card glass-card-hover'
            }`}
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <span
                className={`text-xs font-bold ${
                  activeKpi === 'waiting' ? 'text-white/90' : 'text-slate-600'
                }`}
              >
                검토 대기
              </span>
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  activeKpi === 'waiting'
                    ? 'bg-white/20 text-white'
                    : 'bg-sky-500/15 text-busan-700'
                }`}
              >
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="text-2xl font-extrabold tabular-nums">{animWaiting}교</div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    activeKpi === 'waiting'
                      ? 'bg-white/20 text-white'
                      : 'bg-sky-500/15 text-busan-700'
                  }`}
                >
                  접수 중
                </span>
              </div>
            </div>
          </button>

          <button
            type="button"
            aria-pressed={activeKpi === 'supplement'}
            onMouseMove={onSpotlightMouseMove}
            style={{ animationDelay: '125ms' }}
            onClick={() => handleSelectKpiCard('supplement', '보완요청')}
            className={`rl-stagger rl-spotlight rl-press rl-card-lift rounded-3xl p-4 text-left flex flex-col justify-between min-h-[128px] ${
              activeKpi === 'supplement'
                ? 'kpi-active-glass'
                : 'glass-card glass-card-hover'
            }`}
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <span
                className={`text-xs font-bold ${
                  activeKpi === 'supplement' ? 'text-white/90' : 'text-slate-600'
                }`}
              >
                보완 요청
              </span>
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  activeKpi === 'supplement'
                    ? 'bg-white/20 text-white'
                    : 'bg-rose-500/15 text-rose-700'
                }`}
              >
                <FileWarning className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="text-2xl font-extrabold tabular-nums">{animSupplement}교</div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    activeKpi === 'supplement'
                      ? 'bg-white/20 text-white'
                      : 'bg-rose-500/15 text-rose-800'
                  }`}
                >
                  재제출 필요
                </span>
              </div>
            </div>
          </button>

          <button
            type="button"
            aria-pressed={activeKpi === 'errors'}
            onMouseMove={onSpotlightMouseMove}
            style={{ animationDelay: '155ms' }}
            onClick={() => handleSelectKpiCard('errors', 'ALL')}
            className={`rl-stagger rl-spotlight rl-press rl-card-lift rounded-3xl p-4 text-left flex flex-col justify-between min-h-[128px] ${
              activeKpi === 'errors'
                ? 'kpi-active-glass'
                : 'glass-card glass-card-hover'
            }`}
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <span
                className={`text-xs font-bold ${
                  activeKpi === 'errors' ? 'text-white/90' : 'text-slate-600'
                }`}
              >
                누적 오류 · 전체
              </span>
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  activeKpi === 'errors'
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-500/15 text-amber-800'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="text-2xl font-extrabold tabular-nums">{animErrors}건</div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    activeKpi === 'errors'
                      ? 'bg-white/20 text-white'
                      : 'bg-amber-500/15 text-amber-900'
                  }`}
                >
                  전체 보기
                </span>
              </div>
            </div>
          </button>
        </div>

        {/* 3. Area / Stacked Column Chart */}
        <div
          onMouseMove={onSpotlightMouseMove}
          style={{ animationDelay: '130ms' }}
          className="xl:col-span-12 2xl:col-span-4 min-w-0 glass-card rl-spotlight rl-stagger rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-navy-900">구역 · 급지별 현황</h2>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {chartMode === 'area' ? '포인트 호버 시 완료율 상세' : '범례 클릭 시 막대 계열 전환'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SlidingSegmented
                ariaLabel="차트 형식 전환"
                value={chartMode}
                onChange={setChartMode}
                buttonClassName="px-2 py-0.5 text-[11px] font-bold"
                darkTextClass="text-slate-600 hover:text-slate-900"
                options={[
                  {
                    id: 'area',
                    label: (
                      <>
                        <TrendingUp className="w-3 h-3" strokeWidth={1.75} />
                        영역 추이
                      </>
                    ),
                  },
                  {
                    id: 'bar',
                    label: (
                      <>
                        <BarChart3 className="w-3 h-3" strokeWidth={1.75} />
                        막대
                      </>
                    ),
                  },
                ]}
              />
              {chartMode === 'bar' && (
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setShowChartDone((v) => !v)}
                    className={`inline-flex items-center gap-1 font-bold ${
                      showChartDone ? '' : 'line-through opacity-45'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-teal-600" />
                    <span>완료</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowChartPending((v) => !v)}
                    className={`inline-flex items-center gap-1 font-bold ${
                      showChartPending ? '' : 'line-through opacity-45'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-navy-900" />
                    <span>미완료</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {chartMode === 'area' ? (
            <GradientAreaChart
              points={chartSeries.bars.map((b) => ({
                label: b.label,
                done: b.done,
                pending: b.pending,
                pct:
                  b.done + b.pending > 0
                    ? Math.round((b.done / (b.done + b.pending)) * 100)
                    : 0,
              }))}
            />
          ) : (
            <div className="relative pt-1">
              <svg
                viewBox="0 0 360 178"
                className="w-full h-40 overflow-visible"
                role="img"
                aria-label="구역 및 급지별 서류검토 막대 그래프"
              >
                <defs>
                  <pattern
                    id="dashTealHatch"
                    width="8"
                    height="8"
                    patternTransform="rotate(45 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="8" height="8" fill="#0d9488" />
                    <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,255,255,0.34)" strokeWidth="3" />
                  </pattern>
                </defs>
                <g stroke="rgba(100,116,139,0.22)" strokeDasharray="3 3" strokeWidth="1">
                  <line x1="26" y1="16" x2="352" y2="16" />
                  <line x1="26" y1="60" x2="352" y2="60" />
                  <line x1="26" y1="104" x2="352" y2="104" />
                  <line x1="26" y1="146" x2="352" y2="146" />
                </g>
                <g fill="#64748b" fontSize="11" textAnchor="end">
                  <text x="20" y="20">{chartSeries.maxTotal}</text>
                  <text x="20" y="64">{Math.round((chartSeries.maxTotal * 2) / 3)}</text>
                  <text x="20" y="108">{Math.round(chartSeries.maxTotal / 3)}</text>
                  <text x="20" y="150">0</text>
                </g>
                <g key={`bars-${office}-${kpi.completed}-${showChartPending}-${showChartDone}`}>
                  {chartSeries.bars.map((b, idx) => {
                    const slot = 316 / chartSeries.bars.length;
                    const x = 32 + idx * slot + (slot - 22) / 2;
                    const w = 22;
                    const bottom = 146;
                    const maxH = 124;
                    const pH = showChartPending ? (b.pending / chartSeries.maxTotal) * maxH : 0;
                    const dH = showChartDone ? (b.done / chartSeries.maxTotal) * maxH : 0;
                    const gap = pH > 0 && dH > 0 ? 3 : 0;
                    return (
                      <g
                        key={b.label}
                        className="cursor-pointer"
                        onMouseEnter={() =>
                          setChartHover(`${b.label}: 완료 ${b.done}교 · 미완료 ${b.pending}교`)
                        }
                        onMouseLeave={() => setChartHover(null)}
                      >
                        {pH > 0 && (
                          <rect
                            x={x}
                            y={bottom - pH}
                            width={w}
                            height={pH}
                            rx="5"
                            fill="#1b365d"
                            className="rl-bar-grow"
                            style={{ animationDelay: `${idx * 45}ms` }}
                          />
                        )}
                        {dH > 0 && (
                          <rect
                            x={x}
                            y={bottom - pH - gap - dH}
                            width={w}
                            height={dH}
                            rx="5"
                            fill="url(#dashTealHatch)"
                            className="rl-bar-grow"
                            style={{ animationDelay: `${idx * 45 + 60}ms` }}
                          />
                        )}
                        <text
                          x={x + w / 2}
                          y="167"
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="700"
                          fill="var(--rl-chart-label, #334155)"
                        >
                          {b.label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </svg>
              {chartHover && (
                <div className="absolute top-0 right-1 px-2.5 py-1 rounded-full glass-card text-xs font-bold text-navy-900 shadow-sm pointer-events-none">
                  {chartHover}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Middle Strip: Progress Bar + 2 Flippable 3D Key Rule Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div
          onMouseMove={onSpotlightMouseMove}
          style={{ animationDelay: '170ms' }}
          className="xl:col-span-5 min-w-0 glass-card rl-spotlight rl-stagger rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-extrabold text-navy-900">서식 1~8 본제출 마감 진척률</h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-800 text-xs font-extrabold">
              1차 사송 12.17.(목)
            </span>
          </div>
          <div className="w-full h-3.5 rounded-full hatch-track overflow-hidden p-0.5 border border-white/80">
            <div
              className="h-full rounded-full transition-all duration-500 rl-shimmer-bar"
              style={{
                width: `${kpi.rate}%`,
                background: 'linear-gradient(90deg, #0d9488 0%, #0f766e 100%)',
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
            <span className="font-bold tabular-nums">
              {kpi.completed}교 완료 / 전체 {kpi.total}교
            </span>
            <span className="font-semibold text-amber-800">
              최종마감 12.30.(수) · NEIS 시행 2027.1.20.(수)
            </span>
          </div>
        </div>

        <div style={{ animationDelay: '210ms' }} className="xl:col-span-7 min-w-0 rl-stagger grid grid-cols-1 sm:grid-cols-2 gap-3 no-print">
          {/* 3D Flip Card 1: Envelope & Seal Rules */}
          <div className="flip-scene min-w-0">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setFlipCard1((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setFlipCard1((v) => !v);
                }
              }}
              className={`flip-card w-full min-h-[144px] ${flipCard1 ? 'is-flipped' : ''}`}
              aria-label="서식 8 사송 제출 주의사항 3D 카드 뒤집기"
            >
              <div className="flip-face obsidian-card text-white rounded-3xl p-4 flex flex-col justify-between gap-2 shadow-lg border border-white/15">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold">사송 · 봉투</span>
                  <span className="text-[11px] font-bold text-amber-300">요령 p.4~7</span>
                </div>
                <div>
                  <div className="text-sm font-extrabold">서식 8 노란색 표지</div>
                  <div className="text-xs text-slate-300 mt-0.5">K-에듀파인 전자발송 금지(인편 사송)</div>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                  <span>스테이플러·클립 금지</span>
                  <span className="font-bold text-white shrink-0">클릭해 상세 ↻</span>
                </div>
              </div>
              <div className="flip-face flip-back bg-slate-900 text-white rounded-3xl p-4 flex flex-col justify-between gap-2 shadow-lg border border-white/25">
                <div className="text-xs font-bold text-amber-300">사송 본제출 핵심 체크</div>
                <p className="text-xs leading-relaxed text-slate-200">
                  • 지원청 제출용 내신서: 교장·교감만 날인(교사 날인본은 학교 보관)<br />
                  • 충원세부계획표(1-5): 예시 삭제 후 A4 + A3 확대본 모두 직인 제출
                </p>
                <div className="text-[11px] text-slate-400 text-right">다시 클릭하면 앞면 ↻</div>
              </div>
            </div>
          </div>

          {/* 3D Flip Card 2: 2027 Grade Adjustments */}
          <div className="flip-scene min-w-0">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setFlipCard2((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setFlipCard2((v) => !v);
                }
              }}
              className={`flip-card w-full min-h-[144px] ${flipCard2 ? 'is-flipped' : ''}`}
              aria-label="2027 급지조정 경과조치 3D 카드 뒤집기"
            >
              <div className="flip-face emerald-card text-white rounded-3xl p-4 flex flex-col justify-between gap-2 shadow-lg border border-white/30">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">세부기준 제7조</span>
                  <span className="text-[11px] font-bold text-emerald-100">2027 급지조정</span>
                </div>
                <div>
                  <div className="text-sm font-extrabold">상향 종전급지 · 하향 1년 예고</div>
                  <div className="text-xs text-emerald-100 mt-0.5 leading-relaxed">
                    <span className="whitespace-nowrap">부민(나→가)</span>,{' '}
                    <span className="whitespace-nowrap">온샘(나→가)</span>,{' '}
                    <span className="whitespace-nowrap">구포·부암(다→나)</span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-50">
                  <span>상향 전 전입자 종전 급지 보호</span>
                  <span className="font-bold shrink-0">클릭해 상세 ↻</span>
                </div>
              </div>
              <div className="flip-face flip-back bg-teal-900 text-white rounded-3xl p-4 flex flex-col justify-between gap-2 shadow-lg border border-white/30">
                <div className="text-xs font-bold text-emerald-200">2027·2028 급지 조정 안내</div>
                <p className="text-xs leading-relaxed text-emerald-50">
                  • 2027 하향(즉시 적용): 덕양(가→나), 성남(나→다)<br />
                  • 2028 하향 예고: 옥천·오륙도·연천(가→나), 감천·신촌(다→라)
                </p>
                <div className="text-[11px] text-emerald-200 text-right">다시 클릭하면 앞면 ↻</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Ledger: Table+Inspector Split OR Dealwell 4-Column Kanban Pipeline */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left / Top: School List or Kanban */}
        <div
          style={{ animationDelay: '250ms' }}
          className={`${
            ledgerView === 'kanban' ? 'xl:col-span-12' : 'xl:col-span-7'
          } min-w-0 glass-card rl-stagger rounded-3xl overflow-hidden flex flex-col`}
        >
          <div className="px-4 py-3.5 border-b border-slate-300/50 bg-white/40 flex flex-wrap items-center justify-between gap-2">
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
            <div className="flex flex-wrap items-center gap-2 no-print">
              <SlidingSegmented
                ariaLabel="대장 보기 방식"
                value={ledgerView}
                onChange={setLedgerView}
                buttonClassName="px-2.5 py-1 text-xs font-bold"
                darkTextClass="text-slate-600 hover:text-slate-900"
                options={[
                  {
                    id: 'list',
                    label: (
                      <>
                        <List className="w-3.5 h-3.5" strokeWidth={1.75} />
                        목록·상세
                      </>
                    ),
                  },
                  {
                    id: 'kanban',
                    label: (
                      <>
                        <Kanban className="w-3.5 h-3.5" strokeWidth={1.75} />
                        칸반 보드
                      </>
                    ),
                  },
                ]}
              />
              {(zoneFilter !== 'ALL' || gradeFilter !== 'ALL' || statusFilter !== 'ALL' || search) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setZoneFilter('ALL');
                    setGradeFilter('ALL');
                    setStatusFilter('ALL');
                    setActiveKpi('completed');
                  }}
                  className="rl-press px-2.5 py-1 text-xs font-bold rounded-full glass-sub hover:bg-white text-navy-900"
                >
                  필터 초기화
                </button>
              )}
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="p-2.5 bg-white/30 border-b border-slate-300/50 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="relative col-span-2 sm:col-span-1">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2" />
              <input
                type="text"
                aria-label="학교명 검색"
                placeholder="학교명 검색..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white/85 border border-slate-300/80 rounded-full focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <select
              aria-label="구역 필터"
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white/85 border border-slate-300/80 rounded-full font-medium"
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
              className="px-2.5 py-1.5 text-xs bg-white/85 border border-slate-300/80 rounded-full font-medium"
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
              className="px-2.5 py-1.5 text-xs bg-white/85 border border-slate-300/80 rounded-full font-medium"
            >
              <option value="ALL">전체 상태</option>
              {(['미제출', '검토대기', '보완요청', '검토완료'] as SchoolReviewStatus[]).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div key={ledgerView} className="rl-view-swap">
            {ledgerView === 'kanban' ? (
              <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {(['미제출', '검토대기', '보완요청', '검토완료'] as SchoolReviewStatus[]).map(
                (colStatus) => {
                  const colItems = filteredRows.filter((r) => r.rec.status === colStatus);
                  const canMoveNext =
                    colStatus === '미제출'
                      ? ('검토대기' as SchoolReviewStatus)
                      : colStatus === '검토대기'
                      ? userMode === 'supervisor'
                        ? ('검토완료' as SchoolReviewStatus)
                        : ('보완요청' as SchoolReviewStatus)
                      : colStatus === '보완요청'
                      ? ('검토대기' as SchoolReviewStatus)
                      : null;

                  return (
                    <div
                      key={colStatus}
                      className="rounded-2xl glass-sub p-2.5 flex flex-col gap-2 min-h-[260px]"
                    >
                      <div className="flex items-center justify-between px-1.5 py-1 border-b border-slate-200/70">
                        <div className="flex items-center gap-1.5">
                          <StatusPieRing status={colStatus} size={16} />
                          <span className="text-xs font-extrabold text-navy-900">
                            {colStatus}
                          </span>
                        </div>
                        <span className="text-xs font-extrabold tabular-nums px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                          {colItems.length}교
                        </span>
                      </div>

                      <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
                        {colItems.slice(0, 18).map(({ school, rec }, idx) => {
                          const checkedCount = Object.values(
                            rec.checklist ?? DEFAULT_CHECKLIST
                          ).filter(Boolean).length;
                          const isSelected = selectedEntry?.school.id === school.id;
                          return (
                            <div
                              key={school.id}
                              style={{ animationDelay: `${Math.min(idx, 8) * 28}ms` }}
                              onClick={() => setSelectedSchoolId(school.id)}
                              className={`rl-kanban-${colStatus} rl-stagger rl-card-lift rl-press rounded-xl border p-2.5 space-y-1.5 cursor-pointer ${
                                isSelected ? 'ring-2 ring-teal-500 shadow-sm' : 'hover:shadow-sm'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-extrabold text-navy-900 break-keep">
                                  {school.name}
                                </span>
                                <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 shrink-0 tabular-nums">
                                  {school.zone}구역·{school.grade}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                                <span>서류 {checkedCount}/7</span>
                                {rec.errorCount > 0 && (
                                  <span className="text-rose-700 font-bold">
                                    오류 {rec.errorCount}건
                                  </span>
                                )}
                              </div>
                              {rec.supplementReason && (
                                <p className="text-[11px] text-rose-800 line-clamp-1">
                                  {rec.supplementReason}
                                </p>
                              )}
                              <div className="pt-1 flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedSchoolId(school.id);
                                    setFocusOpen(true);
                                  }}
                                  className="rl-press text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-300 hover:border-teal-600 text-teal-800"
                                >
                                  자세히
                                </button>
                                {canMoveNext && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onUpdateRecord(school.id, { status: canMoveNext });
                                    }}
                                    className="rl-press text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-300 hover:border-teal-500 text-navy-900"
                                  >
                                    → {canMoveNext}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                        {colItems.length > 18 && (
                          <div className="text-center text-[11px] text-slate-600 py-1">
                            +{colItems.length - 18}교 (목록 보기에서 전체 확인)
                          </div>
                        )}
                        {colItems.length === 0 && (
                          <div className="text-center text-xs text-slate-500 py-8">
                            해당 학교 없음
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          ) : (
            <div className="overflow-auto max-h-[540px]">
              <table className="gov-table text-[13px]">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th className="py-2.5 px-3 text-left">학교명</th>
                    <th className="py-2.5 px-2 text-center">구역</th>
                    <th className="py-2.5 px-2 text-center">급지</th>
                    <th className="py-2.5 px-2 text-center">체크</th>
                    <th className="py-2.5 px-2 text-center">오류</th>
                    <th className="py-2.5 px-2 text-center">검토상태</th>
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
                        className={`cursor-pointer transition ${isSelected ? 'gov-row-selected' : ''}`}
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
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-xs">
                              <AlertTriangle className="w-3 h-3" />
                              {rec.errorCount}
                            </span>
                          ) : (
                            <span className="text-slate-500">0</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <div className="inline-flex items-center justify-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${STATUS_BADGE[rec.status]}`}
                            >
                              <StatusPieRing status={rec.status} size={14} />
                              {rec.status}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedSchoolId(school.id);
                                setFocusOpen(true);
                              }}
                              className="rl-press px-2 py-0.5 rounded-full text-[11px] font-bold bg-white border border-slate-300 text-teal-800 hover:border-teal-600 no-print"
                              title={`${school.name} 크게 자세히 검토`}
                            >
                              자세히
                            </button>
                          </div>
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
            )}
          </div>
        </div>

        {/* Right / Bottom: School Detail Inspector */}
        <div
          style={{ animationDelay: '280ms' }}
          className={`${
            ledgerView === 'kanban' ? 'xl:col-span-12' : 'xl:col-span-5'
          } min-w-0 glass-card rl-stagger rounded-3xl p-4 sm:p-5 overflow-hidden flex flex-col`}
        >
          {selectedEntry ? (
            <div key={selectedEntry.school.id} className="rl-inspector-swap flex flex-col justify-between space-y-3 flex-1">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-300/60">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold text-navy-900">
                        {selectedEntry.school.name}
                      </h3>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-navy-900 text-white font-bold">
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
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setFocusOpen(true)}
                      className="rl-press inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold bg-white border border-slate-300 text-teal-800 hover:border-teal-600 no-print"
                      title="큰 글씨 집중 화면으로 보기"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      크게 보기
                    </button>
                    <select
                      aria-label={`${selectedEntry.school.name} 검토 상태`}
                      value={selectedEntry.rec.status}
                      onChange={(e) =>
                        onUpdateRecord(selectedEntry.school.id, {
                          status: e.target.value as SchoolReviewStatus,
                        })
                      }
                      className={`text-xs font-bold px-2.5 py-1.5 rounded-full border ${STATUS_BADGE[selectedEntry.rec.status]}`}
                    >
                      <option value="미제출">미제출</option>
                      <option value="검토대기">검토대기</option>
                      <option value="보완요청">보완요청</option>
                      <option value="검토완료" disabled={userMode !== 'supervisor'}>
                        검토완료 {userMode !== 'supervisor' ? '(장학사 전용)' : ''}
                      </option>
                    </select>
                  </div>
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
                      className="w-full px-2.5 py-1.5 text-[13px] bg-white/85 border border-slate-300/80 rounded-xl tabular-nums"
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
                      className="w-full px-2.5 py-1.5 text-[13px] bg-white/85 border border-rose-300 rounded-xl text-rose-700 font-bold tabular-nums"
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
                      className="w-full px-2.5 py-1.5 text-[13px] bg-white/85 border border-amber-300 rounded-xl text-amber-800 font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-navy-900 mb-1.5">
                    제출 서류 7종 점검표 (서류작성요령 p.6)
                  </div>
                  <div className="glass-sub rounded-2xl divide-y divide-slate-200/70 overflow-hidden">
                    {CHECKLIST_LABELS.map((item) => (
                      <label
                        key={item.key}
                        className="flex items-center gap-2.5 px-3 py-2 hover:bg-white/60 cursor-pointer text-[13px]"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(selectedEntry.rec.checklist?.[item.key])}
                          onChange={() => handleToggleChecklist(selectedEntry.rec, item.key)}
                          className="rounded accent-teal-700"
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
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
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
                      className="text-xs border border-slate-300/80 rounded-full px-2.5 py-0.5 bg-white/85 text-slate-700 max-w-full sm:max-w-[230px] min-w-0"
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
                    className="w-full p-2.5 text-[13px] bg-white/85 border border-slate-300/80 rounded-2xl focus:outline-none focus:ring-2 focus:ring-teal-500"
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
                    className="w-full px-3 py-1.5 text-[13px] bg-white/85 border border-slate-300/80 rounded-xl"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-300/60 flex flex-wrap items-center justify-between gap-2 no-print">
                <span className="text-xs text-slate-600 tabular-nums">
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
                      className="rl-press px-3.5 py-1.5 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-full shadow-sm"
                    >
                      검토완료 확정
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopySupplementNotice(selectedEntry.rec)}
                    className="rl-press inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-navy-900 hover:bg-navy-800 text-white rounded-full shadow-sm"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    보완요청서 복사
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Bottom: 2027 Critical Schedule Table */}
      <div className="glass-card rounded-3xl p-4 sm:p-5">
        <h3 className="text-sm font-extrabold text-navy-900 mb-2.5">
          2027.3.1.자 유·초등교원 전보 주요 마일스톤
        </h3>
        <div className="overflow-x-auto rounded-2xl border border-slate-300/60">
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
      {selectedEntry && (
        <FocusDetailSheet
          open={focusOpen}
          onClose={() => setFocusOpen(false)}
          itemKey={selectedEntry.school.id}
          title={selectedEntry.school.name}
          subtitle={
            selectedEntry.school.note
              ? `${OFFICE_LABELS[office]} · ${selectedEntry.school.note}`
              : `${OFFICE_LABELS[office]} · 서류 7종 상세 검토`
          }
          currentIndex={selectedIdx >= 0 ? selectedIdx : 0}
          totalCount={filteredRows.length}
          onPrev={selectedIdx > 0 ? () => handleStepFocus(-1) : undefined}
          onNext={
            selectedIdx >= 0 && selectedIdx < filteredRows.length - 1
              ? () => handleStepFocus(1)
              : undefined
          }
          prevLabel="이전 학교"
          nextLabel="다음 학교"
          badge={
            <>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-navy-900 text-white font-bold">
                {selectedEntry.school.zone}구역 · {selectedEntry.school.grade}급지
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${STATUS_BADGE[selectedEntry.rec.status]}`}
              >
                <StatusPieRing status={selectedEntry.rec.status} size={14} />
                {selectedEntry.rec.status}
              </span>
            </>
          }
          footerActions={
            <>
              {userMode === 'supervisor' && selectedEntry.rec.status !== '검토완료' && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateRecord(selectedEntry.school.id, { status: '검토완료' });
                    onNotify('success', `${selectedEntry.school.name} 서류가 [검토완료]로 확정되었습니다.`);
                  }}
                  className="rl-press px-4 py-2 text-xs sm:text-sm font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-full shadow-sm"
                >
                  검토완료 확정
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleCopySupplementNotice(selectedEntry.rec)}
                className="rl-press inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold bg-navy-900 hover:bg-navy-800 text-white rounded-full shadow-sm"
              >
                <ClipboardCopy className="w-4 h-4" />
                보완요청서 복사
              </button>
            </>
          }
        >
          {(selectedEntry.school.adjusted2027 || selectedEntry.school.notice2028) && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-amber-950 font-bold korean-prose">
              {selectedEntry.school.adjusted2027 && (
                <div>• 2027학년도 급지 조정: {selectedEntry.school.adjusted2027} (세부기준 제7조제2항 종전급지 확인)</div>
              )}
              {selectedEntry.school.notice2028 && (
                <div>• 2028학년도 하향 예고: {selectedEntry.school.notice2028}</div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-4">
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">검토 상태</label>
              <select
                aria-label={`${selectedEntry.school.name} 상세 검토 상태`}
                value={selectedEntry.rec.status}
                onChange={(e) =>
                  onUpdateRecord(selectedEntry.school.id, {
                    status: e.target.value as SchoolReviewStatus,
                  })
                }
                className="w-full px-3 py-2 text-sm font-bold border border-slate-300 rounded-xl"
              >
                <option value="미제출">미제출</option>
                <option value="검토대기">검토대기</option>
                <option value="보완요청">보완요청</option>
                <option value="검토완료" disabled={userMode !== 'supervisor'}>
                  검토완료 {userMode !== 'supervisor' ? '(장학사 전용)' : ''}
                </option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">전보대상(명)</label>
              <input
                type="number"
                min={0}
                value={selectedEntry.rec.applicantCount}
                onChange={(e) =>
                  onUpdateRecord(selectedEntry.school.id, {
                    applicantCount: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl tabular-nums font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-rose-700 block mb-1">오류 건수</label>
              <input
                type="number"
                min={0}
                value={selectedEntry.rec.errorCount}
                onChange={(e) =>
                  onUpdateRecord(selectedEntry.school.id, {
                    errorCount: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-rose-300 rounded-xl text-rose-700 font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-amber-700 block mb-1">경고 건수</label>
              <input
                type="number"
                min={0}
                value={selectedEntry.rec.warningCount}
                onChange={(e) =>
                  onUpdateRecord(selectedEntry.school.id, {
                    warningCount: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-amber-300 rounded-xl text-amber-800 font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            {(() => {
              const doneCnt = Object.values(
                selectedEntry.rec.checklist ?? DEFAULT_CHECKLIST
              ).filter(Boolean).length;
              return (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-extrabold text-navy-900">
                      제출 서류 7종 점검표 (서류작성요령 p.6)
                    </h3>
                    <span className="text-xs font-extrabold tabular-nums px-2.5 py-0.5 rounded-full bg-teal-600/15 text-teal-800">
                      {doneCnt} / 7 완료
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full hatch-track overflow-hidden">
                    <div
                      className="h-full bg-teal-600 transition-[width] duration-300"
                      style={{ width: `${(doneCnt / 7) * 100}%` }}
                    />
                  </div>
                </>
              );
            })()}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl divide-y divide-slate-200/80 overflow-hidden">
              {CHECKLIST_LABELS.map((item) => {
                const checked = Boolean(selectedEntry.rec.checklist?.[item.key]);
                return (
                  <label
                    key={item.key}
                    className="flex items-center gap-3.5 px-4 py-3 hover:bg-white/70 cursor-pointer transition"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleChecklist(selectedEntry.rec, item.key)}
                      className="w-5 h-5 accent-teal-700 rounded shrink-0"
                    />
                    <span
                      className={`korean-prose ${
                        checked ? 'line-through text-slate-500' : 'text-navy-900 font-semibold'
                      }`}
                    >
                      {item.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="font-bold text-navy-900">보완 요청 사유 (비식별 코드 기준)</label>
                <select
                  aria-label="상세 검토 근거조항 삽입"
                  value=""
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const prev = selectedEntry.rec.supplementReason;
                    onUpdateRecord(selectedEntry.school.id, {
                      supplementReason: prev ? `${prev}\n${e.target.value}` : e.target.value,
                    });
                  }}
                  className="text-xs px-3 py-1.5 bg-white border border-slate-300 rounded-full text-navy-900 max-w-xs"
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
                rows={4}
                placeholder="예: 교원#03 - 보직교사와 학폭담당 가산점 중복(세부기준 제9조제2항제2호16,17) 정정 요망"
                value={selectedEntry.rec.supplementReason}
                onChange={(e) =>
                  onUpdateRecord(selectedEntry.school.id, { supplementReason: e.target.value })
                }
                className="w-full p-3.5 text-sm bg-white border border-slate-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-teal-500 korean-prose"
              />
            </div>

            <div>
              <label className="font-bold text-navy-900 block mb-1.5">내부 처리 메모</label>
              <input
                type="text"
                placeholder="예: 12.17 사송 접수 완료, 교감 유선 확인"
                value={selectedEntry.rec.memo}
                onChange={(e) =>
                  onUpdateRecord(selectedEntry.school.id, { memo: e.target.value })
                }
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl"
              />
            </div>
          </div>
        </FocusDetailSheet>
      )}
    </div>
  );
};
