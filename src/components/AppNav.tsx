import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bot,
  BrainCircuit,
  Clapperboard,
  Clock,
  Cpu,
  Download,
  FileDown,
  FileText,
  Film,
  FolderKanban,
  FolderOpen,
  GitBranch,
  Globe,
  HeartPulse,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Megaphone,
  Mic,
  MoreHorizontal,
  PenTool,
  ScanLine,
  Send,
  Server,
  Settings,
  Star,
  Store,
  UserRound,
  Waves,
  Wifi,
  X,
} from 'lucide-react';
import type { NavTabId } from '../data/siteHelp.ts';

export interface NavItem {
  id: NavTabId;
  ar: string;
  en: string;
  hintAr: string;
  hintEn: string;
  icon: React.ComponentType<{ className?: string }>;
  featured?: boolean;
}

export interface NavGroup {
  titleAr: string;
  titleEn: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    titleAr: 'مساحة العمل',
    titleEn: 'Workspace',
    items: [
      { id: 'home', ar: 'الرئيسية', en: 'Home', hintAr: 'مركز القيادة والقوالب', hintEn: 'Welcome & templates', icon: Home },
      { id: 'assistant', ar: 'NEXUS AI', en: 'NEXUS AI', hintAr: 'دردشة · صوت · وكلاء', hintEn: 'Chat · Voice · Agents', icon: Bot, featured: true },
      { id: 'agents', ar: 'مركز الوكلاء (9)', en: 'AI Agents (9)', hintAr: 'مخرج · إعلان · باحث · تقني', hintEn: '9 specialized AI agents', icon: BrainCircuit, featured: true },
      { id: 'research', ar: 'مركز البحث الحي', en: 'Live Research', hintAr: 'Wikipedia · DDG · ArXiv', hintEn: 'Verified multi-source web', icon: Globe },
      { id: 'projects', ar: 'المشاريع', en: 'Projects', hintAr: 'حفظ دائم ونسخ احتياطية', hintEn: 'Projects & snapshots', icon: FolderKanban },
    ],
  },
  {
    titleAr: 'استوديوهات الإنتاج',
    titleEn: 'Production Studios',
    items: [
      { id: 'studiovideo', ar: 'توليد الفيديو', en: 'Video Generation', hintAr: 'منتج · عرض · فكرة ← MP4', hintEn: 'Product & idea to video', icon: Clapperboard, featured: true },
      { id: 'studio', ar: 'مختبر الصور', en: 'Image Lab', hintAr: 'تعديل وخلفية بيضاء', hintEn: 'Cutouts & enhancements', icon: ImageIcon },
      { id: 'video', ar: 'محرر السينما', en: 'Cinema Editor', hintAr: 'خط زمني · مسارات · مونتاج', hintEn: 'Timeline & multitrack', icon: Film, featured: true },
      { id: 'audiolab', ar: 'استوديو الصوت', en: 'Audio Lab', hintAr: 'TTS · STT · Waveform', hintEn: 'Voice, STT & waveform', icon: Mic },
      { id: 'scriptlab', ar: 'مختبر السيناريو', en: 'Script Lab', hintAr: 'سكريبت · حوار · مشاهد', hintEn: 'Scripts & storyboards', icon: PenTool },
      { id: 'characters', ar: 'استوديو الشخصيات', en: 'Character Studio', hintAr: 'مقدمو إعلانات ومراجع', hintEn: 'Brand characters & refs', icon: UserRound },
    ],
  },
  {
    titleAr: 'الإعلانات والتصميم',
    titleEn: 'Ads & Design',
    items: [
      { id: 'idea', ar: 'استوديو الإعلانات', en: 'Advertising Studio', hintAr: 'حملات · عروض · هوكات', hintEn: 'Campaigns & hooks', icon: Megaphone },
      { id: 'motionlab', ar: 'الموشن ديزاين', en: 'Motion Design', hintAr: 'تايبوغرافي وكشف شعار', hintEn: 'Kinetic type & reveal', icon: Waves },
      { id: 'designstudio', ar: 'استوديو التصميم', en: 'Design Studio', hintAr: 'بوسترات وبنرات PNG', hintEn: 'Posters & banners', icon: LayoutTemplate },
      { id: 'publish', ar: 'النشر الاجتماعي', en: 'Social Publisher', hintAr: 'فيسبوك · تيك توك · IG', hintEn: 'Queue & scheduler', icon: Send },
    ],
  },
  {
    titleAr: 'الكتالوج والمبيعات',
    titleEn: 'Catalog & Quotes',
    items: [
      { id: 'quotes', ar: 'عروض الأسعار', en: 'Quotes', hintAr: 'عروض PDF وواتساب', hintEn: 'PDF quotes & WhatsApp', icon: FileText, featured: true },
      { id: 'catalog', ar: 'كتالوج المنتجات', en: 'Catalog', hintAr: 'المضخات والمحركات', hintEn: 'Pumps & motors', icon: Layers },
      { id: 'addproduct', ar: 'إضافة منتج ذكية', en: 'Smart Add', hintAr: 'صورة + مواصفات', hintEn: 'Photo + specs', icon: ScanLine },
      { id: 'storefront', ar: 'معرض الزبائن', en: 'Storefront', hintAr: 'المتجر والطلبات', hintEn: 'Public store & inbox', icon: Store },
    ],
  },
  {
    titleAr: 'الأصول والتصدير والأتمتة',
    titleEn: 'Assets & Automation',
    items: [
      { id: 'assets', ar: 'مكتبة الوسائط', en: 'Media Assets', hintAr: 'صور · فيديو · صوت', hintEn: 'All saved media', icon: FolderOpen },
      { id: 'templates', ar: 'سوق القوالب', en: 'Templates Hub', hintAr: 'قوالب إعلانات ومشاريع جاهزة', hintEn: 'Built-in & custom templates', icon: LayoutGrid },
      { id: 'exportstudio', ar: 'مركز التصدير', en: 'Export Studio', hintAr: 'PDF · Excel · ZIP · FFmpeg', hintEn: 'Formats & FFmpeg transcoder', icon: FileDown },
      { id: 'flow', ar: 'الأتمتة', en: 'Automation', hintAr: 'بناء مسارات عمل حقيقية', hintEn: 'Pipeline builder', icon: GitBranch },
    ],
  },
  {
    titleAr: 'النظام والاتصال',
    titleEn: 'System & AI',
    items: [
      { id: 'ai', ar: 'اتصال الذكاء', en: 'AI Connect', hintAr: 'مزودون مجانيون · مفاتيح', hintEn: 'Providers & API keys', icon: Cpu },
      { id: 'localai', ar: 'الذكاء المحلي', en: 'Local AI', hintAr: 'Ollama · LM Studio · ComfyUI', hintEn: 'Live localhost engine scan', icon: Server },
      { id: 'apibridge', ar: 'جسر الهاتف والـ API', en: 'API & Mobile Bridge', hintAr: 'LAN · PIN · صندوق الوارد', hintEn: 'LAN pairing & inbox', icon: Wifi },
      { id: 'doctor', ar: 'فحص النظام', en: 'Diagnostics', hintAr: 'فحص وإصلاح تلقائي', hintEn: 'Health & self-heal', icon: HeartPulse },
      { id: 'windows', ar: 'ملفات Windows', en: 'Windows Edition', hintAr: 'EXE · سكربتات · نسخ', hintEn: 'EXE builder & scripts', icon: Download },
      { id: 'settings', ar: 'الإعدادات', en: 'Settings', hintAr: 'المظهر · الأداء · اللغة', hintEn: 'Theme & performance', icon: Settings },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
const BOTTOM_IDS: NavTabId[] = ['home', 'studiovideo', 'assistant', 'designstudio'];

interface SidebarProps {
  active: NavTabId;
  onChange: (id: NavTabId) => void;
  isEn: boolean;
  collapsed: boolean;
  favorites: NavTabId[];
  recents: NavTabId[];
  onToggleFavorite: (id: NavTabId) => void;
  onReorderFavorites: (fromIdx: number, toIdx: number) => void;
}

export const SidebarNav: React.FC<SidebarProps> = ({
  active,
  onChange,
  isEn,
  collapsed,
  favorites,
  recents,
  onToggleFavorite,
  onReorderFavorites,
}) => {
  const [dragFavIdx, setDragFavIdx] = useState<number | null>(null);

  const favItems = useMemo(
    () => favorites.map((id) => ALL_NAV_ITEMS.find((i) => i.id === id)).filter(Boolean) as NavItem[],
    [favorites],
  );
  const recentItems = useMemo(
    () =>
      recents
        .filter((id) => id !== active)
        .slice(0, 3)
        .map((id) => ALL_NAV_ITEMS.find((i) => i.id === id))
        .filter(Boolean) as NavItem[],
    [recents, active],
  );

  return (
    <aside
      className={`hidden lg:flex flex-col shrink-0 border-e border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#090b12] transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] select-none ${
        collapsed ? 'w-[60px]' : 'w-[244px]'
      }`}
    >
      <nav
        className="flex-1 overflow-y-auto p-2 space-y-3.5 no-scrollbar"
        aria-label={isEn ? 'Workstation Navigation' : 'التنقل في الاستوديوهات'}
      >
        {/* Favorites (Drag to Reorder) */}
        {favItems.length > 0 && (
          <div>
            {!collapsed ? (
              <div className="flex items-center gap-1.5 px-2 pb-1 text-[10.5px] font-bold text-amber-500/90">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                <span>{isEn ? 'Favorites' : 'المفضلة'}</span>
              </div>
            ) : (
              <div className="mx-auto mb-1.5 h-px w-5 bg-amber-500/30" />
            )}
            <div className="space-y-0.5">
              {favItems.map((item, idx) => {
                const Icon = item.icon;
                const on = active === item.id;
                return (
                  <div
                    key={`fav-${item.id}`}
                    draggable
                    onDragStart={() => setDragFavIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragFavIdx !== null && dragFavIdx !== idx) onReorderFavorites(dragFavIdx, idx);
                      setDragFavIdx(null);
                    }}
                    onDragEnd={() => setDragFavIdx(null)}
                    className={`group flex items-center rounded-lg transition-colors cursor-pointer ${
                      on
                        ? 'bg-blue-500/15 text-blue-600 dark:text-blue-300'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onChange(item.id)}
                      title={collapsed ? (isEn ? item.en : item.ar) : undefined}
                      className={`flex flex-1 min-w-0 items-center ${collapsed ? 'justify-center p-2' : 'gap-2.5 px-2.5 py-1.5 text-start'} cursor-pointer`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate text-[12.5px] font-semibold">{isEn ? item.en : item.ar}</span>}
                    </button>
                    {!collapsed && (
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(item.id)}
                        title={isEn ? 'Remove favorite' : 'إزالة من المفضلة'}
                        className="p-1.5 text-amber-400 opacity-70 hover:opacity-100 cursor-pointer"
                      >
                        <Star className="h-3 w-3 fill-amber-400" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Recent Workspaces */}
        {!collapsed && recentItems.length > 0 && (
          <div>
            <div className="flex items-center gap-1.5 px-2 pb-1 text-[10.5px] font-bold text-slate-400 dark:text-slate-500">
              <Clock className="h-3 w-3" />
              <span>{isEn ? 'Recent' : 'الأخيرة'}</span>
            </div>
            <div className="flex flex-wrap gap-1 px-1">
              {recentItems.map((item) => (
                <button
                  key={`rec-${item.id}`}
                  type="button"
                  onClick={() => onChange(item.id)}
                  className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#10131d] px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-blue-500/40 hover:text-blue-500 cursor-pointer truncate max-w-full"
                >
                  {isEn ? item.en : item.ar}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Full Grouped Studio Navigation */}
        {NAV_GROUPS.map((g) => (
          <div key={g.titleEn}>
            {!collapsed ? (
              <div className="px-2.5 pb-1 text-[10.5px] font-bold text-slate-400 dark:text-slate-500">
                {isEn ? g.titleEn : g.titleAr}
              </div>
            ) : (
              <div className="mx-auto my-2 h-px w-6 bg-slate-200 dark:bg-slate-800/80" />
            )}
            <div className="space-y-0.5">
              {g.items.map((item) => {
                const Icon = item.icon;
                const on = active === item.id;
                const isFav = favorites.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`group relative flex items-center rounded-lg transition-colors ${
                      on
                        ? 'text-slate-950 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/90 dark:hover:bg-[#121622] hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="titan-sidebar-active"
                        transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                        className="absolute inset-0 rounded-lg border border-blue-500/35 bg-gradient-to-l from-blue-500/15 via-violet-500/10 to-transparent"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => onChange(item.id)}
                      title={collapsed ? `${isEn ? item.en : item.ar} — ${isEn ? item.hintEn : item.hintAr}` : undefined}
                      aria-current={on ? 'page' : undefined}
                      className={`relative z-10 flex flex-1 min-w-0 items-center cursor-pointer ${
                        collapsed ? 'justify-center py-2 px-1' : 'gap-2.5 px-2.5 py-1.5 text-start'
                      }`}
                    >
                      <Icon
                        className={`h-[17px] w-[17px] shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                          on
                            ? 'text-blue-500 dark:text-cyan-400'
                            : item.featured
                              ? 'text-violet-500 dark:text-violet-400'
                              : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200'
                        }`}
                      />
                      {!collapsed && (
                        <span className="truncate text-[12.5px] font-semibold leading-tight">
                          {isEn ? item.en : item.ar}
                        </span>
                      )}
                    </button>
                    {!collapsed && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(item.id);
                        }}
                        title={isFav ? (isEn ? 'Unpin from favorites' : 'إزالة من المفضلة') : isEn ? 'Add to favorites' : 'إضافة للمفضلة'}
                        aria-label="Toggle favorite"
                        className={`relative z-10 p-1.5 rounded-md transition-opacity cursor-pointer ${
                          isFav
                            ? 'text-amber-400 opacity-90 hover:opacity-100'
                            : 'text-slate-400 opacity-0 group-hover:opacity-70 hover:!opacity-100 hover:text-amber-400'
                        }`}
                      >
                        <Star className={`h-3 w-3 ${isFav ? 'fill-amber-400' : ''}`} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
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
  const main = BOTTOM_IDS.map((id) => ALL_NAV_ITEMS.find((i) => i.id === id)!);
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
                className={`relative flex min-h-[54px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer transition-colors ${
                  on ? 'text-blue-500 dark:text-cyan-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {on && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-gradient-to-r from-blue-500 to-cyan-400" />}
                <Icon className="h-[18px] w-[18px]" />
                <span className="truncate max-w-[74px]">{isEn ? item.en.split(' ')[0] : item.ar.split(' ')[0]}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`relative flex min-h-[54px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer transition-colors ${
              inMore ? 'text-blue-500 dark:text-cyan-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {inMore && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-gradient-to-r from-blue-500 to-cyan-400" />}
            <MoreHorizontal className="h-[18px] w-[18px]" />
            <span>{isEn ? 'All' : 'الكل'}</span>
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
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
              onClick={() => setMoreOpen(false)}
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 420, damping: 38 }}
              className="absolute inset-x-0 bottom-0 max-h-[82vh] overflow-y-auto rounded-t-3xl border-t border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0b0d14] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {isEn ? 'All TITAN Studios' : 'جميع استوديوهات SAAD NEXUS TITAN'}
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
                    <div className="pb-2 text-[11px] font-bold text-slate-400">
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
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-start text-xs font-semibold cursor-pointer transition-colors ${
                              on
                                ? 'border-blue-500/50 bg-blue-500/15 text-blue-600 dark:text-cyan-300'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#10131d] text-slate-700 dark:text-slate-200'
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
