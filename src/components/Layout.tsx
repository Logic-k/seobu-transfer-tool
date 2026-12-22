import React, { useEffect, useState } from 'react';
import {
  Award,
  BookCheck,
  BookOpen,
  Bot,
  Calculator,
  ClipboardCheck,
  Cloud,
  CloudOff,
  Eye,
  FileCheck2,
  FolderDown,
  Glasses,
  GraduationCap,
  LayoutDashboard,
  LayoutGrid,
  Minus,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Printer,
  Scale,
  ShieldCheck,
  Sun,
  Type,
  UserCog,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Update } from '@tauri-apps/plugin-updater';
import {
  EducationOffice,
  LocalAiConfig,
  TabId,
  TextScale,
  UiTheme,
  UserMode,
} from '../types/transfer';
import { OFFICE_LABELS } from '../data/schools';
import { CommandPalette } from './CommandPalette';
import { AppBrandLogo, SlidingSegmented } from './RenderLoopPrimitives';
import { UpdateBanner, UpdateHeaderButton } from './UpdateBanner';

interface LayoutProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  userMode: UserMode;
  onUserModeChange: (mode: UserMode) => void;
  selectedOffice: EducationOffice;
  onOfficeChange: (office: EducationOffice) => void;
  textScale: TextScale;
  onChangeTextScale: (scale: TextScale) => void;
  uiTheme: UiTheme;
  onChangeUiTheme: (theme: UiTheme) => void;
  warmFilter: boolean;
  onToggleWarmFilter: () => void;
  onSelectSchool: (schoolId: string) => void;
  localAiConfig: LocalAiConfig;
  onToggleLocalAi: () => void;
  syncStatusLabel: string;
  syncConnected: boolean;
  syncBusy: boolean;
  onOpenSyncModal: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: TabId;
  label: string;
  sub: string;
  icon: LucideIcon;
  isAssistantPriority?: boolean;
}[] = [
  { id: 'dashboard', label: '장학사 서류검토 현황판', sub: '관내 학교 접수·보완관리', icon: LayoutDashboard },
  { id: 'qaAssistant', label: '교원·교장 문의 근거응대', sub: 'PDF 통합검색·저장함', icon: BookCheck },
  { id: 'regulations', label: '법령·기준·급지 조회', sub: '별표1~9·신구대비·중복표', icon: BookOpen },
  { id: 'bonusCalc', label: '가산점 자동계산·근거', sub: '예외·중복 매트릭스·원문', icon: Award },
  { id: 'calculator', label: '무기명 전보 시뮬레이터', sub: '사정점·도래시기·청간', icon: Calculator },
  { id: 'auditor', label: '서류 오류 자동검토기', sub: '명부·가산점·충원계획표', icon: FileCheck2 },
  { id: 'forms', label: '서식·NEIS·일정 안내', sub: '서식1~8-6·매뉴얼', icon: ClipboardCheck },
  { id: 'resources', label: '교육청 공개자료 허브', sub: '원클릭 다운로드·링크', icon: FolderDown },
  { id: 'assistantGuide', label: '실무사 업무가이드', sub: '개념·서류해부·할일·응대', icon: GraduationCap, isAssistantPriority: true },
  { id: 'lawVault', label: '법령·규약·내 자료실', sub: '법령·서부청·개인노트북', icon: Scale, isAssistantPriority: true },
  { id: 'localAi', label: 'AI 보조 (선택)', sub: '로컬 AI · 클라우드 API', icon: Bot },
];

const OFFICES: EducationOffice[] = ['서부', '남부', '북부', '동래', '해운대'];

const SCALE_STEPS: { value: TextScale; label: string; pct: string }[] = [
  { value: 'normal', label: '보통', pct: '100%' },
  { value: 'large', label: '크게', pct: '115%' },
  { value: 'xlarge', label: '더 크게', pct: '130%' },
  { value: 'xxlarge', label: '특대', pct: '145%' },
];

const THEME_OPTIONS: {
  id: UiTheme;
  label: string;
  icon: LucideIcon;
}[] = [
  { id: 'paper', label: '눈 편함', icon: Eye },
  { id: 'renderloop', label: '라이트', icon: Sun },
  { id: 'dark', label: '다크', icon: Moon },
  { id: 'classic', label: '클래식', icon: LayoutGrid },
];

const SEARCH_PROMPTS = [
  '부민초 2027 급지조정 확인...',
  '실무사 전보서류·초빙·계약제 개념 보기...',
  '교육공무원법·서부청 유초등인사자료실...',
  '보직교사 + 학폭 가산점 중복 여부...',
  '서식 1-5 충원세부계획표 A3 출력...',
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onTabChange,
  userMode,
  onUserModeChange,
  selectedOffice,
  onOfficeChange,
  textScale,
  onChangeTextScale,
  uiTheme,
  onChangeUiTheme,
  warmFilter,
  onToggleWarmFilter,
  onSelectSchool,
  localAiConfig,
  onToggleLocalAi,
  syncStatusLabel,
  syncConnected,
  syncBusy,
  onOpenSyncModal,
  children,
}) => {
  const [availableUpdate, setAvailableUpdate] = useState<Update | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [promptIndex, setPromptIndex] = useState(0);

  const isModern = uiTheme !== 'classic';
  const isPaper = uiTheme === 'paper';
  const isDark = uiTheme === 'dark';
  const scaleIdx = Math.max(0, SCALE_STEPS.findIndex((s) => s.value === textScale));
  const currentScaleInfo = SCALE_STEPS[scaleIdx] ?? SCALE_STEPS[0];
  const baseNavItems = localAiConfig.enabled
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.id !== 'localAi');
  const visibleNavItems =
    userMode === 'assistant'
      ? [
          ...baseNavItems.filter((item) => item.isAssistantPriority),
          ...baseNavItems.filter((item) => !item.isAssistantPriority),
        ]
      : baseNavItems;

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setPromptIndex((prev) => (prev + 1) % SEARCH_PROMPTS.length);
    }, 3800);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className={`min-h-screen overflow-x-clip flex flex-col lg:flex-row ${
        isDark
          ? 'text-slate-100 p-2.5 sm:p-3.5 lg:p-4 gap-3.5'
          : isPaper
          ? 'text-[#1e2421] p-2.5 sm:p-3.5 lg:p-4 gap-3.5'
          : isModern
          ? 'text-slate-900 p-2.5 sm:p-3.5 lg:p-4 gap-3.5'
          : 'text-slate-900 bg-[#f3f5f8]'
      }`}
    >
      {/* Left Sidebar: Warm Charcoal (Paper) / Detached Dark Rail (Light/Dark) / Classic Solid Navy */}
      <aside
        className={`${
          sidebarOpen
            ? 'flex w-full lg:w-[clamp(238px,17.2rem,282px)]'
            : 'hidden lg:flex lg:w-[68px]'
        } flex-col shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isPaper
            ? 'bg-[#1e2421] text-[#ece7dd] border border-white/10 rounded-2xl shadow-xl overflow-hidden lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)]'
            : isModern
            ? 'bg-[#161922] text-slate-100 border border-white/10 rounded-2xl shadow-xl overflow-hidden lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)]'
            : 'bg-navy-900 text-white border-r border-navy-800'
        }`}
      >
        {sidebarOpen ? (
          <>
            {/* Brand Header */}
            <div
              className={`px-4 py-3.5 ${
                isPaper
                  ? 'border-b border-white/10 bg-gradient-to-br from-[#232b27] via-[#1e2421] to-[#172824]'
                  : isModern
                  ? 'border-b border-white/10 bg-gradient-to-br from-[#1b2232] via-[#161c28] to-[#122628]'
                  : 'border-b border-navy-700 bg-[#152b4b]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <AppBrandLogo size={38} />
                <div className="min-w-0">
                  <div className="text-[11px] text-amber-300/95 font-bold">
                    2027학년도 유·초등교원
                  </div>
                  <h1 className="text-sm font-extrabold leading-tight text-white">
                    전보업무 지원·검토 시스템
                  </h1>
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-1.5 text-[11px] bg-white/[0.06] border border-white/10 text-emerald-300 px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>비식별(무기명) · PC 로컬 처리</span>
              </div>
            </div>

            {/* Mode & Office */}
            <div
              className={`p-3 space-y-2.5 ${
                isModern
                  ? 'border-b border-white/10 bg-white/[0.02]'
                  : 'border-b border-navy-700 bg-navy-800/50'
              }`}
            >
              <div>
                <div className="text-[11px] font-bold mb-1 text-slate-300">
                  담당자 권한 모드
                </div>
                <div
                  className={`grid grid-cols-2 gap-1 p-0.5 ${
                    isModern
                      ? 'bg-black/35 border border-white/10 rounded-full'
                      : 'bg-navy-900 rounded border border-navy-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onUserModeChange('assistant')}
                    className={`rl-press px-2 py-1.5 text-xs font-bold ${
                      isModern ? 'rounded-full' : 'rounded'
                    } ${
                      userMode === 'assistant'
                        ? isModern
                          ? 'bg-teal-500 text-[#0b1314] shadow-sm'
                          : 'bg-busan-600 text-white'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    실무사 보조
                  </button>
                  <button
                    type="button"
                    onClick={() => onUserModeChange('supervisor')}
                    className={`rl-press px-2 py-1.5 text-xs font-bold inline-flex items-center justify-center gap-1 ${
                      isModern ? 'rounded-full' : 'rounded'
                    } ${
                      userMode === 'supervisor'
                        ? 'bg-amber-400 text-[#111318] shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    <UserCog className="w-3.5 h-3.5" strokeWidth={1.75} />
                    장학사 관리
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold block mb-1 text-slate-300">
                  관할 교육지원청
                </label>
                <select
                  aria-label="관할 교육지원청 선택"
                  value={selectedOffice}
                  onChange={(e) => onOfficeChange(e.target.value as EducationOffice)}
                  className={`w-full text-xs font-bold px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                    isModern
                      ? 'bg-[#0e1117] border border-white/15 rounded-xl text-white'
                      : 'bg-navy-900 border border-navy-600 text-white rounded'
                  }`}
                >
                  {OFFICES.map((o) => (
                    <option key={o} value={o}>
                      {OFFICE_LABELS[o]} ({o === '서부' ? '4구역' : '5구역'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Full Navigation Menu */}
            <nav className="flex-1 min-h-0 p-2.5 space-y-1 overflow-y-auto">
              {visibleNavItems.map((item, index) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const isAiTab = item.id === 'localAi';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    className={`group rl-press w-full text-left px-3 py-2 flex items-start gap-2.5 hover:translate-x-0.5 ${
                      isModern
                        ? `rounded-xl ${
                            active
                              ? 'bg-white/[0.12] text-white border border-white/15 font-extrabold shadow-sm'
                              : 'text-slate-300 hover:bg-white/[0.06] hover:text-white border border-transparent'
                          }`
                        : `rounded border-l-4 ${
                            active
                              ? 'bg-[#254778] text-white border-amber-400 font-bold'
                              : 'border-transparent text-slate-200 hover:bg-navy-800 hover:text-white'
                          }`
                    }`}
                  >
                    <Icon
                      strokeWidth={1.75}
                      className={`w-4 h-4 mt-0.5 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                        active
                          ? 'text-amber-400'
                          : isModern
                          ? 'text-slate-400'
                          : 'text-blue-300'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] leading-snug flex items-start justify-between gap-1">
                        <span className="break-keep leading-snug">
                          {index + 1}. {item.label}
                        </span>
                        {item.isAssistantPriority && (
                          <span
                            className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 ${
                              userMode === 'assistant'
                                ? 'bg-teal-500 text-[#0b1314]'
                                : 'bg-teal-900/75 text-teal-200 border border-teal-500/30'
                            }`}
                          >
                            실무사
                          </span>
                        )}
                        {isAiTab && (
                          <span
                            className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 ${
                              localAiConfig.enabled
                                ? 'bg-emerald-500 text-[#0b1314]'
                                : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            {localAiConfig.enabled ? 'ON' : 'OFF'}
                          </span>
                        )}
                      </div>
                      <div
                        className={`text-[11px] break-keep leading-snug mt-0.5 ${
                          active ? 'text-slate-200 font-medium' : 'text-slate-400'
                        }`}
                      >
                        {item.sub}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>

            <div
              className={`px-3.5 py-2.5 text-[11px] space-y-0.5 ${
                isModern
                  ? 'border-t border-white/10 bg-black/20 text-slate-400'
                  : 'border-t border-navy-700 bg-[#152b4b] text-slate-300'
              }`}
            >
              <div>근거: 2027학년도 인사관리(세부)기준</div>
              <div>전보서류작성요령(2026.11.) 기준</div>
            </div>
          </>
        ) : (
          /* Dealwell-inspired 68px Slim Icon Rail when collapsed on desktop */
          <div className="flex flex-col items-center py-3 gap-2.5 flex-1 min-h-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              title="사이드바 펼치기"
              aria-label="사이드바 펼치기"
              className="p-1 rounded-xl hover:bg-white/10 transition"
            >
              <AppBrandLogo size={34} />
            </button>

            <button
              type="button"
              onClick={() =>
                onUserModeChange(userMode === 'assistant' ? 'supervisor' : 'assistant')
              }
              title={
                userMode === 'assistant'
                  ? '현재: 실무사 보조 (클릭하여 장학사 모드로 전환)'
                  : '현재: 장학사 관리 (클릭하여 실무사 모드로 전환)'
              }
              className={`w-10 h-7 rounded-full text-[10px] font-extrabold border transition ${
                userMode === 'assistant'
                  ? 'bg-teal-500 text-[#0b1314] border-teal-400'
                  : 'bg-amber-400 text-[#111318] border-amber-300'
              }`}
            >
              {userMode === 'assistant' ? '실무' : '장학'}
            </button>

            <div className="w-8 h-px bg-white/10" />

            <nav className="flex-1 min-h-0 w-full flex flex-col items-center gap-1.5 overflow-y-auto px-2 py-1">
              {visibleNavItems.map((item, idx) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    title={`${idx + 1}. ${item.label} — ${item.sub}`}
                    aria-label={`${idx + 1}. ${item.label}`}
                    className={`rl-press w-11 h-11 rounded-xl flex items-center justify-center relative hover:scale-105 ${
                      active
                        ? 'bg-amber-400 text-[#111318] shadow-md'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={1.75} />
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              title="사이드바 펼치기"
              aria-label="사이드바 펼치기"
              className="w-10 h-10 rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/15 flex items-center justify-center text-slate-200"
            >
              <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 gap-3.5">
        {/* Top Floating Bar */}
        <header
          className={`px-3.5 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2.5 sticky z-20 ${
            isModern
              ? 'glass-shell rounded-2xl top-2.5'
              : 'bg-white border-b-2 border-navy-900 top-0'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label={sidebarOpen ? '슬림 아이콘 레일로 접기' : '좌측 메뉴 펼치기'}
              title={sidebarOpen ? '슬림 아이콘 레일로 접기 (넓은 작업화면)' : '좌측 메뉴 펼치기'}
              className={`rl-press p-1.5 border shrink-0 ${
                isModern
                  ? 'rounded-xl bg-white border-slate-200 text-navy-900 hover:bg-slate-50 shadow-sm'
                  : 'rounded bg-slate-100 border-slate-300 text-navy-900 hover:bg-slate-200'
              }`}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
              )}
            </button>
            <span
              className={`px-2.5 py-0.5 text-xs font-bold border shrink-0 ${
                isModern ? 'rounded-full' : 'rounded'
              } ${
                userMode === 'supervisor'
                  ? isDark
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                    : 'bg-amber-50 text-amber-900 border-amber-300'
                  : isDark
                  ? 'bg-teal-500/20 text-teal-300 border-teal-400/40'
                  : 'bg-teal-50 text-teal-900 border-teal-300'
              }`}
            >
              {userMode === 'supervisor' ? '장학사 관리' : '실무사 보조'}
            </span>
            <span className="text-sm font-extrabold text-navy-900 whitespace-nowrap">
              {OFFICE_LABELS[selectedOffice]}
            </span>
          </div>

          {/* Center Glowing-Orb Ctrl+K Search Pill */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className={`w-full sm:w-auto sm:flex-1 sm:min-w-[160px] max-w-md flex items-center justify-between gap-2 px-3 py-1.5 text-left transition ${
              isDark
                ? 'rounded-full bg-white/[0.06] hover:bg-white/[0.11] border border-white/15 text-slate-200'
                : isModern
                ? 'rounded-full bg-slate-900/[0.045] hover:bg-slate-900/[0.08] border border-slate-900/10'
                : 'rounded bg-slate-100 hover:bg-slate-200 border border-slate-300'
            }`}
            title="학교명·메뉴 빠른 검색 팔레트 열기 (Ctrl+K)"
          >
            <span className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
              <span className="w-3.5 h-3.5 rounded-full ai-orb shrink-0" />
              <span
                key={promptIndex}
                className={`rl-prompt-slide block text-xs font-medium truncate ${
                  isDark ? 'text-slate-300' : 'text-slate-700'
                }`}
              >
                {SEARCH_PROMPTS[promptIndex]}
              </span>
            </span>
            <kbd
              className={`px-2 py-0.5 text-[11px] font-mono font-bold shrink-0 ${
                isDark
                  ? 'rounded-full bg-white/10 text-slate-200 border border-white/15'
                  : isModern
                  ? 'rounded-full bg-white text-slate-700 border border-slate-200'
                  : 'rounded bg-white text-slate-700 border border-slate-300'
              }`}
            >
              Ctrl+K
            </kbd>
          </button>

          {/* Right Toolbar Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Risemark Tactile Sliding 4-Mode Theme Switcher */}
            <SlidingSegmented
              ariaLabel="화면 테마 전환"
              value={uiTheme}
              onChange={onChangeUiTheme}
              darkTextClass={
                isDark ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-900'
              }
              options={THEME_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                return {
                  id: opt.id,
                  label: (
                    <>
                      <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>{opt.label}</span>
                    </>
                  ),
                };
              })}
            />

            <button
              type="button"
              onClick={onToggleWarmFilter}
              aria-pressed={warmFilter}
              className={`rl-press inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 border ${
                isModern ? 'rounded-full' : 'rounded'
              } ${
                warmFilter
                  ? isDark
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                    : 'bg-amber-100 border-amber-400 text-amber-950'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
              title="화면 전체에 부드러운 따뜻한 블루라이트 저감 필터를 덮습니다"
            >
              <Glasses className="w-3.5 h-3.5" strokeWidth={1.75} />
              따뜻한 필터
            </button>

            <button
              type="button"
              onClick={onOpenSyncModal}
              className={`rl-press inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 border ${
                isModern ? 'rounded-full' : 'rounded'
              } ${
                syncConnected
                  ? isDark
                    ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-400 text-emerald-900 hover:bg-emerald-100'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
              title="HomeDroid Tailscale Funnel(장학사 ↔ 실무사) 실시간 동기화 설정"
            >
              {syncConnected ? (
                <Cloud className={`w-3.5 h-3.5 ${syncBusy ? 'animate-pulse' : ''}`} strokeWidth={1.75} />
              ) : (
                <CloudOff className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
              {syncStatusLabel}
            </button>

            <button
              type="button"
              onClick={onToggleLocalAi}
              className={`rl-press inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 border ${
                isModern ? 'rounded-full' : 'rounded'
              } ${
                localAiConfig.enabled && localAiConfig.engine === 'cloud'
                  ? 'bg-amber-50 border-amber-400 text-amber-950 hover:bg-amber-100'
                  : localAiConfig.enabled
                  ? isDark
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-400 text-emerald-900 hover:bg-emerald-100'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
              title="선택 기능: AI 보조 메뉴 표시 및 설정. '클라우드'로 표시되면 질문이 외부로 전송됩니다"
            >
              <Bot className="w-3.5 h-3.5" strokeWidth={1.75} />
              AI: {!localAiConfig.enabled ? 'OFF' : localAiConfig.engine === 'cloud' ? '클라우드' : '로컬'}
            </button>

            <div
              className={`inline-flex items-center border overflow-hidden ${
                isDark
                  ? 'border-white/15 bg-[#1c2230]'
                  : 'border-slate-300/80 bg-white'
              } ${isModern ? 'rounded-full' : 'rounded'}`}
              role="group"
              aria-label="글자 크기 조절"
            >
              <button
                type="button"
                aria-label="글자 크기 축소"
                disabled={scaleIdx <= 0}
                onClick={() => onChangeTextScale(SCALE_STEPS[Math.max(0, scaleIdx - 1)].value)}
                className={`px-2 py-1 disabled:opacity-35 border-r ${
                  isDark
                    ? 'text-slate-200 hover:bg-white/10 border-white/10'
                    : 'text-slate-700 hover:bg-slate-100 border-slate-300/70'
                }`}
                title="글자 작게 (Alt + -)"
              >
                <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => onChangeTextScale(SCALE_STEPS[(scaleIdx + 1) % SCALE_STEPS.length].value)}
                className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 whitespace-nowrap ${
                  isDark
                    ? 'text-slate-100 hover:bg-white/10'
                    : 'text-slate-800 hover:bg-slate-100'
                }`}
                title="클릭하여 글자 크기 단계 순환 (Alt + +/- 확대·축소, Alt + 0 초기화)"
              >
                <Type className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>
                  {currentScaleInfo.label} ({currentScaleInfo.pct})
                </span>
              </button>
              <button
                type="button"
                aria-label="글자 크기 확대"
                disabled={scaleIdx >= SCALE_STEPS.length - 1}
                onClick={() =>
                  onChangeTextScale(SCALE_STEPS[Math.min(SCALE_STEPS.length - 1, scaleIdx + 1)].value)
                }
                className={`px-2 py-1 disabled:opacity-35 border-l ${
                  isDark
                    ? 'text-slate-200 hover:bg-white/10 border-white/10'
                    : 'text-slate-700 hover:bg-slate-100 border-slate-300/70'
                }`}
                title="글자 크게 (Alt + +)"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className={`rl-press inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 border ${
                isDark
                  ? 'border-white/15 bg-[#1c2230] hover:bg-white/10 text-slate-200'
                  : 'border-slate-300/80 bg-white hover:bg-slate-50 text-slate-700'
              } ${isModern ? 'rounded-full' : 'rounded'}`}
              title="현재 화면 인쇄"
            >
              <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
              인쇄
            </button>
            <UpdateHeaderButton onFoundUpdate={setAvailableUpdate} />
          </div>
        </header>

        <UpdateBanner update={availableUpdate} onDismiss={() => setAvailableUpdate(null)} />

        {/* Main Workspace Container */}
        <div
          className={`flex-1 max-w-[104rem] w-full mx-auto ${
            isModern
              ? 'glass-shell glass-workspace rounded-[22px] p-4 lg:p-6'
              : 'p-4 lg:p-5'
          }`}
        >
          <div key={activeTab} className="tab-fade-in">
            {children}
          </div>
        </div>
      </main>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        office={selectedOffice}
        localAiEnabled={localAiConfig.enabled}
        onNavigateTab={onTabChange}
        onSelectSchool={onSelectSchool}
      />
    </div>
  );
};
