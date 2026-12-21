import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Cpu,
  Download,
  FileText,
  Film,
  FolderKanban,
  FolderOpen,
  GitBranch,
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
    titleAr: 'المركز الإبداعي',
    titleEn: 'Workspace',
    items: [
      { id: 'home', ar: 'لوحة الاستوديو', en: 'Studio Home', hintAr: 'نظرة عامة ومشاريع أخيرة', hintEn: 'Overview & recent work', icon: Home },
      { id: 'projects', ar: 'مدير المشاريع', en: 'Projects', hintAr: 'حفظ دائم ونسخ احتياطية', hintEn: 'Persistent projects & snapshots', icon: FolderKanban },
    ],
  },
  {
    titleAr: 'إنتاج الفيديو والإعلانات',
    titleEn: 'Video & Ads',
    items: [
      { id: 'studiovideo', ar: 'استوديو الفيديو', en: 'Video Studio', hintAr: 'منتج · عرض · فكرة ← MP4', hintEn: 'Product · offer · idea → MP4', icon: Clapperboard, featured: true },
      { id: 'video', ar: 'محرر المونتاج', en: 'Montage Editor', hintAr: 'خط زمني وقوالب احترافية', hintEn: 'Timeline & templates', icon: Film },
      { id: 'idea', ar: 'مصنع الإعلانات', en: 'Ad Factory', hintAr: 'سيناريو وبوستات وحملات', hintEn: 'Scripts, captions & hooks', icon: Sparkles },
      { id: 'studio', ar: 'استوديو الصور', en: 'Image Studio', hintAr: 'خلفية بيضاء وبوسترات', hintEn: 'Clean cutouts & posters', icon: Paintbrush },
      { id: 'assets', ar: 'مكتبة الوسائط', en: 'Asset Library', hintAr: 'كل الصور والصوتيات والفيديو', hintEn: 'All media, audio & video', icon: FolderOpen },
    ],
  },
  {
    titleAr: 'عروض الأسعار والنشر',
    titleEn: 'Quotes & Publishing',
    items: [
      { id: 'quotes', ar: 'عروض الأسعار', en: 'Quote Builder', hintAr: 'إنشاء وتصدير عروض احترافية', hintEn: 'Create & export PDF quotes', icon: FileText, featured: true },
      { id: 'publish', ar: 'النشر والجدولة', en: 'Auto Publish', hintAr: 'فيسبوك · تيك توك · إنستغرام', hintEn: 'FB · TikTok · IG scheduler', icon: Send },
      { id: 'storefront', ar: 'معرض الزبائن والطلبات', en: 'Storefront & Inbox', hintAr: 'الواجهة العامة وطلبات الشراء', hintEn: 'Public catalog & requests', icon: Store },
    ],
  },
  {
    titleAr: 'المنتجات والكتالوج',
    titleEn: 'Products',
    items: [
      { id: 'addproduct', ar: 'إضافة منتج ذكية', en: 'Smart Add Product', hintAr: 'صورة + مواصفات ← بطاقة', hintEn: 'Photo + specs → card', icon: ScanLine },
      { id: 'catalog', ar: 'كتالوج المنتجات', en: 'Catalog', hintAr: 'إدارة كل المضخات والمحركات', hintEn: 'Manage pumps & motors', icon: Layers },
    ],
  },
  {
    titleAr: 'الذكاء الاصطناعي والدردشة',
    titleEn: 'AI & Chat',
    items: [
      { id: 'assistant', ar: 'الدردشة الذكية والصوت', en: 'NEXUS AI Core', hintAr: 'صوت عراقي + أوامر وتنفيذ', hintEn: 'Voice & real tool calling', icon: Bot, featured: true },
      { id: 'flow', ar: 'الأتمتة المرئية', en: 'Flow Builder', hintAr: 'مسارات عمل بعقد حقيقية', hintEn: 'Real automated workflows', icon: GitBranch, featured: true },
      { id: 'ai', ar: 'المزودون بدون مفتاح', en: 'Keyless Providers', hintAr: 'محركات مجانية + Ollama', hintEn: 'Free engines & Ollama', icon: Cpu },
    ],
  },
  {
    titleAr: 'الأدوات والتشغيل',
    titleEn: 'Tools & Run Guide',
    items: [
      { id: 'doctor', ar: 'فحص النظام', en: 'System Check', hintAr: 'اختبار السرعة والمحركات', hintEn: 'Diagnostics & repair', icon: HeartPulse },
      { id: 'windows', ar: 'ملفات التشغيل والدليل', en: 'Run Files & Guide', hintAr: 'تشغيل ويندوز · نسخ احتياطي', hintEn: 'Windows scripts & backup', icon: Download },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
const BOTTOM_IDS: NavTabId[] = ['home', 'studiovideo', 'quotes', 'assistant'];

interface SidebarProps {
  active: NavTabId;
  onChange: (id: NavTabId) => void;
  isEn: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const SidebarNav: React.FC<SidebarProps> = ({
  active,
  onChange,
  isEn,
  collapsed,
  onToggleCollapse,
}) => {
  const CollapseIcon = isEn
    ? collapsed
      ? ChevronRight
      : ChevronLeft
    : collapsed
      ? ChevronLeft
      : ChevronRight;

  return (
    <aside
      className={`hidden lg:flex flex-col shrink-0 transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        collapsed ? 'w-[76px]' : 'w-[264px]'
      }`}
    >
      <div className="sticky top-[76px] flex max-h-[calc(100vh-92px)] flex-col overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#0B1221]/90 backdrop-blur-xl shadow-sm dark:shadow-[0_12px_40px_-20px_rgba(0,0,0,0.8)]">
        <div className={`flex items-center border-b border-slate-200/70 dark:border-slate-800/80 px-3 py-2.5 ${collapsed ? 'justify-center' : 'justify-between'}`}>
          {!collapsed && (
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {isEn ? 'Studio Navigation' : 'أقسام الاستوديو'}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? (isEn ? 'Expand sidebar' : 'توسيع القائمة') : isEn ? 'Collapse sidebar' : 'طي القائمة'}
            aria-label={collapsed ? (isEn ? 'Expand sidebar' : 'توسيع القائمة') : isEn ? 'Collapse sidebar' : 'طي القائمة'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:border-sky-400/60 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
          >
            <CollapseIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        <nav
          className="flex-1 space-y-4 overflow-y-auto p-2.5 no-scrollbar"
          aria-label={isEn ? 'Main navigation' : 'التنقل الرئيسي'}
        >
          {NAV_GROUPS.map((g) => (
            <div key={g.titleEn}>
              {!collapsed ? (
                <div className="px-2.5 pb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  {isEn ? g.titleEn : g.titleAr}
                </div>
              ) : (
                <div className="mx-auto mb-2 h-px w-6 bg-slate-200 dark:bg-slate-800" />
              )}
              <div className="space-y-1">
                {g.items.map((item) => {
                  const Icon = item.icon;
                  const on = active === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChange(item.id)}
                      title={collapsed ? (isEn ? item.en : item.ar) : undefined}
                      aria-current={on ? 'page' : undefined}
                      className={`group relative flex w-full items-center rounded-xl transition-colors cursor-pointer ${
                        collapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2 text-start'
                      } ${
                        on
                          ? 'text-slate-950 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/90 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {on && (
                        <motion.span
                          layoutId="studio-sidebar-active"
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                          className="absolute inset-0 rounded-xl bg-sky-500/15 dark:bg-sky-500/15 border border-sky-500/35"
                        />
                      )}
                      <Icon
                        className={`relative z-10 h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                          on
                            ? 'text-sky-600 dark:text-sky-400'
                            : item.featured
                              ? 'text-amber-500 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200'
                        }`}
                      />
                      {!collapsed && (
                        <span className="relative z-10 min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-bold leading-tight">
                            {isEn ? item.en : item.ar}
                          </span>
                          <span className="block truncate text-[11px] text-slate-400 dark:text-slate-500">
                            {isEn ? item.hintEn : item.hintAr}
                          </span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>
    </aside>
  );
};

interface BottomProps {
  active: NavTabId;
  onChange: (id: NavTabId) => void;
  isEn: boolean;
}

export const BottomNav: React.FC<BottomProps> = ({ active, onChange, isEn }) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const main = BOTTOM_IDS.map((id) => ALL_ITEMS.find((i) => i.id === id)!);
  const inMore = !BOTTOM_IDS.includes(active);

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 lg:hidden border-t border-slate-200/80 dark:border-slate-800/80 studio-glass pb-[env(safe-area-inset-bottom)]"
        aria-label={isEn ? 'Bottom navigation' : 'التنقل السفلي'}
      >
        <div className="mx-auto flex max-w-lg items-stretch justify-around px-1">
          {main.map((item) => {
            const Icon = item.icon;
            const on = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                className={`relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 text-[11px] font-bold cursor-pointer transition-colors ${
                  on ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {on && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-sky-500" />}
                <Icon className="h-[18px] w-[18px]" />
                <span className="truncate max-w-[74px]">{isEn ? item.en.split(' ')[0] : item.ar.split(' ')[0]}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 text-[11px] font-bold cursor-pointer transition-colors ${
              inMore ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {inMore && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-sky-500" />}
            <MoreHorizontal className="h-[18px] w-[18px]" />
            <span>{isEn ? 'More' : 'المزيد'}</span>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {moreOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              aria-label="close"
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setMoreOpen(false)}
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 420, damping: 38 }}
              className="absolute inset-x-0 bottom-0 max-h-[82vh] overflow-y-auto rounded-t-3xl border-t border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1221] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {isEn ? 'All Studio Tools' : 'كل أدوات الاستوديو'}
                </h2>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-4">
                {NAV_GROUPS.map((g) => (
                  <div key={g.titleEn}>
                    <div className="pb-2 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                      {isEn ? g.titleEn : g.titleAr}
                    </div>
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
                            className={`flex items-center gap-2.5 rounded-xl border px-3 py-3 text-start text-xs font-bold cursor-pointer transition-colors ${
                              on
                                ? 'border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{isEn ? item.en : item.ar}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
