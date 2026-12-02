import React, { useMemo } from 'react';
import { AlertTriangle, Command, Menu, Moon, Pause, Play, Search, Sun, Truck, X } from 'lucide-react';

export default function TopBar({
  searchQuery,
  onSearchChange,
  isStreaming,
  onToggleStreaming,
  lastUpdated,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  onOpenCommandPalette,
  onSimulateFault,
  connectionState = 'mock',
  isMockMode = true,
}) {
  const isMac = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2.5 border-b border-slate-200 dark:border-slate-800/80 bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur px-3 sm:px-4 lg:px-6 pt-safe">
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 shrink-0"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Compact Mobile Brand */}
        <div className="flex sm:hidden items-center gap-1.5 shrink-0">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white dark:bg-blue-600">
            <Truck className="h-3.5 w-3.5" />
          </div>
          <span className="text-sm font-semibold tracking-tight">AxlePulse</span>
        </div>

        {/* Search Input */}
        <div className="relative hidden sm:block w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter plate, driver, corridor..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-elevated-light/80 dark:bg-elevated-dark py-1.5 pl-8 pr-8 text-xs sm:text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Clear search filter"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Command Palette Trigger */}
        <button
          onClick={onOpenCommandPalette}
          className="inline-flex h-10 sm:h-9 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-elevated-light dark:bg-elevated-dark px-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
          title="Quick Command Palette"
          aria-label="Open Command Palette"
        >
          <Search className="h-3.5 w-3.5 sm:hidden" />
          <Command className="hidden sm:block h-3.5 w-3.5 text-slate-400" />
          <span className="hidden md:inline">Quick Jump</span>
          <kbd className="hidden sm:inline-flex items-center rounded border border-slate-300 dark:border-slate-700 bg-surface-light dark:bg-surface-dark px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
            {isMac ? '⌘K' : 'Ctrl+K'}
          </kbd>
        </button>

        {/* Simulate OBD-II Fault Demo Trigger */}
        <button
          onClick={onSimulateFault}
          className="inline-flex h-10 w-10 sm:h-9 sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-elevated-light dark:bg-elevated-dark sm:px-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-amber-500/50 hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
          title="Inject a simulated critical OBD-II fault on an active truck"
          aria-label="Simulate Fault"
        >
          <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
          <span className="hidden md:inline">Simulate Fault</span>
        </button>

        {/* Explicit Simulated Telemetry Disclosure Badge */}
        <span
          className={`inline-flex h-7 items-center rounded-md border px-2 font-mono text-[10px] font-semibold uppercase tracking-wide ${
            connectionState === 'error'
              ? 'border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-400'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'
          }`}
          title={
            isMockMode
              ? 'Offline demo mode: client-side simulated telemetry'
              : `Backend WS (${connectionState}) serving simulated CAN-bus telemetry`
          }
        >
          <span className="sm:hidden">{isMockMode ? 'Sim' : connectionState === 'live' ? 'API' : 'Sync'}</span>
          <span className="hidden sm:inline">
            {isMockMode
              ? 'Simulated Data'
              : connectionState === 'live'
                ? 'API · Simulated Data'
                : connectionState === 'reconnecting'
                  ? 'Reconnecting…'
                  : connectionState === 'error'
                    ? 'API Offline'
                    : 'Connecting…'}
          </span>
        </span>

        {/* Live Telemetry Toggle */}
        <button
          onClick={onToggleStreaming}
          className={`inline-flex h-10 sm:h-9 items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
            isStreaming
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
              : 'border-slate-200 dark:border-slate-700 bg-elevated-light dark:bg-elevated-dark text-slate-600 dark:text-slate-300'
          }`}
          title="Toggle live simulated telemetry feed"
        >
          {isStreaming ? (
            <>
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="hidden sm:inline">Live</span>
              <Pause className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              <span className="hidden sm:inline">Paused</span>
              <Play className="h-3.5 w-3.5" />
            </>
          )}
        </button>

        <span className="hidden xl:inline-block font-mono text-[11px] text-slate-400 tabular-nums">
          {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </span>

        {/* Theme Switcher */}
        <button
          onClick={onToggleTheme}
          className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-elevated-light dark:bg-elevated-dark text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors"
          aria-label="Toggle light or dark theme"
          title="Switch Light / Dark theme"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
