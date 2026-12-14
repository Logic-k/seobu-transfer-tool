import React, { useState } from 'react';
import {
  BookCheck,
  BookOpen,
  Bot,
  Calculator,
  ClipboardCheck,
  FileCheck2,
  FolderDown,
  LayoutDashboard,
  Minus,
  Plus,
  Printer,
  ShieldCheck,
  Type,
  UserCog,
} from 'lucide-react';
import type { Update } from '@tauri-apps/plugin-updater';
import { EducationOffice, LocalAiConfig, TabId, TextScale, UserMode } from '../types/transfer';
import { OFFICE_LABELS } from '../data/schools';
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
  localAiConfig: LocalAiConfig;
  onToggleLocalAi: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: TabId; label: string; sub: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: '장학사 서류검토 현황판', sub: '관내 학교 접수·보완관리', icon: LayoutDashboard },
  { id: 'qaAssistant', label: '교원·교장 문의 근거응대', sub: 'PDF 근거·Jev 즉시판별', icon: BookCheck },
  { id: 'regulations', label: '법령·기준·급지 조회', sub: '별표1~9·신구대비·중복표', icon: BookOpen },
  { id: 'calculator', label: '무기명 전보 시뮬레이터', sub: '사정점·도래시기·청간', icon: Calculator },
  { id: 'auditor', label: '서류 오류 자동검토기', sub: '명부·가산점·충원계획표', icon: FileCheck2 },
  { id: 'forms', label: '서식·NEIS·일정 안내', sub: '서식1~8-6·매뉴얼', icon: ClipboardCheck },
  { id: 'resources', label: '교육청 공개자료 허브', sub: '원클릭 다운로드·링크', icon: FolderDown },
  { id: 'localAi', label: '로컬 AI 보조 (선택)', sub: '127.0.0.1 전용', icon: Bot },
];

const OFFICES: EducationOffice[] = ['서부', '남부', '북부', '동래', '해운대'];

const SCALE_STEPS: { value: TextScale; label: string; pct: string }[] = [
  { value: 'normal', label: '보통', pct: '100%' },
  { value: 'large', label: '크게', pct: '115%' },
  { value: 'xlarge', label: '더 크게', pct: '130%' },
  { value: 'xxlarge', label: '특대', pct: '145%' },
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
  localAiConfig,
  onToggleLocalAi,
  children,
}) => {
  const [availableUpdate, setAvailableUpdate] = useState<Update | null>(null);
  const scaleIdx = Math.max(0, SCALE_STEPS.findIndex((s) => s.value === textScale));
  const currentScaleInfo = SCALE_STEPS[scaleIdx] ?? SCALE_STEPS[0];
  const visibleNavItems = localAiConfig.enabled
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.id !== 'localAi');

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f3f5f8] text-slate-900">
      {/* Official Government-style Left Sidebar */}
      <aside className="w-full lg:w-[17rem] bg-navy-900 text-white flex flex-col shrink-0 border-r border-navy-800">
        <div className="px-4 py-3.5 border-b border-navy-700 bg-[#152b4b]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-busan-600 border border-blue-400/50 flex items-center justify-center font-extrabold text-xs tracking-tighter">
              부산
            </div>
            <div>
              <div className="text-[11px] text-blue-200 font-semibold">
                2027학년도 유·초등교원
              </div>
              <h1 className="text-sm font-bold leading-tight">
                전보업무 지원·검토 시스템
              </h1>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] bg-navy-800 border border-navy-600 text-emerald-300 px-2 py-1 rounded">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>비식별(무기명) · PC 로컬 처리</span>
          </div>
        </div>

        {/* Mode & Office */}
        <div className="p-3 border-b border-navy-700 space-y-2.5 bg-navy-800/50">
          <div>
            <div className="text-[11px] text-slate-300 font-bold mb-1">담당자 권한 모드</div>
            <div className="grid grid-cols-2 gap-1 bg-navy-900 p-0.5 rounded border border-navy-700">
              <button
                type="button"
                onClick={() => onUserModeChange('assistant')}
                className={`px-2 py-1.5 rounded text-xs font-bold transition ${
                  userMode === 'assistant'
                    ? 'bg-busan-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                실무사 보조
              </button>
              <button
                type="button"
                onClick={() => onUserModeChange('supervisor')}
                className={`px-2 py-1.5 rounded text-xs font-bold transition inline-flex items-center justify-center gap-1 ${
                  userMode === 'supervisor'
                    ? 'bg-amber-400 text-navy-900'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <UserCog className="w-3.5 h-3.5" />
                장학사 관리
              </button>
            </div>
          </div>

          <div>
            <label className="text-[11px] text-slate-300 font-bold block mb-1">
              관할 교육지원청
            </label>
            <select
              aria-label="관할 교육지원청 선택"
              value={selectedOffice}
              onChange={(e) => onOfficeChange(e.target.value as EducationOffice)}
              className="w-full bg-navy-900 border border-navy-600 text-white text-xs font-semibold rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-400"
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
        <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
          {visibleNavItems.map((item, index) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const isAiTab = item.id === 'localAi';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full text-left px-3 py-2 rounded flex items-start gap-2.5 border-l-4 transition ${
                  active
                    ? 'bg-[#254778] text-white border-amber-400 font-bold'
                    : 'border-transparent text-slate-200 hover:bg-navy-800 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-amber-300' : 'text-blue-300'}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] leading-snug flex items-start justify-between gap-1">
                    <span className="break-keep leading-snug">
                      {index + 1}. {item.label}
                    </span>
                    {isAiTab && (
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded font-bold shrink-0 ${
                          localAiConfig.enabled
                            ? 'bg-emerald-600 text-white'
                            : 'bg-navy-700 text-slate-300'
                        }`}
                      >
                        {localAiConfig.enabled ? 'ON' : 'OFF'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-300/90 break-keep leading-snug mt-0.5">{item.sub}</div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="px-3 py-2.5 border-t border-navy-700 bg-[#152b4b] text-[11px] text-slate-300 space-y-0.5">
          <div>근거: 2027학년도 인사관리(세부)기준</div>
          <div>전보서류작성요령(2026.11.) 기준</div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b-2 border-navy-900 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-10">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`px-2.5 py-0.5 rounded text-xs font-bold border ${
                userMode === 'supervisor'
                  ? 'bg-amber-50 text-amber-900 border-amber-400'
                  : 'bg-blue-50 text-busan-700 border-blue-300'
              }`}
            >
              {userMode === 'supervisor' ? '장학사 관리자 모드' : '실무사 보조 모드'}
            </span>
            <span className="text-sm font-bold text-navy-900">
              {OFFICE_LABELS[selectedOffice]}
            </span>
            <span className="text-xs text-slate-500 hidden md:inline">
              | 성명·주민번호 없이 관리코드(#)로만 처리
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleLocalAi}
              className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded border ${
                localAiConfig.enabled
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-900 hover:bg-emerald-100'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
              title="선택 기능: PC 로컬 AI(127.0.0.1) 메뉴 표시 및 설정"
            >
              <Bot className="w-3.5 h-3.5 text-navy-900" />
              로컬 AI: {localAiConfig.enabled ? 'ON' : 'OFF'}
            </button>
            <div
              className="inline-flex items-center rounded border border-slate-300 bg-white overflow-hidden"
              role="group"
              aria-label="글자 크기 조절"
            >
              <button
                type="button"
                aria-label="글자 크기 축소"
                disabled={scaleIdx <= 0}
                onClick={() => onChangeTextScale(SCALE_STEPS[Math.max(0, scaleIdx - 1)].value)}
                className="px-2 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:hover:bg-white border-r border-slate-300"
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
                  글자: {currentScaleInfo.label} ({currentScaleInfo.pct})
                </span>
              </button>
              <button
                type="button"
                aria-label="글자 크기 확대"
                disabled={scaleIdx >= SCALE_STEPS.length - 1}
                onClick={() =>
                  onChangeTextScale(SCALE_STEPS[Math.min(SCALE_STEPS.length - 1, scaleIdx + 1)].value)
                }
                className="px-2 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:hover:bg-white border-l border-slate-300"
                title="글자 크게 (Alt + +)"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
              title="현재 화면 인쇄"
            >
              <Printer className="w-3.5 h-3.5 text-navy-900" />
              인쇄
            </button>
            <UpdateHeaderButton onFoundUpdate={setAvailableUpdate} />
          </div>
        </header>

        <UpdateBanner update={availableUpdate} onDismiss={() => setAvailableUpdate(null)} />

        <div className="flex-1 p-4 lg:p-5 max-w-[104rem] w-full mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
};
