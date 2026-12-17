import { invoke } from '@tauri-apps/api/core';
import { openUrl } from '@tauri-apps/plugin-opener';
import type { LiveBoardNotice, OfficialBoardId } from '../types/transfer';

export function isTauriEnvironment(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauriEnvironment()) {
    try {
      await invoke('open_external_url', { url });
      return;
    } catch {
      try {
        await openUrl(url);
        return;
      } catch {
        // Fallback below
      }
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function openPersonalUrl(url: string): Promise<void> {
  if (isTauriEnvironment()) {
    try {
      await invoke('open_personal_url', { url });
      return;
    } catch (err) {
      if (err instanceof Error || typeof err === 'string') {
        // Fallback to window.open for http/https if opener fails, reject unsafe schemes
        const trimmed = url.trim();
        if (!/^https?:\/\//i.test(trimmed)) {
          throw new Error(typeof err === 'string' ? err : err.message);
        }
      }
    }
  }
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new Error('http:// 또는 https:// 주소만 열 수 있습니다.');
  }
  window.open(trimmed, '_blank', 'noopener,noreferrer');
}

export async function fetchPenBoardNotices(
  boardId: OfficialBoardId
): Promise<LiveBoardNotice[]> {
  if (!isTauriEnvironment()) {
    throw new Error(
      '실시간 게시판 조회는 데스크톱 앱(.exe)에서만 지원됩니다. [브라우저에서 열기] 버튼을 이용해 주세요.'
    );
  }
  return invoke<LiveBoardNotice[]>('fetch_pen_board_notices', { boardId });
}

export async function saveFileLocally(
  fileName: string,
  bytes: Uint8Array,
  mimeType = 'application/octet-stream'
): Promise<{ savedInTauri: boolean; pathOrName: string }> {
  if (isTauriEnvironment()) {
    const savedPath = await invoke<string>('save_to_downloads', {
      fileName,
      bytes: Array.from(bytes),
    });
    return { savedInTauri: true, pathOrName: savedPath };
  }

  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { savedInTauri: false, pathOrName: fileName };
}

export async function openDownloadsFolder(): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('open_downloads_folder');
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback to textarea execCommand
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
