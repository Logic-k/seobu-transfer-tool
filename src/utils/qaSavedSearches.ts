import { QA_EVIDENCE_CARDS } from '../data/qaKnowledgeBase';
import { SavedQaSearchItem, TabId } from '../types/transfer';
import { searchExtendedOfficialData } from './extendedKnowledgeSearch';
import {
  AnswerStatus,
  detectPiiInQuery,
  QaEvaluationResult,
  QaMatchItem,
  rankQaCardsLocally,
} from './jevClient';

export const SAVED_QA_STORAGE_KEY = 'seobu_saved_qa_searches_v1';
export const AUTO_HISTORY_STORAGE_KEY = 'seobu_qa_auto_history_v1';

const MAX_UNPINNED_HISTORY = 20;
const MAX_PINNED_SAVED = 100;

const VALID_ANSWER_STATUSES: readonly AnswerStatus[] = [
  'clear_rule',
  'need_condition_check',
  'out_of_pdf',
];

const VALID_TABS: readonly (TabId | 'none')[] = [
  'none',
  'dashboard',
  'qaAssistant',
  'regulations',
  'calculator',
  'auditor',
  'forms',
  'resources',
  'localAi',
];

const CARD_BY_ID = new Map(QA_EVIDENCE_CARDS.map((c) => [c.id, c]));

export function formatLocalDateTime(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export function normalizeQueryKey(query: string): string {
  return query.trim().replace(/\s+/g, ' ').toLowerCase();
}

function sanitizeSavedQaItem(raw: unknown): SavedQaSearchItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const src = raw as Record<string, unknown>;
  const query = typeof src.query === 'string' ? src.query.trim() : '';
  if (!query || detectPiiInQuery(query).length > 0) return null;

  const memo = typeof src.memo === 'string' ? src.memo : '';
  if (memo && detectPiiInQuery(memo).length > 0) return null;

  const id =
    typeof src.id === 'string' && src.id.trim()
      ? src.id.trim()
      : `qa-saved-${normalizeQueryKey(query).slice(0, 24)}`;
  const pinned = Boolean(src.pinned);
  const savedAt =
    typeof src.savedAt === 'string' && src.savedAt.trim()
      ? src.savedAt.trim()
      : formatLocalDateTime();
  const mode: 'jev' | 'local' = src.mode === 'jev' ? 'jev' : 'local';
  const answerStatus: AnswerStatus = VALID_ANSWER_STATUSES.includes(
    src.answerStatus as AnswerStatus
  )
    ? (src.answerStatus as AnswerStatus)
    : 'need_condition_check';
  const statusConfidence =
    typeof src.statusConfidence === 'number' && Number.isFinite(src.statusConfidence)
      ? Math.min(1, Math.max(0, src.statusConfidence))
      : 0.7;
  const suggestedTab: TabId | 'none' = VALID_TABS.includes(
    src.suggestedTab as TabId | 'none'
  )
    ? (src.suggestedTab as TabId | 'none')
    : 'none';

  const rawIds = Array.isArray(src.topCardIds) ? src.topCardIds : [];
  const rawScores = Array.isArray(src.topCardScores) ? src.topCardScores : [];
  const topCardIds: string[] = [];
  const topCardScores: number[] = [];

  for (let i = 0; i < rawIds.length && topCardIds.length < 4; i++) {
    const cid = rawIds[i];
    if (typeof cid === 'string' && CARD_BY_ID.has(cid)) {
      topCardIds.push(cid);
      const sc = rawScores[i];
      topCardScores.push(
        typeof sc === 'number' && Number.isFinite(sc)
          ? Math.min(1, Math.max(0, sc))
          : 0.75
      );
    }
  }

  const firstCard = topCardIds.length > 0 ? CARD_BY_ID.get(topCardIds[0]) : undefined;
  const topCardTitle =
    typeof src.topCardTitle === 'string' && src.topCardTitle.trim()
      ? src.topCardTitle.trim()
      : firstCard?.title ?? '매칭 근거 없음';
  const topPdfRef =
    typeof src.topPdfRef === 'string' && src.topPdfRef.trim()
      ? src.topPdfRef.trim()
      : firstCard?.pdfRef ?? '-';

  return {
    id,
    query,
    pinned,
    memo,
    savedAt,
    mode,
    answerStatus,
    statusConfidence,
    suggestedTab,
    topCardIds,
    topCardScores,
    topCardTitle,
    topPdfRef,
  };
}

export function loadSavedQaSearches(): SavedQaSearchItem[] {
  try {
    const raw = localStorage.getItem(SAVED_QA_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const items: SavedQaSearchItem[] = [];
    for (const entry of parsed) {
      const clean = sanitizeSavedQaItem(entry);
      if (!clean) continue;
      const key = normalizeQueryKey(clean.query);
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(clean);
    }
    return enforceCapacityLimits(items);
  } catch {
    return [];
  }
}

export function saveSavedQaSearches(items: SavedQaSearchItem[]): void {
  try {
    localStorage.setItem(SAVED_QA_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function loadAutoHistorySetting(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_HISTORY_STORAGE_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveAutoHistorySetting(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_HISTORY_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore
  }
}

function enforceCapacityLimits(list: SavedQaSearchItem[]): SavedQaSearchItem[] {
  const pinned = list.filter((i) => i.pinned).slice(0, MAX_PINNED_SAVED);
  const recent = list.filter((i) => !i.pinned).slice(0, MAX_UNPINNED_HISTORY);
  return [...pinned, ...recent].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.savedAt.localeCompare(a.savedAt);
  });
}

export function buildSavedQaItem(
  result: QaEvaluationResult,
  options?: {
    pinned?: boolean;
    memo?: string;
    existingId?: string;
    now?: Date;
  }
): SavedQaSearchItem {
  const trimmedQuery = result.query.trim();
  if (!trimmedQuery) {
    throw new Error('저장할 문의 내용이 비어 있습니다.');
  }
  const memo = (options?.memo ?? '').trim();
  if (
    detectPiiInQuery(trimmedQuery).length > 0 ||
    (memo && detectPiiInQuery(memo).length > 0)
  ) {
    throw new Error('개인식별정보가 포함된 문의나 메모는 저장할 수 없습니다.');
  }

  const topMatches = result.matches.slice(0, 4);
  return {
    id:
      options?.existingId ??
      `qa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    query: trimmedQuery,
    pinned: Boolean(options?.pinned),
    memo,
    savedAt: formatLocalDateTime(options?.now),
    mode: result.mode,
    answerStatus: result.answerStatus,
    statusConfidence: result.statusConfidence,
    suggestedTab: result.suggestedTab,
    topCardIds: topMatches.map((m) => m.card.id),
    topCardScores: topMatches.map((m) => m.score),
    topCardTitle: topMatches[0]?.card.title ?? '매칭 근거 없음',
    topPdfRef: topMatches[0]?.card.pdfRef ?? '-',
  };
}

export function upsertQaSearchEntry(
  list: SavedQaSearchItem[],
  result: QaEvaluationResult,
  options?: {
    pin?: boolean;
    memo?: string;
    now?: Date;
  }
): SavedQaSearchItem[] {
  const key = normalizeQueryKey(result.query);
  const existing = list.find((item) => normalizeQueryKey(item.query) === key);
  const nextPinned = options?.pin === true ? true : existing?.pinned ?? false;
  const nextMemo = options?.memo !== undefined ? options.memo : existing?.memo ?? '';
  const entry = buildSavedQaItem(result, {
    pinned: nextPinned,
    memo: nextMemo,
    existingId: existing?.id,
    now: options?.now,
  });
  const remaining = list.filter((item) => normalizeQueryKey(item.query) !== key);
  return enforceCapacityLimits([entry, ...remaining]);
}

export function togglePinQaSearch(
  list: SavedQaSearchItem[],
  id: string
): SavedQaSearchItem[] {
  const next = list.map((item) =>
    item.id === id ? { ...item, pinned: !item.pinned } : item
  );
  return enforceCapacityLimits(next);
}

export function updateQaSearchMemo(
  list: SavedQaSearchItem[],
  id: string,
  memo: string
): SavedQaSearchItem[] {
  const trimmed = memo.trim();
  if (trimmed && detectPiiInQuery(trimmed).length > 0) {
    throw new Error('메모에 개인식별정보를 입력할 수 없습니다.');
  }
  return list.map((item) => (item.id === id ? { ...item, memo: trimmed } : item));
}

export function removeQaSearch(
  list: SavedQaSearchItem[],
  id: string
): SavedQaSearchItem[] {
  return list.filter((item) => item.id !== id);
}

export function clearUnpinnedQaHistory(
  list: SavedQaSearchItem[]
): SavedQaSearchItem[] {
  return list.filter((item) => item.pinned);
}

export function rehydrateQaResult(item: SavedQaSearchItem): QaEvaluationResult {
  const extendedHits = searchExtendedOfficialData(item.query);
  const matches: QaMatchItem[] = [];
  for (let i = 0; i < item.topCardIds.length; i++) {
    const card = CARD_BY_ID.get(item.topCardIds[i]);
    if (card) {
      matches.push({
        card,
        score: item.topCardScores[i] ?? 0.75,
      });
    }
  }
  if (matches.length === 0) {
    const fallback = rankQaCardsLocally(item.query);
    return {
      ...fallback,
      mode: item.mode,
      answerStatus: item.answerStatus,
      statusConfidence: item.statusConfidence,
      suggestedTab: item.suggestedTab !== 'none' ? item.suggestedTab : fallback.suggestedTab,
      extendedHits,
      latencyMs: 0,
    };
  }
  return {
    mode: item.mode,
    query: item.query,
    answerStatus: item.answerStatus,
    statusConfidence: item.statusConfidence,
    suggestedTab: item.suggestedTab,
    matches,
    extendedHits,
    latencyMs: 0,
  };
}

export function sanitizeImportedQaSearches(raw: unknown): {
  valid: boolean;
  items: SavedQaSearchItem[];
  rejectedCount: number;
  errorReason?: string;
} {
  if (!Array.isArray(raw)) {
    return {
      valid: false,
      items: [],
      rejectedCount: 0,
      errorReason: '올바른 검색 저장함 JSON 배열 형식이 아닙니다.',
    };
  }
  const seen = new Set<string>();
  const items: SavedQaSearchItem[] = [];
  let rejectedCount = 0;

  for (const entry of raw) {
    const clean = sanitizeSavedQaItem(entry);
    if (!clean) {
      rejectedCount += 1;
      continue;
    }
    const key = normalizeQueryKey(clean.query);
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(clean);
  }

  if (items.length === 0 && raw.length > 0) {
    return {
      valid: false,
      items: [],
      rejectedCount,
      errorReason: '유효하거나 비식별화된 검색 저장 항목이 없습니다.',
    };
  }

  return {
    valid: true,
    items: enforceCapacityLimits(items),
    rejectedCount,
  };
}
