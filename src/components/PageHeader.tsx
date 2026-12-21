import React from 'react';
import { NAV_GROUPS } from './AppNav.tsx';
import type { NavTabId } from '../data/siteHelp.ts';

const ALL = NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g })));

export const PageHeader: React.FC<{ tab: NavTabId; isEn: boolean; actions?: React.ReactNode }> = ({
  tab,
  isEn,
  actions,
}) => {
  const item = ALL.find((i) => i.id === tab);
  if (!item || tab === 'home') return null;
  const Icon = item.icon;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800/80 pb-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/25 bg-gradient-to-br from-blue-500/15 to-violet-500/15 text-blue-600 dark:text-cyan-400">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
            <span>SAAD NEXUS TITAN</span>
            <span aria-hidden="true">/</span>
            <span>{isEn ? item.group.titleEn : item.group.titleAr}</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-2">
            <h1 className="truncate font-display text-lg font-extrabold leading-tight text-slate-900 dark:text-white">
              {isEn ? item.en : item.ar}
            </h1>
            <span className="hidden sm:inline truncate text-xs text-slate-500 dark:text-slate-400">
              {isEn ? item.hintEn : item.hintAr}
            </span>
          </div>
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
};
