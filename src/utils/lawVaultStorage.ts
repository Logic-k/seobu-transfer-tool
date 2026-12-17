import { LawVaultStorageState, PersonalVaultEntry } from '../types/transfer';

export const LAW_VAULT_STORAGE_KEY = 'seobu_law_vault_v1';

const VALID_CATEGORIES: readonly PersonalVaultEntry['category'][] = [
  '법령·규약',
  '업무메모',
  '웹링크',
  '로컬문서경로',
];

export function getDefaultLawVaultState(): LawVaultStorageState {
  return {
    pinnedIds: ['law-busan-2027-criteria', 'law-edu-hr-rule'],
    memos: {},
    customEntries: [],
  };
}

export function sanitizePersonalRefOrUrl(value: string, category: PersonalVaultEntry['category']): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (category === '웹링크') {
    if (!/^https?:\/\//i.test(trimmed)) return '';
    return trimmed;
  }
  return trimmed;
}

export function sanitizeLawVaultState(raw: unknown): LawVaultStorageState {
  if (!raw || typeof raw !== 'object') {
    return getDefaultLawVaultState();
  }
  const obj = raw as Record<string, unknown>;

  const pinnedIds = Array.isArray(obj.pinnedIds)
    ? Array.from(
        new Set(obj.pinnedIds.filter((v): v is string => typeof v === 'string' && v.trim().length > 0))
      )
    : [];

  const memos: Record<string, string> = {};
  if (obj.memos && typeof obj.memos === 'object') {
    for (const [k, v] of Object.entries(obj.memos as Record<string, unknown>)) {
      if (typeof k === 'string' && k.trim() && typeof v === 'string' && v.trim()) {
        memos[k] = v;
      }
    }
  }

  const customEntries: PersonalVaultEntry[] = [];
  if (Array.isArray(obj.customEntries)) {
    for (const item of obj.customEntries) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Record<string, unknown>;
      const title = typeof e.title === 'string' ? e.title.trim() : '';
      if (!title) continue;
      const category = VALID_CATEGORIES.includes(e.category as PersonalVaultEntry['category'])
        ? (e.category as PersonalVaultEntry['category'])
        : '업무메모';
      const refRaw = typeof e.refOrUrl === 'string' ? e.refOrUrl : '';
      const refOrUrl = sanitizePersonalRefOrUrl(refRaw, category);
      const tags = Array.isArray(e.tags)
        ? Array.from(
            new Set(
              e.tags
                .filter((t): t is string => typeof t === 'string')
                .map((t) => t.trim())
                .filter(Boolean)
            )
          ).slice(0, 8)
        : [];
      customEntries.push({
        id:
          typeof e.id === 'string' && e.id.trim()
            ? e.id.trim()
            : `pv-${Date.now()}-${customEntries.length}`,
        category,
        title,
        refOrUrl,
        content: typeof e.content === 'string' ? e.content.trim() : '',
        tags,
        pinned: Boolean(e.pinned),
        updatedAt:
          typeof e.updatedAt === 'string' && e.updatedAt.trim() ? e.updatedAt.trim() : '-',
      });
    }
  }

  return { pinnedIds, memos, customEntries };
}

export function loadLawVaultState(): LawVaultStorageState {
  try {
    const saved = localStorage.getItem(LAW_VAULT_STORAGE_KEY);
    if (!saved) return getDefaultLawVaultState();
    return sanitizeLawVaultState(JSON.parse(saved));
  } catch {
    return getDefaultLawVaultState();
  }
}

export function saveLawVaultState(state: LawVaultStorageState): void {
  try {
    localStorage.setItem(LAW_VAULT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function createVaultExportPayload(state: LawVaultStorageState): string {
  return JSON.stringify(
    {
      schema: 'seobu-law-vault-v1',
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}

export function parseVaultImportJson(
  jsonText: string
): { valid: true; state: LawVaultStorageState } | { valid: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: '올바른 JSON 객체 형식이 아닙니다.' };
    }
    const payload =
      parsed.schema === 'seobu-law-vault-v1' && parsed.data && typeof parsed.data === 'object'
        ? parsed.data
        : parsed;
    if (
      !('customEntries' in payload) &&
      !('pinnedIds' in payload) &&
      !('memos' in payload)
    ) {
      return { valid: false, error: '내 자료실 백업 형식(pinnedIds/memos/customEntries)이 아닙니다.' };
    }
    return { valid: true, state: sanitizeLawVaultState(payload) };
  } catch {
    return { valid: false, error: 'JSON 파일을 해석할 수 없습니다. 올바른 백업 파일인지 확인하세요.' };
  }
}
