import React, { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Clapperboard,
  Cpu,
  Download,
  FileText,
  Globe,
  Layers,
  LogOut,
  Search,
  Store,
  Moon,
  Paintbrush,
  Send,
  Sparkles,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { COMPANY_PROFILE, INITIAL_PRODUCTS } from './data/catalog.ts';
import { type AppLang, LanguageContext, UI_TRANSLATIONS } from './i18n/translations.ts';
import { AutoPublishCenter } from './components/AutoPublishCenter.tsx';
import { AIAssistantTab } from './components/AIAssistantTab.tsx';
import { CatalogSection } from './components/CatalogSection.tsx';
import { CustomerQuoteSection } from './components/CustomerQuoteSection.tsx';
import { IdeaFactoryTab } from './components/IdeaFactoryTab.tsx';
import { AI_PROVIDER_CATALOG } from './data/providers.ts';
import { OllamaAndAISection } from './components/OllamaAndAISection.tsx';
import { BottomNav, SidebarNav } from './components/AppNav.tsx';
import { HomeDashboard } from './components/HomeDashboard.tsx';
import { DoctorTab } from './components/DoctorTab.tsx';
import { StorefrontAdminTab } from './components/StorefrontAdminTab.tsx';
import { SmartProductTab } from './components/SmartProductTab.tsx';
import { VideoStudioTab } from './components/VideoStudioTab.tsx';
import { MontageEditor } from './components/MontageEditor.tsx';
import { PageHeader } from './components/PageHeader.tsx';
import { CommandPalette } from './components/CommandPalette.tsx';
import { SiteHelper } from './components/SiteHelper.tsx';
import type { NavTabId } from './data/siteHelp.ts';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton.tsx';
import { VideoMontageStudio } from './components/VideoMontageStudio.tsx';
import { WhiteBackgroundStudio } from './components/WhiteBackgroundStudio.tsx';
import { WindowsAndGuideSection } from './components/WindowsAndGuideSection.tsx';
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

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('jhc_theme') === 'dark';
    }
    return false;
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
  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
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
      if (Array.isArray(data.products) && data.products.length > 0) {
        setProducts(data.products);
      }
      if (Array.isArray(data.posts)) {
        setPosts(data.posts);
      }
      if (Array.isArray(data.promotions)) {
        setPromotions(data.promotions);
      }
      if (Array.isArray(data.quotes)) {
        setQuotes(data.quotes);
      }
      if (data.socialStatus) {
        setSocialStatus(data.socialStatus);
      }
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
      await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
      });
    } catch {
      // Kept locally
    }
  };

  const handleDeleteProduct = async (id: string) => {
    setProducts((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (selectedProductId === id && next.length > 0) {
        setSelectedProductId(next[0].id);
      }
      return next;
    });
    try {
      await fetch(`/api/products/${id}`, { method: 'DELETE' });
    } catch {
      // ignore
    }
  };

  const handleUpdateProduct = async (updated: ProductItem) => {
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    try {
      await fetch(`/api/products/${updated.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
    } catch {
      // ignore
    }
  };

  const handleSeedCatalog = async () => {
    try {
      const res = await fetch('/api/products/seed-defaults', { method: 'POST' });
      const data = await res.json();
      if (Array.isArray(data.products) && data.products.length > 0) {
        setProducts(data.products);
      }
    } catch {
      // fallback merge locally
      setProducts((prev) => {
        const ids = new Set(prev.map((p) => p.id));
        const missing = INITIAL_PRODUCTS.filter((p) => !ids.has(p.id));
        return [...prev, ...missing];
      });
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
    } catch {
      // ignore
    }
  };

  return (
    <LanguageContext.Provider value={{ lang, isEn, t, toggleLang }}>
      <div
        dir={isEn ? 'ltr' : 'rtl'}
        className="admin-shell min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors"
      >
      {/* الهيدر الخفيف: الهوية + المنتج الحالي + الأدوات السريعة */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 dark:border-slate-800/90 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl shadow-2xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 h-14">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 font-display text-base sm:text-lg font-extrabold tracking-tight text-blue-900 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src={COMPANY_PROFILE.logoUrl}
              alt={t.brandShort}
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white object-contain p-0.5"
            />
            <span>{t.brandShort}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            title={isEn ? 'Active product — click to change' : 'المنتج الحالي — اضغط للتغيير'}
            className="hidden sm:inline-flex min-w-0 max-w-[26rem] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs cursor-pointer hover:border-blue-400 transition-colors"
          >
            <Layers className="w-3.5 h-3.5 shrink-0 text-blue-700 dark:text-blue-400" />
            <span className="text-slate-500 dark:text-slate-400 shrink-0">{t.activeProduct}</span>
            <strong className="truncate text-slate-900 dark:text-slate-100">{selectedProduct?.name}</strong>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label={isEn ? 'Search' : 'بحث وانتقال سريع'}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 h-9 text-xs font-semibold text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span className="hidden md:inline">{isEn ? 'Search' : 'بحث'}</span>
              <kbd className="hidden lg:inline rounded border border-slate-300 dark:border-slate-600 px-1 text-[10px]">Ctrl K</kbd>
            </button>
            <button
              type="button"
              onClick={toggleLang}
              aria-label="تبديل اللغة العربية والإنجليزية"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 h-9 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <span className="hidden sm:inline">{t.langSwitch}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label="تبديل الوضع الليلي والنهاري"
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-9 h-9 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              title={isEn ? 'Customer site' : 'واجهة الزبون'}
              className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 h-9 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              <Store className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <span className="hidden md:inline">{isEn ? 'Customer site' : 'واجهة الزبون'}</span>
            </a>
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
                window.location.reload();
              }}
              title={isEn ? 'Log out' : 'تسجيل الخروج'}
              aria-label={isEn ? 'Log out' : 'تسجيل الخروج'}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-9 h-9 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-slate-700 dark:text-slate-200" />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 items-start gap-6 px-4 sm:px-6 py-6 pb-24 lg:pb-6">
        <SidebarNav active={activeTab} onChange={setActiveTab} isEn={isEn} />
        <main className="min-w-0 flex-1 space-y-6">
        {/* Company Identity, Dark Mode & Language Toggle, PWA Install & Business Inventory Strip */}
        {activeTab === 'home' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="h-1.5 w-full bg-gradient-to-l from-blue-800 via-sky-500 to-emerald-600" />
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-4">
                <img
                  src={COMPANY_PROFILE.logoUrl}
                  alt={COMPANY_PROFILE.name}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-lg border border-slate-200 dark:border-slate-700 bg-white object-contain p-1 shrink-0"
                />
                <div className="min-w-0">
                  <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 text-balance">
                    {isEn ? COMPANY_PROFILE.englishName : COMPANY_PROFILE.name}
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {isEn ? 'Baghdad — Sayed Sultan Ali St.' : COMPANY_PROFILE.address} · {t.phoneLabel}{' '}
                    <span className="font-mono tabular-nums font-bold text-blue-800 dark:text-blue-400" dir="ltr">
                      {COMPANY_PROFILE.phone}
                    </span>{' '}
                    · {t.heroSubtitle}
                  </p>
                </div>
              </div>

            </div>

            <div
              className={`grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 ${isEn ? 'md:divide-x' : 'md:divide-x md:divide-x-reverse'} divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 pt-3`}
            >
              <div className="px-2 py-1.5 sm:px-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.statProducts}</div>
                <div className="mt-0.5 text-base font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                  {products.length} {t.statProductsUnit}
                </div>
              </div>
              <div className="px-2 py-1.5 sm:px-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.statQuotes}</div>
                <div className="mt-0.5 text-base font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                  {quotes.length} {t.statQuotesUnit}
                </div>
              </div>
              <div className="px-2 py-1.5 sm:px-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.statPosts}</div>
                <div className="mt-0.5 text-base font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                  {posts.length} {t.statPostsUnit}
                </div>
              </div>
              <div className="px-2 py-1.5 sm:px-3">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.statEngines}</div>
                  <div className="mt-0.5 text-xs sm:text-sm font-bold tabular-nums text-blue-800 dark:text-blue-400">
                    {t.statEnginesValue.replace(/\d+/, String(AI_PROVIDER_CATALOG.length))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        )}

        {loadingState ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {t.loadingText}
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
            >
            <PageHeader tab={activeTab} isEn={isEn} />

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

            {activeTab === 'home' && <HomeDashboard onNavigate={setActiveTab} isEn={isEn} />}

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

            {activeTab === 'video' && (
              <div className="flex gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-sm">
                {([['editor', 'محرر المونتاج', 'خط زمني · مقاطع · نصوص · موسيقى'], ['templates', 'قوالب سريعة', '16 قالب جاهز لمنتج واحد']] as const).map(([id, l, h]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMontageMode(id)}
                    className={`flex-1 rounded-xl px-4 py-2 text-start cursor-pointer ${montageMode === id ? 'bg-blue-700 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                  >
                    <span className="block text-xs font-extrabold">{l}</span>
                    <span className={`block text-[10px] ${montageMode === id ? 'text-blue-100' : 'text-slate-400'}`}>{h}</span>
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
            </motion.div>
          </AnimatePresence>
        )}
        </main>
      </div>

      {/* Main UI Footer — Developer attribution visible on UI only as requested */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-4 px-6 pb-20 lg:pb-4">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 sm:flex-row">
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
          { id: 'x-theme', label: isEn ? 'Toggle dark mode' : 'تبديل الوضع الليلي', hint: 'Ctrl K', run: () => setIsDark((d) => !d) },
          { id: 'x-site', label: isEn ? 'Open customer site' : 'فتح واجهة الزبون', hint: '/', run: () => window.open('/', '_blank') },
        ]}
      />
      <OfflineIndicator />
      </div>
    </LanguageContext.Provider>
  );
}
