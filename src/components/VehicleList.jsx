import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  ChevronRight,
  Fuel,
  Gauge,
  Info,
} from 'lucide-react';

const STATUS_BADGE = {
  active: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  alert: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  idle: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  offline: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
};

const FEED_BADGE = {
  critical: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  warning: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  info: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
  nominal: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
};

const FEED_ICON = {
  critical: AlertTriangle,
  warning: AlertTriangle,
  info: Info,
  nominal: CheckCircle2,
};

const FILTERS = ['all', 'active', 'alert', 'idle', 'offline'];

export default function VehicleList({
  vehicles,
  events = [],
  statusFilter,
  onStatusFilterChange,
  corridorFilter = 'ALL',
  onClearCorridor,
  selectedVehicleId,
  onSelectVehicle,
}) {
  const [panelTab, setPanelTab] = useState('roster');
  const criticalFeedCount = events.filter((e) => e.severity === 'critical').length;

  return (
    <div className="flex h-[420px] sm:h-[440px] xl:h-[calc(100dvh-13rem)] xl:min-h-[430px] flex-col rounded-xl border border-slate-200/90 dark:border-slate-800/80 bg-surface-light dark:bg-surface-dark shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none overflow-hidden">
      {/* Header & Mode Switcher */}
      <div className="border-b border-slate-200 dark:border-slate-800/80 p-3 shrink-0 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg bg-elevated-light dark:bg-elevated-dark p-0.5 border border-slate-200/80 dark:border-slate-800">
            <button
              onClick={() => setPanelTab('roster')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                panelTab === 'roster'
                  ? 'bg-surface-light dark:bg-surface-dark text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Roster{' '}
              <span className="font-mono text-[10px] opacity-75 tabular-nums">
                ({vehicles.length})
              </span>
            </button>
            <button
              onClick={() => setPanelTab('feed')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                panelTab === 'feed'
                  ? 'bg-surface-light dark:bg-surface-dark text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {criticalFeedCount > 0 && (
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
              )}
              Live Feed{' '}
              <span className="font-mono text-[10px] opacity-75 tabular-nums">
                ({events.length})
              </span>
            </button>
          </div>

          {corridorFilter !== 'ALL' && (
            <button
              onClick={onClearCorridor}
              className="inline-flex items-center gap-1 rounded border border-blue-500/30 bg-blue-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 shrink-0"
              title="Clear corridor filter"
            >
              {corridorFilter} ×
            </button>
          )}
        </div>

        {panelTab === 'roster' && (
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => {
              const active = statusFilter === f;
              return (
                <button
                  key={f}
                  onClick={() => onStatusFilterChange(f)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                      : 'bg-elevated-light dark:bg-elevated-dark text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {f}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scrollable Body */}
      {panelTab === 'roster' ? (
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
          {vehicles.length === 0 ? (
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-slate-500">
              No vehicles match your current filter.
            </div>
          ) : (
            vehicles.map((v) => {
              const isSelected = v.id === selectedVehicleId;
              return (
                <button
                  key={v.id}
                  onClick={() => onSelectVehicle(v.id)}
                  className={`w-full text-left p-3.5 border-l-2 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                    isSelected
                      ? 'border-l-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                      : 'border-l-transparent'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {v.plate}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                            STATUS_BADGE[v.status]
                          }`}
                        >
                          {v.status}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {v.model} · {v.corridor}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 items-center gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                    <span className="flex items-center gap-1">
                      <Gauge className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      {v.speed} km/h
                    </span>
                    <span className="flex items-center justify-center gap-1">
                      {v.fuelType === 'EV' ? (
                        <BatteryCharging className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      ) : (
                        <Fuel className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      )}
                      {Math.round(v.fuelLevel)}%
                    </span>
                    {v.dtcs.length > 0 ? (
                      <span className="flex items-center justify-end gap-1 text-red-600 dark:text-red-400 font-semibold">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        {v.dtcs.length} DTC
                      </span>
                    ) : (
                      <span className="text-right text-slate-400">{v.engineTemp}°C</span>
                    )}
                  </div>
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        v.fuelLevel <= 20
                          ? 'bg-red-500'
                          : v.fuelLevel <= 40
                          ? 'bg-amber-500'
                          : v.fuelType === 'EV'
                          ? 'bg-emerald-500'
                          : 'bg-slate-400 dark:bg-slate-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(4, Math.round(v.fuelLevel)))}%` }}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
          {events.map((ev) => {
            const Icon = FEED_ICON[ev.severity] || Activity;
            return (
              <div
                key={ev.id}
                className="p-3.5 space-y-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      FEED_BADGE[ev.severity] || FEED_BADGE.info
                    }`}
                  >
                    <Icon className="h-2.5 w-2.5" />
                    {ev.type}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                    {ev.time}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => onSelectVehicle(ev.vehicleId)}
                    className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {ev.plate}
                  </button>
                  <span className="font-mono text-[10px] text-slate-400">{ev.corridor}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  {ev.message}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
