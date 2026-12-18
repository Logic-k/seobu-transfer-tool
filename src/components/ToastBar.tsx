import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, FolderOpen, Info, X } from 'lucide-react';
import { ToastMessage } from '../types/transfer';
import { openDownloadsFolder } from '../utils/nativeBridge';

export const ToastStack: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-md w-full px-4 sm:px-0 no-print">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`rl-toast-in relative overflow-hidden border px-4 py-3 rounded-2xl shadow-xl backdrop-blur-md flex items-start justify-between gap-3 text-[13px] ${
            t.type === 'error'
              ? 'bg-rose-50/95 border-rose-400 text-rose-900'
              : t.type === 'success'
              ? 'bg-emerald-50/95 border-emerald-500 text-emerald-950'
              : 'bg-white/90 border-white text-slate-800'
          }`}
        >
          <span
            aria-hidden="true"
            className={`rl-toast-bar absolute bottom-0 left-0 right-0 h-0.5 ${
              t.type === 'error'
                ? 'bg-rose-500'
                : t.type === 'success'
                ? 'bg-emerald-500'
                : 'bg-teal-500'
            }`}
          />
          <div className="flex items-start gap-2 min-w-0">
            {t.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            ) : t.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-busan-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 min-w-0">
              <div className="font-medium break-keep [overflow-wrap:anywhere] leading-snug">{t.text}</div>
              {t.canOpenDownloads && (
                <button
                  type="button"
                  onClick={() => void openDownloadsFolder()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold bg-navy-900 text-white rounded hover:bg-navy-800"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  다운로드 폴더 열기
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="p-0.5 text-slate-500 hover:text-slate-800 shrink-0"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
}

export const ConfirmModal: React.FC<{
  state: ConfirmDialogState | null;
  onClose: () => void;
}> = ({ state, onClose }) => {
  useEffect(() => {
    if (!state) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state, onClose]);

  if (!state) return null;

  return (
    <div className="fixed inset-0 z-50 modal-glass-backdrop rl-backdrop-in flex items-center justify-center p-4 no-print">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="glass-shell rl-modal-pop rounded-3xl overflow-hidden shadow-2xl max-w-md w-full"
        style={{ background: 'var(--glass-card-strong)' }}
      >
        <div className="bg-navy-900 text-white px-5 py-3 flex items-center justify-between">
          <h3 id="confirm-modal-title" className="text-sm font-bold">
            {state.title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="확인창 닫기"
            className="text-slate-200 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 text-[13px] text-slate-700 leading-relaxed whitespace-pre-line">
          {state.message}
        </div>
        <div className="px-4 py-3 bg-white/55 border-t border-slate-200/80 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rl-press px-3.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-full hover:bg-slate-50 text-slate-700"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => {
              state.onConfirm();
              onClose();
            }}
            className="rl-press px-4 py-1.5 text-xs font-bold bg-rose-700 hover:bg-rose-800 text-white rounded-full"
          >
            {state.confirmLabel ?? '확인'}
          </button>
        </div>
      </div>
    </div>
  );
};
