import React from 'react';
import { Activity, AlertTriangle, Fuel, ShieldCheck } from 'lucide-react';

export default function KpiStrip({ kpis, onOpenAlerts, onOpenAnalytics }) {
  const utilizedPct = kpis.total ? Math.round((kpis.active / kpis.total) * 100) : 0;
  const dieselAvg = parseFloat(kpis.avgDieselCost) || 0;
  const evAvg = parseFloat(kpis.avgEvCost) || 0;
  const evSavingsPct = dieselAvg > 0 ? Math.round(((dieselAvg - evAvg) / dieselAvg) * 100) : 0;

  const cards = [
    {
      label: 'Active Fleet',
      value: `${kpis.active}/${kpis.total}`,
      sub: 'Moving across 3 highways',
      pill: `${utilizedPct}% Utilized`,
      pillTone: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
      icon: Activity,
      tone: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Fleet Health Index',
      value: `${kpis.healthScore}%`,
      sub: `Avg driver score ${kpis.avgDriverScore}/100`,
      pill: kpis.healthScore >= 85 ? 'Nominal' : 'Degraded',
      pillTone:
        kpis.healthScore >= 85
          ? 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20'
          : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
      icon: ShieldCheck,
      tone: 'text-blue-600 dark:text-blue-400',
    },
    {
      label: 'Open DTC Alerts',
      value: String(kpis.openAlerts),
      sub: `${kpis.criticalAlerts} critical · CAN-Bus monitored`,
      pill: kpis.criticalAlerts > 0 ? 'Action Req.' : 'Monitored',
      pillTone:
        kpis.criticalAlerts > 0
          ? 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20'
          : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
      icon: AlertTriangle,
      tone: kpis.criticalAlerts > 0 ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400',
      onClick: onOpenAlerts,
    },
    {
      label: 'Energy Cost / km',
      value: `₹${kpis.avgEvCost} EV`,
      sub: `vs ₹${kpis.avgDieselCost} Diesel avg`,
      pill: `${evSavingsPct}% EV Savings`,
      pillTone: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
      icon: Fuel,
      tone: 'text-slate-700 dark:text-slate-300',
      onClick: onOpenAnalytics,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        const Tag = card.onClick ? 'button' : 'div';
        return (
          <Tag
            key={card.label}
            onClick={card.onClick}
            className={`text-left rounded-xl border border-slate-200/90 dark:border-slate-800/80 bg-surface-light dark:bg-surface-dark p-3 sm:p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none ${
              card.onClick
                ? 'hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer'
                : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                {card.label}
              </span>
              <Icon className={`h-3.5 w-3.5 shrink-0 ${card.tone}`} />
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <div className="font-mono text-lg sm:text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums truncate">
                {card.value}
              </div>
              <span
                className={`hidden sm:inline-flex rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold shrink-0 tabular-nums ${card.pillTone}`}
              >
                {card.pill}
              </span>
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {card.sub}
              </span>
              <span
                className={`sm:hidden inline-flex rounded border px-1 py-0.5 font-mono text-[9px] font-semibold shrink-0 tabular-nums ${card.pillTone}`}
              >
                {card.pill}
              </span>
            </div>
          </Tag>
        );
      })}
    </div>
  );
}
