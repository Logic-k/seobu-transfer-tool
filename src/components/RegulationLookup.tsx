import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Info, Search, Sparkles, X } from 'lucide-react';
import { RANK_SCORE_COLUMNS, RANK_SCORE_TABLE } from '../data/rankTable';
import {
  HOPE_INPUT_RULES,
  OVERLAP_MATRIX,
  OVERLAP_MATRIX_ITEMS,
  PREFERENTIAL_OPTIONS,
  REGULATION_ARTICLES,
  ROLE_GRADE_POINT_SPECS,
} from '../data/regulations';
import {
  CLOSED_SCHOOL_2027,
  ELEMENTARY_SCHOOLS,
  OFFICE_LABELS,
  SEOBU_KINDERGARTENS,
} from '../data/schools';
import { EducationOffice, TeacherRole } from '../types/transfer';

interface RegulationLookupProps {
  office: EducationOffice;
}

type SubTab = 'articles' | 'schools' | 'rankTable' | 'overlap';

export const RegulationLookup: React.FC<RegulationLookupProps> = ({ office }) => {
  const [subTab, setSubTab] = useState<SubTab>('articles');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [only2027, setOnly2027] = useState(false);

  const [schoolOfficeFilter, setSchoolOfficeFilter] = useState<EducationOffice | 'ALL'>(office);
  const [schoolQuery, setSchoolQuery] = useState('');
  const [schoolGradeFilter, setSchoolGradeFilter] = useState<string>('ALL');
  const [selectedRoleSpec, setSelectedRoleSpec] = useState<TeacherRole>('초등');

  const [highlightTotal, setHighlightTotal] = useState<number>(14);
  const [highlightRank, setHighlightRank] = useState<number>(1);

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return REGULATION_ARTICLES.filter((a) => {
      if (only2027 && !a.is2027Amended) return false;
      if (roleFilter !== 'ALL' && !a.roles.includes(roleFilter as TeacherRole)) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.articleNo.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q) ||
        a.keyRules.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [query, roleFilter, only2027]);

  const filteredSchools = useMemo(() => {
    const q = schoolQuery.trim();
    return ELEMENTARY_SCHOOLS.filter((s) => {
      if (schoolOfficeFilter !== 'ALL' && s.office !== schoolOfficeFilter) return false;
      if (schoolGradeFilter !== 'ALL' && s.grade !== schoolGradeFilter) return false;
      if (q && !s.name.includes(q) && !(s.note ?? '').includes(q)) return false;
      return true;
    });
  }, [schoolOfficeFilter, schoolGradeFilter, schoolQuery]);

  const activeSpec = ROLE_GRADE_POINT_SPECS[selectedRoleSpec];

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-wrap gap-2 shadow-sm">
        {[
          { id: 'articles', label: '인사관리(세부)기준 조문 검색' },
          { id: 'schools', label: '부산 294교 급지·구역 & 서부유치원' },
          { id: 'rankTable', label: '<별표9> 근평 순위별 배점표 & 직급별 급지점' },
          { id: 'overlap', label: '가산점 중복여부 매트릭스 & 희망교 기준' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as SubTab)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              subTab === t.id
                ? 'bg-navy-900 text-white shadow'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Articles Search */}
      {subTab === 'articles' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 shadow-sm">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="조문, 키워드 검색 (예: 통학차량, 육아휴직, 영도구, 50%, 3자녀, 과밀학급...)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-busan-500"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white"
            >
              <option value="ALL">전체 직급</option>
              {['초등', '특수', '유치원', '유치원특수', '보건', '영양', '사서', '수석', '교감'].map(
                (r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                )
              )}
            </select>
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-xs font-bold text-amber-800 cursor-pointer">
              <input
                type="checkbox"
                checked={only2027}
                onChange={(e) => setOnly2027(e.target.checked)}
              />
              <Sparkles className="w-3.5 h-3.5" />
              2027 신설·개정만 보기
            </label>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredArticles.map((art) => (
              <div
                key={art.id}
                className={`bg-white rounded-2xl border p-5 shadow-sm space-y-3 ${
                  art.is2027Amended ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-navy-900 text-white text-xs font-bold">
                      {art.articleNo}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">{art.source}</span>
                  </div>
                  {art.is2027Amended && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                      2027 개정·신설
                    </span>
                  )}
                </div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-busan-600 shrink-0" />
                  {art.title}
                </h3>
                <p className="text-xs font-semibold text-busan-700 bg-blue-50 px-3 py-2 rounded-lg">
                  {art.summary}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">{art.content}</p>
                <ul className="space-y-1 pt-1 border-t border-slate-100">
                  {art.keyRules.map((rule, idx) => (
                    <li key={idx} className="text-xs text-slate-700 flex items-start gap-1.5">
                      <span className="text-busan-600 font-bold">•</span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. 294 Elementary Schools & Kindergartens */}
      {subTab === 'schools' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  2027학년도 초등교사 인사 급지표 & 구역표 (&lt;별표3&gt;·&lt;별표8&gt; 전체 294교)
                </h3>
                <p className="text-xs text-slate-500">
                  폐교(2027.3.1.자): {CLOSED_SCHOOL_2027.name}({CLOSED_SCHOOL_2027.office},{' '}
                  {CLOSED_SCHOOL_2027.grade}급지) · 검색결과: {filteredSchools.length}교
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={schoolOfficeFilter}
                  onChange={(e) => setSchoolOfficeFilter(e.target.value as EducationOffice | 'ALL')}
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                >
                  <option value="ALL">전체 5개 지원청 (294교)</option>
                  {(['서부', '남부', '북부', '동래', '해운대'] as EducationOffice[]).map((o) => (
                    <option key={o} value={o}>
                      {OFFICE_LABELS[o]}
                    </option>
                  ))}
                </select>
                <select
                  value={schoolGradeFilter}
                  onChange={(e) => setSchoolGradeFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                >
                  <option value="ALL">전체 급지</option>
                  {(['가', '나', '다', '라'] as const).map((g) => (
                    <option key={g} value={g}>
                      {g}급지
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="학교명/비고 검색..."
                  value={schoolQuery}
                  onChange={(e) => setSchoolQuery(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="overflow-auto max-h-[420px] border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-600 sticky top-0">
                  <tr>
                    <th className="py-2 px-3">지원청</th>
                    <th className="py-2 px-3">학교명</th>
                    <th className="py-2 px-3 text-center">인사구역</th>
                    <th className="py-2 px-3 text-center">2027 급지</th>
                    <th className="py-2 px-3">급지조정 / 예고 / 특이사항</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSchools.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-medium text-slate-600">{s.office}</td>
                      <td className="py-2 px-3 font-bold text-slate-900">{s.name}</td>
                      <td className="py-2 px-3 text-center">{s.zone}구역</td>
                      <td className="py-2 px-3 text-center">
                        <span className="px-2 py-0.5 rounded bg-navy-50 text-navy-900 font-bold">
                          {s.grade}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-600 space-x-1.5">
                        {s.adjusted2027 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                            2027: {s.adjusted2027}
                          </span>
                        )}
                        {s.notice2028 && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold">
                            {s.notice2028}
                          </span>
                        )}
                        {s.note && <span className="text-blue-700">{s.note}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Seobu Kindergartens */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 mb-2">
              서부교육지원청 관내 유치원 급지표 (&lt;별표4&gt;, 총 {SEOBU_KINDERGARTENS.length}원)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
              {SEOBU_KINDERGARTENS.map((k) => (
                <div
                  key={k.id}
                  className="p-2.5 rounded-xl border border-slate-200 flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold text-slate-800">{k.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {k.type} {k.hasSpecialClass ? '· (유특)' : ''}{' '}
                      {k.statusNote ? `· ${k.statusNote}` : ''}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-busan-700 font-bold">
                    {k.grade}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. Rank Table & Grade Point Specs */}
      {subTab === 'rankTable' && (
        <div className="space-y-5">
          {/* Role Grade Point Specs */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                직급별 급지점 및 정기전보 소요연한 기준표
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(ROLE_GRADE_POINT_SPECS) as TeacherRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedRoleSpec(r)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      selectedRoleSpec === r
                        ? 'bg-busan-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-slate-200 text-center">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="py-2 px-3 border-b">근무 기간 \ 급지</th>
                    <th className="py-2 px-3 border-b">가급지 ({activeSpec.serviceLimit.가}년)</th>
                    <th className="py-2 px-3 border-b">나급지 ({activeSpec.serviceLimit.나}년)</th>
                    <th className="py-2 px-3 border-b">다급지 ({activeSpec.serviceLimit.다}년)</th>
                    <th className="py-2 px-3 border-b">라급지 ({activeSpec.serviceLimit.라}년)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {['1년 이상 2년 미만', '2년 이상 3년 미만', '3년 이상 4년 미만', '4년 이상'].map(
                    (label, idx) => (
                      <tr key={label}>
                        <td className="py-2 px-3 font-semibold bg-slate-50">{label}</td>
                        <td className="py-2 px-3">{activeSpec.points.가[idx]}</td>
                        <td className="py-2 px-3">{activeSpec.points.나[idx]}</td>
                        <td className="py-2 px-3">
                          {idx === 3 ? '·' : activeSpec.points.다[idx]}
                        </td>
                        <td className="py-2 px-3">
                          {idx >= 3 ? '·' : activeSpec.points.라[idx]}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-600 flex items-center gap-1.5">
              <Info className="w-4 h-4 text-busan-600 shrink-0" />
              {activeSpec.note}
            </p>
          </div>

          {/* <별표9> Interactive Table */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  &lt;별표9&gt; 2027학년도 전보대상자 근무평정 순위별 배점표 (1~40명)
                </h3>
                <p className="text-xs text-slate-500">
                  총인원과 순위를 입력하면 해당 셀이 자동 하이라이트됩니다.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <label className="font-semibold">총인원:</label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={highlightTotal}
                  onChange={(e) => setHighlightTotal(Math.min(40, Math.max(1, Number(e.target.value) || 1)))}
                  className="w-16 px-2 py-1 border border-slate-300 rounded-lg"
                />
                <label className="font-semibold">순위:</label>
                <input
                  type="number"
                  min={1}
                  max={highlightTotal}
                  value={highlightRank}
                  onChange={(e) => setHighlightRank(Math.min(highlightTotal, Math.max(1, Number(e.target.value) || 1)))}
                  className="w-16 px-2 py-1 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="overflow-auto max-h-[460px] border border-slate-200 rounded-xl">
              <table className="w-full text-[11px] text-center border-collapse">
                <thead className="bg-navy-900 text-white sticky top-0 z-10">
                  <tr>
                    <th className="py-2 px-2 border border-navy-700">명\점수</th>
                    {RANK_SCORE_COLUMNS.map((sc) => (
                      <th key={sc} className="py-2 px-1.5 border border-navy-700 font-bold">
                        {sc}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {RANK_SCORE_TABLE.map((row) => {
                    const isRowTarget = row.totalCount === highlightTotal;
                    return (
                      <tr
                        key={row.totalCount}
                        className={isRowTarget ? 'bg-blue-50/70' : 'hover:bg-slate-50'}
                      >
                        <td className="py-1 px-2 border border-slate-200 font-bold bg-slate-100">
                          {row.totalCount}
                        </td>
                        {row.ranges.map((cell, idx) => {
                          let isCellMatch = false;
                          if (isRowTarget && cell) {
                            if (cell.includes('-')) {
                              const [s, e] = cell.split('-').map(Number);
                              isCellMatch = highlightRank >= s && highlightRank <= e;
                            } else {
                              isCellMatch = Number(cell) === highlightRank;
                            }
                          }
                          return (
                            <td
                              key={idx}
                              className={`py-1 px-1 border border-slate-200 ${
                                isCellMatch
                                  ? 'bg-amber-400 text-navy-900 font-extrabold ring-2 ring-amber-600'
                                  : ''
                              }`}
                            >
                              {cell ?? ''}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. Overlap Matrix & Hope Rules */}
      {subTab === 'overlap' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              초등교사 교육활동경력 가산점 7×7 중복여부 매트릭스 (서류작성요령 p.37, p.44)
            </h3>
            <p className="text-xs text-rose-700 font-semibold">
              ※ 1·6학년 담임교사와 보직교사 경력, 1·6학년 담임교사와 학폭담당교사 경력 중복적용 시 연 2.0점을 초과할 수 없습니다.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-slate-200 text-center">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="py-2 px-2 border text-left">구분</th>
                    {OVERLAP_MATRIX_ITEMS.map((c) => (
                      <th key={c.key} className="py-2 px-2 border">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {OVERLAP_MATRIX_ITEMS.map((r) => (
                    <tr key={r.key}>
                      <td className="py-2 px-2 border font-bold text-left bg-slate-50">
                        {r.label}
                      </td>
                      {OVERLAP_MATRIX_ITEMS.map((c) => {
                        if (r.key === c.key) {
                          return (
                            <td key={c.key} className="py-2 px-2 border bg-slate-200 text-slate-400">
                              -
                            </td>
                          );
                        }
                        const cell = OVERLAP_MATRIX[r.key]?.[c.key];
                        if (!cell) {
                          return (
                            <td key={c.key} className="py-2 px-2 border text-slate-400">
                              해당없음
                            </td>
                          );
                        }
                        return (
                          <td
                            key={c.key}
                            className={`py-2 px-2 border text-[11px] font-semibold ${
                              cell.allowed === false
                                ? 'bg-rose-50 text-rose-700'
                                : cell.allowed === 'conditional'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            <div className="inline-flex items-center gap-1">
                              {cell.allowed === false ? (
                                <X className="w-3.5 h-3.5" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>{cell.note}</span>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                전보우대 가산점 기준표 (택 1 · 중복 적용 절대 금지)
              </h3>
              <table className="w-full text-xs border border-slate-200">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="py-2 px-2 border text-left">구분</th>
                    <th className="py-2 px-2 border text-center">초등·특수·유치</th>
                    <th className="py-2 px-2 border text-center">보건</th>
                    <th className="py-2 px-2 border text-center">영양</th>
                  </tr>
                </thead>
                <tbody>
                  {PREFERENTIAL_OPTIONS.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 px-2 border">{p.label}</td>
                      <td className="py-2 px-2 border text-center font-bold">{p.elemScore}</td>
                      <td className="py-2 px-2 border text-center">{p.healthScore || '-'}</td>
                      <td className="py-2 px-2 border text-center">{p.nutritionScore || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                대상자별 희망학교·희망구역 입력 기준표 (서류작성요령 p.4)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-slate-200">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="py-2 px-2 border text-left">대상자</th>
                      <th className="py-2 px-2 border text-center">관내/구역</th>
                      <th className="py-2 px-2 border text-center">청간/구역</th>
                      <th className="py-2 px-2 border text-left">비고</th>
                    </tr>
                  </thead>
                  <tbody>
                    {HOPE_INPUT_RULES.map((h) => (
                      <tr key={h.target}>
                        <td className="py-2 px-2 border font-semibold">{h.target}</td>
                        <td className="py-2 px-2 border text-center">
                          {h.intraSchool} / {h.intraZone}
                        </td>
                        <td className="py-2 px-2 border text-center">
                          {h.interSchool} / {h.interZone}
                        </td>
                        <td className="py-2 px-2 border text-slate-600">{h.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
