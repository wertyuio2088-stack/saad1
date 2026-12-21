import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CornerDownLeft, Search } from 'lucide-react';
import { NAV_GROUPS } from './AppNav.tsx';
import type { NavTabId } from '../data/siteHelp.ts';

interface Cmd {
  id: string;
  label: string;
  hint: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

export const CommandPalette: React.FC<{
  open: boolean;
  onClose: () => void;
  onNavigate: (id: NavTabId) => void;
  isEn: boolean;
  extra?: Array<{ id: string; label: string; hint: string; run: () => void }>;
}> = ({ open, onClose, onNavigate, isEn, extra = [] }) => {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const cmds: Cmd[] = useMemo(() => {
    const nav = NAV_GROUPS.flatMap((g) =>
      g.items.map((i) => ({
        id: i.id,
        label: isEn ? i.en : i.ar,
        hint: isEn ? i.hintEn : i.hintAr,
        group: isEn ? g.titleEn : g.titleAr,
        icon: i.icon,
        run: () => onNavigate(i.id),
      })),
    );
    const ex = extra.map((e) => ({ ...e, group: isEn ? 'Actions' : 'إجراءات سريعة', icon: CornerDownLeft }));
    return [...nav, ...ex];
  }, [isEn, onNavigate, extra]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? cmds.filter((c) => `${c.label} ${c.hint} ${c.group}`.toLowerCase().includes(s)) : cmds;
  }, [cmds, q]);

  useEffect(() => {
    if (open) {
      setQ('');
      setSel(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => setSel(0), [q]);

  const go = (c?: Cmd) => {
    if (!c) return;
    c.run();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[12vh]" role="dialog" aria-modal="true">
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            aria-label="close"
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1526] shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4">
              <Search className="h-4 w-4 shrink-0 text-sky-500 dark:text-sky-400" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') onClose();
                  else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSel((s) => Math.min(list.length - 1, s + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSel((s) => Math.max(0, s - 1));
                  } else if (e.key === 'Enter') go(list[sel]);
                }}
                placeholder={isEn ? 'Search tools, video, quotes, AI chat...' : 'ابحث عن استوديو الفيديو، عروض الأسعار، الدردشة...'}
                className="h-14 flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none"
              />
              <kbd className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-[11px] font-mono text-slate-400">
                Esc
              </kbd>
            </div>
            <ul className="max-h-80 overflow-y-auto p-2">
              {list.length === 0 && (
                <li className="p-8 text-center text-xs text-slate-400">
                  {isEn ? 'No matching studio tool' : 'لا توجد أداة مطابقة للبحث'}
                </li>
              )}
              {list.map((c, i) => {
                const Icon = c.icon;
                const active = i === sel;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setSel(i)}
                      onClick={() => go(c)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-start transition-colors cursor-pointer ${
                        active
                          ? 'bg-sky-500/15 text-slate-900 dark:text-white'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold">{c.label}</span>
                        <span className="block truncate text-[11px] text-slate-400 dark:text-slate-500">{c.hint}</span>
                      </span>
                      <span className="shrink-0 text-[11px] font-medium text-slate-400">{c.group}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
