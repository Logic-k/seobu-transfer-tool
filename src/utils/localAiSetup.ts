import { useSyncExternalStore } from 'react';
import { Channel, invoke } from '@tauri-apps/api/core';
import { LocalAiConfig } from '../types/transfer';
import { isTauriEnvironment } from './nativeBridge';

export interface LocalAiModelInfo {
  id: string;
  label: string;
  note: string;
  file: string;
  url: string;
  size: number;
  minRamGb: number;
  installed: boolean;
  partialBytes: number;
}

export interface LocalAiStatus {
  supported: boolean;
  vcRuntimeOk: boolean;
  ramGb: number;
  diskFreeBytes: number | null;
  installDir: string;
  runtimeInstalled: boolean;
  runtimeFile: string;
  runtimeUrl: string;
  runtimeSize: number;
  runningModel: string | null;
  recommendedModel: string;
  models: LocalAiModelInfo[];
}

export interface DetectedServer {
  kind: string;
  name: string;
  provider: 'ollama' | 'openai_compatible';
  baseUrl: string;
  running: boolean;
  canStart: boolean;
  models: string[];
}

export interface InstallProgress {
  stage: 'download' | 'verify' | 'extract' | 'copy' | 'start';
  label: string;
  done: number;
  total: number;
}

export const getLocalAiStatus = () => invoke<LocalAiStatus>('local_ai_status');
export const detectLocalServers = () => invoke<DetectedServer[]>('local_ai_detect');
export const startInstalledApp = (kind: string) =>
  invoke<DetectedServer>('local_ai_start_app', { kind });
export const startManagedLocalAi = (modelId: string) =>
  invoke<void>('local_ai_runtime_start', { modelId });
export const cancelInstall = () => invoke<void>('local_ai_cancel_install');
export const uninstallLocalAi = () => invoke<void>('local_ai_uninstall');

export async function stopManagedLocalAi(): Promise<void> {
  if (isTauriEnvironment()) await invoke('local_ai_runtime_stop');
}

// 설치는 몇 분씩 걸리므로 화면(탭)을 옮겨도 진행 상황이 남도록 컴포넌트 밖에 둔다.
let job: InstallProgress | null = null;
const jobListeners = new Set<() => void>();

function setJob(next: InstallProgress | null) {
  job = next;
  jobListeners.forEach((fn) => fn());
}

export function useInstallJob(): InstallProgress | null {
  return useSyncExternalStore(
    (fn) => {
      jobListeners.add(fn);
      return () => jobListeners.delete(fn);
    },
    () => job
  );
}

export async function runInstallJob<T>(
  task: (report: (p: InstallProgress) => void) => Promise<T>
): Promise<T> {
  setJob({ stage: 'copy', label: '', done: 0, total: 0 });
  try {
    // 끝난 뒤 늦게 도착한 진행 알림은 버린다.
    return await task((p) => job && setJob(p));
  } finally {
    setJob(null);
  }
}

function progressChannel(onProgress: (p: InstallProgress) => void) {
  const channel = new Channel<InstallProgress>();
  channel.onmessage = onProgress;
  return channel;
}

export const installLocalAi = (modelId: string, onProgress: (p: InstallProgress) => void) =>
  invoke<void>('local_ai_install', { modelId, onProgress: progressChannel(onProgress) });

export const importLocalAiFiles = (onProgress: (p: InstallProgress) => void) =>
  invoke<{ imported: string[]; rejected: string[] }>('local_ai_import_files', {
    onProgress: progressChannel(onProgress),
  });

export type LocalConnection = Pick<LocalAiConfig, 'provider' | 'baseUrl' | 'model'>;

export function connectionForManaged(modelId: string): LocalConnection {
  // 실제 주소는 앱(Rust)이 켤 때마다 정하므로 baseUrl은 자리만 채운다.
  return { provider: 'managed', baseUrl: 'http://127.0.0.1', model: modelId };
}

export function connectionForServer(server: DetectedServer, keepModel = ''): LocalConnection {
  return {
    provider: server.provider,
    baseUrl: server.baseUrl,
    model: server.models.includes(keepModel) ? keepModel : server.models[0] ?? '',
  };
}

/** 지금 연결이 끊겼을 때 무엇에 연결할지 정한다. 앱이 설치한 AI → 켜져 있는 다른 AI 순. */
export function chooseConnection(
  current: LocalConnection,
  status: Pick<LocalAiStatus, 'runtimeInstalled' | 'recommendedModel' | 'models'>,
  servers: DetectedServer[]
): LocalConnection | null {
  const installed = status.runtimeInstalled ? status.models.filter((m) => m.installed) : [];
  if (current.provider === 'managed' && installed.some((m) => m.id === current.model)) {
    return connectionForManaged(current.model);
  }
  if (installed.length > 0) {
    const best = installed.find((m) => m.id === status.recommendedModel) ?? installed[0];
    return connectionForManaged(best.id);
  }
  const usable = servers.find((s) => s.running && s.models.length > 0);
  return usable ? connectionForServer(usable) : null;
}

export function formatBytes(bytes: number): string {
  return bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)}GB` : `${Math.round(bytes / 1e6)}MB`;
}
