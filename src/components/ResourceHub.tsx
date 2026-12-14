import React, { useState } from 'react';
import { ClipboardCopy, ExternalLink, FileDown, FolderDown, Globe, Terminal } from 'lucide-react';
import { PEN_RESOURCES, PORTAL_SHORTCUTS } from '../data/resources';
import { isTauriEnvironment, openExternalUrl } from '../utils/openExternal';

export const ResourceHub: React.FC = () => {
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [copiedCmd, setCopiedCmd] = useState(false);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, url: string) => {
    if (isTauriEnvironment()) {
      e.preventDefault();
      void openExternalUrl(url);
    }
  };

  const filtered = PEN_RESOURCES.filter(
    (r) => catFilter === 'ALL' || r.category === catFilter
  );

  const psCommand = `powershell -ExecutionPolicy Bypass -File ".\\scripts\\download_pen_docs.ps1"`;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-navy-900 to-busan-700 text-white rounded-2xl p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs bg-white/15 px-2.5 py-1 rounded-full font-semibold">
            <FolderDown className="w-3.5 h-3.5" />
            부산광역시교육청 초·중등인사 자료실 (mi=31203&amp;bbsId=2596) 연계
          </div>
          <h2 className="text-xl font-extrabold">공식 자료 원클릭 다운로드 &amp; 포털 링크 허브</h2>
          <p className="text-xs text-blue-100">
            실제 부산시교육청 게시판에서 검증한 첨부파일 직접 다운로드 URL과 게시글 원문을 바로 열 수 있습니다.
          </p>
        </div>
        <a
          href="https://www.pen.go.kr/dep10/na/ntt/selectNttList.do?mi=31203&bbsId=2596"
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) =>
            handleLinkClick(e, 'https://www.pen.go.kr/dep10/na/ntt/selectNttList.do?mi=31203&bbsId=2596')
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-navy-900 font-bold text-xs rounded-xl shadow hover:bg-blue-50"
        >
          <Globe className="w-4 h-4" />
          시교육청 인사자료실 전체 보기
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Bulk PowerShell Script Box */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-navy-900" />
            <h3 className="text-sm font-bold text-slate-900">
              공개자료 PC 일괄 다운로드 스크립트 (scripts/download_pen_docs.ps1)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(psCommand);
              setCopiedCmd(true);
              setTimeout(() => setCopiedCmd(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
            {copiedCmd ? '명령어 복사됨!' : '실행 명령 복사'}
          </button>
        </div>
        <p className="text-xs text-slate-600">
          업무용 PC의 폴더(`d:\서부교육지원청_전보관련`)에서 아래 명령을 실행하면 2027학년도 인사관리기준, 세부기준, 전보서류작성요령, 초빙요령, 승진요령(엑셀 포함), 시도간교류 현황, 전문상담 지침, 계약제교원 지침을 <code className="bg-slate-100 px-1 rounded">docs/official/</code> 폴더에 한 번에 내려받습니다.
        </p>
        <pre className="bg-slate-900 text-emerald-300 text-xs p-3 rounded-xl overflow-x-auto font-mono">
          {psCommand}
        </pre>
      </div>

      {/* Category Filter + Cards */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {['ALL', '공고/요령', '기준/법령', '서식/프로그램'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border ${
                catFilter === cat
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat === 'ALL' ? '전체 자료' : cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-busan-700 font-bold">
                    {item.category}
                  </span>
                  <span className="text-slate-400">
                    {item.date} {item.fileSize ? `· ${item.fileSize}` : ''}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">{item.title}</h4>
                <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                {item.fileName && (
                  <div className="text-[11px] font-mono text-slate-500 bg-slate-50 p-2 rounded-lg break-all">
                    {item.fileName}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                {item.directFileUrl && (
                  <a
                    href={item.directFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    onClick={(e) => handleLinkClick(e, item.directFileUrl!)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-busan-600 hover:bg-busan-700 text-white text-xs font-bold rounded-xl"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    파일 직접받기
                  </a>
                )}
                {item.fileKeyUrl && (
                  <a
                    href={item.fileKeyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => handleLinkClick(e, item.fileKeyUrl!)}
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
                    title="교육청 fileKey 다운로드"
                  >
                    대체링크
                  </a>
                )}
                <a
                  href={item.postUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => handleLinkClick(e, item.postUrl)}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
                >
                  게시글
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Portal Shortcuts */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900">
          5개 교육지원청 · NEIS · 국가법령정보센터 바로가기
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PORTAL_SHORTCUTS.map((p) => (
            <a
              key={p.name}
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => handleLinkClick(e, p.url)}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-busan-500 hover:bg-blue-50/40 transition block space-y-1"
            >
              <div className="text-xs font-bold text-navy-900 flex items-center justify-between">
                <span>{p.name}</span>
                <ExternalLink className="w-3.5 h-3.5 text-busan-600 shrink-0" />
              </div>
              <div className="text-[11px] text-slate-500">{p.desc}</div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
};
