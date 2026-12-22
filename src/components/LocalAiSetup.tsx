import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  Download,
  FolderOpen,
  Loader2,
  Power,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { LocalAiConfig } from '../types/transfer';
import { listLocalModels } from '../utils/localAi';
import {
  DetectedServer,
  InstallProgress,
  LocalAiStatus,
  LocalConnection,
  cancelInstall,
  chooseConnection,
  connectionForManaged,
  connectionForServer,
  detectLocalServers,
  formatBytes,
  getLocalAiStatus,
  importLocalAiFiles,
  installLocalAi,
  runInstallJob,
  startInstalledApp,
  startManagedLocalAi,
  uninstallLocalAi,
  useInstallJob,
} from '../utils/localAiSetup';
import { copyToClipboard } from '../utils/nativeBridge';
import { ConfirmDialogState } from './ToastBar';

interface LocalAiSetupProps {
  config: LocalAiConfig;
  onChangeConfig: (next: LocalAiConfig) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
  onRequestConfirm: (state: ConfirmDialogState) => void;
}

const errorText = (err: unknown) =>
  typeof err === 'string' ? err : err instanceof Error ? err.message : '알 수 없는 오류';

const STAGE_TEXT: Record<InstallProgress['stage'], string> = {
  download: '내려받는 중',
  verify: '파일이 온전한지 확인하는 중',
  extract: '압축 푸는 중',
  copy: '복사하며 확인하는 중',
  start: '처음 켜는 중 (1분쯤 걸릴 수 있음)',
};

const buttonClass =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded disabled:opacity-60';
const plainButton = `${buttonClass} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
const mainButton = `${buttonClass} bg-navy-900 hover:bg-navy-800 text-white`;

export const LocalAiSetup: React.FC<LocalAiSetupProps> = ({
  config,
  onChangeConfig,
  onNotify,
  onRequestConfirm,
}) => {
  const [status, setStatus] = useState<LocalAiStatus | null>(null);
  const [servers, setServers] = useState<DetectedServer[]>([]);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState<'find' | 'start' | 'remove' | null>('find');
  const [problem, setProblem] = useState('');
  const [pickedModel, setPickedModel] = useState('');
  const job = useInstallJob();

  // 찾기·설치는 오래 걸리므로 끝났을 때의 최신 설정과 함수를 쓴다.
  // 함수를 의존성에 두면 앱 화면이 갱신될 때마다 찾기가 다시 돈다.
  const latest = useRef({ config, onChangeConfig, onNotify, mounted: true });
  Object.assign(latest.current, { config, onChangeConfig, onNotify });
  useEffect(() => {
    latest.current.mounted = true;
    return () => {
      latest.current.mounted = false;
    };
  }, []);

  const connect = useCallback(
    (next: LocalConnection, name: string) => {
      if (!latest.current.mounted) return;
      const { config: cur, onChangeConfig, onNotify } = latest.current;
      setConnected(true);
      setProblem('');
      if (cur.provider === next.provider && cur.baseUrl === next.baseUrl && cur.model === next.model) {
        return;
      }
      onChangeConfig({ ...cur, ...next });
      onNotify('success', `${name}에 연결했습니다. (${next.model})`);
    },
    []
  );

  const nameOf = (conn: LocalConnection, found: DetectedServer[]) =>
    conn.provider === 'managed'
      ? '이 앱의 로컬 AI'
      : found.find((s) => s.baseUrl === conn.baseUrl)?.name ?? '로컬 AI';

  const find = useCallback(async () => {
    setBusy('find');
    setProblem('');
    try {
      const [st, found] = await Promise.all([getLocalAiStatus(), detectLocalServers()]);
      const cur = latest.current.config;
      const currentAlive =
        cur.provider !== 'managed' &&
        cur.model !== '' &&
        (await listLocalModels(cur).then((m) => m.includes(cur.model)).catch(() => false));
      if (!latest.current.mounted) return;
      setStatus(st);
      setServers(found);
      const next = currentAlive ? cur : chooseConnection(cur, st, found);
      if (next) connect({ provider: next.provider, baseUrl: next.baseUrl, model: next.model }, nameOf(next, found));
      else setConnected(false);
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(null);
    }
  }, [connect]);

  // 화면을 열 때, 그리고 설치 작업이 끝났을 때 다시 찾는다.
  const installing = job !== null;
  useEffect(() => {
    if (!installing) void find();
  }, [installing, find]);

  const handleInstall = async (modelId: string) => {
    setProblem('');
    try {
      await runInstallJob((report) => installLocalAi(modelId, report));
      connect(connectionForManaged(modelId), '이 앱의 로컬 AI');
    } catch (err) {
      setProblem(errorText(err));
      onNotify('error', errorText(err));
    }
  };

  const handleImport = async () => {
    setProblem('');
    try {
      const res = await runInstallJob(importLocalAiFiles);
      if (res.imported.length > 0) onNotify('success', `설치한 파일: ${res.imported.join(', ')}`);
      if (res.rejected.length > 0) {
        setProblem(
          `이 앱에서 확인한 파일이 아니어서 넣지 않았습니다: ${res.rejected.join(', ')}. 아래 목록의 파일을 받아 주세요.`
        );
      }
    } catch (err) {
      setProblem(errorText(err));
      onNotify('error', errorText(err));
    }
  };

  const handleStartApp = async (server: DetectedServer) => {
    setBusy('start');
    setProblem('');
    try {
      const started = await startInstalledApp(server.kind);
      setServers((prev) => prev.map((s) => (s.kind === started.kind ? started : s)));
      if (started.models.length > 0) connect(connectionForServer(started), started.name);
      else setProblem(`${started.name}을(를) 켰지만 쓸 수 있는 모델이 없습니다.`);
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const handleConnectManaged = async (modelId: string) => {
    setBusy('start');
    setProblem('');
    try {
      await startManagedLocalAi(modelId);
      connect(connectionForManaged(modelId), '이 앱의 로컬 AI');
      onNotify('success', '로컬 AI가 켜졌습니다. 바로 질문할 수 있습니다.');
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const handleUninstall = () =>
    onRequestConfirm({
      title: '로컬 AI 지우기',
      message:
        '이 앱이 설치한 실행 엔진과 모델 파일을 지웁니다. 다시 쓰려면 새로 받아야 합니다.\n따로 설치한 Ollama·LM Studio는 지우지 않습니다.',
      confirmLabel: '지우기',
      onConfirm: () => {
        setBusy('remove');
        void uninstallLocalAi()
          .then(() => {
            onNotify('success', '이 앱이 설치한 로컬 AI를 지웠습니다.');
            return find();
          })
          .catch(async (err) => {
            await find();
            setProblem(errorText(err));
          });
      },
    });

  const handleCopyUrl = async (url: string) => {
    const ok = await copyToClipboard(url);
    onNotify(ok ? 'success' : 'error', ok ? '주소를 복사했습니다.' : '복사에 실패했습니다.');
  };

  const installedModels = status?.runtimeInstalled ? status.models.filter((m) => m.installed) : [];
  const modelId = pickedModel || status?.recommendedModel || '';
  const model = status?.models.find((m) => m.id === modelId);
  const toDownload =
    status && model
      ? (status.runtimeInstalled ? 0 : status.runtimeSize) +
        (model.installed ? 0 : model.size - model.partialBytes)
      : 0;
  const locked = busy !== null || installing;
  const isCurrent = (provider: string, baseUrl?: string) =>
    connected && config.provider === provider && (!baseUrl || config.baseUrl === baseUrl);

  return (
    <div className="space-y-3 text-[13px]">
      <div className="flex flex-wrap items-center justify-between gap-2" aria-live="polite">
        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
          {busy === 'find' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> 이 PC에서 로컬 AI를 찾고 있습니다...
            </>
          ) : busy === 'start' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> 로컬 AI를 켜고 있습니다...
            </>
          ) : busy === 'remove' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> 로컬 AI를 끄고 파일을 지우고 있습니다...
            </>
          ) : connected ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-700" /> 연결됨: {nameOf(config, servers)} ·{' '}
              {config.model}
            </>
          ) : (
            <>
              <Search className="w-4 h-4" /> 바로 쓸 수 있는 로컬 AI가 없습니다. 아래에서 설치할 수 있습니다.
            </>
          )}
        </div>
        <button type="button" className={plainButton} disabled={locked} onClick={() => void find()}>
          <RefreshCw className="w-3.5 h-3.5" /> 다시 찾기
        </button>
      </div>

      {problem && (
        <div
          role="alert"
          className="flex items-start gap-1.5 px-3 py-2 rounded border border-rose-300 bg-rose-50 text-rose-900 whitespace-pre-line"
        >
          <XCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span className="min-w-0 break-words">{problem}</span>
        </div>
      )}

      {(installedModels.length > 0 || servers.length > 0) && (
        <ul className="border border-slate-200 rounded divide-y divide-slate-200">
          {installedModels.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span>
                <strong>이 앱의 로컬 AI</strong> · {m.label}
                {status?.runningModel === m.id && ' · 켜져 있음'}
              </span>
              <span className="flex gap-1.5">
                {isCurrent('managed') && config.model === m.id ? (
                  <span className="text-emerald-800 font-bold text-xs self-center">사용 중</span>
                ) : (
                  <button
                    type="button"
                    className={plainButton}
                    disabled={locked}
                    onClick={() => void handleConnectManaged(m.id)}
                  >
                    연결
                  </button>
                )}
              </span>
            </li>
          ))}
          {servers.map((s) => (
            <li key={s.kind} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span>
                <strong>{s.name}</strong> ·{' '}
                {!s.running
                  ? '설치됨, 꺼져 있음'
                  : s.models.length > 0
                  ? `모델 ${s.models.length}개`
                  : '켜져 있으나 로컬 모델이 없음'}
              </span>
              {isCurrent(s.provider, s.baseUrl) ? (
                <span className="text-emerald-800 font-bold text-xs">사용 중</span>
              ) : s.canStart ? (
                <button
                  type="button"
                  className={plainButton}
                  disabled={locked}
                  onClick={() => void handleStartApp(s)}
                >
                  <Power className="w-3.5 h-3.5" /> 켜서 연결
                </button>
              ) : (
                s.models.length > 0 && (
                  <button
                    type="button"
                    className={plainButton}
                    disabled={locked}
                    onClick={() => connect(connectionForServer(s, config.model), s.name)}
                  >
                    연결
                  </button>
                )
              )}
            </li>
          ))}
        </ul>
      )}

      {job && (
        <div className="px-3 py-2.5 border border-slate-300 rounded bg-slate-50 space-y-2" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-800">
              {job.label ? `${job.label}: ${STAGE_TEXT[job.stage]}` : '준비하는 중'}
              {job.total > 0 && ` ${formatBytes(job.done)} / ${formatBytes(job.total)}`}
            </span>
            {job.stage === 'download' && (
              <button type="button" className={plainButton} onClick={() => void cancelInstall()}>
                멈추기
              </button>
            )}
          </div>
          <div
            className="h-2 rounded bg-slate-200 overflow-hidden"
            role="progressbar"
            aria-label="로컬 AI 설치 진행"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={job.total > 0 ? Math.floor((job.done / job.total) * 100) : undefined}
          >
            <div
              className={`h-full bg-emerald-600 ${job.total > 0 ? '' : 'w-full animate-pulse'}`}
              style={job.total > 0 ? { width: `${(job.done / job.total) * 100}%` } : undefined}
            />
          </div>
          <p className="text-xs text-slate-600">다른 메뉴로 옮겨도 설치는 계속됩니다. 앱을 끄면 멈추고, 다음에 이어서 받습니다.</p>
        </div>
      )}

      {status && !job && (
        <details open={!connected && busy === null} className="border border-slate-200 rounded px-3 py-2">
          <summary className="cursor-pointer font-bold text-slate-800">이 PC에 로컬 AI 설치하기</summary>
          <div className="mt-2 space-y-3">
            {!status.supported ? (
              <p>자동 설치는 64비트 Windows PC에서만 됩니다.</p>
            ) : (
              <>
                <fieldset className="space-y-1.5">
                  <legend className="font-bold text-slate-700 mb-1">
                    모델 고르기 (이 PC 메모리 {status.ramGb.toFixed(0)}GB)
                  </legend>
                  {status.models.map((m) => (
                    <label key={m.id} className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="local-ai-model"
                        className="mt-1"
                        checked={modelId === m.id}
                        disabled={locked}
                        onChange={() => setPickedModel(m.id)}
                      />
                      <span>
                        <strong>{m.label}</strong> · {formatBytes(m.size)}
                        {m.id === status.recommendedModel && ' · 이 PC에 추천'}
                        {m.installed && ' · 받아 둠'}
                        <span className="block text-xs text-slate-600">
                          {m.note}
                          {status.ramGb < m.minRamGb && ' · 이 PC 메모리로는 느리거나 켜지지 않을 수 있음'}
                        </span>
                      </span>
                    </label>
                  ))}
                </fieldset>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={mainButton}
                    disabled={locked || !model}
                    onClick={() => void handleInstall(modelId)}
                  >
                    <Download className="w-3.5 h-3.5" />
                    {toDownload > 0
                      ? `${model?.partialBytes ? '이어서 설치하고 연결' : '설치하고 연결'} (${formatBytes(toDownload)} 받기)`
                      : '켜고 연결'}
                  </button>
                  <button
                    type="button"
                    className={plainButton}
                    disabled={locked}
                    onClick={() => void handleImport()}
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> 파일로 설치
                  </button>
                  {(status.runtimeInstalled || status.models.some((m) => m.installed || m.partialBytes > 0)) && (
                    <button type="button" className={plainButton} disabled={locked} onClick={handleUninstall}>
                      <Trash2 className="w-3.5 h-3.5" /> 지우기
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-600">
                  관리자 권한 없이 내 계정 폴더에만 설치합니다. 설치할 때만 인터넷으로 파일을 받고, 질문과 답변은 PC 밖으로 나가지
                  않습니다. 실행 엔진은 llama.cpp(MIT), 모델은 Qwen3.5(Apache-2.0)로 모두 공개 소프트웨어입니다.
                </p>

                <details>
                  <summary className="cursor-pointer text-xs font-bold text-slate-700">
                    인터넷이 막힌 PC에 설치하는 방법
                  </summary>
                  <div className="mt-1.5 space-y-1.5 text-xs text-slate-700">
                    <p>
                      인터넷이 되는 PC에서 아래 두 파일을 받아 옮긴 뒤 [파일로 설치]에서 함께 고르세요. 원본과 같은 파일인지 자동으로
                      확인합니다.
                    </p>
                    {[
                      { file: status.runtimeFile, url: status.runtimeUrl },
                      ...(model ? [{ file: model.file, url: model.url }] : []),
                    ].map((f) => (
                      <div key={f.file} className="flex flex-wrap items-center gap-2">
                        <span className="font-mono break-all">{f.file}</span>
                        <button type="button" className={plainButton} onClick={() => void handleCopyUrl(f.url)}>
                          <ClipboardCopy className="w-3.5 h-3.5" /> 받는 주소 복사
                        </button>
                      </div>
                    ))}
                    <p className="break-all">설치 위치: {status.installDir}</p>
                  </div>
                </details>
              </>
            )}
          </div>
        </details>
      )}
    </div>
  );
};
