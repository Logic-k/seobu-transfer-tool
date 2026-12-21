import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Type, X } from 'lucide-react';

export interface FocusDetailSheetProps {
  open: boolean;
  onClose: () => void;
  itemKey: string;
  badge?: React.ReactNode;
  title: string;
  subtitle?: string;
  currentIndex?: number;
  totalCount?: number;
  onPrev?: () => void;
  onNext?: () => void;
  prevLabel?: string;
  nextLabel?: string;
  footerActions?: React.ReactNode;
  children: React.ReactNode;
}

type SheetZoom = 'base' | 'large' | 'xlarge';

const SHEET_ZOOM_OPTIONS: { id: SheetZoom; label: string; px: string }[] = [
  { id: 'base', label: '기본', px: '17px' },
  { id: 'large', label: '크게', px: '19px' },
  { id: 'xlarge', label: '특대', px: '21.5px' },
];

/**
 * Editorial, low-glare "하나씩 자세히 보기" focus reader modal with
 * inline zoom control, progress track, and safe keyboard navigation.
 */
export const FocusDetailSheet: React.FC<FocusDetailSheetProps> = ({
  open,
  onClose,
  itemKey,
  badge,
  title,
  subtitle,
  currentIndex,
  totalCount,
  onPrev,
  onNext,
  prevLabel = '이전',
  nextLabel = '다음',
  footerActions,
  children,
}) => {
  const [sheetZoom, setSheetZoom] = useState<SheetZoom>('base');

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      const tag = document.activeElement?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        return;
      }
      if (e.key === 'ArrowLeft' && onPrev) {
        e.preventDefault();
        onPrev();
      } else if (e.key === 'ArrowRight' && onNext) {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose, onPrev, onNext]);

  if (!open) return null;

  const hasProgress =
    typeof currentIndex === 'number' &&
    typeof totalCount === 'number' &&
    totalCount > 0;
  const progressPct = hasProgress
    ? Math.min(100, Math.max(0, ((currentIndex! + 1) / totalCount!) * 100))
    : 0;
  const activeFontSize =
    SHEET_ZOOM_OPTIONS.find((z) => z.id === sheetZoom)?.px ?? '17px';

  const modalContent = (
    <div
      className="fixed inset-0 z-[70] rl-focus-backdrop rl-backdrop-in flex items-center justify-center p-3 sm:p-6 no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${title} 자세히 보기`}
        className="glass-shell rl-focus-sheet-in rounded-[28px] max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
        style={{ background: 'var(--glass-card-strong)' }}
      >
        {/* Top Slim Progress Track */}
        {hasProgress && (
          <div className="h-1.5 w-full bg-slate-200/60 overflow-hidden shrink-0">
            <div
              className="h-full bg-teal-600 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        {/* Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-slate-300/60 flex flex-wrap items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {hasProgress && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold tabular-nums bg-teal-600/15 text-teal-800 border border-teal-500/30">
                  {currentIndex! + 1} / {totalCount}
                </span>
              )}
              {badge}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-navy-900 leading-snug break-keep">
              {title}
            </h2>
            {subtitle && (
              <p className="text-sm text-slate-600 break-keep">{subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Inline Editorial Zoom Control */}
            <div
              className="rl-slider-track"
              role="group"
              aria-label="자세히 보기 글자 크기"
            >
              <span className="pl-2 pr-1 text-xs font-bold text-slate-600 inline-flex items-center gap-1">
                <Type className="w-3.5 h-3.5" strokeWidth={1.75} />
              </span>
              {SHEET_ZOOM_OPTIONS.map((opt) => {
                const active = sheetZoom === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSheetZoom(opt.id)}
                    aria-pressed={active}
                    className={`rl-pill-btn px-2.5 py-1 text-xs font-bold ${
                      active ? 'rl-pill-active' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rl-press inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
              닫기 (ESC)
            </button>
          </div>
        </div>

        {/* Scrollable Editorial Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 py-5">
          <div
            key={itemKey}
            className="rl-focus-page-swap space-y-5"
            style={{ fontSize: activeFontSize, lineHeight: 1.85 }}
          >
            {children}
          </div>
        </div>

        {/* Sticky Bottom Navigation Bar */}
        <div className="px-5 sm:px-7 py-3.5 border-t border-slate-300/60 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={!onPrev}
            onClick={onPrev}
            className="rl-press inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold bg-white border border-slate-300 text-navy-900 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={2} />
            {prevLabel}
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {footerActions}
          </div>

          <button
            type="button"
            disabled={!onNext}
            onClick={onNext}
            className="rl-press inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold bg-navy-900 text-white hover:bg-navy-800 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {nextLabel}
            <ChevronRight className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
