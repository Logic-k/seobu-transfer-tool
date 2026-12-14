import React from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

const STORAGE_KEY = 'seobu_transfer_review_records_v2';

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const msg =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
        ? error
        : '알 수 없는 화면 오류가 발생했습니다.';
    return { hasError: true, errorMessage: msg };
  }

  override componentDidCatch(error: unknown) {
    console.error('[ErrorBoundary] 렌더링 오류 포착:', error);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  handleResetStorageAndReload = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div
          role="alert"
          className="bg-white border border-rose-300 rounded shadow-lg max-w-lg w-full overflow-hidden"
        >
          <div className="bg-rose-800 text-white px-5 py-3 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h1 className="text-sm font-bold">
              화면 처리 중 예기치 않은 오류가 발생했습니다
            </h1>
          </div>
          <div className="p-5 space-y-4">
            <p className="text-[13px] text-slate-700 leading-relaxed">
              손상된 저장 데이터나 일시적 상태로 인해 화면을 표시하지 못했습니다.
              아래 버튼으로 다시 시도하거나, 반복될 경우 검토 현황 저장소를 초기화해 복구할 수 있습니다.
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded p-3 text-[12px] text-slate-700 font-mono break-all">
              {this.state.errorMessage || 'Render error'}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleRetry}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium bg-white border border-slate-300 rounded text-slate-800 hover:bg-slate-100"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                다시 시도
              </button>
              <button
                type="button"
                onClick={this.handleResetStorageAndReload}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-bold bg-rose-700 text-white rounded hover:bg-rose-800"
              >
                <Trash2 className="w-3.5 h-3.5" />
                저장된 검토현황 초기화 후 복구
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
