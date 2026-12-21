import React, { useState } from 'react';
import {
  Bot,
  Clapperboard,
  Cpu,
  Download,
  FileText,
  Film,
  HeartPulse,
  Home,
  Layers,
  MoreHorizontal,
  Paintbrush,
  ScanLine,
  Send,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import type { NavTabId } from '../data/siteHelp.ts';

interface NavItem {
  id: NavTabId;
  ar: string;
  en: string;
  hintAr: string;
  hintEn: string;
  icon: React.ComponentType<{ className?: string }>;
  featured?: boolean;
}

interface NavGroup {
  titleAr: string;
  titleEn: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    titleAr: 'البداية',
    titleEn: 'Start',
    items: [{ id: 'home', ar: 'الرئيسية', en: 'Home', hintAr: 'لوحة التحكم', hintEn: 'Dashboard', icon: Home }],
  },
  {
    titleAr: 'المنتجات',
    titleEn: 'Products',
    items: [
      { id: 'addproduct', ar: 'إضافة منتج بالذكاء', en: 'Smart Add Product', hintAr: 'صورة + مواصفات → بطاقة جاهزة', hintEn: 'Photo + specs → card', icon: ScanLine, featured: true },
      { id: 'catalog', ar: 'الكتالوج', en: 'Catalog', hintAr: 'كل المنتجات والمواصفات', hintEn: 'All products', icon: Layers },
    ],
  },
  {
    titleAr: 'الاستوديو',
    titleEn: 'Studio',
    items: [
      { id: 'studiovideo', ar: 'استوديو الفيديو', en: 'Video Studio', hintAr: 'منتج · عرض · تشكيلة · فكرة', hintEn: 'Product · offer · idea', icon: Clapperboard, featured: true },
      { id: 'studio', ar: 'استوديو الصور', en: 'Image Studio', hintAr: 'خلفية بيضاء وتصاميم', hintEn: 'Backgrounds & posters', icon: Paintbrush },
      { id: 'idea', ar: 'مصنع المحتوى', en: 'Content Factory', hintAr: 'بوستات وسيناريو من فكرة', hintEn: 'Posts & scripts', icon: Sparkles },
      { id: 'video', ar: 'مونتاج يدوي', en: 'Manual Editor', hintAr: 'قوالب ومقاطعك الخاصة', hintEn: 'Templates & your clips', icon: Film },
    ],
  },
  {
    titleAr: 'المبيعات والتسويق',
    titleEn: 'Sales & Marketing',
    items: [
      { id: 'storefront', ar: 'واجهة الزبائن والطلبات', en: 'Storefront & Requests', hintAr: 'الصفحة العامة + الطلبات', hintEn: 'Public site + inbox', icon: Store },
      { id: 'quotes', ar: 'عروض الأسعار', en: 'Quotes', hintAr: 'عروض للزبائن', hintEn: 'Customer quotes', icon: FileText },
      { id: 'publish', ar: 'النشر التلقائي', en: 'Auto Publish', hintAr: 'فيسبوك · تيك توك · إنستغرام', hintEn: 'FB · TikTok · IG', icon: Send },
    ],
  },
  {
    titleAr: 'الذكاء الاصطناعي',
    titleEn: 'AI',
    items: [
      { id: 'ai', ar: 'المزودون والمفاتيح', en: 'Providers & Keys', hintAr: '100+ مزود مجاني', hintEn: '100+ free providers', icon: Cpu },
      { id: 'assistant', ar: 'مساعد الشركة', en: 'Company Assistant', hintAr: 'يرد على الزبائن', hintEn: 'Answers customers', icon: Bot },
    ],
  },
  {
    titleAr: 'النظام',
    titleEn: 'System',
    items: [
      { id: 'doctor', ar: 'المشخّص الذكي', en: 'Smart Doctor', hintAr: 'فحص وإصلاح ذاتي', hintEn: 'Self-check & fix', icon: HeartPulse },
      { id: 'windows', ar: 'التثبيت والدليل', en: 'Install & Guide', hintAr: 'ويندوز · نسخ احتياطي', hintEn: 'Windows · Backup', icon: Download },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
const BOTTOM_IDS: NavTabId[] = ['home', 'studiovideo', 'catalog', 'publish'];

interface Props {
  active: NavTabId;
  onChange: (id: NavTabId) => void;
  isEn: boolean;
}

export const SidebarNav: React.FC<Props> = ({ active, onChange, isEn }) => (
  <aside className="hidden lg:block w-60 shrink-0">
    <nav className="sticky top-20 max-h-[calc(100vh-6rem)] space-y-5 overflow-y-auto rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-sm" aria-label={isEn ? 'Main navigation' : 'التنقل الرئيسي'}>
      {NAV_GROUPS.map((g) => (
        <div key={g.titleEn}>
          <div className="px-2 pb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {isEn ? g.titleEn : g.titleAr}
          </div>
          <div className="space-y-0.5">
            {g.items.map((item) => {
              const Icon = item.icon;
              const on = active === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChange(item.id)}
                  aria-current={on ? 'page' : undefined}
                  className={`group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start transition-all cursor-pointer ${
                    on
                      ? 'bg-blue-700 text-white shadow-sm'
                      : item.featured
                        ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/50'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${on ? 'text-white' : item.featured ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'}`} />
                  <span className="min-w-0">
                    <span className="block text-xs font-bold truncate">{isEn ? item.en : item.ar}</span>
                    <span className={`block text-[10px] truncate ${on ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'}`}>
                      {isEn ? item.hintEn : item.hintAr}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  </aside>
);

export const BottomNav: React.FC<Props> = ({ active, onChange, isEn }) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const main = BOTTOM_IDS.map((id) => ALL_ITEMS.find((i) => i.id === id)!);
  const inMore = !BOTTOM_IDS.includes(active);

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
        aria-label={isEn ? 'Bottom navigation' : 'التنقل السفلي'}
      >
        <div className="mx-auto flex max-w-lg items-stretch justify-around">
          {main.map((item) => {
            const Icon = item.icon;
            const on = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer ${
                  on ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                {isEn ? item.en.split(' ')[0] : item.ar.split(' ')[0]}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer ${
              inMore ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            {isEn ? 'More' : 'المزيد'}
          </button>
        </div>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <button type="button" aria-label="close" className="absolute inset-0 bg-black/50" onClick={() => setMoreOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-3xl bg-white dark:bg-slate-900 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{isEn ? 'All sections' : 'كل الأقسام'}</h2>
              <button type="button" onClick={() => setMoreOpen(false)} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" aria-label="close">
                <X className="w-5 h-5 text-slate-600 dark:text-slate-300" />
              </button>
            </div>
            <div className="space-y-4">
              {NAV_GROUPS.map((g) => (
                <div key={g.titleEn}>
                  <div className="pb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">{isEn ? g.titleEn : g.titleAr}</div>
                  <div className="grid grid-cols-2 gap-2">
                    {g.items.map((item) => {
                      const Icon = item.icon;
                      const on = active === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onChange(item.id);
                            setMoreOpen(false);
                          }}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-start text-xs font-bold cursor-pointer ${
                            on
                              ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {isEn ? item.en : item.ar}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
