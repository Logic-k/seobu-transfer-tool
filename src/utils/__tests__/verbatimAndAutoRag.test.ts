import { describe, expect, it } from 'vitest';
import { OFFICIAL_PDF_DOCS, OFFICIAL_PDF_PAGES } from '../../data/officialPdfFullText';
import { validateAutoRagUrl } from '../autoragClient';
import {
  getOfficialPdfPage,
  highlightVerbatimSegments,
  searchOfficialVerbatim,
} from '../verbatimPdfSearch';

describe('Official PDF Verbatim Corpus & Search (Track A)', () => {
  it('embeds all 3 official PDFs totaling 122 pages verbatim', () => {
    expect(OFFICIAL_PDF_DOCS).toHaveLength(3);
    expect(OFFICIAL_PDF_DOCS.map((d) => d.totalPages)).toEqual([23, 38, 61]);
    expect(OFFICIAL_PDF_PAGES).toHaveLength(122);
    expect(OFFICIAL_PDF_PAGES.every((p) => p.text.trim().length > 0)).toBe(true);
  });

  it('retrieves relevant verbatim pages for core Busan transfer queries', () => {
    const bus = searchOfficialVerbatim('통학차량 가산점', 5);
    expect(bus.length).toBeGreaterThan(0);
    expect(bus.some((h) => h.fullPageText.includes('통학차량'))).toBe(true);

    const bumin = searchOfficialVerbatim('부민초 급지', 5);
    expect(bumin.length).toBeGreaterThan(0);
    expect(bumin.some((h) => h.fullPageText.includes('부민'))).toBe(true);

    const cover = searchOfficialVerbatim('노란색 표지', 5);
    expect(cover.length).toBeGreaterThan(0);
    expect(cover.some((h) => h.docId === 'doc_forms')).toBe(true);

    const leave = searchOfficialVerbatim('육아휴직', 5);
    expect(leave.length).toBeGreaterThan(0);
    expect(leave.some((h) => h.fullPageText.includes('육아휴직'))).toBe(true);
  });

  it('retrieves exact page records and returns null for invalid pages', () => {
    const p1 = getOfficialPdfPage('doc_detail', 1);
    expect(p1).not.toBeNull();
    expect(p1?.shortTitle).toBe('인사관리세부기준');
    expect(getOfficialPdfPage('doc_detail', 999)).toBeNull();
  });

  it('highlights matching terms safely without altering plain text length', () => {
    const text = '어린이통학차량 탑승지도 가산점은 보직교사와 중복 불가합니다.';
    const segs = highlightVerbatimSegments(text, ['통학차량', '보직교사']);
    expect(segs.some((s) => s.highlighted && s.text === '통학차량')).toBe(true);
    expect(segs.some((s) => s.highlighted && s.text === '보직교사')).toBe(true);
    expect(segs.map((s) => s.text).join('')).toBe(text);
  });
});

describe('AutoRAG URL Private-LAN & Local Validator (Track C)', () => {
  it('accepts localhost and RFC1918 / HomeDroid LAN hosts', () => {
    expect(validateAutoRagUrl('http://127.0.0.1:8765/')).toBe('http://127.0.0.1:8765');
    expect(validateAutoRagUrl('http://localhost:8765')).toBe('http://localhost:8765');
    expect(validateAutoRagUrl('http://192.168.0.50:8765')).toBe('http://192.168.0.50:8765');
    expect(validateAutoRagUrl('http://10.0.0.2:8765')).toBe('http://10.0.0.2:8765');
    expect(validateAutoRagUrl('http://172.16.1.10:8765')).toBe('http://172.16.1.10:8765');
    expect(validateAutoRagUrl('http://homedroid.local:8765')).toBe('http://homedroid.local:8765');
  });

  it('rejects public internet and invalid URLs', () => {
    expect(() => validateAutoRagUrl('https://evil.example.com')).toThrow();
    expect(() => validateAutoRagUrl('http://8.8.8.8:8765')).toThrow();
    expect(() => validateAutoRagUrl('http://172.32.0.1:8765')).toThrow();
    expect(() => validateAutoRagUrl('not-a-url')).toThrow();
  });
});
