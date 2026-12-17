import {
  ANNEX1_PRINCIPAL_SCHOOLS,
  ANNEX2_VICE_PRINCIPAL_SCHOOLS,
  ANNEX4_ALL_KINDERGARTENS,
  ANNEX5_HEALTH_SCHOOLS,
  ANNEX6_NUTRITION_SCHOOLS,
  ANNEX7_LIBRARIAN_SCHOOLS,
} from '../data/annexGrades';
import { REGULATION_ARTICLES } from '../data/regulations';
import { FORM_GUIDES, TRANSFER_SCHEDULE_2027 } from '../data/scheduleAndForms';
import { CLOSED_SCHOOL_2027, ELEMENTARY_SCHOOLS, OFFICE_LABELS } from '../data/schools';
import { HR_DOCUMENT_ANATOMIES } from '../data/assistantWorkbook';
import { OFFICIAL_LAWS_AND_RULES } from '../data/lawAndPortalVault';
import { TabId } from '../types/transfer';

export type ExtendedHitKind = 'regulation' | 'form' | 'schedule' | 'school_grade' | 'law' | 'workbook';

export interface ExtendedEvidenceHit {
  id: string;
  kind: ExtendedHitKind;
  kindLabel: string;
  title: string;
  pdfRef: string;
  summary: string;
  details: string[];
  score: number; // 0~1
  relatedTab: TabId;
}

const SYNONYMS: Record<string, string[]> = {
  스쿨버스: ['통학차량'],
  통학버스: ['통학차량'],
  부장: ['보직', '보직교사'],
  부장교사: ['보직', '보직교사'],
  육휴: ['육아휴직'],
  다자녀: ['3자녀', '2자녀', '전보우대'],
  나이: ['고령자', '교직수당가산금', '생년월일'],
  도장: ['날인', '직인'],
  클립: ['스테이플러'],
  노란종이: ['노란색', '노란표지'],
  몇년: ['소요연한', '근무연한'],
  마감: ['제출', '기한', '일정', '마감'],
  언제: ['일정', '기한', '도래시기'],
  기한: ['일정', '제출'],
  나이스: ['neis'],
  과원: ['과원', '전임교'],
  신설이전: ['가락', '에코6', '신설대체이전'],
  폐교: ['폐교', '모동'],
  다행복: ['다행복'],
  ib: ['ib', 'ib인증'],
  기간제: ['계약제', '기간제', '기간제교사', '강사'],
  계약제: ['계약제', '기간제', '임용'],
  휴직: ['휴직', '복직', '육아휴직', '질병휴직'],
  복직: ['복직', '휴직', '합산'],
  고충: ['보통고충심사', '고충심사', '교육활동보호'],
  무시험검정: ['무시험검정', '결격사유', '마약류'],
  초빙: ['초빙', '초빙교사'],
  호봉: ['호봉', '공무원보수규정', '획정'],
  복무: ['국가공무원복무규정', '연가', '병가', '특별휴가'],
  사립유치원: ['사립유치원', '인사사무처리요령'],
  교권: ['교원지위법', '교육활동보호', '특별전보'],
  인사매뉴얼: ['인사실무', '매뉴얼'],
};

const STOP_SCHOOL_TOKENS = new Set([
  '서부',
  '남부',
  '북부',
  '동래',
  '해운대',
  '부산',
  '초등',
  '특수',
  '유치원',
  '보건',
  '영양',
  '사서',
  '수석',
  '상담',
  '신설',
  '폐교',
  '어린이집',
  '학교',
  '급지',
  '구역',
  '전보',
  '교사',
  '교감',
  '교장',
]);

function roundProb(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function stripSchoolSuffix(name: string): string {
  return name
    .replace(/\(단\)|\(폐교\)|\(유특\)/g, '')
    .replace(/\*$/g, '')
    .replace(/병설유치원$|단설유치원$|유치원$|초등학교$|초$|중학교$|중$|고등학교$|고$|특수학교$/g, '')
    .trim();
}

function extractQueryTokens(query: string): {
  normalized: string;
  noSpace: string;
  tokens: string[];
  formCodes: string[];
  articleCodes: string[];
} {
  const normalized = query.trim().toLowerCase();
  const noSpace = normalized.replace(/\s+/g, '');
  const rawTokens = normalized
    .split(/[\s,./?!()"'~·:]+/)
    .filter((t) => t.length >= 2);

  const tokenSet = new Set<string>(rawTokens);
  for (const tk of rawTokens) {
    for (const [alias, targets] of Object.entries(SYNONYMS)) {
      if (tk.includes(alias) || alias.includes(tk)) {
        targets.forEach((tg) => tokenSet.add(tg.toLowerCase()));
      }
    }
  }

  // 서식 1-4, 서식1-5 등 추출
  const formCodes: string[] = [];
  const formRegex = /서식\s*(\d+(?:-\d+)?)/g;
  let fm: RegExpExecArray | null;
  while ((fm = formRegex.exec(normalized)) !== null) {
    formCodes.push(`서식 ${fm[1]}`);
    formCodes.push(`서식${fm[1]}`);
  }

  // 제8조, 제13조 등 추출
  const articleCodes: string[] = [];
  const artRegex = /제\s*(\d+)조/g;
  let am: RegExpExecArray | null;
  while ((am = artRegex.exec(normalized)) !== null) {
    articleCodes.push(`제${am[1]}조`);
  }

  return {
    normalized,
    noSpace,
    tokens: Array.from(tokenSet),
    formCodes,
    articleCodes,
  };
}

function calcTextProb(rawPts: number, scale = 4.2): number {
  if (rawPts <= 0) return 0;
  return Math.min(0.95, roundProb(1 - Math.exp(-rawPts / scale)));
}

function expandFormNoCodes(formNoLower: string): string[] {
  return formNoLower
    .split(/[·,~]+/)
    .map((part) => part.replace(/\s+/g, '').trim())
    .filter(Boolean)
    .map((part) => (part.startsWith('서식') ? part : `서식${part}`));
}

export function searchExtendedOfficialData(query: string): ExtendedEvidenceHit[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const q = extractQueryTokens(trimmed);
  const hits: ExtendedEvidenceHit[] = [];

  // 1. 공식 조문·신구대비 검색 (REGULATION_ARTICLES)
  for (const art of REGULATION_ARTICLES) {
    const titleLower = `${art.articleNo} ${art.title} ${art.chapter}`.toLowerCase();
    const roleLower = art.roles.join(' ').toLowerCase();
    const bodyLower = `${art.summary} ${art.content} ${art.keyRules.join(' ')} ${art.amendmentNote ?? ''} ${art.pdfRef}`.toLowerCase();
    const compactTitle = titleLower.replace(/\s+/g, '');

    let pts = 0;
    for (const ac of q.articleCodes) {
      if (compactTitle.includes(ac)) pts += 3.5;
    }
    for (const tk of q.tokens) {
      if (titleLower.includes(tk)) pts += 1.8;
      if (roleLower.includes(tk)) pts += 0.9;
      if (bodyLower.includes(tk)) pts += 0.95;
    }
    const score = calcTextProb(pts, 4.4);
    if (score >= 0.28) {
      hits.push({
        id: `ext-reg-${art.id}`,
        kind: 'regulation',
        kindLabel: '2027 공식 조문',
        title: `[${art.source} ${art.articleNo}] ${art.title}`,
        pdfRef: art.pdfRef,
        summary: art.summary,
        details: [
          art.content,
          ...(art.amendmentNote ? [`신구대비(2027 개정): ${art.amendmentNote}`] : []),
          ...art.keyRules.map((r) => `핵심: ${r}`),
        ],
        score,
        relatedTab: 'regulations',
      });
    }
  }

  // 2. 서식 1~8-6 작성·제출요령 검색 (FORM_GUIDES)
  for (const form of FORM_GUIDES) {
    const formNoLower = form.formNo.toLowerCase();
    const expandedFormCodes = expandFormNoCodes(formNoLower);
    const titleLower = `${formNoLower} ${form.title} ${form.targetRole}`.toLowerCase();
    const bodyLower = `${form.submitMethod} ${form.storagePlace} ${form.paperRule} ${form.keyCheckpoints.join(' ')}`.toLowerCase();

    let pts = 0;
    for (const fc of q.formCodes) {
      const fcCompact = fc.replace(/\s+/g, '');
      if (expandedFormCodes.includes(fcCompact)) {
        pts += 4.2;
      } else if (expandedFormCodes.some((code) => code.startsWith(`${fcCompact}-`))) {
        pts += 1.8;
      }
    }
    for (const tk of q.tokens) {
      if (titleLower.includes(tk)) pts += 1.8;
      if (bodyLower.includes(tk)) pts += 1.0;
    }
    const score = calcTextProb(pts, 4.0);
    if (score >= 0.28) {
      hits.push({
        id: `ext-form-${form.formNo}`,
        kind: 'form',
        kindLabel: '서식 작성·제출요령',
        title: `[${form.formNo}] ${form.title}`,
        pdfRef: form.pdfRef ?? '전보서류작성요령',
        summary: `${form.submitMethod} (${form.storagePlace}) · ${form.paperRule}`,
        details: [
          `대상 직위: ${form.targetRole}`,
          ...form.keyCheckpoints,
        ],
        score,
        relatedTab: 'forms',
      });
    }
  }

  // 3. 2027 전보 주요 일정 검색 (TRANSFER_SCHEDULE_2027)
  for (const sch of TRANSFER_SCHEDULE_2027) {
    const titleLower = `${sch.phase} ${sch.title} ${sch.forms ?? ''}`.toLowerCase();
    const bodyLower = `${sch.dateLabel} ${sch.actor} ${sch.notes}`.toLowerCase();
    const compactForms = (sch.forms ?? '').toLowerCase().replace(/\s+/g, '');

    let pts = 0;
    for (const fc of q.formCodes) {
      if (compactForms.includes(fc.replace(/\s+/g, '')) || titleLower.includes(fc)) {
        pts += 2.4;
      }
    }
    for (const tk of q.tokens) {
      if (titleLower.includes(tk)) pts += 1.65;
      if (bodyLower.includes(tk)) pts += 0.9;
    }
    const score = calcTextProb(pts, 4.1);
    if (score >= 0.3) {
      hits.push({
        id: `ext-sch-${sch.id}`,
        kind: 'schedule',
        kindLabel: '2027 전보 일정',
        title: `[${sch.phase}] ${sch.title}`,
        pdfRef: `2027 전보 추진일정 (${sch.dateLabel})`,
        summary: `기한(예정): ${sch.dateLabel} · 주체: ${sch.actor}${sch.forms ? ` · 관련서식: ${sch.forms}` : ''}`,
        details: [sch.notes],
        score,
        relatedTab: 'forms',
      });
    }
  }

  // 4. 학교·유치원 직급별 급지(<별표1~8>) 검색
  const hasSchoolIntent = /급지|구역|별표|폐교|신설|유특|특수학급|어린이집/.test(q.noSpace);
  const matchedElementary: { school: (typeof ELEMENTARY_SCHOOLS)[number]; score: number }[] = [];
  for (const s of ELEMENTARY_SCHOOLS) {
    const fullLower = s.name.toLowerCase();
    const base = stripSchoolSuffix(s.name).toLowerCase();
    if (base.length < 2) continue;

    let score = 0;
    if (
      q.noSpace.includes(fullLower) ||
      q.noSpace.includes(`${base}초등학교`) ||
      q.noSpace.includes(`${base}초`)
    ) {
      score = hasSchoolIntent ? 0.97 : 0.94;
    } else if (
      !STOP_SCHOOL_TOKENS.has(base) &&
      q.tokens.some((tk) => tk === base)
    ) {
      score = hasSchoolIntent ? 0.96 : 0.88;
    }
    if (score > 0) {
      matchedElementary.push({ school: s, score });
    }
  }

  matchedElementary.sort((a, b) => b.score - a.score);
  for (const { school, score } of matchedElementary.slice(0, 4)) {
    const base = stripSchoolSuffix(school.name);
    const principal = ANNEX1_PRINCIPAL_SCHOOLS.find(
      (x) => x.office === school.office && x.schoolType === '초등' && stripSchoolSuffix(x.name) === base
    );
    const vp = ANNEX2_VICE_PRINCIPAL_SCHOOLS.find(
      (x) => x.office === school.office && x.schoolType === '초등' && stripSchoolSuffix(x.name) === base
    );
    const health = ANNEX5_HEALTH_SCHOOLS.find(
      (x) => x.office === school.office && stripSchoolSuffix(x.name) === base
    );
    const nutrition = ANNEX6_NUTRITION_SCHOOLS.find(
      (x) => x.office === school.office && x.schoolType === '초등' && stripSchoolSuffix(x.name) === base
    );
    const librarian = ANNEX7_LIBRARIAN_SCHOOLS.find(
      (x) => x.office === school.office && stripSchoolSuffix(x.name) === base
    );
    const kinder = ANNEX4_ALL_KINDERGARTENS.find(
      (x) =>
        x.office === school.office &&
        x.schoolType === '병설유치원' &&
        stripSchoolSuffix(x.name) === base
    );

    const gradeParts: string[] = [
      `초등(별표3): ${school.grade}급지`,
      ...(principal ? [`교장(별표1): ${principal.grade}`] : []),
      ...(vp ? [`교감(별표2): ${vp.grade}`] : []),
      ...(health ? [`보건(별표5): ${health.grade}`] : []),
      ...(nutrition ? [`영양(별표6·${nutrition.group ?? '1군'}): ${nutrition.grade}`] : []),
      ...(librarian ? [`사서(별표7): ${librarian.grade}`] : []),
      ...(kinder ? [`병설유(별표4): ${kinder.grade}`] : []),
    ];

    const details: string[] = [
      `소속/인사구역(<별표8>): ${OFFICE_LABELS[school.office]} ${school.zone}구역`,
      `직급별 급지표: ${gradeParts.join(' / ')}`,
    ];
    if (school.adjusted2027) {
      details.push(`2027.3.1.자 급지조정(제7조제2항): ${school.adjusted2027}`);
    }
    if (school.notice2028) {
      details.push(`2028.3.1.자 급지하향 예고: ${school.notice2028}`);
    }
    if (school.note) {
      details.push(`특수비고: ${school.note}`);
    }
    if (kinder) {
      details.push(
        `병설유치원(<별표4>): ${kinder.grade}급지 (${kinder.hasSpecialClass ? '유치원 특수학급 설치원' : '특수학급 미설치'}${kinder.note ? ` · ${kinder.note}` : ''})`
      );
    }

    hits.push({
      id: `ext-school-${school.id}`,
      kind: 'school_grade',
      kindLabel: '학교·유치원 급지표',
      title: `${school.name} (${OFFICE_LABELS[school.office]} ${school.zone}구역)`,
      pdfRef: '인사관리세부기준 <별표1~8>',
      summary: gradeParts.join(' · '),
      details,
      score,
      relatedTab: 'regulations',
    });
  }

  // 단설유치원 및 별도 유치원 검색 (ANNEX4_ALL_KINDERGARTENS)
  const matchedKinderIds = new Set(matchedElementary.map((m) => stripSchoolSuffix(m.school.name)));
  for (const k of ANNEX4_ALL_KINDERGARTENS) {
    const base = stripSchoolSuffix(k.name).toLowerCase();
    if (base.length < 2 || matchedKinderIds.has(stripSchoolSuffix(k.name))) continue;
    const fullLower = k.name.toLowerCase();
    if (
      q.noSpace.includes(fullLower) ||
      q.noSpace.includes(`${base}유치원`) ||
      q.noSpace.includes(`${base}병설`) ||
      (!STOP_SCHOOL_TOKENS.has(base) &&
        k.schoolType === '단설유치원' &&
        q.tokens.some((tk) => tk === base))
    ) {
      const kTypeLabel = k.schoolType ?? '유치원';
      hits.push({
        id: `ext-kinder-${k.id}`,
        kind: 'school_grade',
        kindLabel: '학교·유치원 급지표',
        title: `${k.name} (${OFFICE_LABELS[k.office]} · ${kTypeLabel})`,
        pdfRef: '인사관리세부기준 <별표4> (p.29)',
        summary: `유치원 급지: ${k.grade}급지 · 특수학급 ${k.hasSpecialClass ? '설치(유특)' : '미설치'}`,
        details: [
          `소속 지원청: ${OFFICE_LABELS[k.office]} (${kTypeLabel})`,
          ...(k.note ? [`비고: ${k.note}`] : []),
        ],
        score: hasSchoolIntent ? 0.96 : 0.92,
        relatedTab: 'regulations',
      });
    }
  }

  // 5. 상위 법령·부산 자치법규·인사실무 기준 (OFFICIAL_LAWS_AND_RULES)
  for (const law of OFFICIAL_LAWS_AND_RULES) {
    const titleLower = `${law.title} ${law.shortRef} ${law.category}`.toLowerCase();
    const bodyLower = `${law.summary} ${law.keyProvisions.join(' ')} ${law.relatedRoles.join(' ')}`.toLowerCase();
    let pts = 0;
    for (const tk of q.tokens) {
      if (titleLower.includes(tk)) pts += 1.9;
      if (bodyLower.includes(tk)) pts += 0.95;
    }
    const score = calcTextProb(pts, 4.0);
    if (score >= 0.34) {
      hits.push({
        id: `ext-law-${law.id}`,
        kind: 'law',
        kindLabel: `법령·규약 (${law.category})`,
        title: law.title,
        pdfRef: law.shortRef,
        summary: law.summary,
        details: law.keyProvisions,
        score,
        relatedTab: 'lawVault',
      });
    }
  }

  // 6. 실무사 인사 서류 해부 가이드 (HR_DOCUMENT_ANATOMIES)
  for (const doc of HR_DOCUMENT_ANATOMIES) {
    const titleLower = `${doc.docCode} ${doc.title} ${doc.category}`.toLowerCase();
    const bodyLower = `${doc.submitter} ${doc.submitMethod} ${doc.checks.join(' ')} ${doc.commonMistakes.join(' ')}`.toLowerCase();
    let pts = 0;
    for (const tk of q.tokens) {
      if (titleLower.includes(tk)) pts += 1.75;
      if (bodyLower.includes(tk)) pts += 0.9;
    }
    const score = calcTextProb(pts, 4.2);
    if (score >= 0.35) {
      hits.push({
        id: `ext-wb-${doc.id}`,
        kind: 'workbook',
        kindLabel: '실무사 인사서류 해부',
        title: `[${doc.docCode}] ${doc.title}`,
        pdfRef: doc.pdfRef,
        summary: `시기: ${doc.timing} · 제출: ${doc.submitMethod}`,
        details: [
          ...doc.checks.slice(0, 3),
          ...doc.commonMistakes.slice(0, 2).map((m) => `주의: ${m}`),
        ],
        score,
        relatedTab: 'assistantGuide',
      });
    }
  }

  // 폐교 학교 별도 조회 대응 (모동초)
  if (q.noSpace.includes('모동') && !matchedElementary.some((m) => m.school.name.includes('모동'))) {
    hits.push({
      id: 'ext-school-closed-modong-2027',
      kind: 'school_grade',
      kindLabel: '학교·유치원 급지표',
      title: `${CLOSED_SCHOOL_2027.name} (${OFFICE_LABELS[CLOSED_SCHOOL_2027.office]} · 2027.3.1. 폐교)`,
      pdfRef: '인사관리세부기준 <별표1~7>',
      summary: `초등 ${CLOSED_SCHOOL_2027.grade}급지 · ${CLOSED_SCHOOL_2027.note ?? '2027.3.1. 폐교'}`,
      details: [
        '2027.3.1.자 폐교(부지 내 신설·이전 또는 전보특례 대상 확인 필요)',
        '서류작성요령 p.4, 세부기준 제12조(폐교 전보특례 5순위 희망교 기재) 참조',
      ],
      score: 0.9,
      relatedTab: 'regulations',
    });
  }

  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, 6);
}
