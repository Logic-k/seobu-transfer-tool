import { useCallback, useEffect, useRef, useState } from 'react';
import { Layout } from './components/Layout';
import { SupervisorDashboard } from './components/SupervisorDashboard';
import { RegulationLookup } from './components/RegulationLookup';
import { BonusAutoCalculator } from './components/BonusAutoCalculator';
import { AnonymousCalculator } from './components/AnonymousCalculator';
import { DocumentAuditor } from './components/DocumentAuditor';
import { FormsAndNeisGuide } from './components/FormsAndNeisGuide';
import { ResourceHub } from './components/ResourceHub';
import { LocalAiPanel } from './components/LocalAiPanel';
import { InquiryAssistant } from './components/InquiryAssistant';
import { AssistantWorkbook } from './components/AssistantWorkbook';
import { LawAndPersonalVault } from './components/LawAndPersonalVault';
import { HomeDroidSyncModal } from './components/HomeDroidSyncModal';
import { ConfirmDialogState, ConfirmModal, ToastStack } from './components/ToastBar';
import { ELEMENTARY_SCHOOLS } from './data/schools';
import {
  EducationOffice,
  HomeDroidSyncConfig,
  JevConfig,
  LocalAiConfig,
  SchoolReviewRecord,
  TabId,
  TextScale,
  ToastMessage,
  UiTheme,
  UserMode,
} from './types/transfer';
import { loadLocalAiConfig, saveLocalAiConfig } from './utils/localAi';
import { stopManagedLocalAi } from './utils/localAiSetup';
import { loadJevConfig, saveJevConfig } from './utils/jevClient';
import {
  clearHomeDroidAuth,
  detectPiiInReviewRecord,
  loadHomeDroidSyncConfig,
  loginHomeDroid,
  mergeReviewRecords,
  pullHomeDroidReviews,
  pushHomeDroidReviews,
  saveHomeDroidSyncConfig,
} from './utils/homedroidSync';
import { getLocalDateString, sanitizeReviewRecords } from './utils/recordValidator';

function getLocalTimestampString(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${getLocalDateString(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

const STORAGE_KEY = 'seobu_transfer_review_records_v2';
const SCALE_STORAGE_KEY = 'seobu_text_scale_v1';
const THEME_STORAGE_KEY = 'seobu_transfer_ui_theme_v2';
const WARM_FILTER_STORAGE_KEY = 'seobu_transfer_warm_filter_v1';

function createSampleRecordsForOffice(office: EducationOffice): Record<string, SchoolReviewRecord> {
  const map: Record<string, SchoolReviewRecord> = {};
  const officeSchools = ELEMENTARY_SCHOOLS.filter((s) => s.office === office);
  officeSchools.forEach((s, idx) => {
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

const TEXT_SCALE_ORDER: readonly TextScale[] = ['normal', 'large', 'xlarge', 'xxlarge'];
const TEXT_SCALE_CLASSES = ['text-scale-lg', 'text-scale-xl', 'text-scale-2xl'] as const;

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [userMode, setUserMode] = useState<UserMode>('supervisor');
  const [selectedOffice, setSelectedOffice] = useState<EducationOffice>('서부');

  const [textScale, setTextScale] = useState<TextScale>(() => {
    try {
      const saved = localStorage.getItem(SCALE_STORAGE_KEY) as TextScale | null;
      return saved && TEXT_SCALE_ORDER.includes(saved) ? saved : 'normal';
    } catch {
      return 'normal';
    }
  });

  const [uiTheme, setUiTheme] = useState<UiTheme>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'paper' || saved === 'renderloop' || saved === 'dark' || saved === 'classic') {
        return saved;
      }
      return 'paper';
    } catch {
      return 'paper';
    }
  });
  const [warmFilter, setWarmFilter] = useState<boolean>(() => {
    try {
      return localStorage.getItem(WARM_FILTER_STORAGE_KEY) === 'on';
    } catch {
      return false;
    }
  });
  const [focusedSchoolId, setFocusedSchoolId] = useState<string | null>(null);

  const [localAiConfig, setLocalAiConfig] = useState<LocalAiConfig>(loadLocalAiConfig);
  const [jevConfig, setJevConfig] = useState<JevConfig>(loadJevConfig);
  const [syncConfig, setSyncConfig] = useState<HomeDroidSyncConfig>(loadHomeDroidSyncConfig);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove(...TEXT_SCALE_CLASSES);
    if (textScale === 'large') root.classList.add('text-scale-lg');
    else if (textScale === 'xlarge') root.classList.add('text-scale-xl');
    else if (textScale === 'xxlarge') root.classList.add('text-scale-2xl');

    try {
      localStorage.setItem(SCALE_STORAGE_KEY, textScale);
    } catch {
      // ignore
    }
  }, [textScale]);

  useEffect(() => {
    document.documentElement.dataset.uiTheme = uiTheme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, uiTheme);
    } catch {
      // ignore
    }
  }, [uiTheme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-warm-filter', warmFilter ? 'on' : 'off');
    try {
      localStorage.setItem(WARM_FILTER_STORAGE_KEY, warmFilter ? 'on' : 'off');
    } catch {
      // ignore
    }
  }, [warmFilter]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        setTextScale((prev) => {
          const idx = TEXT_SCALE_ORDER.indexOf(prev);
          return TEXT_SCALE_ORDER[Math.min(TEXT_SCALE_ORDER.length - 1, idx + 1)];
        });
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        setTextScale((prev) => {
          const idx = TEXT_SCALE_ORDER.indexOf(prev);
          return TEXT_SCALE_ORDER[Math.max(0, idx - 1)];
        });
      } else if (e.key === '0') {
        e.preventDefault();
        setTextScale('normal');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleChangeLocalAiConfig = (next: LocalAiConfig) => {
    setLocalAiConfig(next);
    saveLocalAiConfig(next);
    // 쓰지 않는 동안 메모리를 차지하지 않도록 앱이 켠 로컬 AI를 끈다.
    if (!next.enabled || next.engine === 'cloud') {
      void stopManagedLocalAi();
    }
    if (!next.enabled && activeTab === 'localAi') {
      setActiveTab('dashboard');
    }
  };

  const handleChangeJevConfig = (next: JevConfig) => {
    setJevConfig(next);
    saveJevConfig(next);
  };

  const notify = useCallback(
    (type: 'success' | 'error' | 'info', text: string, canOpenDownloads?: boolean) => {
      const id = `toast-${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, text, canOpenDownloads }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, type === 'error' ? 7000 : 5000);
    },
    []
  );

  const [reviewRecords, setReviewRecords] = useState<Record<string, SchoolReviewRecord>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const res = sanitizeReviewRecords(JSON.parse(saved));
        if (res.valid) {
          return res.records;
        }
      }
    } catch {
      // ignore corrupted storage
    }
    return {};
  });

  const reviewRecordsRef = useRef<Record<string, SchoolReviewRecord>>(reviewRecords);
  const pendingPushTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    reviewRecordsRef.current = reviewRecords;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reviewRecords));
    } catch {
      // ignore
    }
  }, [reviewRecords]);

  const pullAndMergeSync = useCallback(
    async (cfg: HomeDroidSyncConfig, silent = false) => {
      if (!cfg.authToken) return;
      const remote = await pullHomeDroidReviews(cfg.baseUrl, cfg.authToken);
      const { merged, updatedFromRemoteCount } = mergeReviewRecords(
        reviewRecordsRef.current,
        remote
      );
      if (updatedFromRemoteCount > 0) {
        setReviewRecords(merged);
      }
      const nextCfg: HomeDroidSyncConfig = {
        ...cfg,
        lastSyncAt: getLocalTimestampString(),
      };
      setSyncConfig(nextCfg);
      saveHomeDroidSyncConfig(nextCfg);
      setSyncError('');
      if (!silent) {
        notify(
          'success',
          updatedFromRemoteCount > 0
            ? `HomeDroid 서버에서 ${updatedFromRemoteCount}교 변경사항을 반영했습니다.`
            : 'HomeDroid 서버와 최신 상태로 일치합니다.'
        );
      }
    },
    [notify]
  );

  const handleTwoWaySync = useCallback(
    async (cfgOverride?: HomeDroidSyncConfig, silent = false) => {
      const cfg = cfgOverride ?? syncConfig;
      if (!cfg.authToken) return;
      setSyncBusy(true);
      setSyncError('');
      try {
        const remote = await pullHomeDroidReviews(cfg.baseUrl, cfg.authToken);
        const { merged, updatedFromRemoteCount } = mergeReviewRecords(
          reviewRecordsRef.current,
          remote
        );
        if (updatedFromRemoteCount > 0) {
          setReviewRecords(merged);
        }
        const toPush = Object.values(merged).filter(
          (r) =>
            r.status !== '미제출' ||
            r.applicantCount > 0 ||
            r.errorCount > 0 ||
            r.warningCount > 0 ||
            Boolean(r.memo.trim()) ||
            Boolean(r.supplementReason.trim()) ||
            Object.values(r.checklist ?? {}).some(Boolean)
        );
        const pushRes =
          toPush.length > 0
            ? await pushHomeDroidReviews(cfg.baseUrl, cfg.authToken, toPush)
            : { syncedCount: 0, skippedByRoleCount: 0, rejectedPiiCount: 0, serverTime: '' };

        const nextCfg: HomeDroidSyncConfig = {
          ...cfg,
          lastSyncAt: getLocalTimestampString(),
        };
        setSyncConfig(nextCfg);
        saveHomeDroidSyncConfig(nextCfg);

        if (!silent) {
          const notes = [
            `반영 ${updatedFromRemoteCount}교`,
            `전송 ${pushRes.syncedCount}교`,
            pushRes.skippedByRoleCount > 0 ? `장학사 확정 보호 ${pushRes.skippedByRoleCount}교` : '',
            pushRes.rejectedPiiCount > 0 ? `개인정보 차단 ${pushRes.rejectedPiiCount}교` : '',
          ]
            .filter(Boolean)
            .join(' · ');
          notify('success', `HomeDroid 양방향 동기화 완료 (${notes})`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '동기화 오류';
        setSyncError(msg);
        if (!silent) notify('error', `동기화 실패: ${msg}`);
      } finally {
        setSyncBusy(false);
      }
    },
    [notify, syncConfig]
  );

  const handlePushOnlySync = useCallback(async () => {
    if (!syncConfig.authToken) return;
    setSyncBusy(true);
    setSyncError('');
    try {
      const recordsList = Object.values(reviewRecordsRef.current);
      const res = await pushHomeDroidReviews(syncConfig.baseUrl, syncConfig.authToken, recordsList);
      const nextCfg: HomeDroidSyncConfig = {
        ...syncConfig,
        lastSyncAt: getLocalTimestampString(),
      };
      setSyncConfig(nextCfg);
      saveHomeDroidSyncConfig(nextCfg);
      notify(
        'success',
        `내 PC → HomeDroid 서버 업로드 완료 (전송 ${res.syncedCount}교${
          res.skippedByRoleCount > 0 ? `, 장학사 확정 보호 ${res.skippedByRoleCount}교` : ''
        }${res.rejectedPiiCount > 0 ? `, 개인정보 차단 ${res.rejectedPiiCount}교` : ''})`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '업로드 오류';
      setSyncError(msg);
      notify('error', `업로드 실패: ${msg}`);
    } finally {
      setSyncBusy(false);
    }
  }, [notify, syncConfig]);

  const handleLoginSync = async (baseUrl: string, email: string, password: string) => {
    setSyncBusy(true);
    setSyncError('');
    try {
      const res = await loginHomeDroid(baseUrl, email, password);
      const nextCfg: HomeDroidSyncConfig = {
        ...syncConfig,
        baseUrl: baseUrl.trim().replace(/\/+$/, ''),
        authToken: res.token,
        userEmail: res.email,
        userRole: res.role,
        displayName: res.displayName,
      };
      setSyncConfig(nextCfg);
      saveHomeDroidSyncConfig(nextCfg);
      setUserMode(res.role);
      await handleTwoWaySync(nextCfg, false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '로그인 실패';
      setSyncError(msg);
      notify('error', msg);
    } finally {
      setSyncBusy(false);
    }
  };

  const handleLogoutSync = () => {
    const next = clearHomeDroidAuth(syncConfig);
    setSyncConfig(next);
    setSyncError('');
    notify('info', 'HomeDroid 동기화 연결을 해제했습니다.');
  };

  useEffect(() => {
    if (!syncConfig.authToken || !syncConfig.autoSync) return;
    const id = setInterval(() => {
      void pullAndMergeSync(syncConfig, true).catch((err) => {
        setSyncError(err instanceof Error ? err.message : '자동 동기화 연결 확인 필요');
      });
    }, 15000);
    return () => clearInterval(id);
  }, [syncConfig, pullAndMergeSync]);

  const handleUpdateRecord = (schoolId: string, patch: Partial<SchoolReviewRecord>) => {
    const school = ELEMENTARY_SCHOOLS.find((s) => s.id === schoolId);
    if (!school) return;
    const existing: SchoolReviewRecord = reviewRecordsRef.current[schoolId] ?? {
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
    const updatedRec: SchoolReviewRecord = {
      ...existing,
      ...patch,
      updatedAt: getLocalTimestampString(),
      updatedBy: syncConfig.displayName || (userMode === 'supervisor' ? '장학사' : '실무사'),
      updatedRole: syncConfig.userRole || userMode,
    };

    setReviewRecords((prev) => ({
      ...prev,
      [schoolId]: updatedRec,
    }));

    if (syncConfig.authToken && syncConfig.autoSync) {
      if (pendingPushTimersRef.current[schoolId]) {
        clearTimeout(pendingPushTimersRef.current[schoolId]);
      }
      pendingPushTimersRef.current[schoolId] = setTimeout(() => {
        delete pendingPushTimersRef.current[schoolId];
        const pii = detectPiiInReviewRecord(updatedRec);
        if (pii.length > 0) {
          notify(
            'error',
            `[${updatedRec.schoolName}] 개인정보(${pii.join(', ')})가 감지되어 HomeDroid 서버 전송을 차단했습니다.`
          );
          return;
        }
        void pushHomeDroidReviews(syncConfig.baseUrl, syncConfig.authToken, [updatedRec])
          .then((res) => {
            if (res.skippedByRoleCount > 0) {
              notify('info', `[${updatedRec.schoolName}] 장학사 검토완료 확정 건은 서버에서 보호됩니다.`);
            }
            const nextCfg = { ...syncConfig, lastSyncAt: getLocalTimestampString() };
            setSyncConfig(nextCfg);
            saveHomeDroidSyncConfig(nextCfg);
            setSyncError('');
          })
          .catch((err) => {
            setSyncError(err instanceof Error ? err.message : '자동 업로드 오류');
          });
      }, 900);
    }
  };

  const handleLoadSampleForOffice = (office: EducationOffice) => {
    const sample = createSampleRecordsForOffice(office);
    setReviewRecords((prev) => ({ ...prev, ...sample }));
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
      status:
        errorCount > 0
          ? '보완요청'
          : userMode === 'supervisor'
          ? '검토완료'
          : '검토대기',
      supplementReason: errorCount > 0 || warningCount > 0 ? summaryText : '',
    });
    setActiveTab('dashboard');
  };

  return (
    <>
      <Layout
        activeTab={activeTab}
        onTabChange={setActiveTab}
        userMode={userMode}
        onUserModeChange={(nextMode) => {
          setUserMode(nextMode);
          if (nextMode === 'assistant') {
            notify(
              'info',
              '실무사 보조 모드로 전환했습니다 — 상단의 [실무사 업무가이드]·[법령·규약·내 자료실]을 바로 이용하세요.'
            );
          }
        }}
        selectedOffice={selectedOffice}
        onOfficeChange={setSelectedOffice}
        textScale={textScale}
        onChangeTextScale={setTextScale}
        uiTheme={uiTheme}
        onChangeUiTheme={setUiTheme}
        warmFilter={warmFilter}
        onToggleWarmFilter={() => setWarmFilter((v) => !v)}
        onSelectSchool={(schoolId) => {
          setFocusedSchoolId(schoolId);
          setActiveTab('dashboard');
        }}
        localAiConfig={localAiConfig}
        syncConnected={Boolean(syncConfig.authToken)}
        syncBusy={syncBusy}
        syncStatusLabel={
          syncConfig.authToken
            ? `동기화 ON·${syncConfig.userRole === 'supervisor' ? '장학사' : '실무사'}`
            : '홈서버 동기화'
        }
        onOpenSyncModal={() => setSyncModalOpen(true)}
        onToggleLocalAi={() => {
          if (!localAiConfig.enabled) {
            const next = { ...localAiConfig, enabled: true };
            handleChangeLocalAiConfig(next);
            setActiveTab('localAi');
            notify('info', 'AI 보조 메뉴를 켰습니다. 쓸 수 있는 AI를 찾아 연결합니다.');
          } else if (activeTab === 'localAi') {
            handleChangeLocalAiConfig({ ...localAiConfig, enabled: false });
            notify('info', 'AI 보조 메뉴를 숨겼습니다.');
          } else {
            setActiveTab('localAi');
          }
        }}
      >
        {activeTab === 'dashboard' && (
          <SupervisorDashboard
            office={selectedOffice}
            userMode={userMode}
            records={reviewRecords}
            externalSelectedSchoolId={focusedSchoolId}
            onUpdateRecord={handleUpdateRecord}
            onBulkResetOffice={handleBulkResetOffice}
            onLoadSampleOffice={handleLoadSampleForOffice}
            onImportRecords={(imp) => setReviewRecords(imp)}
            onOpenAuditor={() => setActiveTab('auditor')}
            onNotify={notify}
            onRequestConfirm={setConfirmState}
          />
        )}
        {activeTab === 'qaAssistant' && (
          <InquiryAssistant
            config={jevConfig}
            onChangeConfig={handleChangeJevConfig}
            onNavigateTab={setActiveTab}
            onNotify={notify}
          />
        )}
        {activeTab === 'regulations' && <RegulationLookup office={selectedOffice} />}
        {activeTab === 'bonusCalc' && <BonusAutoCalculator onNotify={notify} />}
        {activeTab === 'calculator' && (
          <AnonymousCalculator
            office={selectedOffice}
            onOpenBonusCalc={() => setActiveTab('bonusCalc')}
          />
        )}
        {activeTab === 'auditor' && (
          <DocumentAuditor
            office={selectedOffice}
            onApplyErrorsToSchool={handleApplyErrorsToSchool}
            onNotify={notify}
            onRequestConfirm={setConfirmState}
          />
        )}
        {activeTab === 'forms' && <FormsAndNeisGuide />}
        {activeTab === 'resources' && <ResourceHub onNotify={notify} />}
        {activeTab === 'assistantGuide' && (
          <AssistantWorkbook
            office={selectedOffice}
            onNavigateTab={setActiveTab}
            onNotify={notify}
          />
        )}
        {activeTab === 'lawVault' && <LawAndPersonalVault onNotify={notify} />}
        {activeTab === 'localAi' && (
          <LocalAiPanel
            config={localAiConfig}
            onChangeConfig={handleChangeLocalAiConfig}
            onNotify={notify}
            onRequestConfirm={setConfirmState}
          />
        )}
      </Layout>

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
      <ConfirmModal state={confirmState} onClose={() => setConfirmState(null)} />
      <HomeDroidSyncModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        config={syncConfig}
        busy={syncBusy}
        lastError={syncError}
        onLogin={handleLoginSync}
        onLogout={handleLogoutSync}
        onSyncTwoWay={() => handleTwoWaySync(undefined, false)}
        onPullOnly={async () => {
          setSyncBusy(true);
          try {
            await pullAndMergeSync(syncConfig, false);
          } catch (err) {
            const msg = err instanceof Error ? err.message : '가져오기 실패';
            setSyncError(msg);
            notify('error', msg);
          } finally {
            setSyncBusy(false);
          }
        }}
        onPushOnly={handlePushOnlySync}
        onToggleAutoSync={(enabled) => {
          const next = { ...syncConfig, autoSync: enabled };
          setSyncConfig(next);
          saveHomeDroidSyncConfig(next);
        }}
      />
      {warmFilter && <div aria-hidden="true" className="eye-warm-veil no-print" />}
    </>
  );
}

export default App;
