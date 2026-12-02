import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CORRIDOR_UTILIZATION_DATA, COST_TREND_DATA } from '../data/fleetSeed';

export default function AnalyticsView({
  vehicles,
  searchQuery = '',
  theme,
  onExportCsv,
  onInspectVehicle,
}) {
  const [corridorFilter, setCorridorFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('costPerKm');
  const [sortDir, setSortDir] = useState('desc');

  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#11141B' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#262B36' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
    color: theme === 'dark' ? '#F1F5F9' : '#0F172A',
  };

  const summary = useMemo(() => {
    const diesel = vehicles.filter((v) => v.fuelType === 'Diesel');
    const ev = vehicles.filter((v) => v.fuelType === 'EV');
    const dAvg = diesel.length
      ? diesel.reduce((s, v) => s + v.costPerKm, 0) / diesel.length
      : 0;
    const eAvg = ev.length ? ev.reduce((s, v) => s + v.costPerKm, 0) / ev.length : 0;
    const fleetAvg = vehicles.length
      ? vehicles.reduce((s, v) => s + v.costPerKm, 0) / vehicles.length
      : 0;
    const savingsPct = dAvg > 0 ? Math.round(((dAvg - eAvg) / dAvg) * 100) : 0;
    const highestCost = [...vehicles].sort((a, b) => b.costPerKm - a.costPerKm)[0];
    return {
      fleetAvg: fleetAvg.toFixed(1),
      savingsPct,
      highestCost,
    };
  }, [vehicles]);

  const sortedVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = vehicles.filter((v) => {
      const matchesCorridor = corridorFilter === 'ALL' || v.corridor === corridorFilter;
      const matchesQuery =
        !q ||
        v.plate.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        v.driver.toLowerCase().includes(q) ||
        v.corridor.toLowerCase().includes(q);
      return matchesCorridor && matchesQuery;
    });
    return [...filtered].sort((a, b) => {
      const diff = a[sortBy] - b[sortBy];
      return sortDir === 'asc' ? diff : -diff;
    });
  }, [vehicles, searchQuery, corridorFilter, sortBy, sortDir]);

  const toggleSort = (key) => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('desc');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Fleet Cost & Utilization Analytics
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Operating cost per kilometer (INR), corridor utilization, and live telemetry export.
          </p>
        </div>

        <button
          onClick={onExportCsv}
          className="inline-flex h-10 sm:h-9 items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-3.5 text-xs font-medium text-white hover:opacity-90 transition-opacity"
        >
          <Download className="h-3.5 w-3.5" />
          Export Fleet CSV
        </button>
      </div>

      {/* Unit Economics Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-surface-light dark:bg-surface-dark p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Blended Fleet Cost / km
          </div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            ₹{summary.fleetAvg}/km
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Across {vehicles.length} Diesel &amp; EV units
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-surface-light dark:bg-surface-dark p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            EV Per-km Energy Savings
          </div>
          <div className="mt-1 font-mono text-xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {summary.savingsPct}% lower
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Electric powertrain vs Diesel baseline
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-surface-light dark:bg-surface-dark p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Highest Cost Unit
          </div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {summary.highestCost ? `₹${summary.highestCost.costPerKm.toFixed(1)}/km` : '—'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {summary.highestCost ? `${summary.highestCost.plate} · ${summary.highestCost.corridor}` : ''}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-surface-light dark:bg-surface-dark p-4 sm:p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Operating Cost per Kilometer (₹/km)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              30-day rolling comparison of Diesel heavy trucks vs Commercial EVs
            </p>
          </div>
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={COST_TREND_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="day" tick={{ fill: axisColor, fontSize: 11 }} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} unit="₹" />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="dieselCost"
                  name="Diesel Fleet (₹/km)"
                  stroke="#F59E0B"
                  fill="#F59E0B"
                  fillOpacity={0.14}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="evCost"
                  name="EV Fleet (₹/km)"
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-surface-light dark:bg-surface-dark p-4 sm:p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Corridor Active vs Idle Hours (Daily Avg)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Identifying idling bottlenecks across India freight corridors
            </p>
          </div>
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={CORRIDOR_UTILIZATION_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="corridor" tick={{ fill: axisColor, fontSize: 11 }} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} unit="h" />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{
                    fill:
                      theme === 'dark'
                        ? 'rgba(148, 163, 184, 0.08)'
                        : 'rgba(15, 23, 42, 0.04)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="activeHrs" name="Active Driving (hrs)" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="idleHrs" name="Engine Idling (hrs)" fill="#64748B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Unit Economics Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-surface-light dark:bg-surface-dark overflow-hidden">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800/80 px-4 sm:px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Unit Economics & Driver Efficiency
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'NH-48', 'NH-44', 'NH-16'].map((cor) => (
              <button
                key={cor}
                onClick={() => setCorridorFilter(cor)}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  corridorFilter === cor
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'bg-elevated-light dark:bg-elevated-dark text-slate-600 dark:text-slate-400'
                }`}
              >
                {cor}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[600px]">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-elevated-light dark:bg-elevated-dark text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Plate</th>
                <th className="px-4 py-3 font-semibold">Model</th>
                <th className="px-4 py-3 font-semibold">Powertrain</th>
                <th className="px-4 py-3 font-semibold">Corridor</th>
                <th className="px-4 py-3 font-semibold text-right">
                  <button
                    onClick={() => toggleSort('costPerKm')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    Cost / km
                    {sortBy === 'costPerKm' ? (
                      sortDir === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                      )
                    ) : (
                      <ArrowUpDown className="h-3 w-3" />
                    )}
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold text-right">
                  <button
                    onClick={() => toggleSort('driverScore')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    Driver Score
                    {sortBy === 'driverScore' ? (
                      sortDir === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                      ) : (
                        <ArrowDown className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                      )
                    ) : (
                      <ArrowUpDown className="h-3 w-3" />
                    )}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
              {sortedVehicles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center font-sans text-xs text-slate-500">
                    No vehicles match the active filter.
                  </td>
                </tr>
              ) : (
                sortedVehicles.map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => onInspectVehicle?.(v.id)}
                    title={`Click to inspect ${v.plate}`}
                    className="group hover:bg-slate-50 dark:hover:bg-slate-800/30 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 font-semibold text-blue-600 dark:text-blue-400">
                      <span>{v.plate}</span>
                      <span className="ml-1.5 opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                    </td>
                  <td className="px-4 py-3 font-sans text-slate-600 dark:text-slate-300">
                    {v.model}
                  </td>
                  <td className="px-4 py-3 font-sans">
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                        v.fuelType === 'EV'
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                          : 'bg-slate-500/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {v.fuelType}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{v.corridor}</td>
                  <td className="px-4 py-3 text-right text-slate-900 dark:text-slate-100">
                    ₹{v.costPerKm.toFixed(1)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span
                      className={
                        v.driverScore >= 90
                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                          : v.driverScore >= 82
                          ? 'text-slate-700 dark:text-slate-300'
                          : 'text-amber-600 dark:text-amber-400 font-semibold'
                      }
                    >
                      {v.driverScore}/100
                    </span>
                  </td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
