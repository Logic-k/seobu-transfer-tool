import { invoke } from '@tauri-apps/api/core';
import { REGULATION_ARTICLES } from '../data/regulations';
import { LocalAiConfig } from '../types/transfer';
import { DEFAULT_CLOUD_AI_CONFIG, askCloudAi, parseCloudAiConfig } from './cloudAi';
import { isTauriEnvironment } from './nativeBridge';

export const LOCAL_AI_STORAGE_KEY = 'seobu_local_ai_config_v1';

export const DEFAULT_LOCAL_AI_CONFIG: LocalAiConfig = {
  enabled: false,
  engine: 'local',
  provider: 'ollama',
  baseUrl: 'http://127.0.0.1:11434',
  model: '',
  cloud: DEFAULT_CLOUD_AI_CONFIG,
};

export function loadLocalAiConfig(): LocalAiConfig {
  try {
    const raw = localStorage.getItem(LOCAL_AI_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalAiConfig>;
      return {
        enabled: Boolean(parsed.enabled),
        engine: parsed.engine === 'cloud' ? 'cloud' : 'local',
        provider:
          parsed.provider === 'openai_compatible' || parsed.provider === 'managed'
            ? parsed.provider
            : 'ollama',
        baseUrl: parsed.baseUrl || DEFAULT_LOCAL_AI_CONFIG.baseUrl,
        model: parsed.model || '',
        cloud: parseCloudAiConfig(parsed.cloud),
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_LOCAL_AI_CONFIG;
}

export function saveLocalAiConfig(cfg: LocalAiConfig): void {
  try {
    localStorage.setItem(LOCAL_AI_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function validateLocalhostEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('올바른 로컬 서버 URL 형식이 아닙니다. (예: http://127.0.0.1:11434)');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('http:// 또는 https:// 프로토콜만 지원합니다.');
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== '127.0.0.1' && host !== 'localhost') {
    throw new Error('보안 정책상 로컬 AI는 127.0.0.1 또는 localhost 주소만 연결할 수 있습니다.');
  }
  return trimmed;
}

export function extractRelevantRegulationContext(question: string): string {
  const tokens = question
    .trim()
    .toLowerCase()
    .split(/[\s,./()]+/)
    .filter((t) => t.length >= 2);

  const scored = REGULATION_ARTICLES.map((art) => {
    const haystack = `${art.articleNo} ${art.title} ${art.summary} ${art.content} ${art.keyRules.join(' ')}`.toLowerCase();
    let score = 0;
    for (const tk of tokens) {
      if (haystack.includes(tk)) score += 1;
    }
    if (art.is2027Amended && /2027|신설|개정|통학|통합|방과후/.test(question)) {
      score += 2;
    }
    return { art, score };
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(
      ({ art }) =>
        `[${art.source} ${art.articleNo} (${art.pdfRef}) ${art.title}]\n요약: ${art.summary}\n세부: ${art.content}\n핵심: ${art.keyRules.join(' / ')}`
    );

  return scored.join('\n\n');
}

export async function listLocalModels(config: LocalAiConfig): Promise<string[]> {
  const safeBase = validateLocalhostEndpoint(config.baseUrl);
  if (isTauriEnvironment()) {
    return invoke<string[]>('local_ai_list_models', {
      provider: config.provider,
      baseUrl: safeBase,
    });
  }

  if (config.provider === 'ollama') {
    const res = await fetch(`${safeBase}/api/tags`);
    if (!res.ok) throw new Error(`Ollama 연결 오류 (HTTP ${res.status})`);
    const data = (await res.json()) as { models?: { name: string }[] };
    return (data.models ?? []).map((m) => m.name);
  }

  const res = await fetch(`${safeBase}/v1/models`);
  if (!res.ok) throw new Error(`로컬 서버 연결 오류 (HTTP ${res.status})`);
  const data = (await res.json()) as { data?: { id: string }[] };
  return (data.data ?? []).map((m) => m.id);
}

/** 설정에서 고른 곳(로컬 또는 클라우드)에 질문한다. */
export async function askAi(
  config: LocalAiConfig,
  userPrompt: string,
  includeRegulationContext: boolean
): Promise<string> {
  const systemPrompt = buildSystemPrompt(userPrompt, includeRegulationContext);
  return config.engine === 'cloud'
    ? askCloudAi(config.cloud, systemPrompt, userPrompt)
    : askLocalAi(config, systemPrompt, userPrompt);
}

function buildSystemPrompt(userPrompt: string, includeRegulationContext: boolean): string {
  const contextBlock = includeRegulationContext
    ? extractRelevantRegulationContext(userPrompt)
    : '';

  return [
    '당신은 부산광역시서부교육지원청 유·초등교원 전보업무 실무를 보조하는 규정 검토 도우미입니다.',
    '반드시 제공된 2027학년도 부산광역시교육청 유·초등교원 인사관리기준·세부기준·전보관련서류작성요령 근거만 바탕으로 간결하고 정확하게 답변하세요.',
    '개인정보(성명, 주민번호 등)는 절대 요청하거나 출력하지 말고 비식별 관리번호만 사용하세요.',
    '근거가 불확실하면 추측하지 말고 장학사 또는 관련 조문 확인을 안내하세요.',
    contextBlock ? `\n[참고 근간자료 발췌]\n${contextBlock}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

async function askLocalAi(
  config: LocalAiConfig,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const safeBase = validateLocalhostEndpoint(config.baseUrl);
  if (!config.model.trim()) {
    throw new Error('먼저 로컬 AI 모델을 선택하세요.');
  }

  if (isTauriEnvironment()) {
    return invoke<string>('local_ai_chat', {
      provider: config.provider,
      baseUrl: safeBase,
      model: config.model,
      systemPrompt,
      userPrompt,
    });
  }

  if (config.provider === 'ollama') {
    const res = await fetch(`${safeBase}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        stream: false,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Ollama 질의 오류 (HTTP ${res.status})`);
    const data = (await res.json()) as { message?: { content?: string } };
    return data.message?.content ?? '(응답 없음)';
  }

  const res = await fetch(`${safeBase}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`로컬 AI 질의 오류 (HTTP ${res.status})`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? '(응답 없음)';
}
