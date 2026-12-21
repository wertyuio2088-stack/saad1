import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Clapperboard,
  FileText,
  Film,
  LayoutTemplate,
  Mic,
  PenTool,
  Plus,
  Send,
  Sparkles,
  Waves,
} from 'lucide-react';
import { AutopilotCard } from './StorefrontExtras.tsx';
import { AI_PROVIDER_CATALOG } from '../data/providers.ts';
import { NAV_GROUPS } from './AppNav.tsx';
import type { NavTabId } from '../data/siteHelp.ts';
import type { CustomerQuote, ProductItem, ScheduledPost } from '../types.ts';

interface Props {
  products: ProductItem[];
  quotes: CustomerQuote[];
  posts: ScheduledPost[];
  favorites: NavTabId[];
  onNavigate: (id: NavTabId) => void;
  onSelectProduct: (id: string) => void;
  isEn: boolean;
}

const STUDIO_HERO_IMAGE = '/src/assets/images/studio_hero_backdrop_1797846784209.jpg';

const CREATIVE_TEMPLATES: Array<{
  titleAr: string;
  titleEn: string;
  subAr: string;
  subEn: string;
  tab: NavTabId;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
}> = [
  { titleAr: 'فيديو إعلاني للمنتج', titleEn: 'Product Commercial', subAr: 'مشاهد + تعليق صوتي + MP4', subEn: 'Scenes, voice & MP4', tab: 'studiovideo', icon: Clapperboard, tone: 'text-blue-400' },
  { titleAr: 'بوستر سوشيال 1:1 / 9:16', titleEn: 'Social Poster & Banner', subAr: 'تصميم فوري بدقة PNG', subEn: 'Instant PNG layout', tab: 'designstudio', icon: LayoutTemplate, tone: 'text-violet-400' },
  { titleAr: 'تعليق صوتي عربي', titleEn: 'Arabic Voiceover', subAr: 'TTS + موجة صوتية Waveform', subEn: 'TTS & waveform editor', tab: 'audiolab', icon: Mic, tone: 'text-cyan-400' },
  { titleAr: 'سيناريو إعلان 30 ثانية', titleEn: '30s Ad Script', subAr: 'عراقي / فصحى / إنجليزي', subEn: 'Multi-dialect AI writer', tab: 'scriptlab', icon: PenTool, tone: 'text-emerald-400' },
  { titleAr: 'كشف شعار متحرك', titleEn: 'Logo Reveal Motion', subAr: 'تايبوغرافي وتصدير WebM', subEn: 'Kinetic canvas to WebM', tab: 'motionlab', icon: Waves, tone: 'text-indigo-400' },
  { titleAr: 'عرض سعر PDF رسمي', titleEn: 'Official PDF Quote', subAr: 'دولار ودينار + واتساب', subEn: 'USD/IQD & WhatsApp', tab: 'quotes', icon: FileText, tone: 'text-amber-400' },
];

export const HomeDashboard: React.FC<Props> = ({
  products,
  quotes,
  posts,
  favorites,
  onNavigate,
  onSelectProduct,
  isEn,
}) => {
  const ArrowIcon = isEn ? ArrowRight : ArrowLeft;
  const [commandText, setCommandText] = useState('');

  const recentProducts = useMemo(() => products.slice(0, 6), [products]);
  const scheduledPosts = useMemo(() => posts.filter((p) => p.status === 'scheduled').length, [posts]);
  const allTools = useMemo(() => NAV_GROUPS.flatMap((g) => g.items).filter((i) => i.id !== 'home'), []);
  const favoriteTools = useMemo(
    () => favorites.map((id) => allTools.find((t) => t.id === id)).filter(Boolean),
    [favorites, allTools],
  );

  const launchCommand = () => {
    if (commandText.trim()) {
      try {
        localStorage.setItem('jhc_pending_prompt', commandText.trim());
      } catch {
        // ignore
      }
    }
    onNavigate('assistant');
  };

  return (
    <div className="space-y-5">
      {/* TITAN Welcome Workspace Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/70 dark:border-slate-800/90 bg-[#06080f]">
        <img
          src={STUDIO_HERO_IMAGE}
          alt="SAAD NEXUS TITAN Creative Studio"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
        />
        <div
          className={`absolute inset-0 ${
            isEn
              ? 'bg-gradient-to-r from-[#06070b]/98 via-[#06070b]/86 to-[#06070b]/40'
              : 'bg-gradient-to-l from-[#06070b]/98 via-[#06070b]/86 to-[#06070b]/40'
          }`}
        />

        <div className="relative z-10 p-6 sm:p-8 lg:p-10 space-y-5 max-w-3xl">
          <div className="flex items-center gap-2.5 text-xs text-slate-300">
            <img src="/nexus-icon.png" alt="TITAN" className="h-6 w-6 rounded-md border border-blue-500/35 object-cover" />
            <span className="font-semibold text-white">SAAD NEXUS TITAN</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">
              {isEn ? 'Creative Intelligence Workstation' : 'محطة الإنتاج الإبداعي والذكاء الاصطناعي'}
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight text-white text-balance">
            {isEn
              ? 'One desktop studio for video, audio, design, scripts, and commercial quotes.'
              : 'مساحة عمل إبداعية موحّدة للفيديو، الصوت، التصميم، السيناريو، وعروض الأسعار.'}
          </h1>

          {/* AI Command Center Input */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-[#080a12]/80 p-1.5 backdrop-blur-xl">
            <input
              type="text"
              value={commandText}
              onChange={(e) => setCommandText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && launchCommand()}
              placeholder={
                isEn
                  ? 'Ask NEXUS AI: write an ad script, plan a video, or compare pumps...'
                  : 'أمر سريع إلى NEXUS AI: اكتب فكرة إعلان، سيناريو فيديو، أو سؤالاً تقنياً...'
              }
              className="min-w-[200px] flex-1 bg-transparent px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none"
            />
            <button
              type="button"
              onClick={launchCommand}
              className="inline-flex items-center gap-1.5 rounded-lg titan-btn-primary px-4 py-2 text-xs font-bold cursor-pointer shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isEn ? 'Open in NEXUS AI' : 'تشغيل في NEXUS AI'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white text-slate-950 px-4 py-2 text-xs font-extrabold hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{isEn ? 'New Project' : 'مشروع جديد'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('studiovideo')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/15 transition-colors cursor-pointer"
            >
              <Clapperboard className="h-4 w-4 text-cyan-300" />
              <span>{isEn ? 'Video Generation' : 'توليد فيديو'}</span>
              <ArrowIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('video')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/12 transition-colors cursor-pointer"
            >
              <Film className="h-4 w-4 text-violet-300" />
              <span>{isEn ? 'Cinema Editor' : 'محرر السينما'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Workspace Summary Metrics (Single-Elevation) */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: isEn ? 'Catalog Products' : 'المنتجات الجاهزة', val: products.length, tab: 'catalog' as NavTabId },
          { label: isEn ? 'Saved Quotes' : 'عروض الأسعار', val: quotes.length, tab: 'quotes' as NavTabId },
          { label: isEn ? 'Scheduled Posts' : 'المنشورات المجدولة', val: scheduledPosts, tab: 'publish' as NavTabId },
          { label: isEn ? 'AI Engines Listed' : 'محركات الذكاء المتاحة', val: AI_PROVIDER_CATALOG.length, tab: 'ai' as NavTabId },
        ].map((m) => (
          <button
            key={m.label}
            type="button"
            onClick={() => onNavigate(m.tab)}
            className="studio-card studio-card-hover p-4 text-start cursor-pointer"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{m.label}</div>
            <div className="mt-1.5 font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {m.val}
            </div>
          </button>
        ))}
      </section>

      {/* Creative Quick-Start Templates */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
            {isEn ? 'Creative Templates' : 'قوالب البدء السريع'}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-500 hover:underline cursor-pointer"
          >
            <Bot className="h-3.5 w-3.5" />
            <span>{isEn ? 'AI Assistant' : 'المساعد الذكي'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CREATIVE_TEMPLATES.map((tpl) => {
            const Icon = tpl.icon;
            return (
              <motion.button
                key={tpl.tab}
                whileTap={{ scale: 0.99 }}
                type="button"
                onClick={() => onNavigate(tpl.tab)}
                className="studio-card studio-card-hover flex items-center gap-3.5 p-4 text-start cursor-pointer"
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-[#131826] ${tpl.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                    {isEn ? tpl.titleEn : tpl.titleAr}
                  </div>
                  <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {isEn ? tpl.subEn : tpl.subAr}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Recent Products + Favorite Tools */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="studio-card p-5 xl:col-span-2 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              {isEn ? 'Active Products Ready for Production' : 'المنتجات الجاهزة للإنتاج والتسعير'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('catalog')}
              className="text-xs font-semibold text-blue-500 hover:underline cursor-pointer"
            >
              {isEn ? 'Open Catalog' : 'عرض الكتالوج'}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {recentProducts.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-3 rounded-xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#0e111a] p-2.5"
              >
                <img
                  src={p.processedImageUrl || p.imageUrl}
                  alt={p.name}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 shrink-0 rounded-lg object-cover bg-white"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="truncate text-xs font-bold text-slate-900 dark:text-white">{p.name}</div>
                  <div className="truncate text-[11px] text-slate-500">{p.origin} · {p.powerHp}</div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => { onSelectProduct(p.id); onNavigate('studiovideo'); }}
                      className="rounded-md bg-blue-500/15 px-2 py-0.5 text-[10.5px] font-bold text-blue-600 dark:text-blue-300 hover:bg-blue-500/25 cursor-pointer"
                    >
                      {isEn ? 'Video' : 'فيديو'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { onSelectProduct(p.id); onNavigate('designstudio'); }}
                      className="rounded-md bg-violet-500/15 px-2 py-0.5 text-[10.5px] font-bold text-violet-600 dark:text-violet-300 hover:bg-violet-500/25 cursor-pointer"
                    >
                      {isEn ? 'Poster' : 'تصميم'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { onSelectProduct(p.id); onNavigate('quotes'); }}
                      className="rounded-md border border-slate-300 dark:border-slate-700 px-2 py-0.5 text-[10.5px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      {isEn ? 'Quote' : 'سعر'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="studio-card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              {isEn ? 'Pinned Favorite Tools' : 'أدواتك المفضلة'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('publish')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-500 hover:underline cursor-pointer"
            >
              <Send className="h-3 w-3" />
              {isEn ? 'Publisher' : 'النشر'}
            </button>
          </div>
          <div className="space-y-1.5">
            {(favoriteTools.length > 0 ? favoriteTools : allTools.slice(0, 6)).map((tool) => {
              if (!tool) return null;
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onNavigate(tool.id)}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#0e111a] px-3 py-2 text-start text-xs hover:border-blue-500/40 cursor-pointer transition-colors"
                >
                  <Icon className="h-4 w-4 text-cyan-400 shrink-0" />
                  <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                    {isEn ? tool.en : tool.ar}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <AutopilotCard />

      {/* Complete Studio Directory */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
          {isEn ? 'All Workstation Studios' : 'جميع استوديوهات SAAD NEXUS TITAN'}
        </h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {allTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onNavigate(tool.id)}
                className="studio-card studio-card-hover flex flex-col items-start gap-2 p-3.5 text-start cursor-pointer"
              >
                <Icon className={`h-4 w-4 ${tool.featured ? 'text-violet-400' : 'text-blue-400'}`} />
                <div className="min-w-0 w-full">
                  <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {isEn ? tool.en : tool.ar}
                  </div>
                  <div className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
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
