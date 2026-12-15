import React, { useState } from 'react';
import { ClipboardCopy, ExternalLink, FileDown, FolderDown, Globe, Terminal } from 'lucide-react';
import { PEN_RESOURCES, PORTAL_SHORTCUTS } from '../data/resources';
import { copyToClipboard, openExternalUrl } from '../utils/nativeBridge';

interface ResourceHubProps {
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const ResourceHub: React.FC<ResourceHubProps> = ({ onNotify }) => {
  const [catFilter, setCatFilter] = useState<string>('ALL');

  const filtered = PEN_RESOURCES.filter(
    (r) => catFilter === 'ALL' || r.category === catFilter
  );

  const psCommand = `powershell -ExecutionPolicy Bypass -File ".\\scripts\\download_pen_docs.ps1"`;

  const handleOpenExternal = async (url: string, label: string) => {
    try {
      await openExternalUrl(url);
      onNotify('info', `기본 웹 브라우저에서 열었습니다: ${label}`);
    } catch (err) {
      onNotify(
        'error',
        `외부 링크 열기 실패: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
      );
    }
  };

  const handleCopyCommand = async () => {
    const ok = await copyToClipboard(psCommand);
    onNotify(
      ok ? 'success' : 'error',
      ok ? '일괄 다운로드 PowerShell 명령어를 복사했습니다.' : '복사에 실패했습니다.'
    );
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="obsidian-card text-white border border-white/20 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs bg-white/15 border border-white/25 px-3 py-0.5 rounded-full font-bold text-blue-100">
            <FolderDown className="w-3.5 h-3.5" />
            부산광역시교육청 초·중등인사 자료실 (mi=31203&amp;bbsId=2596) 연계
          </div>
          <h2 className="text-lg font-extrabold">공식 자료 원클릭 다운로드 &amp; 포털 링크 허브</h2>
          <p className="text-xs text-blue-100">
            검증된 시교육청 첨부파일 직접 다운로드 링크와 관련 행정 포털을 시스템 기본 브라우저로 즉시 엽니다.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            void handleOpenExternal(
              'https://www.pen.go.kr/dep10/na/ntt/selectNttList.do?mi=31203&bbsId=2596',
              '부산시교육청 초·중등인사 자료실'
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2 bg-white text-navy-900 font-bold text-xs rounded border border-slate-300 hover:bg-blue-50"
        >
          <Globe className="w-4 h-4" />
          시교육청 인사자료실 전체 보기
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Bulk PowerShell Script Box */}
      <div className="bg-white border border-slate-300 rounded p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-navy-900" />
            <h3 className="text-sm font-extrabold text-navy-900">
              공개자료 PC 일괄 다운로드 스크립트 (scripts/download_pen_docs.ps1)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyCommand()}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded"
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
            실행 명령 복사
          </button>
        </div>
        <p className="text-xs text-slate-700">
          프로젝트 폴더에서 아래 PowerShell 명령을 실행하면 2027학년도 인사관리기준·세부기준·전보서류작성요령·초빙·승진요령·시도간교류·전문상담·계약제교원 지침을{' '}
          <code className="bg-slate-100 border border-slate-300 px-1 rounded">docs/official/</code>에 일괄 내려받습니다.
        </p>
        <pre className="bg-slate-900 text-emerald-300 text-xs p-3 rounded overflow-x-auto font-mono">
          {psCommand}
        </pre>
      </div>

      {/* Category Filter + Official Document Table/Cards */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', '공고/요령', '기준/법령', '서식/프로그램'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3.5 py-1.5 rounded text-xs font-bold border ${
                catFilter === cat
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {cat === 'ALL' ? '전체 자료' : cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="glass-card glass-card-hover rounded-3xl p-4 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs border-b border-slate-200 pb-1.5">
                  <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-300 text-busan-700 font-bold">
                    {item.category}
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    {item.date} {item.fileSize ? `· ${item.fileSize}` : ''}
                  </span>
                </div>
                <h4 className="text-sm font-extrabold text-navy-900 leading-snug">{item.title}</h4>
                <p className="text-xs text-slate-700 leading-relaxed">{item.description}</p>
                {item.fileName && (
                  <div className="text-[11px] font-mono text-slate-600 bg-[#f8fafc] border border-slate-200 p-2 rounded break-all">
                    {item.fileName}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-1.5">
                {item.directFileUrl && (
                  <button
                    type="button"
                    onClick={() => void handleOpenExternal(item.directFileUrl!, item.fileName ?? item.title)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-busan-600 hover:bg-busan-700 text-white text-xs font-bold rounded"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    파일 직접받기
                  </button>
                )}
                {item.fileKeyUrl && (
                  <button
                    type="button"
                    onClick={() => void handleOpenExternal(item.fileKeyUrl!, `${item.title} (대체링크)`)}
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold rounded"
                    title="교육청 fileKey 다운로드"
                  >
                    대체링크
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleOpenExternal(item.postUrl, `${item.title} 원문 게시글`)}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold rounded"
                >
                  게시글
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Portal Shortcuts */}
      <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-navy-900">
          5개 교육지원청 · 4세대 NEIS · 국가법령정보센터 바로가기
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {PORTAL_SHORTCUTS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => void handleOpenExternal(p.url, p.name)}
              className="portal-card text-left p-3.5 rounded-2xl border border-slate-300 hover:border-teal-600 transition space-y-1 bg-white"
            >
              <div className="text-xs font-extrabold text-navy-900 flex items-center justify-between gap-1">
                <span>{p.name}</span>
                <ExternalLink className="w-3.5 h-3.5 text-busan-600 shrink-0" />
              </div>
              <div className="text-xs text-slate-600">{p.desc}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
