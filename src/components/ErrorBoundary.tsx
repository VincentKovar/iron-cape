import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Something went wrong.' };
  }

  public componentDidCatch(error: Error): void {
    console.error('Application error caught by ErrorBoundary:', error);
  }

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0e1217] text-[#ede6d6] p-6">
          <div className="max-w-md w-full rounded-xl brass-bezel p-6 text-center space-y-4">
            <h1 className="font-display text-3xl font-bold text-[#f0bc63]">Signal Interrupted</h1>
            <p className="text-sm text-[#9aa3ad] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#d99b38] text-[#0e1217] font-semibold text-sm hover:bg-[#f0bc63] transition-colors"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
