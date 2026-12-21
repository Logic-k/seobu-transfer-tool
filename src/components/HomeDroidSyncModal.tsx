import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { HomeDroidSyncConfig } from '../types/transfer';
import { DEFAULT_HOMEDROID_URL } from '../utils/homedroidSync';

interface HomeDroidSyncModalProps {
  open: boolean;
  onClose: () => void;
  config: HomeDroidSyncConfig;
  busy: boolean;
  lastError: string;
  onLogin: (baseUrl: string, email: string, password: string) => Promise<void>;
  onLogout: () => void;
  onSyncTwoWay: () => Promise<void>;
  onPullOnly: () => Promise<void>;
  onPushOnly: () => Promise<void>;
  onToggleAutoSync: (enabled: boolean) => void;
}

const URL_PRESETS: { label: string; url: string }[] = [
  { label: 'Tailscale Funnel (:8443)', url: DEFAULT_HOMEDROID_URL },
  { label: '집 와이파이 (192.168.45.65:8095)', url: 'http://192.168.45.65:8095' },
  { label: '로컬 테스트 (127.0.0.1:8096)', url: 'http://127.0.0.1:8096' },
];

export const HomeDroidSyncModal: React.FC<HomeDroidSyncModalProps> = ({
  open,
  onClose,
  config,
  busy,
  lastError,
  onLogin,
  onLogout,
  onSyncTwoWay,
  onPullOnly,
  onPushOnly,
  onToggleAutoSync,
}) => {
  const [baseUrl, setBaseUrl] = useState(config.baseUrl || DEFAULT_HOMEDROID_URL);
  const [email, setEmail] = useState(config.userEmail || 'supervisor@seobu.local');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (!open) return;
    setBaseUrl(config.baseUrl || DEFAULT_HOMEDROID_URL);
    if (config.userEmail) setEmail(config.userEmail);
    setPassword('');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, config.baseUrl, config.userEmail, onClose]);

  if (!open) return null;

  const isSignedIn = Boolean(config.authToken);
  const isSupervisor = config.userRole === 'supervisor';

  const modal = (
    <div
      className="fixed inset-0 z-[75] rl-focus-backdrop rl-backdrop-in flex items-center justify-center p-3 sm:p-6 no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="HomeDroid Tailscale 동기화 설정"
        className="glass-shell rl-focus-sheet-in rounded-[28px] max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
        style={{ background: 'var(--glass-card-strong)' }}
      >
        <div className="px-5 sm:px-6 py-4 border-b border-slate-300/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                isSignedIn
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 text-navy-900'
              }`}
            >
              {isSignedIn ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-navy-900 truncate">
                HomeDroid Tailscale 동기화 (장학사 ↔ 실무사)
              </h2>
              <p className="text-xs text-slate-600 truncate">
                PocketBase Funnel ({DEFAULT_HOMEDROID_URL}) 기반 학교 단위 실시간 병합
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rl-press inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <X className="w-4 h-4" />
            닫기
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-4 space-y-4 text-xs">
          <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-3.5 flex items-start gap-2.5 text-emerald-950">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div className="korean-prose">
              <strong>비식별 동기화 원칙:</strong> 학교명·서류 7종 체크·검토상태·오류 건수·비식별 메모만 동기화됩니다. 주민번호·전화번호·이메일이 포함된 사유/메모는 전송 및 서버 저장이 자동 차단됩니다.
            </div>
          </div>

          {!isSignedIn ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void onLogin(baseUrl, email, password);
              }}
              className="space-y-3"
            >
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  HomeDroid PocketBase 서버 주소
                </label>
                <input
                  type="text"
                  aria-label="HomeDroid 서버 주소"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-xs"
                  placeholder={DEFAULT_HOMEDROID_URL}
                />
                <div className="flex flex-wrap gap-1.5">
                  {URL_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setBaseUrl(p.url)}
                      className="rl-press px-2.5 py-1 rounded-full bg-slate-100 border border-slate-300 hover:bg-slate-200 text-[11px] font-bold text-slate-800"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block font-bold text-slate-700">계정 역할 선택</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEmail('supervisor@seobu.local')}
                    className={`rl-press px-3 py-2 rounded-xl border text-left ${
                      email === 'supervisor@seobu.local'
                        ? 'bg-amber-50 border-amber-400 text-amber-950 font-extrabold'
                        : 'bg-white border-slate-300 text-slate-700 font-bold'
                    }`}
                  >
                    <div>장학사 관리</div>
                    <div className="text-[11px] font-mono opacity-80">supervisor@seobu.local</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmail('assistant@seobu.local')}
                    className={`rl-press px-3 py-2 rounded-xl border text-left ${
                      email === 'assistant@seobu.local'
                        ? 'bg-teal-50 border-teal-500 text-teal-950 font-extrabold'
                        : 'bg-white border-slate-300 text-slate-700 font-bold'
                    }`}
                  >
                    <div>기관운영실무사</div>
                    <div className="text-[11px] font-mono opacity-80">assistant@seobu.local</div>
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">계정 이메일</label>
                <input
                  type="email"
                  aria-label="동기화 계정 이메일"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  비밀번호 (PC에 저장하지 않고 토큰만 사용)
                </label>
                <input
                  type="password"
                  aria-label="동기화 계정 비밀번호"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="HomeDroid 관리화면에서 설정한 비밀번호 입력"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-700 korean-prose">
                <strong>최초 사용 안내:</strong> HomeDroid 서버 배포 후{' '}
                <code>http://192.168.45.65:8095/_/</code> → <code>transfer_members</code>에서{' '}
                <code>supervisor@seobu.local</code>과 <code>assistant@seobu.local</code> 비밀번호를 설정하세요.
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="rl-press inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-navy-900 hover:bg-navy-800 text-white font-extrabold text-xs disabled:opacity-50"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                  {busy ? '로그인 및 동기화 중...' : '로그인 및 동기화 연결'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                        isSupervisor
                          ? 'bg-amber-100 border-amber-400 text-amber-950'
                          : 'bg-teal-50 border-teal-400 text-teal-900'
                      }`}
                    >
                      {isSupervisor ? '장학사 관리 (최종 확정 권한)' : '기관운영실무사 (사전 검토 권한)'}
                    </span>
                    <span className="font-bold text-navy-900">{config.displayName || config.userEmail}</span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-600">{config.baseUrl}</div>
                  <div className="text-[11px] text-slate-600 tabular-nums">
                    최근 동기화: <strong>{config.lastSyncAt || '아직 없음'}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="rl-press inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-rose-300 text-rose-800 hover:bg-rose-50 font-bold"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  로그아웃
                </button>
              </div>

              <label className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 cursor-pointer font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={config.autoSync}
                  onChange={(e) => onToggleAutoSync(e.target.checked)}
                />
                <span>변경 시 즉시 반영 및 15초마다 자동 동기화</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onSyncTwoWay()}
                  className="rl-press inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-extrabold disabled:opacity-50"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  양방향 동기화
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onPullOnly()}
                  className="rl-press inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-navy-900 font-bold disabled:opacity-50"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  서버 → 내 PC
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onPushOnly()}
                  className="rl-press inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-navy-900 font-bold disabled:opacity-50"
                >
                  <ArrowUpFromLine className="w-4 h-4" />
                  내 PC → 서버
                </button>
              </div>

              {!lastError && config.lastSyncAt && (
                <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4" />
                  장학사 확정(검토완료) 학교는 실무사 계정에서 덮어쓰지 않도록 서버에서도 보호됩니다.
                </div>
              )}
            </div>
          )}

          {lastError && (
            <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-xl p-3 text-xs font-bold">
              {lastError}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modal, document.body);
  }
  return modal;
};
