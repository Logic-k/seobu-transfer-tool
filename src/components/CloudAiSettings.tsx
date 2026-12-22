import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, RefreshCw, Trash2 } from 'lucide-react';
import { CloudAiConfig, CloudAiProvider } from '../types/transfer';
import {
  CLOUD_AI_PROVIDERS,
  deleteCloudKey,
  hasCloudKey,
  listCloudModels,
  saveCloudKey,
} from '../utils/cloudAi';
import { isTauriEnvironment } from '../utils/nativeBridge';

interface CloudAiSettingsProps {
  config: CloudAiConfig;
  onChange: (next: CloudAiConfig) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const errorText = (err: unknown) =>
  typeof err === 'string' ? err : err instanceof Error ? err.message : '알 수 없는 오류';

export const CloudAiSettings: React.FC<CloudAiSettingsProps> = ({ config, onChange, onNotify }) => {
  const [hasKey, setHasKey] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const info = CLOUD_AI_PROVIDERS.find((p) => p.id === config.provider) ?? CLOUD_AI_PROVIDERS[0];
  const model = config.models[config.provider] ?? '';
  const options = model && !models.includes(model) ? [model, ...models] : models;

  useEffect(() => {
    let stale = false;
    setModels([]);
    setKeyDraft('');
    setHasKey(false);
    if (isTauriEnvironment()) {
      hasCloudKey(config.provider)
        .then((v) => !stale && setHasKey(v))
        .catch((err) => onNotify('error', errorText(err)));
    }
    return () => {
      stale = true;
    };
  }, [config.provider, onNotify]);

  const setModel = (id: string) =>
    onChange({ ...config, models: { ...config.models, [config.provider]: id } });

  const loadModels = useCallback(async () => {
    const list = await listCloudModels(config.provider);
    setModels(list);
    if (!model && info.preferredModel && list.includes(info.preferredModel)) {
      onChange({ ...config, models: { ...config.models, [config.provider]: info.preferredModel } });
    }
    onNotify('success', `${info.label} 연결을 확인했습니다. (모델 ${list.length}개)`);
  }, [config, info, model, onChange, onNotify]);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (err) {
      onNotify('error', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveKey = () =>
    run(async () => {
      await saveCloudKey(config.provider, keyDraft);
      setKeyDraft('');
      setHasKey(true);
      await loadModels();
    });

  const handleDeleteKey = () =>
    run(async () => {
      await deleteCloudKey(config.provider);
      setHasKey(false);
      setModels([]);
      onNotify('success', `${info.label} API 키를 지웠습니다.`);
    });

  if (!isTauriEnvironment()) {
    return <p className="text-[13px] text-slate-700">클라우드 AI 연결은 데스크톱 앱(.exe)에서만 됩니다.</p>;
  }

  const fieldClass = 'w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white';
  const buttonClass =
    'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60 shrink-0';

  return (
    <div className="space-y-3 text-[13px]">
      <label className="flex items-start gap-2 px-3 py-2 border border-amber-400 bg-amber-50 text-amber-950 rounded cursor-pointer">
        <input
          type="checkbox"
          className="mt-1"
          checked={config.consented}
          onChange={(e) => onChange({ ...config, consented: e.target.checked })}
        />
        <span>
          질문 내용과 첨부 조문이 <strong>외부 회사 서버로 전송</strong>되고, 회사 정책에 따라 일정 기간 보관될 수 있음을
          확인했습니다. 성명·학교 실명 등은 자동으로 걸러지지 않으므로 직접 빼고 쓰며, 기관의 보안 지침에서 허용하는 범위에서만
          사용하겠습니다.
        </span>
      </label>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <label className="block">
          <span className="block font-bold text-slate-700 mb-1">회사</span>
          <select
            className={fieldClass}
            value={config.provider}
            disabled={busy}
            onChange={(e) => onChange({ ...config, provider: e.target.value as CloudAiProvider })}
          >
            {CLOUD_AI_PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} ({p.company})
              </option>
            ))}
          </select>
        </label>

        <div>
          <label htmlFor="cloud-ai-key" className="block font-bold text-slate-700 mb-1">
            API 키 {hasKey && <span className="text-emerald-800">· 저장됨</span>}
          </label>
          <div className="flex gap-1.5">
            <input
              id="cloud-ai-key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              className={`${fieldClass} min-w-0`}
              value={keyDraft}
              placeholder={hasKey ? '새 키로 바꾸려면 입력' : 'API 키 붙여넣기'}
              onChange={(e) => setKeyDraft(e.target.value)}
            />
            <button
              type="button"
              className={buttonClass}
              disabled={busy || !keyDraft.trim()}
              onClick={() => void handleSaveKey()}
            >
              <KeyRound className="w-3.5 h-3.5" /> 저장
            </button>
            {hasKey && (
              <button
                type="button"
                aria-label={`${info.label} API 키 지우기`}
                className={buttonClass}
                disabled={busy}
                onClick={() => void handleDeleteKey()}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="cloud-ai-model" className="block font-bold text-slate-700 mb-1">
            모델
          </label>
          <div className="flex gap-1.5">
            <select
              id="cloud-ai-model"
              className={`${fieldClass} min-w-0`}
              value={model}
              disabled={!hasKey || busy}
              onChange={(e) => setModel(e.target.value)}
            >
              <option value="" disabled>
                {hasKey ? '모델을 고르세요' : '키를 먼저 저장하세요'}
              </option>
              {options.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={buttonClass}
              disabled={!hasKey || busy}
              onClick={() => void run(loadModels)}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> 불러오기
            </button>
          </div>
        </div>
      </div>
      <p className="text-xs text-slate-600">
        키는 이 PC의 Windows 자격 증명 관리자에 저장됩니다. 사용 요금은 키를 만든 {info.company} 계정에 청구됩니다.
      </p>
    </div>
  );
};
