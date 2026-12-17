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
  LayoutList,
  ListChecks,
  NotebookPen,
  PanelLeft,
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
  AssistantGlossaryItem,
  AssistantWorkbookState,
  CustomAssistantTask,
  EducationOffice,
  HrDocumentAnatomy,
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
type ReaderLayoutMode = 'split' | 'list';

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
  const [readerMode, setReaderMode] = useState<ReaderLayoutMode>('split');
  const [query, setQuery] = useState('');
  const [glossaryCat, setGlossaryCat] = useState<string>('ALL');
  const [docCat, setDocCat] = useState<string>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [scriptFilter, setScriptFilter] = useState<string>('ALL');

  const [selectedGlossaryId, setSelectedGlossaryId] = useState<string>(
    ASSISTANT_GLOSSARY[0]?.id ?? ''
  );
  const [selectedDocId, setSelectedDocId] = useState<string>(
    HR_DOCUMENT_ANATOMIES[0]?.id ?? ''
  );

  const [workbookState, setWorkbookState] = useState<AssistantWorkbookState>(
    loadAssistantWorkbookState
  );

  // Add/edit custom task inputs
  const [newTaskStage, setNewTaskStage] = useState<string>(STAGES[2]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskMemo, setNewTaskMemo] = useState('');
  const [showFlowBanner, setShowFlowBanner] = useState(false);
  const [showAddTaskForm, setShowAddTaskForm] = useState(false);
  const [openMemoIds, setOpenMemoIds] = useState<Record<string, boolean>>({});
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

  // Keep active selection aligned with filter results
  const activeGlossary: AssistantGlossaryItem | undefined = useMemo(() => {
    if (filteredGlossary.length === 0) return undefined;
    return (
      filteredGlossary.find((g) => g.id === selectedGlossaryId) ??
      filteredGlossary[0]
    );
  }, [filteredGlossary, selectedGlossaryId]);

  const activeDoc: HrDocumentAnatomy | undefined = useMemo(() => {
    if (filteredDocs.length === 0) return undefined;
    return filteredDocs.find((d) => d.id === selectedDocId) ?? filteredDocs[0];
  }, [filteredDocs, selectedDocId]);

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

  const renderGlossaryReader = (item: AssistantGlossaryItem) => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-navy-900 text-white">
            {item.category}
          </span>
          <span className="text-xs font-semibold text-slate-600">{item.pdfRef}</span>
        </div>
        {item.relatedTab && (
          <button
            type="button"
            onClick={() => onNavigateTab(item.relatedTab!)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 hover:bg-blue-100 text-xs font-extrabold text-navy-900"
          >
            관련 도구 바로 열기 <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <h3 className="text-lg font-extrabold text-navy-900 break-keep">{item.term}</h3>

      <div className="text-sm font-bold text-teal-950 bg-teal-50 border-l-4 border-l-teal-600 border border-teal-200 rounded-r-2xl px-4 py-3 leading-relaxed break-keep">
        한 줄 핵심: {item.oneLine}
      </div>

      <p className="reader-prose">{item.detail}</p>

      <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-sm text-amber-950 leading-relaxed break-keep">
        <strong className="font-extrabold">실무 예시:</strong> {item.example}
      </div>
    </div>
  );

  const renderDocReader = (doc: HrDocumentAnatomy) => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-navy-900 text-white">
            {doc.docCode}
          </span>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300">
            {doc.category}
          </span>
        </div>
        <span className="text-xs font-semibold text-slate-600">{doc.pdfRef}</span>
      </div>

      <h3 className="text-lg font-extrabold text-navy-900 break-keep">{doc.title}</h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
        <div className="break-keep">
          <span className="font-bold text-slate-600">제출 주체:</span>{' '}
          <span className="font-extrabold text-slate-900">{doc.submitter}</span>
        </div>
        <div className="break-keep">
          <span className="font-bold text-slate-600">시기·기한:</span>{' '}
          <span className="font-extrabold text-rose-700">{doc.timing}</span>
        </div>
        <div className="break-keep">
          <span className="font-bold text-slate-600">제출 방법:</span>{' '}
          <span className="font-extrabold text-teal-900">{doc.submitMethod}</span>
        </div>
        <div className="break-keep">
          <span className="font-bold text-slate-600">보관/제출처:</span>{' '}
          <span className="font-extrabold text-slate-900">{doc.storagePlace}</span>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
          <ClipboardCheck className="w-4 h-4 text-emerald-700" /> 실무사 필수 확인 포인트
        </div>
        <ul className="space-y-2 reader-prose list-disc pl-5">
          {doc.checks.map((c, idx) => (
            <li key={idx}>{c}</li>
          ))}
        </ul>
      </div>

      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-1.5">
        <div className="text-xs font-extrabold text-rose-900">
          자주 발생하는 반려·오류 사례
        </div>
        <ul className="space-y-1 text-sm text-rose-950 leading-relaxed list-disc pl-5 break-keep">
          {doc.commonMistakes.map((m, idx) => (
            <li key={idx}>{m}</li>
          ))}
        </ul>
      </div>

      {doc.relatedTab && (
        <div className="pt-2 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={() => onNavigateTab(doc.relatedTab!)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-900 text-white hover:bg-navy-800 text-xs font-extrabold"
          >
            검토/작성 도구 바로가기 <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Slim Hero Banner */}
      <div className="obsidian-card text-white border border-white/20 rounded-3xl p-4 sm:p-5 shadow-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="inline-flex flex-wrap items-center gap-1.5 text-xs bg-white/15 border border-white/25 px-2.5 py-0.5 rounded-full font-bold text-amber-200">
              <GraduationCap className="w-3.5 h-3.5 shrink-0" />
              <span>초등교원 인사 행정실무사 워크북 · {OFFICE_LABELS[office]}</span>
            </div>
            <h2 className="text-lg font-extrabold break-keep">
              실무사 업무가이드 — 개념·할 일·서류해부·전화응대
            </h2>
            <p className="text-xs text-blue-100 break-keep">
              전보·초빙·시도간교류·승진·계약제·휴복직 핵심 기준을 큰 글씨 읽기 화면으로 정리했습니다. (체크·메모 자동저장)
            </p>
          </div>

          <div className="bg-white/10 border border-white/20 rounded-2xl px-3.5 py-2.5 min-w-[230px] shrink-0 space-y-2">
            <div className="flex items-center justify-between gap-3 text-xs font-bold text-blue-100">
              <span>실무 체크 진행률</span>
              <span className="text-amber-300 font-extrabold tabular-nums">
                {completedCount}/{totalChecklistCount} ({progressPct}%)
              </span>
            </div>
            <div className="h-2 bg-black/30 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onNavigateTab('lawVault')}
                className="text-xs font-bold bg-white/15 hover:bg-white/25 border border-white/20 px-2.5 py-1 rounded-lg text-white inline-flex items-center gap-1"
              >
                법령·자료실 <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleExportWorkbook()}
                className="text-xs font-bold bg-white/95 hover:bg-white text-navy-900 px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> 백업
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="text-xs font-bold bg-white/15 hover:bg-white/25 border border-white/25 text-white px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
              >
                <Upload className="w-3.5 h-3.5" /> 복원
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
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/15">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'glossary', label: `① 개념·용어 (${ASSISTANT_GLOSSARY.length})`, icon: BookOpenCheck },
                { id: 'checklist', label: `② 월별 할 일 (${totalChecklistCount})`, icon: ListChecks },
                { id: 'documents', label: `③ 서류 해부 (${HR_DOCUMENT_ANATOMIES.length})`, icon: FileSearch },
                { id: 'scripts', label: `④ 전화응대 (${ASSISTANT_RESPONSE_TEMPLATES.length})`, icon: PhoneCall },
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
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="용어·서식·할 일 검색..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl text-xs text-slate-900 bg-white border border-white focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
          </div>
        </div>
      </div>

      {/* Collapsible 5-Step Flow Banner (Default collapsed to reduce visual density) */}
      <div className="glass-card rounded-2xl px-4 py-3 space-y-3">
        <button
          type="button"
          onClick={() => setShowFlowBanner((v) => !v)}
          className="w-full flex flex-wrap items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-teal-700 text-white">
              1분 파악
            </span>
            <span className="text-sm font-extrabold text-navy-900">
              처음 출근한 행정실무사 · 초등교원 인사 5단계 전체 흐름도
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
            {showFlowBanner ? '접기' : '펼쳐서 보기'}
            {showFlowBanner ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {showFlowBanner && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1">
            {ASSISTANT_FLOW_STEPS.map((st, idx) => (
              <div
                key={st.stepNo}
                className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1.5 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-navy-900 text-white whitespace-nowrap shrink-0">
                    {st.stepNo}
                  </span>
                  <span className="text-xs font-bold text-teal-800 whitespace-nowrap">
                    {st.actor}
                  </span>
                </div>
                <div className="text-sm font-extrabold text-navy-900 break-keep flex items-center justify-between gap-1">
                  <span>{st.title}</span>
                  {idx < ASSISTANT_FLOW_STEPS.length - 1 && (
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden lg:inline shrink-0" />
                  )}
                </div>
                <p className="text-xs text-slate-800 leading-relaxed break-keep">
                  {st.summary}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 1: Glossary (Master-Detail default + Single-column List option) */}
      {section === 'glossary' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {['ALL', '기본개념', '사정·점수', '서류·절차', '인사전반'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGlossaryCat(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                    glossaryCat === cat
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {cat === 'ALL' ? '전체 개념' : cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">
                {filteredGlossary.length}개 항목
              </span>
              <div className="inline-flex rounded-xl border border-slate-300 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setReaderMode('split')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                    readerMode === 'split'
                      ? 'bg-navy-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <PanelLeft className="w-3.5 h-3.5" /> 목차+읽기
                </button>
                <button
                  type="button"
                  onClick={() => setReaderMode('list')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                    readerMode === 'list'
                      ? 'bg-navy-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" /> 전체 펼치기
                </button>
              </div>
            </div>
          </div>

          {filteredGlossary.length === 0 ? (
            <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-700">
              검색 조건에 맞는 용어가 없습니다.
            </div>
          ) : readerMode === 'split' && activeGlossary ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-4 glass-card rounded-3xl p-3 space-y-1.5 lg:max-h-[640px] lg:overflow-y-auto">
                {filteredGlossary.map((item) => {
                  const selected = item.id === activeGlossary.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedGlossaryId(item.id)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-2xl border transition space-y-0.5 ${
                        selected
                          ? 'bg-blue-50 border-navy-900 border-l-4 shadow-sm'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold text-teal-800">{item.category}</div>
                      <div className="text-sm font-extrabold text-navy-900 break-keep">
                        {item.term}
                      </div>
                      <div className="text-xs text-slate-700 line-clamp-1">
                        {item.oneLine}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-8 glass-card rounded-3xl p-5 sm:p-6 min-w-0">
                {renderGlossaryReader(activeGlossary)}
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredGlossary.map((item) => (
                <div key={item.id} className="glass-card rounded-3xl p-5 sm:p-6 min-w-0">
                  {renderGlossaryReader(item)}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: Checklist & Custom Tasks */}
      {section === 'checklist' && (
        <div className="space-y-3.5">
          {/* Collapsible Add custom task form */}
          <div className="glass-card rounded-3xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-700 shrink-0" />
                <h3 className="text-sm font-extrabold text-navy-900">
                  실무 체크리스트 ({completedCount}/{totalChecklistCount} 완료)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddTaskForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-navy-900 text-white hover:bg-navy-800"
              >
                <Plus className="w-3.5 h-3.5" />
                {showAddTaskForm ? '입력창 닫기' : '내 할 일 추가'}
              </button>
            </div>

            {showAddTaskForm && (
              <form onSubmit={handleAddCustomTask} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-slate-200">
                <select
                  aria-label="단계 선택"
                  value={newTaskStage}
                  onChange={(e) => setNewTaskStage(e.target.value)}
                  className="md:col-span-3 px-3 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-900"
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
                  className="md:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold bg-teal-700 text-white hover:bg-teal-800"
                >
                  저장
                </button>
              </form>
            )}
          </div>

          {/* Stage filter */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setStageFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                stageFilter === 'ALL'
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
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
                    : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Custom tasks list */}
          {filteredCustomTasks.length > 0 && (
            <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-2.5">
              <h4 className="text-xs font-extrabold text-teal-900 uppercase tracking-wide">
                내가 추가한 할 일 ({filteredCustomTasks.length})
              </h4>
              <div className="space-y-2">
                {filteredCustomTasks.map((task) => {
                  const isEditing = editingTaskId === task.id;
                  return (
                    <div
                      key={task.id}
                      className={`rounded-2xl p-3.5 border flex flex-wrap items-start justify-between gap-2.5 ${
                        task.done
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      {isEditing ? (
                        <div className="w-full space-y-2">
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                            <select
                              aria-label="수정 단계 선택"
                              value={editTaskStage}
                              onChange={(e) => setEditTaskStage(e.target.value)}
                              className="md:col-span-3 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-900"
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
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-800 hover:bg-slate-200"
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
                              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-900">
                                  {task.stage}
                                </span>
                                <span className="text-xs text-slate-600">{task.createdAt}</span>
                              </div>
                              <div
                                className={`text-sm font-extrabold break-keep ${
                                  task.done ? 'line-through text-slate-500' : 'text-navy-900'
                                }`}
                              >
                                {task.title}
                              </div>
                              {task.memo && (
                                <p className="text-xs text-slate-700 break-keep">{task.memo}</p>
                              )}
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditCustomTask(task)}
                              aria-label="개인 할 일 수정"
                              className="p-1.5 text-slate-600 hover:text-navy-900 rounded-lg hover:bg-slate-100"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteCustomTask(task.id)}
                              aria-label="개인 할 일 삭제"
                              className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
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
          <div className="space-y-3">
            {filteredChecklist.map((item) => {
              const checked = checkedSet.has(item.id);
              const userNote = workbookState.notes[item.id] ?? '';
              const showNoteInput = Boolean(userNote) || Boolean(openMemoIds[item.id]);
              return (
                <div
                  key={item.id}
                  className={`glass-card rounded-3xl p-4 sm:p-5 space-y-2.5 transition ${
                    checked ? 'opacity-85 border-emerald-300 bg-emerald-50/50' : ''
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
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-slate-100 text-navy-900 border border-slate-300">
                            {item.stage}
                          </span>
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-950">
                            {item.monthLabel}
                          </span>
                          {item.isCritical && (
                            <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900">
                              핵심 마감
                            </span>
                          )}
                          {item.forms && (
                            <span className="text-xs font-bold text-teal-900 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200">
                              {item.forms}
                            </span>
                          )}
                        </div>
                        <h4
                          className={`text-base font-extrabold break-keep ${
                            checked ? 'line-through text-slate-500' : 'text-navy-900'
                          }`}
                        >
                          {item.title}
                        </h4>
                        <p className="reader-prose text-sm text-slate-800">
                          {item.description}
                        </p>
                      </div>
                    </button>

                    {!showNoteInput && (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMemoIds((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                      >
                        <NotebookPen className="w-3.5 h-3.5" /> 메모
                      </button>
                    )}
                  </div>

                  <div className="pl-8 space-y-2">
                    <div className="text-xs sm:text-sm text-amber-950 bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-2 leading-relaxed break-keep">
                      <strong>실무 팁:</strong> {item.tip}
                    </div>
                    {showNoteInput && (
                      <input
                        type="text"
                        value={userNote}
                        onChange={(e) => updateTaskNote(item.id, e.target.value)}
                        placeholder="내 진행 메모 입력(자동저장)..."
                        className="w-full text-xs px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900"
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: HR Document Anatomies (Master-Detail default + Single-column List option) */}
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
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {cat === 'ALL' ? '전체 서류' : cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">
                총 {filteredDocs.length}종
              </span>
              <div className="inline-flex rounded-xl border border-slate-300 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setReaderMode('split')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                    readerMode === 'split'
                      ? 'bg-navy-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <PanelLeft className="w-3.5 h-3.5" /> 목차+읽기
                </button>
                <button
                  type="button"
                  onClick={() => setReaderMode('list')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                    readerMode === 'list'
                      ? 'bg-navy-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" /> 전체 펼치기
                </button>
              </div>
            </div>
          </div>

          {filteredDocs.length === 0 ? (
            <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-700">
              검색 조건에 맞는 인사 서류가 없습니다.
            </div>
          ) : readerMode === 'split' && activeDoc ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-4 glass-card rounded-3xl p-3 space-y-1.5 lg:max-h-[680px] lg:overflow-y-auto">
                {filteredDocs.map((doc) => {
                  const selected = doc.id === activeDoc.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setSelectedDocId(doc.id)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-2xl border transition space-y-1 ${
                        selected
                          ? 'bg-blue-50 border-navy-900 border-l-4 shadow-sm'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-xs font-extrabold text-navy-900">
                          {doc.docCode}
                        </span>
                        <span className="text-xs font-bold text-rose-700">{doc.timing}</span>
                      </div>
                      <div className="text-sm font-bold text-slate-900 break-keep">
                        {doc.title}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-8 glass-card rounded-3xl p-5 sm:p-6 min-w-0">
                {renderDocReader(activeDoc)}
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredDocs.map((doc) => (
                <div key={doc.id} className="glass-card rounded-3xl p-5 sm:p-6 min-w-0">
                  {renderDocReader(doc)}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: Phone & School Response Scripts (Spacious 1-column cards) */}
      {section === 'scripts' && (
        <div className="space-y-3.5">
          <div className="glass-card rounded-3xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-800">
            <div className="break-keep">
              <strong className="text-navy-900">응대 경계 안내:</strong>{' '}
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-bold">
                실무사 즉시안내
              </span>
              는 서식·제출·일반기준 안내이며,{' '}
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-950 font-bold">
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
                  className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                    scriptFilter === cat
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {cat === 'ALL' ? '전체' : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3.5">
            {filteredScripts.map((tpl) => (
              <div
                key={tpl.id}
                className="glass-card rounded-3xl p-5 space-y-3 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-900 border border-slate-300">
                      {tpl.category}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                        tpl.boundary === '실무사 즉시안내'
                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                          : 'bg-amber-100 text-amber-950 border border-amber-200'
                      }`}
                    >
                      {tpl.boundary}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyScript(tpl.script, tpl.situation)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-navy-900 text-white hover:bg-navy-800 text-xs font-extrabold"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" /> 멘트 복사
                  </button>
                </div>
                <h3 className="text-base font-extrabold text-navy-900 break-keep">
                  {tpl.situation}
                </h3>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 reader-prose">
                  "{tpl.script}"
                </div>
                <div className="text-xs font-semibold text-slate-600">{tpl.notes}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
