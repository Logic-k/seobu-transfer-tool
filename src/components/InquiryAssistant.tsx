import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookCheck,
  BookOpenText,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Clock,
  Database,
  Download,
  FileKey2,
  FileText,
  FolderSearch,
  KeyRound,
  Loader2,
  Maximize2,
  Pencil,
  RefreshCw,
  RotateCw,
  Search,
  Server,
  Settings2,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { OFFICIAL_PDF_DOCS } from '../data/officialPdfFullText';
import { AutoRagConfig, JevConfig, SavedQaSearchItem, TabId, VerbatimEvidenceHit } from '../types/transfer';
import { FocusDetailSheet } from './FocusDetailSheet';
import {
  AutoRagHealthResult,
  checkAutoRagHealth,
  fetchAutoRagPage,
  loadAutoRagConfig,
  queryAutoRagServer,
  saveAutoRagConfig,
  triggerAutoRagReindex,
  validateAutoRagUrl,
} from '../utils/autoragClient';
import {
  AutoRagSearchMeta,
  detectLocalJevKeyFile,
  detectPiiInQuery,
  evaluateInquiryWithJev,
  parseJevKeyText,
  QaEvaluationResult,
  rankQaCardsLocally,
  rerankVerbatimWithJev,
  saveJevConfig,
  testJevConnection,
} from '../utils/jevClient';
import {
  getOfficialPdfPage,
  highlightVerbatimSegments,
  searchOfficialVerbatim,
} from '../utils/verbatimPdfSearch';
import {
  clearUnpinnedQaHistory,
  loadAutoHistorySetting,
  loadSavedQaSearches,
  normalizeQueryKey,
  rehydrateQaResult,
  removeQaSearch,
  sanitizeImportedQaSearches,
  saveAutoHistorySetting,
  saveSavedQaSearches,
  togglePinQaSearch,
  updateQaSearchMemo,
  upsertQaSearchEntry,
} from '../utils/qaSavedSearches';
import { getLocalDateString } from '../utils/recordValidator';
import { ExtendedEvidenceHit } from '../utils/extendedKnowledgeSearch';
import { copyToClipboard, isTauriEnvironment, saveFileLocally } from '../utils/nativeBridge';

interface InquiryAssistantProps {
  config: JevConfig;
  onChangeConfig: (next: JevConfig) => void;
  onNavigateTab: (tab: TabId) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string, canOpenDownloads?: boolean) => void;
}

const SAMPLE_QUESTIONS = [
  '급지가 올라간 학교에 작년부터 있던 선생님은 어느 급지를 적용하나요?',
  '교원이 스쿨버스 업무를 맡으면 가산점이 있나요? 부장교사 중복도 되나요?',
  '과원으로 타교 이동했는데 육아휴직 6개월 합산해서 내년 3월에 전보할 수 있나요?',
  '방과후 업무 담당 교사 가산점이 2027학년도에도 인정되나요?',
  '영양교사 표창과 노부모 봉양 우대 점수는 초등과 다른가요?',
  '전보내신서 표지 색깔과 지원청 제출용 날인 기준을 알려주세요.',
  '낙동초의 초등·보건·영양·사서 직급별 2027 급지는 어떻게 되나요?',
  '서식 1-5 충원세부계획표 제출 방식과 본제출 마감일은 언제인가요?',
];

const TAB_LABELS: Partial<Record<TabId, string>> = {
  calculator: '무기명 전보 시뮬레이터',
  regulations: '법령·기준·급지 조회',
  auditor: '서류 오류 자동검토기',
  forms: '서식·NEIS·일정 안내',
  assistantGuide: '실무사 업무가이드',
  lawVault: '법령·규약·내 자료실',
};

export const InquiryAssistant: React.FC<InquiryAssistantProps> = ({
  config,
  onChangeConfig,
  onNavigateTab,
  onNotify,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [draftEnabled, setDraftEnabled] = useState(config.enabled);
  const [draftKey, setDraftKey] = useState(config.apiKey);
  const [draftEndpoint, setDraftEndpoint] = useState(config.endpoint);
  const [draftModel, setDraftModel] = useState(config.model);
  const [testingConn, setTestingConn] = useState(false);
  const [connBanner, setConnBanner] = useState<string>('');
  const [pendingConsentKey, setPendingConsentKey] = useState<string | null>(null);
  const [confirmClearKey, setConfirmClearKey] = useState(false);

  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<QaEvaluationResult | null>(null);

  const [savedSearches, setSavedSearches] = useState<SavedQaSearchItem[]>(loadSavedQaSearches);
  const [autoRecordHistory, setAutoRecordHistory] = useState<boolean>(loadAutoHistorySetting);
  const [historyTab, setHistoryTab] = useState<'pinned' | 'recent'>(() =>
    loadSavedQaSearches().some((i) => i.pinned) ? 'pinned' : 'recent'
  );
  const [historyOpen, setHistoryOpen] = useState<boolean>(true);
  const [savedFilter, setSavedFilter] = useState<string>('');
  const [editingMemoId, setEditingMemoId] = useState<string | null>(null);
  const [draftMemo, setDraftMemo] = useState<string>('');
  const [focusMatchIdx, setFocusMatchIdx] = useState<number | null>(null);

  const [autoRagConfig, setAutoRagConfig] = useState<AutoRagConfig>(loadAutoRagConfig);
  const [showAutoRagSettings, setShowAutoRagSettings] = useState(false);
  const [autoRagUrlDraft, setAutoRagUrlDraft] = useState<string>(() => loadAutoRagConfig().baseUrl);
  const [autoRagHealth, setAutoRagHealth] = useState<AutoRagHealthResult | null>(null);
  const [autoRagBusy, setAutoRagBusy] = useState(false);
  const [autoRagBanner, setAutoRagBanner] = useState<string>('');

  const [verbatimViewer, setVerbatimViewer] = useState<{
    sourceType: 'builtin_pdf' | 'autorag';
    docId: string;
    docTitle: string;
    shortTitle: string;
    page: number;
    totalPages: number;
    sectionHint: string;
    text: string;
    highlightTerms: string[];
    loading?: boolean;
  } | null>(null);
  const [jumpPageInput, setJumpPageInput] = useState<string>('1');

  useEffect(() => {
    setFocusMatchIdx(null);
  }, [result]);

  useEffect(() => {
    if (verbatimViewer) {
      setJumpPageInput(String(verbatimViewer.page));
    }
  }, [verbatimViewer?.docId, verbatimViewer?.page]);

  useEffect(() => {
    saveSavedQaSearches(savedSearches);
  }, [savedSearches]);

  useEffect(() => {
    saveAutoHistorySetting(autoRecordHistory);
  }, [autoRecordHistory]);

  // Tauri 환경에서 실행 시 동일/상위 폴더의 JEV_Key1.txt 자동 감지 (키가 아직 미설정된 경우)
  useEffect(() => {
    let active = true;
    if (!config.apiKey && isTauriEnvironment()) {
      void detectLocalJevKeyFile().then((detected) => {
        if (!active || !detected) return;
        setPendingConsentKey(detected);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setDraftEnabled(config.enabled);
    setDraftKey(config.apiKey);
    setDraftEndpoint(config.endpoint);
    setDraftModel(config.model);
  }, [config.enabled, config.apiKey, config.endpoint, config.model]);

  const handleAcceptLocalKeyConsent = () => {
    if (!pendingConsentKey) return;
    const next: JevConfig = {
      ...config,
      enabled: true,
      apiKey: pendingConsentKey,
    };
    onChangeConfig(next);
    saveJevConfig(next);
    setDraftEnabled(true);
    setDraftKey(pendingConsentKey);
    setPendingConsentKey(null);
    onNotify('success', '사용자 동의에 따라 로컬 JEV_Key1.txt를 불러와 TypeSafe Jev 모델을 활성화했습니다.');
  };

  const piiFindings = useMemo(() => detectPiiInQuery(query), [query]);
  const isJevReady = config.enabled && config.apiKey.trim().length > 0;

  const handleSaveSettings = () => {
    const cleanKey = parseJevKeyText(draftKey);
    const nextEnabled = Boolean(cleanKey) && draftEnabled;
    const next: JevConfig = {
      enabled: nextEnabled,
      apiKey: cleanKey,
      endpoint: draftEndpoint.trim() || 'https://api.typesafe.ai/v1/systemone',
      model: draftModel.trim() || 'jev-latest',
    };
    onChangeConfig(next);
    saveJevConfig(next);
    onNotify(
      'success',
      cleanKey
        ? nextEnabled
          ? 'Jev API 설정을 PC 로컬에 저장하고 활성화했습니다.'
          : 'Jev API 키를 로컬에 저장했습니다. (현재 비활성 상태)'
        : 'API 키 없이 로컬 매칭 모드로 저장했습니다.'
    );
  };

  const handleLoadLocalKeyFile = async () => {
    const found = await detectLocalJevKeyFile();
    if (found) {
      setDraftKey(found);
      const next: JevConfig = {
        ...config,
        enabled: true,
        apiKey: found,
        endpoint: draftEndpoint.trim() || 'https://api.typesafe.ai/v1/systemone',
        model: draftModel.trim() || 'jev-latest',
      };
      onChangeConfig(next);
      saveJevConfig(next);
      onNotify('success', 'JEV_Key1.txt 파일을 안전하게 불러왔습니다.');
    } else {
      onNotify('info', '현재 폴더에서 JEV_Key1.txt를 찾지 못했습니다. [.txt 파일 선택] 버튼을 이용해 주세요.');
    }
  };

  const handleFileKeyUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseJevKeyText(String(reader.result ?? ''));
      if (!parsed) {
        onNotify('error', '선택한 파일에서 유효한 API 키를 읽지 못했습니다.');
        return;
      }
      setDraftKey(parsed);
      const next: JevConfig = {
        ...config,
        enabled: true,
        apiKey: parsed,
        endpoint: draftEndpoint.trim() || 'https://api.typesafe.ai/v1/systemone',
        model: draftModel.trim() || 'jev-latest',
      };
      onChangeConfig(next);
      saveJevConfig(next);
      onNotify('success', `[${file.name}]에서 API 키를 불러와 로컬에 저장했습니다.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClearKey = () => {
    setDraftKey('');
    setDraftEnabled(false);
    setConnBanner('');
    setConfirmClearKey(false);
    const next: JevConfig = { ...config, enabled: false, apiKey: '' };
    onChangeConfig(next);
    saveJevConfig(next);
    onNotify('info', '저장된 Jev API 키를 삭제했습니다. 오프라인 로컬 매칭으로 동작합니다.');
  };

  const handleTestConnection = async () => {
    const cleanKey = parseJevKeyText(draftKey);
    if (!cleanKey) {
      onNotify('error', '먼저 TypeSafe API Key를 입력하거나 불러와 주세요.');
      return;
    }
    setTestingConn(true);
    setConnBanner('');
    try {
      const testCfg: JevConfig = {
        enabled: true,
        apiKey: cleanKey,
        endpoint: draftEndpoint.trim() || 'https://api.typesafe.ai/v1/systemone',
        model: draftModel.trim() || 'jev-latest',
      };
      const res = await testJevConnection(testCfg);
      const msg = `연결 성공 · 모델: ${res.modelName} · 응답시간: ${res.latencyMs}ms`;
      setConnBanner(msg);
      onChangeConfig(testCfg);
      saveJevConfig(testCfg);
      onNotify('success', msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Jev API 연결 테스트 실패';
      setConnBanner(msg);
      onNotify('error', msg);
    } finally {
      setTestingConn(false);
    }
  };

  const recordResultToHistory = (res: QaEvaluationResult, forcePin?: boolean) => {
    if (detectPiiInQuery(res.query).length > 0) return;
    try {
      setSavedSearches((prev) =>
        upsertQaSearchEntry(prev, res, forcePin ? { pin: true } : undefined)
      );
    } catch {
      // ignore invalid history items
    }
  };

  const openBuiltInPdfPage = (docId: string, page: number, highlightTerms: string[] = []) => {
    const rec = getOfficialPdfPage(docId, page);
    if (!rec) {
      onNotify('error', '해당 PDF 페이지를 찾을 수 없습니다.');
      return;
    }
    setVerbatimViewer({
      sourceType: 'builtin_pdf',
      docId: rec.docId,
      docTitle: rec.docTitle,
      shortTitle: rec.shortTitle,
      page: rec.page,
      totalPages: rec.totalPages,
      sectionHint: rec.sectionHint,
      text: rec.text,
      highlightTerms,
    });
  };

  const openVerbatimHit = (hit: VerbatimEvidenceHit) => {
    setVerbatimViewer({
      sourceType: hit.sourceType,
      docId: hit.docId,
      docTitle: hit.docTitle,
      shortTitle: hit.shortTitle,
      page: hit.page,
      totalPages: hit.totalPages,
      sectionHint: hit.sectionHint,
      text: hit.fullPageText,
      highlightTerms: hit.matchedTerms,
    });
  };

  const handleLoadVerbatimPage = async (
    sourceType: 'builtin_pdf' | 'autorag',
    docId: string,
    targetPage: number,
    highlightTerms: string[]
  ) => {
    if (targetPage < 1) return;
    if (sourceType === 'builtin_pdf') {
      openBuiltInPdfPage(docId, targetPage, highlightTerms);
      return;
    }
    const builtIn = getOfficialPdfPage(docId, targetPage);
    if (builtIn) {
      setVerbatimViewer({
        sourceType: 'autorag',
        docId: builtIn.docId,
        docTitle: builtIn.docTitle,
        shortTitle: builtIn.shortTitle,
        page: builtIn.page,
        totalPages: builtIn.totalPages,
        sectionHint: builtIn.sectionHint,
        text: builtIn.text,
        highlightTerms,
      });
      return;
    }
    setVerbatimViewer((prev) => (prev ? { ...prev, loading: true } : prev));
    try {
      const p = await fetchAutoRagPage(autoRagConfig, docId, targetPage);
      setVerbatimViewer({
        sourceType: 'autorag',
        docId: p.docId,
        docTitle: p.docTitle,
        shortTitle: p.shortTitle,
        page: p.page,
        totalPages: p.totalPages,
        sectionHint: p.sectionHint,
        text: p.text,
        highlightTerms,
        loading: false,
      });
    } catch (err) {
      setVerbatimViewer((prev) => (prev ? { ...prev, loading: false } : prev));
      onNotify(
        'error',
        `원문 페이지를 불러오지 못했습니다: ${err instanceof Error ? err.message : '서버 확인 필요'}`
      );
    }
  };

  const handleSaveAutoRag = (nextEnabled?: boolean) => {
    try {
      const safeUrl = validateAutoRagUrl(autoRagUrlDraft);
      const next: AutoRagConfig = {
        enabled: nextEnabled ?? autoRagConfig.enabled,
        baseUrl: safeUrl,
        topK: autoRagConfig.topK,
      };
      setAutoRagConfig(next);
      setAutoRagUrlDraft(safeUrl);
      saveAutoRagConfig(next);
      onNotify('success', `AutoRAG 원문 서버 설정을 저장했습니다 (${safeUrl}).`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '올바른 서버 주소를 입력하세요.');
    }
  };

  const handleTestAutoRag = async (reindex = false) => {
    setAutoRagBusy(true);
    setAutoRagBanner('');
    try {
      const safeUrl = validateAutoRagUrl(autoRagUrlDraft);
      const cfg: AutoRagConfig = {
        enabled: true,
        baseUrl: safeUrl,
        topK: autoRagConfig.topK,
      };
      const health = reindex
        ? await triggerAutoRagReindex(cfg)
        : await checkAutoRagHealth(cfg);
      setAutoRagHealth(health);
      setAutoRagConfig(cfg);
      setAutoRagUrlDraft(safeUrl);
      saveAutoRagConfig(cfg);
      const msg = `${reindex ? '문서 재색인 및 ' : ''}연결 성공 (${health.engine}) · ${health.docCount}개 문서 ${health.pageCount}쪽 (추가 문서 ${health.extraDocCount}건) · ${health.latencyMs}ms`;
      setAutoRagBanner(msg);
      onNotify('success', msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AutoRAG 서버 연결 실패';
      setAutoRagHealth(null);
      setAutoRagBanner(msg);
      onNotify('error', msg);
    } finally {
      setAutoRagBusy(false);
    }
  };

  const buildCombinedVerbatimHits = async (
    trimmedQuery: string
  ): Promise<{ hits: VerbatimEvidenceHit[]; autoRagMeta: AutoRagSearchMeta }> => {
    const builtInHits = searchOfficialVerbatim(trimmedQuery, 8);
    let merged: VerbatimEvidenceHit[] = [...builtInHits];
    let autoRagMeta: AutoRagSearchMeta = { used: false };

    if (autoRagConfig.enabled) {
      try {
        const ragResp = await queryAutoRagServer(autoRagConfig, trimmedQuery);
        autoRagMeta = {
          used: true,
          engine: ragResp.engine,
          latencyMs: ragResp.latencyMs,
          hitCount: ragResp.hits.length,
        };
        const map = new Map<string, VerbatimEvidenceHit>();
        builtInHits.forEach((h) => map.set(`${h.docId}:${h.page}`, h));
        ragResp.hits.forEach((h) => {
          const key = `${h.docId}:${h.page}`;
          const prev = map.get(key);
          if (!prev || h.score > prev.score) {
            map.set(key, h);
          }
        });
        merged = Array.from(map.values()).sort((a, b) => b.score - a.score);
      } catch (err) {
        autoRagMeta = {
          used: false,
          error: err instanceof Error ? err.message : 'AutoRAG 서버 연결 실패',
        };
      }
    }

    if (isJevReady && merged.length > 0) {
      merged = await rerankVerbatimWithJev(config, trimmedQuery, merged);
    }

    return { hits: merged.slice(0, 10), autoRagMeta };
  };

  const runSearch = async (targetQuery: string) => {
    const trimmed = targetQuery.trim();
    if (!trimmed) {
      onNotify('info', '문의 내용 또는 키워드를 입력하세요.');
      return;
    }
    if (detectPiiInQuery(trimmed).length > 0 && isJevReady) {
      onNotify('error', '개인식별정보가 감지되어 Jev 외부 전송이 차단되었습니다. 성명·주민번호·연락처를 지워주세요.');
      return;
    }

    setLoading(true);
    try {
      const [qaRes, verbatimBundle] = await Promise.all([
        isJevReady ? evaluateInquiryWithJev(config, trimmed) : Promise.resolve(rankQaCardsLocally(trimmed)),
        buildCombinedVerbatimHits(trimmed),
      ]);
      const combined: QaEvaluationResult = {
        ...qaRes,
        verbatimHits: verbatimBundle.hits,
        autoRagMeta: verbatimBundle.autoRagMeta,
      };
      setResult(combined);
      if (autoRecordHistory) {
        recordResultToHistory(combined, false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '조회 중 오류가 발생했습니다.';
      onNotify('error', `${msg} (오프라인 로컬 매칭 및 내장 원문 결과를 대신 표시합니다)`);
      const fallback = rankQaCardsLocally(trimmed);
      const verbatimBundle = await buildCombinedVerbatimHits(trimmed).catch(() => ({
        hits: searchOfficialVerbatim(trimmed, 8),
        autoRagMeta: { used: false } as AutoRagSearchMeta,
      }));
      const combinedFallback: QaEvaluationResult = {
        ...fallback,
        verbatimHits: verbatimBundle.hits,
        autoRagMeta: verbatimBundle.autoRagMeta,
      };
      setResult(combinedFallback);
      if (autoRecordHistory) {
        recordResultToHistory(combinedFallback, false);
      }
    } finally {
      setLoading(false);
    }
  };

  const pinnedItems = useMemo(() => savedSearches.filter((i) => i.pinned), [savedSearches]);
  const recentItems = useMemo(() => savedSearches.filter((i) => !i.pinned), [savedSearches]);

  const currentResultSavedEntry = useMemo(() => {
    if (!result) return undefined;
    const key = normalizeQueryKey(result.query);
    return savedSearches.find((i) => normalizeQueryKey(i.query) === key);
  }, [result, savedSearches]);

  const isCurrentResultPinned = Boolean(currentResultSavedEntry?.pinned);

  const visibleSavedItems = useMemo(() => {
    const pool = historyTab === 'pinned' ? pinnedItems : recentItems;
    const kw = savedFilter.trim().toLowerCase();
    if (!kw) return pool;
    return pool.filter(
      (i) =>
        i.query.toLowerCase().includes(kw) ||
        i.memo.toLowerCase().includes(kw) ||
        i.topCardTitle.toLowerCase().includes(kw) ||
        i.topPdfRef.toLowerCase().includes(kw)
    );
  }, [historyTab, pinnedItems, recentItems, savedFilter]);

  const handleToggleSaveCurrent = () => {
    const trimmed = query.trim();
    if (!trimmed) {
      onNotify('info', '먼저 문의 내용을 입력하거나 검색해 주세요.');
      return;
    }
    if (detectPiiInQuery(trimmed).length > 0) {
      onNotify('error', '개인식별정보가 포함된 문의는 검색 저장함에 저장할 수 없습니다.');
      return;
    }

    const activeRes =
      result && normalizeQueryKey(result.query) === normalizeQueryKey(trimmed)
        ? result
        : rankQaCardsLocally(trimmed);
    if (!result || normalizeQueryKey(result.query) !== normalizeQueryKey(trimmed)) {
      setResult(activeRes);
    }

    const key = normalizeQueryKey(activeRes.query);
    const existing = savedSearches.find((i) => normalizeQueryKey(i.query) === key);
    if (existing?.pinned) {
      setSavedSearches((prev) => togglePinQaSearch(prev, existing.id));
      onNotify('info', '저장된 문의 고정을 해제했습니다.');
      return;
    }

    try {
      setSavedSearches((prev) => upsertQaSearchEntry(prev, activeRes, { pin: true }));
      setHistoryTab('pinned');
      setHistoryOpen(true);
      onNotify('success', '검색 결과를 [저장된 문의]에 고정했습니다.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '검색 저장에 실패했습니다.');
    }
  };

  const handleTogglePinItem = (item: SavedQaSearchItem) => {
    setSavedSearches((prev) => togglePinQaSearch(prev, item.id));
    onNotify(
      'info',
      item.pinned ? '북마크 고정을 해제했습니다.' : '자주 쓰는 문의로 고정 저장했습니다.'
    );
  };

  const handleSaveMemoItem = (id: string) => {
    try {
      setSavedSearches((prev) => updateQaSearchMemo(prev, id, draftMemo));
      setEditingMemoId(null);
      setDraftMemo('');
      onNotify('success', '문의 메모를 저장했습니다.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '메모 저장 실패');
    }
  };

  const handleRestoreSavedItem = (item: SavedQaSearchItem) => {
    setQuery(item.query);
    const rehydrated = rehydrateQaResult(item);
    setResult({
      ...rehydrated,
      verbatimHits: searchOfficialVerbatim(item.query, 8),
    });
    onNotify('info', '저장된 근거 판별 결과와 122쪽 원문 근거를 함께 불러왔습니다.');
  };

  const handleExportSaved = async () => {
    if (savedSearches.length === 0) {
      onNotify('info', '내보낼 저장 항목이 없습니다.');
      return;
    }
    try {
      const fileName = `전보문의_검색저장함_${getLocalDateString()}.json`;
      const bytes = new TextEncoder().encode(JSON.stringify(savedSearches, null, 2));
      const res = await saveFileLocally(fileName, bytes, 'application/json');
      onNotify(
        'success',
        res.savedInTauri ? `저장 완료: ${res.pathOrName}` : `다운로드 시작: ${res.pathOrName}`,
        res.savedInTauri
      );
    } catch (err) {
      onNotify('error', `검색 저장함 내보내기 실패: ${err instanceof Error ? err.message : '알 수 없는 오류'}`);
    }
  };

  const handleImportSaved = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = sanitizeImportedQaSearches(parsed);
        if (!res.valid) {
          onNotify('error', res.errorReason ?? '유효한 검색 저장함 JSON 파일이 아닙니다.');
          return;
        }
        setSavedSearches((prev) => {
          const map = new Map<string, SavedQaSearchItem>();
          for (const item of res.items) {
            map.set(normalizeQueryKey(item.query), item);
          }
          for (const item of prev) {
            const key = normalizeQueryKey(item.query);
            if (!map.has(key)) {
              map.set(key, item);
            } else if (item.pinned && !map.get(key)!.pinned) {
              map.set(key, { ...map.get(key)!, pinned: true });
            }
          }
          return Array.from(map.values()).sort((a, b) => {
            if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
            return b.savedAt.localeCompare(a.savedAt);
          });
        });
        setHistoryOpen(true);
        onNotify(
          'success',
          `[${file.name}]에서 ${res.items.length}건을 불러왔습니다.${
            res.rejectedCount > 0 ? ` (개인정보·형식 제외 ${res.rejectedCount}건)` : ''
          }`
        );
      } catch {
        onNotify('error', 'JSON 파일을 읽는 중 오류가 발생했습니다.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopyReply = async (cardTitle: string, pdfRef: string, directAnswer: string, checks: string[]) => {
    const text = `[2027학년도 전보 기준 안내 - ${cardTitle}]\n• 근거: ${pdfRef}\n• 안내 내용: ${directAnswer}\n• 추가 확인사항:\n${checks
      .map((c) => `  - ${c}`)
      .join('\n')}`;
    const ok = await copyToClipboard(text);
    onNotify(ok ? 'success' : 'error', ok ? 'PDF 근거 응대 문안을 복사했습니다.' : '복사에 실패했습니다.');
  };

  return (
    <div className="space-y-4">
      {/* Header Status Strip */}
      <div className="glass-card rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <BookCheck className="w-5 h-5 text-navy-900" />
            <h2 className="text-base font-extrabold text-navy-900">
              교원·교장 문의 PDF 근거 즉시조회
            </h2>
            <span
              className={`px-2 py-0.5 text-xs font-bold rounded border ${
                isJevReady
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-400'
                  : 'bg-slate-100 text-slate-700 border-slate-300'
              }`}
            >
              {isJevReady ? 'TypeSafe Jev 결정 모델 활성' : '오프라인 로컬 매칭 모드'}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            교사·교감·교장 문의 키워드를 입력하면 <strong>핵심 근거 카드 30종 + 공식 PDF 3종 전체(122쪽) 원문 + AutoRAG 확장 문서</strong>를 교차 검색하고 JEV로 판별해 원문 페이지를 그대로 펼쳐드립니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowAutoRagSettings((prev) => !prev)}
            className={`rl-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border rounded ${
              autoRagHealth?.ok
                ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                : autoRagConfig.enabled
                ? 'bg-amber-50 border-amber-400 text-amber-900'
                : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-navy-900'
            }`}
          >
            <Server className="w-4 h-4" />
            AutoRAG 원문 서버{' '}
            {autoRagHealth?.ok
              ? `(연결됨·${autoRagHealth.pageCount}쪽)`
              : autoRagConfig.enabled
              ? '(활성·미확인)'
              : '(선택)'}
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className="rl-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-slate-300 rounded bg-slate-50 hover:bg-slate-100 text-navy-900 shrink-0"
          >
            <Settings2 className="w-4 h-4" />
            Jev API 설정 {isJevReady ? '(연결됨)' : '(선택)'}
          </button>
        </div>
      </div>

      {/* Collapsible AutoRAG Sidecar Settings */}
      {showAutoRagSettings && (
        <div className="bg-white border border-teal-700/60 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-extrabold text-navy-900">
                AutoRAG 원문 검색 서버 연동 (내 PC 127.0.0.1 · HomeDroid 사설망)
              </h3>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                aria-label="AutoRAG 원문 서버 연동 사용"
                checked={autoRagConfig.enabled}
                onChange={(e) => {
                  const checked = e.target.checked;
                  const next = { ...autoRagConfig, enabled: checked };
                  setAutoRagConfig(next);
                  saveAutoRagConfig(next);
                }}
              />
              AutoRAG 서버 함께 검색
            </label>
          </div>

          <p className="text-xs text-slate-600 korean-prose">
            <code>autorag_sidecar/server.py</code>를 실행해 <code>docs/</code> 폴더에 공문·법령 PDF를 추가하면 내장 122쪽 원문과 함께 검색·JEV 판별 후 페이지 원문을 그대로 조회할 수 있습니다. (서버가 꺼져 있어도 내장 PDF 122쪽 원문 검색은 항상 동작합니다.)
          </p>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs items-end">
            <div className="md:col-span-6 min-w-0">
              <label className="block font-bold text-slate-700 mb-1">
                AutoRAG 서버 주소 (로컬 127.0.0.1 · LAN 192.168.x.x / 10.x.x.x / homedroid)
              </label>
              <input
                type="text"
                aria-label="AutoRAG 서버 주소"
                value={autoRagUrlDraft}
                onChange={(e) => setAutoRagUrlDraft(e.target.value)}
                placeholder="http://127.0.0.1:8765"
                className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono text-xs"
              />
            </div>
            <div className="md:col-span-6 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoRagUrlDraft('http://127.0.0.1:8765')}
                className="px-2.5 py-1.5 font-bold bg-slate-100 border border-slate-300 text-slate-800 rounded hover:bg-slate-200"
              >
                내 PC (127.0.0.1:8765)
              </button>
              <button
                type="button"
                onClick={() => setAutoRagUrlDraft('http://192.168.0.100:8765')}
                className="px-2.5 py-1.5 font-bold bg-slate-100 border border-slate-300 text-slate-800 rounded hover:bg-slate-200"
              >
                HomeDroid LAN 예시
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="text-xs text-slate-600">
              허용 호스트: <code>localhost</code>, <code>127.0.0.1</code>, <code>192.168.*</code>, <code>10.*</code>, <code>172.16~31.*</code>, <code>homedroid*</code>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleTestAutoRag(false)}
                disabled={autoRagBusy}
                className="rl-press inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-white border border-teal-700 text-teal-800 hover:bg-teal-50 rounded disabled:opacity-50"
              >
                {autoRagBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                연결 테스트
              </button>
              <button
                type="button"
                onClick={() => void handleTestAutoRag(true)}
                disabled={autoRagBusy}
                className="rl-press inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-white border border-slate-300 text-navy-900 hover:bg-slate-100 rounded disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                문서 재색인
              </button>
              <button
                type="button"
                onClick={() => handleSaveAutoRag()}
                className="rl-press px-3.5 py-1.5 text-xs font-bold bg-navy-900 hover:bg-navy-800 text-white rounded"
              >
                설정 저장
              </button>
            </div>
          </div>

          {autoRagBanner && (
            <div className="text-xs font-bold text-teal-900 bg-emerald-50 border border-emerald-300 px-3 py-2 rounded">
              {autoRagBanner}
            </div>
          )}
        </div>
      )}

      {/* Pending Local JEV_Key1.txt Consent Banner (S-02) */}
      {pendingConsentKey && !config.apiKey && (
        <div className="bg-amber-50 border border-amber-400 rounded p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5 text-amber-950">
            <div className="font-extrabold flex items-center gap-1.5">
              <FileKey2 className="w-4 h-4 text-amber-700 shrink-0" />
              실행 폴더에서 로컬 JEV_Key1.txt 파일이 감지되었습니다.
            </div>
            <p className="text-amber-900">
              허용 시 비식별 질의가 TypeSafe Jev 외부 API({draftEndpoint})로 전송됩니다. 오프라인 로컬 매칭만 사용하려면 [무시]를 누르세요.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPendingConsentKey(null)}
              className="px-2.5 py-1.5 font-bold bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 rounded"
            >
              무시(오프라인 유지)
            </button>
            <button
              type="button"
              onClick={handleAcceptLocalKeyConsent}
              className="px-3 py-1.5 font-bold bg-navy-900 hover:bg-navy-800 text-white rounded"
            >
              동의 및 Jev 활성화
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Jev API Settings */}
      {showSettings && (
        <div className="bg-white border border-navy-700 rounded p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-navy-900" />
              <h3 className="text-sm font-extrabold text-navy-900">
                TypeSafe Jev 결정 모델 연동 설정 (PC 로컬 전용 저장)
              </h3>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                aria-label="Jev 결정 모델 사용"
                checked={draftEnabled}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setDraftEnabled(checked);
                  const next = { ...config, enabled: checked };
                  onChangeConfig(next);
                  saveJevConfig(next);
                }}
              />
              Jev 결정 모델 사용
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
            <div className="md:col-span-5 min-w-0">
              <label className="block font-bold text-slate-700 mb-1">TypeSafe API Key (비밀번호 숨김)</label>
              <input
                type="password"
                aria-label="TypeSafe API Key"
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="api_... (브라우저/PC 로컬에만 저장)"
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono text-xs"
              />
            </div>
            <div className="md:col-span-4 min-w-0">
              <label className="block font-bold text-slate-700 mb-1">API 엔드포인트</label>
              <input
                type="text"
                aria-label="API 엔드포인트"
                value={draftEndpoint}
                onChange={(e) => setDraftEndpoint(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono text-xs"
              />
            </div>
            <div className="md:col-span-3 min-w-0">
              <label className="block font-bold text-slate-700 mb-1">모델명</label>
              <input
                type="text"
                aria-label="모델명"
                value={draftModel}
                onChange={(e) => setDraftModel(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {isTauriEnvironment() && (
                <button
                  type="button"
                  onClick={() => void handleLoadLocalKeyFile()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-slate-100 border border-slate-300 hover:bg-slate-200 text-slate-800 rounded"
                >
                  <FileKey2 className="w-3.5 h-3.5 text-navy-900" />
                  로컬 JEV_Key1.txt 불러오기
                </button>
              )}
              <label className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded cursor-pointer">
                <FolderSearch className="w-3.5 h-3.5 text-navy-900" />
                키 파일(.txt) 선택
                <input type="file" accept=".txt" onChange={handleFileKeyUpload} className="hidden" />
              </label>
              {confirmClearKey ? (
                <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-300 rounded px-2 py-1 text-xs">
                  <span className="font-bold text-rose-900">키를 삭제할까요?</span>
                  <button
                    type="button"
                    onClick={handleClearKey}
                    className="px-2 py-0.5 font-bold bg-rose-700 text-white rounded hover:bg-rose-800"
                  >
                    삭제 확인
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearKey(false)}
                    className="px-2 py-0.5 font-medium bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-100"
                  >
                    취소
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearKey(true)}
                  disabled={!draftKey && !config.apiKey}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-rose-50 border border-rose-300 hover:bg-rose-100 text-rose-800 rounded disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  키 삭제
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleTestConnection()}
                disabled={testingConn}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-white border border-navy-800 hover:bg-blue-50 text-navy-900 rounded disabled:opacity-50"
              >
                {testingConn && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                연결 테스트
              </button>
              <button
                type="button"
                onClick={handleSaveSettings}
                className="px-3.5 py-1.5 text-xs font-bold bg-navy-900 hover:bg-navy-800 text-white rounded"
              >
                설정 저장
              </button>
            </div>
          </div>

          {connBanner && (
            <div className="text-xs font-bold text-busan-700 bg-blue-50 border border-blue-200 px-3 py-2 rounded">
              {connBanner}
            </div>
          )}
        </div>
      )}

      {/* Privacy Notice */}
      <div className="bg-emerald-50 border border-emerald-300 rounded px-4 py-2 text-xs text-emerald-950 flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
        <span>
          <strong>비식별 보안 원칙:</strong> 교사 성명·주민번호·연락처·학교 실명은 입력하지 마시고, 일반화된 상황(예: &quot;라급지 보건교사 2년차&quot;)만 조회하세요. 개인식별번호 감지 시 외부 전송이 자동 차단됩니다.
        </span>
      </div>

      {/* Query Input Card */}
      <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-2.5" />
            <input
              type="text"
              aria-label="교원·교장 문의 키워드 입력"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void runSearch(query);
                }
              }}
              placeholder="예: 스쿨버스 업무 담당 교사 가산점이 부장교사랑 중복되나요? / 과원으로 갔는데 육아휴직 합산되나요?"
              className="w-full pl-10 pr-4 py-2 text-[13px] bg-white/85 border border-slate-300/80 rounded-full focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void runSearch(query)}
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-navy-900 hover:bg-navy-800 text-white text-xs font-bold rounded shrink-0 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              {loading ? 'PDF 근거 판별 중...' : '근거 즉시조회'}
            </button>
            <button
              type="button"
              onClick={handleToggleSaveCurrent}
              disabled={!query.trim() || loading}
              className={`inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-bold rounded border shrink-0 disabled:opacity-45 ${
                isCurrentResultPinned
                  ? 'bg-amber-100 border-amber-500 text-amber-950 hover:bg-amber-200'
                  : 'bg-white border-slate-300 text-navy-900 hover:bg-slate-100'
              }`}
              title="현재 문의와 근거 결과를 검색 저장함에 고정/해제"
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  isCurrentResultPinned ? 'fill-amber-500 text-amber-600' : 'text-navy-900'
                }`}
              />
              {isCurrentResultPinned ? '저장됨' : '검색 저장'}
            </button>
          </div>
        </div>

        {piiFindings.length > 0 && (
          <div className="bg-rose-50 border border-rose-400 text-rose-900 px-3 py-2 rounded text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
            <span>
              감지된 개인정보({piiFindings.join(', ')})를 제거해야 Jev API로 조회할 수 있습니다.
            </span>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setQuery(q);
                void runSearch(q);
              }}
              className="sample-chip px-3 py-1.5 text-xs font-semibold bg-slate-50 hover:bg-blue-50 border border-slate-300 hover:border-busan-500 text-slate-700 rounded text-left"
            >
              + {q}
            </button>
          ))}
        </div>

        <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold text-navy-900 inline-flex items-center gap-1.5">
            <BookOpenText className="w-4 h-4 text-teal-700" />
            공식 PDF 3종 원문 책자 바로 펼치기 (122쪽 전체 수록):
          </span>
          {OFFICIAL_PDF_DOCS.map((doc) => (
            <button
              key={doc.docId}
              type="button"
              onClick={() => openBuiltInPdfPage(doc.docId, 1, [])}
              className="rl-press inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-white border border-slate-300 hover:border-teal-600 text-teal-800 rounded-full"
            >
              <FileText className="w-3.5 h-3.5" />
              {doc.shortTitle} ({doc.totalPages}쪽)
            </button>
          ))}
        </div>
      </div>

      {/* Saved Searches & Recent History Card */}
      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="px-4 py-2.5 bg-white/45 border-b border-slate-300/60 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Bookmark className="w-4 h-4 text-navy-900 shrink-0" />
            <span className="text-xs font-extrabold text-navy-900">검색 저장함 · 최근 조회 기록</span>
            <div className="inline-flex flex-wrap rounded border border-slate-300 bg-white overflow-hidden max-w-full">
              <button
                type="button"
                onClick={() => {
                  setHistoryTab('pinned');
                  setHistoryOpen(true);
                }}
                className={`px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1 ${
                  historyTab === 'pinned'
                    ? 'bg-navy-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Star className="w-3 h-3" />
                저장된 문의 ({pinnedItems.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setHistoryTab('recent');
                  setHistoryOpen(true);
                }}
                className={`px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1 border-l border-slate-300 ${
                  historyTab === 'recent'
                    ? 'bg-navy-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Clock className="w-3 h-3" />
                최근 기록 ({recentItems.length})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                aria-label="최근 조회 자동기록"
                checked={autoRecordHistory}
                onChange={(e) => setAutoRecordHistory(e.target.checked)}
              />
              자동기록
            </label>
            <button
              type="button"
              onClick={() => setHistoryOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded"
            >
              {historyOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {historyOpen ? '접기' : '펼치기'}
            </button>
          </div>
        </div>

        {historyOpen && (
          <div className="p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                aria-label="저장된 검색 필터"
                value={savedFilter}
                onChange={(e) => setSavedFilter(e.target.value)}
                placeholder="저장된 질문·메모·근거조항 검색..."
                className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-busan-600"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleExportSaved()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded"
                >
                  <Download className="w-3.5 h-3.5 text-navy-900" />
                  목록 백업
                </button>
                <label className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-navy-900" />
                  가져오기
                  <input type="file" accept=".json" onChange={handleImportSaved} className="hidden" />
                </label>
                {historyTab === 'recent' && recentItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSavedSearches((prev) => clearUnpinnedQaHistory(prev));
                      onNotify('info', '고정되지 않은 최근 조회 기록을 비웠습니다.');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-rose-50 border border-rose-300 hover:bg-rose-100 text-rose-800 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    최근기록 비우기
                  </button>
                )}
              </div>
            </div>

            {visibleSavedItems.length === 0 ? (
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded px-3 py-4 text-center">
                {historyTab === 'pinned'
                  ? '저장된 문의가 없습니다. 조회 후 [검색 저장] 또는 별표(☆)를 눌러 자주 받는 문의를 고정해 두세요.'
                  : '최근 조회 기록이 없습니다. 문의를 조회하면 비식별 이력이 이곳에 자동 저장됩니다.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded max-h-[260px] overflow-y-auto">
                {visibleSavedItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 hover:bg-slate-50 flex flex-col gap-1.5 text-xs"
                  >
                    <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => handleTogglePinItem(item)}
                          aria-label={item.pinned ? '저장 고정 해제' : '저장된 문의로 고정'}
                          className="mt-0.5 shrink-0 text-amber-500 hover:text-amber-600"
                          title={item.pinned ? '고정 해제' : '저장된 문의로 고정'}
                        >
                          <Star
                            className={`w-4 h-4 ${
                              item.pinned ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
                            }`}
                          />
                        </button>
                        <div className="min-w-0 flex-1 space-y-1">
                          <button
                            type="button"
                            onClick={() => handleRestoreSavedItem(item)}
                            className="text-left font-bold text-navy-900 hover:text-busan-700 hover:underline korean-prose block"
                            title="클릭하여 저장 당시 근거 카드 즉시 불러오기"
                          >
                            {item.query}
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                            <span
                              className={`px-1.5 py-0.5 rounded font-bold border ${
                                item.answerStatus === 'clear_rule'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : item.answerStatus === 'need_condition_check'
                                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                                  : 'bg-rose-50 text-rose-800 border-rose-300'
                              }`}
                            >
                              {item.answerStatus === 'clear_rule'
                                ? '즉시응대'
                                : item.answerStatus === 'need_condition_check'
                                ? '조건확인'
                                : '범위외'}
                            </span>
                            <span className="font-mono bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-slate-700">
                              {item.topPdfRef}
                            </span>
                            <span className="text-slate-700 font-medium break-keep">
                              {item.topCardTitle}
                            </span>
                            <span className="text-slate-500 tabular-nums">· {item.savedAt}</span>
                          </div>
                          {item.memo && editingMemoId !== item.id && (
                            <div className="text-[11px] bg-amber-50/80 border border-amber-200 text-amber-950 px-2 py-1 rounded korean-prose">
                              <strong>메모:</strong> {item.memo}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setQuery(item.query);
                            void runSearch(item.query);
                          }}
                          className="px-2 py-1 text-[11px] font-bold bg-white border border-slate-300 hover:bg-blue-50 text-navy-900 rounded inline-flex items-center gap-1"
                          title="현재 설정(Jev/로컬)으로 다시 실시간 조회"
                        >
                          <RotateCw className="w-3 h-3" />
                          재조회
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingMemoId === item.id) {
                              setEditingMemoId(null);
                              setDraftMemo('');
                            } else {
                              setEditingMemoId(item.id);
                              setDraftMemo(item.memo);
                            }
                          }}
                          className="p-1 text-slate-600 hover:text-navy-900 hover:bg-slate-100 rounded border border-transparent hover:border-slate-300"
                          aria-label="문의 메모 편집"
                          title="메모 추가/수정"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSavedSearches((prev) => removeQaSearch(prev, item.id));
                            onNotify('info', '저장 항목을 삭제했습니다.');
                          }}
                          className="p-1 text-rose-700 hover:bg-rose-50 rounded border border-transparent hover:border-rose-300"
                          aria-label="저장 항목 삭제"
                          title="삭제"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {editingMemoId === item.id && (
                      <div className="flex items-center gap-1.5 pl-6">
                        <input
                          type="text"
                          aria-label="문의 메모 입력"
                          value={draftMemo}
                          onChange={(e) => setDraftMemo(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveMemoItem(item.id);
                          }}
                          placeholder="비식별 메모 입력 (예: 서부 초등 교감단 질의 빈출)..."
                          className="flex-1 px-2 py-1 text-xs border border-slate-300 rounded"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveMemoItem(item.id)}
                          className="px-2.5 py-1 text-xs font-bold bg-navy-900 text-white rounded hover:bg-navy-800"
                        >
                          저장
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMemoId(null);
                            setDraftMemo('');
                          }}
                          className="px-2 py-1 text-xs font-medium bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-100"
                        >
                          취소
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Results Area */}
      {result && (() => {
        const extendedHits: ExtendedEvidenceHit[] = result.extendedHits ?? [];
        const topCardScore = result.matches[0]?.score ?? 0;
        const prioritizeExtended =
          extendedHits.length > 0 && extendedHits[0].score > topCardScore;

        const renderExtendedSection = () =>
          extendedHits.length === 0 ? null : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h3 className="text-xs font-extrabold text-navy-900">
                  내장 2027 조문·서식·별표1~8·법령·실무사서류 교차검색 결과 ({extendedHits.length}건 · 오프라인 통합DB)
                </h3>
                <span className="text-[11px] text-slate-600">
                  핵심 Q&amp;A 30종 외 세부 조문·서식·학교별 별표1~8 원문 연동
                </span>
              </div>
              {extendedHits.map((hit, idx) => (
                <div
                  key={hit.id}
                  className={`glass-card glass-card-hover rounded-3xl p-4 sm:p-5 space-y-2.5 ${
                    prioritizeExtended && idx === 0
                      ? 'border-l-4 border-l-teal-600'
                      : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-navy-900 text-white text-xs font-bold tabular-nums">
                        일치도 {Math.round(hit.score * 100)}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-400 text-emerald-900 text-xs font-bold">
                        {hit.kindLabel}
                      </span>
                      <span className="text-[11px] font-mono bg-slate-100 border border-slate-300 px-2 py-0.5 rounded text-slate-800">
                        {hit.pdfRef}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyReply(
                            hit.title,
                            hit.pdfRef,
                            hit.summary,
                            hit.details
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded"
                      >
                        <ClipboardCopy className="w-3.5 h-3.5 text-navy-900" />
                        근거 문안 복사
                      </button>
                      {TAB_LABELS[hit.relatedTab] && (
                        <button
                          type="button"
                          onClick={() => onNavigateTab(hit.relatedTab)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-blue-50 border border-blue-300 hover:bg-blue-100 text-busan-700 rounded"
                        >
                          {TAB_LABELS[hit.relatedTab]}
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <h4 className="text-sm font-extrabold text-navy-900">{hit.title}</h4>
                  <div className="bg-blue-50/70 border border-blue-200 rounded p-3 text-[13px] font-bold text-slate-900 korean-prose whitespace-pre-line">
                    {hit.summary}
                  </div>
                  <ul className="space-y-1">
                    {hit.details.map((dt, dIdx) => (
                      <li
                        key={dIdx}
                        className="text-xs text-slate-800 korean-prose flex items-start gap-1.5"
                      >
                        <span className="text-busan-700 font-bold">▪</span>
                        <span className="whitespace-pre-line">{dt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          );

        return (
        <div className="space-y-4">
          {/* Verdict Banner */}
          <div
            className={`border rounded p-4 flex flex-wrap items-center justify-between gap-3 ${
              result.answerStatus === 'clear_rule'
                ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                : result.answerStatus === 'need_condition_check'
                ? 'bg-amber-50 border-amber-500 text-amber-950'
                : 'bg-rose-50 border-rose-500 text-rose-950'
            }`}
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 font-extrabold text-sm">
                {result.answerStatus === 'clear_rule' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                ) : result.answerStatus === 'need_condition_check' ? (
                  <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-700 shrink-0" />
                )}
                <span>
                  {result.answerStatus === 'clear_rule'
                    ? '판정: 공식 PDF 3종에 명확한 근거가 있습니다 (즉시 응대 가능)'
                    : result.answerStatus === 'need_condition_check'
                    ? '판정: 상대방의 세부 조건 확인 후 답변이 필요합니다'
                    : '판정: PDF 3종 명시 범위 외 사안일 가능성이 높습니다 (장학사·교육장 결재 확인)'}
                </span>
              </div>
              <div className="text-xs opacity-85 flex flex-wrap gap-3 tabular-nums">
                <span>
                  판별 방식: <strong>{result.mode === 'jev' ? `TypeSafe Jev (${result.modelName ?? 'jev'})` : '오프라인 로컬 통합검색'}</strong>
                </span>
                <span>확신도: <strong>{Math.round(result.statusConfidence * 100)}%</strong></span>
                <span>응답시간: <strong>{result.latencyMs}ms</strong></span>
                {typeof result.inputTokens === 'number' && result.inputTokens > 0 && (
                  <span>토큰: {result.inputTokens}</span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleSaveCurrent}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded border shrink-0 ${
                  isCurrentResultPinned
                    ? 'bg-amber-100 border-amber-500 text-amber-950 hover:bg-amber-200'
                    : 'bg-white border-slate-300 text-navy-900 hover:bg-slate-100'
                }`}
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    isCurrentResultPinned ? 'fill-amber-500 text-amber-600' : 'text-navy-900'
                  }`}
                />
                {isCurrentResultPinned ? '북마크 저장됨' : '이 검색 결과 저장'}
              </button>
              {result.suggestedTab !== 'none' && TAB_LABELS[result.suggestedTab] && (
                <button
                  type="button"
                  onClick={() => onNavigateTab(result.suggestedTab as TabId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-navy-900 hover:bg-navy-800 text-white text-xs font-bold rounded shrink-0"
                >
                  {TAB_LABELS[result.suggestedTab]} 열기
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {result.verbatimHits && result.verbatimHits.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-navy-900">
                  <BookOpenText className="w-4 h-4 text-teal-700" />
                  <span>
                    공식 PDF · AutoRAG 원문 그대로 근거 ({result.verbatimHits.length}쪽 발췌)
                  </span>
                  {result.autoRagMeta?.used && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-[11px] font-bold">
                      AutoRAG 연동 ({result.autoRagMeta.engine}) · 추가탐색 {result.autoRagMeta.hitCount ?? 0}건
                    </span>
                  )}
                </div>
                {result.autoRagMeta?.error && (
                  <span className="text-[11px] font-semibold text-amber-800">
                    AutoRAG 서버 미응답 — 내장 122쪽 PDF 원문으로 표시됨
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {result.verbatimHits.map((hit) => (
                  <div
                    key={hit.id}
                    className="glass-card glass-card-hover rounded-3xl p-4 space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-200 pb-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              hit.sourceType === 'autorag'
                                ? 'bg-teal-50 border-teal-400 text-teal-900'
                                : 'bg-navy-900 border-navy-900 text-white'
                            }`}
                          >
                            {hit.sourceType === 'autorag' ? 'AutoRAG 원문' : '공식 PDF 원문'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-300 text-xs font-extrabold text-navy-900 tabular-nums">
                            {hit.shortTitle} · {hit.page}/{hit.totalPages}쪽
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[11px] font-extrabold text-amber-950 tabular-nums">
                          {typeof hit.jevScore === 'number'
                            ? `JEV 근거 ${Math.round(hit.jevScore * 100)}%`
                            : `원문 일치 ${Math.round(hit.score * 100)}%`}
                        </span>
                      </div>

                      <div className="text-xs font-extrabold text-busan-700 break-keep">
                        [{hit.sectionHint}]
                      </div>

                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs text-slate-800 korean-prose whitespace-pre-line max-h-40 overflow-y-auto">
                        {highlightVerbatimSegments(hit.excerpt, hit.matchedTerms).map(
                          (seg, sIdx) =>
                            seg.highlighted ? (
                              <mark
                                key={sIdx}
                                className="bg-amber-200/80 text-slate-950 px-0.5 rounded font-bold"
                              >
                                {seg.text}
                              </mark>
                            ) : (
                              <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                            )
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-slate-600 truncate">
                        {hit.docTitle}
                      </span>
                      <button
                        type="button"
                        onClick={() => openVerbatimHit(hit)}
                        className="rl-press shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-extrabold bg-teal-700 hover:bg-teal-800 text-white shadow-sm"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        원문 그대로 보기 ({hit.page}쪽)
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {prioritizeExtended && renderExtendedSection()}

          {/* Evidence Cards */}
          <div className="space-y-3">
            {result.matches.map(({ card, score }, idx) => (
              <div
                key={card.id}
                className={`glass-card glass-card-hover rounded-3xl p-4 sm:p-5 space-y-2.5 ${
                  !prioritizeExtended && idx === 0 ? 'border-l-4 border-l-navy-900' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-navy-900 text-white text-xs font-bold tabular-nums">
                      일치도 {Math.round(score * 100)}%
                    </span>
                    <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-300 text-busan-700 text-xs font-bold">
                      {card.category}
                    </span>
                    <span className="text-[11px] font-mono bg-slate-100 border border-slate-300 px-2 py-0.5 rounded text-slate-800">
                      {card.pdfRef}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFocusMatchIdx(idx)}
                      className="rl-press inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-white border border-slate-300 hover:border-teal-600 text-teal-800 rounded"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      크게 읽기
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyReply(card.title, card.pdfRef, card.directAnswer, card.followUpChecks)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5 text-navy-900" />
                      응대 문안 복사
                    </button>
                    {card.relatedTab && TAB_LABELS[card.relatedTab] && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab(card.relatedTab!)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-blue-50 border border-blue-300 hover:bg-blue-100 text-busan-700 rounded"
                      >
                        {TAB_LABELS[card.relatedTab]}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <h4 className="text-sm font-extrabold text-navy-900">{card.title}</h4>

                <div className="bg-blue-50/70 border border-blue-200 rounded p-3 text-[13px] font-bold text-slate-900 korean-prose whitespace-pre-line">
                  [즉시 응대 핵심] {card.directAnswer}
                </div>

                <div className="bg-[#f8fafc] border border-slate-200 rounded p-2.5 text-xs text-slate-700 korean-prose whitespace-pre-line">
                  <strong className="text-navy-900">PDF 원문 근거: </strong>
                  {card.verbatimBasis}
                </div>

                <div className="pt-1">
                  <div className="text-xs font-bold text-slate-700 mb-1">상대방에게 되물을 확인 조건:</div>
                  <ul className="space-y-1">
                    {card.followUpChecks.map((chk, i) => (
                      <li key={i} className="text-xs text-slate-800 korean-prose flex items-start gap-1.5">
                        <span className="text-busan-700 font-bold">▪</span>
                        <span>{chk}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>

          {!prioritizeExtended && renderExtendedSection()}
        </div>
        );
      })()}

      {result && focusMatchIdx !== null && result.matches[focusMatchIdx] && (() => {
        const focusMatch = result.matches[focusMatchIdx];
        const card = focusMatch.card;
        return (
          <FocusDetailSheet
            open={true}
            onClose={() => setFocusMatchIdx(null)}
            itemKey={card.id}
            title={card.title}
            subtitle={`근거 출처: ${card.pdfRef}`}
            currentIndex={focusMatchIdx}
            totalCount={result.matches.length}
            onPrev={focusMatchIdx > 0 ? () => setFocusMatchIdx(focusMatchIdx - 1) : undefined}
            onNext={
              focusMatchIdx < result.matches.length - 1
                ? () => setFocusMatchIdx(focusMatchIdx + 1)
                : undefined
            }
            prevLabel="이전 근거"
            nextLabel="다음 근거"
            badge={
              <>
                <span className="px-2.5 py-0.5 rounded-full bg-navy-900 text-white text-xs font-bold tabular-nums">
                  일치도 {Math.round(focusMatch.score * 100)}%
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-300 text-busan-700 text-xs font-bold">
                  {card.category}
                </span>
              </>
            }
            footerActions={
              <>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyReply(card.title, card.pdfRef, card.directAnswer, card.followUpChecks)
                  }
                  className="rl-press inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold bg-white border border-slate-300 text-navy-900 rounded-full hover:bg-slate-50"
                >
                  <ClipboardCopy className="w-4 h-4" />
                  응대 문안 복사
                </button>
                {card.relatedTab && TAB_LABELS[card.relatedTab] && (
                  <button
                    type="button"
                    onClick={() => {
                      setFocusMatchIdx(null);
                      onNavigateTab(card.relatedTab!);
                    }}
                    className="rl-press inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold bg-navy-900 text-white rounded-full hover:bg-navy-800"
                  >
                    {TAB_LABELS[card.relatedTab]} 열기
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </>
            }
          >
            <div className="max-w-[66ch] space-y-5">
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 sm:p-5 font-bold text-navy-900 korean-prose whitespace-pre-line">
                <div className="text-xs font-extrabold uppercase tracking-wide text-busan-700 mb-1">
                  즉시 응대 핵심
                </div>
                {card.directAnswer}
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 korean-prose whitespace-pre-line text-slate-800">
                <div className="text-xs font-extrabold text-navy-900 mb-1.5">PDF 원문 근거</div>
                {card.verbatimBasis}
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-2">
                <h4 className="font-extrabold text-navy-900">상대방에게 되물을 추가 확인사항</h4>
                <ul className="space-y-2">
                  {card.followUpChecks.map((chk, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 korean-prose"
                    >
                      <span className="font-extrabold text-busan-700 tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span>{chk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </FocusDetailSheet>
        );
      })()}
      {verbatimViewer && (
        <FocusDetailSheet
          open={true}
          onClose={() => setVerbatimViewer(null)}
          itemKey={`${verbatimViewer.docId}_p${verbatimViewer.page}`}
          title={verbatimViewer.docTitle}
          subtitle={`${verbatimViewer.sectionHint} · ${verbatimViewer.page}쪽 / 전체 ${verbatimViewer.totalPages}쪽`}
          currentIndex={verbatimViewer.page - 1}
          totalCount={verbatimViewer.totalPages}
          onPrev={
            verbatimViewer.page > 1
              ? () =>
                  void handleLoadVerbatimPage(
                    verbatimViewer.sourceType,
                    verbatimViewer.docId,
                    verbatimViewer.page - 1,
                    verbatimViewer.highlightTerms
                  )
              : undefined
          }
          onNext={
            verbatimViewer.page < verbatimViewer.totalPages
              ? () =>
                  void handleLoadVerbatimPage(
                    verbatimViewer.sourceType,
                    verbatimViewer.docId,
                    verbatimViewer.page + 1,
                    verbatimViewer.highlightTerms
                  )
              : undefined
          }
          prevLabel="이전 쪽"
          nextLabel="다음 쪽"
          badge={
            <>
              <span className="px-2.5 py-0.5 rounded-full bg-navy-900 text-white text-xs font-bold">
                {verbatimViewer.sourceType === 'autorag' ? 'AutoRAG 원문' : '내장 공식 PDF'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-teal-600/15 text-teal-800 border border-teal-500/30 text-xs font-extrabold tabular-nums">
                {verbatimViewer.shortTitle} p.{verbatimViewer.page}
              </span>
            </>
          }
          footerActions={
            <div className="flex flex-wrap items-center gap-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = Math.max(
                    1,
                    Math.min(verbatimViewer.totalPages, Math.round(Number(jumpPageInput) || 1))
                  );
                  void handleLoadVerbatimPage(
                    verbatimViewer.sourceType,
                    verbatimViewer.docId,
                    parsed,
                    verbatimViewer.highlightTerms
                  );
                }}
                className="inline-flex items-center gap-1.5"
              >
                <span className="text-xs font-bold text-slate-600">쪽 이동:</span>
                <input
                  type="number"
                  aria-label="이동할 PDF 쪽 번호"
                  min={1}
                  max={verbatimViewer.totalPages}
                  value={jumpPageInput}
                  onChange={(e) => setJumpPageInput(e.target.value)}
                  className="w-16 px-2 py-1 text-xs font-bold text-center border border-slate-300 rounded-lg tabular-nums"
                />
                <button
                  type="submit"
                  className="rl-press px-2.5 py-1 text-xs font-bold bg-white border border-slate-300 rounded-full hover:bg-slate-50 text-navy-900"
                >
                  이동
                </button>
              </form>
              <button
                type="button"
                onClick={() => {
                  void copyToClipboard(
                    `[${verbatimViewer.docTitle} ${verbatimViewer.page}쪽]\n${verbatimViewer.text}`
                  ).then((ok) =>
                    onNotify(
                      ok ? 'success' : 'error',
                      ok ? `${verbatimViewer.page}쪽 원문 전체를 복사했습니다.` : '복사에 실패했습니다.'
                    )
                  );
                }}
                className="rl-press inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-white border border-slate-300 rounded-full text-navy-900 hover:bg-slate-50"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                이 쪽 원문 복사
              </button>
            </div>
          }
        >
          {verbatimViewer.loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-slate-600 font-bold">
              <Loader2 className="w-5 h-5 animate-spin" />
              원문 페이지를 불러오는 중입니다...
            </div>
          ) : (
            <div className="max-w-[68ch] space-y-4">
              {verbatimViewer.highlightTerms.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                  <span className="font-bold text-navy-900">강조 키워드:</span>
                  {verbatimViewer.highlightTerms.slice(0, 8).map((tm) => (
                    <span
                      key={tm}
                      className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-950 font-bold"
                    >
                      {tm}
                    </span>
                  ))}
                </div>
              )}

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 sm:p-6 reader-prose whitespace-pre-line font-normal">
                {highlightVerbatimSegments(
                  verbatimViewer.text,
                  verbatimViewer.highlightTerms
                ).map((seg, idx) =>
                  seg.highlighted ? (
                    <mark
                      key={idx}
                      className="bg-amber-200/85 text-slate-950 px-1 py-0.5 rounded font-bold"
                    >
                      {seg.text}
                    </mark>
                  ) : (
                    <React.Fragment key={idx}>{seg.text}</React.Fragment>
                  )
                )}
              </div>
            </div>
          )}
        </FocusDetailSheet>
      )}
    </div>
  );
};
