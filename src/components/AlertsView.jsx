import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw, Wrench } from 'lucide-react';

const SEVERITY_STYLE = {
  critical: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  warning: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  info: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
};

export default function AlertsView({
  alerts,
  searchQuery = '',
  onUpdateAlertStatus,
  onInspectVehicle,
  onNotify,
}) {
  const [filter, setFilter] = useState('all');

  const queryFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return alerts;
    return alerts.filter(
      (a) =>
        a.plate.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.system.toLowerCase().includes(q) ||
        a.corridor.toLowerCase().includes(q) ||
        a.driver.toLowerCase().includes(q)
    );
  }, [alerts, searchQuery]);

  const counts = useMemo(() => {
    const map = { all: queryFiltered.length, open: 0, scheduled: 0, resolved: 0 };
    queryFiltered.forEach((a) => {
      if (map[a.workflowState] !== undefined) map[a.workflowState] += 1;
    });
    return map;
  }, [queryFiltered]);

  const visible = queryFiltered.filter((a) => {
    if (filter === 'all') return true;
    return a.workflowState === filter;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Predictive Maintenance & DTC Queue
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time OBD-II diagnostic trouble codes and automated maintenance triage.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['all', 'open', 'scheduled', 'resolved'].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                filter === tab
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'bg-surface-light dark:bg-surface-dark border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              <span>{tab}</span>
              <span className="font-mono text-[10px] opacity-75 tabular-nums">
                {counts[tab]}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-surface-light dark:bg-surface-dark p-10 text-center text-sm text-slate-500">
            {searchQuery.trim()
              ? `No alerts match "${searchQuery.trim()}".`
              : 'No alerts in this queue.'}
          </div>
        ) : (
          visible.map((alert) => (
            <div
              key={alert.key}
              className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-surface-light dark:bg-surface-dark p-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                      SEVERITY_STYLE[alert.severity]
                    }`}
                  >
                    <AlertTriangle className="h-3 w-3" />
                    {alert.code} · {alert.severity}
                  </span>
                  <button
                    onClick={() => onInspectVehicle(alert.vehicleId)}
                    className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {alert.plate}
                  </button>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {alert.model} · {alert.corridor}
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {alert.summary}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Recommended Action: {alert.recommendation}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {alert.workflowState === 'open' && (
                  <button
                    onClick={() => {
                      onUpdateAlertStatus(alert.key, 'scheduled');
                      onNotify?.(`Scheduled service bay for ${alert.plate}`, 'success');
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 text-xs font-medium text-white hover:opacity-90"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    Schedule Bay
                  </button>
                )}
                {alert.workflowState !== 'resolved' ? (
                  <button
                    onClick={() => {
                      onUpdateAlertStatus(alert.key, 'resolved');
                      onNotify?.(`Resolved ${alert.code} on ${alert.plate}`, 'success');
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Resolve
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-500/10 px-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolved
                    </span>
                    <button
                      onClick={() => {
                        onUpdateAlertStatus(alert.key, 'open');
                        onNotify?.(`Reopened ${alert.code} on ${alert.plate}`, 'info');
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Reopen alert"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reopen
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
