import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Clapperboard,
  Cpu,
  FileText,
  Film,
  Layers,
  Paintbrush,
  ScanLine,
  Send,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AutopilotCard } from './StorefrontExtras.tsx';
import { AI_PROVIDER_CATALOG } from '../data/providers.ts';
import { KEYED_PROVIDERS } from '../data/keyedProviders.ts';
import { NAV_GROUPS } from './AppNav.tsx';
import type { NavTabId } from '../data/siteHelp.ts';
import type { CustomerQuote, ProductItem, ScheduledPost } from '../types.ts';

interface Props {
  products: ProductItem[];
  quotes: CustomerQuote[];
  posts: ScheduledPost[];
  onNavigate: (id: NavTabId) => void;
  onSelectProduct: (id: string) => void;
  isEn: boolean;
}

const STUDIO_HERO_IMAGE = '/src/assets/images/studio_hero_backdrop_1797846784209.jpg';

const PIPELINE_STEPS: Array<{
  n: string;
  ar: string;
  en: string;
  subAr: string;
  subEn: string;
  tab: NavTabId;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { n: '01', ar: 'إضافة وتجهيز المنتج', en: 'Add Product', subAr: 'صورة ومواصفات ذكية', subEn: 'Photo & smart specs', tab: 'addproduct', icon: ScanLine },
  { n: '02', ar: 'خلفية بيضاء وتصميم', en: 'Image Studio', subAr: 'بوستر نظيف جاهز', subEn: 'Clean studio visual', tab: 'studio', icon: Paintbrush },
  { n: '03', ar: 'إنتاج فيديو إعلاني', en: 'Video Studio', subAr: 'صور + صوت + مونتاج 1080p', subEn: 'Scenes, voice & 1080p', tab: 'studiovideo', icon: Clapperboard },
  { n: '04', ar: 'عرض سعر أو نشر', en: 'Quote & Publish', subAr: 'تصدير PDF وجدولة سوشيال', subEn: 'PDF quote & scheduling', tab: 'quotes', icon: FileText },
];

export const HomeDashboard: React.FC<Props> = ({
  products,
  quotes,
  posts,
  onNavigate,
  onSelectProduct,
  isEn,
}) => {
  const ArrowIcon = isEn ? ArrowRight : ArrowLeft;
  const [commandText, setCommandText] = useState('');
  const keylessCount = useMemo(
    () =>
      AI_PROVIDER_CATALOG.filter((p) => p.group === 'cloud-free').length +
      KEYED_PROVIDERS.filter((p) => p.keyOptional).length,
    [],
  );

  const recentProducts = useMemo(() => products.slice(0, 4), [products]);
  const recentQuotes = useMemo(() => quotes.slice(0, 3), [quotes]);
  const scheduledPosts = useMemo(() => posts.filter((p) => p.status === 'scheduled').slice(0, 3), [posts]);

  const quickTools = useMemo(
    () => NAV_GROUPS.flatMap((g) => g.items).filter((i) => i.id !== 'home'),
    [],
  );

  const stats = [
    {
      label: isEn ? 'Video & Ad Catalog' : 'منتجات الكتالوج',
      value: products.length,
      unit: isEn ? 'items' : 'منتج',
      sub: isEn ? 'Ready for ads & quotes' : 'جاهزة للفيديو وعروض السعر',
      icon: Layers,
      accent: 'text-sky-600 dark:text-sky-400',
      tab: 'catalog' as NavTabId,
    },
    {
      label: isEn ? 'Customer Quotes' : 'عروض الأسعار',
      value: quotes.length,
      unit: isEn ? 'quotes' : 'عرض',
      sub: isEn ? 'Exportable PDF & images' : 'قابلة للتصدير والمشاركة',
      icon: FileText,
      accent: 'text-amber-600 dark:text-amber-400',
      tab: 'quotes' as NavTabId,
    },
    {
      label: isEn ? 'Scheduled Posts' : 'المنشورات المجدولة',
      value: posts.length,
      unit: isEn ? 'posts' : 'منشور',
      sub: isEn ? 'Facebook · TikTok · IG' : 'فيسبوك · تيك توك · إنستغرام',
      icon: Send,
      accent: 'text-emerald-600 dark:text-emerald-400',
      tab: 'publish' as NavTabId,
    },
    {
      label: isEn ? 'Keyless AI Engines' : 'محركات ذكاء بدون مفتاح',
      value: AI_PROVIDER_CATALOG.length,
      unit: isEn ? 'engines' : 'محرك',
      sub: isEn ? `${keylessCount}+ instant cloud chat` : 'تعمل فوراً للدردشة والسكريبت',
      icon: Cpu,
      accent: 'text-indigo-600 dark:text-indigo-400',
      tab: 'ai' as NavTabId,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Cinematic Production Studio Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/70 dark:border-slate-800/90 bg-[#0A101D] shadow-2xl shadow-black/20">
        <img
          src={STUDIO_HERO_IMAGE}
          alt={isEn ? 'Janat Al-Hareth Video Production Studio' : 'استوديو إنتاج الفيديو لشركة جنة الحارث'}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-80"
        />
        <div
          className={`absolute inset-0 ${
            isEn
              ? 'bg-gradient-to-r from-[#070B14]/95 via-[#070B14]/82 to-[#070B14]/25'
              : 'bg-gradient-to-l from-[#070B14]/95 via-[#070B14]/82 to-[#070B14]/25'
          }`}
        />
        <div className="relative z-10 flex min-h-[280px] flex-col justify-center p-6 sm:p-9 lg:p-11">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl space-y-4"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-sky-300">
              <span>{isEn ? 'Janat Al-Hareth Studio' : 'استوديو جنة الحارث'}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-300">
                {isEn ? 'Video Production, Ads & Quotations' : 'إنتاج الفيديو والإعلانات وعروض الأسعار'}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight text-white text-balance">
              {isEn
                ? 'Produce high-impact ad videos, clean visuals, and client quotes in minutes.'
                : 'اصنع فيديو إعلانياً سينمائياً، تصاميم منتجات، وعروض أسعار احترافية بدقائق.'}
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-slate-300">
              {isEn
                ? 'Write an idea or pick a pump from your catalog. Multiple keyless AI models draft the script, voice-over, visuals, and ready-to-share offer instantly.'
                : 'اختر منتجاً أو اكتب فكرتك، ومحركات الذكاء المجانية بدون مفتاح تبني السيناريو والتعليق الصوتي والمونتاج وعرض السعر مباشرة.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('studiovideo')}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Clapperboard className="h-4 w-4" />
                <span>{isEn ? 'Open Video Studio' : 'ابدأ إنتاج فيديو'}</span>
                <ArrowIcon className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('quotes')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur-md hover:bg-white/18 active:scale-[0.98] transition-all cursor-pointer"
              >
                <FileText className="h-4 w-4 text-sky-300" />
                <span>{isEn ? 'Create Quote' : 'إنشاء عرض سعر'}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="inline-flex items-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/15 px-4 py-3 text-sm font-bold text-sky-200 backdrop-blur-md hover:bg-sky-500/25 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Bot className="h-4 w-4" />
                <span>{isEn ? 'AI Chat' : 'الدردشة الذكية'}</span>
              </button>
            </div>

            {/* AI Command Center Quick Bar */}
            <div className="pt-2">
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-[#070B14]/70 p-2 backdrop-blur-xl">
                <input
                  type="text"
                  value={commandText}
                  onChange={(e) => setCommandText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && commandText.trim()) {
                      try {
                        localStorage.setItem('jhc_pending_prompt', commandText.trim());
                      } catch {
                        // ignore
                      }
                      onNavigate('assistant');
                    }
                  }}
                  placeholder={
                    isEn
                      ? 'Command Center: write an ad idea, video hook, or quote request...'
                      : 'مركز الأوامر الذكي: اكتب فكرة إعلان، سيناريو فيديو، أو سؤال عن مضخة...'
                  }
                  className="min-w-[220px] flex-1 bg-transparent px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (commandText.trim()) {
                      try {
                        localStorage.setItem('jhc_pending_prompt', commandText.trim());
                      } catch {
                        // ignore
                      }
                    }
                    onNavigate('assistant');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer shrink-0"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Run in AI Chat' : 'نفّذ بالدردشة'}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Premium 4-Column KPI Strip */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.label}
              type="button"
              onClick={() => onNavigate(s.tab)}
              className="studio-card studio-card-hover group flex flex-col justify-between p-4 sm:p-5 text-start cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{s.label}</span>
                <Icon className={`h-4 w-4 shrink-0 ${s.accent} transition-transform group-hover:scale-110`} />
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {s.value}
                </span>
                <span className="text-xs font-medium text-slate-400 dark:text-slate-500">{s.unit}</span>
              </div>
              <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">{s.sub}</div>
            </button>
          );
        })}
      </section>

      {/* 4-Step Creative Production Pipeline */}
      <section className="studio-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              {isEn ? 'Production Workflow' : 'مسار العمل من الفكرة إلى الإعلان'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEn ? 'Jump directly to any stage of your ad or quote pipeline.' : 'انتقل مباشرة لأي خطوة لتجهيز إعلانك أو عرض السعر.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('idea')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isEn ? 'Open Ad Factory' : 'افتح مصنع الإعلانات'}</span>
          </button>
        </div>

        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <li key={step.n}>
                <button
                  type="button"
                  onClick={() => onNavigate(step.tab)}
                  className="group flex h-full w-full items-center gap-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800/90 bg-slate-50/70 dark:bg-[#0F172A]/60 p-3.5 text-start hover:border-sky-400/50 hover:bg-white dark:hover:bg-[#131E36] transition-all cursor-pointer"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-sky-400 group-hover:bg-sky-500/15 group-hover:text-sky-500 transition-colors">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[10px] font-semibold text-slate-400 dark:text-slate-500">{step.n}</div>
                    <div className="truncate text-xs font-extrabold text-slate-900 dark:text-slate-100">
                      {isEn ? step.en : step.ar}
                    </div>
                    <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {isEn ? step.subEn : step.subAr}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Recent Projects & Activity Split */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="studio-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                {isEn ? 'Recent Studio Projects' : 'أحدث المنتجات الجاهزة للإنتاج'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn ? 'Pick any item to launch video production or a quote.' : 'اختر أي منتج لبدء فيديو إعلاني أو تجهيز عرض سعر فوراً.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('catalog')}
              className="text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer shrink-0"
            >
              {isEn ? 'View catalog' : 'كل الكتالوج'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {recentProducts.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/60 dark:bg-[#0F172A]/60 p-3 hover:border-sky-400/40 transition-colors"
              >
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200/70 dark:border-slate-700/70 bg-white dark:bg-slate-900">
                  <img
                    src={p.processedImageUrl || p.imageUrl}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="truncate text-xs font-extrabold text-slate-900 dark:text-slate-100">{p.name}</div>
                  <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {p.origin} · {p.powerHp} · {p.category}
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProduct(p.id);
                        onNavigate('studiovideo');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-400/90 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
                    >
                      <Film className="h-3 w-3" />
                      {isEn ? 'Video' : 'فيديو'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProduct(p.id);
                        onNavigate('quotes');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-sky-400/60 cursor-pointer"
                    >
                      <FileText className="h-3 w-3" />
                      {isEn ? 'Quote' : 'سعر'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Widget: Keyless AI & Activity Snapshot */}
        <div className="studio-card flex flex-col justify-between p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-500" />
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                {isEn ? 'Instant Keyless AI' : 'ذكاء جاهز بدون مفتاح'}
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {isEn
                ? 'LLM7, Pollinations GPT/DeepSeek/Qwen bridges, and local engine work out of the box with zero API setup.'
                : 'بوابات LLM7 وPollinations والمحرك المدمج تشتغل مباشرة للدردشة، كتابة الإعلانات، وتوليد سيناريوهات الفيديو بدون تسجيل.'}
            </p>

            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80 rounded-xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#0F172A]/60">
              <div className="flex items-center justify-between px-3 py-2.5 text-xs">
                <span className="text-slate-600 dark:text-slate-300">{isEn ? 'Saved Quotes' : 'آخر عروض الأسعار'}</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{recentQuotes.length}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2.5 text-xs">
                <span className="text-slate-600 dark:text-slate-300">{isEn ? 'Queued Posts' : 'منشورات بالانتظار'}</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{scheduledPosts.length}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2.5 text-xs">
                <span className="text-slate-600 dark:text-slate-300">{isEn ? 'Active Providers' : 'إجمالي المحركات'}</span>
                <span className="font-mono font-bold tabular-nums text-sky-600 dark:text-sky-400">{AI_PROVIDER_CATALOG.length}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="w-full rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
            >
              {isEn ? 'Open AI Chat Studio' : 'افتح الدردشة الذكية الآن'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('windows')}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isEn ? 'Windows Run Scripts & Guide' : 'ملفات وطريقة التشغيل على ويندوز'}
            </button>
          </div>
        </div>
      </section>

      {/* Autopilot Card */}
      <AutopilotCard />

      {/* All Studio Tools Grid */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
          {isEn ? 'All Studio Tools' : 'جميع أدوات الاستوديو'}
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onNavigate(tool.id)}
                className="studio-card studio-card-hover group flex flex-col items-start gap-2.5 p-4 text-start cursor-pointer"
              >
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                    tool.featured
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 group-hover:bg-amber-500/25'
                      : 'bg-sky-500/12 text-sky-600 dark:text-sky-400 group-hover:bg-sky-500/20'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 w-full">
                  <div className="truncate text-xs font-extrabold text-slate-900 dark:text-slate-100">
                    {isEn ? tool.en : tool.ar}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {isEn ? tool.hintEn : tool.hintAr}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
