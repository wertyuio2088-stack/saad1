import React from 'react';
import { Cpu, HardDrive, Monitor, Wifi, WifiOff } from 'lucide-react';
import type { NavTabId } from '../../data/siteHelp.ts';
import { getTabInfo } from '../../data/siteHelp.ts';
import type { SystemMetricsSnapshot } from './TitanInspector.tsx';

interface TitanStatusBarProps {
  activeTab: NavTabId;
  aiProvider: string;
  productsCount: number;
  quotesCount: number;
  metrics: SystemMetricsSnapshot | null;
  online: boolean;
  isEn: boolean;
  onClickMetrics: () => void;
  onClickAI: () => void;
}

export const TitanStatusBar: React.FC<TitanStatusBarProps> = ({
  activeTab,
  aiProvider,
  productsCount,
  quotesCount,
  metrics,
  online,
  isEn,
  onClickMetrics,
  onClickAI,
}) => {
  const tabMeta = getTabInfo(activeTab);
  const isDesktop = typeof window !== 'undefined' && Boolean(window.nexusDesktop?.isDesktop);

  return (
    <footer className="hidden lg:flex h-7 shrink-0 items-center justify-between gap-4 border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-100/90 dark:bg-[#06070b] px-3 text-[11px] text-slate-500 dark:text-slate-400 select-none">
      <div className="flex items-center gap-3 min-w-0">
        <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
          {tabMeta ? (isEn ? tabMeta.en : tabMeta.ar) : activeTab}
        </span>
        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
        <span className="tabular-nums whitespace-nowrap">
          {isEn ? `${productsCount} products` : `${productsCount} منتج`}
        </span>
        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
        <span className="tabular-nums whitespace-nowrap">
          {isEn ? `${quotesCount} quotes` : `${quotesCount} عرض سعر`}
        </span>
        {typeof metrics?.mediaCount === 'number' && (
          <>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap">
              <HardDrive className="h-3 w-3 text-violet-400" />
              {metrics.mediaCount} {isEn ? 'assets' : 'ملف'}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onClickAI}
          className="inline-flex items-center gap-1 hover:text-blue-500 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Cpu className="h-3 w-3 text-blue-400" />
          <span className="font-mono">{aiProvider}</span>
        </button>

        {typeof metrics?.procRssMb === 'number' && (
          <button
            type="button"
            onClick={onClickMetrics}
            className="font-mono tabular-nums hover:text-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            RAM {metrics.procRssMb} MB
          </button>
        )}

        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          {online ? <Wifi className="h-3 w-3 text-emerald-500" /> : <WifiOff className="h-3 w-3 text-rose-500" />}
          <span>{online ? (isEn ? 'Online' : 'متصل') : (isEn ? 'Offline' : 'غير متصل')}</span>
        </span>

        <span className="inline-flex items-center gap-1 whitespace-nowrap text-slate-400">
          <Monitor className="h-3 w-3" />
          <span>{isDesktop ? 'Desktop' : 'Web'}</span>
        </span>

        <span className="hidden xl:inline font-mono text-[10.5px] text-slate-500" dir="ltr">
          @6g.r
        </span>
      </div>
    </footer>
  );
};
