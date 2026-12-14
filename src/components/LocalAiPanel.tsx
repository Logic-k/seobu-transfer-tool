import React, { useState } from 'react';
import { Bot, CheckCircle2, ClipboardCopy, Loader2, RefreshCw, Send, ShieldCheck } from 'lucide-react';
import { LocalAiConfig, LocalAiProvider } from '../types/transfer';
import { askLocalAi, extractRelevantRegulationContext, listLocalModels } from '../utils/localAi';
import { copyToClipboard } from '../utils/nativeBridge';

interface LocalAiPanelProps {
  config: LocalAiConfig;
  onChangeConfig: (next: LocalAiConfig) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const PRESET_PROMPTS = [
  {
    title: '2027학년도 신설·개정 핵심 요약',
    prompt:
      '2027학년도 유·초등교원 인사관리(세부)기준에서 새로 신설되거나 일몰·개정된 가산점 및 특이사항을 항목별로 정리해 주세요.',
  },
  {
    title: '6학년 담임 + 보직/학폭 중복 검토',
    prompt:
      '초등교사가 동일 학년도에 6학년 담임과 보직교사(또는 학교폭력업무담당)를 겸임했을 때 가산점 중복 가능 여부와 연간 상한점 기준을 설명해 주세요.',
  },
  {
    title: '학교 보완요청 유선 안내문 작성',
    prompt:
      '대상학교 교감선생님께 전보내신서 가산점 중복(보직+학폭) 및 서부 4구역 누락 건에 대해 정중하고 명확하게 보완 요청하는 안내 문구를 작성해 주세요.',
  },
];

export const LocalAiPanel: React.FC<LocalAiPanelProps> = ({
  config,
  onChangeConfig,
  onNotify,
}) => {
  const [models, setModels] = useState<string[]>(() => (config.model ? [config.model] : []));
  const [testing, setTesting] = useState(false);
  const [connStatus, setConnStatus] = useState<string>('');
  const [prompt, setPrompt] = useState('');
  const [useRag, setUseRag] = useState(true);
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState('');

  const handleFetchModels = async () => {
    setTesting(true);
    setConnStatus('');
    try {
      const list = await listLocalModels(config);
      setModels(list);
      if (list.length > 0 && (!config.model || !list.includes(config.model))) {
        onChangeConfig({ ...config, model: list[0] });
      }
      const msg =
        list.length > 0
          ? `로컬 AI 연결 성공 (${list.length}개 모델 확인)`
          : '연결되었으나 설치된 모델이 없습니다. (예: ollama pull qwen2.5:7b)';
      setConnStatus(msg);
      onNotify(list.length > 0 ? 'success' : 'info', msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '로컬 AI 서버 연결에 실패했습니다.';
      setConnStatus(msg);
      onNotify('error', msg);
    } finally {
      setTesting(false);
    }
  };

  const handleAsk = async () => {
    if (!config.enabled) {
      onNotify('info', '먼저 상단 [로컬 AI 사용(선택)] 스위치를 켜 주세요.');
      return;
    }
    if (!prompt.trim()) {
      onNotify('info', '질문 또는 다듬을 문구를 입력하세요.');
      return;
    }
    setAsking(true);
    try {
      const res = await askLocalAi(config, prompt, useRag);
      setAnswer(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '로컬 AI 응답 생성 실패';
      onNotify('error', msg);
    } finally {
      setAsking(false);
    }
  };

  const handleCopyAnswer = async () => {
    if (!answer) return;
    const ok = await copyToClipboard(answer);
    onNotify(ok ? 'success' : 'error', ok ? 'AI 답변을 클립보드에 복사했습니다.' : '복사에 실패했습니다.');
  };

  const previewContext = prompt.trim() ? extractRelevantRegulationContext(prompt) : '';

  return (
    <div className="space-y-4">
      {/* Header & Security Notice */}
      <div className="bg-white border border-slate-300 rounded p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-navy-900" />
            <h2 className="text-base font-bold text-navy-900">
              로컬 AI 규정·문안 보조 (선택 기능)
            </h2>
            <span
              className={`px-2 py-0.5 text-xs font-bold rounded border ${
                config.enabled
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-400'
                  : 'bg-slate-100 text-slate-600 border-slate-300'
              }`}
            >
              {config.enabled ? '사용 중 (로컬 전용)' : '사용 안 함 (OFF)'}
            </span>
          </div>
          <p className="text-[13px] text-slate-600 mt-1">
            PC에 설치된 Ollama 또는 LM Studio 등 <strong>127.0.0.1 / localhost</strong> 모델만 연결하며, 외부 인터넷으로 자료를 전송하지 않습니다.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-3 py-2 border border-slate-300 rounded bg-slate-50 cursor-pointer text-[13px] font-bold text-slate-800">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => onChangeConfig({ ...config, enabled: e.target.checked })}
          />
          로컬 AI 기능 활성화
        </label>
      </div>

      <div className="bg-emerald-50 border border-emerald-300 rounded px-4 py-2.5 text-[13px] text-emerald-900 flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
        <span>
          보안 강제: 원격 서버 URL 입력은 차단되며, 질의 시에도 성명·주민번호 등 개인식별정보 없이 비식별 조건과 공개 규정만 사용하시기 바랍니다.
        </span>
      </div>

      {/* Connection Settings */}
      <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
        <h3 className="text-sm font-bold text-navy-900 border-b border-slate-200 pb-2">
          1. 로컬 AI 서버 연결 설정
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-[13px]">
          <div>
            <label className="block font-bold text-slate-700 mb-1">서버 종류</label>
            <select
              aria-label="로컬 AI 서버 종류"
              value={config.provider}
              onChange={(e) => {
                const nextProv = e.target.value as LocalAiProvider;
                const defaultUrl =
                  nextProv === 'ollama' ? 'http://127.0.0.1:11434' : 'http://127.0.0.1:1234';
                onChangeConfig({ ...config, provider: nextProv, baseUrl: defaultUrl });
              }}
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
            >
              <option value="ollama">Ollama (기본 :11434)</option>
              <option value="openai_compatible">OpenAI 호환 (LM Studio 등 :1234)</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">로컬 주소 (localhost 전용)</label>
            <input
              type="text"
              aria-label="로컬 AI 서버 주소"
              value={config.baseUrl}
              onChange={(e) => onChangeConfig({ ...config, baseUrl: e.target.value })}
              placeholder="http://127.0.0.1:11434"
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono text-xs"
            />
          </div>
          <div className="min-w-0">
            <label className="block font-bold text-slate-700 mb-1">모델 선택</label>
            <div className="flex gap-1.5 min-w-0">
              <select
                aria-label="로컬 AI 모델 선택"
                value={config.model}
                onChange={(e) => onChangeConfig({ ...config, model: e.target.value })}
                className="flex-1 min-w-0 w-full px-2 py-1.5 border border-slate-300 rounded bg-white text-xs"
              >
                {models.length === 0 && <option value="">모델 목록을 불러오세요</option>}
                {models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => void handleFetchModels()}
              disabled={testing}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-navy-900 hover:bg-navy-800 text-white font-bold text-xs rounded disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
              {testing ? '연결 확인 중...' : '연결 테스트 · 모델 조회'}
            </button>
          </div>
        </div>
        {connStatus && (
          <div className="text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 px-3 py-2 rounded flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-busan-600 shrink-0" />
            <span>{connStatus}</span>
          </div>
        )}
      </div>

      {/* Query Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 bg-white border border-slate-300 rounded p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="text-sm font-bold text-navy-900">2. 질의 및 문안 입력 (비식별)</h3>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-busan-700 cursor-pointer">
              <input
                type="checkbox"
                checked={useRag}
                onChange={(e) => setUseRag(e.target.checked)}
              />
              2027 규정 조문 자동 첨부
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESET_PROMPTS.map((p) => (
              <button
                key={p.title}
                type="button"
                onClick={() => setPrompt(p.prompt)}
                className="px-2.5 py-1 text-xs font-semibold border border-slate-300 bg-slate-50 hover:bg-busan-50 hover:border-busan-500 rounded text-slate-700"
              >
                + {p.title}
              </button>
            ))}
          </div>

          <textarea
            rows={6}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="예: 과원 전보로 가급지 2년6개월 근무 후 다급지로 이동한 교원이 육아휴직 6개월을 합산할 수 있나요?"
            className="w-full p-3 text-[13px] border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-busan-600"
          />

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleAsk()}
              disabled={asking || !config.enabled}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-busan-600 hover:bg-busan-700 text-white text-[13px] font-bold rounded disabled:opacity-50"
            >
              {asking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {asking ? '로컬 AI 응답 생성 중...' : '로컬 AI에 질의하기'}
            </button>
          </div>

          {useRag && previewContext && (
            <div className="border-t border-slate-200 pt-2">
              <div className="text-xs font-bold text-slate-600 mb-1">자동 발췌된 참고 조문 (미리보기)</div>
              <pre className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 p-2 rounded max-h-36 overflow-auto whitespace-pre-wrap">
                {previewContext}
              </pre>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-300 rounded p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-2 flex-1 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-sm font-bold text-navy-900">3. 로컬 AI 응답 결과</h3>
              <button
                type="button"
                onClick={() => void handleCopyAnswer()}
                disabled={!answer}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded bg-white hover:bg-slate-50 disabled:opacity-40"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                복사
              </button>
            </div>
            <div className="flex-1 min-h-[260px] p-3 bg-slate-50 border border-slate-300 rounded text-[13px] leading-relaxed whitespace-pre-wrap overflow-auto text-slate-800">
              {answer ||
                (config.enabled
                  ? '질문을 입력하고 [로컬 AI에 질의하기]를 누르면 결과가 표시됩니다.'
                  : '현재 로컬 AI 기능이 꺼져 있습니다(기본값 OFF). 사용하시려면 상단 스위치를 켜고 모델을 연결하세요.')}
            </div>
          </div>
          <div className="text-xs text-slate-500">
            ※ AI 응답은 보조 참고용이며, 최종 판단은 반드시 2027학년도 인사관리(세부)기준 원문과 장학사 검토를 기준으로 합니다.
          </div>
        </div>
      </div>
    </div>
  );
};
