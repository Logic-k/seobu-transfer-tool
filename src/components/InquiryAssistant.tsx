import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookCheck,
  CheckCircle2,
  ClipboardCopy,
  FileKey2,
  FolderSearch,
  KeyRound,
  Loader2,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { JevConfig, TabId } from '../types/transfer';
import {
  detectLocalJevKeyFile,
  detectPiiInQuery,
  evaluateInquiryWithJev,
  parseJevKeyText,
  QaEvaluationResult,
  rankQaCardsLocally,
  saveJevConfig,
  testJevConnection,
} from '../utils/jevClient';
import { copyToClipboard, isTauriEnvironment } from '../utils/nativeBridge';

interface InquiryAssistantProps {
  config: JevConfig;
  onChangeConfig: (next: JevConfig) => void;
  onNavigateTab: (tab: TabId) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const SAMPLE_QUESTIONS = [
  '급지가 올라간 학교에 작년부터 있던 선생님은 어느 급지를 적용하나요?',
  '교원이 스쿨버스 업무를 맡으면 가산점이 있나요? 부장교사 중복도 되나요?',
  '과원으로 타교 이동했는데 육아휴직 6개월 합산해서 내년 3월에 전보할 수 있나요?',
  '방과후 업무 담당 교사 가산점이 2027학년도에도 인정되나요?',
  '영양교사 표창과 노부모 봉양 우대 점수는 초등과 다른가요?',
  '전보내신서 표지 색깔과 지원청 제출용 날인 기준을 알려주세요.',
];

const TAB_LABELS: Partial<Record<TabId, string>> = {
  calculator: '무기명 전보 시뮬레이터',
  regulations: '법령·기준·급지 조회',
  auditor: '서류 오류 자동검토기',
  forms: '서식·NEIS·일정 안내',
};

export const InquiryAssistant: React.FC<InquiryAssistantProps> = ({
  config,
  onChangeConfig,
  onNavigateTab,
  onNotify,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [draftKey, setDraftKey] = useState(config.apiKey);
  const [draftEndpoint, setDraftEndpoint] = useState(config.endpoint);
  const [draftModel, setDraftModel] = useState(config.model);
  const [testingConn, setTestingConn] = useState(false);
  const [connBanner, setConnBanner] = useState<string>('');

  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<QaEvaluationResult | null>(null);

  // Tauri 환경에서 실행 시 동일/상위 폴더의 JEV_Key1.txt 자동 감지 (키가 아직 미설정된 경우)
  useEffect(() => {
    let active = true;
    if (!config.apiKey && isTauriEnvironment()) {
      void detectLocalJevKeyFile().then((detected) => {
        if (!active || !detected) return;
        const next: JevConfig = {
          ...config,
          enabled: true,
          apiKey: detected,
        };
        onChangeConfig(next);
        saveJevConfig(next);
        setDraftKey(detected);
        onNotify('info', '로컬 JEV_Key1.txt를 안전하게 불러와 TypeSafe Jev 결정 모델을 활성화했습니다.');
      });
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setDraftKey(config.apiKey);
    setDraftEndpoint(config.endpoint);
    setDraftModel(config.model);
  }, [config.apiKey, config.endpoint, config.model]);

  const piiFindings = useMemo(() => detectPiiInQuery(query), [query]);
  const isJevReady = config.enabled && config.apiKey.trim().length > 0;

  const handleSaveSettings = () => {
    const cleanKey = parseJevKeyText(draftKey);
    const next: JevConfig = {
      enabled: Boolean(cleanKey) && (config.enabled || true),
      apiKey: cleanKey,
      endpoint: draftEndpoint.trim() || 'https://api.typesafe.ai/v1/systemone',
      model: draftModel.trim() || 'jev-latest',
    };
    onChangeConfig(next);
    saveJevConfig(next);
    onNotify('success', cleanKey ? 'Jev API 설정을 PC 로컬에 저장했습니다.' : 'API 키 없이 로컬 매칭 모드로 저장했습니다.');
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
    setConnBanner('');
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
      if (isJevReady) {
        const res = await evaluateInquiryWithJev(config, trimmed);
        setResult(res);
      } else {
        const res = rankQaCardsLocally(trimmed);
        setResult(res);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '조회 중 오류가 발생했습니다.';
      onNotify('error', `${msg} (오프라인 로컬 매칭 결과를 대신 표시합니다)`);
      setResult(rankQaCardsLocally(trimmed));
    } finally {
      setLoading(false);
    }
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
      <div className="bg-white border border-slate-300 rounded p-4 flex flex-wrap items-center justify-between gap-3">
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
            교사·교감·교장 문의 키워드를 입력하면 <strong>2027 공식 PDF 3종 근거 카드(30대 핵심기준)</strong>에서 해당 조항·쪽번호·즉시 답변·역질문 조건을 판별해 드립니다. (생성형 창작 없이 검증된 원문만 출력)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowSettings((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-slate-300 rounded bg-slate-50 hover:bg-slate-100 text-navy-900 shrink-0"
        >
          <Settings2 className="w-4 h-4" />
          Jev API 설정 {isJevReady ? '(연결됨)' : '(선택)'}
        </button>
      </div>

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
                checked={config.enabled}
                onChange={(e) => {
                  const next = { ...config, enabled: e.target.checked };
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
                value={draftEndpoint}
                onChange={(e) => setDraftEndpoint(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono text-xs"
              />
            </div>
            <div className="md:col-span-3 min-w-0">
              <label className="block font-bold text-slate-700 mb-1">모델명</label>
              <input
                type="text"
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
              <button
                type="button"
                onClick={handleClearKey}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-rose-50 border border-rose-300 hover:bg-rose-100 text-rose-800 rounded"
              >
                <Trash2 className="w-3.5 h-3.5" />
                키 삭제
              </button>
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
      <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void runSearch(query);
                }
              }}
              placeholder="예: 스쿨버스 업무 담당 교사 가산점이 부장교사랑 중복되나요? / 과원으로 갔는데 육아휴직 합산되나요?"
              className="w-full pl-9 pr-3 py-2 text-[13px] border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-busan-600"
            />
          </div>
          <button
            type="button"
            onClick={() => void runSearch(query)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-navy-900 hover:bg-navy-800 text-white text-xs font-bold rounded shrink-0 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {loading ? 'PDF 근거 판별 중...' : '근거 즉시조회'}
          </button>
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
              className="px-2.5 py-1 text-xs font-semibold bg-slate-50 hover:bg-blue-50 border border-slate-300 hover:border-busan-500 text-slate-700 rounded text-left"
            >
              + {q}
            </button>
          ))}
        </div>
      </div>

      {/* Results Area */}
      {result && (
        <div className="space-y-3">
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
                  판별 방식: <strong>{result.mode === 'jev' ? `TypeSafe Jev (${result.modelName ?? 'jev'})` : '오프라인 로컬 매칭'}</strong>
                </span>
                <span>확신도: <strong>{Math.round(result.statusConfidence * 100)}%</strong></span>
                <span>응답시간: <strong>{result.latencyMs}ms</strong></span>
                {typeof result.inputTokens === 'number' && result.inputTokens > 0 && (
                  <span>토큰: {result.inputTokens}</span>
                )}
              </div>
            </div>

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

          {/* Evidence Cards */}
          <div className="space-y-3">
            {result.matches.map(({ card, score }, idx) => (
              <div
                key={card.id}
                className={`bg-white border rounded p-4 space-y-2.5 ${
                  idx === 0 ? 'border-navy-800 border-l-4' : 'border-slate-300'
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

                <div className="bg-blue-50/70 border border-blue-200 rounded p-3 text-[13px] font-bold text-slate-900 leading-relaxed">
                  [즉시 응대 핵심] {card.directAnswer}
                </div>

                <div className="bg-[#f8fafc] border border-slate-200 rounded p-2.5 text-xs text-slate-700 leading-relaxed">
                  <strong className="text-navy-900">PDF 원문 근거: </strong>
                  {card.verbatimBasis}
                </div>

                <div className="pt-1">
                  <div className="text-xs font-bold text-slate-700 mb-1">상대방에게 되물을 확인 조건:</div>
                  <ul className="space-y-1">
                    {card.followUpChecks.map((chk, i) => (
                      <li key={i} className="text-xs text-slate-800 flex items-start gap-1.5">
                        <span className="text-busan-700 font-bold">▪</span>
                        <span>{chk}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
