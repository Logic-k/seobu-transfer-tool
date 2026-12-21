import { invoke } from '@tauri-apps/api/core';
import { QA_EVIDENCE_CARDS } from '../data/qaKnowledgeBase';
import { JevConfig, QaEvidenceCard, TabId, VerbatimEvidenceHit } from '../types/transfer';
import { ExtendedEvidenceHit, searchExtendedOfficialData } from './extendedKnowledgeSearch';
import { isTauriEnvironment } from './nativeBridge';

export const JEV_STORAGE_KEY = 'seobu_jev_config_v1';

export const DEFAULT_JEV_CONFIG: JevConfig = {
  enabled: false,
  apiKey: '',
  endpoint: 'https://api.typesafe.ai/v1/systemone',
  model: 'jev-latest',
};

export type AnswerStatus = 'clear_rule' | 'need_condition_check' | 'out_of_pdf';

export interface QaMatchItem {
  card: QaEvidenceCard;
  score: number; // 0~1
}

export interface AutoRagSearchMeta {
  used: boolean;
  engine?: string;
  latencyMs?: number;
  hitCount?: number;
  error?: string;
}

export interface QaEvaluationResult {
  mode: 'jev' | 'local';
  query: string;
  answerStatus: AnswerStatus;
  statusConfidence: number;
  suggestedTab: TabId | 'none';
  matches: QaMatchItem[];
  extendedHits?: ExtendedEvidenceHit[];
  verbatimHits?: VerbatimEvidenceHit[];
  autoRagMeta?: AutoRagSearchMeta;
  latencyMs: number;
  modelName?: string;
  inputTokens?: number;
}

export function loadJevConfig(): JevConfig {
  try {
    const raw = localStorage.getItem(JEV_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<JevConfig>;
      return {
        enabled: Boolean(parsed.enabled),
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
        endpoint:
          typeof parsed.endpoint === 'string' && parsed.endpoint.trim()
            ? parsed.endpoint.trim()
            : DEFAULT_JEV_CONFIG.endpoint,
        model:
          typeof parsed.model === 'string' && parsed.model.trim()
            ? parsed.model.trim()
            : DEFAULT_JEV_CONFIG.model,
      };
    }
  } catch {
    // ignore storage parse failure
  }
  return DEFAULT_JEV_CONFIG;
}

export function saveJevConfig(cfg: JevConfig): void {
  try {
    localStorage.setItem(JEV_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage failure
  }
}

export function parseJevKeyText(raw: string): string {
  const cleaned = raw.replace(/^\uFEFF/, '').trim();
  const firstLine = cleaned.split(/\r?\n/)[0]?.trim() ?? '';
  if (!firstLine) return '';
  if (firstLine.includes('=') && !firstLine.startsWith('api_') && !firstLine.startsWith('jv_')) {
    const idx = firstLine.indexOf('=');
    return firstLine
      .slice(idx + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
  }
  return firstLine;
}

export function validateJevEndpoint(endpoint: string): string {
  const trimmed = endpoint.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('올바른 Jev API URL 형식이 아닙니다.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('보안상 Jev API는 https:// 주소만 허용됩니다.');
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'api.typesafe.ai' && host !== 'jevtypesafeai.com') {
    throw new Error(`허용되지 않은 Jev API 호스트입니다: ${host}`);
  }
  return trimmed;
}

/**
 * 외부 전송 전 개인식별정보(주민등록번호, 전화번호, 이메일 등) 차단 검사
 */
export function detectPiiInQuery(text: string): string[] {
  const findings: string[] = [];
  if (/\b\d{6}\s*-?\s*[1-4]\d{6}\b/.test(text)) {
    findings.push('주민등록번호 형식');
  }
  if (/\b01[016789]-?\d{3,4}-?\d{4}\b/.test(text) || /\b0\d{1,2}-\d{3,4}-\d{4}\b/.test(text)) {
    findings.push('전화·휴대전화번호');
  }
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(text)) {
    findings.push('이메일 주소');
  }
  return findings;
}

export async function detectLocalJevKeyFile(): Promise<string | null> {
  if (!isTauriEnvironment()) return null;
  try {
    const res = await invoke<string | null>('detect_local_jev_key');
    return res && res.trim() ? parseJevKeyText(res) : null;
  } catch {
    return null;
  }
}

export function rankQaCardsLocally(query: string): QaEvaluationResult {
  const t0 = performance.now();
  const normalized = query.trim().toLowerCase();
  const tokens = normalized
    .split(/[\s,./?!()"'~·]+/)
    .filter((t) => t.length >= 2);

  // 현장 구어체 → 공식 키워드 보조 매핑
  const synonyms: Record<string, string[]> = {
    스쿨버스: ['통학차량'],
    통학버스: ['통학차량'],
    부장: ['보직'],
    부장교사: ['보직'],
    다자녀: ['3자녀', '2자녀', '전보우대'],
    육휴: ['육아휴직'],
    나이: ['고령자', '교직수당가산금', '생년월일'],
    도장: ['날인', '직인'],
    클립: ['스테이플러'],
    노란종이: ['노란색', '노란표지'],
    몇년: ['소요연한', '근무연한'],
    언제: ['일정', '도래시기'],
    나이스: ['NEIS'],
    과원: ['과원', '전임교'],
  };

  const expandedTokens = new Set(tokens);
  for (const tk of tokens) {
    for (const [alias, targets] of Object.entries(synonyms)) {
      if (tk.includes(alias) || alias.includes(tk)) {
        targets.forEach((tg) => expandedTokens.add(tg.toLowerCase()));
      }
    }
  }

  const scored = QA_EVIDENCE_CARDS.map((card) => {
    const titleLower = card.title.toLowerCase();
    const keywordsLower = card.keywords.map((k) => k.toLowerCase());
    const bodyLower = `${card.category} ${card.directAnswer} ${card.verbatimBasis} ${card.pdfRef}`.toLowerCase();

    let rawPts = 0;
    for (const kw of keywordsLower) {
      if (normalized.includes(kw)) rawPts += 3.0;
    }
    for (const tk of expandedTokens) {
      if (keywordsLower.some((k) => k.includes(tk) || tk.includes(k))) rawPts += 2.2;
      if (titleLower.includes(tk)) rawPts += 1.6;
      if (bodyLower.includes(tk)) rawPts += 0.8;
    }
    const prob = rawPts === 0 ? 0.05 : Math.min(0.95, roundProb(1 - Math.exp(-rawPts / 4.5)));
    return { card, score: prob };
  }).sort((a, b) => b.score - a.score);

  const top = scored.slice(0, 5);
  const topScore = top[0]?.score ?? 0;
  const extendedHits = searchExtendedOfficialData(query);
  const topExtScore = extendedHits[0]?.score ?? 0;
  const effectiveScore = Math.max(topScore, topExtScore);

  const answerStatus: AnswerStatus =
    effectiveScore >= 0.65 ? 'clear_rule' : effectiveScore >= 0.3 ? 'need_condition_check' : 'out_of_pdf';

  const suggestedTab: TabId | 'none' =
    topExtScore > topScore && extendedHits[0]
      ? extendedHits[0].relatedTab
      : top[0]?.card.relatedTab ?? 'regulations';

  return {
    mode: 'local',
    query,
    answerStatus,
    statusConfidence: effectiveScore,
    suggestedTab,
    matches: top,
    extendedHits,
    latencyMs: Math.max(1, Math.round(performance.now() - t0)),
  };
}

function roundProb(v: number): number {
  return Math.round(v * 1000) / 1000;
}

interface JevApiResponse {
  model?: string;
  answers?: Record<
    string,
    {
      type: string;
      noul?: number;
      choice?: string;
      confidence?: number;
      probabilities?: Record<string, number>;
    }
  >;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
}

async function callJevApi(config: JevConfig, payload: Record<string, unknown>): Promise<JevApiResponse> {
  const safeEndpoint = validateJevEndpoint(config.endpoint);
  const key = config.apiKey.trim();
  if (!key) {
    throw new Error('TypeSafe API Key가 설정되지 않았습니다.');
  }

  if (isTauriEnvironment()) {
    return invoke<JevApiResponse>('typesafe_jev_decide', {
      endpoint: safeEndpoint,
      apiKey: key,
      payload,
    });
  }

  const resp = await fetch(safeEndpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    const errText = (await resp.text()).slice(0, 300);
    throw new Error(`Jev API 오류 (HTTP ${resp.status}): ${errText}`);
  }
  return (await resp.json()) as JevApiResponse;
}

export async function testJevConnection(
  config: JevConfig
): Promise<{ ok: boolean; modelName: string; latencyMs: number }> {
  const t0 = performance.now();
  const res = await callJevApi(config, {
    model: config.model || 'jev-latest',
    state: '초등교사 통학차량 업무 담당 가산점이 2027학년도부터 신설되나요?',
    questions: {
      connectivity: {
        type: 'noul',
        instructions: '이 질문이 교원 전보 가산점 규정과 관련이 있는가?',
      },
    },
  });
  return {
    ok: typeof res.answers?.connectivity?.noul === 'number',
    modelName: res.model ?? (config.model || 'jev-latest'),
    latencyMs: Math.round(performance.now() - t0),
  };
}

export async function evaluateInquiryWithJev(
  config: JevConfig,
  query: string
): Promise<QaEvaluationResult> {
  const cleanQuery = query.trim();
  if (!cleanQuery) {
    throw new Error('질문 또는 키워드를 입력하세요.');
  }
  const pii = detectPiiInQuery(cleanQuery);
  if (pii.length > 0) {
    throw new Error(
      `개인정보(${pii.join(', ')})가 포함되어 외부 전송을 차단했습니다. 성명·주민번호·연락처를 제외한 일반 질의로 입력해 주세요.`
    );
  }

  const t0 = performance.now();
  const model = config.model || 'jev-latest';

  const metaPayload = {
    model,
    state: cleanQuery,
    questions: {
      answerStatus: {
        type: 'choice',
        instructions:
          '2027학년도 부산광역시 유·초등교원 인사관리(세부)기준 및 전보서류작성요령 PDF에 근거하여 답변 가능 여부를 판별하라.',
        criteria: {
          clear_rule: '교원 전보·인사 기준(급지, 연한, 근평, 가산점, 우대, 특례, 청간, 서식, 일정)에 명확한 기준이 있는 질의',
          need_condition_check: '교원 전보 관련 질의이나 직급·전입일·경력·자녀 연령 등 상대방 조건을 추가 확인해야 답할 수 있는 질의',
          out_of_pdf: '교원 전보·인사 서류 기준과 무관하거나 PDF 규정 외 인사위원 심의/별도 판단이 필요한 질의',
        },
      },
      suggestedTab: {
        type: 'choice',
        instructions: '질의 응대 후 바로 연결하면 가장 도움이 되는 업무 도구를 고르라.',
        criteria: {
          calculator: '사정점 계산, 급지점, 근평순위점, 제8조3항 도래시기, 제13조 청간전보 자격 판정',
          regulations: '조문 원문, 별표1~8 급지표, 별표9 배점표, 가산점 7x7 중복표 검색',
          auditor: '서식 1-1~1-5 명부·충원계획표 오류 검토 및 보완요청서 생성',
          forms: '서식 1~8-6 출력·사송·노란표지·날인·NEIS 매뉴얼 및 전보 일정',
          none: '특정 도구 이동 불필요',
        },
      },
    },
  };

  // 30개 근거 카드를 10건씩 3개 병렬 배치로 평가
  const chunks: { start: number; items: QaEvidenceCard[] }[] = [];
  for (let i = 0; i < QA_EVIDENCE_CARDS.length; i += 10) {
    chunks.push({ start: i, items: QA_EVIDENCE_CARDS.slice(i, i + 10) });
  }

  const cardPayloads = chunks.map((ch) => {
    const questions: Record<string, { type: 'noul'; instructions: string }> = {};
    ch.items.forEach((card, localIdx) => {
      const idx = ch.start + localIdx;
      questions[`card_${idx}`] = {
        type: 'noul',
        instructions: `질문자가 다음 전보 규정 항목의 내용을 묻고 있거나, 이 항목이 답변의 직접 근거가 되는가? [${card.title}] ${card.jevCriterion}`,
      };
    });
    return { model, state: cleanQuery, questions };
  });

  const [metaResp, ...cardResps] = await Promise.all([
    callJevApi(config, metaPayload),
    ...cardPayloads.map((p) => callJevApi(config, p)),
  ]);

  const cardScores: QaMatchItem[] = [];
  chunks.forEach((ch, cIdx) => {
    const ansMap = cardResps[cIdx]?.answers ?? {};
    ch.items.forEach((card, localIdx) => {
      const idx = ch.start + localIdx;
      const prob = ansMap[`card_${idx}`]?.noul ?? 0;
      cardScores.push({ card, score: roundProb(prob) });
    });
  });

  cardScores.sort((a, b) => b.score - a.score);

  const highMatches = cardScores.filter((m) => m.score >= 0.35);
  const matches = (highMatches.length >= 2 ? highMatches.slice(0, 6) : cardScores.slice(0, 4));

  const rawStatus = metaResp.answers?.answerStatus?.choice;
  let answerStatus: AnswerStatus =
    rawStatus === 'clear_rule' || rawStatus === 'need_condition_check' || rawStatus === 'out_of_pdf'
      ? rawStatus
      : 'need_condition_check';

  const extendedHits = searchExtendedOfficialData(cleanQuery);
  const topExtScore = extendedHits[0]?.score ?? 0;
  const maxCardProb = cardScores[0]?.score ?? 0;
  if (maxCardProb < 0.25) {
    answerStatus =
      topExtScore >= 0.65
        ? 'clear_rule'
        : topExtScore >= 0.3
        ? 'need_condition_check'
        : 'out_of_pdf';
  }

  const rawConfidence = metaResp.answers?.answerStatus?.confidence ?? maxCardProb;
  const statusConfidence = Math.max(rawConfidence, topExtScore);
  const rawTab = metaResp.answers?.suggestedTab?.choice;
  const suggestedTab: TabId | 'none' =
    topExtScore > maxCardProb && extendedHits[0]
      ? extendedHits[0].relatedTab
      : rawTab === 'calculator' || rawTab === 'regulations' || rawTab === 'auditor' || rawTab === 'forms'
      ? rawTab
      : matches[0]?.card.relatedTab ?? 'regulations';

  const totalInputTokens =
    (metaResp.usage?.input_tokens ?? 0) +
    cardResps.reduce((sum, r) => sum + (r.usage?.input_tokens ?? 0), 0);

  return {
    mode: 'jev',
    query: cleanQuery,
    answerStatus,
    statusConfidence: roundProb(statusConfidence),
    suggestedTab,
    matches,
    extendedHits,
    latencyMs: Math.round(performance.now() - t0),
    modelName: metaResp.model ?? model,
    inputTokens: totalInputTokens,
  };
}

/**
 * Reranks merged verbatim PDF / AutoRAG excerpts using TypeSafe Jev's noul classifier.
 */
export async function rerankVerbatimWithJev(
  config: JevConfig,
  query: string,
  candidates: VerbatimEvidenceHit[]
): Promise<VerbatimEvidenceHit[]> {
  if (!config.enabled || !config.apiKey.trim() || candidates.length === 0) {
    return candidates;
  }
  const cleanQuery = query.trim();
  if (!cleanQuery || detectPiiInQuery(cleanQuery).length > 0) {
    return candidates;
  }

  const head = candidates.slice(0, 8);
  const tail = candidates.slice(8);
  const questions: Record<string, { type: 'noul'; instructions: string }> = {};
  head.forEach((hit, idx) => {
    const compact = hit.excerpt.replace(/\s+/g, ' ').slice(0, 320);
    questions[`v_${idx}`] = {
      type: 'noul',
      instructions: `다음 공식 PDF 원문 발췌([${hit.shortTitle} ${hit.page}쪽] ${hit.sectionHint})가 질문자의 문의에 대한 직접 근거 또는 규정 원문인가? 원문: ${compact}`,
    };
  });

  try {
    const resp = await callJevApi(config, {
      model: config.model || 'jev-latest',
      state: cleanQuery,
      questions,
    });
    const ansMap = resp.answers ?? {};
    const reranked = head
      .map((hit, idx) => {
        const prob = ansMap[`v_${idx}`]?.noul;
        if (typeof prob !== 'number') return hit;
        const blended = roundProb(0.72 * prob + 0.28 * hit.score);
        return {
          ...hit,
          jevScore: roundProb(prob),
          score: blended,
        };
      })
      .sort((a, b) => b.score - a.score);
    return [...reranked, ...tail];
  } catch {
    return candidates;
  }
}
