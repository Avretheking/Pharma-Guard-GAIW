import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { captureException } from '../lib/sentry';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  readonly props: Props;
  state: State;

  constructor(props: Props) {
    super(props);
    this.props = props;
    this.state = {
      hasError: false,
      error: null,
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    const msg = String(error?.message || '');
    if (msg.includes('INTERNAL ASSERTION FAILED') && (msg.includes('ca9') || msg.includes('b815') || msg.includes('ve":-1'))) {
      console.warn('[ErrorBoundary] Filtered benign Firestore stream assertion:', error);
      return { hasError: false, error: null };
    }
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const msg = String(error?.message || '');
    if (msg.includes('INTERNAL ASSERTION FAILED') && (msg.includes('ca9') || msg.includes('b815') || msg.includes('ve":-1'))) {
      return;
    }
    console.error('Uncaught error in component hierarchy:', error, errorInfo);
    // Send telemetry to Sentry
    captureException(error, {
      componentStack: errorInfo.componentStack,
    });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full bg-slate-800/80 backdrop-blur-xl border border-slate-700/60 rounded-[2.5rem] p-8 shadow-2xl text-center space-y-6">
            <div className="w-16 h-16 bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
              <AlertTriangle size={32} />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-black italic tracking-tight uppercase">Something went wrong</h2>
              <p className="text-xs font-semibold text-slate-400 leading-relaxed">
                The application encountered an unexpected runtime error. We've logged this state for resolution.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3.5 bg-slate-950/70 rounded-xl text-left border border-slate-800 text-[11px] font-mono text-rose-300/80 overflow-x-auto max-h-28">
                {this.state.error.toString()}
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={this.handleReload}
                className="flex-1 px-4 py-3 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20"
              >
                <RefreshCw size={14} /> Reload App
              </button>
              <button
                onClick={this.handleGoHome}
                className="flex-1 px-4 py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2"
              >
                <Home size={14} /> Go Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
