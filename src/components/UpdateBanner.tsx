import React, { useEffect, useState } from 'react';
import { ArrowDownCircle, CheckCircle2, RefreshCw, X } from 'lucide-react';
import { check, Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { isTauriEnvironment } from '../utils/openExternal';

export const UpdateHeaderButton: React.FC<{
  onFoundUpdate: (update: Update) => void;
}> = ({ onFoundUpdate }) => {
  const [statusText, setStatusText] = useState<string>('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!isTauriEnvironment()) return;
    // Silent startup check: never interrupts offline/firewall environments
    let cancelled = false;
    (async () => {
      try {
        const update = await check();
        if (!cancelled && update) {
          onFoundUpdate(update);
        }
      } catch {
        // Silently ignore network/firewall blocks
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [onFoundUpdate]);

  if (!isTauriEnvironment()) {
    return null;
  }

  const handleManualCheck = async () => {
    setChecking(true);
    setStatusText('');
    try {
      const update = await check();
      if (update) {
        onFoundUpdate(update);
      } else {
        setStatusText('최신 버전입니다');
        setTimeout(() => setStatusText(''), 3000);
      }
    } catch {
      setStatusText('오프라인/차단(정상실행)');
      setTimeout(() => setStatusText(''), 3500);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {statusText && (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
          <CheckCircle2 className="w-3 h-3" />
          {statusText}
        </span>
      )}
      <button
        type="button"
        onClick={handleManualCheck}
        disabled={checking}
        className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-60"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
        {checking ? '확인 중...' : '업데이트 확인'}
      </button>
    </div>
  );
};

export const UpdateBanner: React.FC<{
  update: Update | null;
  onDismiss: () => void;
}> = ({ update, onDismiss }) => {
  const [installing, setInstalling] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!update) return null;

  const handleInstall = async () => {
    setInstalling(true);
    setErrorMsg('');
    let downloaded = 0;
    let total = 0;
    try {
      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          total = event.data.contentLength ?? 0;
          setProgressText('업데이트 다운로드 시작...');
        } else if (event.event === 'Progress') {
          downloaded += event.data.chunkLength;
          if (total > 0) {
            const pct = Math.min(100, Math.round((downloaded / total) * 100));
            setProgressText(`다운로드 중... ${pct}%`);
          } else {
            setProgressText(`다운로드 중... ${Math.round(downloaded / 1024)} KB`);
          }
        } else if (event.event === 'Finished') {
          setProgressText('설치 완료! 재시작 중...');
        }
      });
      await relaunch();
    } catch {
      setErrorMsg('자동 업데이트 다운로드에 실패했습니다(방화벽 환경에서는 릴리즈에서 수동 설치).');
      setInstalling(false);
    }
  };

  return (
    <div className="bg-busan-600 text-white px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
      <div className="flex items-center gap-2.5 text-xs">
        <ArrowDownCircle className="w-4 h-4 shrink-0 text-amber-300" />
        <div>
          <span className="font-bold">새 버전 v{update.version} 출시!</span>{' '}
          <span className="text-blue-100">
            {update.body ? update.body.slice(0, 100) : '최신 규정·기능 업데이트가 준비되었습니다.'}
          </span>
          {progressText && <span className="ml-2 font-bold text-amber-200">({progressText})</span>}
          {errorMsg && <span className="ml-2 font-bold text-rose-200">{errorMsg}</span>}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleInstall}
          disabled={installing}
          className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-navy-900 font-extrabold text-xs disabled:opacity-60"
        >
          {installing ? '업데이트 진행 중...' : '지금 업데이트 및 재시작'}
        </button>
        {!installing && (
          <button
            type="button"
            onClick={onDismiss}
            className="p-1 rounded hover:bg-white/10"
            title="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
