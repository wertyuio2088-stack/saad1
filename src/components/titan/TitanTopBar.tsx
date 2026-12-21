import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  Globe,
  Layers,
  Maximize2,
  Minimize2,
  Moon,
  PanelLeft,
  PanelRight,
  Search,
  Store,
  Sun,
  Undo2,
  Redo2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { NotificationCenter } from '../ui/StudioUI.tsx';
import type { NavTabId } from '../../data/siteHelp.ts';
import type { CustomerQuote, ProductItem, ScheduledPost } from '../../types.ts';

interface TitanTopBarProps {
  products: ProductItem[];
  selectedProduct: ProductItem | undefined;
  onSelectProduct: (id: string) => void;
  quotes: CustomerQuote[];
  posts: ScheduledPost[];
  keylessCount: number;
  isEn: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onOpenPalette: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  canUndoNav: boolean;
  canRedoNav: boolean;
  onUndoNav: () => void;
  onRedoNav: () => void;
  onNavigate: (id: NavTabId) => void;
  online: boolean;
  serverRamMb?: number;
}

export const TitanTopBar: React.FC<TitanTopBarProps> = ({
  products,
  selectedProduct,
  onSelectProduct,
  quotes,
  posts,
  keylessCount,
  isEn,
  isDark,
  onToggleTheme,
  onToggleLang,
  onOpenPalette,
  sidebarCollapsed,
  onToggleSidebar,
  inspectorOpen,
  onToggleInspector,
  canUndoNav,
  canRedoNav,
  onUndoNav,
  onRedoNav,
  onNavigate,
  online,
  serverRamMb,
}) => {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  const recentProducts = useMemo(() => products.slice(0, 12), [products]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // ignore if blocked by iframe policy
    }
  };

  return (
    <header className="sticky top-0 z-40 h-12 border-b titan-topbar flex items-center justify-between gap-2 px-2.5 sm:px-4 select-none">
      {/* Zone 1: Brand + Panel / History Controls */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={isEn ? (sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar') : sidebarCollapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
          aria-label="Toggle left sidebar"
          className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <img
            src="/nexus-icon.png"
            alt="SAAD NEXUS TITAN"
            className="h-7 w-7 rounded-lg object-cover border border-blue-500/30 shadow-sm group-hover:scale-105 transition-transform"
          />
          <span className="font-display text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
            SAAD NEXUS TITAN
          </span>
        </button>

        {/* Undo / Redo Workspace History */}
        <div className="hidden xl:flex items-center gap-0.5 ps-2 border-s border-slate-200 dark:border-slate-800">
          <button
            type="button"
            disabled={!canUndoNav}
            onClick={onUndoNav}
            title={isEn ? 'Back (Alt+Left)' : 'رجوع للتبويب السابق'}
            aria-label="Previous workspace"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedoNav}
            onClick={onRedoNav}
            title={isEn ? 'Forward (Alt+Right)' : 'تقدم للتبويب التالي'}
            aria-label="Next workspace"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Zone 2: Active Project Switcher + Global Command Search */}
      <div className="flex items-center gap-2 min-w-0 flex-1 justify-center max-w-xl">
        <div className="relative hidden md:block min-w-0 max-w-[260px]" ref={switcherRef}>
          <button
            type="button"
            onClick={() => setSwitcherOpen((o) => !o)}
            className="flex h-8 w-full items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#10131d] px-2.5 text-xs text-slate-700 dark:text-slate-200 hover:border-blue-500/40 transition-colors cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 shrink-0 text-blue-500" />
            <span className="truncate font-semibold">{selectedProduct?.name || (isEn ? 'Select project' : 'اختر مشروعاً')}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400 ms-auto" />
          </button>

          {switcherOpen && (
            <>
              <button
                type="button"
                aria-label="Close switcher"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setSwitcherOpen(false)}
              />
              <div className="absolute top-10 start-0 z-50 w-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e111a] p-1.5 shadow-2xl">
                <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] font-bold text-slate-400">
                  <span>{isEn ? 'Active Product / Project' : 'المنتج / المشروع النشط'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      onNavigate('projects');
                    }}
                    className="text-blue-500 hover:underline cursor-pointer"
                  >
                    {isEn ? 'All Projects' : 'كل المشاريع'}
                  </button>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-0.5">
                  {recentProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onSelectProduct(p.id);
                        setSwitcherOpen(false);
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-start text-xs transition-colors cursor-pointer ${
                        selectedProduct?.id === p.id
                          ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <img
                        src={p.processedImageUrl || p.imageUrl}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="h-7 w-7 rounded-md object-cover bg-white shrink-0"
                      />
                      <span className="truncate flex-1">{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenPalette}
          className="flex h-8 flex-1 max-w-[280px] items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#10131d] px-2.5 text-xs text-slate-500 dark:text-slate-400 hover:border-blue-500/40 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate hidden sm:inline">
              {isEn ? 'Search tools & commands...' : 'بحث والأوامر السريعة...'}
            </span>
          </span>
          <kbd className="hidden lg:inline rounded border border-slate-300 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 shrink-0">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Zone 3: Real Connection, Notifications, Monitor, Inspector & View Controls */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onNavigate('ai')}
          title={isEn ? 'AI Providers & Connection' : 'اتصال مزودي الذكاء الاصطناعي'}
          className="hidden xl:inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer whitespace-nowrap"
        >
          {online ? <Wifi className="h-3.5 w-3.5 text-emerald-500" /> : <WifiOff className="h-3.5 w-3.5 text-rose-500" />}
          <span>{online ? (isEn ? 'AI Ready' : 'متصل') : (isEn ? 'Offline' : 'منقطع')}</span>
        </button>

        {typeof serverRamMb === 'number' && (
          <button
            type="button"
            onClick={onToggleInspector}
            title={isEn ? 'System memory usage' : 'استهلاك الذاكرة الحالي'}
            className="hidden 2xl:inline-flex h-8 items-center gap-1.5 rounded-lg px-2 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 cursor-pointer whitespace-nowrap"
          >
            <Activity className="h-3.5 w-3.5 text-cyan-500" />
            <span>{serverRamMb} MB</span>
          </button>
        )}

        <NotificationCenter
          quotes={quotes}
          posts={posts}
          keylessCount={keylessCount}
          isEn={isEn}
          onNavigate={onNavigate}
        />

        <button
          type="button"
          onClick={onToggleLang}
          title={isEn ? 'Switch to Arabic' : 'التبديل للإنجليزية'}
          aria-label="Toggle language"
          className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
        >
          <Globe className="h-3.5 w-3.5 text-blue-500" />
          <span className="hidden sm:inline">{isEn ? 'عربي' : 'EN'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={isEn ? 'Toggle theme' : 'تبديل المظهر'}
          aria-label="Toggle theme"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
        >
          {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
        </button>

        <a
          href="/store"
          target="_blank"
          rel="noreferrer"
          title={isEn ? 'Open customer storefront' : 'معاينة معرض الزبائن'}
          className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors"
        >
          <Store className="h-4 w-4 text-violet-500" />
        </a>

        <button
          type="button"
          onClick={toggleFullscreen}
          title={isEn ? 'Toggle fullscreen' : 'ملء الشاشة'}
          aria-label="Toggle fullscreen"
          className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onToggleInspector}
          title={isEn ? (inspectorOpen ? 'Hide Inspector' : 'Show Inspector') : inspectorOpen ? 'إخفاء لوحة الخصائص' : 'إظهار لوحة الخصائص'}
          aria-label="Toggle right inspector"
          className={`hidden xl:inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
            inspectorOpen
              ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70'
          }`}
        >
          <PanelRight className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};
