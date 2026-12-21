import { invoke } from '@tauri-apps/api/core';
import {
  HomeDroidSyncConfig,
  SchoolChecklistState,
  SchoolReviewRecord,
  SchoolReviewStatus,
  UserMode,
} from '../types/transfer';
import { detectPiiInQuery } from './jevClient';
import { isTauriEnvironment } from './nativeBridge';

export const HOMEDROID_SYNC_STORAGE_KEY = 'seobu_homedroid_sync_v1';
export const DEFAULT_HOMEDROID_URL = 'https://homedroid.tail6815cf.ts.net:8443';

function isPrivateOrTailnetIpv4(host: string): boolean {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const octets = m.slice(1).map((n) => Number(n));
  if (octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;
  const [a, b] = octets;
  if (a === 127) return true;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

/**
 * Allows HTTPS Tailscale Funnel (`*.ts.net`), Tailnet (`100.64~127.*`),
 * HomeDroid LAN (`192.168.*`/`10.*`), or localhost for local verification.
 */
export function validateHomeDroidUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('올바른 HomeDroid 서버 주소(예: https://homedroid.tail6815cf.ts.net:8443)가 아닙니다.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('서버 주소는 https:// 또는 http:// 로 시작해야 합니다.');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) {
    throw new Error('호스트 이름이 비어 있습니다.');
  }

  if (host.endsWith('.ts.net')) {
    if (parsed.protocol !== 'https:') {
      throw new Error('Tailscale Funnel(*.ts.net) 주소는 보안상 https:// 만 허용됩니다.');
    }
    return trimmed;
  }

  const allowed =
    host === 'localhost' ||
    host === '::1' ||
    isPrivateOrTailnetIpv4(host) ||
    host.endsWith('.local') ||
    host.startsWith('homedroid');

  if (!allowed) {
    throw new Error(
      `보안상 Tailscale Funnel(https://*.ts.net), Tailnet, 사설망(192.168.*·10.*) 또는 localhost만 허용됩니다: ${host}`
    );
  }
  return trimmed;
}

export function loadHomeDroidSyncConfig(): HomeDroidSyncConfig {
  try {
    const raw = localStorage.getItem(HOMEDROID_SYNC_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<HomeDroidSyncConfig>;
      return {
        baseUrl:
          typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim()
            ? parsed.baseUrl.trim()
            : DEFAULT_HOMEDROID_URL,
        autoSync: parsed.autoSync !== false,
        lastSyncAt: typeof parsed.lastSyncAt === 'string' ? parsed.lastSyncAt : '',
        authToken: typeof parsed.authToken === 'string' ? parsed.authToken : '',
        userEmail: typeof parsed.userEmail === 'string' ? parsed.userEmail : '',
        userRole:
          parsed.userRole === 'supervisor' || parsed.userRole === 'assistant'
            ? parsed.userRole
            : undefined,
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : undefined,
      };
    }
  } catch {
    // ignore storage parse failure
  }
  return {
    baseUrl: DEFAULT_HOMEDROID_URL,
    autoSync: true,
    lastSyncAt: '',
    authToken: '',
    userEmail: '',
  };
}

export function saveHomeDroidSyncConfig(cfg: HomeDroidSyncConfig): void {
  try {
    localStorage.setItem(HOMEDROID_SYNC_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage failure
  }
}

export function clearHomeDroidAuth(cfg: HomeDroidSyncConfig): HomeDroidSyncConfig {
  const next: HomeDroidSyncConfig = {
    ...cfg,
    authToken: '',
    userEmail: '',
    userRole: undefined,
    displayName: undefined,
  };
  saveHomeDroidSyncConfig(next);
  return next;
}

export function detectPiiInReviewRecord(rec: SchoolReviewRecord): string[] {
  const findings = [
    ...detectPiiInQuery(rec.supplementReason ?? ''),
    ...detectPiiInQuery(rec.memo ?? ''),
  ];
  return Array.from(new Set(findings));
}

async function syncRequest<T>(
  baseUrl: string,
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  token?: string,
  body?: Record<string, unknown>
): Promise<T> {
  const safeBase = validateHomeDroidUrl(baseUrl);
  if (isTauriEnvironment()) {
    return invoke<T>('homedroid_sync_request', {
      baseUrl: safeBase,
      path,
      method,
      token: token ?? null,
      body: body ?? null,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const headers: Record<string, string> = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (token && token.trim()) headers.Authorization = `Bearer ${token.trim()}`;

    const resp = await fetch(`${safeBase}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await resp.text();
    if (!resp.ok) {
      let detail = text.slice(0, 220);
      try {
        const parsed = JSON.parse(text) as { message?: string };
        if (parsed.message) detail = parsed.message;
      } catch {
        // use raw text
      }
      throw new Error(`HTTP ${resp.status}: ${detail}`);
    }
    return text.trim() ? (JSON.parse(text) as T) : ({ ok: true } as T);
  } finally {
    clearTimeout(timer);
  }
}

export interface LoginHomeDroidResult {
  token: string;
  email: string;
  role: UserMode;
  displayName: string;
}

export async function loginHomeDroid(
  baseUrl: string,
  email: string,
  password: string
): Promise<LoginHomeDroidResult> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    throw new Error('계정 이메일과 비밀번호를 입력하세요.');
  }
  const resp = await syncRequest<{
    token?: string;
    record?: {
      email?: string;
      role?: string;
      display_name?: string;
    };
  }>(baseUrl, '/api/collections/transfer_members/auth-with-password', 'POST', undefined, {
    identity: cleanEmail,
    password,
  });

  if (!resp.token || !resp.record) {
    throw new Error('로그인 응답에 인증 토큰이 없습니다.');
  }
  const role: UserMode = resp.record.role === 'supervisor' ? 'supervisor' : 'assistant';
  return {
    token: resp.token,
    email: resp.record.email ?? cleanEmail,
    role,
    displayName: resp.record.display_name || (role === 'supervisor' ? '장학사' : '기관운영실무사'),
  };
}

interface PbReviewRecord {
  id: string;
  school_id: string;
  school_name: string;
  office: string;
  grade: string;
  zone: number;
  status: string;
  applicant_count: number;
  error_count: number;
  warning_count: number;
  checklist_json?: Partial<SchoolChecklistState> | null;
  supplement_reason?: string;
  memo?: string;
  updated_by?: string;
  updated_role?: string;
  client_updated_at?: string;
  updated?: string;
}

export async function pullHomeDroidReviews(
  baseUrl: string,
  token: string
): Promise<Record<string, SchoolReviewRecord>> {
  const resp = await syncRequest<{ items?: PbReviewRecord[] }>(
    baseUrl,
    '/api/collections/transfer_school_reviews/records?perPage=500&sort=-updated',
    'GET',
    token
  );
  const out: Record<string, SchoolReviewRecord> = {};
  for (const item of resp.items ?? []) {
    const status = (
      ['미제출', '검토대기', '보완요청', '검토완료'].includes(item.status)
        ? item.status
        : '미제출'
    ) as SchoolReviewStatus;
    const ck = item.checklist_json ?? {};
    const checklist: SchoolChecklistState = {
      form1_official: Boolean(ck.form1_official),
      form1_1_roster: Boolean(ck.form1_1_roster),
      form1_2_rank: Boolean(ck.form1_2_rank),
      form1_3_bonus: Boolean(ck.form1_3_bonus),
      form1_4_5_plan: Boolean(ck.form1_4_5_plan),
      form8_cover: Boolean(ck.form8_cover),
      neis_submitted: Boolean(ck.neis_submitted),
    };
    const stamp = item.client_updated_at || item.updated?.slice(0, 19) || '';
    out[item.school_id] = {
      schoolId: item.school_id,
      schoolName: item.school_name,
      office: (['서부', '남부', '북부', '동래', '해운대'].includes(item.office)
        ? item.office
        : '서부') as SchoolReviewRecord['office'],
      grade: (['가', '나', '다', '라'].includes(item.grade)
        ? item.grade
        : '나') as SchoolReviewRecord['grade'],
      zone: Number(item.zone) || 1,
      status,
      applicantCount: Number(item.applicant_count) || 0,
      errorCount: Number(item.error_count) || 0,
      warningCount: Number(item.warning_count) || 0,
      checklist,
      supplementReason: item.supplement_reason ?? '',
      memo: item.memo ?? '',
      updatedAt: stamp || '-',
      updatedBy: item.updated_by || undefined,
      updatedRole:
        item.updated_role === 'supervisor' || item.updated_role === 'assistant'
          ? item.updated_role
          : undefined,
    };
  }
  return out;
}

export interface PushSyncResult {
  syncedCount: number;
  skippedByRoleCount: number;
  rejectedPiiCount: number;
  serverTime: string;
}

export async function pushHomeDroidReviews(
  baseUrl: string,
  token: string,
  records: SchoolReviewRecord[]
): Promise<PushSyncResult> {
  const safePayload: SchoolReviewRecord[] = [];
  let localRejectedPii = 0;

  for (const r of records) {
    if (detectPiiInReviewRecord(r).length > 0) {
      localRejectedPii += 1;
      continue;
    }
    safePayload.push(r);
  }

  if (safePayload.length === 0) {
    return {
      syncedCount: 0,
      skippedByRoleCount: 0,
      rejectedPiiCount: localRejectedPii,
      serverTime: new Date().toISOString(),
    };
  }

  const resp = await syncRequest<{
    ok: boolean;
    syncedCount?: number;
    skippedByRoleCount?: number;
    rejectedPiiCount?: number;
    serverTime?: string;
  }>(baseUrl, '/api/transfer/upsert', 'POST', token, {
    records: safePayload,
  });

  return {
    syncedCount: resp.syncedCount ?? 0,
    skippedByRoleCount: resp.skippedByRoleCount ?? 0,
    rejectedPiiCount: (resp.rejectedPiiCount ?? 0) + localRejectedPii,
    serverTime: resp.serverTime ?? new Date().toISOString(),
  };
}

function parseSortableStamp(stamp: string): string {
  if (!stamp || stamp === '-') return '';
  return stamp.trim();
}

function checklistDoneCount(c?: SchoolChecklistState): number {
  if (!c) return 0;
  return Object.values(c).filter(Boolean).length;
}

function hasMeaningfulData(r?: SchoolReviewRecord): boolean {
  if (!r) return false;
  return (
    r.status !== '미제출' ||
    r.applicantCount > 0 ||
    r.errorCount > 0 ||
    r.warningCount > 0 ||
    Boolean(r.memo.trim()) ||
    Boolean(r.supplementReason.trim()) ||
    checklistDoneCount(r.checklist) > 0
  );
}

/**
 * School-level conflict-safe merge:
 * - Untouched schools on one side adopt edits from the other side.
 * - `검토완료` approved by a supervisor is protected against older/non-supervisor overwrites.
 * - Otherwise newer timestamp (`updatedAt`) wins cleanly.
 */
export function mergeReviewRecords(
  localMap: Record<string, SchoolReviewRecord>,
  remoteMap: Record<string, SchoolReviewRecord>
): { merged: Record<string, SchoolReviewRecord>; updatedFromRemoteCount: number } {
  const merged: Record<string, SchoolReviewRecord> = { ...localMap };
  let updatedFromRemoteCount = 0;

  for (const [schoolId, remote] of Object.entries(remoteMap)) {
    const local = localMap[schoolId];
    if (!local) {
      merged[schoolId] = remote;
      updatedFromRemoteCount += 1;
      continue;
    }

    const localActive = hasMeaningfulData(local);
    const remoteActive = hasMeaningfulData(remote);
    if (!localActive && remoteActive) {
      merged[schoolId] = remote;
      updatedFromRemoteCount += 1;
      continue;
    }
    if (localActive && !remoteActive) {
      continue;
    }

    const localStamp = parseSortableStamp(local.updatedAt);
    const remoteStamp = parseSortableStamp(remote.updatedAt);

    // Protect supervisor-approved final status
    if (
      remote.status === '검토완료' &&
      local.status !== '검토완료' &&
      remote.updatedRole === 'supervisor'
    ) {
      merged[schoolId] = remote;
      updatedFromRemoteCount += 1;
      continue;
    }
    if (
      local.status === '검토완료' &&
      remote.status !== '검토완료' &&
      local.updatedRole === 'supervisor'
    ) {
      continue;
    }

    if (remoteStamp > localStamp) {
      merged[schoolId] = remote;
      updatedFromRemoteCount += 1;
    }
  }

  return { merged, updatedFromRemoteCount };
}
