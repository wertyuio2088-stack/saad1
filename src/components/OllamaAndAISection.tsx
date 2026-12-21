import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Globe,
  ImagePlus,
  KeyRound,
  Loader2,
  Mic,
  RefreshCw,
  Save,
  Search,
  Server,
  Sparkles,
  Terminal,
  Volume2,
  Zap,
} from 'lucide-react';
import { OLLAMA_MODEL_CATALOG } from '../data/catalog.ts';
import { ProviderKeysPanel } from './ProviderKeysPanel.tsx';
import {
  AI_PROVIDER_CATALOG,
  type AiProviderGroup,
  IMAGE_ENGINE_CATALOG,
  VOICE_PROVIDER_CATALOG,
} from '../data/providers.ts';
import type {
  AIProvider,
  GeneratedCampaign,
  ImageEngineId,
  OllamaModelInfo,
  ProductItem,
  SmartSearchResponse,
  VoiceProvider,
} from '../types.ts';

interface OllamaAndAISectionProps {
  aiProvider: AIProvider;
  onChangeProvider: (p: AIProvider) => void;
  ollamaUrl: string;
  onChangeOllamaUrl: (url: string) => void;
  ollamaModel: string;
  onChangeOllamaModel: (m: string) => void;
  lmStudioUrl: string;
  onChangeLmStudioUrl: (url: string) => void;
  pollinationsModel: string;
  onChangePollinationsModel: (m: string) => void;
  voiceProvider: VoiceProvider;
  onChangeVoiceProvider: (v: VoiceProvider) => void;
  selectedProduct: ProductItem;
  onCampaignGenerated: (c: GeneratedCampaign) => void;
}

const POLLINATIONS_MODELS = [
  { id: 'openai', label: 'GPT-4o Mini (مجاني بدون مفتاح)' },
  { id: 'openai-large', label: 'GPT-4o Large (مجاني)' },
  { id: 'deepseek', label: 'DeepSeek V3 (مجاني)' },
  { id: 'deepseek-reasoning', label: 'DeepSeek R1 Reasoning (مجاني)' },
  { id: 'qwen-coder', label: 'Qwen 2.5 (مجاني)' },
  { id: 'llama', label: 'Llama 3.3 (مجاني)' },
  { id: 'mistral', label: 'Mistral Small (مجاني)' },
  { id: 'searchgpt', label: 'SearchGPT بحث حي (مجاني)' },
  { id: 'phi', label: 'Microsoft Phi-4 (مجاني)' },
  { id: 'claude-hybridspace', label: 'Claude Hybrid Cloud (مجاني)' },
];

export const OllamaAndAISection: React.FC<OllamaAndAISectionProps> = ({
  aiProvider,
  onChangeProvider,
  ollamaUrl,
  onChangeOllamaUrl,
  ollamaModel,
  onChangeOllamaModel,
  lmStudioUrl,
  onChangeLmStudioUrl,
  pollinationsModel,
  onChangePollinationsModel,
  voiceProvider,
  onChangeVoiceProvider,
  selectedProduct,
  onCampaignGenerated,
}) => {
  const [models, setModels] = useState<OllamaModelInfo[]>(OLLAMA_MODEL_CATALOG);
  const [ollamaConnected, setOllamaConnected] = useState(false);
  const [checkingOllama, setCheckingOllama] = useState(false);
  const [capFilter, setCapFilter] = useState<string>('الكل');
  const [pullingId, setPullingId] = useState<string>('');
  const [testTone, setTestTone] = useState('عراقي احترافي مقنع للتجار والمزارع');
  const [testResult, setTestResult] = useState<GeneratedCampaign | null>(null);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState('');

  // Smart Web & Technical Search State
  const [searchQuery, setSearchQuery] = useState('مواصفات مضخة لطش إيطالي 3 حصان دبل بشارة واستخداماتها الزراعية');
  const [searchMode, setSearchMode] = useState<'comprehensive' | 'compare' | 'pump-calc' | 'live-web'>('comprehensive');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<SmartSearchResponse | null>(null);

  // Voice / TTS Test State
  const [ttsText, setTtsText] = useState(
    `متوفر الآن في شركة جنة الحارث للتجارة العامة: ${selectedProduct.name}، منشأ ${selectedProduct.origin}، بغداد شارع سيد سلطان علي، للطلب اتصل على 07713213240.`,
  );
  const [geminiVoice, setGeminiVoice] = useState('Kore');
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsAudioUrl, setTtsAudioUrl] = useState('');
  const [ttsProviderLabel, setTtsProviderLabel] = useState('');

  // Free AI Promotional Image Generator State (18 Free Engines & 12 Studio Styles)
  const [imgPrompt, setImgPrompt] = useState(
    `Heavy duty ${selectedProduct.origin} centrifugal water pump and electric motor on clean white commercial showroom floor, ultra sharp industrial photography`,
  );
  const [imgStyle, setImgStyle] = useState('commercial studio white background');
  const [imgModel, setImgModel] = useState<ImageEngineId>('flux');
  const [imgSize, setImgSize] = useState<'1024x1024' | '720x1280' | '1280x720'>('1024x1024');
  const [imgLoading, setImgLoading] = useState(false);
  const [generatedImgUrl, setGeneratedImgUrl] = useState('');
  const [generatedImgProvider, setGeneratedImgProvider] = useState('');

  // Provider filters & custom API config
  const [providerGroupFilter, setProviderGroupFilter] = useState<'all' | AiProviderGroup>('all');
  const [providerSearch, setProviderSearch] = useState('');
  const [voiceFilter, setVoiceFilter] = useState<'all' | 'ar' | 'en' | 'local'>('all');
  const [customBaseUrl, setCustomBaseUrl] = useState('');
  const [customModel, setCustomModel] = useState('gpt-4o-mini');
  const [customApiKey, setCustomApiKey] = useState('');
  const [groqApiKey, setGroqApiKey] = useState('');
  const [openrouterApiKey, setOpenrouterApiKey] = useState('');
  const [huggingfaceApiKey, setHuggingfaceApiKey] = useState('');
  const [cerebrasApiKey, setCerebrasApiKey] = useState('');
  const [sdWebuiUrl, setSdWebuiUrl] = useState('http://127.0.0.1:7860');
  const [savingAiCfg, setSavingAiCfg] = useState(false);
  const [keyStatus, setKeyStatus] = useState<Record<string, boolean>>({});

  const fetchOllamaModels = async () => {
    setCheckingOllama(true);
    try {
      const res = await fetch(`/api/ollama/models?url=${encodeURIComponent(ollamaUrl)}`);
      const json = await res.json();
      setOllamaConnected(Boolean(json.connected));
      if (Array.isArray(json.models)) setModels(json.models);
    } catch {
      setOllamaConnected(false);
    } finally {
      setCheckingOllama(false);
    }
  };

  useEffect(() => {
    fetchOllamaModels();
    fetch('/api/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((st) => {
        const c = st?.aiConfig?.customAi;
        if (c) {
          if (c.customBaseUrl) setCustomBaseUrl(c.customBaseUrl);
          if (c.customModel) setCustomModel(c.customModel);
          if (c.sdWebuiUrl) setSdWebuiUrl(c.sdWebuiUrl);
          setKeyStatus({
            custom: Boolean(c.hasCustomKey),
            groq: Boolean(c.hasGroqKey),
            openrouter: Boolean(c.hasOpenrouterKey),
            huggingface: Boolean(c.hasHuggingfaceKey),
            cerebras: Boolean(c.hasCerebrasKey),
          });
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveCustomAiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAiCfg(true);
    setNotice('');
    try {
      const res = await fetch('/api/ai/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ollamaUrl,
          selectedOllamaModel: ollamaModel,
          lmStudioUrl,
          pollinationsModel,
          customAi: {
            customBaseUrl,
            customModel,
            sdWebuiUrl,
            ...(customApiKey ? { customApiKey } : {}),
            ...(groqApiKey ? { groqApiKey } : {}),
            ...(openrouterApiKey ? { openrouterApiKey } : {}),
            ...(huggingfaceApiKey ? { huggingfaceApiKey } : {}),
            ...(cerebrasApiKey ? { cerebrasApiKey } : {}),
          },
        }),
      });
      if (res.ok) {
        setNotice('تم حفظ إعدادات المزود المخصص والمفاتيح المجانية بأمان!');
        setCustomApiKey('');
        setGroqApiKey('');
        setOpenrouterApiKey('');
        setHuggingfaceApiKey('');
        setCerebrasApiKey('');
      }
    } catch {
      setNotice('تعذر حفظ الإعدادات حالياً');
    } finally {
      setSavingAiCfg(false);
    }
  };

  const handlePullModel = async (modelId: string) => {
    setPullingId(modelId);
    setNotice('');
    try {
      const res = await fetch('/api/ollama/pull', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ollamaUrl, model: modelId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice(json.error || 'تعذر تحميل الموديل');
      } else {
        setNotice(`تم تحميل وتثبيت ${modelId} في Ollama بنجاح!`);
        await fetchOllamaModels();
      }
    } catch {
      setNotice('تأكد من تشغيل برنامج Ollama على جهاز الويندوز أولاً.');
    } finally {
      setPullingId('');
    }
  };

  const handleRunTest = async () => {
    setTesting(true);
    setNotice('');
    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: aiProvider,
          ollamaUrl,
          ollamaModel,
          lmStudioUrl,
          pollinationsModel,
          product: selectedProduct,
          tone: testTone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || 'تعذر التوليد');
      } else {
        setTestResult(data);
        onCampaignGenerated(data);
      }
    } catch {
      setNotice('فشل الاتصال بمحرك الذكاء الاصطناعي.');
    } finally {
      setTesting(false);
    }
  };

  const handleSmartSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setNotice('');
    try {
      const res = await fetch('/api/ai/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery,
          searchMode,
          provider: aiProvider,
          ollamaUrl,
          ollamaModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || 'تعذر إجراء البحث');
      } else {
        setSearchResult(data as SmartSearchResponse);
      }
    } catch {
      setNotice('فشل الاتصال بمحرك البحث الذكي.');
    } finally {
      setSearching(false);
    }
  };

  const handleTestVoice = async () => {
    setNotice('');
    if (voiceProvider === 'browser-tts') {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(ttsText);
        utter.lang = 'ar-IQ';
        window.speechSynthesis.speak(utter);
        setTtsProviderLabel('ناطق الويندوز والمتصفح المدمج (مجاني 100%)');
      } else {
        setNotice('المتصفح لا يدعم النطق الصوتي المباشر.');
      }
      return;
    }

    setTtsLoading(true);
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: ttsText,
          provider: voiceProvider,
          voiceName: geminiVoice,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || 'تعذر توليد الصوت');
      } else {
        setTtsAudioUrl(data.url);
        setTtsProviderLabel(data.providerUsed);
      }
    } catch {
      setNotice('تعذر الاتصال بخادم الصوت.');
    } finally {
      setTtsLoading(false);
    }
  };

  const handleGenerateFreeImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imgPrompt.trim()) return;
    setImgLoading(true);
    setNotice('');
    const [w, h] = imgSize.split('x').map(Number);
    try {
      const res = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imgPrompt,
          style: imgStyle,
          model: imgModel,
          width: w,
          height: h,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || 'تعذر توليد الصورة');
      } else {
        setGeneratedImgUrl(data.url);
        setGeneratedImgProvider(data.providerUsed);
      }
    } catch {
      setNotice('فشل الاتصال بمولد الصور المجاني.');
    } finally {
      setImgLoading(false);
    }
  };

  const filteredModels = models.filter((m) => {
    if (capFilter === 'الكل') return true;
    if (capFilter === 'مثبتة فقط') return Boolean(m.installed);
    return m.capability === capFilter;
  });

  const filteredProviders = AI_PROVIDER_CATALOG.filter((p) => {
    const matchGroup = providerGroupFilter === 'all' || p.group === providerGroupFilter;
    const q = providerSearch.trim().toLowerCase();
    const matchQ = !q || p.title.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q) || p.id.toLowerCase().includes(q);
    return matchGroup && matchQ;
  });

  const filteredVoices = VOICE_PROVIDER_CATALOG.filter((v) => {
    if (voiceFilter === 'all') return true;
    if (voiceFilter === 'ar') return v.lang === 'ar';
    if (voiceFilter === 'en') return v.lang === 'en' || v.lang === 'multi';
    return v.category === 'local';
  });

  const getGroupIcon = (group: AiProviderGroup, id: string) => {
    if (id === 'auto-cascade' || id.includes('reason') || id.includes('deepseek') || id === 'groq-free' || id === 'cerebras-free') return Zap;
    if (group === 'rag') return id === 'duckduckgo-rag' ? Search : BookOpen;
    if (group === 'local') return id.includes('ollama') ? Cpu : Server;
    if (group === 'custom') return KeyRound;
    if (id.includes('search')) return Search;
    return id.includes('claude') || id.includes('gpt') || id.includes('gemini') ? Sparkles : Globe;
  };

  const [subTab, setSubTab] = useState<'text' | 'media' | 'local'>('text');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-sm">
        {([
          { id: 'text', label: '1. المزودون والمفاتيح', hint: 'اختيار المزود + إضافة مفاتيح مجانية' },
          { id: 'media', label: '2. الصور والصوت والبحث', hint: '19 محرك صور + 51 صوت' },
          { id: 'local', label: '3. Ollama المحلي', hint: 'موديلات على جهازك بدون إنترنت' },
        ] as const).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSubTab(s.id)}
            className={`flex-1 min-w-[150px] rounded-xl px-4 py-2.5 text-start transition-colors cursor-pointer ${
              subTab === s.id ? 'bg-blue-700 text-white shadow-sm' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span className="block text-xs font-extrabold">{s.label}</span>
            <span className={`block text-[10px] ${subTab === s.id ? 'text-blue-100' : 'text-slate-400'}`}>{s.hint}</span>
          </button>
        ))}
      </div>

      {subTab === 'text' && (<>
      {/* AI Text, Search & Vision Providers */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              مزودو الذكاء الاصطناعي وتيارات التشغيل ({AI_PROVIDER_CATALOG.length} مزوداً مجانياً ومحلياً وسحابياً)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              اختر التبديل الذكي التلقائي أو أي محرك لتوليد الإعلانات وتحليل صور المضخات مجاناً أو محلياً أو عبر أي API مخصص.
            </p>
          </div>
          <span className="rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            {AI_PROVIDER_CATALOG.length - 1} مزوداً مجانياً/مفتوحاً · {VOICE_PROVIDER_CATALOG.length} صوتاً · {IMAGE_ENGINE_CATALOG.length} محرك صور
          </span>
        </div>

        {/* Filter & Search Bar for 65+ Providers */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: 'all', label: `الكل (${AI_PROVIDER_CATALOG.length})` },
              { id: 'smart', label: 'الذكي والتلقائي' },
              { id: 'cloud-free', label: 'سحابي مجاني' },
              { id: 'rag', label: 'موسوعات وبحث' },
              { id: 'local', label: 'محلي ويندوز' },
              { id: 'custom', label: 'API مخصص' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setProviderGroupFilter(tab.id as typeof providerGroupFilter)}
                className={`rounded-md px-2.5 py-1.5 text-[11px] font-bold cursor-pointer transition-colors ${
                  providerGroupFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={providerSearch}
            onChange={(e) => setProviderSearch(e.target.value)}
            placeholder="ابحث عن مزود (Groq, DeepSeek, Qwen, Ollama...)"
            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1 text-xs text-slate-800 dark:text-slate-100 w-full sm:w-64 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 max-h-[520px] overflow-y-auto pr-0.5">
          {filteredProviders.map((p) => {
            const Icon = getGroupIcon(p.group, p.id);
            const active = aiProvider === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangeProvider(p.id)}
                className={`rounded-xl border p-3 text-right transition-colors cursor-pointer ${
                  active
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50 ring-1 ring-blue-600'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span dir="auto" className="text-xs font-bold leading-snug text-slate-900 dark:text-slate-100 break-words">{p.title}</span>
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`} />
                </div>
                <p className="mt-1 text-[10px] leading-snug text-slate-600 dark:text-slate-400">{p.sub}</p>
              </button>
            );
          })}
        </div>

        {/* Custom OpenAI-Compatible & Free-Tier Cloud Keys Configuration */}
        <form
          onSubmit={handleSaveCustomAiConfig}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              إعدادات المزود المخصص والمفاتيح المجانية الاختيارية (Groq / OpenRouter / Cerebras / HuggingFace / SD Local)
            </span>
            <button
              type="submit"
              disabled={savingAiCfg}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-3 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            >
              {savingAiCfg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              حفظ الإعدادات
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">رابط OpenAI API مخصص (Base URL)</label>
              <input
                type="text"
                dir="ltr"
                value={customBaseUrl}
                onChange={(e) => setCustomBaseUrl(e.target.value)}
                placeholder="https://api.example.com/v1"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">اسم الموديل المخصص</label>
              <input
                type="text"
                dir="ltr"
                value={customModel}
                onChange={(e) => setCustomModel(e.target.value)}
                placeholder="gpt-4o-mini"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                مفتاح المزود المخصص {keyStatus.custom ? '✓' : '(اختياري)'}
              </label>
              <input
                type="password"
                dir="ltr"
                value={customApiKey}
                onChange={(e) => setCustomApiKey(e.target.value)}
                placeholder={keyStatus.custom ? 'محفوظ — أدخل للتحديث' : 'sk-...'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">رابط Stable Diffusion WebUI</label>
              <input
                type="text"
                dir="ltr"
                value={sdWebuiUrl}
                onChange={(e) => setSdWebuiUrl(e.target.value)}
                placeholder="http://127.0.0.1:7860"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Groq Free Key {keyStatus.groq ? '✓ متصل' : '(مجاني)'}
              </label>
              <input
                type="password"
                dir="ltr"
                value={groqApiKey}
                onChange={(e) => setGroqApiKey(e.target.value)}
                placeholder={keyStatus.groq ? 'محفوظ' : 'gsk_...'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                OpenRouter Free Key {keyStatus.openrouter ? '✓ متصل' : '(مجاني)'}
              </label>
              <input
                type="password"
                dir="ltr"
                value={openrouterApiKey}
                onChange={(e) => setOpenrouterApiKey(e.target.value)}
                placeholder={keyStatus.openrouter ? 'محفوظ' : 'sk-or-...'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Cerebras Free Key {keyStatus.cerebras ? '✓ متصل' : '(مجاني)'}
              </label>
              <input
                type="password"
                dir="ltr"
                value={cerebrasApiKey}
                onChange={(e) => setCerebrasApiKey(e.target.value)}
                placeholder={keyStatus.cerebras ? 'محفوظ' : 'csk-...'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                HuggingFace Token {keyStatus.huggingface ? '✓ متصل' : '(اختياري)'}
              </label>
              <input
                type="password"
                dir="ltr"
                value={huggingfaceApiKey}
                onChange={(e) => setHuggingfaceApiKey(e.target.value)}
                placeholder={keyStatus.huggingface ? 'محفوظ' : 'hf_...'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
          </div>
        </form>

        <ProviderKeysPanel />

        {/* Extra Provider Options */}
        {aiProvider === 'pollinations' && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
            <span className="font-bold text-slate-700 dark:text-slate-200">موديل Pollinations المجاني:</span>
            <select
              value={pollinationsModel}
              onChange={(e) => onChangePollinationsModel(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-1.5 font-semibold"
            >
              {POLLINATIONS_MODELS.map((pm) => (
                <option key={pm.id} value={pm.id}>
                  {pm.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {(aiProvider === 'lmstudio' ||
          aiProvider === 'janai' ||
          aiProvider === 'gpt4all' ||
          aiProvider === 'koboldcpp' ||
          aiProvider === 'localai' ||
          aiProvider === 'llamafile' ||
          aiProvider === 'oobabooga' ||
          aiProvider === 'vllm' ||
          aiProvider === 'tabbyapi' ||
          aiProvider === 'aphrodite') && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
            <span className="font-bold text-slate-700 dark:text-slate-200">رابط الخادم المحلي على ويندوز:</span>
            <input
              type="text"
              dir="ltr"
              value={lmStudioUrl}
              onChange={(e) => onChangeLmStudioUrl(e.target.value)}
              placeholder="http://127.0.0.1:1234/v1"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-1.5 font-mono w-64"
            />
          </div>
        )}
      </div>
      </>)}

      {subTab === 'media' && (<>
      {/* Free AI Promotional Image Generator (14 Free Engines + 12 Studio Styles) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ImagePlus className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              مولد الصور الإعلانية والخلفيات المجاني (18 محركاً مجانياً + 12 نمط استوديو)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              أنشئ صور دعاية وإعلانات وخلفيات عرض للمضخات ومنظومات الحريق والغطاسات مجاناً 100% بضغطة زر
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {[
              { label: 'مضخة زراعية', text: 'Italian agricultural centrifugal water pump blue body studio white background' },
              { label: 'غطاس بئر', text: 'Stainless steel deep well submersible pump vertical shot showroom studio white background' },
              { label: 'منظومة حريق', text: 'Red industrial fire fighting pump system diesel and electric skid commercial showroom' },
              { label: 'مضخة زفت/دهن', text: 'Heavy duty industrial gear pump for bitumen oil cast iron workshop lighting' },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setImgPrompt(preset.text)}
                className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleGenerateFreeImage} className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-end">
          <div className="lg:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">وصف الصورة المطلوب توليدها (يفضل بالإنجليزية لأفضل دقة Flux)</label>
            <input
              type="text"
              dir="ltr"
              value={imgPrompt}
              onChange={(e) => setImgPrompt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              محرك التوليد ({IMAGE_ENGINE_CATALOG.length})
            </label>
            <select
              value={imgModel}
              onChange={(e) => setImgModel(e.target.value as ImageEngineId)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-2 text-xs font-semibold"
            >
              {IMAGE_ENGINE_CATALOG.map((im) => (
                <option key={im.id} value={im.id}>
                  {im.label}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">نمط الخلفية (12)</label>
            <select
              value={imgStyle}
              onChange={(e) => setImgStyle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-2 text-xs font-semibold"
            >
              <option value="commercial studio white background">خلفية بيضاء نظيفة</option>
              <option value="modern agricultural farm irrigation sunset">مزرعة وحقل زراعي</option>
              <option value="industrial factory showroom metallic lighting">صالة عرض صناعية</option>
              <option value="luxury dark slate mechanical exhibition">معرض فخم داكن VIP</option>
              <option value="hydraulic engineering lab test bench">مختبر فحص هيدروليكي</option>
              <option value="minimal architectural white podium spotlight">منصة عرض بيضاء</option>
              <option value="baghdad industrial commercial warehouse display">مخزن تجهيز تجاري</option>
              <option value="fire safety equipment demonstration hall">قاعة منظومات الحريق</option>
              <option value="water splash studio commercial action shot">رذاذ ماء حي إعلاني</option>
              <option value="blueprint grid engineering presentation card">خلفية هندسية زرقاء</option>
              <option value="desert solar borehole pumping station">محطة بئر وطاقة شمسية</option>
              <option value="golden hour greenhouse farm water pump">صوبة زراعية حديثة</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">المقاس</label>
            <select
              value={imgSize}
              onChange={(e) => setImgSize(e.target.value as typeof imgSize)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-2 text-xs font-semibold"
            >
              <option value="1024x1024">مربع فيسبوك (1:1)</option>
              <option value="720x1280">عمودي تيك توك (9:16)</option>
              <option value="1280x720">عرضي بانر (16:9)</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={imgLoading}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-60"
            >
              {imgLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              توليد صورة مجانية
            </button>
          </div>
        </form>

        {generatedImgUrl && (
          <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
            <img src={generatedImgUrl} alt="صورة إعلانية مولدة" className="h-44 w-44 rounded-lg object-contain bg-white border border-slate-200" />
            <div className="space-y-2 text-xs">
              <p className="font-bold text-emerald-700 dark:text-emerald-400">تم التوليد بنجاح عبر: {generatedImgProvider}</p>
              <p className="text-slate-600 dark:text-slate-400">حُفظت الصورة تلقائياً في مكتبة الوسائط ويمكنك تنزيلها واستخدامها في الاستوديو أو المونتاج.</p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={generatedImgUrl}
                  download={`janat-alhareth-ai-${Date.now()}.jpg`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  تنزيل الصورة الآن
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.origin + generatedImgUrl);
                    setNotice('تم نسخ رابط الصورة المحلية');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  نسخ الرابط
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Smart Web & Engineering Search + 20 Voice / TTS Providers */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Smart Pump Search */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Search className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              البحث الذكي عن المضخات والمواصفات والأسعار (4 أوضاع بحث)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              بحث حي عبر الويب أو الموديلات المحلية لحساب الغطاسات ومقارنة المناشئ ومواصفات الوكالات
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {[
              { id: 'comprehensive', label: 'بحث شامل' },
              { id: 'compare', label: 'مقارنة مناشئ' },
              { id: 'pump-calc', label: 'حساب بئر وغطاس' },
              { id: 'live-web', label: 'مصادر الويب الحي' },
            ].map((sm) => (
              <button
                key={sm.id}
                type="button"
                onClick={() => setSearchMode(sm.id as typeof searchMode)}
                className={`rounded-md py-1.5 px-2 text-[11px] font-semibold cursor-pointer ${
                  searchMode === sm.id
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {sm.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSmartSearch} className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن أي مضخة، ماركة إيطالية/تركية، أو حساب بئر..."
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={searching}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              بحث ذكي
            </button>
          </form>

          {searchResult && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-2.5 text-xs">
              <div className="text-slate-500 dark:text-slate-400">المصدر: {searchResult.providerUsed}</div>
              <p className="whitespace-pre-line leading-relaxed text-slate-800 dark:text-slate-200">{searchResult.answer}</p>
              {searchResult.sources.length > 0 && (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-2 space-y-1">
                  <span className="font-bold text-slate-700 dark:text-slate-300 block">روابط ومصادر موثقة:</span>
                  {searchResult.sources.slice(0, 4).map((s, idx) => (
                    <a
                      key={idx}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline truncate"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      {s.title}
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Voice & TTS Providers Center */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                مزودو الصوت والتعليق الصوتي للفيديو ({VOICE_PROVIDER_CATALOG.length} صوتاً مجانياً)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                حوّل نص الإعلان إلى تعليق صوتي مجاني بلهجات عربية وإنجليزية متعددة لدمجه مباشرة داخل مونتاج الفيديو
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-[11px]">
              {[
                { id: 'all', label: 'الكل' },
                { id: 'ar', label: 'عربي' },
                { id: 'en', label: 'إنجليزي/متعدد' },
                { id: 'local', label: 'محلي' },
              ].map((vf) => (
                <button
                  key={vf.id}
                  type="button"
                  onClick={() => setVoiceFilter(vf.id as typeof voiceFilter)}
                  className={`rounded-md px-2 py-1 font-bold cursor-pointer ${
                    voiceFilter === vf.id ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {vf.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-5 gap-2 max-h-64 overflow-y-auto pr-0.5">
            {filteredVoices.map((vp) => (
              <button
                key={vp.id}
                type="button"
                onClick={() => onChangeVoiceProvider(vp.id)}
                className={`rounded-lg border px-2 py-2 text-[11px] font-semibold cursor-pointer ${
                  voiceProvider === vp.id
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                }`}
              >
                {vp.label}
              </button>
            ))}
          </div>

          {voiceProvider === 'gemini-tts' && (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">نبرة المعلق:</span>
              <select
                value={geminiVoice}
                onChange={(e) => setGeminiVoice(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 font-semibold"
              >
                <option value="Kore">Kore (واضح ومتزن)</option>
                <option value="Puck">Puck (إعلاني حماسي)</option>
                <option value="Charon">Charon (صوت فخم عميق)</option>
                <option value="Fenrir">Fenrir (قوي ومباشر)</option>
                <option value="Zephyr">Zephyr (سلس وحديث)</option>
              </select>
            </div>
          )}

          <textarea
            rows={3}
            value={ttsText}
            onChange={(e) => setTtsText(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-2.5 text-xs leading-relaxed focus:border-blue-600 focus:outline-none"
          />

          <button
            type="button"
            disabled={ttsLoading}
            onClick={handleTestVoice}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-60"
          >
            {ttsLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
            توليد واستماع التعليق الصوتي
          </button>

          {ttsAudioUrl && (
            <div className="space-y-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
              <span className="block text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">{ttsProviderLabel}</span>
              <audio src={ttsAudioUrl} controls className="w-full h-9" />
            </div>
          )}
        </div>
      </div>
      </>)}

      {subTab === 'local' && (<>
      {/* Ollama Full Catalog & Live Test */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                مكتبة موديلات Ollama الكاملة (عربي + تحليل صور + تفكير)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                حالة الاتصال المحلي:{' '}
                <span className={`font-semibold ${ollamaConnected ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                  {ollamaConnected ? `متصل بنجاح على ${ollamaUrl}` : 'غير متصل بالخادم المحلي حالياً (يعمل تلقائياً عند التشغيل على ويندوز)'}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={ollamaUrl}
                onChange={(e) => onChangeOllamaUrl(e.target.value)}
                dir="ltr"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs font-mono w-48 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={fetchOllamaModels}
                disabled={checkingOllama}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingOllama ? 'animate-spin' : ''}`} />
                فحص
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {[
              { id: 'الكل', label: `الكل (${models.length})` },
              { id: 'Arabic & Copy', label: 'عربي وإعلانات' },
              { id: 'Vision & Specs', label: 'رؤية وقراءة الصور' },
              { id: 'Reasoning', label: 'تحليل هندسي' },
              { id: 'Fast', label: 'خفيف وسريع' },
              { id: 'مثبتة فقط', label: 'المثبتة على جهازي' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCapFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  capFilter === tab.id
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {notice && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-200">
              {notice}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredModels.map((m) => {
              const isActive = ollamaModel === m.id;
              return (
                <div
                  key={m.id}
                  onClick={() => {
                    onChangeOllamaModel(m.id);
                    onChangeProvider('ollama');
                  }}
                  className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                    isActive
                      ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {m.family} · {m.parameterSize} · {m.ramRequired}
                      </p>
                      <h4 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">{m.name}</h4>
                    </div>
                    <span className={`text-xs font-semibold ${m.installed ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`}>
                      {m.installed ? 'مثبت' : 'متاح للتحميل'}
                    </span>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{m.description}</p>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigator.clipboard?.writeText(`ollama pull ${m.id}`);
                        setNotice(`تم نسخ الأمر: ollama pull ${m.id}`);
                      }}
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                    >
                      <Terminal className="w-3 h-3" />
                      ollama pull {m.id}
                      <Copy className="w-3 h-3 mr-1" />
                    </button>

                    <button
                      type="button"
                      disabled={pullingId === m.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePullModel(m.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950 hover:text-blue-700 cursor-pointer"
                    >
                      {pullingId === m.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                      تحميل
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live AI Test Console */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 sticky top-20">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">اختبار فوري للمحرك المحدد</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            المنتج المختار: <strong className="text-slate-800 dark:text-slate-200">{selectedProduct.name}</strong>
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">أسلوب الكتابة المطلوب</label>
            <select
              value={testTone}
              onChange={(e) => setTestTone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-semibold focus:outline-none"
            >
              <option value="عراقي احترافي مقنع للتجار والمزارع">عراقي احترافي مقنع للتجار والمزارع</option>
              <option value="عرض سعر سريع وجذاب لتيك توك">عرض سعر سريع وجذاب لتيك توك</option>
              <option value="هندسي تفصيلي لمشاريع منظومات الحريق والمصانع">هندسي تفصيلي لمشاريع منظومات الحريق والمصانع</option>
            </select>
          </div>

          <button
            type="button"
            disabled={testing}
            onClick={handleRunTest}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-60"
          >
            {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            تجربة التوليد الآن ({aiProvider})
          </button>

          {testResult && (
            <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs leading-relaxed">
              <p className="font-bold text-blue-800 dark:text-blue-400">{testResult.title}</p>
              <p className="whitespace-pre-line text-slate-700 dark:text-slate-300">{testResult.facebookCaption}</p>
              <p className="text-emerald-700 dark:text-emerald-400 font-semibold">Hook الفيديو: {testResult.videoHook}</p>
              <p className="text-slate-500 dark:text-slate-400">تم التوليد بواسطة: {testResult.providerUsed}</p>
            </div>
          )}
        </div>
      </div>
      </>)}
    </div>
  );
};
