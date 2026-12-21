import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCopy,
  FileSearch,
  Grid3X3,
  MessageSquareText,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  BONUS_PRESETS_BY_ROLE,
  PREFERENTIAL_OPTIONS_BY_ROLE,
  RoleBonusPreset,
} from '../data/regulations';
import {
  BonusCategoryKey,
  BonusInputItem,
  TeacherRole,
  TransferScope,
} from '../types/transfer';
import {
  BonusItemStatus,
  BonusMatrixCell,
  BonusPdfEvidence,
  BonusRuleExplanationItem,
  PDF_CAP_FORMS_P49,
  PDF_EXAMPLE_FORMS_P52,
  PDF_MATRIX_FORMS_P48,
  buildSelectedBonusExplanations,
  calculateTransferBonusPoints,
  formatBonusEvidenceReport,
  formatExplanationScript,
  getBonusPdfEvidence,
  getBonusTierOptions,
} from '../utils/bonusAutoCalculator';
import {
  getOfficialPdfPage,
  highlightVerbatimSegments,
} from '../utils/verbatimPdfSearch';
import { FocusDetailSheet } from './FocusDetailSheet';

interface BonusAutoCalculatorProps {
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface PresetScenario {
  id: string;
  label: string;
  desc: string;
  role: TeacherRole;
  scope: TransferScope;
  age: number;
  career: number;
  items: BonusInputItem[];
}

type ExplanationFilter = 'all' | 'triggered' | 'non_overlap' | 'cap' | 'exception';

const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: 'elem-p48',
    label: '초등 복합중복 (요령 p.48 사례)',
    desc: '6담임+보직+학폭+우대2건+표창 → 8.600 → 5.000점',
    role: '초등',
    scope: '관내',
    age: 41,
    career: 16,
    items: [
      { id: 'sc1-award', key: 'award', label: '1) 표창 (장관·교육감·교육장)', score: 1.0, tierId: 'minister_etc' },
      { id: 'sc1-g6', key: 'grade6_homeroom', label: '14) 6학년 담임경력', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
      { id: 'sc1-head', key: 'head_teacher', label: '16) 보직교사 경력', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
      { id: 'sc1-viol', key: 'school_violence', label: '17) 학교폭력업무담당', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
      { id: 'sc1-p1', key: 'preferential', label: '전보우대: 2자녀 부양자', score: 2.0, subType: 'child_2' },
      { id: 'sc1-p2', key: 'preferential', label: '전보우대: 임신·만2세 미만 자녀 부양', score: 2.0, subType: 'pregnant_or_under2' },
    ],
  },
  {
    id: 'elem-2027',
    label: '초등 2027 신설·일몰·청간 예외',
    desc: '통학차량×보직 충돌 + 방과후 일몰 + 영도구 청간 제외',
    role: '초등',
    scope: '청간',
    age: 44,
    career: 19,
    items: [
      { id: 'sc2-head', key: 'head_teacher', label: '16) 보직교사 경력', score: 1.2, periodStart: '2027-03-01', periodEnd: '2028-02-29' },
      { id: 'sc2-bus', key: 'school_bus', label: '21) [2027신설] 통학차량 업무 담당', score: 1.2, periodStart: '2027-03-01', periodEnd: '2028-02-29' },
      { id: 'sc2-af', key: 'afterschool_care', label: '8) 방과후학교 업무 담당', score: 2.0, tierId: 'afterschool_manager', periodStart: '2026-03-01', periodEnd: '2028-02-29' },
      { id: 'sc2-yd', key: 'yeongdo', label: '10) 서부 영도구 학교 근무', score: 1.0, periodStart: '2025-03-01', periodEnd: '2027-02-28' },
      { id: 'sc2-g6', key: 'grade6_homeroom', label: '14) 6학년 담임경력', score: 2.4, periodStart: '2023-03-01', periodEnd: '2025-02-28' },
      { id: 'sc2-g1', key: 'grade1_homeroom', label: '20) 1학년 담임경력', score: 1.2, periodStart: '2025-03-01', periodEnd: '2026-02-28' },
    ],
  },
  {
    id: 'kinder-2027',
    label: '유치원 단설·보직·개원중복',
    desc: '단설+보직 연 2점 상한 + 2027 신설+개원 중복 허용',
    role: '유치원',
    scope: '관내',
    age: 39,
    career: 13,
    items: [
      { id: 'sc3-single', key: 'kinder_single_center', label: '1) 단설유치원 근무경력', score: 1.5, periodStart: '2025-03-01', periodEnd: '2026-02-28' },
      { id: 'sc3-head', key: 'head_teacher', label: '7) 보직교사 경력', score: 1.2, periodStart: '2025-03-01', periodEnd: '2026-02-28' },
      { id: 'sc3-new', key: 'kinder_new_school', label: '5) 신설유치원 근무경력', score: 1.2, periodStart: '2026-03-01', periodEnd: '2027-02-28' },
      { id: 'sc3-open', key: 'kinder_opening_prep', label: '6) 신설유치원 개원업무 추진위원', score: 1.0 },
    ],
  },
  {
    id: 'lib-2027',
    label: '사서 2027 신설·표창상한·연령',
    desc: '표창 2건(1.0점 상한) + 연구학교(독서 0.5) + 만 54세 제외',
    role: '사서',
    scope: '관내',
    age: 54,
    career: 26,
    items: [
      { id: 'sc4-aw1', key: 'award', label: '1) 표창 (국무총리 이상)', score: 1.0, tierId: 'pm_up' },
      { id: 'sc4-aw2', key: 'award', label: '1) 표창 (교육감 표창)', score: 0.5, tierId: 'minister_etc' },
      { id: 'sc4-res', key: 'librarian_research_school', label: '2) [2027신설] 연구학교(독서교육)', score: 1.0, tierId: 'reading', periodStart: '2026-03-01', periodEnd: '2028-02-29' },
      { id: 'sc4-age', key: 'preferential', label: '전보우대: 고령자(만 55세 이상)', score: 1.0, subType: 'elderly_55' },
    ],
  },
];

const ONE_TIME_KEYS = new Set<BonusCategoryKey>([
  'award',
  'sports',
  'new_school_prep',
  'proactive_admin',
  'kinder_opening_prep',
  'kinder_class_reduction',
  'health_research_perf',
  'nutrition_direct_switch',
  'nutrition_ra_deferred_legacy',
  'librarian_reading_env',
]);

const STATUS_META: Record<BonusItemStatus, { label: string; badgeClass: string }> = {
  applied: { label: '정상 반영', badgeClass: 'bg-emerald-50 border-emerald-400 text-emerald-900' },
  capped: { label: '상한 절사', badgeClass: 'bg-amber-50 border-amber-400 text-amber-950' },
  partial_overlap: { label: '일부 중복차감', badgeClass: 'bg-amber-50 border-amber-400 text-amber-950' },
  excluded_overlap: { label: '중복 제외', badgeClass: 'bg-rose-50 border-rose-400 text-rose-950' },
  ineligible: { label: '예외 제외', badgeClass: 'bg-rose-50 border-rose-400 text-rose-950' },
};

const ALL_ROLES: TeacherRole[] = [
  '초등',
  '특수',
  '유치원',
  '유치원특수',
  '보건',
  '영양',
  '사서',
  '수석',
  '전문상담',
];

const PROMO_BONUS_KEYS = new Set<BonusCategoryKey>([
  'head_teacher',
  'research_school',
  'new_school_prep',
  'kinder_opening_prep',
  'afterschool_care',
]);

function shortPresetTitle(label: string): string {
  const idx = label.indexOf('(');
  return idx > 0 ? label.slice(0, idx).trim() : label.trim();
}

function shortPresetBadge(p: RoleBonusPreset): string {
  const cap = p.maxScore ? `상한 ${p.maxScore}` : '상한 별도';
  if (p.label.includes('월 0.1')) return `월 0.1 · ${cap}`;
  if (p.label.includes('월 0.2')) return `월 0.2 · ${cap}`;
  if (p.label.includes('월 0.03')) return '월 0.03/0.05 · 상한 1.2';
  if (p.label.includes('연 1.5')) return '25.3~ 연 1.5';
  if (p.label.includes('연 0.5')) return p.maxScore ? `연 0.5 · ${cap}` : '연 0.5';
  if (p.label.includes('연 0.3')) return '연 0.3';
  if (p.label.includes('연 1')) return p.maxScore ? `연 1 · ${cap}` : '연 1';
  if (p.label.includes('연 2')) return '연 2 / 2인교 1';
  return `기본 ${p.defaultScore}점${p.maxScore ? ` · ${cap}` : ''}`;
}

export const BonusAutoCalculator: React.FC<BonusAutoCalculatorProps> = ({ onNotify }) => {
  const [role, setRole] = useState<TeacherRole>('초등');
  const [scope, setScope] = useState<TransferScope>('관내');
  const [ageAsOf20270301, setAgeAsOf20270301] = useState<number>(41);
  const [totalCareerYears, setTotalCareerYears] = useState<number>(16);
  const [items, setItems] = useState<BonusInputItem[]>(() => PRESET_SCENARIOS[0].items);
  const [activeScenarioId, setActiveScenarioId] = useState<string>('elem-p48');
  const [explanationFilter, setExplanationFilter] = useState<ExplanationFilter>('all');

  const rolePresets = useMemo(() => BONUS_PRESETS_BY_ROLE[role] ?? BONUS_PRESETS_BY_ROLE['초등'], [role]);
  const rolePrefOptions = useMemo(
    () => PREFERENTIAL_OPTIONS_BY_ROLE[role] ?? PREFERENTIAL_OPTIONS_BY_ROLE['초등'],
    [role]
  );

  const careerPresets = useMemo(
    () => rolePresets.filter((p) => !ONE_TIME_KEYS.has(p.key)),
    [rolePresets]
  );
  const oneTimePresets = useMemo(
    () => rolePresets.filter((p) => ONE_TIME_KEYS.has(p.key)),
    [rolePresets]
  );

  const result = useMemo(
    () =>
      calculateTransferBonusPoints(role, items, {
        scope,
        totalCareerYears,
        ageAsOf20270301,
        ageAsOf20270101: ageAsOf20270301,
      }),
    [role, items, scope, totalCareerYears, ageAsOf20270301]
  );

  const explanations = useMemo(() => buildSelectedBonusExplanations(result), [result]);

  const [selectedCell, setSelectedCell] = useState<BonusMatrixCell | null>(null);
  const [pdfViewer, setPdfViewer] = useState<{
    docId: string;
    page: number;
    title: string;
    highlightTerms: string[];
  } | null>(null);

  useEffect(() => {
    if (result.matrix.mode !== 'grid') {
      setSelectedCell(null);
      return;
    }
    let found: BonusMatrixCell | null = null;
    for (const r of result.matrix.axes) {
      for (const c of result.matrix.axes) {
        const cell = result.matrix.cells[r.key]?.[c.key];
        if (!cell || r.key === c.key) continue;
        if (cell.liveStatus === 'conflict_active') {
          setSelectedCell(cell);
          return;
        }
        if (cell.liveStatus === 'cap_active' && !found) {
          found = cell;
        }
      }
    }
    setSelectedCell(
      found ??
        result.matrix.cells[result.matrix.axes[0]?.key]?.[result.matrix.axes[1]?.key] ??
        null
    );
  }, [role, activeScenarioId, result.matrix.mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const openPdf = (pdf: BonusPdfEvidence, customTitle?: string) => {
    setPdfViewer({
      docId: pdf.docId,
      page: pdf.pdfPage,
      title: customTitle ?? pdf.articleRef,
      highlightTerms: pdf.highlightTerms,
    });
  };

  const makeDefaultItemForPreset = (p: RoleBonusPreset): BonusInputItem => {
    const tiers = getBonusTierOptions(role, p.key);
    const isFuture2027 =
      p.key === 'school_bus' || p.key === 'merged_school' || p.key === 'librarian_research_school';
    return {
      id: `ba-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      key: p.key,
      label: shortPresetTitle(p.label),
      score: tiers[0]?.rate ?? p.defaultScore,
      tierId: tiers[0]?.id,
      periodStart: p.hasPeriod ? (isFuture2027 ? '2027-03-01' : '2026-03-01') : undefined,
      periodEnd: p.hasPeriod ? (isFuture2027 ? '2028-02-29' : '2027-02-28') : undefined,
    };
  };

  const handleTogglePreset = (p: RoleBonusPreset) => {
    setActiveScenarioId('');
    const exists = items.some((it) => it.key === p.key);
    if (exists) {
      setItems((prev) => prev.filter((it) => it.key !== p.key));
    } else {
      setItems((prev) => [...prev, makeDefaultItemForPreset(p)]);
    }
  };

  const handleAddExtraPreset = (p: RoleBonusPreset, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveScenarioId('');
    setItems((prev) => [...prev, makeDefaultItemForPreset(p)]);
  };

  const handleTogglePreferential = (optId: string, optLabel: string, optScore: number) => {
    setActiveScenarioId('');
    const exists = items.some((it) => it.key === 'preferential' && it.subType === optId);
    if (exists) {
      setItems((prev) => prev.filter((it) => !(it.key === 'preferential' && it.subType === optId)));
    } else {
      setItems((prev) => [
        ...prev,
        {
          id: `bap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          key: 'preferential',
          label: `전보우대: ${optLabel}`,
          score: optScore,
          subType: optId,
        },
      ]);
    }
  };

  const handleLoadScenario = (sc: PresetScenario) => {
    setActiveScenarioId(sc.id);
    setRole(sc.role);
    setScope(sc.scope);
    setAgeAsOf20270301(sc.age);
    setTotalCareerYears(sc.career);
    setItems(sc.items.map((it) => ({ ...it })));
    onNotify('info', `[${sc.label}] 시나리오를 불러왔습니다.`);
  };

  const handleCopyExplanationScript = async () => {
    const text = formatExplanationScript(result);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('success', '교원·교장 설명용 안내문을 클립보드에 복사했습니다.');
    } catch {
      onNotify('error', '클립보드 복사에 실패했습니다.');
    }
  };

  const handleCopyReport = async () => {
    const text = formatBonusEvidenceReport(result);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('success', '비식별 가산점 산출 근거서를 클립보드에 복사했습니다.');
    } catch {
      onNotify('error', '클립보드 복사에 실패했습니다.');
    }
  };

  const currentPdfPage = useMemo(() => {
    if (!pdfViewer) return null;
    return getOfficialPdfPage(pdfViewer.docId, pdfViewer.page);
  }, [pdfViewer]);

  const breakdownById = useMemo(() => {
    const map = new Map<string, (typeof result.itemBreakdowns)[number]>();
    result.itemBreakdowns.forEach((b) => map.set(b.id, b));
    return map;
  }, [result.itemBreakdowns]);

  const getCellStyle = (cell: BonusMatrixCell, isSelected: boolean): string => {
    const ring = isSelected ? ' ring-2 ring-teal-600 ring-offset-1 z-10' : '';
    if (cell.ruleKind === 'self') return 'bg-slate-100 text-slate-400 cursor-default';
    if (cell.liveStatus === 'conflict_active') {
      return `bg-rose-600 text-white border-rose-700 font-extrabold shadow-sm${ring}`;
    }
    if (cell.liveStatus === 'cap_active') {
      return `bg-amber-500 text-white border-amber-600 font-extrabold shadow-sm${ring}`;
    }
    if (cell.liveStatus === 'allowed_active') {
      return `bg-emerald-600 text-white border-emerald-700 font-extrabold shadow-sm${ring}`;
    }
    if (cell.ruleKind === 'forbidden') return `bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100${ring}`;
    if (cell.ruleKind === 'conditional') return `bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100${ring}`;
    if (cell.ruleKind === 'allowed_2027') return `bg-teal-50 text-teal-900 border-teal-300 hover:bg-teal-100${ring}`;
    return `bg-emerald-50/70 text-emerald-800 border-emerald-200 hover:bg-emerald-100${ring}`;
  };

  const triggeredCount =
    explanations.nonOverlap.filter((e) => e.severity === 'triggered').length +
    explanations.caps.filter((e) => e.severity === 'triggered').length +
    explanations.exceptions.filter((e) => e.severity === 'triggered').length;

  const filterList = (list: BonusRuleExplanationItem[]) =>
    explanationFilter === 'triggered'
      ? list.filter((e) => e.severity === 'triggered')
      : list;

  const showNonOverlap = explanationFilter === 'all' || explanationFilter === 'triggered' || explanationFilter === 'non_overlap';
  const showCaps = explanationFilter === 'all' || explanationFilter === 'triggered' || explanationFilter === 'cap';
  const showExceptions = explanationFilter === 'all' || explanationFilter === 'triggered' || explanationFilter === 'exception';

  const renderExplanationCard = (item: BonusRuleExplanationItem) => {
    const isTrig = item.severity === 'triggered';
    const toneClass =
      item.category === 'non_overlap'
        ? isTrig
          ? 'bg-rose-50 border-rose-400 text-rose-950'
          : 'bg-white border-rose-200 text-slate-900'
        : item.category === 'cap'
        ? isTrig
          ? 'bg-amber-50 border-amber-400 text-amber-950'
          : 'bg-white border-amber-200 text-slate-900'
        : isTrig
        ? 'bg-rose-50 border-rose-300 text-rose-950'
        : 'bg-white border-slate-200 text-slate-900';

    const badgeText = isTrig
      ? item.category === 'non_overlap'
        ? `실제 중복 차감 −${item.deductedAmount.toFixed(3)}점`
        : item.category === 'cap'
        ? `실제 상한 절사 −${item.deductedAmount.toFixed(3)}점`
        : `실제 예외 제외 −${item.deductedAmount.toFixed(3)}점`
      : item.category === 'non_overlap'
      ? '중복 주의 기준'
      : item.category === 'cap'
      ? '최대 상한 기준'
      : '예외·환산 기준';

    const badgeCls = isTrig
      ? item.category === 'cap'
        ? 'bg-amber-500 text-white border-amber-600'
        : 'bg-rose-600 text-white border-rose-700'
      : item.category === 'non_overlap'
      ? 'bg-rose-50 text-rose-800 border-rose-200'
      : item.category === 'cap'
      ? 'bg-amber-50 text-amber-900 border-amber-200'
      : 'bg-slate-100 text-slate-700 border-slate-300';

    return (
      <div key={item.id} className={`rounded-2xl border p-3.5 space-y-2 ${toneClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`px-2 py-0.5 rounded-full border text-[11px] font-extrabold ${badgeCls}`}>
                {badgeText}
              </span>
              <span className="text-[13px] font-extrabold leading-snug break-keep">
                {item.title}
              </span>
            </div>
            <div className="text-xs font-bold opacity-90">{item.summary}</div>
          </div>
          <button
            type="button"
            onClick={() => openPdf(item.pdf)}
            className="rl-press px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-teal-800 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 hover:bg-teal-50"
          >
            <BookOpen className="w-3.5 h-3.5" />
            PDF p.{item.pdf.pdfPage}
          </button>
        </div>
        <p className="text-[13px] leading-relaxed opacity-90 break-keep">{item.detail}</p>
        <blockquote className="pl-3 border-l-2 border-teal-600/70 text-[11px] text-slate-600 leading-relaxed">
          “{item.pdf.verbatimQuote}”
          <span className="ml-1.5 font-semibold text-slate-500">({item.pdf.articleRef})</span>
        </blockquote>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Header + Actions + Preset Scenarios */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-teal-50 border border-teal-400 text-teal-900">
                <Award className="w-3.5 h-3.5" />
                인사관리세부기준 기반 다중 선택 · 근거 해설
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 border border-slate-300 text-slate-700">
                무기명 · 오프라인 즉시 판정
              </span>
            </div>
            <h2 className="text-lg font-extrabold text-navy-900">
              가산점 자동계산 · 중복 불가 · 최대 상한 근거 확인
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              아래에서 <strong className="text-navy-900">① 받은 가산점을 여러 개 체크</strong>하면,
              <strong className="text-navy-900"> ② 중복 불가·최대 상한·예외 조항의 근거 설명</strong>과
              <strong className="text-navy-900"> ③ 매트릭스·공식 PDF 원문</strong>이 자동으로 정리됩니다.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleCopyExplanationScript}
              className="rl-press px-3 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-teal-800"
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              교원 설명용 안내문 복사
            </button>
            <button
              type="button"
              onClick={handleCopyReport}
              className="rl-press px-3 py-2 rounded-xl bg-navy-900 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-navy-800"
            >
              <ClipboardCopy className="w-3.5 h-3.5" />
              산출 근거서 복사
            </button>
            <button
              type="button"
              onClick={() => openPdf(PDF_MATRIX_FORMS_P48, '전보서류작성요령 가산점 중복여부표')}
              className="rl-press px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-50"
            >
              <BookOpen className="w-3.5 h-3.5 text-teal-700" />
              중복표 원문 (요령 p.44)
            </button>
          </div>
        </div>

        {/* One-Click Preset Scenarios */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 pt-1 no-print">
          {PRESET_SCENARIOS.map((sc) => {
            const active = activeScenarioId === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => handleLoadScenario(sc)}
                className={`rl-press text-left p-2.5 rounded-xl border transition ${
                  active
                    ? 'bg-teal-50 border-teal-500 text-teal-950 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-teal-400 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-extrabold flex items-center gap-1">
                  <Sparkles className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-teal-700' : 'text-amber-600'}`} />
                  <span className="truncate">{sc.label}</span>
                </div>
                <div className="text-[11px] opacity-80 mt-0.5 leading-snug">{sc.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 1: Intuitive Multi-Select Checkbox Board */}
      <div className="bg-white border border-slate-300 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-navy-900 text-white text-xs font-extrabold">
              STEP 1
            </span>
            <h3 className="text-base font-extrabold text-navy-900">
              받은 가산점 종류를 모두 선택하세요 ({items.length}건 선택됨)
            </h3>
          </div>
          <div className="flex flex-wrap items-end gap-2.5 text-xs">
            <div className="flex items-center gap-1.5">
              <label className="font-bold text-slate-700 whitespace-nowrap">직급</label>
              <select
                aria-label="가산점 직급 선택"
                value={role}
                onChange={(e) => {
                  setRole(e.target.value as TeacherRole);
                  setActiveScenarioId('');
                }}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-bold"
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <label className="font-bold text-slate-700 whitespace-nowrap">범위</label>
              <select
                aria-label="가산점 전보범위 선택"
                value={scope}
                onChange={(e) => {
                  setScope(e.target.value as TransferScope);
                  setActiveScenarioId('');
                }}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-bold"
              >
                <option value="관내">관내</option>
                <option value="청간">청간</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <label className="font-bold text-slate-700 whitespace-nowrap">만연령</label>
              <input
                type="number"
                aria-label="기준 만연령"
                min={20}
                max={65}
                value={ageAsOf20270301}
                onChange={(e) => setAgeAsOf20270301(Math.max(20, Number(e.target.value) || 20))}
                className="w-16 px-2 py-1.5 border border-slate-300 rounded-lg tabular-nums font-bold"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <label className="font-bold text-slate-700 whitespace-nowrap">경력(년)</label>
              <input
                type="number"
                aria-label="총 교육경력"
                min={0}
                max={45}
                value={totalCareerYears}
                onChange={(e) => setTotalCareerYears(Math.max(0, Number(e.target.value) || 0))}
                className="w-16 px-2 py-1.5 border border-slate-300 rounded-lg tabular-nums font-bold"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setItems([]);
                setActiveScenarioId('');
              }}
              className="rl-press px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-300 text-slate-700 font-bold inline-flex items-center gap-1 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              초기화
            </button>
          </div>
        </div>

        {/* Group A: 경력·업무 가산점 */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-navy-900">
            ① 경력 · 업무 가산점 ({role} 기준 · 여러 개 선택 가능)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
            {careerPresets.map((p) => {
              const selectedCount = items.filter((it) => it.key === p.key).length;
              const checked = selectedCount > 0;
              return (
                <div
                  key={p.key}
                  role="checkbox"
                  aria-checked={checked}
                  tabIndex={0}
                  onClick={() => handleTogglePreset(p)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      handleTogglePreset(p);
                    }
                  }}
                  className={`rl-press cursor-pointer rounded-xl border p-2.5 flex items-start gap-2 transition select-none ${
                    checked
                      ? 'bg-teal-50 border-teal-500 text-teal-950 shadow-sm'
                      : 'bg-slate-50/70 border-slate-200 text-slate-800 hover:border-teal-400 hover:bg-white'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-teal-700 border-teal-700 text-white'
                        : 'bg-white border-slate-400'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold leading-snug break-keep">
                      {shortPresetTitle(p.label)}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1 mt-1">
                      <span className="text-[11px] opacity-75">{shortPresetBadge(p)}</span>
                      {checked && p.hasPeriod && (
                        <button
                          type="button"
                          onClick={(e) => handleAddExtraPreset(p, e)}
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-teal-400 text-teal-800 inline-flex items-center gap-0.5 hover:bg-teal-100"
                          title="다른 기간 행 추가"
                        >
                          <Plus className="w-2.5 h-2.5" /> 기간추가
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Group B: 표창·유공·일회성 */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-navy-900">
            ② 표창 · 유공 · 일회성 가산점 (복수 선택 시 최상위 1종·상한 자동 검증)
          </div>
          <div className="flex flex-wrap gap-2">
            {oneTimePresets.map((p) => {
              const checked = items.some((it) => it.key === p.key);
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={checked}
                  onClick={() => handleTogglePreset(p)}
                  className={`rl-press px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition ${
                    checked
                      ? 'bg-teal-50 border-teal-500 text-teal-950 shadow-sm'
                      : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:border-teal-400 hover:bg-white'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                      checked ? 'bg-teal-700 border-teal-700 text-white' : 'bg-white border-slate-400'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                  </span>
                  <span>{shortPresetTitle(p.label)}</span>
                  <span className="text-[11px] opacity-70">({shortPresetBadge(p)})</span>
                  {checked && (p.key === 'award' || p.key === 'sports') && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => handleAddExtraPreset(p, e)}
                      className="ml-1 px-1.5 py-0.5 rounded bg-white border border-teal-400 text-teal-800 text-[10px] hover:bg-teal-100"
                    >
                      +1건
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Group C: 전보우대 (택1) */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-navy-900">
            ③ 전보우대 가산점 (원칙상 택1 — 여러 개 선택하면 자동 중복 차감 근거 표시)
          </div>
          <div className="flex flex-wrap gap-2">
            {rolePrefOptions.map((opt) => {
              const checked = items.some((it) => it.key === 'preferential' && it.subType === opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={checked}
                  onClick={() => handleTogglePreferential(opt.id, opt.label, opt.score)}
                  className={`rl-press px-3 py-1.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 transition ${
                    checked
                      ? 'bg-amber-50 border-amber-500 text-amber-950 shadow-sm'
                      : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:border-amber-400 hover:bg-white'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                      checked ? 'bg-amber-600 border-amber-600 text-white' : 'bg-white border-slate-400'
                    }`}
                  >
                    {checked && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                  </span>
                  <span className="truncate max-w-[260px]">{opt.label}</span>
                  <span className="text-[11px] font-extrabold text-teal-800">+{opt.score}점</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Fine-Tuning Editor for Selected Items */}
        {items.length > 0 && (
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <div className="text-xs font-extrabold text-slate-700">
              선택 항목 기간 · 등급 · 예외 조건 세부 조정
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {items.map((it) => {
                const bd = breakdownById.get(it.id);
                const meta = bd ? STATUS_META[bd.status] : STATUS_META.applied;
                const tiers = getBonusTierOptions(role, it.key);
                const presetDef = rolePresets.find((p) => p.key === it.key);
                const showPeriod = Boolean(presetDef?.hasPeriod || it.periodStart !== undefined);
                const showPromoFlag =
                  PROMO_BONUS_KEYS.has(it.key) &&
                  (it.key !== 'afterschool_care' || it.tierId === 'afterschool_unpaid');

                return (
                  <div
                    key={it.id}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                        <span className="font-extrabold text-slate-900 break-keep">{it.label}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {bd && (
                          <span className="tabular-nums font-bold text-[11px] text-slate-700">
                            {bd.rawScore.toFixed(1)} → <strong className="text-teal-800">{bd.appliedScore.toFixed(3)}</strong>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setItems((prev) => prev.filter((x) => x.id !== it.id));
                            setActiveScenarioId('');
                          }}
                          title="선택 해제"
                          className="p-1 rounded text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {tiers.length > 0 && (
                        <select
                          aria-label={`${it.label} 세부 유형`}
                          value={it.tierId ?? tiers[0].id}
                          onChange={(e) => {
                            const t = tiers.find((x) => x.id === e.target.value);
                            setItems((prev) =>
                              prev.map((x) =>
                                x.id === it.id
                                  ? { ...x, tierId: e.target.value, score: t?.rate ?? x.score }
                                  : x
                              )
                            );
                            setActiveScenarioId('');
                          }}
                          className="px-2 py-1 border border-slate-300 rounded-lg bg-white text-[11px]"
                        >
                          {tiers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      )}
                      {showPeriod && (
                        <div className="flex items-center gap-1">
                          <input
                            type="date"
                            aria-label={`${it.label} 시작일`}
                            value={it.periodStart ?? '2026-03-01'}
                            onChange={(e) => {
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === it.id ? { ...x, periodStart: e.target.value } : x
                                )
                              );
                              setActiveScenarioId('');
                            }}
                            className="px-1.5 py-1 border border-slate-300 rounded-lg bg-white text-[11px] tabular-nums"
                          />
                          <span>~</span>
                          <input
                            type="date"
                            aria-label={`${it.label} 종료일`}
                            value={it.periodEnd ?? '2027-02-28'}
                            onChange={(e) => {
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === it.id ? { ...x, periodEnd: e.target.value } : x
                                )
                              );
                              setActiveScenarioId('');
                            }}
                            className="px-1.5 py-1 border border-slate-300 rounded-lg bg-white text-[11px] tabular-nums"
                          />
                          {bd && bd.countedMonths !== null && (
                            <span className="text-[11px] text-slate-600 font-bold tabular-nums">
                              ({bd.countedMonths}개월)
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 text-[11px]">
                      {showPromoFlag && (
                        <label className="inline-flex items-center gap-1 text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(it.receivedPromotionBonus)}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === it.id ? { ...x, receivedPromotionBonus: e.target.checked } : x
                                )
                              )
                            }
                          />
                          승진가산점 기 부여 (제외)
                        </label>
                      )}
                      {it.key === 'yeongdo' && (
                        <label className="inline-flex items-center gap-1 text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(it.isEduPowerAfterDesignation)}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === it.id ? { ...x, isEduPowerAfterDesignation: e.target.checked } : x
                                )
                              )
                            }
                          />
                          교육력 제고 지정 이후 전입 (제외)
                        </label>
                      )}
                      {it.key === 'special_crowded_class' && (
                        <label className="inline-flex items-center gap-1 text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(it.isTemporaryContractClass)}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === it.id ? { ...x, isTemporaryContractClass: e.target.checked } : x
                                )
                              )
                            }
                          />
                          한시적 기간제 배치학급 (제외)
                        </label>
                      )}
                      {it.key === 'health_large_school' && (
                        <label className="inline-flex items-center gap-1 text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(it.isHealthTwoPersonDeferred)}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === it.id ? { ...x, isHealthTwoPersonDeferred: e.target.checked } : x
                                )
                              )
                            }
                          />
                          2인 배치교 유예 (제외)
                        </label>
                      )}
                      {it.key === 'nutrition_modern' && (
                        <label className="inline-flex items-center gap-1 text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(it.modernizationUnder3Months)}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === it.id ? { ...x, modernizationUnder3Months: e.target.checked } : x
                                )
                              )
                            }
                          />
                          개시 전 3개월 미만 (제외)
                        </label>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* WATERFALL RESULT BANNER */}
      <div className="bg-navy-900 text-white rounded-3xl p-4 sm:p-5 border border-white/15 shadow-xl">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-stretch">
          <div className="bg-white/[0.07] border border-white/10 rounded-2xl p-3 flex flex-col justify-between min-w-0">
            <span className="text-[11px] text-blue-200 font-bold">원점수 합계</span>
            <span className="text-xl font-extrabold tabular-nums mt-1">{result.rawTotal.toFixed(3)}</span>
          </div>
          <div className="bg-rose-950/60 border border-rose-400/30 rounded-2xl p-3 flex flex-col justify-between min-w-0">
            <span className="text-[11px] text-rose-200 font-bold">중복 자동 차감</span>
            <span className="text-xl font-extrabold tabular-nums text-rose-300 mt-1">
              −{result.deductedOverlap.toFixed(3)}
            </span>
          </div>
          <div className="bg-amber-950/60 border border-amber-400/30 rounded-2xl p-3 flex flex-col justify-between min-w-0">
            <span className="text-[11px] text-amber-200 font-bold">상한 절사 (연2점 등)</span>
            <span className="text-xl font-extrabold tabular-nums text-amber-300 mt-1">
              −{result.deductedCap.toFixed(3)}
            </span>
          </div>
          <div className="bg-slate-900/70 border border-white/15 rounded-2xl p-3 flex flex-col justify-between min-w-0">
            <span className="text-[11px] text-slate-300 font-bold">예외·기간 제외</span>
            <span className="text-xl font-extrabold tabular-nums text-slate-200 mt-1">
              −{result.deductedException.toFixed(3)}
            </span>
          </div>
          <div className="col-span-2 sm:col-span-1 bg-emerald-600/25 border border-emerald-400/60 rounded-2xl p-3 flex flex-col justify-between min-w-0">
            <span className="text-[11px] text-emerald-200 font-extrabold">최종 전보내신서 반영점</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl sm:text-3xl font-extrabold tabular-nums text-emerald-300">
                {result.finalScore.toFixed(3)}
              </span>
              <span className="text-xs font-bold text-emerald-200">점</span>
            </div>
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-blue-100/90 border-t border-white/10 pt-2">
          <span>
            검증식: {result.rawTotal.toFixed(3)} − {result.deductedOverlap.toFixed(3)}(중복) − {result.deductedCap.toFixed(3)}(상한) − {result.deductedException.toFixed(3)}(예외) ={' '}
            <strong className="text-emerald-300">{result.finalScore.toFixed(3)}점</strong>
          </span>
          <button
            type="button"
            onClick={() => openPdf(PDF_CAP_FORMS_P49, '전보서류작성요령 환산점 직접수정·계산원칙')}
            className="underline hover:text-amber-300 font-bold"
          >
            환산 원칙(15일↑=1개월, 만 6개월↑=1년) 원문 보기
          </button>
        </div>
      </div>

      {/* STEP 2: Easy-to-Read Rule Explanation Board (Non-Overlap / Caps / Exceptions) */}
      <div className="bg-white border border-slate-300 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-teal-700 text-white text-xs font-extrabold">
              STEP 2
            </span>
            <h3 className="text-base font-extrabold text-navy-900">
              중복 불가 · 최대 상한 · 예외 조항 근거 해설
            </h3>
            {triggeredCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-extrabold">
                실제 차감·발동 {triggeredCount}건
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs no-print">
            {(
              [
                { id: 'all', label: '전체 보기' },
                { id: 'triggered', label: `실제 차감만 (${triggeredCount})` },
                { id: 'non_overlap', label: `중복 불가 (${explanations.nonOverlap.length})` },
                { id: 'cap', label: `최대 상한 (${explanations.caps.length})` },
                { id: 'exception', label: `예외·시행일 (${explanations.exceptions.length})` },
              ] as { id: ExplanationFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setExplanationFilter(f.id)}
                className={`rl-press px-2.5 py-1 rounded-full border font-bold transition ${
                  explanationFilter === f.id
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {items.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500 border border-dashed border-slate-300 rounded-xl">
            위 STEP 1에서 해당 교원이 받은 가산점을 하나 이상 선택하면 중복 불가 조항과 최대 상한 근거가 여기에 자세히 설명됩니다.
          </div>
        ) : (
          <div className="space-y-5">
            {showNonOverlap && (
              <section className="space-y-2.5">
                <h4 className="text-sm font-extrabold text-rose-800 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  A. 중복할 수 없는 조항 및 근거 ({filterList(explanations.nonOverlap).length}건)
                </h4>
                {filterList(explanations.nonOverlap).length === 0 ? (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                    선택하신 항목에 해당하는 중복 불가 조항이 없습니다.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {filterList(explanations.nonOverlap).map(renderExplanationCard)}
                  </div>
                )}
              </section>
            )}

            {showCaps && (
              <section className="space-y-2.5">
                <h4 className="text-sm font-extrabold text-amber-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  B. 최대 상한이 걸려있는 점수 조항 및 근거 ({filterList(explanations.caps).length}건)
                </h4>
                {filterList(explanations.caps).length === 0 ? (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    해당 필터에 표시할 상한 조항이 없습니다.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {filterList(explanations.caps).map(renderExplanationCard)}
                  </div>
                )}
              </section>
            )}

            {showExceptions && (
              <section className="space-y-2.5">
                <h4 className="text-sm font-extrabold text-navy-900 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-teal-700" />
                  C. 예외 · 시행일 · 일몰 · 환산 원칙 조항 ({filterList(explanations.exceptions).length}건)
                </h4>
                {filterList(explanations.exceptions).length === 0 ? (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    해당 필터에 표시할 예외 조항이 없습니다.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {filterList(explanations.exceptions).map(renderExplanationCard)}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>

      {/* STEP 3: Full-Width Visual Matrix */}
      <div className="bg-white border border-slate-300 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-white text-xs font-extrabold">
                STEP 3
              </span>
              <h3 className="text-sm font-extrabold text-navy-900 flex items-center gap-1.5">
                <Grid3X3 className="w-4 h-4 text-teal-700 shrink-0" />
                {result.matrix.title}
              </h3>
            </div>
            <p className="text-xs text-slate-600">{result.matrix.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openPdf(PDF_EXAMPLE_FORMS_P52, '요령 p.48 학폭·보직·6담임 오류 예시')}
              className="rl-press px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-slate-50"
            >
              <FileSearch className="w-3.5 h-3.5 text-amber-700" />
              오류예시 원문 (요령 p.48)
            </button>
            <button
              type="button"
              onClick={() => openPdf(result.matrix.matrixPdf)}
              className="rl-press px-2.5 py-1.5 rounded-lg bg-teal-50 border border-teal-300 text-teal-900 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-teal-100"
            >
              <BookOpen className="w-3.5 h-3.5" />
              매트릭스 원문 (PDF p.{result.matrix.matrixPdf.pdfPage})
            </button>
          </div>
        </div>

        {result.matrix.mode === 'grid' ? (
          <>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 text-white font-bold">
                실시간 충돌(자동 차감)
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 text-white font-bold">
                연2점·합산 상한 발동
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 text-white font-bold">
                실시간 동시적용
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                규정상 불가
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-bold">
                조건부/상한
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-50 border border-teal-300 text-teal-900 font-bold">
                2027 개정 허용*
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full table-fixed border-collapse text-[11px] min-w-[780px]">
                <thead>
                  <tr>
                    <th className="w-[104px] p-2 bg-slate-100 border-b border-r border-slate-200 text-left text-slate-700 font-extrabold whitespace-nowrap">
                      항목 교차
                    </th>
                    {result.matrix.axes.map((col) => (
                      <th
                        key={col.key}
                        className={`p-1.5 border-b border-r border-slate-200 text-center font-bold whitespace-nowrap ${
                          col.active ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {col.shortLabel}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.matrix.axes.map((row) => (
                    <tr key={row.key}>
                      <th
                        className={`p-1.5 border-b border-r border-slate-200 text-left font-bold whitespace-nowrap ${
                          row.active ? 'bg-navy-900 text-white' : 'bg-slate-50 text-slate-700'
                        }`}
                      >
                        {row.shortLabel}
                      </th>
                      {result.matrix.axes.map((col) => {
                        const cell = result.matrix.cells[row.key]?.[col.key];
                        if (!cell) return <td key={col.key} className="border-b border-r border-slate-200" />;
                        const isSelected =
                          selectedCell?.rowKey === row.key && selectedCell?.colKey === col.key;
                        return (
                          <td
                            key={col.key}
                            className="p-0.5 border-b border-r border-slate-200 text-center"
                          >
                            <button
                              type="button"
                              disabled={cell.ruleKind === 'self'}
                              onClick={() => setSelectedCell(cell)}
                              className={`w-full py-1.5 px-1 rounded border text-[11px] leading-tight transition ${getCellStyle(
                                cell,
                                isSelected
                              )}`}
                              title={`${row.fullLabel} × ${col.fullLabel}: ${cell.activeDetail ?? cell.summary}`}
                            >
                              <div>{cell.badgeText}</div>
                              {cell.deductedTotal > 0 && (
                                <div className="text-[10px] font-extrabold tabular-nums">
                                  −{cell.deductedTotal.toFixed(1)}
                                </div>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedCell && selectedCell.ruleKind !== 'self' && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-300 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-extrabold text-navy-900 flex items-center gap-1.5">
                    {selectedCell.liveStatus === 'conflict_active' ? (
                      <AlertCircle className="w-4 h-4 text-rose-600" />
                    ) : selectedCell.liveStatus === 'cap_active' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    )}
                    {result.matrix.axes.find((a) => a.key === selectedCell.rowKey)?.fullLabel} ×{' '}
                    {result.matrix.axes.find((a) => a.key === selectedCell.colKey)?.fullLabel}
                  </div>
                  <button
                    type="button"
                    onClick={() => openPdf(selectedCell.pdf)}
                    className="rl-press px-2.5 py-1 rounded-lg bg-navy-900 text-white text-[11px] font-bold inline-flex items-center gap-1 hover:bg-navy-800"
                  >
                    <BookOpen className="w-3 h-3" />
                    공식 PDF 원문 보기 (p.{selectedCell.pdf.pdfPage})
                  </button>
                </div>
                <div className="text-slate-800 font-semibold">{selectedCell.summary}</div>
                {selectedCell.activeDetail && (
                  <div className="p-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 font-bold">
                    실시간 판정: {selectedCell.activeDetail}
                  </div>
                )}
                <blockquote className="pl-3 border-l-4 border-teal-600 text-[11px] text-slate-700 leading-relaxed">
                  “{selectedCell.pdf.verbatimQuote}”
                  <span className="block text-slate-500 mt-0.5 font-semibold">
                    — {selectedCell.pdf.articleRef}
                  </span>
                </blockquote>
              </div>
            )}
          </>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full gov-table text-xs min-w-[540px]">
              <thead>
                <tr>
                  <th className="p-2 text-left">가산점 항목</th>
                  <th className="p-2 text-left">배점 · 상한</th>
                  <th className="p-2 text-left">예외 조건</th>
                  <th className="p-2 text-center">실시간 판정</th>
                  <th className="p-2 text-right">반영점</th>
                  <th className="p-2 text-center">원문</th>
                </tr>
              </thead>
              <tbody>
                {result.matrix.checklistRows.map((row) => {
                  const statusMeta =
                    row.liveStatus === 'none'
                      ? { label: '미입력', cls: 'bg-slate-100 text-slate-500 border-slate-200' }
                      : {
                          label: STATUS_META[row.liveStatus].label,
                          cls: STATUS_META[row.liveStatus].badgeClass,
                        };
                  return (
                    <tr key={row.key}>
                      <td className="p-2 font-bold text-slate-900">{row.label}</td>
                      <td className="p-2 text-slate-700">{row.rateAndCap}</td>
                      <td className="p-2 text-slate-600">{row.exceptionRule}</td>
                      <td className="p-2 text-center">
                        <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${statusMeta.cls}`}>
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="p-2 text-right font-extrabold tabular-nums">
                        {row.liveStatus === 'none' ? '—' : `${row.appliedScore.toFixed(3)}`}
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => openPdf(row.pdf)}
                          className="px-2 py-0.5 rounded bg-white border border-slate-300 text-teal-800 text-[11px] font-bold hover:bg-teal-50"
                        >
                          p.{row.pdf.printedPage}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* STEP 4: Item-by-Item Detailed Calculation Ledger */}
      <div className="bg-white border border-slate-300 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <span className="px-2.5 py-0.5 rounded-full bg-slate-600 text-white text-xs font-extrabold">
            STEP 4
          </span>
          <h3 className="text-sm font-extrabold text-navy-900">
            항목별 상세 산출식 원장 ({result.itemBreakdowns.length}건)
          </h3>
        </div>
        {result.itemBreakdowns.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-500">
            항목을 선택하면 단계별 산출식이 여기에 표시됩니다.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {result.itemBreakdowns.map((bd) => {
              const meta = STATUS_META[bd.status];
              const totalDed = roundTo3Local(
                bd.deductedException + bd.deductedOverlap + bd.deductedCap
              );
              return (
                <div
                  key={bd.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <span className="font-extrabold text-slate-900">{bd.label}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="tabular-nums font-bold text-slate-700">
                        {bd.rawScore.toFixed(3)}
                        {totalDed > 0 && <span className="text-rose-700"> − {totalDed.toFixed(3)}</span>}
                        {' = '}
                        <strong className="text-teal-800">{bd.appliedScore.toFixed(3)}점</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => openPdf(bd.pdf)}
                        className="rl-press px-2 py-1 rounded-lg bg-white border border-slate-300 text-teal-800 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-teal-50"
                      >
                        <BookOpen className="w-3 h-3" />
                        p.{bd.pdf.pdfPage}
                      </button>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-700">
                    <strong className="text-slate-900">산출식:</strong> {bd.formulaText}
                  </div>
                  {bd.exceptionNotes.length > 0 && (
                    <div className="text-[11px] text-rose-800 font-semibold">
                      <strong className="text-rose-900">판정:</strong> {bd.exceptionNotes.join(' / ')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Official Verbatim PDF FocusDetailSheet */}
      <FocusDetailSheet
        open={Boolean(pdfViewer && currentPdfPage)}
        onClose={() => setPdfViewer(null)}
        itemKey={pdfViewer ? `${pdfViewer.docId}_${pdfViewer.page}` : 'none'}
        badge={
          currentPdfPage ? (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-teal-50 border border-teal-400 text-teal-900">
              {currentPdfPage.shortTitle} · PDF {currentPdfPage.page}/{currentPdfPage.totalPages}쪽
            </span>
          ) : null
        }
        title={pdfViewer?.title ?? '공식 PDF 원문'}
        subtitle={currentPdfPage?.sectionHint}
        currentIndex={currentPdfPage ? currentPdfPage.page - 1 : undefined}
        totalCount={currentPdfPage?.totalPages}
        onPrev={
          currentPdfPage && currentPdfPage.page > 1
            ? () => setPdfViewer((prev) => (prev ? { ...prev, page: prev.page - 1 } : prev))
            : undefined
        }
        onNext={
          currentPdfPage && currentPdfPage.page < currentPdfPage.totalPages
            ? () => setPdfViewer((prev) => (prev ? { ...prev, page: prev.page + 1 } : prev))
            : undefined
        }
        prevLabel="이전 쪽"
        nextLabel="다음 쪽"
      >
        {currentPdfPage && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 font-medium">
              ※ 업로드된 2027학년도 부산광역시교육청 공식 PDF 원문 텍스트 그대로입니다. 핵심 조항 키워드가 형광 표시됩니다.
            </div>
            <pre className="whitespace-pre-wrap break-words font-sans leading-[1.85] text-[15px] text-slate-900 bg-white border border-slate-300 rounded-2xl p-4 sm:p-5">
              {highlightVerbatimSegments(
                currentPdfPage.text,
                pdfViewer?.highlightTerms ?? []
              ).map((seg, idx) =>
                seg.highlighted ? (
                  <mark key={idx} className="bg-amber-200/90 text-slate-950 px-1 rounded font-bold">
                    {seg.text}
                  </mark>
                ) : (
                  <React.Fragment key={idx}>{seg.text}</React.Fragment>
                )
              )}
            </pre>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => openPdf(getBonusPdfEvidence(role, 'preferential'), '전보우대 기준 원문')}
                className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-200"
              >
                전보우대 조문 보기
              </button>
              <button
                type="button"
                onClick={() => openPdf(PDF_MATRIX_FORMS_P48, '요령 가산점 중복표')}
                className="px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-300 text-xs font-bold text-teal-900 hover:bg-teal-100"
              >
                중복여부표(요령 p.44)로 이동
              </button>
            </div>
          </div>
        )}
      </FocusDetailSheet>
    </div>
  );
};

function roundTo3Local(n: number): number {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}
