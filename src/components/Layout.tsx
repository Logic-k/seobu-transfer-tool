import React, { useEffect, useState } from 'react';
import {
  BookCheck,
  BookOpen,
  Bot,
  Calculator,
  ClipboardCheck,
  FileCheck2,
  FolderDown,
  GraduationCap,
  LayoutDashboard,
  LayoutGrid,
  Minus,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Printer,
  Scale,
  ShieldCheck,
  Sparkles,
  Type,
  UserCog,
} from 'lucide-react';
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
  onToggleUiTheme: () => void;
  onSelectSchool: (schoolId: string) => void;
  localAiConfig: LocalAiConfig;
  onToggleLocalAi: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: TabId;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  isAssistantPriority?: boolean;
}[] = [
  { id: 'dashboard', label: '장학사 서류검토 현황판', sub: '관내 학교 접수·보완관리', icon: LayoutDashboard },
  { id: 'qaAssistant', label: '교원·교장 문의 근거응대', sub: 'PDF 통합검색·저장함', icon: BookCheck },
  { id: 'regulations', label: '법령·기준·급지 조회', sub: '별표1~9·신구대비·중복표', icon: BookOpen },
  { id: 'calculator', label: '무기명 전보 시뮬레이터', sub: '사정점·도래시기·청간', icon: Calculator },
  { id: 'auditor', label: '서류 오류 자동검토기', sub: '명부·가산점·충원계획표', icon: FileCheck2 },
  { id: 'forms', label: '서식·NEIS·일정 안내', sub: '서식1~8-6·매뉴얼', icon: ClipboardCheck },
  { id: 'resources', label: '교육청 공개자료 허브', sub: '원클릭 다운로드·링크', icon: FolderDown },
  { id: 'assistantGuide', label: '실무사 업무가이드', sub: '개념·서류해부·할일·응대', icon: GraduationCap, isAssistantPriority: true },
  { id: 'lawVault', label: '법령·규약·내 자료실', sub: '법령·서부청·개인노트북', icon: Scale, isAssistantPriority: true },
  { id: 'localAi', label: '로컬 AI 보조 (선택)', sub: '127.0.0.1 전용', icon: Bot },
];

const OFFICES: EducationOffice[] = ['서부', '남부', '북부', '동래', '해운대'];

const SCALE_STEPS: { value: TextScale; label: string; pct: string }[] = [
  { value: 'normal', label: '보통', pct: '100%' },
  { value: 'large', label: '크게', pct: '115%' },
  { value: 'xlarge', label: '더 크게', pct: '130%' },
  { value: 'xxlarge', label: '특대', pct: '145%' },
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
  onToggleUiTheme,
  onSelectSchool,
  localAiConfig,
  onToggleLocalAi,
  children,
}) => {
  const [availableUpdate, setAvailableUpdate] = useState<Update | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [promptText, setPromptText] = useState(SEARCH_PROMPTS[0]);

  const isGlass = uiTheme === 'glass';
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
    let pIdx = 0;
    let cIdx = SEARCH_PROMPTS[0].length;
    let deleting = true;
    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      const target = SEARCH_PROMPTS[pIdx];
      if (deleting) {
        cIdx = Math.max(0, cIdx - 1);
        setPromptText(cIdx > 0 ? target.slice(0, cIdx) : '학교명·조문·서식 빠른 검색...');
        if (cIdx === 0) {
          deleting = false;
          pIdx = (pIdx + 1) % SEARCH_PROMPTS.length;
          timer = setTimeout(tick, 350);
          return;
        }
        timer = setTimeout(tick, 24);
      } else {
        cIdx += 1;
        setPromptText(target.slice(0, cIdx));
        if (cIdx >= target.length) {
          deleting = true;
          timer = setTimeout(tick, 1800);
          return;
        }
        timer = setTimeout(tick, 55);
      }
    };

    timer = setTimeout(tick, 2200);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      className={`min-h-screen overflow-x-clip flex flex-col lg:flex-row text-slate-900 ${
        isGlass ? 'p-2.5 sm:p-3.5 lg:p-4 gap-3.5' : 'bg-[#f3f5f8]'
      }`}
    >
      {/* Subtle Ambient Shapes for Gov Warm Glass Refraction */}
      {isGlass && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10 no-print" aria-hidden="true">
          <svg className="w-full h-full opacity-55" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="govAmbientWarm" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#94785c" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#d4b99c" stopOpacity="0.06" />
              </linearGradient>
              <linearGradient id="govAmbientCool" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.14" />
              </linearGradient>
            </defs>
            <circle cx="220" cy="160" r="260" fill="url(#govAmbientCool)" />
            <circle cx="1220" cy="220" r="300" fill="url(#govAmbientWarm)" />
            <rect x="80" y="540" width="520" height="280" rx="48" fill="url(#govAmbientWarm)" />
            <circle cx="1080" cy="740" r="240" fill="url(#govAmbientCool)" />
          </svg>
        </div>
      )}

      {/* Left Sidebar (Floating Glass in glass mode, Solid Navy in classic mode) */}
      <aside
        className={`${
          sidebarOpen ? 'flex' : 'hidden'
        } w-full lg:w-[clamp(216px,16rem,264px)] flex-col shrink-0 transition-all ${
          isGlass
            ? 'glass-shell rounded-3xl overflow-hidden lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)]'
            : 'bg-navy-900 text-white border-r border-navy-800'
        }`}
      >
        {/* Brand Badge */}
        <div
          className={`px-4 py-3.5 ${
            isGlass
              ? 'bg-gradient-to-br from-navy-900 via-[#1f3b64] to-[#0f766e] text-white'
              : 'border-b border-navy-700 bg-[#152b4b] text-white'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center font-extrabold text-xs tracking-tighter shadow-sm">
              부산
            </div>
            <div>
              <div className="text-[11px] text-blue-100 font-semibold">
                2027학년도 유·초등교원
              </div>
              <h1 className="text-sm font-bold leading-tight">
                전보업무 지원·검토 시스템
              </h1>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] bg-black/20 border border-white/15 text-emerald-200 px-2.5 py-1 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>비식별(무기명) · PC 로컬 처리</span>
          </div>
        </div>

        {/* Mode & Office */}
        <div
          className={`p-3 space-y-2.5 ${
            isGlass
              ? 'border-b border-white/60 bg-white/35'
              : 'border-b border-navy-700 bg-navy-800/50'
          }`}
        >
          <div>
            <div
              className={`text-[11px] font-bold mb-1 ${
                isGlass ? 'text-slate-700' : 'text-slate-300'
              }`}
            >
              담당자 권한 모드
            </div>
            <div
              className={`grid grid-cols-2 gap-1 p-0.5 ${
                isGlass
                  ? 'glass-sub rounded-full'
                  : 'bg-navy-900 rounded border border-navy-700'
              }`}
            >
              <button
                type="button"
                onClick={() => onUserModeChange('assistant')}
                className={`px-2 py-1.5 text-xs font-bold transition ${
                  isGlass ? 'rounded-full' : 'rounded'
                } ${
                  userMode === 'assistant'
                    ? isGlass
                      ? 'bg-navy-900 text-white shadow-sm'
                      : 'bg-busan-600 text-white'
                    : isGlass
                    ? 'text-slate-700 hover:bg-white/60'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                실무사 보조
              </button>
              <button
                type="button"
                onClick={() => onUserModeChange('supervisor')}
                className={`px-2 py-1.5 text-xs font-bold transition inline-flex items-center justify-center gap-1 ${
                  isGlass ? 'rounded-full' : 'rounded'
                } ${
                  userMode === 'supervisor'
                    ? isGlass
                      ? 'bg-amber-400 text-navy-900 shadow-sm'
                      : 'bg-amber-400 text-navy-900'
                    : isGlass
                    ? 'text-slate-700 hover:bg-white/60'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <UserCog className="w-3.5 h-3.5" />
                장학사 관리
              </button>
            </div>
          </div>

          <div>
            <label
              className={`text-[11px] font-bold block mb-1 ${
                isGlass ? 'text-slate-700' : 'text-slate-300'
              }`}
            >
              관할 교육지원청
            </label>
            <select
              aria-label="관할 교육지원청 선택"
              value={selectedOffice}
              onChange={(e) => onOfficeChange(e.target.value as EducationOffice)}
              className={`w-full text-xs font-bold px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                isGlass
                  ? 'glass-sub rounded-xl text-navy-900'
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

        {/* Navigation Menu */}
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
                className={`w-full text-left px-3 py-2 flex items-start gap-2.5 transition ${
                  isGlass
                    ? `rounded-2xl ${
                        active
                          ? 'bg-white/95 text-navy-900 shadow-sm border border-white font-extrabold'
                          : 'text-slate-800 hover:bg-white/55 border border-transparent'
                      }`
                    : `rounded border-l-4 ${
                        active
                          ? 'bg-[#254778] text-white border-amber-400 font-bold'
                          : 'border-transparent text-slate-200 hover:bg-navy-800 hover:text-white'
                      }`
                }`}
              >
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    isGlass
                      ? active
                        ? 'text-teal-700'
                        : 'text-navy-900/75'
                      : active
                      ? 'text-amber-300'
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
                            ? 'bg-teal-600 text-white'
                            : isGlass
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-teal-900/70 text-teal-200'
                        }`}
                      >
                        실무사
                      </span>
                    )}
                    {isAiTab && (
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 ${
                          localAiConfig.enabled
                            ? 'bg-emerald-600 text-white'
                            : isGlass
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-navy-700 text-slate-300'
                        }`}
                      >
                        {localAiConfig.enabled ? 'ON' : 'OFF'}
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[11px] break-keep leading-snug mt-0.5 ${
                      isGlass
                        ? active
                          ? 'text-slate-600 font-medium'
                          : 'text-slate-600'
                        : 'text-slate-300/90'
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
            isGlass
              ? 'border-t border-white/60 bg-white/30 text-slate-700 font-medium'
              : 'border-t border-navy-700 bg-[#152b4b] text-slate-300'
          }`}
        >
          <div>근거: 2027학년도 인사관리(세부)기준</div>
          <div>전보서류작성요령(2026.11.) 기준</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 gap-3.5">
        {/* Top Floating Glass Bar */}
        <header
          className={`px-3.5 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2.5 sticky z-20 ${
            isGlass
              ? 'glass-shell rounded-2xl top-2.5'
              : 'bg-white border-b-2 border-navy-900 top-0'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label={sidebarOpen ? '좌측 메뉴 접기' : '좌측 메뉴 펼치기'}
              title={sidebarOpen ? '좌측 메뉴 접기 (넓은 화면)' : '좌측 메뉴 펼치기'}
              className={`p-1.5 border transition shrink-0 ${
                isGlass
                  ? 'rounded-xl bg-white/80 border-white text-navy-900 hover:bg-white shadow-sm'
                  : 'rounded bg-slate-100 border-slate-300 text-navy-900 hover:bg-slate-200'
              }`}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>
            <span
              className={`px-2.5 py-0.5 text-xs font-bold border shrink-0 ${
                isGlass ? 'rounded-full' : 'rounded'
              } ${
                userMode === 'supervisor'
                  ? 'bg-amber-50 text-amber-900 border-amber-400'
                  : 'bg-blue-50 text-busan-700 border-blue-300'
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
              isGlass
                ? 'rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.10] border border-white/75'
                : 'rounded bg-slate-100 hover:bg-slate-200 border border-slate-300'
            }`}
            title="학교명·메뉴 빠른 검색 팔레트 열기 (Ctrl+K)"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-4 h-4 rounded-full ai-orb shrink-0" />
              <span className="text-xs font-medium text-slate-700 truncate">{promptText}</span>
            </span>
            <kbd
              className={`px-2 py-0.5 text-[11px] font-mono font-bold text-slate-700 shrink-0 ${
                isGlass ? 'rounded-full bg-white/80' : 'rounded bg-white border border-slate-300'
              }`}
            >
              Ctrl+K
            </kbd>
          </button>

          {/* Right Toolbar Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleUiTheme}
              className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 border transition ${
                isGlass
                  ? 'rounded-full bg-white/80 border-white text-navy-900 hover:bg-white shadow-sm'
                  : 'rounded bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
              }`}
              title="화면 디자인 테마 전환 (공무 웜 글래스 ↔ 공무 클래식)"
            >
              {isGlass ? (
                <Sparkles className="w-3.5 h-3.5 text-teal-700" />
              ) : (
                <LayoutGrid className="w-3.5 h-3.5 text-navy-900" />
              )}
              {isGlass ? '웜 글래스' : '클래식'}
            </button>

            <button
              type="button"
              onClick={onToggleLocalAi}
              className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 border ${
                isGlass ? 'rounded-full' : 'rounded'
              } ${
                localAiConfig.enabled
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-900 hover:bg-emerald-100'
                  : 'bg-white/80 border-slate-300 text-slate-700 hover:bg-white'
              }`}
              title="선택 기능: PC 로컬 AI(127.0.0.1) 메뉴 표시 및 설정"
            >
              <Bot className="w-3.5 h-3.5 text-navy-900" />
              로컬 AI: {localAiConfig.enabled ? 'ON' : 'OFF'}
            </button>

            <div
              className={`inline-flex items-center border border-slate-300/80 bg-white/85 overflow-hidden ${
                isGlass ? 'rounded-full' : 'rounded'
              }`}
              role="group"
              aria-label="글자 크기 조절"
            >
              <button
                type="button"
                aria-label="글자 크기 축소"
                disabled={scaleIdx <= 0}
                onClick={() => onChangeTextScale(SCALE_STEPS[Math.max(0, scaleIdx - 1)].value)}
                className="px-2 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:hover:bg-transparent border-r border-slate-300/70"
                title="글자 작게 (Alt + -)"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeTextScale(SCALE_STEPS[(scaleIdx + 1) % SCALE_STEPS.length].value)}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 hover:bg-slate-100 text-slate-800 whitespace-nowrap"
                title="클릭하여 글자 크기 단계 순환 (Alt + +/- 확대·축소, Alt + 0 초기화)"
              >
                <Type className="w-3.5 h-3.5 text-navy-900 shrink-0" />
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
                className="px-2 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:hover:bg-transparent border-l border-slate-300/70"
                title="글자 크게 (Alt + +)"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 border border-slate-300/80 bg-white/85 hover:bg-white text-slate-700 ${
                isGlass ? 'rounded-full' : 'rounded'
              }`}
              title="현재 화면 인쇄"
            >
              <Printer className="w-3.5 h-3.5 text-navy-900" />
              인쇄
            </button>
            <UpdateHeaderButton onFoundUpdate={setAvailableUpdate} />
          </div>
        </header>

        <UpdateBanner update={availableUpdate} onDismiss={() => setAvailableUpdate(null)} />

        {/* Main Workspace Container */}
        <div
          className={`flex-1 max-w-[104rem] w-full mx-auto ${
            isGlass
              ? 'glass-shell glass-workspace rounded-[28px] p-4 lg:p-6'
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
