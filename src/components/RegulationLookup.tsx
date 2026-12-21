import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Info, Maximize2, Search, X } from 'lucide-react';
import { FocusDetailSheet } from './FocusDetailSheet';
import {
  ANNEX1_PRINCIPAL_SCHOOLS,
  ANNEX2_VICE_PRINCIPAL_SCHOOLS,
  ANNEX4_ALL_KINDERGARTENS,
  ANNEX5_HEALTH_SCHOOLS,
  ANNEX6_NUTRITION_SCHOOLS,
  ANNEX7_LIBRARIAN_SCHOOLS,
  ANNEX_FOOTNOTES,
  KINDERGARTEN_DAYCARE_SCHOOLS,
} from '../data/annexGrades';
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
} from '../data/schools';
import { AnnexSchoolEntry, EducationOffice, TeacherRole } from '../types/transfer';

interface RegulationLookupProps {
  office: EducationOffice;
}

type SubTab = 'articles' | 'schools' | 'rankTable' | 'overlap';
type AnnexTab = '별표3' | '별표4' | '별표5' | '별표6' | '별표7' | '별표1' | '별표2';

const ANNEX_TABS: { id: AnnexTab; label: string; sub: string }[] = [
  { id: '별표3', label: '<별표3·8> 초등교사', sub: '294교·구역' },
  { id: '별표4', label: '<별표4> 유치원교사', sub: '5개청 138원' },
  { id: '별표5', label: '<별표5> 보건교사', sub: '301교' },
  { id: '별표6', label: '<별표6> 영양교사', sub: '1·2·3군 380교' },
  { id: '별표7', label: '<별표7> 사서교사', sub: '294교' },
  { id: '별표1', label: '<별표1> 교(원)장', sub: '294교+단설36' },
  { id: '별표2', label: '<별표2> 교(원)감', sub: '294교+단설36' },
];

export const RegulationLookup: React.FC<RegulationLookupProps> = ({ office }) => {
  const [subTab, setSubTab] = useState<SubTab>('articles');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [only2027, setOnly2027] = useState(false);

  const [annexTab, setAnnexTab] = useState<AnnexTab>('별표3');
  const [schoolOfficeFilter, setSchoolOfficeFilter] = useState<EducationOffice | 'ALL'>(office);
  const [schoolQuery, setSchoolQuery] = useState('');
  const [schoolGradeFilter, setSchoolGradeFilter] = useState<string>('ALL');
  const [nutritionGroupFilter, setNutritionGroupFilter] = useState<string>('ALL');
  const [selectedRoleSpec, setSelectedRoleSpec] = useState<TeacherRole>('초등');

  const [highlightTotal, setHighlightTotal] = useState<number>(14);
  const [highlightRank, setHighlightRank] = useState<number>(1);
  const [focusArticleIdx, setFocusArticleIdx] = useState<number | null>(null);

  useEffect(() => {
    setSchoolOfficeFilter(office);
  }, [office]);

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return REGULATION_ARTICLES.filter((a) => {
      if (only2027 && !a.is2027Amended) return false;
      if (
        roleFilter !== 'ALL' &&
        !a.roles.includes(roleFilter as TeacherRole | '공통' | '교감' | '교장') &&
        !a.roles.includes('공통')
      ) {
        return false;
      }
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.articleNo.toLowerCase().includes(q) ||
        a.pdfRef.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q) ||
        a.keyRules.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [query, roleFilter, only2027]);

  useEffect(() => {
    if (focusArticleIdx === null) return;
    if (filteredArticles.length === 0) {
      setFocusArticleIdx(null);
    } else if (focusArticleIdx >= filteredArticles.length) {
      setFocusArticleIdx(filteredArticles.length - 1);
    }
  }, [filteredArticles.length, focusArticleIdx]);

  const focusArticle =
    focusArticleIdx !== null ? filteredArticles[focusArticleIdx] ?? null : null;

  const filteredElemSchools = useMemo(() => {
    const q = schoolQuery.trim();
    return ELEMENTARY_SCHOOLS.filter((s) => {
      if (schoolOfficeFilter !== 'ALL' && s.office !== schoolOfficeFilter) return false;
      if (schoolGradeFilter !== 'ALL' && s.grade !== schoolGradeFilter) return false;
      if (q && !s.name.includes(q) && !(s.note ?? '').includes(q)) return false;
      return true;
    });
  }, [schoolOfficeFilter, schoolGradeFilter, schoolQuery]);

  const filteredAnnexEntries = useMemo<AnnexSchoolEntry[]>(() => {
    const source: AnnexSchoolEntry[] =
      annexTab === '별표1'
        ? ANNEX1_PRINCIPAL_SCHOOLS
        : annexTab === '별표2'
        ? ANNEX2_VICE_PRINCIPAL_SCHOOLS
        : annexTab === '별표4'
        ? ANNEX4_ALL_KINDERGARTENS
        : annexTab === '별표5'
        ? ANNEX5_HEALTH_SCHOOLS
        : annexTab === '별표6'
        ? ANNEX6_NUTRITION_SCHOOLS
        : ANNEX7_LIBRARIAN_SCHOOLS;
    const q = schoolQuery.trim();
    return source.filter((s) => {
      if (schoolOfficeFilter !== 'ALL' && s.office !== schoolOfficeFilter) return false;
      if (schoolGradeFilter !== 'ALL' && s.grade !== schoolGradeFilter) return false;
      if (annexTab === '별표6' && nutritionGroupFilter !== 'ALL' && s.group !== nutritionGroupFilter) {
        return false;
      }
      if (q && !s.name.includes(q) && !(s.note ?? '').includes(q)) return false;
      return true;
    });
  }, [annexTab, schoolOfficeFilter, schoolGradeFilter, nutritionGroupFilter, schoolQuery]);

  const activeSpec = ROLE_GRADE_POINT_SPECS[selectedRoleSpec];

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar */}
      <div className="glass-card rounded-2xl p-1.5 flex flex-wrap gap-1.5 no-print">
        {[
          { id: 'articles', label: '1. 인사관리(세부)기준 조문 검색' },
          { id: 'schools', label: '2. 직급별 인사 급지·구역표 (<별표1~8>)' },
          { id: 'rankTable', label: '3. <별표9> 근평 배점표 & 직급별 급지점' },
          { id: 'overlap', label: '4. 가산점 중복 매트릭스 & 희망교 기준' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as SubTab)}
            className={`px-3.5 py-2 rounded text-xs font-bold border transition ${
              subTab === t.id
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Articles Search */}
      {subTab === 'articles' && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-300 rounded p-3 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                aria-label="조문·키워드·쪽수 검색"
                placeholder="조문·키워드·쪽수 검색 (예: 통학차량, 육아휴직, 영도구, 사서, 과밀학급, p.22...)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-busan-600"
              />
            </div>
            <select
              aria-label="직급 필터"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded bg-white max-w-full min-w-0"
            >
              <option value="ALL">전체 직급 ({REGULATION_ARTICLES.length}건)</option>
              {['초등', '특수', '유치원', '유치원특수', '보건', '영양', '사서', '수석', '교감', '교장'].map(
                (r) => (
                  <option key={r} value={r}>
                    {r} (+공통기준)
                  </option>
                )
              )}
            </select>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-amber-400 bg-amber-50 text-xs font-bold text-amber-900 cursor-pointer">
              <input
                type="checkbox"
                checked={only2027}
                onChange={(e) => setOnly2027(e.target.checked)}
              />
              2027 개정·신설만 보기
            </label>
            <button
              type="button"
              disabled={filteredArticles.length === 0}
              onClick={() => setFocusArticleIdx(0)}
              className="rl-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-teal-700 hover:bg-teal-800 text-white shadow-sm disabled:opacity-45 no-print"
            >
              <BookOpen className="w-3.5 h-3.5" />
              조문 하나씩 자세히 읽기
            </button>
          </div>

          <div className="space-y-3.5">
            {filteredArticles.map((art, artIdx) => (
              <div
                key={art.id}
                className={`glass-card glass-card-hover rounded-3xl p-5 sm:p-6 space-y-3 min-w-0 ${
                  art.is2027Amended ? 'border-l-4 border-l-amber-500' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-navy-900 text-white text-xs font-bold">
                      {art.articleNo}
                    </span>
                    <span className="text-xs font-bold text-slate-700">{art.source}</span>
                    <span className="text-[11px] font-mono bg-slate-100 border border-slate-300 px-1.5 py-0.5 rounded text-slate-700">
                      {art.pdfRef}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {art.is2027Amended && (
                      <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-400 text-amber-900 text-[11px] font-bold">
                        2027 개정·신설
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setFocusArticleIdx(artIdx)}
                      className="rl-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-white border border-slate-300 text-teal-800 hover:border-teal-600 no-print"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      크게 읽기
                    </button>
                  </div>
                </div>
                <h3 className="text-base font-extrabold text-navy-900 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-busan-600 shrink-0" />
                  {art.title}
                </h3>
                {art.amendmentNote && (
                  <div className="text-xs font-bold text-amber-950 bg-amber-50 border border-amber-300 px-3 py-2 rounded-xl">
                    [신구대비 핵심] {art.amendmentNote}
                  </div>
                )}
                <div className="text-sm font-bold text-busan-700 bg-blue-50 border border-blue-200 px-4 py-2.5 rounded-xl korean-prose whitespace-pre-line">
                  {art.summary}
                </div>
                <p className="reader-prose whitespace-pre-line">{art.content}</p>
                <ul className="space-y-1 pt-2 border-t border-slate-200">
                  {art.keyRules.map((rule, idx) => (
                    <li key={idx} className="text-xs text-slate-800 flex items-start gap-1.5">
                      <span className="text-navy-900 font-bold">▪</span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Annex 1~8 Tables */}
      {subTab === 'schools' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap gap-1.5 no-print">
            {ANNEX_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setAnnexTab(t.id);
                  setNutritionGroupFilter('ALL');
                }}
                className={`px-3 py-1.5 rounded text-xs font-bold border transition text-left ${
                  annexTab === t.id
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <div>{t.label}</div>
                <div className={`text-[10px] ${annexTab === t.id ? 'text-blue-200' : 'text-slate-500'}`}>
                  {t.sub}
                </div>
              </button>
            ))}
          </div>

          <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-navy-900">
                  {annexTab === '별표3'
                    ? '2027학년도 초등교사 인사 급지표·구역표 (<별표3>·<별표8>, 세부기준 p.28·33)'
                    : annexTab === '별표4'
                    ? '2027학년도 유치원 교사 인사 급지표 (<별표4> 5개청 138원, 세부기준 p.29)'
                    : annexTab === '별표5'
                    ? '2027학년도 보건교사 인사 급지표 (<별표5> 301교, 세부기준 p.30)'
                    : annexTab === '별표6'
                    ? '2027학년도 영양교사 인사 급지표 (<별표6> 1·2·3군 380교, 세부기준 p.31)'
                    : annexTab === '별표7'
                    ? '2027학년도 사서교사 인사 급지표 (<별표7> 294교, 세부기준 p.32)'
                    : annexTab === '별표1'
                    ? '2027학년도 교(원)장 인사 급지표 (<별표1> 초등294+단설유치원36, 세부기준 p.26)'
                    : '2027학년도 교(원)감 인사 급지표 (<별표2> 초등294+단설유치원36, 세부기준 p.27)'}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  조회 결과:{' '}
                  <strong className="tabular-nums text-navy-900">
                    {annexTab === '별표3' ? filteredElemSchools.length : filteredAnnexEntries.length}건
                  </strong>
                  {annexTab === '별표3' &&
                    ` · 2027.3.1. 폐교: ${CLOSED_SCHOOL_2027.name}(${CLOSED_SCHOOL_2027.office}, ${CLOSED_SCHOOL_2027.grade}급지)`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  aria-label="별표 지원청 필터"
                  value={schoolOfficeFilter}
                  onChange={(e) => setSchoolOfficeFilter(e.target.value as EducationOffice | 'ALL')}
                  className="px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded bg-white max-w-full min-w-0"
                >
                  <option value="ALL">전체 5개 지원청</option>
                  {(['서부', '남부', '북부', '동래', '해운대'] as EducationOffice[]).map((o) => (
                    <option key={o} value={o}>
                      {OFFICE_LABELS[o]}
                    </option>
                  ))}
                </select>
                {annexTab === '별표6' && (
                  <select
                    aria-label="영양 급지 군 필터"
                    value={nutritionGroupFilter}
                    onChange={(e) => setNutritionGroupFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded bg-white max-w-full min-w-0"
                  >
                    <option value="ALL">전체 군 (1·2·3군)</option>
                    <option value="1군">1군 (유·초·특 310교)</option>
                    <option value="2군">2군 (1식 중·고 26교)</option>
                    <option value="3군">3군 (2·3식 44교)</option>
                  </select>
                )}
                <select
                  aria-label="별표 급지 필터"
                  value={schoolGradeFilter}
                  onChange={(e) => setSchoolGradeFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded bg-white max-w-full min-w-0"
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
                  aria-label="학교·유치원명·비고 검색"
                  placeholder="학교·유치원명·비고 검색..."
                  value={schoolQuery}
                  onChange={(e) => setSchoolQuery(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                />
              </div>
            </div>

            {annexTab !== '별표3' && (
              <div className="bg-slate-50 border border-slate-300 rounded p-2.5 text-xs text-slate-700 space-y-0.5">
                {ANNEX_FOOTNOTES[annexTab].map((fn, idx) => (
                  <div key={idx}>※ {fn}</div>
                ))}
                {annexTab === '별표4' && (
                  <div className="pt-1 text-navy-900 font-bold">
                    • 어린이집 운영학교:{' '}
                    {KINDERGARTEN_DAYCARE_SCHOOLS.filter((d) => d.schools.length > 0)
                      .map((d) => `${d.office}(${d.schools.join(', ')})`)
                      .join(' · ')}
                  </div>
                )}
              </div>
            )}

            <div className="overflow-auto max-h-[460px] border border-slate-300 rounded">
              {annexTab === '별표3' ? (
                <table className="gov-table text-[13px]">
                  <thead className="sticky top-0 z-10">
                    <tr>
                      <th className="py-2 px-3 text-left">교육지원청</th>
                      <th className="py-2 px-3 text-left">학교명</th>
                      <th className="py-2 px-3 text-center">인사구역</th>
                      <th className="py-2 px-3 text-center">2027 급지</th>
                      <th className="py-2 px-3 text-left">급지조정 · 예고 · 특이사항</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredElemSchools.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 px-3 font-semibold text-slate-700">{s.office}</td>
                        <td className="py-2 px-3 font-bold text-navy-900">{s.name}</td>
                        <td className="py-2 px-3 text-center tabular-nums">{s.zone}구역</td>
                        <td className="py-2 px-3 text-center font-bold">{s.grade}</td>
                        <td className="py-2 px-3 space-x-1.5 text-xs">
                          {s.adjusted2027 && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-400 text-amber-900 font-bold">
                              2027: {s.adjusted2027}
                            </span>
                          )}
                          {s.notice2028 && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-200 border border-slate-400 text-slate-800 font-semibold">
                              {s.notice2028}
                            </span>
                          )}
                          {s.note && <span className="text-busan-700 font-medium">{s.note}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="gov-table text-[13px]">
                  <thead className="sticky top-0 z-10">
                    <tr>
                      <th className="py-2 px-3 text-left">교육지원청</th>
                      {annexTab === '별표6' && <th className="py-2 px-3 text-center">군</th>}
                      <th className="py-2 px-3 text-left">학교(유치원)명</th>
                      <th className="py-2 px-3 text-center">유형</th>
                      <th className="py-2 px-3 text-center">2027 급지</th>
                      <th className="py-2 px-3 text-left">비고·조정사항</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAnnexEntries.map((entry) => (
                      <tr key={entry.id}>
                        <td className="py-2 px-3 font-semibold text-slate-700">{entry.office}</td>
                        {annexTab === '별표6' && (
                          <td className="py-2 px-3 text-center font-bold text-busan-700">{entry.group ?? '-'}</td>
                        )}
                        <td className="py-2 px-3 font-bold text-navy-900">{entry.name}</td>
                        <td className="py-2 px-3 text-center text-xs">{entry.schoolType ?? '초등'}</td>
                        <td className="py-2 px-3 text-center font-bold">{entry.grade}</td>
                        <td className="py-2 px-3 text-xs text-slate-700">{entry.note ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Rank Table & Grade Points */}
      {subTab === 'rankTable' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div>
                <h3 className="text-sm font-extrabold text-navy-900">
                  직급별 급지점 및 정기전보 소요연한 기준표
                </h3>
                <div className="text-xs text-busan-700 font-semibold mt-0.5">
                  근거: {activeSpec.pdfRef}
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(ROLE_GRADE_POINT_SPECS) as TeacherRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedRoleSpec(r)}
                    className={`px-2.5 py-1 rounded text-xs font-bold border ${
                      selectedRoleSpec === r
                        ? 'bg-navy-900 text-white border-navy-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="gov-table text-[13px] text-center">
                <thead>
                  <tr>
                    <th className="py-2 px-3">근무 기간 \ 급지</th>
                    <th className="py-2 px-3">가급지 ({activeSpec.serviceLimit.가}년)</th>
                    <th className="py-2 px-3">나급지 ({activeSpec.serviceLimit.나}년)</th>
                    <th className="py-2 px-3">다급지 ({activeSpec.serviceLimit.다}년)</th>
                    <th className="py-2 px-3">라급지 ({activeSpec.serviceLimit.라}년)</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { idx: 0, minYears: 1, label: '1년 이상 2년 미만' },
                    { idx: 1, minYears: 2, label: '2년 이상 3년 미만' },
                    { idx: 2, minYears: 3, label: selectedRoleSpec === '영양' ? '3년 이상' : '3년 이상 4년 미만' },
                    ...(selectedRoleSpec === '영양' ? [] : [{ idx: 3, minYears: 4, label: '4년 이상' }]),
                  ].map((row) => (
                    <tr key={row.label}>
                      <td className="py-2 px-3 font-bold bg-slate-50">{row.label}</td>
                      {(['가', '나', '다', '라'] as const).map((g) => {
                        const isPastLimit = row.minYears > activeSpec.serviceLimit[g];
                        return (
                          <td key={g} className="py-2 px-3 tabular-nums">
                            {isPastLimit ? '·' : activeSpec.points[g][row.idx]}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-700 flex items-center gap-1.5">
              <Info className="w-4 h-4 text-busan-600 shrink-0" />
              {activeSpec.note}
            </p>
          </div>

          <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-navy-900">
                  &lt;별표9&gt; 2027학년도 전보대상자 근무평정 순위별 배점표 (세부기준 p.34, 1~40명)
                </h3>
                <p className="text-xs text-slate-600">
                  총인원과 개인 순위를 입력하면 해당 배점 셀이 강조 표시됩니다.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <label className="font-bold">총인원:</label>
                <input
                  type="number"
                  aria-label="별표9 조회 총인원"
                  min={1}
                  max={40}
                  value={highlightTotal}
                  onChange={(e) => {
                    const nextT = Math.min(40, Math.max(1, Number(e.target.value) || 1));
                    setHighlightTotal(nextT);
                    setHighlightRank((prevR) => Math.min(nextT, prevR));
                  }}
                  className="w-16 px-2 py-1 border border-slate-300 rounded tabular-nums"
                />
                <label className="font-bold">순위:</label>
                <input
                  type="number"
                  aria-label="별표9 조회 순위"
                  min={1}
                  max={highlightTotal}
                  value={highlightRank}
                  onChange={(e) => setHighlightRank(Math.min(highlightTotal, Math.max(1, Number(e.target.value) || 1)))}
                  className="w-16 px-2 py-1 border border-slate-300 rounded tabular-nums"
                />
              </div>
            </div>

            <div className="overflow-auto max-h-[460px] border border-slate-300 rounded">
              <table className="w-full text-xs text-center border-collapse tabular-nums">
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
                        className={isRowTarget ? 'gov-row-highlight' : ''}
                      >
                        <td className="py-1.5 px-2 border border-slate-300 font-bold bg-[#e9eff6] text-navy-900">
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
                              className={`py-1.5 px-1 border border-slate-300 ${
                                isCellMatch
                                  ? 'bg-amber-400 text-navy-900 font-extrabold ring-2 ring-navy-900'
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
        <div className="space-y-4">
          <div className="bg-white border border-slate-300 rounded p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-navy-900">
              초등교사 교육활동경력 가산점 7×7 중복여부 매트릭스 (서류작성요령 p.37, p.44)
            </h3>
            <p className="text-xs text-rose-800 font-bold bg-rose-50 border border-rose-300 px-3 py-1.5 rounded">
              ※ 1·6학년 담임교사와 보직교사 경력, 1·6학년 담임교사와 학폭담당교사 경력 중복적용 시 연 2.0점을 초과할 수 없습니다.
            </p>
            <div className="overflow-x-auto">
              <table className="gov-table text-xs text-center">
                <thead>
                  <tr>
                    <th className="py-2 px-2 text-left">구분</th>
                    {OVERLAP_MATRIX_ITEMS.map((c) => (
                      <th key={c.key} className="py-2 px-2">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {OVERLAP_MATRIX_ITEMS.map((r) => (
                    <tr key={r.key}>
                      <td className="py-2 px-2 font-bold text-left bg-[#f8fafc]">{r.label}</td>
                      {OVERLAP_MATRIX_ITEMS.map((c) => {
                        if (r.key === c.key) {
                          return (
                            <td key={c.key} className="py-2 px-2 bg-slate-200 text-slate-500">
                              -
                            </td>
                          );
                        }
                        const cell = OVERLAP_MATRIX[r.key]?.[c.key];
                        if (!cell) {
                          return (
                            <td key={c.key} className="py-2 px-2 text-slate-600">
                              해당없음
                            </td>
                          );
                        }
                        return (
                          <td
                            key={c.key}
                            className={`py-2 px-2 font-bold ${
                              cell.allowed === false
                                ? 'bg-rose-50 text-rose-800'
                                : cell.allowed === 'conditional'
                                ? 'bg-amber-50 text-amber-900'
                                : 'bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            <div className="inline-flex items-center gap-1">
                              {cell.allowed === false ? (
                                <X className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <Check className="w-3.5 h-3.5 shrink-0" />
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-300 rounded p-4">
              <h3 className="text-sm font-extrabold text-navy-900 mb-2.5">
                전보우대 가산점 기준표 (택 1 · 세부기준 p.4·12·15·18·20·22)
              </h3>
              <table className="gov-table text-xs">
                <thead>
                  <tr>
                    <th className="py-2 px-2 text-left">구분</th>
                    <th className="py-2 px-2 text-center">초·특·유·유특·수석</th>
                    <th className="py-2 px-2 text-center">보건</th>
                    <th className="py-2 px-2 text-center">영양</th>
                    <th className="py-2 px-2 text-center">사서</th>
                  </tr>
                </thead>
                <tbody>
                  {PREFERENTIAL_OPTIONS.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 px-2 font-medium">{p.label}</td>
                      <td className="py-2 px-2 text-center font-bold tabular-nums">{p.elemScore || '-'}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{p.healthScore || '-'}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{p.nutritionScore || '-'}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{p.librarianScore || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-slate-300 rounded p-4">
              <h3 className="text-sm font-extrabold text-navy-900 mb-2.5">
                대상자별 희망학교·희망구역 입력 기준표 (요령 p.4)
              </h3>
              <div className="overflow-x-auto">
                <table className="gov-table text-xs">
                  <thead>
                    <tr>
                      <th className="py-2 px-2 text-left">대상자</th>
                      <th className="py-2 px-2 text-center">관내/구역</th>
                      <th className="py-2 px-2 text-center">청간/구역</th>
                      <th className="py-2 px-2 text-left">비고</th>
                    </tr>
                  </thead>
                  <tbody>
                    {HOPE_INPUT_RULES.map((h) => (
                      <tr key={h.target}>
                        <td className="py-2 px-2 font-bold">{h.target}</td>
                        <td className="py-2 px-2 text-center">
                          {h.intraSchool} / {h.intraZone}
                        </td>
                        <td className="py-2 px-2 text-center">
                          {h.interSchool} / {h.interZone}
                        </td>
                        <td className="py-2 px-2 text-slate-700">{h.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
      {focusArticle && focusArticleIdx !== null && (
        <FocusDetailSheet
          open={true}
          onClose={() => setFocusArticleIdx(null)}
          itemKey={focusArticle.id}
          title={focusArticle.title}
          subtitle={`${focusArticle.source} · ${focusArticle.pdfRef}`}
          currentIndex={focusArticleIdx}
          totalCount={filteredArticles.length}
          onPrev={focusArticleIdx > 0 ? () => setFocusArticleIdx(focusArticleIdx - 1) : undefined}
          onNext={
            focusArticleIdx < filteredArticles.length - 1
              ? () => setFocusArticleIdx(focusArticleIdx + 1)
              : undefined
          }
          prevLabel="이전 조문"
          nextLabel="다음 조문"
          badge={
            <>
              <span className="px-2.5 py-0.5 rounded-full bg-navy-900 text-white text-xs font-bold">
                {focusArticle.articleNo}
              </span>
              {focusArticle.is2027Amended && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-400 text-amber-900 text-xs font-bold">
                  2027 개정·신설
                </span>
              )}
            </>
          }
        >
          <div className="max-w-[66ch] space-y-5">
            {focusArticle.amendmentNote && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 font-bold text-amber-950 korean-prose">
                [신구대비 핵심] {focusArticle.amendmentNote}
              </div>
            )}

            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 sm:p-5 font-bold text-busan-700 korean-prose whitespace-pre-line">
              <div className="text-xs font-extrabold uppercase tracking-wide mb-1 opacity-85">
                핵심 요약
              </div>
              {focusArticle.summary}
            </div>

            <div className="reader-prose whitespace-pre-line">
              {focusArticle.content}
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <h4 className="font-extrabold text-navy-900">핵심 기준 체크포인트</h4>
              <ul className="space-y-2">
                {focusArticle.keyRules.map((rule, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 korean-prose"
                  >
                    <span className="font-extrabold text-navy-900 tabular-nums shrink-0">
                      {idx + 1}.
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </FocusDetailSheet>
      )}
    </div>
  );
};
