import React from 'react';
import { NAV_ITEMS } from './Sidebar';

export default function BottomNav({ activeTab, onSelectTab, openAlertCount }) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 lg:hidden border-t border-slate-200 dark:border-slate-800/90 bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur pb-safe"
    >
      <div className="grid grid-cols-4 h-14 max-w-lg mx-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-slate-900 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <span className="relative">
                <Icon className="h-5 w-5" />
                {item.id === 'alerts' && openAlertCount > 0 && (
                  <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[9px] font-semibold text-white">
                    {openAlertCount}
                  </span>
                )}
              </span>
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
