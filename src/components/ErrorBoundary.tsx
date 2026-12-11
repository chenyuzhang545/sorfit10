import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  override componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  override render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#0B0E14] text-[#F4F1EA] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-[#F87171]/40 bg-[#131823] p-6 space-y-4 text-center shadow-2xl">
          <h1 className="font-display text-xl font-black text-[#F5C563]">介面發生異常</h1>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            應用程式遇到未預期的執行狀態，請點擊下方按鈕重新載入頁面。
          </p>
          {this.state.errorMessage && (
            <p className="text-[11px] font-mono-num text-[#94A3B8] break-all bg-black/35 rounded-lg px-3 py-2">
              {this.state.errorMessage.slice(0, 220)}
            </p>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-lg bg-[#D4A853] hover:bg-[#E5B85E] text-[#090C12] text-sm font-bold transition-colors cursor-pointer"
          >
            重新整理頁面
          </button>
        </div>
      </div>
    );
  }
}
