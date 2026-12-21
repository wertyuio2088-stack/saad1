import React, { useState } from 'react';
import { Pin, PinOff, Plus, X } from 'lucide-react';
import type { NavTabId } from '../../data/siteHelp.ts';

export interface WorkspaceTab {
  id: NavTabId;
  pinned?: boolean;
}

interface TabMeta {
  id: NavTabId;
  ar: string;
  en: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface TitanTabBarProps {
  tabs: WorkspaceTab[];
  activeTab: NavTabId;
  allMeta: TabMeta[];
  isEn: boolean;
  onActivate: (id: NavTabId) => void;
  onClose: (id: NavTabId) => void;
  onTogglePin: (id: NavTabId) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onOpenPicker: () => void;
}

export const TitanTabBar: React.FC<TitanTabBarProps> = ({
  tabs,
  activeTab,
  allMeta,
  isEn,
  onActivate,
  onClose,
  onTogglePin,
  onReorder,
  onOpenPicker,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  return (
    <div className="hidden md:flex h-9 items-center border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-100/80 dark:bg-[#080a10] px-2 gap-1 overflow-x-auto no-scrollbar select-none">
      {tabs.map((tab, idx) => {
        const meta = allMeta.find((m) => m.id === tab.id);
        if (!meta) return null;
        const Icon = meta.icon;
        const isActive = activeTab === tab.id;
        return (
          <div
            key={tab.id}
            draggable
            onDragStart={() => setDragIdx(idx)}
            onDragOver={(e) => {
              e.preventDefault();
              setOverIdx(idx);
            }}
            onDragLeave={() => setOverIdx(null)}
            onDrop={(e) => {
              e.preventDefault();
              if (dragIdx !== null && dragIdx !== idx) onReorder(dragIdx, idx);
              setDragIdx(null);
              setOverIdx(null);
            }}
            onDragEnd={() => {
              setDragIdx(null);
              setOverIdx(null);
            }}
            onClick={() => onActivate(tab.id)}
            role="tab"
            aria-selected={isActive}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onActivate(tab.id);
              }
            }}
            className={`group relative flex h-7 shrink-0 items-center gap-1.5 rounded-t-md border px-2.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
              isActive
                ? 'border-slate-200 dark:border-slate-700/80 border-b-transparent bg-white dark:bg-[#0b0d14] text-slate-900 dark:text-white'
                : 'border-transparent bg-transparent text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-900/70 hover:text-slate-800 dark:hover:text-slate-200'
            } ${overIdx === idx && dragIdx !== idx ? 'ring-1 ring-blue-500' : ''}`}
          >
            {isActive && (
              <span className="absolute inset-x-1 top-0 h-[2px] rounded-full bg-gradient-to-r from-blue-500 via-violet-500 to-cyan-400" />
            )}
            <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-blue-500' : 'text-slate-400'}`} />
            <span className="whitespace-nowrap max-w-[130px] truncate">
              {isEn ? meta.en : meta.ar}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin(tab.id);
              }}
              title={tab.pinned ? (isEn ? 'Unpin tab' : 'إلغاء تثبيت التبويب') : isEn ? 'Pin tab' : 'تثبيت التبويب'}
              aria-label="Pin tab"
              className={`rounded p-0.5 transition-opacity cursor-pointer ${
                tab.pinned
                  ? 'text-blue-500 opacity-100'
                  : 'text-slate-400 opacity-0 group-hover:opacity-100 hover:text-blue-500'
              }`}
            >
              {tab.pinned ? <Pin className="h-3 w-3" /> : <PinOff className="h-3 w-3" />}
            </button>
            {!tab.pinned && tabs.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose(tab.id);
                }}
                title={isEn ? 'Close tab' : 'إغلاق التبويب'}
                aria-label="Close tab"
                className="rounded p-0.5 text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-rose-500 cursor-pointer transition-opacity"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={onOpenPicker}
        title={isEn ? 'Open new studio tab (Ctrl+K)' : 'فتح تبويب جديد (Ctrl+K)'}
        aria-label="Open new tab"
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-blue-500 cursor-pointer ms-1"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
