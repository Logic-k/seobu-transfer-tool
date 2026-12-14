import { openUrl } from '@tauri-apps/plugin-opener';

export function isTauriEnvironment(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauriEnvironment()) {
    try {
      await openUrl(url);
      return;
    } catch {
      // Fallback to browser open if plugin fails
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
