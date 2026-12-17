import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ClipboardCopy,
  Download,
  ExternalLink,
  FolderOpen,
  Globe,
  Link2,
  NotebookPen,
  Pencil,
  Plus,
  RefreshCw,
  Scale,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  OFFICIAL_BOARDS,
  OFFICIAL_LAWS_AND_RULES,
  SEOBU_AND_PEN_QUICK_LINKS,
  STATIC_PORTAL_SNAPSHOT,
} from '../data/lawAndPortalVault';
import {
  LawVaultStorageState,
  LiveBoardNotice,
  OfficialBoardId,
  PersonalVaultEntry,
} from '../types/transfer';
import {
  createVaultExportPayload,
  loadLawVaultState,
  parseVaultImportJson,
  sanitizePersonalRefOrUrl,
  saveLawVaultState,
} from '../utils/lawVaultStorage';
import {
  copyToClipboard,
  fetchPenBoardNotices,
  isTauriEnvironment,
  openExternalUrl,
  openPersonalUrl,
  saveFileLocally,
} from '../utils/nativeBridge';
import { getLocalDateString } from '../utils/recordValidator';

interface LawAndPersonalVaultProps {
  onNotify: (type: 'success' | 'error' | 'info', text: string, canOpenDownloads?: boolean) => void;
}

type VaultSection = 'laws' | 'boards' | 'personal' | 'bookmarks';

export const LawAndPersonalVault: React.FC<LawAndPersonalVaultProps> = ({ onNotify }) => {
  const [section, setSection] = useState<VaultSection>('laws');
  const [query, setQuery] = useState('');
  const [lawCat, setLawCat] = useState<string>('ALL');
  const [selectedBoardId, setSelectedBoardId] = useState<OfficialBoardId>('seobu_elem_hr');

  const [vaultState, setVaultState] = useState<LawVaultStorageState>(loadLawVaultState);

  // Live board state
  const [liveNotices, setLiveNotices] = useState<Record<string, LiveBoardNotice[]>>({});
  const [liveUpdatedAt, setLiveUpdatedAt] = useState<Record<string, string>>({});
  const [liveError, setLiveError] = useState<Record<string, string>>({});
  const [loadingBoard, setLoadingBoard] = useState<string | null>(null);

  // Add personal entry state
  const [newCat, setNewCat] = useState<PersonalVaultEntry['category']>('법령·규약');
  const [newTitle, setNewTitle] = useState('');
  const [newRefOrUrl, setNewRefOrUrl] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newTags, setNewTags] = useState('');
  const [personalCatFilter, setPersonalCatFilter] = useState<string>('ALL');

  // Inline edit personal entry state
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editCat, setEditCat] = useState<PersonalVaultEntry['category']>('법령·규약');
  const [editTitle, setEditTitle] = useState('');
  const [editRefOrUrl, setEditRefOrUrl] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editTags, setEditTags] = useState('');

  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveLawVaultState(vaultState);
  }, [vaultState]);

  const pinnedSet = useMemo(() => new Set(vaultState.pinnedIds), [vaultState.pinnedIds]);
  const q = query.trim().toLowerCase();

  const togglePin = (id: string) => {
    setVaultState((prev) => {
      const exists = prev.pinnedIds.includes(id);
      return {
        ...prev,
        pinnedIds: exists
          ? prev.pinnedIds.filter((x) => x !== id)
          : [...prev.pinnedIds, id],
      };
    });
  };

  const updateMemo = (id: string, text: string) => {
    setVaultState((prev) => {
      const nextMemos = { ...prev.memos };
      if (!text) {
        delete nextMemos[id];
      } else {
        nextMemos[id] = text;
      }
      return { ...prev, memos: nextMemos };
    });
  };

  const handleOpenOfficial = async (url: string, label: string) => {
    try {
      await openExternalUrl(url);
      onNotify('info', `기본 브라우저에서 열었습니다: ${label}`);
    } catch (err) {
      onNotify(
        'error',
        `링크 열기 실패: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
      );
    }
  };

  const handleOpenPersonal = async (entry: PersonalVaultEntry) => {
    if (!entry.refOrUrl) return;
    if (entry.category === '로컬문서경로') {
      const ok = await copyToClipboard(entry.refOrUrl);
      onNotify(
        ok ? 'success' : 'error',
        ok ? `문서 경로를 복사했습니다: ${entry.refOrUrl}` : '경로 복사에 실패했습니다.'
      );
      return;
    }
    if (entry.category !== '웹링크' && !/^https?:\/\//i.test(entry.refOrUrl)) {
      const ok = await copyToClipboard(entry.refOrUrl);
      onNotify(
        ok ? 'success' : 'error',
        ok ? `출처·조항을 복사했습니다: ${entry.refOrUrl}` : '복사에 실패했습니다.'
      );
      return;
    }
    try {
      await openPersonalUrl(entry.refOrUrl);
      onNotify('info', `링크를 열었습니다: ${entry.title}`);
    } catch (err) {
      onNotify(
        'error',
        `링크 열기 실패: ${err instanceof Error ? err.message : '올바른 http(s) 주소인지 확인하세요.'}`
      );
    }
  };

  const refreshSingleBoard = async (boardId: OfficialBoardId) => {
    setLoadingBoard(boardId);
    setLiveError((prev) => {
      const next = { ...prev };
      delete next[boardId];
      return next;
    });
    try {
      const rows = await fetchPenBoardNotices(boardId);
      const now = new Date();
      const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      setLiveNotices((prev) => ({ ...prev, [boardId]: rows }));
      setLiveUpdatedAt((prev) => ({ ...prev, [boardId]: stamp }));
      onNotify(
        'success',
        `실시간 게시글 ${rows.length}건을 불러왔습니다 (${stamp} 기준).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '게시판 조회에 실패했습니다.';
      setLiveError((prev) => ({ ...prev, [boardId]: msg }));
      onNotify('error', msg);
    } finally {
      setLoadingBoard(null);
    }
  };

  const refreshCoreBoards = async () => {
    const core: OfficialBoardId[] = ['seobu_elem_hr', 'seobu_notice', 'pen_dep10_hr'];
    setLoadingBoard('CORE_BATCH');
    let okCount = 0;
    for (const bid of core) {
      try {
        const rows = await fetchPenBoardNotices(bid);
        const now = new Date();
        const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`;
        setLiveNotices((prev) => ({ ...prev, [bid]: rows }));
        setLiveUpdatedAt((prev) => ({ ...prev, [bid]: stamp }));
        setLiveError((prev) => {
          const next = { ...prev };
          delete next[bid];
          return next;
        });
        okCount += 1;
      } catch (err) {
        setLiveError((prev) => ({
          ...prev,
          [bid]: err instanceof Error ? err.message : '조회 실패',
        }));
      }
    }
    setLoadingBoard(null);
    if (okCount > 0) {
      onNotify('success', `서부·시교육청 핵심 게시판 ${okCount}/${core.length}곳을 새로고침했습니다.`);
    } else {
      onNotify(
        'error',
        isTauriEnvironment()
          ? '기관 보안망·네트워크 제한으로 실시간 조회가 차단되었습니다. [브라우저에서 열기]를 이용해 주세요.'
          : '웹 미리보기에서는 [브라우저에서 열기]를 이용해 주세요.'
      );
    }
  };

  const handleAddPersonalEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) {
      onNotify('error', '제목을 입력하세요.');
      return;
    }
    if (newCat === '웹링크' && newRefOrUrl.trim() && !/^https?:\/\//i.test(newRefOrUrl.trim())) {
      onNotify('error', '웹링크는 http:// 또는 https:// 로 시작해야 합니다.');
      return;
    }

    const entry: PersonalVaultEntry = {
      id: `pv-${Date.now()}`,
      category: newCat,
      title,
      refOrUrl: sanitizePersonalRefOrUrl(newRefOrUrl, newCat),
      content: newContent.trim(),
      tags: newTags
        .split(/[,#\s]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 6),
      pinned: true,
      updatedAt: getLocalDateString(),
    };
    setVaultState((prev) => ({
      ...prev,
      customEntries: [entry, ...prev.customEntries],
    }));
    setNewTitle('');
    setNewRefOrUrl('');
    setNewContent('');
    setNewTags('');
    onNotify('success', '내 법령·규약 자료실에 저장했습니다.');
  };

  const togglePersonalPin = (id: string) => {
    setVaultState((prev) => ({
      ...prev,
      customEntries: prev.customEntries.map((item) =>
        item.id === id ? { ...item, pinned: !item.pinned } : item
      ),
    }));
  };

  const deletePersonalEntry = (id: string) => {
    setVaultState((prev) => ({
      ...prev,
      customEntries: prev.customEntries.filter((item) => item.id !== id),
    }));
    if (editingEntryId === id) setEditingEntryId(null);
    onNotify('info', '개인 자료 항목을 삭제했습니다.');
  };

  const startEditPersonalEntry = (entry: PersonalVaultEntry) => {
    setEditingEntryId(entry.id);
    setEditCat(entry.category);
    setEditTitle(entry.title);
    setEditRefOrUrl(entry.refOrUrl);
    setEditContent(entry.content);
    setEditTags(entry.tags.join(', '));
  };

  const saveEditPersonalEntry = (id: string) => {
    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      onNotify('error', '제목을 입력하세요.');
      return;
    }
    if (
      editCat === '웹링크' &&
      editRefOrUrl.trim() &&
      !/^https?:\/\//i.test(editRefOrUrl.trim())
    ) {
      onNotify('error', '웹링크는 http:// 또는 https:// 로 시작해야 합니다.');
      return;
    }
    const nextRef = sanitizePersonalRefOrUrl(editRefOrUrl, editCat);
    const parsedTags = editTags
      .split(/[,#\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 6);

    setVaultState((prev) => ({
      ...prev,
      customEntries: prev.customEntries.map((item) =>
        item.id === id
          ? {
              ...item,
              category: editCat,
              title: trimmedTitle,
              refOrUrl: nextRef,
              content: editContent.trim(),
              tags: parsedTags,
              updatedAt: getLocalDateString(),
            }
          : item
      ),
    }));
    setEditingEntryId(null);
    onNotify('success', '개인 자료 항목을 수정했습니다.');
  };

  const handleExportJson = async () => {
    try {
      const payload = createVaultExportPayload(vaultState);
      const bytes = new TextEncoder().encode(payload);
      const fileName = `서부전보_법령내자료실_백업_${getLocalDateString()}.json`;
      const res = await saveFileLocally(fileName, bytes, 'application/json');
      onNotify(
        'success',
        res.savedInTauri
          ? `개인 자료실 백업을 저장했습니다: ${res.pathOrName}`
          : `개인 자료실 백업을 내려받았습니다: ${res.pathOrName}`,
        res.savedInTauri
      );
    } catch (err) {
      onNotify(
        'error',
        `백업 저장 실패: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
      );
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVaultImportJson(text);
      if (!parsed.valid) {
        onNotify('error', parsed.error);
        return;
      }
      setVaultState(parsed.state);
      onNotify(
        'success',
        `개인 자료실 백업을 복원했습니다 (개인항목 ${parsed.state.customEntries.length}건).`
      );
    } catch {
      onNotify('error', '백업 파일을 읽는 중 오류가 발생했습니다.');
    }
  };

  const filteredLaws = useMemo(() => {
    return OFFICIAL_LAWS_AND_RULES.filter((law) => {
      if (lawCat !== 'ALL' && law.category !== lawCat) return false;
      if (!q) return true;
      return (
        law.title.toLowerCase().includes(q) ||
        law.shortRef.toLowerCase().includes(q) ||
        law.summary.toLowerCase().includes(q) ||
        law.keyProvisions.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [lawCat, q]);

  const currentBoardMeta =
    OFFICIAL_BOARDS.find((b) => b.id === selectedBoardId) ?? OFFICIAL_BOARDS[0];
  const currentBoardRows =
    liveNotices[selectedBoardId] ?? STATIC_PORTAL_SNAPSHOT[selectedBoardId] ?? [];
  const filteredBoardRows = useMemo(() => {
    if (!q) return currentBoardRows;
    return currentBoardRows.filter(
      (r) => r.title.toLowerCase().includes(q) || r.date.includes(q)
    );
  }, [currentBoardRows, q]);

  const filteredPersonalEntries = useMemo(() => {
    return vaultState.customEntries.filter((e) => {
      if (personalCatFilter !== 'ALL' && e.category !== personalCatFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        e.refOrUrl.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [vaultState.customEntries, personalCatFilter, q]);

  const bookmarkedLaws = useMemo(
    () => OFFICIAL_LAWS_AND_RULES.filter((l) => pinnedSet.has(l.id)),
    [pinnedSet]
  );
  const bookmarkedPosts = useMemo(() => {
    const allPosts: LiveBoardNotice[] = [];
    const seenKeys = new Set<string>();
    for (const board of OFFICIAL_BOARDS) {
      const rows = liveNotices[board.id] ?? STATIC_PORTAL_SNAPSHOT[board.id] ?? [];
      for (const r of rows) {
        const key = `post:${r.boardId}:${r.nttSn}`;
        if (pinnedSet.has(key) && !seenKeys.has(key)) {
          seenKeys.add(key);
          allPosts.push(r);
        }
      }
    }
    return allPosts;
  }, [liveNotices, pinnedSet]);
  const bookmarkedPersonal = useMemo(
    () => vaultState.customEntries.filter((e) => e.pinned),
    [vaultState.customEntries]
  );
  const totalBookmarks =
    bookmarkedLaws.length + bookmarkedPosts.length + bookmarkedPersonal.length;

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="obsidian-card text-white border border-white/20 rounded-3xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="inline-flex flex-wrap items-center gap-1.5 text-xs bg-white/15 border border-white/25 px-3 py-0.5 rounded-full font-bold text-emerald-200">
              <Scale className="w-3.5 h-3.5 shrink-0" />
              <span>법령·규약·부산/서부교육지원청 통합 자료실 (개인 노트북)</span>
            </div>
            <h2 className="text-lg font-extrabold break-keep">
              언제든지 교육공무원 법안·부산 자치법규·서부청 인사자료를 조회하고 내 메모로 보관
            </h2>
            <p className="text-xs text-blue-100 leading-relaxed break-keep">
              국가법령정보센터·부산시교육청 교원인사과·서부교육지원청 유초등교육지원과의 핵심 자료를 오프라인 내장했으며,
              서부·시교육청 공식 게시판 실시간 새로고침 및 개인 규약·메모·JSON 백업을 지원합니다.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleExportJson()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-white text-navy-900 hover:bg-blue-50"
            >
              <Download className="w-3.5 h-3.5" /> 내 자료 JSON 백업
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/15 text-white border border-white/25 hover:bg-white/25"
            >
              <Upload className="w-3.5 h-3.5" /> 복원
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => void handleImportJson(e)}
            />
          </div>
        </div>

        {/* Sub-tab switcher + search */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-white/15">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'laws', label: `① 상위법령·자치법규 (${OFFICIAL_LAWS_AND_RULES.length})`, icon: Scale },
                { id: 'boards', label: `② 부산·서부교육청 게시판 (${OFFICIAL_BOARDS.length})`, icon: Globe },
                { id: 'personal', label: `③ 내 법령·규약 노트북 (${vaultState.customEntries.length})`, icon: NotebookPen },
                { id: 'bookmarks', label: `④ 즐겨찾기 (${totalBookmarks})`, icon: Bookmark },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSection(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                    active
                      ? 'bg-white text-navy-900 shadow-sm'
                      : 'bg-white/10 text-blue-50 hover:bg-white/20 border border-white/15'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative min-w-[220px] flex-1 sm:flex-none sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="법령명·조문·게시글·태그 검색..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs text-slate-900 bg-white/95 border border-white focus:outline-none focus:ring-2 focus:ring-emerald-300"
            />
          </div>
        </div>
      </div>

      {/* SECTION 1: Laws & Local Bylaws */}
      {section === 'laws' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {['ALL', '국가법령', '부산자치법규', '교육청기준'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setLawCat(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    lawCat === cat
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {cat === 'ALL' ? '전체 법령·기준' : cat}
                </button>
              ))}
            </div>
            <span className="text-xs font-bold text-slate-600">
              {filteredLaws.length}건
            </span>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            {filteredLaws.map((law) => {
              const isPinned = pinnedSet.has(law.id);
              const memo = vaultState.memos[law.id] ?? '';
              return (
                <div
                  key={law.id}
                  className="glass-card glass-card-hover rounded-3xl p-4 space-y-2.5 flex flex-col justify-between min-w-0"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-navy-900 text-white">
                          {law.category}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {law.shortRef}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePin(law.id)}
                        aria-label="즐겨찾기 전환"
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                          isPinned
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-white text-slate-600 border-slate-300 hover:bg-amber-50'
                        }`}
                      >
                        <Star className={`w-3 h-3 ${isPinned ? 'fill-amber-500 text-amber-600' : ''}`} />
                        {isPinned ? '즐겨찾기됨' : '즐겨찾기'}
                      </button>
                    </div>

                    <h3 className="text-sm font-extrabold text-navy-900 break-keep">
                      {law.title}
                    </h3>
                    <p className="text-xs text-slate-700 leading-relaxed break-keep">
                      {law.summary}
                    </p>
                    <ul className="space-y-1 text-xs text-slate-800 bg-white/80 border border-slate-200/80 rounded-2xl p-3 list-disc pl-7 break-keep">
                      {law.keyProvisions.map((p, idx) => (
                        <li key={idx}>{p}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-slate-200/80 space-y-2">
                    <input
                      type="text"
                      value={memo}
                      onChange={(e) => updateMemo(law.id, e.target.value)}
                      placeholder="이 법령에 대한 내 업무 메모 기록(자동저장)..."
                      className="w-full text-xs px-3 py-1.5 rounded-xl bg-white/95 border border-slate-300 text-slate-800"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1">
                        {law.relatedRoles.map((r) => (
                          <span
                            key={r}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleOpenOfficial(law.officialUrl, law.title)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-navy-900 text-white hover:bg-navy-800 text-xs font-bold"
                      >
                        원문 보기 (법령정보·교육청) <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 2: Busan & Seobu Portals + Live Board Refresh */}
      {section === 'boards' && (
        <div className="space-y-4">
          {/* Board Selector & Refresh Controls */}
          <div className="glass-card rounded-3xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-sm font-extrabold text-navy-900">
                  부산시교육청 · 서부교육지원청 공개 게시판 &amp; 실시간 최신글 조회
                </h3>
                <p className="text-[11px] text-slate-600 break-keep">
                  기본은 오프라인 검증 스냅샷이 즉시 표시되며, [새로고침] 버튼으로 데스크톱 앱에서 교육청 홈페이지 최신 목록을 직접 가져옵니다.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={loadingBoard !== null}
                  onClick={() => void refreshSingleBoard(selectedBoardId)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-navy-900 text-white hover:bg-navy-800 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      loadingBoard === selectedBoardId ? 'animate-spin' : ''
                    }`}
                  />
                  선택 게시판 새로고침
                </button>
                <button
                  type="button"
                  disabled={loadingBoard !== null}
                  onClick={() => void refreshCoreBoards()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      loadingBoard === 'CORE_BATCH' ? 'animate-spin' : ''
                    }`}
                  />
                  핵심 3개 게시판 일괄 새로고침
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {OFFICIAL_BOARDS.map((b) => {
                const active = b.id === selectedBoardId;
                const isLive = Boolean(liveNotices[b.id]);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBoardId(b.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      active
                        ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded ${
                        b.org === '서부교육지원청'
                          ? active
                            ? 'bg-amber-400 text-navy-900'
                            : 'bg-amber-100 text-amber-900'
                          : active
                          ? 'bg-emerald-400 text-navy-900'
                          : 'bg-blue-100 text-blue-900'
                      }`}
                    >
                      {b.org === '서부교육지원청' ? '서부' : '시청'}
                    </span>
                    <span>{b.name}</span>
                    {isLive && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400" title="실시간 조회됨" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Board Header & Posts */}
          <div className="glass-card rounded-3xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-200/80">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-extrabold text-navy-900">
                    {currentBoardMeta.org} · {currentBoardMeta.name}
                  </h4>
                  {liveUpdatedAt[selectedBoardId] ? (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      실시간 조회됨 ({liveUpdatedAt[selectedBoardId]})
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                      내장 스냅샷 (오프라인 지원)
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 break-keep">{currentBoardMeta.desc}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleOpenOfficial(currentBoardMeta.listUrl, currentBoardMeta.name)
                }
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-blue-50 text-xs font-bold text-navy-900"
              >
                브라우저에서 게시판 열기 <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>

            {liveError[selectedBoardId] && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="break-keep">
                  실시간 연결 안내: {liveError[selectedBoardId]} (아래 내장 목록 또는 브라우저 바로가기를 이용하세요.)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void handleOpenOfficial(currentBoardMeta.listUrl, currentBoardMeta.name)
                  }
                  className="px-2.5 py-1 rounded-lg bg-amber-200 hover:bg-amber-300 font-bold text-amber-950"
                >
                  직접 열기
                </button>
              </div>
            )}

            <div className="space-y-2">
              {filteredBoardRows.map((post) => {
                const postKey = `post:${post.boardId}:${post.nttSn}`;
                const postPinned = pinnedSet.has(postKey);
                const postMemo = vaultState.memos[postKey] ?? '';
                return (
                  <div
                    key={`${post.boardId}-${post.nttSn}-${post.title}`}
                    className="bg-white/90 border border-slate-200 rounded-2xl p-3 space-y-2 hover:border-teal-400 transition"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {post.isNotice && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-800">
                              공지
                            </span>
                          )}
                          {post.date && (
                            <span className="text-[11px] font-bold text-slate-500">
                              {post.date}
                            </span>
                          )}
                          {post.nttSn !== '0' && (
                            <span className="text-[10px] text-slate-400">#{post.nttSn}</span>
                          )}
                        </div>
                        <div className="text-xs font-extrabold text-navy-900 break-keep">
                          {post.title}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => togglePin(postKey)}
                          aria-label="공지 즐겨찾기"
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                            postPinned
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : 'bg-white text-slate-600 border-slate-300 hover:bg-amber-50'
                          }`}
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              postPinned ? 'fill-amber-500 text-amber-600' : ''
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOpenOfficial(post.url, post.title)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-navy-900 text-white hover:bg-navy-800 text-xs font-bold"
                        >
                          게시글/첨부 열기 <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={postMemo}
                      onChange={(e) => updateMemo(postKey, e.target.value)}
                      placeholder="이 공고·자료에 대한 실무 메모(자동저장)..."
                      className="w-full text-[11px] px-2.5 py-1 rounded-xl bg-slate-50/90 border border-slate-200 text-slate-800"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Non-board quick portal strip */}
          <div className="glass-card rounded-3xl p-4 space-y-2.5">
            <h4 className="text-xs font-extrabold text-navy-900">
              서부교육지원청 · 부산교육청 주요 행정 포털 바로가기
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {SEOBU_AND_PEN_QUICK_LINKS.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => void handleOpenOfficial(link.url, link.name)}
                  className="text-left bg-white/85 hover:bg-white border border-slate-200 hover:border-navy-900 rounded-2xl p-3 space-y-1 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                      {link.org}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                  <div className="text-xs font-extrabold text-navy-900 break-keep">
                    {link.name}
                  </div>
                  <div className="text-[11px] text-slate-600 break-keep">{link.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: Personal Notebook / Law Vault */}
      {section === 'personal' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddPersonalEntry}
            className="glass-card rounded-3xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <NotebookPen className="w-4 h-4 text-navy-900" />
                <h3 className="text-sm font-extrabold text-navy-900">
                  나만의 법령·규약·업무링크·로컬문서 등록
                </h3>
              </div>
              <span className="text-[11px] text-slate-500">
                모든 항목은 이 PC에만 저장됩니다
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <select
                aria-label="자료 분류"
                value={newCat}
                onChange={(e) =>
                  setNewCat(e.target.value as PersonalVaultEntry['category'])
                }
                className="md:col-span-3 px-3 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-800"
              >
                <option value="법령·규약">법령·규약</option>
                <option value="업무메모">업무메모</option>
                <option value="웹링크">웹링크</option>
                <option value="로컬문서경로">로컬문서경로</option>
              </select>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="제목 (예: 2027 서부청 내부 특례 협의기준 메모)"
                className="md:col-span-5 px-3 py-2 rounded-xl text-xs bg-white border border-slate-300 text-slate-900"
              />
              <input
                type="text"
                value={newTags}
                onChange={(e) => setNewTags(e.target.value)}
                placeholder="태그 (예: 특례, 근평, 기간제)"
                className="md:col-span-4 px-3 py-2 rounded-xl text-xs bg-white border border-slate-300 text-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={newRefOrUrl}
                onChange={(e) => setNewRefOrUrl(e.target.value)}
                placeholder={
                  newCat === '웹링크'
                    ? 'https://... 형식의 URL 입력'
                    : newCat === '로컬문서경로'
                    ? 'D:\\업무자료\\2027전보\\참고문서.hwpx'
                    : '관련 조항·공문번호·출처 (선택)'
                }
                className="md:col-span-5 px-3 py-2 rounded-xl text-xs bg-white border border-slate-300 text-slate-900"
              />
              <input
                type="text"
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="핵심 요약 또는 실무사 주의사항 입력..."
                className="md:col-span-5 px-3 py-2 rounded-xl text-xs bg-white border border-slate-300 text-slate-900"
              />
              <button
                type="submit"
                className="md:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold bg-navy-900 text-white hover:bg-navy-800"
              >
                <Plus className="w-3.5 h-3.5" /> 저장하기
              </button>
            </div>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {['ALL', '법령·규약', '업무메모', '웹링크', '로컬문서경로'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPersonalCatFilter(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  personalCatFilter === cat
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {cat === 'ALL' ? '전체' : cat}
              </button>
            ))}
          </div>

          {filteredPersonalEntries.length === 0 ? (
            <div className="glass-card rounded-3xl p-8 text-center text-xs text-slate-600">
              등록된 개인 법령·규약 메모가 없습니다. 위 입력창에서 자주 보는 공문 번호·규정 요약·교육청 링크나 PC 폴더 경로를 추가해 보세요.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {filteredPersonalEntries.map((entry) => {
                const isEditing = editingEntryId === entry.id;
                return (
                  <div
                    key={entry.id}
                    className="glass-card rounded-3xl p-4 space-y-2.5 flex flex-col justify-between min-w-0"
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            aria-label="수정 분류"
                            value={editCat}
                            onChange={(e) =>
                              setEditCat(e.target.value as PersonalVaultEntry['category'])
                            }
                            className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-800"
                          >
                            <option value="법령·규약">법령·규약</option>
                            <option value="업무메모">업무메모</option>
                            <option value="웹링크">웹링크</option>
                            <option value="로컬문서경로">로컬문서경로</option>
                          </select>
                          <input
                            type="text"
                            value={editTags}
                            onChange={(e) => setEditTags(e.target.value)}
                            placeholder="태그 (쉼표 구분)"
                            className="px-2.5 py-1.5 rounded-xl text-xs bg-white border border-slate-300 text-slate-900"
                          />
                        </div>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="제목"
                          className="w-full px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-900"
                        />
                        <input
                          type="text"
                          value={editRefOrUrl}
                          onChange={(e) => setEditRefOrUrl(e.target.value)}
                          placeholder="조항·URL·로컬경로"
                          className="w-full px-2.5 py-1.5 rounded-xl text-xs bg-white border border-slate-300 text-slate-900"
                        />
                        <textarea
                          rows={2}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          placeholder="내용·주의사항"
                          className="w-full px-2.5 py-1.5 rounded-xl text-xs bg-white border border-slate-300 text-slate-900"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingEntryId(null)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200"
                          >
                            <X className="w-3.5 h-3.5" /> 취소
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEditPersonalEntry(entry.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-navy-900 text-white hover:bg-navy-800"
                          >
                            <Check className="w-3.5 h-3.5" /> 저장
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-teal-100 text-teal-900">
                              {entry.category}
                            </span>
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-slate-500 mr-1">
                                {entry.updatedAt}
                              </span>
                              <button
                                type="button"
                                onClick={() => startEditPersonalEntry(entry)}
                                aria-label="개인 항목 수정"
                                className="p-1 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => togglePersonalPin(entry.id)}
                                aria-label="개인 항목 즐겨찾기"
                                className="p-1 rounded-lg hover:bg-amber-50"
                              >
                                <Star
                                  className={`w-3.5 h-3.5 ${
                                    entry.pinned
                                      ? 'fill-amber-500 text-amber-600'
                                      : 'text-slate-400'
                                  }`}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => deletePersonalEntry(entry.id)}
                                aria-label="개인 항목 삭제"
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <h4 className="text-sm font-extrabold text-navy-900 break-keep">
                            {entry.title}
                          </h4>
                          {entry.content && (
                            <p className="text-xs text-slate-700 leading-relaxed break-keep">
                              {entry.content}
                            </p>
                          )}
                          {entry.refOrUrl && (
                            <div className="text-[11px] font-mono bg-slate-100/90 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 break-all">
                              {entry.refOrUrl}
                            </div>
                          )}
                        </div>

                        <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1">
                            {entry.tags.map((t) => (
                              <span
                                key={t}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                          {entry.refOrUrl && (
                            <button
                              type="button"
                              onClick={() => void handleOpenPersonal(entry)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-navy-900 text-white hover:bg-navy-800 text-xs font-bold"
                            >
                              {entry.category === '로컬문서경로' ? (
                                <>
                                  <FolderOpen className="w-3.5 h-3.5" /> 경로 복사
                                </>
                              ) : entry.category === '웹링크' ||
                                /^https?:\/\//i.test(entry.refOrUrl) ? (
                                <>
                                  <Link2 className="w-3.5 h-3.5" /> 링크 열기
                                </>
                              ) : (
                                <>
                                  <ClipboardCopy className="w-3.5 h-3.5" /> 출처 복사
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: Bookmarks Combined View */}
      {section === 'bookmarks' && (
        <div className="space-y-4">
          <div className="glass-card rounded-3xl p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-navy-900">
              즐겨찾기한 법령·기준 ({bookmarkedLaws.length})
            </h3>
            {bookmarkedLaws.length === 0 ? (
              <p className="text-xs text-slate-500">
                ① 상위법령·자치법규 탭에서 자주 보는 법령의 [즐겨찾기]를 눌러 고정할 수 있습니다.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {bookmarkedLaws.map((law) => (
                  <div
                    key={law.id}
                    className="bg-white/90 border border-amber-200 rounded-2xl p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-amber-800">
                        {law.category} · {law.shortRef}
                      </div>
                      <div className="text-xs font-extrabold text-navy-900 break-keep">
                        {law.title}
                      </div>
                      {vaultState.memos[law.id] && (
                        <div className="text-[11px] text-teal-800 mt-0.5 break-keep">
                          메모: {vaultState.memos[law.id]}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleOpenOfficial(law.officialUrl, law.title)}
                      className="shrink-0 px-2.5 py-1.5 rounded-xl bg-navy-900 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      열기 <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card rounded-3xl p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-navy-900">
              즐겨찾기한 부산·서부교육청 공지·자료 ({bookmarkedPosts.length})
            </h3>
            {bookmarkedPosts.length === 0 ? (
              <p className="text-xs text-slate-500">
                ② 부산·서부교육청 게시판 탭에서 자주 확인하는 공고·자료의 별표(★)를 눌러 고정할 수 있습니다.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {bookmarkedPosts.map((post) => {
                  const postKey = `post:${post.boardId}:${post.nttSn}`;
                  const boardName =
                    OFFICIAL_BOARDS.find((b) => b.id === post.boardId)?.name ?? post.boardId;
                  return (
                    <div
                      key={postKey}
                      className="bg-white/90 border border-blue-200 rounded-2xl p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-busan-700">
                          {boardName} {post.date ? `· ${post.date}` : ''}
                        </div>
                        <div className="text-xs font-extrabold text-navy-900 break-keep">
                          {post.title}
                        </div>
                        {vaultState.memos[postKey] && (
                          <div className="text-[11px] text-teal-800 mt-0.5 break-keep">
                            메모: {vaultState.memos[postKey]}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleOpenOfficial(post.url, post.title)}
                        className="shrink-0 px-2.5 py-1.5 rounded-xl bg-navy-900 text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        열기 <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="glass-card rounded-3xl p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-navy-900">
              즐겨찾기한 내 자료 ({bookmarkedPersonal.length})
            </h3>
            {bookmarkedPersonal.length === 0 ? (
              <p className="text-xs text-slate-500">
                ③ 내 법령·규약 노트북에서 등록한 자료가 여기에 모아집니다.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {bookmarkedPersonal.map((entry) => (
                  <div
                    key={entry.id}
                    className="bg-white/90 border border-teal-200 rounded-2xl p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                        {entry.category}
                      </span>
                      <span className="text-[10px] text-slate-500">{entry.updatedAt}</span>
                    </div>
                    <div className="text-xs font-extrabold text-navy-900 break-keep">
                      {entry.title}
                    </div>
                    {entry.content && (
                      <p className="text-[11px] text-slate-700 break-keep">{entry.content}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
