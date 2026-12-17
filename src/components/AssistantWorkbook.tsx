import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  ClipboardCheck,
  ClipboardCopy,
  Download,
  FileSearch,
  GraduationCap,
  ListChecks,
  Pencil,
  PhoneCall,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ASSISTANT_CHECKLIST,
  ASSISTANT_FLOW_STEPS,
  ASSISTANT_GLOSSARY,
  ASSISTANT_RESPONSE_TEMPLATES,
  HR_DOCUMENT_ANATOMIES,
} from '../data/assistantWorkbook';
import { OFFICE_LABELS } from '../data/schools';
import {
  AssistantWorkbookState,
  CustomAssistantTask,
  EducationOffice,
  TabId,
} from '../types/transfer';
import {
  createAssistantExportPayload,
  loadAssistantWorkbookState,
  parseAssistantImportJson,
  saveAssistantWorkbookState,
} from '../utils/assistantStorage';
import { copyToClipboard, saveFileLocally } from '../utils/nativeBridge';
import { getLocalDateString } from '../utils/recordValidator';

interface AssistantWorkbookProps {
  office: EducationOffice;
  onNavigateTab: (tab: TabId) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string, canOpenDownloads?: boolean) => void;
}

type WorkbookSection = 'glossary' | 'checklist' | 'documents' | 'scripts';

const STAGES = [
  '1단계(10월): 기준·청간',
  '2단계(11월): 기초·유예·초빙',
  '3단계(12월 중순): 1차 접수·사송·근평',
  '4단계(12월 말): 수정·최종마감',
  '5단계(1월): NEIS 대사·인사위·시행',
  '6단계(2~3월): 발령·계약제·휴복직',
] as const;

export const AssistantWorkbook: React.FC<AssistantWorkbookProps> = ({
  office,
  onNavigateTab,
  onNotify,
}) => {
  const [section, setSection] = useState<WorkbookSection>('glossary');
  const [query, setQuery] = useState('');
  const [glossaryCat, setGlossaryCat] = useState<string>('ALL');
  const [docCat, setDocCat] = useState<string>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [scriptFilter, setScriptFilter] = useState<string>('ALL');

  const [workbookState, setWorkbookState] = useState<AssistantWorkbookState>(
    loadAssistantWorkbookState
  );

  // Add custom task inputs
  const [newTaskStage, setNewTaskStage] = useState<string>(STAGES[2]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskMemo, setNewTaskMemo] = useState('');
  const [showFlowBanner, setShowFlowBanner] = useState(true);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTaskStage, setEditTaskStage] = useState<string>(STAGES[2]);
  const [editTaskTitle, setEditTaskTitle] = useState('');
  const [editTaskMemo, setEditTaskMemo] = useState('');

  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveAssistantWorkbookState(workbookState);
  }, [workbookState]);

  const checkedSet = useMemo(
    () => new Set(workbookState.checkedIds),
    [workbookState.checkedIds]
  );

  const totalChecklistCount =
    ASSISTANT_CHECKLIST.length + workbookState.customTasks.length;
  const completedCount =
    ASSISTANT_CHECKLIST.filter((c) => checkedSet.has(c.id)).length +
    workbookState.customTasks.filter((t) => t.done).length;
  const progressPct =
    totalChecklistCount > 0
      ? Math.round((completedCount / totalChecklistCount) * 100)
      : 0;

  const q = query.trim().toLowerCase();

  const filteredGlossary = useMemo(() => {
    return ASSISTANT_GLOSSARY.filter((item) => {
      if (glossaryCat !== 'ALL' && item.category !== glossaryCat) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.oneLine.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q)
      );
    });
  }, [glossaryCat, q]);

  const filteredChecklist = useMemo(() => {
    return ASSISTANT_CHECKLIST.filter((item) => {
      if (stageFilter !== 'ALL' && item.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tip.toLowerCase().includes(q) ||
        (item.forms ?? '').toLowerCase().includes(q)
      );
    });
  }, [stageFilter, q]);

  const filteredCustomTasks = useMemo(() => {
    return workbookState.customTasks.filter((item) => {
      if (stageFilter !== 'ALL' && item.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.memo.toLowerCase().includes(q)
      );
    });
  }, [workbookState.customTasks, stageFilter, q]);

  const filteredDocs = useMemo(() => {
    return HR_DOCUMENT_ANATOMIES.filter((doc) => {
      if (docCat !== 'ALL' && doc.category !== docCat) return false;
      if (!q) return true;
      return (
        doc.docCode.toLowerCase().includes(q) ||
        doc.title.toLowerCase().includes(q) ||
        doc.checks.some((c) => c.toLowerCase().includes(q)) ||
        doc.commonMistakes.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [docCat, q]);

  const filteredScripts = useMemo(() => {
    return ASSISTANT_RESPONSE_TEMPLATES.filter((tpl) => {
      if (scriptFilter !== 'ALL' && tpl.category !== scriptFilter) return false;
      if (!q) return true;
      return (
        tpl.situation.toLowerCase().includes(q) ||
        tpl.script.toLowerCase().includes(q) ||
        tpl.notes.toLowerCase().includes(q)
      );
    });
  }, [scriptFilter, q]);

  const toggleBuiltInCheck = (id: string) => {
    setWorkbookState((prev) => {
      const exists = prev.checkedIds.includes(id);
      return {
        ...prev,
        checkedIds: exists
          ? prev.checkedIds.filter((x) => x !== id)
          : [...prev.checkedIds, id],
      };
    });
  };

  const handleAddCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) {
      onNotify('error', '추가할 실무 할 일 제목을 입력하세요.');
      return;
    }
    const nextTask: CustomAssistantTask = {
      id: `ct-${Date.now()}`,
      stage: newTaskStage,
      title,
      memo: newTaskMemo.trim(),
      done: false,
      createdAt: getLocalDateString(),
    };
    setWorkbookState((prev) => ({
      ...prev,
      customTasks: [nextTask, ...prev.customTasks],
    }));
    setNewTaskTitle('');
    setNewTaskMemo('');
    onNotify('success', '개인 할 일 항목을 추가했습니다 (자동저장).');
  };

  const toggleCustomTask = (id: string) => {
    setWorkbookState((prev) => ({
      ...prev,
      customTasks: prev.customTasks.map((t) =>
        t.id === id ? { ...t, done: !t.done } : t
      ),
    }));
  };

  const deleteCustomTask = (id: string) => {
    setWorkbookState((prev) => ({
      ...prev,
      customTasks: prev.customTasks.filter((t) => t.id !== id),
    }));
    if (editingTaskId === id) setEditingTaskId(null);
    onNotify('info', '개인 할 일 항목을 삭제했습니다.');
  };

  const startEditCustomTask = (task: CustomAssistantTask) => {
    setEditingTaskId(task.id);
    setEditTaskStage(task.stage);
    setEditTaskTitle(task.title);
    setEditTaskMemo(task.memo);
  };

  const saveEditCustomTask = (id: string) => {
    const trimmed = editTaskTitle.trim();
    if (!trimmed) {
      onNotify('error', '할 일 제목은 비워 둘 수 없습니다.');
      return;
    }
    setWorkbookState((prev) => ({
      ...prev,
      customTasks: prev.customTasks.map((t) =>
        t.id === id
          ? { ...t, stage: editTaskStage, title: trimmed, memo: editTaskMemo.trim() }
          : t
      ),
    }));
    setEditingTaskId(null);
    onNotify('success', '개인 할 일 항목을 수정했습니다.');
  };

  const handleExportWorkbook = async () => {
    try {
      const payload = createAssistantExportPayload(workbookState);
      const bytes = new TextEncoder().encode(payload);
      const fileName = `서부전보_실무사워크북_백업_${getLocalDateString()}.json`;
      const res = await saveFileLocally(fileName, bytes, 'application/json');
      onNotify(
        'success',
        res.savedInTauri
          ? `실무사 워크북 백업을 저장했습니다: ${res.pathOrName}`
          : `실무사 워크북 백업을 내려받았습니다: ${res.pathOrName}`,
        res.savedInTauri
      );
    } catch (err) {
      onNotify(
        'error',
        `백업 저장 실패: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
      );
    }
  };

  const handleImportWorkbook = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseAssistantImportJson(text);
      if (!parsed.valid) {
        onNotify('error', parsed.error);
        return;
      }
      setWorkbookState(parsed.state);
      onNotify(
        'success',
        `실무사 워크북 백업을 복원했습니다 (개인 할 일 ${parsed.state.customTasks.length}건).`
      );
    } catch {
      onNotify('error', '백업 파일을 읽는 중 오류가 발생했습니다.');
    }
  };

  const updateTaskNote = (id: string, note: string) => {
    setWorkbookState((prev) => ({
      ...prev,
      notes: { ...prev.notes, [id]: note },
    }));
  };

  const handleCopyScript = async (text: string, title: string) => {
    const ok = await copyToClipboard(text);
    onNotify(
      ok ? 'success' : 'error',
      ok ? `응대 멘트를 복사했습니다: ${title}` : '클립보드 복사에 실패했습니다.'
    );
  };

  return (
    <div className="space-y-4">
      {/* Hero Banner */}
      <div className="obsidian-card text-white border border-white/20 rounded-3xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="inline-flex flex-wrap items-center gap-1.5 text-xs bg-white/15 border border-white/25 px-3 py-0.5 rounded-full font-bold text-amber-200">
              <GraduationCap className="w-3.5 h-3.5 shrink-0" />
              <span>초등교원 인사 행정실무사 전용 올인원 워크북 · {OFFICE_LABELS[office]}</span>
            </div>
            <h2 className="text-lg font-extrabold break-keep">
              처음 맡는 초등교원 인사·전보 업무 — 개념부터 서류·할 일·전화응대까지 한눈에
            </h2>
            <p className="text-xs text-blue-100 leading-relaxed break-keep">
              2027학년도 전보서류작성요령·인사관리(세부)기준은 물론 초빙·시도간교류·승진(근평)·계약제교원·전문상담·휴복직 서류까지
              실무사 눈높이로 해부했습니다. 체크한 항목과 개인 할 일·메모는 자동저장됩니다.
            </p>
          </div>

          <div className="bg-white/10 border border-white/20 rounded-2xl p-3.5 min-w-[210px] shrink-0 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-blue-100">
              <span>실무 체크리스트 진행률</span>
              <span className="text-amber-300 font-extrabold">
                {completedCount} / {totalChecklistCount} ({progressPct}%)
              </span>
            </div>
            <div className="h-2.5 bg-black/30 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => onNavigateTab('lawVault')}
                className="text-[11px] font-bold bg-white/15 hover:bg-white/25 border border-white/20 px-2.5 py-1 rounded-lg text-white inline-flex items-center gap-1"
              >
                법령·서부청 자료실 <ArrowUpRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('qaAssistant')}
                className="text-[11px] font-bold bg-amber-400 hover:bg-amber-300 text-navy-900 px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
              >
                문의 근거응대 <ArrowUpRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => void handleExportWorkbook()}
                className="text-[11px] font-bold bg-white/90 hover:bg-white text-navy-900 px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
              >
                <Download className="w-3 h-3" /> 백업
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="text-[11px] font-bold bg-white/15 hover:bg-white/25 border border-white/25 text-white px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
              >
                <Upload className="w-3 h-3" /> 복원
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => void handleImportWorkbook(e)}
              />
            </div>
          </div>
        </div>

        {/* Sub-tab Switcher & Search */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-white/15">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'glossary', label: `① 개념·용어 사전 (${ASSISTANT_GLOSSARY.length})`, icon: BookOpenCheck },
                { id: 'checklist', label: `② 월별 할 일·체크 (${totalChecklistCount})`, icon: ListChecks },
                { id: 'documents', label: `③ 인사 서류 해부 (${HR_DOCUMENT_ANATOMIES.length})`, icon: FileSearch },
                { id: 'scripts', label: `④ 전화응대·멘트 (${ASSISTANT_RESPONSE_TEMPLATES.length})`, icon: PhoneCall },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSection(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                    active
                      ? 'bg-white text-navy-900 shadow-sm'
                      : 'bg-white/10 text-blue-50 hover:bg-white/20 border border-white/15'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative min-w-[220px] flex-1 sm:flex-none sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="용어·서식·할 일·키워드 검색..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs text-slate-900 bg-white/95 border border-white focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
          </div>
        </div>
      </div>

      {/* Collapsible 5-Step Flow Banner */}
      <div className="glass-card rounded-3xl p-4 space-y-3">
        <button
          type="button"
          onClick={() => setShowFlowBanner((v) => !v)}
          className="w-full flex flex-wrap items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-teal-600 text-white">
              1분 파악
            </span>
            <span className="text-sm font-extrabold text-navy-900">
              처음 출근한 행정실무사 전용 · 초등교원 인사 5단계 전체 흐름도
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600">
            {showFlowBanner ? '접기' : '펼쳐서 보기'}
            {showFlowBanner ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {showFlowBanner && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {ASSISTANT_FLOW_STEPS.map((st, idx) => (
              <div
                key={st.stepNo}
                className="bg-white/85 border border-slate-200 rounded-2xl p-3 space-y-1 relative min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-navy-900 text-white whitespace-nowrap shrink-0">
                    {st.stepNo}
                  </span>
                  <span className="text-[10px] font-bold text-teal-800 whitespace-nowrap">
                    {st.actor}
                  </span>
                </div>
                <div className="text-xs font-extrabold text-navy-900 break-keep flex items-center justify-between gap-1">
                  <span>{st.title}</span>
                  {idx < ASSISTANT_FLOW_STEPS.length - 1 && (
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden lg:inline shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-700 leading-snug break-keep">
                  {st.summary}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 1: Glossary */}
      {section === 'glossary' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {['ALL', '기본개념', '사정·점수', '서류·절차', '인사전반'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGlossaryCat(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    glossaryCat === cat
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {cat === 'ALL' ? '전체 개념 보기' : cat}
                </button>
              ))}
            </div>
            <span className="text-xs font-bold text-slate-600">
              검색 결과 {filteredGlossary.length}개
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {filteredGlossary.map((item) => (
              <div
                key={item.id}
                className="glass-card glass-card-hover rounded-3xl p-4 space-y-2.5 flex flex-col justify-between min-w-0"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-navy-900/10 text-navy-900 border border-navy-900/15">
                      {item.category}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {item.pdfRef}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-navy-900 break-keep">
                    {item.term}
                  </h3>
                  <p className="text-xs font-bold text-teal-800 bg-teal-50/80 border border-teal-200 rounded-xl px-3 py-2 break-keep">
                    한 줄 핵심: {item.oneLine}
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed break-keep">
                    {item.detail}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-600 break-keep flex-1 min-w-[180px]">
                    <strong className="text-amber-700">실무 예시:</strong> {item.example}
                  </span>
                  {item.relatedTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab(item.relatedTab!)}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-blue-50 text-[11px] font-bold text-navy-900"
                    >
                      관련 기능 열기 <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 2: Checklist & Custom Tasks */}
      {section === 'checklist' && (
        <div className="space-y-4">
          {/* Add custom task form */}
          <form
            onSubmit={handleAddCustomTask}
            className="glass-card rounded-3xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-700 shrink-0" />
                <h3 className="text-sm font-extrabold text-navy-900">
                  내 실무 할 일 추가 (서부청 추가 지시사항·인수인계 기록)
                </h3>
              </div>
              <span className="text-[11px] text-slate-500">브라우저/앱 자동저장</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <select
                aria-label="단계 선택"
                value={newTaskStage}
                onChange={(e) => setNewTaskStage(e.target.value)}
                className="md:col-span-3 px-3 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-800"
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
                <option value="상시·개인 할 일">상시·개인 할 일</option>
              </select>
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="예: 감천초·덕양초 충원계획표 A3 직인 누락 재요청"
                className="md:col-span-5 px-3 py-2 rounded-xl text-xs bg-white border border-slate-300 text-slate-900"
              />
              <input
                type="text"
                value={newTaskMemo}
                onChange={(e) => setNewTaskMemo(e.target.value)}
                placeholder="세부 메모 (담당자/기한 등)"
                className="md:col-span-3 px-3 py-2 rounded-xl text-xs bg-white border border-slate-300 text-slate-900"
              />
              <button
                type="submit"
                className="md:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold bg-navy-900 text-white hover:bg-navy-800"
              >
                <Plus className="w-3.5 h-3.5" /> 추가
              </button>
            </div>
          </form>

          {/* Stage filter */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setStageFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                stageFilter === 'ALL'
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              전체 단계 ({totalChecklistCount})
            </button>
            {STAGES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  stageFilter === st
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Custom tasks list */}
          {filteredCustomTasks.length > 0 && (
            <div className="glass-card rounded-3xl p-4 space-y-2.5">
              <h4 className="text-xs font-extrabold text-teal-800 uppercase tracking-wide">
                내가 추가한 할 일 ({filteredCustomTasks.length})
              </h4>
              <div className="space-y-2">
                {filteredCustomTasks.map((task) => {
                  const isEditing = editingTaskId === task.id;
                  return (
                    <div
                      key={task.id}
                      className={`rounded-2xl p-3 border flex flex-wrap items-start justify-between gap-2.5 ${
                        task.done
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : 'bg-white/90 border-slate-200'
                      }`}
                    >
                      {isEditing ? (
                        <div className="w-full space-y-2">
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                            <select
                              aria-label="수정 단계 선택"
                              value={editTaskStage}
                              onChange={(e) => setEditTaskStage(e.target.value)}
                              className="md:col-span-3 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-800"
                            >
                              {STAGES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                              <option value="상시·개인 할 일">상시·개인 할 일</option>
                            </select>
                            <input
                              type="text"
                              value={editTaskTitle}
                              onChange={(e) => setEditTaskTitle(e.target.value)}
                              className="md:col-span-5 px-2.5 py-1.5 rounded-xl text-xs bg-white border border-slate-300 text-slate-900"
                            />
                            <input
                              type="text"
                              value={editTaskMemo}
                              onChange={(e) => setEditTaskMemo(e.target.value)}
                              placeholder="메모"
                              className="md:col-span-4 px-2.5 py-1.5 rounded-xl text-xs bg-white border border-slate-300 text-slate-900"
                            />
                          </div>
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingTaskId(null)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200"
                            >
                              <X className="w-3.5 h-3.5" /> 취소
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEditCustomTask(task.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-navy-900 text-white hover:bg-navy-800"
                            >
                              <Check className="w-3.5 h-3.5" /> 저장
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleCustomTask(task.id)}
                            className="flex items-start gap-2.5 text-left min-w-0 flex-1"
                          >
                            {task.done ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                                  {task.stage}
                                </span>
                                <span className="text-[10px] text-slate-500">{task.createdAt}</span>
                              </div>
                              <div
                                className={`text-xs font-extrabold break-keep ${
                                  task.done ? 'line-through text-slate-500' : 'text-navy-900'
                                }`}
                              >
                                {task.title}
                              </div>
                              {task.memo && (
                                <p className="text-[11px] text-slate-600 break-keep">{task.memo}</p>
                              )}
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditCustomTask(task)}
                              aria-label="개인 할 일 수정"
                              className="p-1.5 text-slate-500 hover:text-navy-900 rounded-lg hover:bg-slate-100"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteCustomTask(task.id)}
                              aria-label="개인 할 일 삭제"
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Built-in stage checklist */}
          <div className="space-y-2.5">
            {filteredChecklist.map((item) => {
              const checked = checkedSet.has(item.id);
              const userNote = workbookState.notes[item.id] ?? '';
              return (
                <div
                  key={item.id}
                  className={`glass-card rounded-3xl p-4 space-y-2.5 transition ${
                    checked ? 'opacity-85 border-emerald-300 bg-emerald-50/40' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleBuiltInCheck(item.id)}
                      className="flex items-start gap-3 text-left min-w-0 flex-1"
                    >
                      {checked ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-navy-900/10 text-navy-900">
                            {item.stage}
                          </span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                            {item.monthLabel}
                          </span>
                          {item.isCritical && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                              핵심 마감
                            </span>
                          )}
                          {item.forms && (
                            <span className="text-[11px] font-semibold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200">
                              {item.forms}
                            </span>
                          )}
                        </div>
                        <h4
                          className={`text-sm font-extrabold break-keep ${
                            checked ? 'line-through text-slate-500' : 'text-navy-900'
                          }`}
                        >
                          {item.title}
                        </h4>
                        <p className="text-xs text-slate-700 leading-relaxed break-keep">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  </div>

                  <div className="pl-8 grid grid-cols-1 lg:grid-cols-12 gap-2 items-center">
                    <div className="lg:col-span-7 text-[11px] text-amber-900 bg-amber-50/90 border border-amber-200 rounded-xl px-3 py-1.5 break-keep">
                      <strong>실무 팁:</strong> {item.tip}
                    </div>
                    <input
                      type="text"
                      value={userNote}
                      onChange={(e) => updateTaskNote(item.id, e.target.value)}
                      placeholder="내 진행 메모 입력(자동저장)..."
                      className="lg:col-span-5 text-xs px-3 py-1.5 rounded-xl bg-white/90 border border-slate-300 text-slate-800"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: HR Document Anatomies */}
      {section === 'documents' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                'ALL',
                '정기전보 핵심서식',
                '유예·특례·청간',
                '초빙·시도간교류',
                '승진·근평·상담',
                '계약제·휴복직·복무',
              ].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setDocCat(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    docCat === cat
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {cat === 'ALL' ? '전체 서류 보기' : cat}
                </button>
              ))}
            </div>
            <span className="text-xs font-bold text-slate-600">
              총 {filteredDocs.length}종 서류
            </span>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            {filteredDocs.map((doc) => (
              <div
                key={doc.id}
                className="glass-card glass-card-hover rounded-3xl p-4 space-y-3 flex flex-col justify-between min-w-0"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-navy-900 text-white">
                        {doc.docCode}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {doc.category}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {doc.pdfRef}
                    </span>
                  </div>

                  <h3 className="text-sm font-extrabold text-navy-900 break-keep">
                    {doc.title}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] bg-white/75 border border-slate-200/80 rounded-2xl p-2.5">
                    <div className="break-keep">
                      <span className="font-bold text-slate-500">제출 주체:</span>{' '}
                      <span className="font-semibold text-slate-800">{doc.submitter}</span>
                    </div>
                    <div className="break-keep">
                      <span className="font-bold text-slate-500">시기·기한:</span>{' '}
                      <span className="font-extrabold text-rose-700">{doc.timing}</span>
                    </div>
                    <div className="break-keep">
                      <span className="font-bold text-slate-500">제출 방법:</span>{' '}
                      <span className="font-semibold text-teal-800">{doc.submitMethod}</span>
                    </div>
                    <div className="break-keep">
                      <span className="font-bold text-slate-500">보관/제출처:</span>{' '}
                      <span className="font-semibold text-slate-800">{doc.storagePlace}</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-extrabold text-emerald-800 flex items-center gap-1">
                      <ClipboardCheck className="w-3.5 h-3.5" /> 실무사 필수 확인 포인트
                    </div>
                    <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4 break-keep">
                      {doc.checks.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-rose-50/85 border border-rose-200 rounded-2xl p-2.5 space-y-1">
                    <div className="text-[11px] font-extrabold text-rose-800">
                      자주 발생하는 반려·오류 사례
                    </div>
                    <ul className="space-y-0.5 text-[11px] text-rose-900 list-disc pl-4 break-keep">
                      {doc.commonMistakes.map((m, idx) => (
                        <li key={idx}>{m}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {doc.relatedTab && (
                  <div className="pt-2 border-t border-slate-200/80 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onNavigateTab(doc.relatedTab!)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-navy-900 text-white hover:bg-navy-800 text-xs font-bold"
                    >
                      검토/작성 도구 바로가기 <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 4: Phone & School Response Scripts */}
      {section === 'scripts' && (
        <div className="space-y-3">
          <div className="glass-card rounded-3xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
            <div className="break-keep">
              <strong className="text-navy-900">응대 경계 안내:</strong>{' '}
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                실무사 즉시안내
              </span>
              는 서식·제출·일반기준 안내이며,{' '}
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                장학사 확인후 안내
              </span>
              는 개별 경력 해석·예외 판단이 포함된 사안입니다.
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', '서류제출', '가산점·사정', '특례·유예', '일반인사'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setScriptFilter(cat)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold border ${
                    scriptFilter === cat
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {cat === 'ALL' ? '전체' : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filteredScripts.map((tpl) => (
              <div
                key={tpl.id}
                className="glass-card glass-card-hover rounded-3xl p-4 space-y-2.5 flex flex-col justify-between min-w-0"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                      {tpl.category}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                        tpl.boundary === '실무사 즉시안내'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-100 text-amber-900 border border-amber-200'
                      }`}
                    >
                      {tpl.boundary}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-navy-900 break-keep">
                    {tpl.situation}
                  </h3>
                  <div className="bg-white/90 border border-slate-200 rounded-2xl p-3 text-xs text-slate-800 leading-relaxed break-keep">
                    "{tpl.script}"
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500">
                    {tpl.notes}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyScript(tpl.script, tpl.situation)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-navy-900 text-white hover:bg-navy-800 text-xs font-bold"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" /> 멘트 복사
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
