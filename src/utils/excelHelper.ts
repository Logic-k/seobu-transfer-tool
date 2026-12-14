import * as XLSX from 'xlsx';
import {
  EducationOffice,
  GradeLevel,
  StaffingPlanRow,
  TeacherRole,
  TransferCategory,
  TransferRosterRow,
  TransferScope,
} from '../types/transfer';
import { OFFICE_ZONE_COUNT } from '../data/schools';
import { anonymizeName } from './rulesEngine';
import { saveFileLocally } from './nativeBridge';

const VALID_ROLES: TeacherRole[] = [
  '유치원특수',
  '전문상담',
  '유치원',
  '초등',
  '특수',
  '보건',
  '영양',
  '사서',
  '수석',
];

function parseRole(val: unknown): TeacherRole {
  const s = String(val ?? '초등').trim().replace(/\s+/g, '');
  const exact = VALID_ROLES.find((r) => r === s);
  if (exact) return exact;
  if (s.includes('유치원특수') || (s.includes('유치원') && s.includes('특수'))) {
    return '유치원특수';
  }
  if (s.includes('상담')) {
    return '전문상담';
  }
  for (const r of VALID_ROLES) {
    if (s.includes(r)) return r;
  }
  return '초등';
}

function parseGrade(val: unknown): GradeLevel {
  const s = String(val ?? '나').trim();
  if (s.includes('가')) return '가';
  if (s.includes('다')) return '다';
  if (s.includes('라')) return '라';
  return '나';
}

function parseScope(val: unknown): TransferScope {
  const s = String(val ?? '관내').trim();
  return s.includes('청간') || s.includes('관외') ? '청간' : '관내';
}

function parseCategory(val: unknown): TransferCategory {
  const s = String(val ?? '정기').trim();
  if (s.includes('비정기')) return '비정기';
  if (s.includes('특례')) return '특례';
  if (s.includes('초빙')) return '초빙';
  if (s.includes('특별')) return '특별전보';
  return '정기';
}

function parseNum(val: unknown): number | null {
  if (val === null || val === undefined || val === '' || val === '.' || val === '-') {
    return null;
  }
  const n = Number(String(val).replace(/[^0-9.-]/g, ''));
  return Number.isNaN(n) ? null : n;
}

function pick(row: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== '') return row[k];
  }
  return undefined;
}

export function parseRosterWorkbook(
  buffer: ArrayBuffer,
  autoAnonymize: boolean,
  defaultOffice: EducationOffice = '서부'
): { rows: TransferRosterRow[]; detectedColumns: string[]; anonymizedCount: number } {
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.Sheets[wb.SheetNames[0]];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });

  const detectedColumns = json.length > 0 ? Object.keys(json[0]) : [];
  let anonymizedCount = 0;

  const rows: TransferRosterRow[] = json.map((raw, idx) => {
    const rawId = pick(raw, ['관리번호', '비식별ID', '번호', '순번', '성명', '이름']);
    let anonId = String(rawId ?? '').trim();
    if (autoAnonymize || !anonId) {
      if (anonId && !/^교원#\d+/.test(anonId)) anonymizedCount++;
      anonId = anonymizeName(anonId, idx);
    }

    const allowanceVal = String(pick(raw, ['교직수당가산금1', '교직가산금', '교직수당가산금(1)']) ?? '');
    const hasAllowance = /예|Y|O|1|대상/i.test(allowanceVal);
    const hopeOfficeRaw = String(pick(raw, ['희망지원청', '희망청']) ?? '');
    let hopeOffice: EducationOffice | undefined;
    if (hopeOfficeRaw.includes('남부')) hopeOffice = '남부';
    else if (hopeOfficeRaw.includes('북부')) hopeOffice = '북부';
    else if (hopeOfficeRaw.includes('동래')) hopeOffice = '동래';
    else if (hopeOfficeRaw.includes('해운대')) hopeOffice = '해운대';
    else if (hopeOfficeRaw.includes('서부')) hopeOffice = '서부';

    const role = parseRole(pick(raw, ['직위', '교사구분', '구분']));
    const transferType = parseCategory(pick(raw, ['전보종류', '전보구분', '종류']));
    const scope = parseScope(pick(raw, ['전보범위', '관내청간', '범위']));

    const targetOffice: EducationOffice =
      scope === '청간' && hopeOffice ? hopeOffice : defaultOffice;
    const defaultZonesCount =
      role === '유치원' ||
      role === '유치원특수' ||
      transferType === '특례' ||
      transferType === '초빙' ||
      transferType === '특별전보'
        ? 0
        : OFFICE_ZONE_COUNT[targetOffice];
    const defaultSchoolsCount =
      transferType === '초빙'
        ? 1
        : transferType === '특별전보'
        ? 0
        : role === '유치원' || role === '유치원특수'
        ? 15
        : 10;

    return {
      anonId,
      role,
      transferType,
      scope,
      grade: parseGrade(pick(raw, ['현임교급지', '급지'])),
      yearsAtSchool: parseNum(pick(raw, ['현임교근무년수', '근무연한', '현임교근무기간'])) ?? 4,
      totalCareerYears: parseNum(pick(raw, ['총교육경력', '교육경력'])) ?? 10,
      ageAsOf20270301: parseNum(pick(raw, ['만연령', '연령', '만나이'])) ?? 40,
      score2024: parseNum(pick(raw, ['2024근평', '2024', '근평2024'])),
      score2025: parseNum(pick(raw, ['2025근평', '2025', '근평2025'])),
      reportedAvg: parseNum(pick(raw, ['근평평균', '평균'])),
      reportedRank: parseNum(pick(raw, ['근평순위', '순위'])),
      totalApplicantsInRole: parseNum(pick(raw, ['총전보대상자수', '총인원', '전체인원'])),
      reportedRankPoint: parseNum(pick(raw, ['내신순위점', '순위점', '환산점'])),
      reportedBonusTotal: parseNum(pick(raw, ['가산점합계', '가산점총점', '가산점'])),
      bonusDetailsText: String(pick(raw, ['가산점내역', '가산점내용', '가산항목']) ?? ''),
      hasTeachingAllowance1: hasAllowance,
      preferredSchoolsCount: parseNum(pick(raw, ['희망학교수', '희망교수'])) ?? defaultSchoolsCount,
      preferredZonesCount: parseNum(pick(raw, ['희망구역수', '구역수'])) ?? defaultZonesCount,
      specialReason: String(pick(raw, ['비고', '특례사유', '사유']) ?? ''),
      hopeOffice,
    };
  });

  return { rows, detectedColumns, anonymizedCount };
}

export async function downloadRosterTemplateExcel(): Promise<{ savedInTauri: boolean; pathOrName: string }> {
  const sample = [
    {
      관리번호: '교원#01',
      직위: '초등',
      전보범위: '관내',
      전보종류: '정기',
      현임교급지: '나',
      현임교근무년수: 4,
      총교육경력: 14,
      만연령: 38,
      '2024근평': 96.7,
      '2025근평': 95.0,
      근평평균: 95.85,
      근평순위: 1,
      총전보대상자수: 14,
      내신순위점: 23.7,
      가산점총점: 3.2,
      가산점내역: '교육감표창(1), 6학년담임(1.2), 1자녀(1)',
      '교직수당가산금(1)': '아니오',
      희망학교수: 10,
      희망구역수: 4,
      비고: '',
    },
    {
      관리번호: '교원#02',
      직위: '초등',
      전보범위: '관내',
      전보종류: '정기',
      현임교급지: '다',
      현임교근무년수: 3,
      총교육경력: 26,
      만연령: 51,
      '2024근평': 94.5,
      '2025근평': 94.5,
      근평평균: 94.5,
      근평순위: 2,
      총전보대상자수: 14,
      내신순위점: 23.3,
      가산점총점: 4.0,
      가산점내역: '보직교사(1.2), 학교폭력업무(1.2), 2자녀(2)',
      '교직수당가산금(1)': '예',
      희망학교수: 10,
      희망구역수: 3,
      비고: '오류검증 예시(순위점, 보직+학폭, 가산금1, 구역누락)',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '무기명_전보검토');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return saveFileLocally(
    '서부교육지원청_무기명_전보검토_표준서식.xlsx',
    new Uint8Array(out),
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
}

export function getSampleStaffingPlan(): StaffingPlanRow[] {
  return [
    {
      role: '초등',
      quota2027: 65,
      teachers2026: 69,
      intraOut: 13,
      interOut: 2,
      otherOut: 9,
      vacanciesReturning: 2,
      inboundTransfer: 2,
      inboundNew: 0,
      inboundInvited: 1,
      inboundSpecial: 1,
      reportedRemaining: 45,
      reportedGeneralInbound: 14,
      reportedTotalInbound: 20,
    },
    {
      role: '특수',
      quota2027: 2,
      teachers2026: 1,
      intraOut: 0,
      interOut: 0,
      otherOut: 0,
      vacanciesReturning: 0,
      inboundTransfer: 0,
      inboundNew: 0,
      inboundInvited: 0,
      inboundSpecial: 0,
      reportedRemaining: 1,
      reportedGeneralInbound: 1,
      reportedTotalInbound: 1,
    },
  ];
}
