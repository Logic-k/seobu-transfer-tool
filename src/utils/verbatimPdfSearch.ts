import {
  OFFICIAL_PDF_PAGES,
  OfficialPdfPageRecord,
} from '../data/officialPdfFullText';
import { VerbatimEvidenceHit } from '../types/transfer';

const VERBATIM_SYNONYMS: Record<string, string[]> = {
  스쿨버스: ['통학차량', '어린이통학버스'],
  통학버스: ['통학차량', '어린이통학버스'],
  통학차량: ['통학차량', '가산점'],
  육휴: ['육아휴직'],
  부장: ['보직교사', '보직'],
  부장교사: ['보직교사', '보직'],
  클립: ['스테이플러', '철하지', '봉투'],
  노란: ['노란색', '황색', '표지'],
  노란종이: ['노란색', '표지'],
  다자녀: ['다자녀', '3자녀', '2자녀', '임신', '부양'],
  영도: ['영도구', '4구역', '청학', '봉래', '신선', '남항'],
  사송: ['인편', 'K-에듀파인', '전자발송'],
  과원: ['과원교사', '소요연한', '전임교'],
  신설: ['신설대체이전', '가락', '에코'],
  호봉: ['호봉', '합산'],
  청간: ['교육지원청간', '타지원청', '제13조'],
  충원: ['충원세부계획', '서식 1-4', '서식 1-5'],
  표창: ['표창', '교육감', '장관'],
};

const STOP_WORDS = new Set([
  '관련',
  '기준',
  '대한',
  '대해',
  '경우',
  '어떻게',
  '무엇',
  '확인',
  '조회',
  '알려',
  '있나요',
  '하나요',
  '되나요',
  '입니다',
  '교원',
  '교사',
  '전보',
  '부산',
]);

const PARTICLE_SUFFIX_RE =
  /(으로부터|에서의|에서|으로|까지|부터|에게|한테|에는|에도|과는|와는|이나|으며|며|은|는|이|가|을|를|의|에|로|과|와|도|만)$/;

function stripParticle(token: string): string {
  if (token.length < 3) return token;
  const stripped = token.replace(PARTICLE_SUFFIX_RE, '');
  return stripped.length >= 2 ? stripped : token;
}

export function extractQueryTerms(query: string): string[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  const rawTokens = normalized
    .replace(/[^\p{L}\p{N}.-]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const termSet = new Set<string>();
  for (const raw of rawTokens) {
    const clean = stripParticle(raw);
    if (!STOP_WORDS.has(raw) && raw.length >= 2) {
      termSet.add(raw);
    }
    if (!STOP_WORDS.has(clean) && clean.length >= 2) {
      termSet.add(clean);
    }
    // Strip Korean school suffixes (예: 부민초 -> 부민, 대신초등학교 -> 대신)
    const schoolStem = clean.replace(/(초등학교|유치원|초)$/, '');
    if (schoolStem.length >= 2 && schoolStem !== clean) {
      termSet.add(schoolStem);
    }
    for (const [key, syns] of Object.entries(VERBATIM_SYNONYMS)) {
      if (raw.includes(key) || clean.includes(key)) {
        syns.forEach((s) => termSet.add(s.toLowerCase()));
      }
    }
  }

  // Keep original article references (e.g. 제9조, 별표3, 서식1-5) intact
  const specialMatches = normalized.match(/(제\s*\d+\s*조|별표\s*\d+|서식\s*\d+(?:-\d+)?)/g);
  if (specialMatches) {
    specialMatches.forEach((m) => termSet.add(m.replace(/\s+/g, '')));
  }

  return Array.from(termSet).slice(0, 16);
}

interface PageChunk {
  pageRec: OfficialPdfPageRecord;
  chunkIdx: number;
  text: string;
  lowerCompact: string;
  tokenFreq: Map<string, number>;
  length: number;
}

function tokenizeTextForIndex(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}.-]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .map((t) => stripParticle(t));
}

function splitPageIntoChunks(rec: OfficialPdfPageRecord): PageChunk[] {
  const paragraphs = rec.text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const mergedChunks: string[] = [];
  let buf = '';
  for (const p of paragraphs) {
    if (!buf) {
      buf = p;
    } else if (buf.length + p.length + 1 <= 440) {
      buf = `${buf}\n${p}`;
    } else {
      mergedChunks.push(buf);
      buf = p;
    }
  }
  if (buf) mergedChunks.push(buf);
  if (mergedChunks.length === 0) mergedChunks.push(rec.text);

  return mergedChunks.map((chunkText, idx) => {
    const toks = tokenizeTextForIndex(chunkText);
    const freq = new Map<string, number>();
    for (const tk of toks) {
      freq.set(tk, (freq.get(tk) ?? 0) + 1);
    }
    return {
      pageRec: rec,
      chunkIdx: idx,
      text: chunkText,
      lowerCompact: chunkText.toLowerCase().replace(/\s+/g, ''),
      tokenFreq: freq,
      length: Math.max(1, toks.length),
    };
  });
}

let cachedIndex: {
  chunks: PageChunk[];
  df: Map<string, number>;
  avgLen: number;
} | null = null;

function getCorpusIndex() {
  if (cachedIndex) return cachedIndex;
  const chunks: PageChunk[] = [];
  for (const page of OFFICIAL_PDF_PAGES) {
    chunks.push(...splitPageIntoChunks(page));
  }
  const df = new Map<string, number>();
  let totalLen = 0;
  for (const ch of chunks) {
    totalLen += ch.length;
    const unique = new Set(ch.tokenFreq.keys());
    unique.forEach((tk) => df.set(tk, (df.get(tk) ?? 0) + 1));
  }
  cachedIndex = {
    chunks,
    df,
    avgLen: chunks.length > 0 ? totalLen / chunks.length : 40,
  };
  return cachedIndex;
}

/**
 * Full 122-page verbatim PDF BM25 + Korean synonym/article search.
 */
export function searchOfficialVerbatim(query: string, topK = 8): VerbatimEvidenceHit[] {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  const terms = extractQueryTerms(cleanQuery);
  if (terms.length === 0) return [];

  const { chunks, df, avgLen } = getCorpusIndex();
  const N = Math.max(1, chunks.length);
  const k1 = 1.4;
  const b = 0.3;
  const compactQuery = cleanQuery.toLowerCase().replace(/\s+/g, '');

  const scoredPages = new Map<
    string,
    {
      rec: OfficialPdfPageRecord;
      excerpt: string;
      rawScore: number;
      matchedTerms: Set<string>;
    }
  >();

  for (const ch of chunks) {
    let bm25 = 0;
    let uniqueIdfBonus = 0;
    const matched = new Set<string>();
    const lowerChunk = ch.text.toLowerCase();

    for (const term of terms) {
      const stripped = stripParticle(term);
      const docFreq = df.get(stripped) ?? df.get(term) ?? 0;
      const idf = docFreq > 0 ? Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5)) : 1.5;

      let tf = ch.tokenFreq.get(stripped) ?? ch.tokenFreq.get(term) ?? 0;
      if (tf === 0 && (lowerChunk.includes(term) || ch.lowerCompact.includes(term))) {
        tf = 1;
      }

      if (tf > 0) {
        matched.add(term);
        const denom = tf + k1 * (1 - b + b * (ch.length / avgLen));
        bm25 += idf * ((tf * (k1 + 1)) / denom);
        uniqueIdfBonus += idf * 0.75;
      }
    }

    if (bm25 <= 0) continue;
    bm25 += uniqueIdfBonus;

    // Exact phrase & article boost
    if (compactQuery.length >= 3 && ch.lowerCompact.includes(compactQuery)) {
      bm25 += 4.5;
    }
    const hintLower = ch.pageRec.sectionHint.toLowerCase().replace(/\s+/g, '');
    for (const term of terms) {
      if (hintLower.includes(term)) {
        bm25 += 1.25;
      }
    }

    const pageKey = ch.pageRec.id;
    const prev = scoredPages.get(pageKey);
    if (!prev || bm25 > prev.rawScore) {
      const mergedTerms = new Set(prev?.matchedTerms ?? []);
      matched.forEach((m) => mergedTerms.add(m));
      scoredPages.set(pageKey, {
        rec: ch.pageRec,
        excerpt: ch.text.length > 420 ? `${ch.text.slice(0, 420)}…` : ch.text,
        rawScore: bm25,
        matchedTerms: mergedTerms,
      });
    } else {
      matched.forEach((m) => prev.matchedTerms.add(m));
    }
  }

  const ranked = Array.from(scoredPages.values()).sort((a, b) => b.rawScore - a.rawScore);
  if (ranked.length === 0) return [];

  const maxRaw = Math.max(4, ranked[0].rawScore);
  return ranked.slice(0, topK).map((item) => {
    const coverage = Math.min(1, item.matchedTerms.size / Math.max(1, Math.min(4, terms.length)));
    const normScore = Math.min(
      0.99,
      Math.round((0.55 * (item.rawScore / maxRaw) + 0.45 * coverage) * 100) / 100
    );
    return {
      id: item.rec.id,
      sourceType: 'builtin_pdf',
      docId: item.rec.docId,
      docTitle: item.rec.docTitle,
      shortTitle: item.rec.shortTitle,
      page: item.rec.page,
      totalPages: item.rec.totalPages,
      sectionHint: item.rec.sectionHint,
      excerpt: item.excerpt,
      fullPageText: item.rec.text,
      score: normScore,
      matchedTerms: Array.from(item.matchedTerms),
    };
  });
}

export function getOfficialPdfPage(
  docId: string,
  page: number
): OfficialPdfPageRecord | null {
  return (
    OFFICIAL_PDF_PAGES.find((p) => p.docId === docId && p.page === page) ?? null
  );
}

/**
 * Safely splits verbatim text into highlighted / plain spans without HTML injection.
 */
export function highlightVerbatimSegments(
  text: string,
  terms: string[]
): { text: string; highlighted: boolean }[] {
  const cleanTerms = Array.from(
    new Set(
      terms
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  ).sort((a, b) => b.length - a.length);

  if (!text || cleanTerms.length === 0) {
    return [{ text, highlighted: false }];
  }

  const escaped = cleanTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(re);

  return parts
    .filter((p) => p.length > 0)
    .map((part) => {
      const lower = part.toLowerCase();
      const hit = cleanTerms.some((t) => t.toLowerCase() === lower);
      return { text: part, highlighted: hit };
    });
}
