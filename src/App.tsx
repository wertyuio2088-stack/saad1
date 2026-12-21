import React, { Suspense, useCallback, useEffect, useState } from 'react';
import {
  Globe,
  Layers,
  Moon,
  Search,
  Store,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { COMPANY_PROFILE, INITIAL_PRODUCTS } from './data/catalog.ts';
import { type AppLang, LanguageContext, UI_TRANSLATIONS } from './i18n/translations.ts';
import { AIAssistantTab } from './components/AIAssistantTab.tsx';
import { CatalogSection } from './components/CatalogSection.tsx';
import { BottomNav, SidebarNav } from './components/AppNav.tsx';
import { HomeDashboard } from './components/HomeDashboard.tsx';
import { DoctorTab } from './components/DoctorTab.tsx';
import { StorefrontAdminTab } from './components/StorefrontAdminTab.tsx';
import { SmartProductTab } from './components/SmartProductTab.tsx';
import { PageHeader } from './components/PageHeader.tsx';
import { CommandPalette } from './components/CommandPalette.tsx';
import { SiteHelper } from './components/SiteHelper.tsx';
import type { NavTabId } from './data/siteHelp.ts';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton.tsx';
import {
  NotificationCenter,
  StudioSkeletonDashboard,
  ToastProvider,
  useToast,
} from './components/ui/StudioUI.tsx';
import { KEYED_PROVIDERS } from './data/keyedProviders.ts';
import { AI_PROVIDER_CATALOG } from './data/providers.ts';

// Lazy-loaded heavy creative studios for faster initial load & lower RAM usage
const AutoPublishCenter = React.lazy(() => import('./components/AutoPublishCenter.tsx').then((m) => ({ default: m.AutoPublishCenter })));
const CustomerQuoteSection = React.lazy(() => import('./components/CustomerQuoteSection.tsx').then((m) => ({ default: m.CustomerQuoteSection })));
const IdeaFactoryTab = React.lazy(() => import('./components/IdeaFactoryTab.tsx').then((m) => ({ default: m.IdeaFactoryTab })));
const OllamaAndAISection = React.lazy(() => import('./components/OllamaAndAISection.tsx').then((m) => ({ default: m.OllamaAndAISection })));
const AssetLibraryTab = React.lazy(() => import('./components/AssetLibraryTab.tsx').then((m) => ({ default: m.AssetLibraryTab })));
const FlowBuilderTab = React.lazy(() => import('./components/FlowBuilderTab.tsx').then((m) => ({ default: m.FlowBuilderTab })));
const ProjectManagerTab = React.lazy(() => import('./components/ProjectManagerTab.tsx').then((m) => ({ default: m.ProjectManagerTab })));
const VideoStudioTab = React.lazy(() => import('./components/VideoStudioTab.tsx').then((m) => ({ default: m.VideoStudioTab })));
const MontageEditor = React.lazy(() => import('./components/MontageEditor.tsx').then((m) => ({ default: m.MontageEditor })));
const VideoMontageStudio = React.lazy(() => import('./components/VideoMontageStudio.tsx').then((m) => ({ default: m.VideoMontageStudio })));
const WhiteBackgroundStudio = React.lazy(() => import('./components/WhiteBackgroundStudio.tsx').then((m) => ({ default: m.WhiteBackgroundStudio })));
const WindowsAndGuideSection = React.lazy(() => import('./components/WindowsAndGuideSection.tsx').then((m) => ({ default: m.WindowsAndGuideSection })));
import type {
  AIProvider,
  AutoPromoCampaign,
  CustomerQuote,
  GeneratedCampaign,
  ProductItem,
  ScheduledPost,
  SocialStatus,
  VoiceProvider,
} from './types.ts';

type ActiveTab = NavTabId;

const StudioShell: React.FC = () => {
  const { notify } = useToast();
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('jhc_sidebar_collapsed') === '1';
    }
    return false;
  });

  // Premium Dark Mode by default
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('jhc_theme');
      if (saved === 'light') return false;
      return true;
    }
    return true;
  });

  const [lang, setLang] = useState<AppLang>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('jhc_lang') === 'en' ? 'en' : 'ar';
    }
    return 'ar';
  });

  const [products, setProducts] = useState<ProductItem[]>(INITIAL_PRODUCTS);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [montageMode, setMontageMode] = useState<'editor' | 'templates'>('editor');
  const [selectedProductId, setSelectedProductId] = useState<string>(INITIAL_PRODUCTS[0].id);
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [promotions, setPromotions] = useState<AutoPromoCampaign[]>([]);
  const [quotes, setQuotes] = useState<CustomerQuote[]>([]);
  const [socialStatus, setSocialStatus] = useState<SocialStatus>({
    facebook: { connected: false, source: 'none' },
    tiktok: { connected: false, source: 'none' },
    instagram: { connected: false, source: 'none' },
  });

  const [aiProvider, setAiProvider] = useState<AIProvider>('auto-cascade');
  const [ollamaUrl, setOllamaUrl] = useState('http://127.0.0.1:11434');
  const [ollamaModel, setOllamaModel] = useState('aya-expanse:8b');
  const [lmStudioUrl, setLmStudioUrl] = useState('http://127.0.0.1:1234/v1');
  const [pollinationsModel, setPollinationsModel] = useState('openai');
  const [voiceProvider, setVoiceProvider] = useState<VoiceProvider>('google-ar-tts');

  const [latestCampaign, setLatestCampaign] = useState<GeneratedCampaign | null>(null);
  const [quoteMontage, setQuoteMontage] = useState<{ imageUrl: string; summary: string } | null>(null);
  const [loadingState, setLoadingState] = useState(true);

  const isEn = lang === 'en';
  const t = UI_TRANSLATIONS[lang];
  const keylessCount =
    AI_PROVIDER_CATALOG.filter((p) => p.group === 'cloud-free').length +
    KEYED_PROVIDERS.filter((p) => p.keyOptional).length;

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('jhc_sidebar_collapsed', next ? '1' : '0');
      return next;
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('jhc_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('jhc_theme', 'light');
    }
  }, [isDark]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'en' ? 'ltr' : 'rtl';
    localStorage.setItem('jhc_lang', lang);
  }, [lang]);

  const loadState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.products) && data.products.length > 0) setProducts(data.products);
      if (Array.isArray(data.posts)) setPosts(data.posts);
      if (Array.isArray(data.promotions)) setPromotions(data.promotions);
      if (Array.isArray(data.quotes)) setQuotes(data.quotes);
      if (data.socialStatus) setSocialStatus(data.socialStatus);
      if (data.aiConfig) {
        if (data.aiConfig.ollamaUrl) setOllamaUrl(data.aiConfig.ollamaUrl);
        if (data.aiConfig.selectedOllamaModel) setOllamaModel(data.aiConfig.selectedOllamaModel);
        if (data.aiConfig.lmStudioUrl) setLmStudioUrl(data.aiConfig.lmStudioUrl);
        if (data.aiConfig.pollinationsModel) setPollinationsModel(data.aiConfig.pollinationsModel);
      }
    } catch {
      // Offline fallback keeps initial seeded products
    } finally {
      setLoadingState(false);
    }
  }, []);

  useEffect(() => {
    loadState();
    const timer = setInterval(loadState, 15000);
    return () => clearInterval(timer);
  }, [loadState]);

  const selectedProduct = products.find((p) => p.id === selectedProductId) || products[0];

  const handleAddProduct = async (product: ProductItem) => {
    setProducts((prev) => [product, ...prev]);
    setSelectedProductId(product.id);
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
      });
      if (!res.ok) throw new Error('failed');
      notify(isEn ? 'Product saved to catalog' : 'تم حفظ المنتج بالكتالوج', {
        description: product.name,
        kind: 'success',
      });
    } catch {
      notify(isEn ? 'Saved locally (server offline)' : 'تم الحفظ مؤقتاً بالواجهة', {
        description: product.name,
        kind: 'info',
      });
    }
  };

  const handleDeleteProduct = async (id: string) => {
    setProducts((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (selectedProductId === id && next.length > 0) setSelectedProductId(next[0].id);
      return next;
    });
    try {
      await fetch(`/api/products/${id}`, { method: 'DELETE' });
      notify(isEn ? 'Product removed' : 'تم حذف المنتج من الكتالوج', { kind: 'success' });
    } catch {
      notify(isEn ? 'Could not sync deletion' : 'تعذّر تأكيد الحذف على الخادم', { kind: 'error' });
    }
  };

  const handleUpdateProduct = async (updated: ProductItem) => {
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    try {
      const res = await fetch(`/api/products/${updated.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      if (res.ok) {
        notify(isEn ? 'Changes saved' : 'تم تحديث بيانات المنتج', { kind: 'success' });
      }
    } catch {
      notify(isEn ? 'Updated locally' : 'تم التحديث محلياً', { kind: 'info' });
    }
  };

  const handleSeedCatalog = async () => {
    try {
      const res = await fetch('/api/products/seed-defaults', { method: 'POST' });
      const data = await res.json();
      if (Array.isArray(data.products) && data.products.length > 0) setProducts(data.products);
      notify(isEn ? 'Default catalog restored' : 'تمت استعادة المنتجات الأساسية', { kind: 'success' });
    } catch {
      setProducts((prev) => {
        const ids = new Set(prev.map((p) => p.id));
        const missing = INITIAL_PRODUCTS.filter((p) => !ids.has(p.id));
        return [...prev, ...missing];
      });
      notify(isEn ? 'Restored locally' : 'تمت الاستعادة محلياً', { kind: 'info' });
    }
  };

  const handleUpdateProductMedia = async (
    productId: string,
    field: 'processedImageUrl' | 'videoUrl',
    url: string,
  ) => {
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, [field]: url } : p)));
    try {
      await fetch(`/api/products/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: url }),
      });
      notify(
        field === 'videoUrl'
          ? isEn
            ? 'Video attached to product'
            : 'تم حفظ الفيديو وربطه بالمنتج'
          : isEn
            ? 'Studio image saved'
            : 'تم حفظ الصورة المعالجة بالاستوديو',
        { kind: 'success' },
      );
    } catch {
      // ignore
    }
  };

  return (
    <LanguageContext.Provider value={{ lang, isEn, t, toggleLang }}>
      <div
        dir={isEn ? 'ltr' : 'rtl'}
        className="studio-shell min-h-screen text-slate-900 dark:text-slate-100 flex flex-col transition-colors"
      >
        {/* Modern Glass Studio Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 studio-glass">
          <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
            {/* Brand Wordmark */}
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-3 font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <img
                src={COMPANY_PROFILE.logoUrl}
                alt={t.brandShort}
                className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white object-contain p-0.5 shadow-sm"
              />
              <span>{t.brandShort}</span>
            </button>

            {/* Active Product Quick Switcher */}
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              title={isEn ? 'Active product — click to switch' : 'المنتج الحالي — اضغط للتغيير'}
              className="hidden md:inline-flex min-w-0 max-w-md items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-900/70 px-3.5 py-2 text-xs hover:border-sky-400/50 transition-colors cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
              <span className="shrink-0 text-slate-500 dark:text-slate-400">{t.activeProduct}</span>
              <strong className="truncate text-slate-900 dark:text-slate-100">{selectedProduct?.name}</strong>
            </button>

            {/* Right Utility Controls (No Logout / No Password) */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label={isEn ? 'Search tools' : 'بحث وانتقال سريع'}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 px-3 text-xs font-semibold text-slate-500 dark:text-slate-300 hover:border-sky-400/50 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <Search className="h-4 w-4" />
                <span className="hidden xl:inline">{isEn ? 'Quick Search' : 'بحث سريع'}</span>
                <kbd className="hidden lg:inline rounded-md border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  Ctrl K
                </kbd>
              </button>

              <NotificationCenter
                quotes={quotes}
                posts={posts}
                keylessCount={keylessCount}
                isEn={isEn}
                onNavigate={setActiveTab}
              />

              <button
                type="button"
                onClick={toggleLang}
                aria-label="تبديل اللغة العربية والإنجليزية"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400/50 transition-colors cursor-pointer"
              >
                <Globe className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                <span className="hidden sm:inline">{t.langSwitch}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDark((d) => !d)}
                aria-label="تبديل الوضع الليلي والنهاري"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 hover:border-sky-400/50 transition-colors cursor-pointer"
              >
                {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
              </button>

              <a
                href="/store"
                target="_blank"
                rel="noreferrer"
                title={isEn ? 'Customer Storefront' : 'معاينة معرض الزبائن'}
                className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400/50 transition-colors whitespace-nowrap shrink-0"
              >
                <Store className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                <span className="hidden xl:inline">{isEn ? 'Storefront' : 'معرض الزبائن'}</span>
              </a>

              <PWAInstallButton compact />
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <div className="mx-auto flex w-full max-w-[1600px] flex-1 items-start gap-6 px-4 sm:px-6 py-6 pb-24 lg:pb-8">
          <SidebarNav
            active={activeTab}
            onChange={setActiveTab}
            isEn={isEn}
            collapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebar}
          />

          <main className="min-w-0 flex-1">
            {loadingState ? (
              <StudioSkeletonDashboard />
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-5"
                >
                  <PageHeader tab={activeTab} isEn={isEn} />

                  <Suspense fallback={<StudioSkeletonDashboard />}>
                  {activeTab === 'home' && (
                    <HomeDashboard
                      products={products}
                      quotes={quotes}
                      posts={posts}
                      onNavigate={setActiveTab}
                      onSelectProduct={setSelectedProductId}
                      isEn={isEn}
                    />
                  )}

                  {activeTab === 'addproduct' && (
                    <SmartProductTab
                      onSave={handleAddProduct}
                      onGoVideo={(id) => {
                        setSelectedProductId(id);
                        setActiveTab('studiovideo');
                      }}
                      onGoCatalog={() => setActiveTab('catalog')}
                    />
                  )}

                  {activeTab === 'studiovideo' && (
                    <VideoStudioTab
                      products={products}
                      selectedProductId={selectedProductId}
                      aiProvider={aiProvider}
                      ollamaUrl={ollamaUrl}
                      ollamaModel={ollamaModel}
                      lmStudioUrl={lmStudioUrl}
                      pollinationsModel={pollinationsModel}
                      voiceProvider={voiceProvider}
                      onUpdateProduct={handleUpdateProduct}
                      onSendToPublish={(p, camp) => {
                        setSelectedProductId(p.id);
                        setLatestCampaign(camp);
                        setActiveTab('publish');
                      }}
                      onGoAddProduct={() => setActiveTab('addproduct')}
                    />
                  )}

                  {activeTab === 'doctor' && <DoctorTab />}

                  {activeTab === 'storefront' && <StorefrontAdminTab />}

                  {activeTab === 'catalog' && selectedProduct && (
                    <CatalogSection
                      products={products}
                      selectedProductId={selectedProduct.id}
                      onSelectProduct={(p) => setSelectedProductId(p.id)}
                      onAddProduct={handleAddProduct}
                      onGoSmartAdd={() => setActiveTab('addproduct')}
                      onUpdateProduct={handleUpdateProduct}
                      onSeedCatalog={handleSeedCatalog}
                      onDeleteProduct={handleDeleteProduct}
                      onSendToStudio={(p) => {
                        setSelectedProductId(p.id);
                        setActiveTab('studio');
                      }}
                      onSendToVideo={(p, camp) => {
                        setSelectedProductId(p.id);
                        if (camp) setLatestCampaign(camp);
                        setActiveTab('video');
                      }}
                      onSendToPublish={(p, camp) => {
                        setSelectedProductId(p.id);
                        if (camp) setLatestCampaign(camp);
                        setActiveTab('publish');
                      }}
                      aiProvider={aiProvider}
                      ollamaUrl={ollamaUrl}
                      ollamaModel={ollamaModel}
                      onCampaignGenerated={setLatestCampaign}
                      latestCampaign={latestCampaign}
                    />
                  )}

                  {activeTab === 'idea' && (
                    <IdeaFactoryTab
                      aiProvider={aiProvider}
                      ollamaUrl={ollamaUrl}
                      ollamaModel={ollamaModel}
                      lmStudioUrl={lmStudioUrl}
                      pollinationsModel={pollinationsModel}
                      voiceProvider={voiceProvider}
                      onAddProduct={handleAddProduct}
                      onSendToVideo={async (p, camp) => {
                        await handleAddProduct(p);
                        setLatestCampaign(camp);
                        setActiveTab('video');
                      }}
                      onSendToPublish={async (p, camp) => {
                        await handleAddProduct(p);
                        setLatestCampaign(camp);
                        setActiveTab('publish');
                      }}
                      onSendToQuote={async (p) => {
                        await handleAddProduct(p);
                        setActiveTab('quotes');
                      }}
                    />
                  )}

                  {activeTab === 'studio' && selectedProduct && (
                    <WhiteBackgroundStudio
                      product={selectedProduct}
                      onSaveProcessedImage={(id, url) => handleUpdateProductMedia(id, 'processedImageUrl', url)}
                      onSendToVideo={(p) => {
                        setSelectedProductId(p.id);
                        setActiveTab('video');
                      }}
                      onSendToPublish={(p) => {
                        setSelectedProductId(p.id);
                        setActiveTab('publish');
                      }}
                    />
                  )}

                  {activeTab === 'assets' && (
                    <AssetLibraryTab
                      products={products}
                      onGoVideoStudio={(p) => {
                        if (p) setSelectedProductId(p.id);
                        setActiveTab('studiovideo');
                      }}
                      onGoMontage={() => {
                        setMontageMode('editor');
                        setActiveTab('video');
                      }}
                    />
                  )}

                  {activeTab === 'flow' && (
                    <FlowBuilderTab
                      products={products}
                      onOpenAssets={() => setActiveTab('assets')}
                      onOpenPublish={() => setActiveTab('publish')}
                    />
                  )}

                  {activeTab === 'projects' && (
                    <ProjectManagerTab
                      products={products}
                      onOpenProjectTab={(tab, pid) => {
                        if (pid) setSelectedProductId(pid);
                        setActiveTab(tab);
                      }}
                    />
                  )}

                  {activeTab === 'video' && (
                    <div className="flex gap-2 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0D1424]/90 p-1.5 shadow-sm">
                      {([
                        ['editor', isEn ? 'Montage Editor' : 'محرر المونتاج', isEn ? 'Timeline · clips · text · music' : 'خط زمني · مقاطع · نصوص · موسيقى'],
                        ['templates', isEn ? 'Quick Templates' : 'قوالب سريعة', isEn ? '16 ready-made templates' : '16 قالب جاهز لمنتج واحد'],
                      ] as const).map(([id, l, h]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setMontageMode(id)}
                          className={`flex-1 rounded-xl px-4 py-2.5 text-start transition-all cursor-pointer ${
                            montageMode === id
                              ? 'bg-sky-500/15 border border-sky-500/35 text-slate-900 dark:text-white'
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <span className="block text-xs font-extrabold">{l}</span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">{h}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {activeTab === 'video' && montageMode === 'editor' && (
                    <MontageEditor
                      products={products}
                      selectedProductId={selectedProductId}
                      voiceProvider={voiceProvider}
                      onPublishVideo={async (url, pid) => {
                        const p = products.find((x) => x.id === pid);
                        if (p) await handleUpdateProduct({ ...p, videoUrl: url });
                        setSelectedProductId(pid);
                        setActiveTab('publish');
                      }}
                    />
                  )}

                  {activeTab === 'video' && montageMode === 'templates' && selectedProduct && (
                    <VideoMontageStudio
                      product={selectedProduct}
                      campaign={latestCampaign}
                      voiceProvider={voiceProvider}
                      quoteMontage={quoteMontage}
                      onClearQuoteMontage={() => setQuoteMontage(null)}
                      onVideoSaved={(id, url) => handleUpdateProductMedia(id, 'videoUrl', url)}
                      onSendToPublish={(p) => {
                        setSelectedProductId(p.id);
                        setActiveTab('publish');
                      }}
                    />
                  )}

                  {activeTab === 'quotes' && (
                    <CustomerQuoteSection
                      products={products}
                      savedQuotes={quotes}
                      onRefreshState={loadState}
                      onSendQuoteToMontage={(quoteImg, summary, firstProd) => {
                        if (firstProd) setSelectedProductId(firstProd.id);
                        setQuoteMontage({ imageUrl: quoteImg, summary });
                        setActiveTab('video');
                      }}
                    />
                  )}

                  {activeTab === 'publish' && selectedProduct && (
                    <AutoPublishCenter
                      products={products}
                      selectedProduct={selectedProduct}
                      campaign={latestCampaign}
                      posts={posts}
                      promotions={promotions}
                      socialStatus={socialStatus}
                      onRefreshState={loadState}
                      onOpenGuide={() => setActiveTab('windows')}
                    />
                  )}

                  {activeTab === 'assistant' && selectedProduct && (
                    <AIAssistantTab
                      aiProvider={aiProvider}
                      onChangeProvider={setAiProvider}
                      ollamaUrl={ollamaUrl}
                      ollamaModel={ollamaModel}
                      lmStudioUrl={lmStudioUrl}
                      pollinationsModel={pollinationsModel}
                      voiceProvider={voiceProvider}
                      selectedProduct={selectedProduct}
                      products={products}
                      onNavigate={setActiveTab}
                      onSendTextToPublish={(text) => {
                        setLatestCampaign({
                          title: selectedProduct.name,
                          facebookCaption: text,
                          tiktokCaption: text.slice(0, 260),
                          hashtags: ['#جنة_الحارث', '#بغداد', '#مضخات', '#شارع_سيد_سلطان_علي'],
                          videoHook: `${selectedProduct.name} — جودة وضمان جنة الحارث`,
                          videoSpecsBullets: [
                            selectedProduct.powerHp,
                            selectedProduct.maxHeadM,
                            selectedProduct.maxFlow,
                            selectedProduct.warranty,
                          ],
                          videoCta: `${COMPANY_PROFILE.address} — ${COMPANY_PROFILE.phone}`,
                          providerUsed: 'المستشار الذكي التفاعلي',
                        });
                        setActiveTab('publish');
                      }}
                    />
                  )}

                  {activeTab === 'ai' && selectedProduct && (
                    <OllamaAndAISection
                      aiProvider={aiProvider}
                      onChangeProvider={setAiProvider}
                      ollamaUrl={ollamaUrl}
                      onChangeOllamaUrl={setOllamaUrl}
                      ollamaModel={ollamaModel}
                      onChangeOllamaModel={setOllamaModel}
                      lmStudioUrl={lmStudioUrl}
                      onChangeLmStudioUrl={setLmStudioUrl}
                      pollinationsModel={pollinationsModel}
                      onChangePollinationsModel={setPollinationsModel}
                      voiceProvider={voiceProvider}
                      onChangeVoiceProvider={setVoiceProvider}
                      selectedProduct={selectedProduct}
                      onCampaignGenerated={setLatestCampaign}
                    />
                  )}

                  {activeTab === 'windows' && <WindowsAndGuideSection onRefreshState={loadState} />}
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            )}
          </main>
        </div>

        {/* Clean Studio Footer */}
        <footer className="border-t border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-[#070B14]/80 py-4 px-6 pb-24 lg:pb-4 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1600px] flex-col items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 sm:flex-row">
            <span>
              {COMPANY_PROFILE.name} — {COMPANY_PROFILE.address} — {COMPANY_PROFILE.phone}
            </span>
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-300" dir="ltr">
              Developed by Mustafa saad @6g.r
            </span>
          </div>
        </footer>

        <BottomNav active={activeTab} onChange={setActiveTab} isEn={isEn} />
        <SiteHelper currentTab={activeTab} onNavigate={setActiveTab} />
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onNavigate={setActiveTab}
          isEn={isEn}
          extra={[
            {
              id: 'x-theme',
              label: isEn ? 'Toggle dark/light theme' : 'تبديل الوضع الليلي / النهاري',
              hint: 'Theme',
              run: () => setIsDark((d) => !d),
            },
            {
              id: 'x-site',
              label: isEn ? 'Preview customer storefront' : 'معاينة معرض الزبائن',
              hint: '/store',
              run: () => window.open('/store', '_blank'),
            },
          ]}
        />
        <OfflineIndicator />
      </div>
    </LanguageContext.Provider>
  );
};

export default function App() {
  return (
    <ToastProvider>
      <StudioShell />
    </ToastProvider>
  );
}
