import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { INITIAL_PRODUCTS } from './data/catalog.ts';
import { type AppLang, LanguageContext, UI_TRANSLATIONS } from './i18n/translations.ts';
import { AIAssistantTab } from './components/AIAssistantTab.tsx';
import { ALL_NAV_ITEMS, BottomNav, SidebarNav } from './components/AppNav.tsx';
import { HomeDashboard } from './components/HomeDashboard.tsx';
import { PageHeader } from './components/PageHeader.tsx';
import { CommandPalette } from './components/CommandPalette.tsx';
import { SiteHelper } from './components/SiteHelper.tsx';
import type { NavTabId } from './data/siteHelp.ts';
import { OfflineIndicator } from './components/PWAInstallButton.tsx';
import { StudioSkeletonDashboard, ToastProvider, useToast } from './components/ui/StudioUI.tsx';
import { TitanTopBar } from './components/titan/TitanTopBar.tsx';
import { TitanTabBar, type WorkspaceTab } from './components/titan/TitanTabBar.tsx';
import { TitanInspector, type SystemMetricsSnapshot } from './components/titan/TitanInspector.tsx';
import { TitanStatusBar } from './components/titan/TitanStatusBar.tsx';
import type { TitanAccent } from './components/studios/TitanSettingsStudio.tsx';
import { KEYED_PROVIDERS } from './data/keyedProviders.ts';
import { AI_PROVIDER_CATALOG } from './data/providers.ts';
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

// Lazy-loaded heavy studios for 8GB RAM performance
const AutoPublishCenter = React.lazy(() => import('./components/AutoPublishCenter.tsx').then((m) => ({ default: m.AutoPublishCenter })));
const CatalogSection = React.lazy(() => import('./components/CatalogSection.tsx').then((m) => ({ default: m.CatalogSection })));
const CustomerQuoteSection = React.lazy(() => import('./components/CustomerQuoteSection.tsx').then((m) => ({ default: m.CustomerQuoteSection })));
const DoctorTab = React.lazy(() => import('./components/DoctorTab.tsx').then((m) => ({ default: m.DoctorTab })));
const IdeaFactoryTab = React.lazy(() => import('./components/IdeaFactoryTab.tsx').then((m) => ({ default: m.IdeaFactoryTab })));
const OllamaAndAISection = React.lazy(() => import('./components/OllamaAndAISection.tsx').then((m) => ({ default: m.OllamaAndAISection })));
const AssetLibraryTab = React.lazy(() => import('./components/AssetLibraryTab.tsx').then((m) => ({ default: m.AssetLibraryTab })));
const FlowBuilderTab = React.lazy(() => import('./components/FlowBuilderTab.tsx').then((m) => ({ default: m.FlowBuilderTab })));
const ProjectManagerTab = React.lazy(() => import('./components/ProjectManagerTab.tsx').then((m) => ({ default: m.ProjectManagerTab })));
const SmartProductTab = React.lazy(() => import('./components/SmartProductTab.tsx').then((m) => ({ default: m.SmartProductTab })));
const StorefrontAdminTab = React.lazy(() => import('./components/StorefrontAdminTab.tsx').then((m) => ({ default: m.StorefrontAdminTab })));
const VideoStudioTab = React.lazy(() => import('./components/VideoStudioTab.tsx').then((m) => ({ default: m.VideoStudioTab })));
const MontageEditor = React.lazy(() => import('./components/MontageEditor.tsx').then((m) => ({ default: m.MontageEditor })));
const VideoMontageStudio = React.lazy(() => import('./components/VideoMontageStudio.tsx').then((m) => ({ default: m.VideoMontageStudio })));
const WhiteBackgroundStudio = React.lazy(() => import('./components/WhiteBackgroundStudio.tsx').then((m) => ({ default: m.WhiteBackgroundStudio })));
const WindowsAndGuideSection = React.lazy(() => import('./components/WindowsAndGuideSection.tsx').then((m) => ({ default: m.WindowsAndGuideSection })));

// New SAAD NEXUS TITAN specialized studios
const AudioLabStudio = React.lazy(() => import('./components/studios/AudioLabStudio.tsx').then((m) => ({ default: m.AudioLabStudio })));
const ScriptLabStudio = React.lazy(() => import('./components/studios/ScriptLabStudio.tsx').then((m) => ({ default: m.ScriptLabStudio })));
const CharacterStudio = React.lazy(() => import('./components/studios/CharacterStudio.tsx').then((m) => ({ default: m.CharacterStudio })));
const MotionDesignStudio = React.lazy(() => import('./components/studios/MotionDesignStudio.tsx').then((m) => ({ default: m.MotionDesignStudio })));
const DesignStudio = React.lazy(() => import('./components/studios/DesignStudio.tsx').then((m) => ({ default: m.DesignStudio })));
const ExportStudio = React.lazy(() => import('./components/studios/ExportStudio.tsx').then((m) => ({ default: m.ExportStudio })));
const TitanSettingsStudio = React.lazy(() => import('./components/studios/TitanSettingsStudio.tsx').then((m) => ({ default: m.TitanSettingsStudio })));

// SAAD NEXUS OMEGA TITAN v30.0 studios
const AgentsCenterStudio = React.lazy(() => import('./components/studios/AgentsCenterStudio.tsx').then((m) => ({ default: m.AgentsCenterStudio })));
const ResearchCenterStudio = React.lazy(() => import('./components/studios/ResearchCenterStudio.tsx').then((m) => ({ default: m.ResearchCenterStudio })));
const TemplateMarketplaceStudio = React.lazy(() => import('./components/studios/TemplateMarketplaceStudio.tsx').then((m) => ({ default: m.TemplateMarketplaceStudio })));
const UniversalApiCenterStudio = React.lazy(() => import('./components/studios/UniversalApiCenterStudio.tsx').then((m) => ({ default: m.UniversalApiCenterStudio })));
const LocalAiCenterStudio = React.lazy(() => import('./components/studios/LocalAiCenterStudio.tsx').then((m) => ({ default: m.LocalAiCenterStudio })));

const SESSION_KEY = 'nexus_titan_session_v1';
const DEFAULT_FAVS: NavTabId[] = ['studiovideo', 'video', 'assistant', 'quotes', 'designstudio'];
const DEFAULT_TABS: WorkspaceTab[] = [{ id: 'home', pinned: true }, { id: 'studiovideo' }, { id: 'assistant' }];

const loadSession = () => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const StudioShell: React.FC = () => {
  const { notify } = useToast();
  const initialSession = loadSession();

  const [openTabs, setOpenTabs] = useState<WorkspaceTab[]>(
    Array.isArray(initialSession?.openTabs) && initialSession.openTabs.length > 0
      ? initialSession.openTabs
      : DEFAULT_TABS,
  );
  const [activeTab, setActiveTabState] = useState<NavTabId>(initialSession?.activeTab || 'home');
  const [navHistory, setNavHistory] = useState<NavTabId[]>([initialSession?.activeTab || 'home']);
  const [historyIdx, setHistoryIdx] = useState(0);

  const [favorites, setFavorites] = useState<NavTabId[]>(
    Array.isArray(initialSession?.favorites) ? initialSession.favorites : DEFAULT_FAVS,
  );
  const [recents, setRecents] = useState<NavTabId[]>(
    Array.isArray(initialSession?.recents) ? initialSession.recents : ['home'],
  );

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => localStorage.getItem('jhc_sidebar_collapsed') === '1',
  );
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(
    () => localStorage.getItem('titan_inspector_open') !== '0',
  );
  const [isDark, setIsDark] = useState<boolean>(() => localStorage.getItem('jhc_theme') !== 'light');
  const [accent, setAccent] = useState<TitanAccent>(() => {
    const saved = localStorage.getItem('titan_accent');
    return saved === 'violet' || saved === 'cyan' ? saved : 'blue';
  });
  const [lowRamMode, setLowRamMode] = useState<boolean>(() => localStorage.getItem('titan_low_ram') === '1');
  const [lang, setLang] = useState<AppLang>(() => (localStorage.getItem('jhc_lang') === 'en' ? 'en' : 'ar'));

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
  const [metrics, setMetrics] = useState<SystemMetricsSnapshot | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [online, setOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);

  const isEn = lang === 'en';
  const t = UI_TRANSLATIONS[lang];
  const keylessCount =
    AI_PROVIDER_CATALOG.filter((p) => p.group === 'cloud-free').length +
    KEYED_PROVIDERS.filter((p) => p.keyOptional).length;

  // Multi-tab navigate with session + history tracking
  const navigateTo = useCallback((id: NavTabId, pushHistory = true) => {
    setActiveTabState(id);
    setOpenTabs((prev) => (prev.some((t) => t.id === id) ? prev : [...prev, { id }]));
    setRecents((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 6));
    if (pushHistory) {
      setNavHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        if (sliced[sliced.length - 1] === id) return sliced;
        const next = [...sliced, id].slice(-25);
        setHistoryIdx(next.length - 1);
        return next;
      });
    }
  }, [historyIdx]);

  const undoNav = useCallback(() => {
    if (historyIdx <= 0) return;
    const nextIdx = historyIdx - 1;
    setHistoryIdx(nextIdx);
    navigateTo(navHistory[nextIdx], false);
  }, [historyIdx, navHistory, navigateTo]);

  const redoNav = useCallback(() => {
    if (historyIdx >= navHistory.length - 1) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    navigateTo(navHistory[nextIdx], false);
  }, [historyIdx, navHistory, navigateTo]);

  const closeTab = useCallback((id: NavTabId) => {
    setOpenTabs((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((x) => x.id !== id);
      if (activeTab === id && next.length > 0) {
        setActiveTabState(next[next.length - 1].id);
      }
      return next;
    });
  }, [activeTab]);

  const togglePinTab = useCallback((id: NavTabId) => {
    setOpenTabs((prev) => prev.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t)));
  }, []);

  const reorderTabs = useCallback((fromIdx: number, toIdx: number) => {
    setOpenTabs((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  }, []);

  const toggleFavorite = useCallback((id: NavTabId) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const reorderFavorites = useCallback((fromIdx: number, toIdx: number) => {
    setFavorites((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  }, []);

  const toggleLang = useCallback(() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar')), []);
  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('jhc_sidebar_collapsed', next ? '1' : '0');
      return next;
    });
  }, []);
  const toggleInspector = useCallback(() => {
    setInspectorOpen((prev) => {
      const next = !prev;
      localStorage.setItem('titan_inspector_open', next ? '1' : '0');
      return next;
    });
  }, []);

  // Persist session state
  useEffect(() => {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ openTabs, activeTab, favorites, recents }));
    } catch {
      // ignore
    }
  }, [openTabs, activeTab, favorites, recents]);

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
    document.documentElement.setAttribute('data-titan-accent', accent);
    localStorage.setItem('titan_accent', accent);
  }, [accent]);

  useEffect(() => {
    document.documentElement.classList.toggle('titan-low-ram', lowRamMode);
    localStorage.setItem('titan_low_ram', lowRamMode ? '1' : '0');
  }, [lowRamMode]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'en' ? 'ltr' : 'rtl';
    localStorage.setItem('jhc_lang', lang);
  }, [lang]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        toggleInspector();
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        undoNav();
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        redoNav();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleSidebar, toggleInspector, undoNav, redoNav]);

  // Real online/offline listener
  useEffect(() => {
    const onUp = () => setOnline(true);
    const onDown = () => setOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  const loadMetrics = useCallback(async () => {
    setMetricsLoading(true);
    try {
      const r = await fetch('/api/system/metrics');
      if (r.ok) setMetrics(await r.json());
    } catch {
      // ignore offline
    } finally {
      setMetricsLoading(false);
    }
  }, []);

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
    loadMetrics();
    const timer = setInterval(loadState, 15000);
    const mTimer = setInterval(loadMetrics, 30000);
    return () => {
      clearInterval(timer);
      clearInterval(mTimer);
    };
  }, [loadState, loadMetrics]);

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
      notify(isEn ? 'Product saved' : 'تم حفظ المنتج بالكتالوج', { description: product.name, kind: 'success' });
    } catch {
      notify(isEn ? 'Saved locally' : 'تم الحفظ مؤقتاً بالواجهة', { description: product.name, kind: 'info' });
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
      notify(isEn ? 'Product removed' : 'تم حذف المنتج', { kind: 'success' });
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
      if (res.ok) notify(isEn ? 'Changes saved' : 'تم تحديث بيانات المنتج', { kind: 'success' });
    } catch {
      notify(isEn ? 'Updated locally' : 'تم التحديث محلياً', { kind: 'info' });
    }
  };

  const handleSeedCatalog = async () => {
    try {
      const res = await fetch('/api/products/seed-defaults', { method: 'POST' });
      const data = await res.json();
      if (Array.isArray(data.products) && data.products.length > 0) setProducts(data.products);
      notify(isEn ? 'Catalog restored' : 'تمت استعادة المنتجات الأساسية', { kind: 'success' });
    } catch {
      notify(isEn ? 'Restored locally' : 'تمت الاستعادة محلياً', { kind: 'info' });
    }
  };

  const handleUpdateProductMedia = async (productId: string, field: 'processedImageUrl' | 'videoUrl', url: string) => {
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, [field]: url } : p)));
    try {
      await fetch(`/api/products/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: url }),
      });
      notify(isEn ? 'Media saved to product' : 'تم حفظ الوسائط وربطها بالمنتج', { kind: 'success' });
    } catch {
      // ignore
    }
  };

  return (
    <LanguageContext.Provider value={{ lang, isEn, t, toggleLang }}>
      <div
        dir={isEn ? 'ltr' : 'rtl'}
        className="studio-shell flex h-screen flex-col overflow-hidden text-slate-900 dark:text-slate-100 bg-[#f2f4f8] dark:bg-[#06070b]"
      >
        {/* A. Premium Top Bar */}
        <TitanTopBar
          products={products}
          selectedProduct={selectedProduct}
          onSelectProduct={setSelectedProductId}
          quotes={quotes}
          posts={posts}
          keylessCount={keylessCount}
          isEn={isEn}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          onToggleLang={toggleLang}
          onOpenPalette={() => setPaletteOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={toggleSidebar}
          inspectorOpen={inspectorOpen}
          onToggleInspector={toggleInspector}
          canUndoNav={historyIdx > 0}
          canRedoNav={historyIdx < navHistory.length - 1}
          onUndoNav={undoNav}
          onRedoNav={redoNav}
          onNavigate={(id) => navigateTo(id)}
          online={online}
          serverRamMb={metrics?.procRssMb}
        />

        {/* Multi-Tab Desktop Strip */}
        <TitanTabBar
          tabs={openTabs}
          activeTab={activeTab}
          allMeta={ALL_NAV_ITEMS}
          isEn={isEn}
          onActivate={(id) => navigateTo(id)}
          onClose={closeTab}
          onTogglePin={togglePinTab}
          onReorder={reorderTabs}
          onOpenPicker={() => setPaletteOpen(true)}
        />

        {/* B + C + D: Sidebar + Main Canvas + Right Inspector */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <SidebarNav
            active={activeTab}
            onChange={(id) => navigateTo(id)}
            isEn={isEn}
            collapsed={sidebarCollapsed}
            favorites={favorites}
            recents={recents}
            onToggleFavorite={toggleFavorite}
            onReorderFavorites={reorderFavorites}
          />

          <main className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-6 py-5 pb-24 lg:pb-8">
            <div className="mx-auto max-w-[1440px]">
              {loadingState ? (
                <StudioSkeletonDashboard />
              ) : (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={lowRamMode ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={lowRamMode ? undefined : { opacity: 0 }}
                    transition={{ duration: lowRamMode ? 0 : 0.14, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    <PageHeader tab={activeTab} isEn={isEn} />

                    <Suspense fallback={<StudioSkeletonDashboard />}>
                      {activeTab === 'home' && (
                        <HomeDashboard
                          products={products}
                          quotes={quotes}
                          posts={posts}
                          favorites={favorites}
                          onNavigate={(id) => navigateTo(id)}
                          onSelectProduct={setSelectedProductId}
                          isEn={isEn}
                        />
                      )}

                      {activeTab === 'audiolab' && (
                        <AudioLabStudio
                          voiceProvider={voiceProvider}
                          onChangeVoiceProvider={setVoiceProvider}
                          isEn={isEn}
                        />
                      )}

                      {activeTab === 'scriptlab' && (
                        <ScriptLabStudio
                          aiProvider={aiProvider}
                          ollamaUrl={ollamaUrl}
                          ollamaModel={ollamaModel}
                          lmStudioUrl={lmStudioUrl}
                          pollinationsModel={pollinationsModel}
                          selectedProduct={selectedProduct}
                          onSendToAudio={(scriptText) => {
                            try {
                              localStorage.setItem('nexus_pending_tts', scriptText);
                            } catch {
                              // ignore
                            }
                            navigateTo('audiolab');
                          }}
                          isEn={isEn}
                        />
                      )}

                      {activeTab === 'characters' && <CharacterStudio isEn={isEn} />}
                      {activeTab === 'motionlab' && <MotionDesignStudio isEn={isEn} />}
                      {activeTab === 'designstudio' && (
                        <DesignStudio products={products} selectedProduct={selectedProduct} isEn={isEn} />
                      )}
                      {activeTab === 'exportstudio' && <ExportStudio products={products} isEn={isEn} />}

                      {activeTab === 'agents' && (
                        <AgentsCenterStudio
                          aiProvider={aiProvider}
                          ollamaUrl={ollamaUrl}
                          ollamaModel={ollamaModel}
                          lmStudioUrl={lmStudioUrl}
                          pollinationsModel={pollinationsModel}
                          onNavigate={(id) => navigateTo(id)}
                          isEn={isEn}
                        />
                      )}

                      {activeTab === 'research' && (
                        <ResearchCenterStudio
                          aiProvider={aiProvider}
                          ollamaUrl={ollamaUrl}
                          ollamaModel={ollamaModel}
                          lmStudioUrl={lmStudioUrl}
                          pollinationsModel={pollinationsModel}
                          onSendToScript={(text) => {
                            try {
                              localStorage.setItem('nexus_pending_tts', text);
                              localStorage.setItem('jhc_pending_prompt', text);
                            } catch {
                              // ignore
                            }
                            navigateTo('scriptlab');
                          }}
                          isEn={isEn}
                        />
                      )}

                      {activeTab === 'templates' && (
                        <TemplateMarketplaceStudio
                          onUseTemplate={(tab, prompt) => {
                            try {
                              localStorage.setItem('jhc_pending_prompt', prompt);
                              localStorage.setItem('nexus_pending_tts', prompt);
                            } catch {
                              // ignore
                            }
                            navigateTo(tab);
                          }}
                          isEn={isEn}
                        />
                      )}

                      {activeTab === 'apibridge' && (
                        <UniversalApiCenterStudio
                          isEn={isEn}
                          onUseIdea={(text) => {
                            try {
                              localStorage.setItem('jhc_pending_prompt', text);
                              localStorage.setItem('nexus_pending_tts', text);
                            } catch {
                              // ignore
                            }
                            navigateTo('scriptlab');
                          }}
                        />
                      )}

                      {activeTab === 'localai' && (
                        <LocalAiCenterStudio
                          isEn={isEn}
                          onNavigate={(id) => navigateTo(id)}
                        />
                      )}

                      {activeTab === 'settings' && (
                        <TitanSettingsStudio
                          isDark={isDark}
                          onToggleTheme={() => setIsDark((d) => !d)}
                          isEn={isEn}
                          onToggleLang={toggleLang}
                          accent={accent}
                          onChangeAccent={setAccent}
                          lowRamMode={lowRamMode}
                          onToggleLowRam={() => setLowRamMode((v) => !v)}
                          aiProvider={aiProvider}
                          onChangeProvider={setAiProvider}
                          voiceProvider={voiceProvider}
                          onChangeVoiceProvider={setVoiceProvider}
                          metrics={metrics}
                          onNavigate={(id) => navigateTo(id)}
                        />
                      )}

                      {activeTab === 'addproduct' && (
                        <SmartProductTab
                          onSave={handleAddProduct}
                          onGoVideo={(id) => { setSelectedProductId(id); navigateTo('studiovideo'); }}
                          onGoCatalog={() => navigateTo('catalog')}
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
                            navigateTo('publish');
                          }}
                          onGoAddProduct={() => navigateTo('addproduct')}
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
                          onGoSmartAdd={() => navigateTo('addproduct')}
                          onUpdateProduct={handleUpdateProduct}
                          onSeedCatalog={handleSeedCatalog}
                          onDeleteProduct={handleDeleteProduct}
                          onSendToStudio={(p) => { setSelectedProductId(p.id); navigateTo('studio'); }}
                          onSendToVideo={(p, camp) => {
                            setSelectedProductId(p.id);
                            if (camp) setLatestCampaign(camp);
                            navigateTo('video');
                          }}
                          onSendToPublish={(p, camp) => {
                            setSelectedProductId(p.id);
                            if (camp) setLatestCampaign(camp);
                            navigateTo('publish');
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
                            navigateTo('video');
                          }}
                          onSendToPublish={async (p, camp) => {
                            await handleAddProduct(p);
                            setLatestCampaign(camp);
                            navigateTo('publish');
                          }}
                          onSendToQuote={async (p) => {
                            await handleAddProduct(p);
                            navigateTo('quotes');
                          }}
                        />
                      )}

                      {activeTab === 'studio' && selectedProduct && (
                        <WhiteBackgroundStudio
                          product={selectedProduct}
                          onSaveProcessedImage={(id, url) => handleUpdateProductMedia(id, 'processedImageUrl', url)}
                          onSendToVideo={(p) => { setSelectedProductId(p.id); navigateTo('video'); }}
                          onSendToPublish={(p) => { setSelectedProductId(p.id); navigateTo('publish'); }}
                        />
                      )}

                      {activeTab === 'assets' && (
                        <AssetLibraryTab
                          products={products}
                          onGoVideoStudio={(p) => {
                            if (p) setSelectedProductId(p.id);
                            navigateTo('studiovideo');
                          }}
                          onGoMontage={() => {
                            setMontageMode('editor');
                            navigateTo('video');
                          }}
                        />
                      )}

                      {activeTab === 'flow' && (
                        <FlowBuilderTab
                          products={products}
                          onOpenAssets={() => navigateTo('assets')}
                          onOpenPublish={() => navigateTo('publish')}
                        />
                      )}

                      {activeTab === 'projects' && (
                        <ProjectManagerTab
                          products={products}
                          onOpenProjectTab={(tab, pid) => {
                            if (pid) setSelectedProductId(pid);
                            navigateTo(tab);
                          }}
                        />
                      )}

                      {activeTab === 'video' && (
                        <div className="flex gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b0d14] p-1">
                          {([
                            ['editor', isEn ? 'Cinema Timeline' : 'محرر المونتاج والخط الزمني', isEn ? 'Clips · text · audio · FX' : 'خط زمني · مقاطع · نصوص · صوت'],
                            ['templates', isEn ? 'Quick Templates' : 'قوالب سريعة', isEn ? '16 ready-made templates' : '16 قالب جاهز'],
                          ] as const).map(([id, l, h]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setMontageMode(id)}
                              className={`flex-1 rounded-lg px-4 py-2 text-start transition-colors cursor-pointer ${
                                montageMode === id
                                  ? 'bg-blue-500/15 border border-blue-500/35 text-slate-900 dark:text-white'
                                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                              }`}
                            >
                              <span className="block text-xs font-extrabold">{l}</span>
                              <span className="block text-[11px] text-slate-500">{h}</span>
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
                            navigateTo('publish');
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
                          onSendToPublish={(p) => { setSelectedProductId(p.id); navigateTo('publish'); }}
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
                            navigateTo('video');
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
                          onOpenGuide={() => navigateTo('windows')}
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
                          onNavigate={(id) => navigateTo(id)}
                          onSendTextToPublish={(text) => {
                            setLatestCampaign({
                              title: selectedProduct.name,
                              facebookCaption: text,
                              tiktokCaption: text.slice(0, 260),
                              hashtags: ['#جنة_الحارث', '#بغداد', '#مضخات'],
                              videoHook: selectedProduct.name,
                              videoSpecsBullets: [selectedProduct.powerHp, selectedProduct.maxHeadM, selectedProduct.maxFlow, selectedProduct.warranty],
                              videoCta: selectedProduct.name,
                              providerUsed: 'NEXUS AI',
                            });
                            navigateTo('publish');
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
            </div>
          </main>

          {/* D. Right Contextual Inspector */}
          <TitanInspector
            open={inspectorOpen}
            onClose={toggleInspector}
            activeTab={activeTab}
            selectedProduct={selectedProduct}
            openTabs={openTabs}
            aiProvider={aiProvider}
            onChangeProvider={setAiProvider}
            voiceProvider={voiceProvider}
            onChangeVoiceProvider={setVoiceProvider}
            ollamaUrl={ollamaUrl}
            onChangeOllamaUrl={setOllamaUrl}
            ollamaModel={ollamaModel}
            onChangeOllamaModel={setOllamaModel}
            onNavigate={(id) => navigateTo(id)}
            metrics={metrics}
            onRefreshMetrics={loadMetrics}
            metricsLoading={metricsLoading}
            lowRamMode={lowRamMode}
            onToggleLowRam={() => setLowRamMode((v) => !v)}
            isEn={isEn}
          />
        </div>

        {/* E. Compact Bottom Status Bar (Real Data Only) */}
        <TitanStatusBar
          activeTab={activeTab}
          aiProvider={aiProvider}
          productsCount={products.length}
          quotesCount={quotes.length}
          metrics={metrics}
          online={online}
          isEn={isEn}
          onClickMetrics={() => { setInspectorOpen(true); loadMetrics(); }}
          onClickAI={() => navigateTo('ai')}
        />

        <BottomNav active={activeTab} onChange={(id) => navigateTo(id)} isEn={isEn} />
        <SiteHelper currentTab={activeTab} onNavigate={(id) => navigateTo(id)} />
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onNavigate={(id) => navigateTo(id)}
          isEn={isEn}
          extra={[
            { id: 'x-theme', label: isEn ? 'Toggle Obsidian / Light theme' : 'تبديل المظهر الداكن / الفاتح', hint: 'Theme', run: () => setIsDark((d) => !d) },
            { id: 'x-inspector', label: isEn ? 'Toggle Right Inspector' : 'إظهار / إخفاء لوحة الخصائص', hint: 'Ctrl+I', run: toggleInspector },
            { id: 'x-sidebar', label: isEn ? 'Toggle Left Sidebar' : 'طي / توسيع القائمة الجانبية', hint: 'Ctrl+B', run: toggleSidebar },
            { id: 'x-lite', label: isEn ? 'Toggle 8GB RAM Lite Mode' : 'تبديل وضع الأداء 8GB RAM', hint: 'Perf', run: () => setLowRamMode((v) => !v) },
            { id: 'x-site', label: isEn ? 'Preview customer storefront' : 'معاينة معرض الزبائن', hint: '/store', run: () => window.open('/store', '_blank') },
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
