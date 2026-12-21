import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Calculator, FileCheck2, LayoutDashboard, School, Search } from 'lucide-react';
import { ELEMENTARY_SCHOOLS, OFFICE_LABELS } from '../data/schools';
import { EducationOffice, TabId } from '../types/transfer';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  office: EducationOffice;
  localAiEnabled: boolean;
  onNavigateTab: (tab: TabId) => void;
  onSelectSchool: (schoolId: string) => void;
}

interface PaletteItem {
  id: string;
  tag: string;
  title: string;
  sub: string;
  icon: 'tab' | 'school';
  action: () => void;
}

const TAB_ROUTES: { id: TabId; title: string; sub: string }[] = [
  { id: 'assistantGuide', title: '실무사 업무가이드', sub: '초보 실무사 개념·월별 할 일·서류 해부·전화응대' },
  { id: 'lawVault', title: '법령·규약·내 자료실', sub: '교육법령·부산자치법규·서부청 게시판 실시간 조회·개인노트' },
  { id: 'dashboard', title: '장학사 서류검토 현황판', sub: '관내 학교 접수·보완 관리 대시보드' },
  { id: 'qaAssistant', title: '교원·교장 문의 근거응대', sub: '2027 공식 PDF 통합검색 · 검색 저장함' },
  { id: 'regulations', title: '법령·기준·급지 조회', sub: '별표1~9 · 신구대비 · 가산점 중복표' },
  { id: 'bonusCalc', title: '가산점 자동계산·근거', sub: '전보내신서 예외·중복 매트릭스·공식 PDF 원문 근거' },
  { id: 'calculator', title: '무기명 전보 시뮬레이터', sub: '사정점 · 최초정기전보 · 청간자격 판정' },
  { id: 'auditor', title: '서류 오류 자동검토기', sub: '엑셀/CSV 일괄검증 · 충원계획표 산식' },
  { id: 'forms', title: '서식·NEIS·일정 안내', sub: '서식 1~8-6 작성요령 · 전보 추진일정' },
  { id: 'resources', title: '교육청 공개자료 허브', sub: '부산시교육청 원클릭 다운로드·링크' },
  { id: 'localAi', title: '로컬 AI 보조 (127.0.0.1)', sub: 'PC 로컬 LLM 연결 설정' },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  office,
  localAiEnabled,
  onNavigateTab,
  onSelectSchool,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const t = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(t);
  }, [open]);

  const officeSchools = useMemo(
    () => ELEMENTARY_SCHOOLS.filter((s) => s.office === office),
    [office]
  );

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const routes = TAB_ROUTES.filter((r) => localAiEnabled || r.id !== 'localAi')
      .map<PaletteItem>((r) => ({
        id: `tab-${r.id}`,
        tag: '메뉴',
        title: r.title,
        sub: r.sub,
        icon: 'tab',
        action: () => {
          onNavigateTab(r.id);
          onClose();
        },
      }));

    const schoolItems = officeSchools.map<PaletteItem>((s) => ({
      id: `school-${s.id}`,
      tag: `${s.zone}구역·${s.grade}`,
      title: `${s.name} (${OFFICE_LABELS[s.office]})`,
      sub: s.adjusted2027
        ? `2027 급지조정: ${s.adjusted2027}`
        : s.notice2028
        ? `2028 예고: ${s.notice2028}`
        : `${s.zone}구역 ${s.grade}급지 — 클릭 시 현황판에서 바로 점검`,
      icon: 'school',
      action: () => {
        onSelectSchool(s.id);
        onNavigateTab('dashboard');
        onClose();
      },
    }));

    const combined = q ? [...schoolItems, ...routes] : [...routes, ...schoolItems.slice(0, 8)];
    if (!q) return combined;
    return combined
      .filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.sub.toLowerCase().includes(q) ||
          it.tag.toLowerCase().includes(q)
      )
      .slice(0, 14);
  }, [query, officeSchools, localAiEnabled, onNavigateTab, onSelectSchool, onClose]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].action();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, items, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 modal-glass-backdrop rl-backdrop-in flex items-start justify-center pt-16 sm:pt-20 p-4 no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="빠른 검색 및 이동 팔레트"
        className="glass-shell rl-modal-pop rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl"
        style={{ background: 'var(--glass-card-strong)' }}
      >
        <div className="px-4 py-3 border-b border-slate-300/60 flex items-center gap-2.5">
          <span className="w-5 h-5 rounded-full ai-orb shrink-0" />
          <Search className="w-4 h-4 text-slate-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            aria-label="빠른 검색어 입력"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`${OFFICE_LABELS[office]} 학교명(부민초, 낙동초...) 또는 메뉴 검색...`}
            className="flex-1 bg-transparent text-sm font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rl-press px-2 py-0.5 rounded-full glass-sub text-xs font-mono font-bold text-slate-700 hover:bg-white"
          >
            ESC
          </button>
        </div>

        <div className="p-2 max-h-80 overflow-y-auto space-y-1">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-600 font-medium">
              일치하는 학교나 메뉴가 없습니다.
            </div>
          ) : (
            items.map((it, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={it.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={it.action}
                  className={`rl-press w-full text-left px-3 py-2 rounded-2xl flex items-center justify-between gap-3 ${
                    isSelected ? 'bg-navy-900 text-white shadow-sm' : 'hover:bg-white/75 text-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {it.icon === 'school' ? (
                      <School className={`w-4 h-4 shrink-0 ${isSelected ? 'text-teal-300' : 'text-teal-700'}`} />
                    ) : it.id.includes('calculator') ? (
                      <Calculator className={`w-4 h-4 shrink-0 ${isSelected ? 'text-blue-200' : 'text-navy-900'}`} />
                    ) : it.id.includes('auditor') ? (
                      <FileCheck2 className={`w-4 h-4 shrink-0 ${isSelected ? 'text-blue-200' : 'text-navy-900'}`} />
                    ) : it.id.includes('regulations') ? (
                      <BookOpen className={`w-4 h-4 shrink-0 ${isSelected ? 'text-blue-200' : 'text-navy-900'}`} />
                    ) : (
                      <LayoutDashboard className={`w-4 h-4 shrink-0 ${isSelected ? 'text-blue-200' : 'text-navy-900'}`} />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{it.title}</div>
                      <div className={`text-[11px] truncate ${isSelected ? 'text-slate-200' : 'text-slate-600'}`}>
                        {it.sub}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-200/80 text-slate-700'
                      }`}
                    >
                      {it.tag}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-70" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
