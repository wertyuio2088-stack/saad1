import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Bell, CheckCircle2, FileText, Info, Send, Sparkles, X } from 'lucide-react';
import type { NavTabId } from '../../data/siteHelp.ts';
import type { CustomerQuote, ScheduledPost } from '../../types.ts';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  kind: ToastKind;
}

interface ToastContextValue {
  notify: (title: string, opts?: { description?: string; kind?: ToastKind }) => void;
}

const ToastContext = createContext<ToastContextValue>({
  notify: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const notify = useCallback((title: string, opts?: { description?: string; kind?: ToastKind }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const kind = opts?.kind || 'info';
    setItems((prev) => [...prev.slice(-3), { id, title, description: opts?.description, kind }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((x) => x.id !== id));
    }, 4200);
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 end-4 z-[80] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 lg:bottom-5"
      >
        <AnimatePresence>
          {items.map((item) => {
            const Icon = item.kind === 'success' ? CheckCircle2 : item.kind === 'error' ? AlertCircle : Info;
            const iconColor =
              item.kind === 'success'
                ? 'text-emerald-500 dark:text-emerald-400'
                : item.kind === 'error'
                  ? 'text-rose-500 dark:text-rose-400'
                  : 'text-sky-500 dark:text-sky-400';
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/95 dark:bg-[#0E1629]/95 p-3.5 shadow-xl backdrop-blur-xl"
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{item.title}</div>
                  {item.description && (
                    <div className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      {item.description}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="إغلاق التنبيه"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export const StudioSkeletonDashboard: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="جاري التحميل">
    <div className="studio-skeleton h-64 w-full rounded-2xl border border-slate-200/60 dark:border-slate-800/70" />
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="studio-skeleton h-28 rounded-2xl border border-slate-200/60 dark:border-slate-800/70" />
      ))}
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="studio-skeleton h-52 rounded-2xl lg:col-span-2 border border-slate-200/60 dark:border-slate-800/70" />
      <div className="studio-skeleton h-52 rounded-2xl border border-slate-200/60 dark:border-slate-800/70" />
    </div>
  </div>
);

interface NotificationCenterProps {
  quotes: CustomerQuote[];
  posts: ScheduledPost[];
  keylessCount: number;
  isEn: boolean;
  onNavigate: (tab: NavTabId) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  quotes,
  posts,
  keylessCount,
  isEn,
  onNavigate,
}) => {
  const [open, setOpen] = useState(false);
  const [seenCount, setSeenCount] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  const scheduledPosts = posts.filter((p) => p.status === 'scheduled');
  const totalAlerts = quotes.length + scheduledPosts.length;
  const unread = Math.max(0, totalAlerts - seenCount);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const toggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) setSeenCount(totalAlerts);
      return next;
    });
  };

  const items: Array<{ id: string; icon: React.ComponentType<{ className?: string }>; title: string; sub: string; tab: NavTabId }> = [
    ...scheduledPosts.slice(0, 3).map((p) => ({
      id: `post-${p.id}`,
      icon: Send,
      title: isEn ? `Scheduled: ${p.productName}` : `منشور مجدول: ${p.productName}`,
      sub: (p.caption || '').slice(0, 52) || (isEn ? 'Ready to publish' : 'جاهز للنشر التلقائي'),
      tab: 'publish' as NavTabId,
    })),
    ...quotes.slice(0, 3).map((q) => {
      const subtotal = q.items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
      const total = Math.max(0, subtotal - (q.discount || 0) + (q.deliveryFee || 0));
      return {
        id: `quote-${q.id}`,
        icon: FileText,
        title: isEn ? `Quote: ${q.customerName}` : `عرض سعر: ${q.customerName}`,
        sub: `${q.quoteNumber} · ${total.toLocaleString()} ${q.currency}`,
        tab: 'quotes' as NavTabId,
      };
    }),
    {
      id: 'ai-ready',
      icon: Sparkles,
      title: isEn ? `${keylessCount}+ Keyless AI Engines Ready` : `${keylessCount}+ محرك ذكاء بدون مفتاح جاهز`,
      sub: isEn ? 'Chat, scripts & ads work immediately' : 'الدردشة وسيناريو الفيديو والإعلانات تعمل فوراً',
      tab: 'ai',
    },
  ];

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={toggle}
        aria-label={isEn ? 'Notifications' : 'التنبيهات'}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 hover:border-sky-400/50 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-slate-950 tabular-nums">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute end-0 top-11 z-50 w-80 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1526] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3">
              <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                {isEn ? 'Studio Activity' : 'نشاط الاستوديو'}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                {totalAlerts} {isEn ? 'updates' : 'عنصر'}
              </span>
            </div>
            <ul className="max-h-72 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-y-auto">
              {items.map((it) => {
                const Icon = it.icon;
                return (
                  <li key={it.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onNavigate(it.tab);
                      }}
                      className="flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                    >
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-400">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">{it.title}</div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{it.sub}</div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
