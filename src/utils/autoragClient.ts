import { invoke } from '@tauri-apps/api/core';
import { AutoRagConfig, VerbatimEvidenceHit } from '../types/transfer';
import { isTauriEnvironment } from './nativeBridge';

export const AUTORAG_STORAGE_KEY = 'seobu_autorag_config_v1';

export const DEFAULT_AUTORAG_CONFIG: AutoRagConfig = {
  enabled: false,
  baseUrl: 'http://127.0.0.1:8765',
  topK: 6,
};

function isPrivateIpv4(host: string): boolean {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const octets = m.slice(1).map((n) => Number(n));
  if (octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;
  const [a, b] = octets;
  if (a === 127) return true;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

/**
 * Allows localhost and private LAN / HomeDroid servers while blocking arbitrary internet hosts.
 */
export function validateAutoRagUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('올바른 AutoRAG 서버 URL 형식(예: http://127.0.0.1:8765)이 아닙니다.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('AutoRAG 서버 주소는 http:// 또는 https:// 이어야 합니다.');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const allowed =
    host === 'localhost' ||
    host === '::1' ||
    isPrivateIpv4(host) ||
    host.endsWith('.local') ||
    host.startsWith('homedroid');

  if (!allowed) {
    throw new Error(
      `보안상 내 PC(127.0.0.1/localhost) 또는 사설망(192.168.x.x·10.x.x.x·homedroid) 주소만 허용됩니다: ${host}`
    );
  }
  return trimmed;
}

export function loadAutoRagConfig(): AutoRagConfig {
  try {
    const raw = localStorage.getItem(AUTORAG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AutoRagConfig>;
      return {
        enabled: Boolean(parsed.enabled),
        baseUrl:
          typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim()
            ? parsed.baseUrl.trim()
            : DEFAULT_AUTORAG_CONFIG.baseUrl,
        topK:
          typeof parsed.topK === 'number' && parsed.topK >= 1 && parsed.topK <= 20
            ? Math.round(parsed.topK)
            : DEFAULT_AUTORAG_CONFIG.topK,
      };
    }
  } catch {
    // ignore storage parse failure
  }
  return DEFAULT_AUTORAG_CONFIG;
}

export function saveAutoRagConfig(cfg: AutoRagConfig): void {
  try {
    localStorage.setItem(AUTORAG_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage failure
  }
}

export interface AutoRagHealthResult {
  ok: boolean;
  engine: string;
  docCount: number;
  pageCount: number;
  extraDocCount: number;
  autoragInstalled: boolean;
  latencyMs: number;
}

export interface AutoRagSearchResponse {
  engine: string;
  hits: VerbatimEvidenceHit[];
  latencyMs: number;
}

async function requestAutoRag<T>(
  baseUrl: string,
  path: string,
  method: 'GET' | 'POST',
  body?: Record<string, unknown>
): Promise<T> {
  const safeBase = validateAutoRagUrl(baseUrl);
  if (isTauriEnvironment()) {
    return invoke<T>('autorag_request', {
      baseUrl: safeBase,
      path,
      method,
      body: body ?? null,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const resp = await fetch(`${safeBase}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (!resp.ok) {
      const msg = (await resp.text()).slice(0, 200);
      throw new Error(`AutoRAG HTTP ${resp.status}: ${msg}`);
    }
    return (await resp.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkAutoRagHealth(
  cfg: AutoRagConfig
): Promise<AutoRagHealthResult> {
  const t0 = performance.now();
  const raw = await requestAutoRag<{
    ok: boolean;
    engine?: string;
    doc_count?: number;
    page_count?: number;
    extra_doc_count?: number;
    autorag_installed?: boolean;
  }>(cfg.baseUrl, '/health', 'GET');
  return {
    ok: Boolean(raw.ok),
    engine: raw.engine ?? 'pymupdf-bm25-compat',
    docCount: raw.doc_count ?? 0,
    pageCount: raw.page_count ?? 0,
    extraDocCount: raw.extra_doc_count ?? 0,
    autoragInstalled: Boolean(raw.autorag_installed),
    latencyMs: Math.round(performance.now() - t0),
  };
}

export async function triggerAutoRagReindex(
  cfg: AutoRagConfig
): Promise<AutoRagHealthResult> {
  const t0 = performance.now();
  const raw = await requestAutoRag<{
    ok: boolean;
    engine?: string;
    doc_count?: number;
    page_count?: number;
    extra_doc_count?: number;
    autorag_installed?: boolean;
  }>(cfg.baseUrl, '/reindex', 'POST', {});
  return {
    ok: Boolean(raw.ok),
    engine: raw.engine ?? 'pymupdf-bm25-compat',
    docCount: raw.doc_count ?? 0,
    pageCount: raw.page_count ?? 0,
    extraDocCount: raw.extra_doc_count ?? 0,
    autoragInstalled: Boolean(raw.autorag_installed),
    latencyMs: Math.round(performance.now() - t0),
  };
}

export async function queryAutoRagServer(
  cfg: AutoRagConfig,
  query: string
): Promise<AutoRagSearchResponse> {
  const t0 = performance.now();
  const raw = await requestAutoRag<{
    engine?: string;
    hits?: {
      id?: string;
      doc_id: string;
      doc_title: string;
      short_title: string;
      page: number;
      total_pages: number;
      section_hint?: string;
      excerpt: string;
      full_page_text: string;
      score: number;
      matched_terms?: string[];
    }[];
  }>(cfg.baseUrl, '/search', 'POST', {
    query: query.trim(),
    top_k: cfg.topK,
  });

  const hits: VerbatimEvidenceHit[] = (raw.hits ?? []).map((h, i) => ({
    id: h.id ?? `autorag_${h.doc_id}_p${h.page}_${i}`,
    sourceType: 'autorag',
    docId: h.doc_id,
    docTitle: h.doc_title,
    shortTitle: h.short_title,
    page: h.page,
    totalPages: h.total_pages,
    sectionHint: h.section_hint || `${h.short_title} ${h.page}쪽`,
    excerpt: h.excerpt,
    fullPageText: h.full_page_text,
    score: Math.max(0, Math.min(1, Number(h.score) || 0)),
    matchedTerms: Array.isArray(h.matched_terms) ? h.matched_terms : [],
  }));

  return {
    engine: raw.engine ?? 'pymupdf-bm25-compat',
    hits,
    latencyMs: Math.round(performance.now() - t0),
  };
}

export async function fetchAutoRagPage(
  cfg: AutoRagConfig,
  docId: string,
  page: number
): Promise<{
  docId: string;
  docTitle: string;
  shortTitle: string;
  page: number;
  totalPages: number;
  sectionHint: string;
  text: string;
}> {
  const encodedDoc = encodeURIComponent(docId);
  const raw = await requestAutoRag<{
    doc_id: string;
    doc_title: string;
    short_title: string;
    page: number;
    total_pages: number;
    section_hint?: string;
    contents: string;
  }>(cfg.baseUrl, `/page?doc_id=${encodedDoc}&page=${page}`, 'GET');

  return {
    docId: raw.doc_id,
    docTitle: raw.doc_title,
    shortTitle: raw.short_title,
    page: raw.page,
    totalPages: raw.total_pages,
    sectionHint: raw.section_hint || `${raw.short_title} ${raw.page}쪽`,
    text: raw.contents,
  };
}
