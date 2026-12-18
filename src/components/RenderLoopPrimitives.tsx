import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { SchoolReviewStatus } from '../types/transfer';

/**
 * Updates CSS custom properties (--mx, --my) for subtle cursor-tracking spotlight cards.
 */
export function onSpotlightMouseMove(e: React.MouseEvent<HTMLElement>): void {
  if (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  el.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

export interface SlidingOption<T extends string> {
  id: T;
  label: React.ReactNode;
  title?: string;
}

interface SlidingSegmentedProps<T extends string> {
  options: SlidingOption<T>[];
  value: T;
  onChange: (val: T) => void;
  ariaLabel: string;
  className?: string;
  buttonClassName?: string;
  darkTextClass?: string;
}

/**
 * Hardware-accelerated sliding pill segmented control with ResizeObserver tracking.
 */
export function SlidingSegmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
  buttonClassName = 'px-2.5 py-1 text-xs font-bold',
  darkTextClass = 'text-slate-700 hover:text-slate-900',
}: SlidingSegmentedProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [thumb, setThumb] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const updateThumb = () => {
      const btn = btnRefs.current[value];
      if (!btn) return;
      setThumb({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        ready: true,
      });
    };

    updateThumb();
    const raf = requestAnimationFrame(updateThumb);
    window.addEventListener('resize', updateThumb);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && trackRef.current) {
      ro = new ResizeObserver(updateThumb);
      ro.observe(trackRef.current);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateThumb);
      ro?.disconnect();
    };
  }, [value, options.length]);

  return (
    <div ref={trackRef} className={`rl-slider-track ${className}`} role="group" aria-label={ariaLabel}>
      {thumb.ready && thumb.width > 0 && (
        <span
          aria-hidden="true"
          className="rl-slider-thumb"
          style={{
            width: `${thumb.width}px`,
            transform: `translateX(${thumb.left}px)`,
          }}
        />
      )}
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            ref={(el) => {
              btnRefs.current[opt.id] = el;
            }}
            type="button"
            title={opt.title}
            aria-pressed={active}
            data-active={active ? 'true' : 'false'}
            onClick={() => onChange(opt.id)}
            className={`rl-pill-btn inline-flex items-center justify-center gap-1 whitespace-nowrap ${buttonClassName} ${
              active
                ? thumb.ready
                  ? ''
                  : 'rl-pill-active'
                : darkTextClass
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

interface AppBrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Vector emblem synchronized with the generated Windows .ico / Tauri desktop icon.
 */
export const AppBrandLogo: React.FC<AppBrandLogoProps> = ({
  size = 36,
  className = '',
}) => {
  const gradId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 rl-logo-motion ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#12233E" />
          <stop offset="55%" stopColor="#183A62" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="15"
        fill={`url(#${gradId})`}
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.5"
      />
      <rect
        x="13"
        y="12"
        width="27"
        height="34"
        rx="4"
        fill="rgba(255,255,255,0.16)"
      />
      <rect x="17" y="15" width="27" height="34" rx="4.5" fill="#F8FAFC" />
      <rect x="22" y="21" width="13" height="3.2" rx="1.6" fill="#1B365D" />
      <rect x="22" y="27" width="17" height="2.8" rx="1.4" fill="#3882D6" />
      <rect x="22" y="32.5" width="14" height="2.8" rx="1.4" fill="#94A3B8" />
      <rect x="22" y="38" width="10" height="2.8" rx="1.4" fill="#F59E0B" />
      <circle
        cx="45"
        cy="45"
        r="11.5"
        fill="#10B981"
        stroke="#F8FAFC"
        strokeWidth="2.5"
      />
      <path
        d="M40.3 45.2l3.1 3.2 6.2-6.6"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

interface DonutProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

/**
 * Dealwell-inspired circular goal/completion ring with smooth stroke-dashoffset & value pop.
 */
export const DonutProgressRing: React.FC<DonutProgressRingProps> = ({
  percent,
  size = 66,
  strokeWidth = 6,
  label,
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const roundedPct = Math.round(clamped);
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped / 100);
  const gradId = useId();

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-label={label ?? `완료율 ${roundedPct}%`}
    >
      {clamped > 0 && (
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(13,148,136,0.16) 0%, transparent 70%)',
          }}
        />
      )}
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 relative z-[1]">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0d9488" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--rl-ring-track, rgba(148,163,184,0.22))"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.65s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <span key={roundedPct} className="absolute z-[2] text-xs font-extrabold tabular-nums text-navy-900 rl-check-bounce">
        {roundedPct}%
      </span>
    </div>
  );
};

interface StatusPieRingProps {
  status: SchoolReviewStatus;
  size?: number;
}

/**
 * Dealwell-inspired 1.5px circular SVG progress-pie stage indicator with status micro-motion.
 */
export const StatusPieRing: React.FC<StatusPieRingProps> = ({
  status,
  size = 15,
}) => {
  const cx = 10;
  const cy = 10;
  const r = 7;

  if (status === '미제출') {
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" className="shrink-0" aria-hidden="true">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#94a3b8" strokeWidth="1.75" strokeDasharray="2.5 2.5" />
      </svg>
    );
  }

  if (status === '검토대기') {
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" className="shrink-0" aria-hidden="true">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(14,165,233,0.3)" strokeWidth="1.75" />
        <path d="M10 3 A7 7 0 0 1 17 10 L10 10 Z" fill="#0ea5e9" />
      </svg>
    );
  }

  if (status === '보완요청') {
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" className="shrink-0" aria-hidden="true">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(245,158,11,0.38)" strokeWidth="1.75" />
        <path d="M10 3 A7 7 0 1 1 3.8 13.3 L10 10 Z" fill="#f59e0b" />
        <circle cx={cx} cy={cy} r="2.2" fill="#e11d48" className="rl-status-pulse" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 20 20" className="shrink-0 rl-check-pop" aria-hidden="true">
      <circle cx={cx} cy={cy} r={r + 0.5} fill="#10b981" />
      <path
        d="M6.8 10.2l2.1 2.2 4.3-4.6"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export interface AreaPoint {
  label: string;
  done: number;
  pending: number;
  pct: number;
}

interface GradientAreaChartProps {
  points: AreaPoint[];
}

/**
 * Risemark-inspired smooth SVG gradient area chart with draw-in curve, hover guide, and pulsing node.
 */
export const GradientAreaChart: React.FC<GradientAreaChartProps> = ({ points }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const gradId = useId();

  if (points.length === 0) return null;

  const left = 34;
  const right = 346;
  const top = 16;
  const bottom = 144;
  const plotW = right - left;
  const plotH = bottom - top;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1 ? left + plotW / 2 : left + (idx * plotW) / (points.length - 1);
    const y = bottom - (Math.max(0, Math.min(100, p.pct)) / 100) * plotH;
    return { ...p, x, y };
  });

  const seriesKey = points.map((p) => `${p.label}:${p.pct}`).join('|');

  // Smooth cubic Bezier path
  let linePath = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midX = (prev.x + curr.x) / 2;
    linePath += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${bottom} L ${coords[0].x} ${bottom} Z`;

  return (
    <div className="relative pt-1">
      <svg
        viewBox="0 0 360 178"
        className="w-full h-40 overflow-visible"
        role="img"
        aria-label="구역 및 급지별 완료율 영역 그래프"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0d9488" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#0d9488" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        <g stroke="rgba(100,116,139,0.22)" strokeDasharray="3 3" strokeWidth="1">
          <line x1={left} y1={top} x2={right} y2={top} />
          <line x1={left} y1={top + plotH * 0.5} x2={right} y2={top + plotH * 0.5} />
          <line x1={left} y1={bottom} x2={right} y2={bottom} />
        </g>

        <g fill="#64748b" fontSize="11" textAnchor="end">
          <text x={left - 6} y={top + 4}>100%</text>
          <text x={left - 6} y={top + plotH * 0.5 + 4}>50%</text>
          <text x={left - 6} y={bottom + 4}>0%</text>
        </g>

        <g key={seriesKey}>
          <path d={areaPath} fill={`url(#${gradId})`} className="rl-area-fade" />
          <path
            d={linePath}
            fill="none"
            stroke="#0d9488"
            strokeWidth="2.5"
            strokeLinecap="round"
            pathLength={650}
            strokeDasharray="650"
            className="rl-line-draw"
          />
        </g>

        {coords.map((pt, idx) => {
          const active = hoverIdx === idx;
          return (
            <g
              key={pt.label}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
              {active && (
                <>
                  <line
                    x1={pt.x}
                    y1={top}
                    x2={pt.x}
                    y2={bottom}
                    stroke="rgba(245, 158, 11, 0.5)"
                    strokeWidth="1.25"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={6.5}
                    fill="rgba(245, 158, 11, 0.35)"
                    className="rl-point-pulse"
                  />
                </>
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={active ? 5.5 : 3.8}
                fill={active ? '#f59e0b' : '#ffffff'}
                stroke="#0d9488"
                strokeWidth="2.2"
                style={{ transition: 'r 0.16s ease, fill 0.16s ease' }}
              />
              <text
                x={pt.x}
                y={166}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="var(--rl-chart-label, #334155)"
              >
                {pt.label}
              </text>
              {active && (
                <g
                  transform={`translate(${Math.min(252, Math.max(36, pt.x - 42))}, ${Math.max(2, pt.y - 36)})`}
                >
                  <g className="rl-tooltip-pop">
                    <rect width="98" height="28" rx="8" fill="#161922" stroke="rgba(255,255,255,0.22)" />
                    <text x="49" y="18" textAnchor="middle" fontSize="11" fontWeight="700" fill="#ffffff">
                      {pt.label} {pt.pct}% ({pt.done}/{pt.done + pt.pending})
                    </text>
                  </g>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
