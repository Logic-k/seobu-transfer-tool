import React, { useState } from 'react';
import {
  BookOpen,
  Calculator,
  ClipboardCheck,
  FileCheck2,
  FolderDown,
  LayoutDashboard,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import type { Update } from '@tauri-apps/plugin-updater';
import { EducationOffice, TabId, UserMode } from '../types/transfer';
import { OFFICE_LABELS } from '../data/schools';
import { UpdateBanner, UpdateHeaderButton } from './UpdateBanner';

interface LayoutProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  userMode: UserMode;
  onUserModeChange: (mode: UserMode) => void;
  selectedOffice: EducationOffice;
  onOfficeChange: (office: EducationOffice) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: TabId; label: string; sub: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: '장학사 검토 대시보드', sub: '관내 학교 현황·보완요청', icon: LayoutDashboard },
  { id: 'regulations', label: '법령·기준·급지 조회', sub: '294교·배점표·중복매트릭스', icon: BookOpen },
  { id: 'calculator', label: '무기명 시뮬레이터', sub: '사정점·도래시기·청간판정', icon: Calculator },
  { id: 'auditor', label: '서류 오류 자동검토', sub: '명부·가산점·충원계획표', icon: FileCheck2 },
  { id: 'forms', label: '서식·NEIS·일정 안내', sub: '서식1~8-6·교감/교사 매뉴얼', icon: ClipboardCheck },
  { id: 'resources', label: '자료실·다운로드 허브', sub: '부산교육청 공개자료·스크립트', icon: FolderDown },
];

const OFFICES: EducationOffice[] = ['서부', '남부', '북부', '동래', '해운대'];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onTabChange,
  userMode,
  onUserModeChange,
  selectedOffice,
  onOfficeChange,
  children,
}) => {
  const [availableUpdate, setAvailableUpdate] = useState<Update | null>(null);
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Sidebar */}
      <aside className="w-full lg:w-72 bg-navy-900 text-white flex flex-col shrink-0 shadow-xl">
        <div className="p-5 border-b border-navy-700">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-lg bg-busan-500 flex items-center justify-center font-bold text-white shadow">
              부산
            </div>
            <div>
              <div className="text-xs text-blue-200 font-medium tracking-wide">
                2027학년도 유·초등교원 전보
              </div>
              <h1 className="text-base font-bold leading-tight">
                전보인사 지원·검토 시스템
              </h1>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-1.5 text-xs bg-emerald-950/70 border border-emerald-700/60 text-emerald-200 px-2.5 py-1.5 rounded-md">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>비식별(무기명) · 100% 로컬 처리</span>
          </div>
        </div>

        {/* Role & Office Selector */}
        <div className="p-4 border-b border-navy-700 space-y-3 bg-navy-800/40">
          <div>
            <label className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold block mb-1.5">
              작업 모드 전환
            </label>
            <div className="grid grid-cols-2 gap-1.5 bg-navy-900/80 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => onUserModeChange('assistant')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition ${
                  userMode === 'assistant'
                    ? 'bg-busan-500 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                실무사 보조모드
              </button>
              <button
                type="button"
                onClick={() => onUserModeChange('supervisor')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition flex items-center justify-center gap-1 ${
                  userMode === 'supervisor'
                    ? 'bg-amber-500 text-navy-900 font-bold shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <UserCog className="w-3.5 h-3.5" />
                장학사 관리
              </button>
            </div>
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold block mb-1">
              관할 교육지원청
            </label>
            <select
              value={selectedOffice}
              onChange={(e) => onOfficeChange(e.target.value as EducationOffice)}
              className="w-full bg-navy-900 border border-navy-600 text-white text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-busan-500"
            >
              {OFFICES.map((o) => (
                <option key={o} value={o}>
                  {OFFICE_LABELS[o]} ({o === '서부' ? '4구역' : '5구역'})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-3 transition ${
                  active
                    ? 'bg-busan-600 text-white shadow-md'
                    : 'text-slate-200 hover:bg-navy-800 hover:text-white'
                }`}
              >
                <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${active ? 'text-white' : 'text-blue-300'}`} />
                <div>
                  <div className="text-sm font-semibold leading-snug">{item.label}</div>
                  <div className={`text-[11px] ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                    {item.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-navy-700 text-[11px] text-slate-400 space-y-1">
          <div>근거: 2027학년도 인사관리(세부)기준</div>
          <div>전보서류작성요령(2026.11.) 반영</div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                userMode === 'supervisor'
                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                  : 'bg-blue-100 text-blue-800 border border-blue-200'
              }`}
            >
              {userMode === 'supervisor' ? '장학사 관리자 대시보드 모드' : '실무사 업무보조 모드'}
            </span>
            <span className="text-sm font-semibold text-slate-700">
              {OFFICE_LABELS[selectedOffice]} 기준 적용 중
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-xs text-slate-500 hidden sm:block">
              성명·주민번호 입력 없이 관리코드(#)로만 검토 · 로컬 저장
            </div>
            <UpdateHeaderButton onFoundUpdate={setAvailableUpdate} />
          </div>
        </header>

        <UpdateBanner update={availableUpdate} onDismiss={() => setAvailableUpdate(null)} />

        <div className="flex-1 p-5 lg:p-7 max-w-[1440px] w-full mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
};
