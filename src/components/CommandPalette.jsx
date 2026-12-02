import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  Download,
  Moon,
  Search,
  ShieldAlert,
  Sun,
  Truck,
  X,
} from 'lucide-react';

export default function CommandPalette(props) {
  if (!props.open) return null;
  return <CommandPaletteDialog {...props} />;
}

function CommandPaletteDialog({
  onClose,
  vehicles,
  onSelectVehicle,
  onSelectTab,
  onToggleTheme,
  onExportCsv,
  onSimulateFault,
  theme,
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    const id = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(id);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedVehicles = vehicles
      .filter(
        (v) =>
          !q ||
          v.plate.toLowerCase().includes(q) ||
          v.model.toLowerCase().includes(q) ||
          v.driver.toLowerCase().includes(q) ||
          v.corridor.toLowerCase().includes(q)
      )
      .slice(0, 6);

    const actions = [
      { id: 'tab-ops', label: 'Go to Live Operations', icon: Activity, run: () => onSelectTab('operations') },
      { id: 'tab-analytics', label: 'Go to Cost & Analytics', icon: BarChart3, run: () => onSelectTab('analytics') },
      { id: 'tab-alerts', label: 'Go to Diagnostics & Alerts', icon: ShieldAlert, run: () => onSelectTab('alerts') },
      { id: 'tab-ai', label: 'Open Fleet AI Assistant', icon: Bot, run: () => onSelectTab('assistant') },
      {
        id: 'act-fault',
        label: 'Simulate Live OBD-II Critical Fault',
        icon: AlertTriangle,
        run: () => onSimulateFault?.(),
      },
      {
        id: 'act-theme',
        label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
        icon: theme === 'dark' ? Sun : Moon,
        run: onToggleTheme,
      },
      { id: 'act-csv', label: 'Export Live Fleet CSV Report', icon: Download, run: onExportCsv },
    ].filter((a) => !q || a.label.toLowerCase().includes(q));

    const flatItems = [
      ...matchedVehicles.map((v) => ({
        kind: 'vehicle',
        key: v.id,
        run: () => onSelectVehicle(v.id),
      })),
      ...actions.map((a) => ({
        kind: 'action',
        key: a.id,
        run: a.run,
      })),
    ];

    return { matchedVehicles, actions, flatItems };
  }, [query, vehicles, theme, onSelectTab, onToggleTheme, onExportCsv, onSimulateFault, onSelectVehicle]);

  const handleInputKeyDown = (e) => {
    const total = results.flatItems.length;
    if (total === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % total);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + total) % total);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = results.flatItems[activeIndex];
      if (target) {
        target.run();
        onClose();
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-surface-light dark:bg-surface-dark shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Jump to vehicle plate, driver, corridor, or action..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close command palette"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60dvh] overflow-y-auto p-2 space-y-3">
          {results.matchedVehicles.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Vehicles
              </div>
              {results.matchedVehicles.map((v, idx) => (
                <button
                  key={v.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelectVehicle(v.id);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs ${
                    activeIndex === idx
                      ? 'bg-slate-100 dark:bg-slate-800/80'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Truck className="h-4 w-4 text-slate-400" />
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {v.plate}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 truncate">
                      {v.model}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">{v.corridor}</span>
                </button>
              ))}
            </div>
          )}

          {results.actions.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Quick Actions
              </div>
              {results.actions.map((act, idx) => {
                const flatIdx = results.matchedVehicles.length + idx;
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    onMouseEnter={() => setActiveIndex(flatIdx)}
                    onClick={() => {
                      act.run();
                      onClose();
                    }}
                    className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 ${
                      activeIndex === flatIdx
                        ? 'bg-slate-100 dark:bg-slate-800/80'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <Icon className="h-4 w-4 text-slate-400" />
                    {act.label}
                  </button>
                );
              })}
            </div>
          )}

          {results.matchedVehicles.length === 0 && results.actions.length === 0 && (
            <div className="py-8 text-center text-xs text-slate-500">
              No matching vehicles or commands.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
