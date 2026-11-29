import React from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  ShieldAlert,
  Truck,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'operations', label: 'Live Operations', shortLabel: 'Live', icon: Activity },
  { id: 'analytics', label: 'Cost & Analytics', shortLabel: 'Analytics', icon: BarChart3 },
  { id: 'alerts', label: 'Diagnostics & Alerts', shortLabel: 'Alerts', icon: ShieldAlert },
  { id: 'assistant', label: 'Fleet AI Assistant', shortLabel: 'Fleet AI', icon: Bot },
];

export const CORRIDOR_ITEMS = [
  { id: 'NH-48', label: 'NH-48 West' },
  { id: 'NH-44', label: 'NH-44 South' },
  { id: 'NH-16', label: 'NH-16 East' },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  openAlertCount,
  vehicles = [],
  allAlerts = [],
  corridorFilter = 'ALL',
  onSelectCorridor,
  mobileOpen,
  onCloseMobile,
}) {
  const dieselCount = vehicles.filter((v) => v.fuelType === 'Diesel').length;
  const evCount = vehicles.filter((v) => v.fuelType === 'EV').length;
  const totalCount = vehicles.length || 1;
  const dieselPct = Math.round((dieselCount / totalCount) * 100);
  const evPct = 100 - dieselPct;

  const navContent = (
    <div className="flex h-full flex-col bg-surface-light dark:bg-surface-dark border-r border-slate-200 dark:border-slate-800/80 pt-safe">
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-blue-600 shadow-sm">
            <Truck className="h-3.5 w-3.5" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100 leading-none">
              AxlePulse
            </div>
            <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              Fleet Telemetry OS
            </div>
          </div>
        </div>
        <button
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Links + Corridors + Powertrain Mix */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <nav className="space-y-0.5">
          <div className="px-2.5 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Command Center
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors min-h-[38px] ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-blue-600/15 dark:text-blue-400'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.id === 'alerts' && openAlertCount > 0 && (
                  <span
                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-mono font-semibold ${
                      isActive
                        ? 'bg-white/20 text-white dark:bg-blue-500/25 dark:text-blue-300'
                        : 'bg-red-500/15 text-red-600 dark:text-red-400'
                    }`}
                  >
                    {openAlertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Freight Corridors */}
        <div className="border-t border-slate-200/80 dark:border-slate-800/80 pt-4">
          <div className="flex items-center justify-between px-2.5 pb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Freight Corridors
            </span>
            {corridorFilter !== 'ALL' && (
              <button
                onClick={() => {
                  onSelectCorridor?.('ALL');
                  onCloseMobile();
                }}
                className="font-mono text-[10px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Reset
              </button>
            )}
          </div>
          <div className="space-y-1">
            {CORRIDOR_ITEMS.map((cor) => {
              const unitCount = vehicles.filter((v) => v.corridor === cor.id).length;
              const hasAlert =
                vehicles.some((v) => v.corridor === cor.id && v.status === 'alert') ||
                allAlerts.some((a) => a.corridor === cor.id && a.workflowState !== 'resolved');
              const isSelected = corridorFilter === cor.id;
              return (
                <button
                  key={cor.id}
                  onClick={() => {
                    onSelectCorridor?.(isSelected ? 'ALL' : cor.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors ${
                    isSelected
                      ? 'bg-elevated-light dark:bg-elevated-dark text-slate-900 dark:text-slate-100 font-semibold border border-slate-200 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                        hasAlert ? 'bg-red-500' : 'bg-emerald-500'
                      }`}
                    />
                    <span className="truncate">{cor.label}</span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {unitCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Powertrain Mix Widget */}
        <div className="border-t border-slate-200/80 dark:border-slate-800/80 pt-4 px-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2.5">
            <span>Powertrain Mix</span>
            <span className="font-mono font-normal text-slate-500 dark:text-slate-400 tabular-nums">
              {vehicles.length} units
            </span>
          </div>
          <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-elevated-light/70 dark:bg-elevated-dark p-3 space-y-2.5">
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full bg-slate-700 dark:bg-slate-400 transition-all"
                style={{ width: `${dieselPct}%` }}
              />
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${evPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
              <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <span className="h-2 w-2 rounded-sm bg-slate-700 dark:bg-slate-400" />
                Diesel {dieselCount}
              </span>
              <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                <span className="h-2 w-2 rounded-sm bg-emerald-500" />
                EV {evCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Node Info */}
      <div className="border-t border-slate-200 dark:border-slate-800/80 p-4 pb-safe shrink-0">
        <div className="rounded-lg bg-elevated-light dark:bg-elevated-dark p-3 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">CAN-Bus Gateway</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              99.8%
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            India Freight Network · 3 Corridors
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-60">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[82vw] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
