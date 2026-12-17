import { AssistantWorkbookState, CustomAssistantTask } from '../types/transfer';

export const ASSISTANT_WORKBOOK_STORAGE_KEY = 'seobu_assistant_workbook_v1';

export function getDefaultAssistantWorkbookState(): AssistantWorkbookState {
  return {
    checkedIds: [],
    customTasks: [],
    notes: {},
  };
}

export function sanitizeAssistantWorkbookState(raw: unknown): AssistantWorkbookState {
  if (!raw || typeof raw !== 'object') {
    return getDefaultAssistantWorkbookState();
  }
  const obj = raw as Record<string, unknown>;

  const checkedIds = Array.isArray(obj.checkedIds)
    ? Array.from(
        new Set(obj.checkedIds.filter((v): v is string => typeof v === 'string' && v.trim().length > 0))
      )
    : [];

  const customTasks: CustomAssistantTask[] = [];
  if (Array.isArray(obj.customTasks)) {
    for (const item of obj.customTasks) {
      if (!item || typeof item !== 'object') continue;
      const t = item as Record<string, unknown>;
      const title = typeof t.title === 'string' ? t.title.trim() : '';
      if (!title) continue;
      customTasks.push({
        id: typeof t.id === 'string' && t.id.trim() ? t.id.trim() : `ct-${Date.now()}-${customTasks.length}`,
        stage: typeof t.stage === 'string' && t.stage.trim() ? t.stage.trim() : '상시·개인 할 일',
        title,
        memo: typeof t.memo === 'string' ? t.memo.trim() : '',
        done: Boolean(t.done),
        createdAt: typeof t.createdAt === 'string' && t.createdAt.trim() ? t.createdAt.trim() : '-',
      });
    }
  }

  const notes: Record<string, string> = {};
  if (obj.notes && typeof obj.notes === 'object') {
    for (const [k, v] of Object.entries(obj.notes as Record<string, unknown>)) {
      if (typeof k === 'string' && k.trim() && typeof v === 'string') {
        notes[k] = v;
      }
    }
  }

  return { checkedIds, customTasks, notes };
}

export function loadAssistantWorkbookState(): AssistantWorkbookState {
  try {
    const saved = localStorage.getItem(ASSISTANT_WORKBOOK_STORAGE_KEY);
    if (!saved) return getDefaultAssistantWorkbookState();
    return sanitizeAssistantWorkbookState(JSON.parse(saved));
  } catch {
    return getDefaultAssistantWorkbookState();
  }
}

export function saveAssistantWorkbookState(state: AssistantWorkbookState): void {
  try {
    localStorage.setItem(ASSISTANT_WORKBOOK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function createAssistantExportPayload(state: AssistantWorkbookState): string {
  return JSON.stringify(
    {
      schema: 'seobu-assistant-workbook-v1',
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}

export function parseAssistantImportJson(
  jsonText: string
): { valid: true; state: AssistantWorkbookState } | { valid: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: '올바른 JSON 객체 형식이 아닙니다.' };
    }
    const payload =
      parsed.schema === 'seobu-assistant-workbook-v1' &&
      parsed.data &&
      typeof parsed.data === 'object'
        ? parsed.data
        : parsed;
    if (
      !('checkedIds' in payload) &&
      !('customTasks' in payload) &&
      !('notes' in payload)
    ) {
      return {
        valid: false,
        error: '실무사 워크북 백업 형식(checkedIds/customTasks/notes)이 아닙니다.',
      };
    }
    return { valid: true, state: sanitizeAssistantWorkbookState(payload) };
  } catch {
    return {
      valid: false,
      error: 'JSON 파일을 해석할 수 없습니다. 올바른 백업 파일인지 확인하세요.',
    };
  }
}
