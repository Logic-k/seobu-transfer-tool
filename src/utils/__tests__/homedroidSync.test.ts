import { describe, expect, it } from 'vitest';
import { SchoolReviewRecord } from '../../types/transfer';
import {
  detectPiiInReviewRecord,
  mergeReviewRecords,
  validateHomeDroidUrl,
} from '../homedroidSync';
import { DEFAULT_CHECKLIST } from '../recordValidator';

function makeReview(
  schoolId: string,
  overrides: Partial<SchoolReviewRecord> = {}
): SchoolReviewRecord {
  return {
    schoolId,
    schoolName: `${schoolId}초`,
    office: '서부',
    grade: '가',
    zone: 1,
    status: '미제출',
    applicantCount: 0,
    errorCount: 0,
    warningCount: 0,
    checklist: { ...DEFAULT_CHECKLIST },
    memo: '',
    supplementReason: '',
    updatedAt: '-',
    ...overrides,
  };
}

describe('HomeDroid Tailscale Sync URL & PII Guard', () => {
  it('validates Tailscale Funnel HTTPS, Tailnet CGNAT, LAN, and localhost URLs', () => {
    expect(validateHomeDroidUrl('https://homedroid.tail6815cf.ts.net:8443/')).toBe(
      'https://homedroid.tail6815cf.ts.net:8443'
    );
    expect(validateHomeDroidUrl('http://100.80.12.34:8095')).toBe('http://100.80.12.34:8095');
    expect(validateHomeDroidUrl('http://192.168.45.65:8095')).toBe('http://192.168.45.65:8095');
    expect(validateHomeDroidUrl('http://127.0.0.1:8096')).toBe('http://127.0.0.1:8096');

    expect(() => validateHomeDroidUrl('http://homedroid.tail6815cf.ts.net:8443')).toThrow();
    expect(() => validateHomeDroidUrl('https://evil.example.com')).toThrow();
    expect(() => validateHomeDroidUrl('http://8.8.8.8:8095')).toThrow();
  });

  it('blocks PII in school review memos/reasons while allowing anonymized codes', () => {
    const safeRec = makeReview('bumin', {
      supplementReason: '교원#03 보직교사와 학폭담당 가산점 중복 정정 요청',
      memo: '12.18 사송 접수 확인',
    });
    expect(detectPiiInReviewRecord(safeRec)).toEqual([]);

    const withPhone = makeReview('daesin', {
      memo: '교감 연락처 010-1234-5678 확인',
    });
    expect(detectPiiInReviewRecord(withPhone)).toContain('전화·휴대전화번호');

    const withRrn = makeReview('daesin', {
      supplementReason: '880101-1234567 확인 요망',
    });
    expect(detectPiiInReviewRecord(withRrn)).toContain('주민등록번호 형식');
  });
});

describe('HomeDroid School-Level Conflict-Safe Merge', () => {
  it('merges independent concurrent edits from assistant and supervisor without overwriting', () => {
    const localMap = {
      schoolA: makeReview('schoolA', {
        status: '검토완료',
        updatedAt: '2026-12-19 03:25:00',
        updatedRole: 'supervisor',
      }),
    };
    const remoteMap = {
      schoolB: makeReview('schoolB', {
        status: '검토대기',
        memo: '실무사 사전확인 완료',
        updatedAt: '2026-12-19 03:26:00',
        updatedRole: 'assistant',
      }),
    };

    const { merged, updatedFromRemoteCount } = mergeReviewRecords(localMap, remoteMap);
    expect(updatedFromRemoteCount).toBe(1);
    expect(merged.schoolA.status).toBe('검토완료');
    expect(merged.schoolB.status).toBe('검토대기');
    expect(merged.schoolB.memo).toBe('실무사 사전확인 완료');
  });

  it('protects supervisor-confirmed 검토완료 records from newer local draft regression', () => {
    const localMap = {
      schoolA: makeReview('schoolA', {
        status: '검토대기',
        updatedAt: '2026-12-19 03:29:00',
        updatedRole: 'assistant',
      }),
    };
    const remoteMap = {
      schoolA: makeReview('schoolA', {
        status: '검토완료',
        updatedAt: '2026-12-19 03:20:00',
        updatedRole: 'supervisor',
      }),
    };

    const { merged, updatedFromRemoteCount } = mergeReviewRecords(localMap, remoteMap);
    expect(updatedFromRemoteCount).toBe(1);
    expect(merged.schoolA.status).toBe('검토완료');
  });
});
