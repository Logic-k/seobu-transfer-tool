import React, { useMemo, useState } from 'react';
import { Calendar, CheckSquare, FileText, Laptop, Search } from 'lucide-react';
import {
  FORM_GUIDES,
  NEIS_TEACHER_CHECKS,
  NEIS_VICE_PRINCIPAL_STEPS,
  TRANSFER_SCHEDULE_2027,
} from '../data/scheduleAndForms';

type SubTab = 'forms' | 'neis' | 'schedule';

export const FormsAndNeisGuide: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('forms');
  const [query, setQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');

  const filteredForms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FORM_GUIDES.filter((f) => {
      if (methodFilter !== 'ALL' && f.submitMethod !== methodFilter) return false;
      if (!q) return true;
      return (
        f.formNo.toLowerCase().includes(q) ||
        f.title.toLowerCase().includes(q) ||
        f.paperRule.toLowerCase().includes(q) ||
        f.keyCheckpoints.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [query, methodFilter]);

  return (
    <div className="space-y-4">
      <div className="glass-card rounded-2xl p-1.5 flex flex-wrap gap-1.5 no-print">
        <button
          type="button"
          onClick={() => setSubTab('forms')}
          className={`px-3.5 py-2 rounded text-xs font-bold border inline-flex items-center gap-1.5 ${
            subTab === 'forms'
              ? 'bg-navy-900 text-white border-navy-900'
              : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          1. 서식 1 ~ 8-6 작성·제출·보관 요령
        </button>
        <button
          type="button"
          onClick={() => setSubTab('neis')}
          className={`px-3.5 py-2 rounded text-xs font-bold border inline-flex items-center gap-1.5 ${
            subTab === 'neis'
              ? 'bg-navy-900 text-white border-navy-900'
              : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
          }`}
        >
          <Laptop className="w-4 h-4" />
          2. 4세대 NEIS 교감·교사 매뉴얼 &amp; 잠깐 확인
        </button>
        <button
          type="button"
          onClick={() => setSubTab('schedule')}
          className={`px-3.5 py-2 rounded text-xs font-bold border inline-flex items-center gap-1.5 ${
            subTab === 'schedule'
              ? 'bg-navy-900 text-white border-navy-900'
              : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
          }`}
        >
          <Calendar className="w-4 h-4" />
          3. 2027.3.1.자 전보 전체 일정표
        </button>
      </div>

      {subTab === 'forms' && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-300 rounded p-3 flex flex-wrap gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2" />
              <input
                type="text"
                aria-label="서식 번호·제목·유의사항 검색"
                placeholder="서식 번호·제목·유의사항 검색 (예: 노란색, A3, 회의록, 형광펜...)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-slate-300 rounded"
              />
            </div>
            <select
              aria-label="제출 방식 필터"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded bg-white max-w-full min-w-0"
            >
              <option value="ALL">전체 제출방식</option>
              <option value="사송(인편)">사송(인편)</option>
              <option value="교육행정데이터통합관리">교육행정데이터통합관리</option>
              <option value="학교간 공문">학교간 공문</option>
              <option value="학교보관">학교보관</option>
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 adaptive-prose-grid gap-3">
            {filteredForms.map((f) => (
              <div key={f.formNo} className="glass-card glass-card-hover rounded-3xl p-4 sm:p-5 space-y-2.5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded bg-navy-900 text-white text-xs font-bold">
                      {f.formNo}
                    </span>
                    {f.pdfRef && (
                      <span className="text-[11px] font-mono bg-slate-100 border border-slate-300 px-1.5 py-0.5 rounded text-slate-700">
                        {f.pdfRef}
                      </span>
                    )}
                  </div>
                  <span className="px-2 py-0.5 rounded border border-blue-300 bg-blue-50 text-busan-700 text-xs font-bold">
                    {f.submitMethod} · {f.storagePlace}
                  </span>
                </div>
                <h3 className="text-sm font-extrabold text-navy-900">{f.title}</h3>
                <div className="text-xs text-slate-600 font-medium">대상: {f.targetRole}</div>
                <div className="text-xs bg-amber-50 border border-amber-400 text-amber-950 px-3 py-2 rounded font-bold korean-prose whitespace-pre-line">
                  출력·제출 규칙: {f.paperRule}
                </div>
                <ul className="space-y-1 text-xs text-slate-800 pt-1">
                  {f.keyCheckpoints.map((c, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-navy-900 font-bold">▪</span>
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'neis' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 adaptive-prose-grid gap-4">
          <div className="bg-white border border-slate-300 rounded p-4 space-y-3 min-w-0">
            <div className="border-b border-slate-200 pb-2">
              <h3 className="text-sm font-extrabold text-navy-900">
                4세대 NEIS 교원전보시스템(교감) 처리 절차 (요령 p.34~41)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                접속주소: https://pen.neis.go.kr (인증서 기간만료 사전 확인 필수)
              </p>
            </div>
            <div className="space-y-2">
              {NEIS_VICE_PRINCIPAL_STEPS.map((st) => (
                <div key={st.step} className="p-3 rounded border border-slate-300 bg-[#f8fafc] space-y-1">
                  <div className="text-[13px] font-extrabold text-navy-900">{st.step}</div>
                  <div className="text-xs font-mono text-busan-700">{st.path}</div>
                  <div className="text-xs text-slate-700">{st.tip}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-navy-900 border-b border-slate-200 pb-2 flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4 text-emerald-700" />
              교감·전보대상자 제출 전 &quot;잠깐 확인!!&quot; 필수 점검 (p.41, p.57)
            </h3>
            <ul className="space-y-2">
              {NEIS_TEACHER_CHECKS.map((chk, idx) => (
                <li
                  key={idx}
                  className="p-3 rounded border border-slate-300 text-[13px] text-slate-800 flex items-start gap-2.5"
                >
                  <span className="w-5 h-5 rounded bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span>{chk}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {subTab === 'schedule' && (
        <div className="bg-white border border-slate-300 rounded p-4">
          <h3 className="text-sm font-extrabold text-navy-900 mb-3">
            2027.3.1.자 유·초등교원 전보 인사업무 전체 일정 (서류작성요령 p.1~3)
          </h3>
          <div className="overflow-x-auto">
            <table className="gov-table text-xs">
              <thead>
                <tr>
                  <th className="py-2.5 px-3 text-left">단계</th>
                  <th className="py-2.5 px-3 text-left">주요 업무</th>
                  <th className="py-2.5 px-3 text-left">시기</th>
                  <th className="py-2.5 px-3 text-center">주체</th>
                  <th className="py-2.5 px-3 text-left">서식·유의사항</th>
                </tr>
              </thead>
              <tbody>
                {TRANSFER_SCHEDULE_2027.map((s) => (
                  <tr key={s.id} className={s.isCritical ? '!bg-amber-50/60' : ''}>
                    <td className="py-2 px-3 font-bold text-navy-900 whitespace-nowrap">
                      {s.phase}
                    </td>
                    <td className="py-2 px-3 font-bold text-slate-900">{s.title}</td>
                    <td className="py-2 px-3 font-bold text-rose-700 whitespace-nowrap">
                      {s.dateLabel}
                    </td>
                    <td className="py-2 px-3 text-center whitespace-nowrap">{s.actor}</td>
                    <td className="py-2 px-3 text-slate-700">
                      {s.forms && (
                        <span className="inline-block px-1.5 py-0.5 rounded bg-slate-200 border border-slate-300 text-slate-900 font-bold mr-1.5">
                          {s.forms}
                        </span>
                      )}
                      {s.notes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
