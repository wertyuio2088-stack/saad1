import React, { useEffect, useMemo, useRef, useState } from 'react';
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

/** لوحة أوامر (Ctrl+K): انتقل لأي قسم بسرعة بالكتابة */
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
    const ex = extra.map((e) => ({ ...e, group: isEn ? 'Actions' : 'إجراءات', icon: CornerDownLeft }));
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

  if (!open) return null;
  const go = (c?: Cmd) => {
    if (!c) return;
    c.run();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[12vh]" role="dialog" aria-modal="true">
      <button type="button" aria-label="close" className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4">
          <Search className="w-4 h-4 text-slate-400" />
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
            placeholder={isEn ? 'Go to… (type to search)' : 'انتقل إلى... (اكتب للبحث)'}
            className="h-12 flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 outline-none"
          />
          <kbd className="rounded border border-slate-300 dark:border-slate-600 px-1.5 text-[10px] text-slate-400">Esc</kbd>
        </div>
        <ul className="max-h-80 overflow-y-auto p-2">
          {list.length === 0 && <li className="p-6 text-center text-xs text-slate-400">{isEn ? 'No results' : 'لا نتائج'}</li>}
          {list.map((c, i) => {
            const Icon = c.icon;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onMouseEnter={() => setSel(i)}
                  onClick={() => go(c)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start cursor-pointer ${i === sel ? 'bg-blue-50 dark:bg-blue-950/40' : ''}`}
                >
                  <Icon className="w-4 h-4 shrink-0 text-slate-500" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-slate-900 dark:text-slate-100">{c.label}</span>
                    <span className="block truncate text-[10px] text-slate-400">{c.hint}</span>
                  </span>
                  <span className="shrink-0 text-[10px] font-semibold text-slate-400">{c.group}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};
