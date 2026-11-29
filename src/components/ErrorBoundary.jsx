import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] items-center justify-center bg-canvas-light dark:bg-canvas-dark p-6">
          <div className="max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-surface-light dark:bg-surface-dark p-6 text-center">
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Telemetry View Interrupted
            </h1>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              An unexpected rendering error occurred. Reload to reconnect to the live fleet stream.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-medium text-white"
            >
              Reload AxlePulse
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
