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
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800/80 pb-4">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400">
          <Icon className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            <span>{isEn ? 'Studio' : 'الاستوديو'}</span>
            <span aria-hidden="true">/</span>
            <span>{isEn ? item.group.titleEn : item.group.titleAr}</span>
          </div>
          <h1 className="truncate font-display text-xl font-extrabold leading-tight text-slate-900 dark:text-white">
            {isEn ? item.en : item.ar}
          </h1>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {isEn ? item.hintEn : item.hintAr}
          </p>
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
};
