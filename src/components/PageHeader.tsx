import React from 'react';
import { NAV_GROUPS } from './AppNav.tsx';
import type { NavTabId } from '../data/siteHelp.ts';

const ALL = NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g })));

/** ترويسة موحّدة لكل تبويب: المسار + العنوان + وصف قصير (مثل لوحات المواقع العالمية) */
export const PageHeader: React.FC<{ tab: NavTabId; isEn: boolean; actions?: React.ReactNode }> = ({ tab, isEn, actions }) => {
  const item = ALL.find((i) => i.id === tab);
  if (!item || tab === 'home') return null;
  const Icon = item.icon;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-700/10 dark:bg-blue-500/15">
          <Icon className="w-6 h-6 text-blue-700 dark:text-blue-400" />
        </div>
        <div>
          <div className="text-[11px] font-bold text-slate-400 dark:text-slate-500">{isEn ? item.group.titleEn : item.group.titleAr}</div>
          <h1 className="text-lg font-extrabold leading-tight text-slate-900 dark:text-white">{isEn ? item.en : item.ar}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{isEn ? item.hintEn : item.hintAr}</p>
        </div>
      </div>
      {actions}
    </div>
  );
};
