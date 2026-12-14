import { useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { SupervisorDashboard } from './components/SupervisorDashboard';
import { RegulationLookup } from './components/RegulationLookup';
import { AnonymousCalculator } from './components/AnonymousCalculator';
import { DocumentAuditor } from './components/DocumentAuditor';
import { FormsAndNeisGuide } from './components/FormsAndNeisGuide';
import { ResourceHub } from './components/ResourceHub';
import { ELEMENTARY_SCHOOLS } from './data/schools';
import {
  EducationOffice,
  SchoolReviewRecord,
  TabId,
  UserMode,
} from './types/transfer';

const STORAGE_KEY = 'seobu_transfer_review_records_v1';

function createInitialSampleRecords(): Record<string, SchoolReviewRecord> {
  const map: Record<string, SchoolReviewRecord> = {};
  const seobuSchools = ELEMENTARY_SCHOOLS.filter((s) => s.office === '서부');
  seobuSchools.forEach((s, idx) => {
    const isCompleted = idx < 4;
    const isNeedsFix = idx === 4 || idx === 5;
    const isWaiting = idx >= 6 && idx < 11;

    map[s.id] = {
      schoolId: s.id,
      schoolName: s.name,
      office: s.office,
      grade: s.grade,
      zone: s.zone,
      status: isCompleted
        ? '검토완료'
        : isNeedsFix
        ? '보완요청'
        : isWaiting
        ? '검토대기'
        : '미제출',
      applicantCount: isCompleted || isWaiting || isNeedsFix ? 4 + (idx % 5) : 0,
      errorCount: isNeedsFix ? 2 : 0,
      warningCount: isNeedsFix ? 1 : 0,
      checklist: {
        form1_official: isCompleted || isNeedsFix || isWaiting,
        form1_1_roster: isCompleted || isNeedsFix || isWaiting,
        form1_2_rank: isCompleted || isNeedsFix || isWaiting,
        form1_3_bonus: isCompleted || isNeedsFix,
        form1_4_5_plan: isCompleted,
        form8_cover: isCompleted || isWaiting,
        neis_submitted: isCompleted || isWaiting,
      },
      memo: isCompleted
        ? '사송·NEIS 대사 확인 완료'
        : isNeedsFix
        ? '가산점 중복 및 희망구역 수 보완 필요'
        : '',
      supplementReason: isNeedsFix
        ? '교원#02: 보직교사·학폭담당 중복(제9조제2항제2호16·17), 서부 4구역 누락'
        : '',
      updatedAt: isCompleted || isNeedsFix ? '2026-12-14' : '-',
    };
  });
  return map;
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [userMode, setUserMode] = useState<UserMode>('supervisor');
  const [selectedOffice, setSelectedOffice] = useState<EducationOffice>('서부');

  const [reviewRecords, setReviewRecords] = useState<Record<string, SchoolReviewRecord>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore storage errors
    }
    return createInitialSampleRecords();
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reviewRecords));
    } catch {
      // ignore storage errors
    }
  }, [reviewRecords]);

  const handleUpdateRecord = (schoolId: string, patch: Partial<SchoolReviewRecord>) => {
    const school = ELEMENTARY_SCHOOLS.find((s) => s.id === schoolId);
    if (!school) return;
    setReviewRecords((prev) => {
      const existing: SchoolReviewRecord = prev[schoolId] ?? {
        schoolId: school.id,
        schoolName: school.name,
        office: school.office,
        grade: school.grade,
        zone: school.zone,
        status: '미제출',
        applicantCount: 0,
        errorCount: 0,
        warningCount: 0,
        checklist: {
          form1_official: false,
          form1_1_roster: false,
          form1_2_rank: false,
          form1_3_bonus: false,
          form1_4_5_plan: false,
          form8_cover: false,
          neis_submitted: false,
        },
        memo: '',
        supplementReason: '',
        updatedAt: '-',
      };
      return {
        ...prev,
        [schoolId]: {
          ...existing,
          ...patch,
          updatedAt: new Date().toISOString().slice(0, 10),
        },
      };
    });
  };

  const handleBulkResetOffice = (office: EducationOffice) => {
    setReviewRecords((prev) => {
      const next = { ...prev };
      for (const s of ELEMENTARY_SCHOOLS) {
        if (s.office === office) {
          delete next[s.id];
        }
      }
      return next;
    });
  };

  const handleApplyErrorsToSchool = (
    schoolId: string,
    applicantCount: number,
    errorCount: number,
    warningCount: number,
    summaryText: string
  ) => {
    handleUpdateRecord(schoolId, {
      applicantCount,
      errorCount,
      warningCount,
      status: errorCount > 0 ? '보완요청' : '검토완료',
      supplementReason: errorCount > 0 || warningCount > 0 ? summaryText : '',
    });
    setActiveTab('dashboard');
  };

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      userMode={userMode}
      onUserModeChange={setUserMode}
      selectedOffice={selectedOffice}
      onOfficeChange={setSelectedOffice}
    >
      {activeTab === 'dashboard' && (
        <SupervisorDashboard
          office={selectedOffice}
          userMode={userMode}
          records={reviewRecords}
          onUpdateRecord={handleUpdateRecord}
          onBulkResetOffice={handleBulkResetOffice}
          onImportRecords={(imp) => setReviewRecords(imp)}
          onOpenAuditor={() => setActiveTab('auditor')}
        />
      )}
      {activeTab === 'regulations' && <RegulationLookup office={selectedOffice} />}
      {activeTab === 'calculator' && <AnonymousCalculator office={selectedOffice} />}
      {activeTab === 'auditor' && (
        <DocumentAuditor
          office={selectedOffice}
          onApplyErrorsToSchool={handleApplyErrorsToSchool}
        />
      )}
      {activeTab === 'forms' && <FormsAndNeisGuide />}
      {activeTab === 'resources' && <ResourceHub />}
    </Layout>
  );
}

export default App;
