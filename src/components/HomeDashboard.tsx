import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Circle, Copy, Cpu, Rocket, Sparkles, Zap } from 'lucide-react';
import { AutopilotCard } from './StorefrontExtras.tsx';
import { KEY_PAGE_PROVIDERS } from '../data/keyedProviders.ts';
import { AI_PROVIDER_CATALOG } from '../data/providers.ts';
import { NAV_GROUPS } from './AppNav.tsx';
import type { NavTabId } from '../data/siteHelp.ts';

interface Props {
  onNavigate: (id: NavTabId) => void;
  isEn: boolean;
}

const FLOW: Array<{ n: number; ar: string; en: string; tab: NavTabId }> = [
  { n: 1, ar: 'أضف منتجك بصورة ومواصفات', en: 'Add a product', tab: 'addproduct' },
  { n: 2, ar: 'أنتج فيديو احترافي', en: 'Make a video', tab: 'studiovideo' },
  { n: 3, ar: 'انشر على السوشيال', en: 'Publish', tab: 'publish' },
  { n: 4, ar: 'استقبل طلبات الزبائن', en: 'Receive requests', tab: 'storefront' },
];


const MANUAL_KEY = 'jh-onboarding-v1';

const GettingStarted: React.FC<{ onNavigate: (id: NavTabId) => void; isEn: boolean }> = ({ onNavigate, isEn }) => {
  const [auto, setAuto] = useState<Record<string, boolean>>({});
  const [manual, setManual] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(MANUAL_KEY) || '{}');
    } catch {
      return {};
    }
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/doctor')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j) return;
        const st = (id: string) => (j.checks as Array<{ id: string; status: string }>).find((c) => c.id === id)?.status === 'ok';
        setAuto({ keys: st('keys'), security: st('security'), social: st('social'), backups: st('backups') });
      })
      .catch(() => {});
  }, []);

  const mark = (id: string) => {
    const next = { ...manual, [id]: !manual[id] };
    setManual(next);
    try {
      localStorage.setItem(MANUAL_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const items: Array<{ id: string; ar: string; en: string; tab?: NavTabId; done: boolean; manual?: boolean }> = [
    { id: 'keys', ar: 'أضف مفتاح مزود ذكاء مجاني (Gemini أو Groq) لسرعة أعلى', en: 'Add a free AI key', tab: 'ai', done: Boolean(auto.keys) },
    { id: 'security', ar: 'فعّل كلمة مرور الأدمن (APP_PASSWORD) قبل النشر على الإنترنت', en: 'Set an admin password', tab: 'doctor', done: Boolean(auto.security) },
    { id: 'video', ar: 'أنتج أول فيديو احترافي', en: 'Make your first video', tab: 'studiovideo', done: Boolean(manual.video), manual: true },
    { id: 'storefront', ar: 'اضبط واجهة الزبائن وإشعار تلغرام', en: 'Set up the storefront & Telegram', tab: 'storefront', done: Boolean(manual.storefront), manual: true },
    { id: 'social', ar: 'اربط حسابات السوشيال للنشر التلقائي', en: 'Connect social accounts', tab: 'publish', done: Boolean(auto.social) },
    { id: 'backups', ar: 'خذ نسخة احتياطية أولى', en: 'Take a first backup', tab: 'doctor', done: Boolean(auto.backups) },
  ];
  const doneCount = items.filter((i) => i.done).length;
  if (doneCount === items.length) return null;

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-slate-100">
          <Rocket className="w-4 h-4 text-blue-700" /> {isEn ? 'Getting started' : 'ابدأ من هنا'}
          <span className="rounded-full bg-blue-100 dark:bg-blue-900/40 px-2 py-0.5 text-[10px] font-bold text-blue-800 dark:text-blue-300 tabular-nums">
            {doneCount}/{items.length}
          </span>
        </h3>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(`${window.location.origin}/`).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            });
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> {copied ? (isEn ? 'Copied' : 'تم النسخ') : isEn ? 'Copy customer link' : 'انسخ رابط الزبائن'}
        </button>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${(doneCount / items.length) * 100}%` }} />
      </div>
      <ul className="mt-3 grid grid-cols-1 gap-1.5 md:grid-cols-2">
        {items.map((it) => (
          <li key={it.id} className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2">
            <button
              type="button"
              onClick={() => it.manual && mark(it.id)}
              className={it.manual ? 'cursor-pointer' : 'cursor-default'}
              aria-label="status"
            >
              {it.done ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600" />}
            </button>
            <span className={`flex-1 text-[11px] font-semibold leading-snug ${it.done ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-100'}`}>
              {isEn ? it.en : it.ar}
            </span>
            {it.tab && !it.done && (
              <button type="button" onClick={() => onNavigate(it.tab!)} className="shrink-0 rounded-lg bg-blue-700 hover:bg-blue-800 px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer">
                {isEn ? 'Go' : 'افتح'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

export const HomeDashboard: React.FC<Props> = ({ onNavigate, isEn }) => {
  const [keysReady, setKeysReady] = useState<number | null>(null);

  useEffect(() => {
    fetch('/api/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((st) => {
        const pk: Record<string, boolean> | undefined = st?.aiConfig?.customAi?.providerKeys;
        if (pk) setKeysReady(KEY_PAGE_PROVIDERS.filter((p) => !p.keyOptional && pk[p.id]).length);
      })
      .catch(() => {});
  }, []);

  const quick = NAV_GROUPS.flatMap((g) => g.items).filter((i) => i.id !== 'home');

  return (
    <div className="space-y-6">
      {/* بطل: فيديو من فكرة */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-800 via-indigo-800 to-slate-900 p-5 sm:p-7 text-white shadow-lg">
        <div className="pointer-events-none absolute -top-16 -start-16 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold">
              <Sparkles className="w-3.5 h-3.5" /> {isEn ? 'New: Pro video pipeline' : 'جديد: خط إنتاج الفيديو الاحترافي'}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold leading-snug text-balance">
              {isEn ? 'From a product, offer or idea to a full video — free.' : 'من منتج أو عرض أو فكرة إلى فيديو كامل بصور وصوت وموسيقى — مجاناً.'}
            </h2>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              {isEn
                ? 'Write an idea. AI writes the script, draws an image for every scene, records the voice-over and renders a 1080p MP4.'
                : 'تكتب الفكرة، والذكاء يكتب السيناريو، يرسم صورة لكل مشهد، يسجّل التعليق الصوتي ويطلّع لك MP4 بجودة 1080p.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('studiovideo')}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 px-5 py-3 text-sm font-extrabold text-slate-900 shadow-md cursor-pointer shrink-0"
          >
            {isEn ? 'Start now' : 'افتح استوديو الفيديو'} <ArrowLeft className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
          </button>
        </div>
      </section>

      <GettingStarted onNavigate={onNavigate} isEn={isEn} />

      {/* مسار العمل */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
        <h3 className="mb-3 text-xs font-extrabold text-slate-900 dark:text-slate-100">{isEn ? 'Workflow' : 'مسار العمل من الفكرة للنشر'}</h3>
        <ol className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          {FLOW.map((s) => (
            <li key={s.n}>
              <button
                type="button"
                onClick={() => onNavigate(s.tab)}
                className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5 text-start hover:border-blue-400 transition-colors cursor-pointer"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-700 text-[11px] font-extrabold text-white">{s.n}</span>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">{isEn ? s.en : s.ar}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      {/* حالة الذكاء الاصطناعي */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <Cpu className="w-4 h-4 text-blue-700 dark:text-blue-400" /> {isEn ? 'Free AI providers' : 'مزودو الذكاء المجانيين'}
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">{AI_PROVIDER_CATALOG.length}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{isEn ? 'Auto Cascade switches between them' : 'والتبديل التلقائي ينتقل بينهم'}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {isEn ? 'Keys added' : 'مفاتيح مضافة'}
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
            {keysReady === null ? '—' : keysReady}
            <span className="text-sm font-bold text-slate-400"> / {KEY_PAGE_PROVIDERS.filter((p) => !p.keyOptional).length}</span>
          </div>
          <button type="button" onClick={() => onNavigate('ai')} className="text-[11px] font-bold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer">
            {isEn ? 'Add keys' : 'أضف مفاتيح'}
          </button>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <Zap className="w-4 h-4 text-amber-500" /> {isEn ? 'Works with no keys' : 'يشتغل بدون مفاتيح'}
          </div>
          <div className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {isEn ? 'Pollinations + built-in engine work out of the box.' : 'Pollinations والمحرك المدمج يشتغلون من أول مرة، والمفاتيح فقط لسرعة أعلى.'}
          </div>
        </div>
      </section>

      <AutopilotCard />

      {/* كل الأقسام */}
      <section>
        <h3 className="mb-2 text-xs font-extrabold text-slate-900 dark:text-slate-100">{isEn ? 'All sections' : 'كل الأقسام'}</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {quick.map((i) => {
            const Icon = i.icon;
            return (
              <button
                key={i.id}
                type="button"
                onClick={() => onNavigate(i.id)}
                className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-start transition-all hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                  i.featured
                    ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <Icon className={`w-5 h-5 ${i.featured ? 'text-amber-600' : 'text-blue-700 dark:text-blue-400'}`} />
                <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{isEn ? i.en : i.ar}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{isEn ? i.hintEn : i.hintAr}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
