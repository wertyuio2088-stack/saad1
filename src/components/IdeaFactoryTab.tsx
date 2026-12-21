import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileDown,
  FileText,
  Film,
  ImagePlus,
  Lightbulb,
  Loader2,
  MessageCircle,
  Mic,
  Pause,
  Play,
  Plus,
  ReceiptText,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Upload,
  Video,
  Volume2,
  Wand2,
  Wrench,
} from 'lucide-react';
import { COMPANY_PROFILE, IDEA_FACTORY_PRESETS } from '../data/catalog.ts';
import { downloadIdeaDossierPdf, downloadIdeaDossierWordDoc } from '../utils/documentExports.ts';
import {
  drawIdeaVideoFrame,
  getIdeaVideoResolution,
  loadIdeaImage,
  type IdeaAudioMode,
  type IdeaVideoQuality,
  type IdeaVideoRatio,
  type IdeaVideoTheme,
  renderIdeaToFullVideo,
} from '../utils/ideaVideoRenderer.ts';
import { analyzePostPerformance } from '../utils/postAnalyzer.ts';
import type {
  AIProvider,
  GeneratedCampaign,
  IdeaFactoryResult,
  ProductItem,
  VoiceProvider,
} from '../types.ts';

interface IdeaFactoryTabProps {
  aiProvider: AIProvider;
  ollamaUrl: string;
  ollamaModel: string;
  lmStudioUrl: string;
  pollinationsModel: string;
  voiceProvider: VoiceProvider;
  onAddProduct: (product: ProductItem) => Promise<void> | void;
  onSendToVideo: (product: ProductItem, campaign: GeneratedCampaign) => void;
  onSendToPublish: (product: ProductItem, campaign: GeneratedCampaign) => void;
  onSendToQuote: (product: ProductItem) => void;
}

const IDEA_PROVIDER_OPTIONS: Array<{ id: AIProvider; label: string }> = [
  { id: 'auto-cascade', label: 'التبديل الذكي التلقائي (Auto Cascade - 104 مزود)' },
  { id: 'pollinations', label: 'Pollinations GPT-4o (مجاني بدون مفتاح)' },
  { id: 'pollinations-gpt4o', label: 'GPT-4o Cloud Free (مجاني)' },
  { id: 'pollinations-gpt41', label: 'OpenAI GPT-4.1 Cloud Free (مجاني)' },
  { id: 'pollinations-gpt41-mini', label: 'OpenAI GPT-4.1 Mini Fast (مجاني)' },
  { id: 'pollinations-openai-large', label: 'GPT-4o Large Cloud (مجاني)' },
  { id: 'pollinations-o1', label: 'OpenAI o1/o3 Reasoning (مجاني)' },
  { id: 'pollinations-o4-mini', label: 'OpenAI o4-mini Reasoning (مجاني)' },
  { id: 'pollinations-deepseek', label: 'DeepSeek V3 Cloud (مجاني)' },
  { id: 'pollinations-deepseek-r1', label: 'DeepSeek R1 Cloud (مجاني)' },
  { id: 'pollinations-grok', label: 'Grok xAI Cloud Bridge (مجاني)' },
  { id: 'pollinations-sonar', label: 'Perplexity Sonar بحث ويب (مجاني)' },
  { id: 'pollinations-qwen', label: 'Qwen 2.5 Cloud (مجاني)' },
  { id: 'pollinations-qwen-coder', label: 'Qwen 2.5 Coder 32B (مجاني)' },
  { id: 'pollinations-codex', label: 'Qwen Coder Specs (مجاني)' },
  { id: 'pollinations-llama', label: 'Llama 3.3 Cloud (مجاني)' },
  { id: 'pollinations-llamascout', label: 'Llama 4 Scout Cloud (مجاني)' },
  { id: 'pollinations-mistral', label: 'Mistral Cloud (مجاني)' },
  { id: 'pollinations-pixtral', label: 'Mistral Pixtral Industrial (مجاني)' },
  { id: 'pollinations-searchgpt', label: 'SearchGPT بحث حي (مجاني)' },
  { id: 'pollinations-elixposearch', label: 'Elixpo Web Search Free (مجاني)' },
  { id: 'pollinations-phi', label: 'Microsoft Phi-4 Cloud (مجاني)' },
  { id: 'pollinations-claude-hybrid', label: 'Claude Hybrid Cloud (مجاني)' },
  { id: 'pollinations-claude', label: 'Claude 3.7 Sonnet Bridge (مجاني)' },
  { id: 'pollinations-gemini-search', label: 'Gemini Cloud Bridge (مجاني)' },
  { id: 'pollinations-gemini-thinking', label: 'Gemini Thinking Cloud (مجاني)' },
  { id: 'pollinations-rtist', label: 'Rtist Creative Copy (مجاني)' },
  { id: 'pollinations-bidara', label: 'Bidara Technical Research (مجاني)' },
  { id: 'pollinations-mirexa', label: 'Mirexa Ad Copy Free (مجاني)' },
  { id: 'openrouter-free', label: 'DeepSeek R1 Reasoning Stream (مجاني)' },
  { id: 'huggingface', label: 'HuggingFace Qwen 72B (مجاني)' },
  { id: 'wikipedia-rag', label: 'Wikipedia Arabic RAG (مجاني)' },
  { id: 'wikidata-rag', label: 'Wikidata Structured Specs RAG (مجاني)' },
  { id: 'duckduckgo-rag', label: 'DuckDuckGo Instant RAG (مجاني)' },
  { id: 'arxiv-rag', label: 'ArXiv Engineering Papers RAG (مجاني)' },
  ...KEYED_PROVIDERS.map((k) => ({ id: k.id as AIProvider, label: `${k.title} (مجاني${k.keyOptional ? '' : ' — بمفتاح'})` })),
  { id: 'ollama', label: 'Ollama المحلي (100 موديل)' },
  { id: 'ollama-vision', label: 'Ollama Vision (محلي)' },
  { id: 'ollama-reasoning', label: 'Ollama DeepSeek-R1 Reasoning (محلي)' },
  { id: 'gemini', label: 'Gemini 4 Hydrogen (سحابي)' },
  { id: 'lmstudio', label: 'LM Studio (محلي :1234)' },
  { id: 'janai', label: 'Jan.ai Desktop (محلي :1337)' },
  { id: 'gpt4all', label: 'GPT4All Local (محلي :4891)' },
  { id: 'koboldcpp', label: 'KoboldCpp (محلي :5001)' },
  { id: 'localai', label: 'LocalAI Server (محلي :8080)' },
  { id: 'llamafile', label: 'Mozilla Llamafile (محلي :8080)' },
  { id: 'oobabooga', label: 'Text-Gen WebUI (محلي :5000)' },
  { id: 'vllm', label: 'vLLM GPU Engine (محلي :8000)' },
  { id: 'tabbyapi', label: 'TabbyAPI ExLlamaV2 (محلي :5000)' },
  { id: 'aphrodite', label: 'Aphrodite Engine (محلي :2242)' },
  { id: 'free', label: 'مصنع جنة الحارث المدمج (أوفلاين 100%)' },
];

import { KEYED_PROVIDERS } from '../data/keyedProviders.ts';
import { VideoPipelinePanel } from './VideoPipelinePanel.tsx';

export const IdeaFactoryTab: React.FC<IdeaFactoryTabProps> = ({
  aiProvider,
  ollamaUrl,
  ollamaModel,
  lmStudioUrl,
  pollinationsModel,
  voiceProvider,
  onAddProduct,
  onSendToVideo,
  onSendToPublish,
  onSendToQuote,
}) => {
  const [ideaText, setIdeaText] = useState(IDEA_FACTORY_PRESETS[0]);
  const [tone, setTone] = useState('عراقي تجاري مقنع ومباشر للتجار والمزارع');
  const [selectedEngine, setSelectedEngine] = useState<AIProvider>(aiProvider);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<IdeaFactoryResult | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // AI Optimizer & Auto-Fixer state
  const [refineInstruction, setRefineInstruction] = useState('');
  const [refining, setRefining] = useState(false);
  const [refineNotice, setRefineNotice] = useState('');

  // Action states
  const [addedToCatalog, setAddedToCatalog] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [activeCopyTab, setActiveCopyTab] = useState<'facebook' | 'tiktok' | 'instagram' | 'whatsapp' | 'reply'>('facebook');

  // Flux AI image state (14 Free Engines)
  const [fluxModel, setFluxModel] = useState<
    | 'flux'
    | 'flux-realism'
    | 'flux-pro'
    | 'flux-schnell'
    | 'flux-dev'
    | 'flux-3d'
    | 'flux-anime'
    | 'flux-cablyai'
    | 'flux-krea'
    | 'kontext'
    | 'nanobanana'
    | 'gptimage'
    | 'turbo'
    | 'studio-svg'
  >('flux');
  const [fluxLoading, setFluxLoading] = useState(false);
  const [fluxImageUrl, setFluxImageUrl] = useState('');
  const [fluxProviderLabel, setFluxProviderLabel] = useState('');

  // Voiceover audio state
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsAudioUrl, setTtsAudioUrl] = useState('');
  const [ttsLabel, setTtsLabel] = useState('');

  // Direct Full Idea-to-Video state
  const [ideaVideoRatio, setIdeaVideoRatio] = useState<IdeaVideoRatio>('9:16');
  const [ideaVideoQuality, setIdeaVideoQuality] = useState<IdeaVideoQuality>('1080p');
  const [ideaVideoFps, setIdeaVideoFps] = useState<30 | 60>(30);
  const [ideaVideoTheme, setIdeaVideoTheme] = useState<IdeaVideoTheme>('royal-blue');
  const [ideaVideoDuration, setIdeaVideoDuration] = useState<10 | 14 | 20 | 30>(14);
  const [ideaAudioMode, setIdeaAudioMode] = useState<IdeaAudioMode>('auto');
  const [mixAmbientMusic, setMixAmbientMusic] = useState<boolean>(true);
  const [ideaExtraImages, setIdeaExtraImages] = useState<string[]>([]);
  const [previewProgress, setPreviewProgress] = useState<number>(0.48);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState<boolean>(false);
  const [videoBuilding, setVideoBuilding] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [ideaVideoUrl, setIdeaVideoUrl] = useState('');
  const [ideaVideoMeta, setIdeaVideoMeta] = useState('');
  const [ideaVideoServerUrl, setIdeaVideoServerUrl] = useState('');
  const [ideaVideoMp4Url, setIdeaVideoMp4Url] = useState('');
  const [ideaVideoThumbUrl, setIdeaVideoThumbUrl] = useState('');

  // Poster & Live Video Preview canvas refs
  const posterCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewAssetsRef = useRef<{ logo: HTMLImageElement | null; gallery: HTMLImageElement[] }>({
    logo: null,
    gallery: [],
  });
  const extraIdeaImgsInputRef = useRef<HTMLInputElement>(null);

  const buildProductFromIdea = (res: IdeaFactoryResult): ProductItem => ({
    id: `prod-idea-${Date.now()}`,
    name: res.suggestedProduct.name,
    category: res.suggestedProduct.category,
    origin: res.suggestedProduct.origin,
    phase: res.suggestedProduct.phase,
    impellerType: res.suggestedProduct.impellerType,
    powerHp: res.suggestedProduct.powerHp,
    powerKw: res.suggestedProduct.powerKw,
    maxHeadM: res.suggestedProduct.maxHeadM,
    maxFlow: res.suggestedProduct.maxFlow,
    inletOutlet: res.suggestedProduct.inletOutlet,
    priceIqd: res.suggestedProduct.priceIqd,
    warranty: res.suggestedProduct.warranty,
    description: res.suggestedProduct.description,
    imageUrl: fluxImageUrl || '/src/assets/images/pump_double_impeller_1797165194371.jpg',
    videoUrl: ideaVideoServerUrl || undefined,
    stockStatus: 'عرض خاص',
    sku: `JHC-IDEA-${String(Date.now()).slice(-4)}`,
    createdAt: new Date().toISOString(),
  });

  const buildCampaignFromIdea = (res: IdeaFactoryResult): GeneratedCampaign => ({
    title: res.title,
    facebookCaption: res.facebookCaption,
    tiktokCaption: res.tiktokCaption,
    instagramCaption: res.instagramCaption || `${res.facebookCaption}\n\n#إنستقرام_العراق #جنة_الحارث`,
    hashtags: res.hashtags,
    videoHook: res.videoHook,
    videoSpecsBullets: res.videoSpecsBullets,
    videoCta: res.videoCta,
    extractedSpecs: {
      category: res.suggestedProduct.category,
      origin: res.suggestedProduct.origin,
      phase: res.suggestedProduct.phase,
      powerHp: res.suggestedProduct.powerHp,
      powerKw: res.suggestedProduct.powerKw,
      maxHeadM: res.suggestedProduct.maxHeadM,
      maxFlow: res.suggestedProduct.maxFlow,
      inletOutlet: res.suggestedProduct.inletOutlet,
    },
    providerUsed: res.providerUsed,
  });

  const handleGenerateAll = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!ideaText.trim()) return;
    setGenerating(true);
    setErrorMsg('');
    setAddedToCatalog(false);
    setFluxImageUrl('');
    setTtsAudioUrl('');
    setIdeaVideoUrl('');
    setIdeaVideoServerUrl('');

    try {
      const res = await fetch('/api/ai/idea-factory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: ideaText,
          provider: selectedEngine,
          ollamaUrl,
          ollamaModel,
          lmStudioUrl,
          pollinationsModel,
          tone,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'تعذر توليد الحزمة');
      } else {
        setResult(json as IdeaFactoryResult);
      }
    } catch {
      setErrorMsg('تعذر الاتصال بالخادم، تأكد من تشغيل المنظومة.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRefineIdea = async (customCmd?: string) => {
    const cmd = (customCmd ?? refineInstruction).trim();
    if (!result || !cmd) return;
    setRefining(true);
    setRefineNotice('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/ai/idea-refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentResult: result,
          instruction: cmd,
          provider: selectedEngine,
          ollamaUrl,
          ollamaModel,
          lmStudioUrl,
          pollinationsModel,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'تعذر تطوير الحملة');
      } else {
        setResult(json as IdeaFactoryResult);
        setRefineNotice(`تم التطوير والتصحيح بنجاح: "${cmd}"`);
        if (!customCmd) setRefineInstruction('');
      }
    } catch {
      setErrorMsg('تعذر الاتصال بخادم التطوير الذكي.');
    } finally {
      setRefining(false);
    }
  };

  // Draw crisp 1080x1080 white-background studio poster whenever result or fluxImageUrl updates
  useEffect(() => {
    if (!result || !posterCanvasRef.current) return;
    const canvas = posterCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;

    const wrapLines = (text: string, maxWidth: number, font: string): string[] => {
      ctx.font = font;
      const words = text.split(/\s+/);
      const lines: string[] = [];
      let cur = '';
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (ctx.measureText(test).width > maxWidth && cur) {
          lines.push(cur);
          cur = w;
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);
      return lines;
    };

    const drawPoster = (logoImg?: HTMLImageElement, productImg?: HTMLImageElement) => {
      // Pure white studio background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural frame
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, W - 48, H - 48);

      // Top brand accent strip
      const grad = ctx.createLinearGradient(0, 0, W, 0);
      grad.addColorStop(0, '#1e3a8a');
      grad.addColorStop(1, '#15803d');
      ctx.fillStyle = grad;
      ctx.fillRect(24, 24, W - 48, 16);

      // Logo top-right
      if (logoImg) {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        const lSize = 112;
        ctx.drawImage(logoImg, W - lSize - 54, 62, lSize, lSize);
        ctx.restore();
      }

      // Company header top-right beside logo
      ctx.textAlign = 'right';
      ctx.fillStyle = '#1e3a8a';
      ctx.font = '800 32px Cairo, Tahoma, Arial';
      ctx.fillText(COMPANY_PROFILE.name, W - 186, 108);
      ctx.fillStyle = '#475569';
      ctx.font = '600 20px Cairo, Tahoma, Arial';
      ctx.fillText(COMPANY_PROFILE.englishName, W - 186, 144);

      // Badge top-left
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.roundRect(54, 72, 260, 52, 12);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 22px Cairo, Tahoma, Arial';
      ctx.fillText(result.posterBadge || 'ضمان وفحص حقيقي', 184, 106);

      // Central white-studio product visual card
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(54, 198, 450, 480, 22);
      ctx.fill();
      ctx.stroke();

      if (productImg) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(70, 214, 418, 448, 16);
        ctx.clip();
        const scale = Math.min(400 / productImg.width, 430 / productImg.height);
        const dw = productImg.width * scale;
        const dh = productImg.height * scale;
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(productImg, 279 - dw / 2, 438 - dh / 2, dw, dh);
        ctx.restore();
      }

      // Headline & Subline on right column
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      const headLines = wrapLines(result.posterHeadline || result.title, 480, '800 38px Cairo, Tahoma, Arial').slice(0, 3);
      let curY = 250;
      ctx.font = '800 38px Cairo, Tahoma, Arial';
      for (const line of headLines) {
        ctx.fillText(line, W - 56, curY);
        curY += 50;
      }

      ctx.fillStyle = '#1d4ed8';
      ctx.font = '700 24px Cairo, Tahoma, Arial';
      ctx.fillText(result.posterSubline, W - 56, curY + 14);

      // Specs boxes on right column
      const specs = [
        { k: 'الفئة والمنشأ', v: `${result.suggestedProduct.category} · ${result.suggestedProduct.origin}` },
        { k: 'القدرة والكهرباء', v: `${result.suggestedProduct.powerHp} (${result.suggestedProduct.powerKw}) · ${result.suggestedProduct.phase}` },
        { k: 'الرفع والتصريف', v: `${result.suggestedProduct.maxHeadM} | ${result.suggestedProduct.maxFlow}` },
        { k: 'الفتحات والضمان', v: `${result.suggestedProduct.inletOutlet} · ${result.suggestedProduct.warranty}` },
      ];

      let boxY = Math.max(curY + 52, 415);
      for (const sp of specs) {
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(536, boxY, 490, 62, 12);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'right';
        ctx.fillStyle = '#64748b';
        ctx.font = '600 17px Cairo, Tahoma, Arial';
        ctx.fillText(sp.k, 1008, boxY + 24);

        ctx.fillStyle = '#0f172a';
        ctx.font = '700 20px Cairo, Tahoma, Arial';
        ctx.fillText(sp.v.slice(0, 44), 1008, boxY + 50);
        boxY += 74;
      }

      // Highlights strip
      ctx.fillStyle = '#eff6ff';
      ctx.beginPath();
      ctx.roundRect(54, 725, W - 108, 126, 18);
      ctx.fill();

      ctx.textAlign = 'right';
      ctx.fillStyle = '#1e3a8a';
      ctx.font = '700 24px Cairo, Tahoma, Arial';
      ctx.fillText(result.tagline.slice(0, 72), W - 82, 774);
      ctx.fillStyle = '#334155';
      ctx.font = '600 21px Cairo, Tahoma, Arial';
      ctx.fillText(`الفئة المستهدفة: ${result.targetAudience.slice(0, 68)}`, W - 82, 822);

      // Clean Company Footer Band (strictly NO developer credit on exported poster)
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(54, 882, W - 108, 144, 20);
      ctx.fill();

      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 28px Cairo, Tahoma, Arial';
      ctx.fillText(`📍 ${COMPANY_PROFILE.address}`, W - 88, 942);
      ctx.fillStyle = '#86efac';
      ctx.font = '600 22px Cairo, Tahoma, Arial';
      ctx.fillText('تجهيز فوري للمشاريع والمزارع وشحن لجميع محافظات العراق', W - 88, 988);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#38bdf8';
      ctx.font = '800 40px monospace';
      ctx.fillText(COMPANY_PROFILE.phone, 88, 968);
    };

    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    const prodSrc = fluxImageUrl || '/src/assets/images/pump_double_impeller_1797165194371.jpg';
    Promise.allSettled([loadImg(COMPANY_PROFILE.logoUrl), loadImg(prodSrc)]).then(([logoRes, prodRes]) => {
      drawPoster(
        logoRes.status === 'fulfilled' ? logoRes.value : undefined,
        prodRes.status === 'fulfilled' ? prodRes.value : undefined,
      );
    });
  }, [result, fluxImageUrl]);

  // Preload assets for live Idea Video Preview canvas
  useEffect(() => {
    if (!result) return;
    let active = true;
    const mainSrc = fluxImageUrl || '/src/assets/images/pump_double_impeller_1797165194371.jpg';
    Promise.all([
      loadIdeaImage(COMPANY_PROFILE.logoUrl),
      loadIdeaImage(mainSrc),
      ...ideaExtraImages.slice(0, 3).map((src) => loadIdeaImage(src)),
    ]).then(([logo, ...imgs]) => {
      if (!active) return;
      previewAssetsRef.current = {
        logo,
        gallery: imgs.filter((im): im is HTMLImageElement => Boolean(im)),
      };
      const canvas = previewCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const { w, h, scale } = getIdeaVideoResolution(ideaVideoRatio, '720p');
        canvas.width = w;
        canvas.height = h;
        drawIdeaVideoFrame({
          ctx,
          w,
          h,
          scale,
          p: previewProgress,
          result,
          ratio: ideaVideoRatio,
          theme: ideaVideoTheme,
          audioMode: ideaAudioMode,
          logoImg: logo,
          galleryImgs: previewAssetsRef.current.gallery,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [result, fluxImageUrl, ideaExtraImages, ideaVideoRatio, ideaVideoTheme, ideaAudioMode, previewProgress]);

  // Animate live preview playback
  useEffect(() => {
    if (!isPreviewPlaying || !result) return;
    let raf = 0;
    const startTs = performance.now() - previewProgress * ideaVideoDuration * 1000;
    const tick = (now: number) => {
      const nextP = (now - startTs) / (ideaVideoDuration * 1000);
      if (nextP >= 1) {
        setPreviewProgress(0);
        setIsPreviewPlaying(false);
        return;
      }
      setPreviewProgress(nextP);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPreviewPlaying, ideaVideoDuration, result]);

  const handleExtraIdeaImagesUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    if (files.length === 0) return;
    Promise.all(
      files.map(
        (file) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.readAsDataURL(file);
          }),
      ),
    ).then((urls) => {
      const valid = urls.filter(Boolean);
      if (valid.length > 0) setIdeaExtraImages((prev) => [...prev, ...valid].slice(0, 3));
    });
  };

  const handleDownloadPoster = () => {
    if (!posterCanvasRef.current) return;
    const url = posterCanvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `janat-alhareth-idea-poster-${Date.now()}.png`;
    a.click();
  };

  const handleGenerateFluxImage = async () => {
    if (!result) return;
    setFluxLoading(true);
    try {
      const res = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: result.imagePrompt,
          style: 'commercial studio white background',
          model: fluxModel,
          width: 1024,
          height: 1024,
        }),
      });
      const json = await res.json();
      if (res.ok && json.url) {
        setFluxImageUrl(json.url);
        setFluxProviderLabel(json.providerUsed || 'Flux AI');
      }
    } finally {
      setFluxLoading(false);
    }
  };

  const handleGenerateVoiceover = async () => {
    if (!result) return;
    const fullScript = [result.videoHook, ...result.videoScenes.map((s) => s.voiceoverLine)].join(' ');
    if (voiceProvider === 'browser-tts' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(fullScript.slice(0, 450));
      u.lang = 'ar-IQ';
      window.speechSynthesis.speak(u);
      setTtsLabel('ناطق الويندوز المدمج (تم التشغيل)');
      return;
    }

    setTtsLoading(true);
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: fullScript.slice(0, 380),
          provider: voiceProvider === 'browser-tts' ? 'google-ar-tts' : voiceProvider,
        }),
      });
      const json = await res.json();
      if (res.ok && json.url) {
        setTtsAudioUrl(json.url);
        setTtsLabel(json.providerUsed || 'تم توليد التعليق الصوتي');
      }
    } finally {
      setTtsLoading(false);
    }
  };

  const handleGenerateFullIdeaVideo = async () => {
    if (!result) return;
    setVideoBuilding(true);
    setVideoProgress(0);
    setErrorMsg('');
    try {
      let activeVoiceUrl = ttsAudioUrl;
      if (!activeVoiceUrl && voiceProvider !== 'browser-tts') {
        try {
          const fullScript = [result.videoHook, ...result.videoScenes.map((s) => s.voiceoverLine)].join(' ');
          const vRes = await fetch('/api/ai/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: fullScript.slice(0, 1000),
              provider: voiceProvider,
            }),
          });
          const vJson = await vRes.json();
          if (vRes.ok && vJson.url) {
            activeVoiceUrl = vJson.url;
            setTtsAudioUrl(vJson.url);
            setTtsLabel(vJson.providerUsed || 'تم توليد التعليق الصوتي تلقائياً');
          }
        } catch {
          // continue with musical audio if TTS server busy
        }
      }

      const rendered = await renderIdeaToFullVideo({
        result,
        productImageUrl: fluxImageUrl || '/src/assets/images/pump_double_impeller_1797165194371.jpg',
        extraImages: ideaExtraImages,
        voiceoverUrl: activeVoiceUrl || undefined,
        ratio: ideaVideoRatio,
        quality: ideaVideoQuality,
        fps: ideaVideoFps,
        theme: ideaVideoTheme,
        durationSec: ideaVideoDuration,
        audioMode: ideaAudioMode === 'auto' ? (activeVoiceUrl ? 'auto' : 'energetic') : ideaAudioMode,
        mixAmbientWithVoice: mixAmbientMusic,
        onProgress: setVideoProgress,
      });

      setIdeaVideoUrl(rendered.localBlobUrl);
      setIdeaVideoMeta(`${rendered.resolutionLabel} · ${rendered.fps}fps`);
      if (rendered.mp4Url) setIdeaVideoMp4Url(rendered.mp4Url);
      if (rendered.thumbnailUrl) setIdeaVideoThumbUrl(rendered.thumbnailUrl);
      if (rendered.serverMediaUrl) {
        setIdeaVideoServerUrl(rendered.serverMediaUrl);
      }
    } catch {
      setErrorMsg('تعذر تصوير الفيديو في هذا المتصفح، استخدم Chrome أو Edge أو انتقل إلى تبويب المونتاج.');
    } finally {
      setVideoBuilding(false);
    }
  };

  const handleGenerateAllMediaBundle = async () => {
    if (!result) return;
    setVideoBuilding(true);
    setVideoProgress(0);
    setErrorMsg('');
    try {
      let latestImg = fluxImageUrl;
      if (!latestImg) {
        setFluxLoading(true);
        try {
          const iRes = await fetch('/api/ai/image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              prompt: result.imagePrompt,
              style: 'commercial studio white background',
              model: fluxModel,
              width: 1024,
              height: 1024,
            }),
          });
          const iJson = await iRes.json();
          if (iRes.ok && iJson.url) {
            latestImg = iJson.url;
            setFluxImageUrl(iJson.url);
            setFluxProviderLabel(iJson.providerUsed || 'Flux AI');
          }
        } catch {
          // fallback to default photo
        } finally {
          setFluxLoading(false);
        }
      }

      let activeVoiceUrl = ttsAudioUrl;
      if (!activeVoiceUrl && voiceProvider !== 'browser-tts') {
        setTtsLoading(true);
        try {
          const fullScript = [result.videoHook, ...result.videoScenes.map((s) => s.voiceoverLine)].join(' ');
          const vRes = await fetch('/api/ai/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: fullScript.slice(0, 1000),
              provider: voiceProvider,
            }),
          });
          const vJson = await vRes.json();
          if (vRes.ok && vJson.url) {
            activeVoiceUrl = vJson.url;
            setTtsAudioUrl(vJson.url);
            setTtsLabel(vJson.providerUsed || 'تم توليد التعليق الصوتي تلقائياً');
          }
        } catch {
          // continue with musical audio
        } finally {
          setTtsLoading(false);
        }
      }

      const rendered = await renderIdeaToFullVideo({
        result,
        productImageUrl: latestImg || '/src/assets/images/pump_double_impeller_1797165194371.jpg',
        extraImages: ideaExtraImages,
        voiceoverUrl: activeVoiceUrl || undefined,
        ratio: ideaVideoRatio,
        quality: ideaVideoQuality,
        fps: ideaVideoFps,
        theme: ideaVideoTheme,
        durationSec: ideaVideoDuration,
        audioMode: ideaAudioMode === 'auto' ? (activeVoiceUrl ? 'auto' : 'energetic') : ideaAudioMode,
        mixAmbientWithVoice: mixAmbientMusic,
        onProgress: setVideoProgress,
      });

      setIdeaVideoUrl(rendered.localBlobUrl);
      setIdeaVideoMeta(`${rendered.resolutionLabel} · ${rendered.fps}fps`);
      if (rendered.mp4Url) setIdeaVideoMp4Url(rendered.mp4Url);
      if (rendered.thumbnailUrl) setIdeaVideoThumbUrl(rendered.thumbnailUrl);
      if (rendered.serverMediaUrl) {
        setIdeaVideoServerUrl(rendered.serverMediaUrl);
      }
    } catch {
      setErrorMsg('تعذر إكمال تصوير الفيديو في هذا المتصفح.');
    } finally {
      setVideoBuilding(false);
    }
  };

  const handleAddCatalogClick = async () => {
    if (!result) return;
    const p = buildProductFromIdea(result);
    await onAddProduct(p);
    setAddedToCatalog(true);
  };

  const handleCopy = (key: string, val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const handleDownloadIdeaDossierHtml = () => {
    if (!result) return;
    const posterData = posterCanvasRef.current ? posterCanvasRef.current.toDataURL('image/png') : '';
    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="UTF-8" /><title>${result.title}</title>
<style>
  body { font-family: Tahoma, Arial, sans-serif; background:#f8fafc; color:#0f172a; max-width:960px; margin:24px auto; padding:20px; line-height:1.7; }
  .box { background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:18px; margin-bottom:16px; }
  h1 { color:#1e3a8a; margin-top:0; } h2 { color:#15803d; font-size:17px; margin-top:0; }
  pre { white-space:pre-wrap; font-family:inherit; background:#f8fafc; padding:12px; border-radius:8px; }
  table { width:100%; border-collapse:collapse; } td,th { border:1px solid #e2e8f0; padding:8px; text-align:right; font-size:13px; }
</style></head>
<body>
  <div class="box">
    <h1>${result.title}</h1>
    <p><strong>${COMPANY_PROFILE.name}</strong> · ${COMPANY_PROFILE.address} · هاتف: ${COMPANY_PROFILE.phone}</p>
    <p>${result.tagline} — الفئة المستهدفة: ${result.targetAudience}</p>
  </div>
  ${posterData ? `<div class="box" style="text-align:center"><h2>البوستر الإعلاني الجاهز</h2><img src="${posterData}" style="max-width:460px;border-radius:10px;border:1px solid #cbd5e1;" /></div>` : ''}
  <div class="box">
    <h2>مواصفات المنتج المقترح</h2>
    <table>
      <tr><th>الاسم</th><td>${result.suggestedProduct.name}</td><th>الفئة</th><td>${result.suggestedProduct.category}</td></tr>
      <tr><th>المنشأ</th><td>${result.suggestedProduct.origin}</td><th>الكهرباء</th><td>${result.suggestedProduct.phase}</td></tr>
      <tr><th>القدرة</th><td>${result.suggestedProduct.powerHp} (${result.suggestedProduct.powerKw})</td><th>الرفع / التصريف</th><td>${result.suggestedProduct.maxHeadM} / ${result.suggestedProduct.maxFlow}</td></tr>
    </table>
  </div>
  <div class="box"><h2>منشور فيسبوك</h2><pre>${result.facebookCaption}</pre></div>
  <div class="box"><h2>كابشن تيك توك</h2><pre>${result.tiktokCaption}</pre></div>
  <div class="box"><h2>رسالة الواتساب</h2><pre>${result.whatsappMessage}</pre></div>
  <div class="box"><h2>سيناريو الفيديو (5 مشاهد)</h2>
    ${result.videoScenes.map((s) => `<p><b>المشهد ${s.sceneNumber} (${s.durationSec}ث):</b> ${s.visualDirection}<br/>نص الشاشة: ${s.onScreenText}<br/>التعليق الصوتي: ${s.voiceoverLine}</p>`).join('')}
  </div>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `janat-alhareth-campaign-${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadIdeaTxt = () => {
    if (!result) return;
    const txt = [
      `=== ${result.title} ===`,
      `${COMPANY_PROFILE.name} — ${COMPANY_PROFILE.address} — ${COMPANY_PROFILE.phone}`,
      '',
      '--- المنتج المقترح ---',
      `الاسم: ${result.suggestedProduct.name}`,
      `الفئة: ${result.suggestedProduct.category} | المنشأ: ${result.suggestedProduct.origin} | الكهرباء: ${result.suggestedProduct.phase}`,
      `القدرة: ${result.suggestedProduct.powerHp} (${result.suggestedProduct.powerKw}) | الرفع: ${result.suggestedProduct.maxHeadM} | التصريف: ${result.suggestedProduct.maxFlow}`,
      `السعر التقديري: ${result.suggestedProduct.priceIqd} (~$${result.suggestedQuoteUsd})`,
      '',
      '--- منشور فيسبوك ---',
      result.facebookCaption,
      '',
      '--- كابشن تيك توك ---',
      result.tiktokCaption,
      '',
      '--- رسالة واتساب ---',
      result.whatsappMessage,
      '',
      '--- الرد الذكي على الزبون ---',
      result.customerReplyScript,
      '',
      '--- سيناريو الفيديو (5 مشاهد) ---',
      `الافتتاحية (Hook): ${result.videoHook}`,
      ...result.videoScenes.map(
        (s) => `مشهد ${s.sceneNumber} (${s.durationSec}ث): [صورة] ${s.visualDirection} | [شاشة] ${s.onScreenText} | [صوت] ${s.voiceoverLine}`,
      ),
      `الختام: ${result.videoCta}`,
      '',
      `الهاشتاغات: ${result.hashtags.join(' ')}`,
    ].join('\n');

    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `janat-alhareth-campaign-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Input Factory Header Card */}
      <form
        onSubmit={handleGenerateAll}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white shrink-0">
              <Lightbulb className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                مصنع الأفكار الشامل: اعطني فكرة واحدة وأنا أجهّز لك كل شيء مجاناً
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                يولد لك: بطاقة منتج ومواصفات + بوستر استوديو أبيض + صورة Flux AI + منشورات فيسبوك وتيك توك وواتساب + سكريبت فيديو 5 مشاهد + تعليق صوتي + عرض سعر
              </p>
            </div>
          </div>
          <span className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            مجاني 100% بالكامل
          </span>
        </div>

        {/* Presets */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">أفكار جاهزة للتجربة السريعة:</span>
          <div className="flex flex-wrap gap-1.5">
            {IDEA_FACTORY_PRESETS.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setIdeaText(preset)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer transition-colors text-right"
              >
                {preset.slice(0, 56)}...
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-end">
          <div className="lg:col-span-6">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              اكتب فكرتك هنا (نوع المضخة، العرض، الجمهور المستهدف، أو أي فكرة تسويقية)
            </label>
            <textarea
              rows={3}
              value={ideaText}
              onChange={(e) => setIdeaText(e.target.value)}
              placeholder="مثال: عرض خاص لموسم الصيف على غطاسات 7.5 حصان تركية للمزارع مع فحص وضمان..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-3 text-xs leading-relaxed focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3 space-y-2.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">نبرة الإعلان</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-semibold"
              >
                <option value="عراقي تجاري مقنع ومباشر للتجار والمزارع">عراقي تجاري مقنع ومباشر</option>
                <option value="هندسي رصين للمقاولين والشركات والدفاع المدني">هندسي رصين للمشاريع والمقاولين</option>
                <option value="سريع وحماسي لتيك توك والريلز">سريع وحماسي لتيك توك</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">محرك الذكاء المجاني</label>
              <select
                value={selectedEngine}
                onChange={(e) => setSelectedEngine(e.target.value as AIProvider)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-semibold"
              >
                {IDEA_PROVIDER_OPTIONS.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.id === 'ollama' ? `Ollama (${ollamaModel})` : op.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="lg:col-span-3">
            <button
              type="submit"
              disabled={generating}
              className="w-full h-[76px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-blue-800 cursor-pointer disabled:opacity-60 transition-colors"
            >
              {generating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Wand2 className="w-5 h-5" />}
              {generating ? 'جاري بناء الحزمة الكاملة...' : 'ولّد كل شيء من الفكرة الآن'}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}
      </form>

      {/* Complete 360 Results */}
      {result && (
        <div className="space-y-6">
          {/* Top Action & Export Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div>
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                تم التوليد عبر: {result.providerUsed}
              </span>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{result.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{result.tagline}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={videoBuilding || fluxLoading || ttsLoading}
                onClick={handleGenerateAllMediaBundle}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-amber-700 cursor-pointer disabled:opacity-60"
              >
                {videoBuilding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
                {videoBuilding ? `تجهيز الفيديو (${videoProgress}%)` : 'توليد صورة + صوت + فيديو 1080p دفعة واحدة'}
              </button>
              <button
                type="button"
                onClick={() => downloadIdeaDossierPdf(result, posterCanvasRef.current)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-800 cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                تصدير ملف PDF الكامل
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadIdeaDossierWordDoc(result, posterCanvasRef.current ? posterCanvasRef.current.toDataURL('image/png') : undefined)
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-900 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                ملف Word (.doc)
              </button>
              <button
                type="button"
                onClick={handleDownloadIdeaDossierHtml}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                ملف تفاعلي (.HTML)
              </button>
              <button
                type="button"
                onClick={handleDownloadIdeaTxt}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                سكريبت (.TXT)
              </button>
            </div>
          </div>

          <VideoPipelinePanel
            result={result}
            voiceProvider={voiceProvider}
            onSendToPublish={() => onSendToPublish(buildProductFromIdea(result), buildCampaignFromIdea(result))}
          />

          {/* AI Campaign Optimizer & Auto-Fixer ("ذكاء يفهم ويطور ويصلح") */}
          <div className="rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/50 dark:bg-blue-950/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                  المطور والمصلح الذكي للحملة (يفهم ويطوّر ويصلح المواصفات والنصوص بضغطة زر)
                </h4>
              </div>
              {refineNotice && (
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">{refineNotice}</span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                'طوّر الإقناع وأضف تفاصيل',
                'صحّح الكهرباء لثري فيز 380V',
                'تخفيض عرض خاص بالجملة',
                'ركّز على الضمان الحقيقي سنتين',
                'اختصر النصوص لتيك توك والريلز',
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={refining}
                  onClick={() => handleRefineIdea(chip)}
                  className="rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-blue-800 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 cursor-pointer disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={refineInstruction}
                onChange={(e) => setRefineInstruction(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleRefineIdea();
                  }
                }}
                placeholder="اكتب أي تعديل أو تصحيح (مثال: اجعل المضخة 10 حصان إيطالية، أو أضف التوصيل المجاني داخل بغداد...)"
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                disabled={refining || !refineInstruction.trim()}
                onClick={() => handleRefineIdea()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-60 shrink-0"
              >
                {refining ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                تطوير وإصلاح بالذكاء
              </button>
            </div>
          </div>

          {/* Grid Row 1: Studio White Poster + Suggested Product + Flux Image */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
            {/* Instant White Background Canvas Poster */}
            <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">بوستر الاستوديو الأبيض الجاهز (1080×1080)</h4>
                <button
                  type="button"
                  onClick={handleDownloadPoster}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  تحميل PNG
                </button>
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white">
                <canvas ref={posterCanvasRef} className="w-full h-auto block" />
              </div>
            </div>

            {/* Suggested Product + Flux AI Studio Generator */}
            <div className="xl:col-span-7 space-y-6">
              {/* Product Card */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">بطاقة المنتج والمواصفات المستخرجة</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">الفئة المستهدفة: {result.targetAudience}</p>
                  </div>
                  <span className="rounded-lg bg-blue-50 dark:bg-blue-950/60 px-3 py-1 text-xs font-bold text-blue-800 dark:text-blue-300 font-mono">
                    السعر التقديري: ~${result.suggestedQuoteUsd}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  {[
                    { k: 'اسم المنتج', v: result.suggestedProduct.name },
                    { k: 'الفئة', v: result.suggestedProduct.category },
                    { k: 'المنشأ', v: result.suggestedProduct.origin },
                    { k: 'الكهرباء', v: result.suggestedProduct.phase },
                    { k: 'القدرة', v: `${result.suggestedProduct.powerHp} (${result.suggestedProduct.powerKw})` },
                    { k: 'الرفع / التصريف', v: `${result.suggestedProduct.maxHeadM} · ${result.suggestedProduct.maxFlow}` },
                    { k: 'الفتحات', v: result.suggestedProduct.inletOutlet },
                    { k: 'البشارة', v: result.suggestedProduct.impellerType },
                    { k: 'الضمان', v: result.suggestedProduct.warranty },
                  ].map((item, idx) => (
                    <div key={idx} className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5">
                      <span className="block text-[10px] text-slate-500 dark:text-slate-400">{item.k}</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">{item.v}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleAddCatalogClick}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer ${
                      addedToCatalog
                        ? 'bg-emerald-700 text-white'
                        : 'bg-blue-700 text-white hover:bg-blue-800'
                    }`}
                  >
                    {addedToCatalog ? <CheckCircle2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    {addedToCatalog ? 'تمت الإضافة للكتالوج وتحديده' : 'إضافة للكتالوج وتحديده فوراً'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToQuote(buildProductFromIdea(result))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <ReceiptText className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    تجهيز عرض سعر للزبون
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToVideo(buildProductFromIdea(result), buildCampaignFromIdea(result))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <Film className="w-4 h-4" />
                    تحويل مباشرة لمونتاج الفيديو
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToPublish(buildProductFromIdea(result), buildCampaignFromIdea(result))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    إرسال للنشر التلقائي
                  </button>
                </div>
              </div>

              {/* Flux AI Free Studio Image Generator */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <ImagePlus className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                      توليد صورة حقيقية مجانية عبر Flux AI ودمجها بالبوستر
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5" dir="ltr">
                      {result.imagePrompt}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={fluxModel}
                      onChange={(e) => setFluxModel(e.target.value as typeof fluxModel)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 px-2.5 py-2 text-xs font-semibold"
                    >
                      <option value="flux">Flux Standard (مجاني)</option>
                      <option value="flux-realism">Flux Realism واقعي</option>
                      <option value="flux-pro">Flux Pro احترافي</option>
                      <option value="flux-schnell">Flux Schnell سريع</option>
                      <option value="flux-dev">Flux Dev هندسي</option>
                      <option value="flux-3d">Flux 3D Render</option>
                      <option value="flux-anime">Flux Poster Art</option>
                      <option value="flux-cablyai">Flux CablyAI Studio</option>
                      <option value="flux-krea">Flux Krea فائق الجودة</option>
                      <option value="kontext">Flux Kontext ستوديو</option>
                      <option value="nanobanana">NanoBanana Studio</option>
                      <option value="gptimage">GPT Image Cloud</option>
                      <option value="turbo">Turbo سريع جداً</option>
                      <option value="studio-svg">بطاقة فورية بدون نت</option>
                    </select>
                    <button
                      type="button"
                      disabled={fluxLoading}
                      onClick={handleGenerateFluxImage}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      {fluxLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      توليد صورة مجانية
                    </button>
                  </div>
                </div>

                {fluxImageUrl && (
                  <div className="flex items-center gap-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs">
                    <img src={fluxImageUrl} alt="Flux Product" className="h-24 w-24 rounded-lg object-contain bg-white border border-slate-200" />
                    <div className="space-y-1.5">
                      <p className="font-bold text-emerald-700 dark:text-emerald-400">
                        تم التوليد والدمج داخل البوستر تلقائياً ({fluxProviderLabel})
                      </p>
                      <a
                        href={fluxImageUrl}
                        download={`janat-alhareth-flux-${Date.now()}.jpg`}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1.5 text-white font-semibold hover:bg-emerald-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                        تنزيل الصورة الخام
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Grid Row 2: Social Copy + 5-Scene Video Storyboard & Free Voiceover */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
            {/* Copywriting Tabs */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">نصوص التسويق والرد التلقائي الجاهزة</h4>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-[11px] font-semibold">
                  {[
                    { id: 'facebook', label: 'فيسبوك' },
                    { id: 'tiktok', label: 'تيك توك' },
                    { id: 'instagram', label: 'انستقرام' },
                    { id: 'whatsapp', label: 'واتساب' },
                    { id: 'reply', label: 'رد الزبون' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveCopyTab(t.id as typeof activeCopyTab)}
                      className={`rounded-md px-2.5 py-1 cursor-pointer ${
                        activeCopyTab === t.id
                          ? 'bg-white dark:bg-slate-950 text-blue-800 dark:text-blue-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const currentText =
                  activeCopyTab === 'facebook'
                    ? `${result.facebookCaption}\n\n${result.hashtags.join(' ')}`
                    : activeCopyTab === 'tiktok'
                      ? `${result.tiktokCaption}\n${result.hashtags.join(' ')}`
                      : activeCopyTab === 'instagram'
                        ? `${result.instagramCaption || result.facebookCaption}\n\n${result.hashtags.join(' ')}`
                        : activeCopyTab === 'whatsapp'
                          ? result.whatsappMessage
                          : result.customerReplyScript;
                const perfReport =
                  activeCopyTab === 'facebook' || activeCopyTab === 'tiktok' || activeCopyTab === 'instagram'
                    ? analyzePostPerformance({
                        caption: currentText,
                        hashtagsText: result.hashtags.join(' '),
                        mediaType: ideaVideoUrl ? 'video' : 'image',
                        platform: activeCopyTab,
                      })
                    : null;
                return (
                  <div className="space-y-3">
                    {perfReport && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 px-3 py-2 text-[11px]">
                        <span className="font-bold text-emerald-800 dark:text-emerald-300">
                          تحليل أداء المنشور: {perfReport.totalScore}/100 ({perfReport.grade}) · {perfReport.reachMultiplier}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">
                          أفضل وقت ببغداد: {perfReport.bestBaghdadTime}
                        </span>
                      </div>
                    )}
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs leading-relaxed whitespace-pre-line text-slate-800 dark:text-slate-200 min-h-[180px]">
                      {currentText}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(activeCopyTab, currentText)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        {copiedKey === activeCopyTab ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedKey === activeCopyTab ? 'تم النسخ!' : 'نسخ النص'}
                      </button>

                      {activeCopyTab === 'whatsapp' && (
                        <a
                          href={`https://wa.me/9647713213240?text=${encodeURIComponent(result.whatsappMessage)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          فتح وإرسال عبر واتساب
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => onSendToPublish(buildProductFromIdea(result), buildCampaignFromIdea(result))}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        جدولة في النشر التلقائي
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* 5-Scene Video Storyboard & Voiceover */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Film className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    سيناريو مونتاج الفيديو (5 مشاهد) + التعليق الصوتي
                  </h4>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
                    الافتتاحية (Hook): {result.videoHook}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={ttsLoading}
                  onClick={handleGenerateVoiceover}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-60"
                >
                  {ttsLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                  توليد تعليق صوتي مجاني
                </button>
              </div>

              {ttsAudioUrl && (
                <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                    <span className="flex items-center gap-1"><Volume2 className="w-3.5 h-3.5" /> {ttsLabel}</span>
                    <a href={ttsAudioUrl} download={`voiceover-${Date.now()}.mp3`} className="underline">تنزيل الصوت</a>
                  </div>
                  <audio src={ttsAudioUrl} controls className="w-full h-8" />
                </div>
              )}

              {/* Direct 1-Click Full Idea-to-Video Generator */}
              <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/30 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                      <Video className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                      صناعة الفيديو الكامل مباشرة من فكرتك (5 مشاهد + صوت عربي مجاني)
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      يجمع الشعار والصورة والمشاهد الـ 5 والمواصفات والتعليق الصوتي في فيديو جاهز للتنزيل والنشر.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['9:16', '1:1', '16:9'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setIdeaVideoRatio(r)}
                        className={`rounded-md px-2 py-1 text-[11px] font-mono font-bold cursor-pointer ${
                          ideaVideoRatio === r
                            ? 'bg-blue-700 text-white'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                    {([10, 14, 20, 30] as const).map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setIdeaVideoDuration(sec)}
                        className={`rounded-md px-2 py-1 text-[11px] font-mono font-bold cursor-pointer ${
                          ideaVideoDuration === sec
                            ? 'bg-slate-900 dark:bg-slate-200 text-white dark:text-slate-900'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={videoBuilding}
                      onClick={handleGenerateFullIdeaVideo}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-60"
                    >
                      {videoBuilding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Film className="w-3.5 h-3.5" />}
                      {videoBuilding ? `جاري التصوير (${videoProgress}%)` : 'إنتاج الفيديو الكامل الآن'}
                    </button>
                  </div>
                </div>

                {/* Quality, FPS, Music Mode & Extra Store Photos */}
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-bold text-slate-700 dark:text-slate-300">الدقة:</span>
                  {(['1080p', '720p'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setIdeaVideoQuality(q)}
                      className={`rounded-md px-2 py-1 font-mono font-bold cursor-pointer ${
                        ideaVideoQuality === q
                          ? 'bg-blue-700 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {q === '1080p' ? '1080p Full HD' : '720p HD'}
                    </button>
                  ))}
                  {([30, 60] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setIdeaVideoFps(f)}
                      className={`rounded-md px-2 py-1 font-mono font-bold cursor-pointer ${
                        ideaVideoFps === f
                          ? 'bg-slate-900 dark:bg-slate-200 text-white dark:text-slate-900'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {f}fps
                    </button>
                  ))}
                  <select
                    value={ideaAudioMode}
                    onChange={(e) => setIdeaAudioMode(e.target.value as IdeaAudioMode)}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <option value="auto">صوت ذكي تلقائي</option>
                    <option value="energetic">إيقاع حماسي تيك توك</option>
                    <option value="corporate">موسيقى مؤسسية</option>
                    <option value="none">بدون موسيقى</option>
                  </select>
                  <label className="inline-flex items-center gap-1 cursor-pointer font-semibold text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={mixAmbientMusic}
                      onChange={(e) => setMixAmbientMusic(e.target.checked)}
                    />
                    موسيقى خفيفة مع الصوت
                  </label>
                  <button
                    type="button"
                    onClick={() => extraIdeaImgsInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    صور محل إضافية ({ideaExtraImages.length}/3)
                  </button>
                  {ideaExtraImages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIdeaExtraImages([])}
                      className="text-red-600 dark:text-red-400 font-bold underline cursor-pointer"
                    >
                      مسح
                    </button>
                  )}
                  <input
                    ref={extraIdeaImgsInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleExtraIdeaImagesUpload}
                    className="hidden"
                  />
                </div>

                {/* 7 Themes / Color Palette Selector for Direct Video */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-bold text-slate-700 dark:text-slate-300 ml-1">ألوان وهوية الفيديو (7 أنماط):</span>
                  {[
                    { id: 'royal-blue', label: 'أزرق ملكي' },
                    { id: 'emerald-gold', label: 'زمرد ذهبي' },
                    { id: 'obsidian-vip', label: 'فخامة VIP' },
                    { id: 'crimson-fire', label: 'حريق صناعي' },
                    { id: 'clean-white', label: 'استوديو أبيض' },
                    { id: 'titanium-cyan', label: 'تيتانيوم سماوي' },
                    { id: 'desert-amber', label: 'عنبري ذهبي' },
                  ].map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setIdeaVideoTheme(th.id as IdeaVideoTheme)}
                      className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                        ideaVideoTheme === th.id
                          ? 'bg-emerald-700 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {th.label}
                    </button>
                  ))}
                </div>

                {/* Interactive Live Video Canvas Preview + Scrubber BEFORE Rendering */}
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-200">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsPreviewPlaying((p) => !p)}
                        className="inline-flex items-center gap-1 rounded-md bg-blue-600 hover:bg-blue-700 px-2.5 py-1 font-bold text-white cursor-pointer"
                      >
                        {isPreviewPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        {isPreviewPlaying ? 'إيقاف المعاينة' : 'معاينة حية للفيديو'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPreviewPlaying(false);
                          setPreviewProgress(0);
                        }}
                        className="rounded-md bg-slate-800 hover:bg-slate-700 p-1 text-slate-300 cursor-pointer"
                        title="إعادة للبداية"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="font-mono text-sky-300">
                      {Math.round(previewProgress * ideaVideoDuration)}s / {ideaVideoDuration}s · {ideaVideoQuality} · {ideaVideoFps}fps
                    </span>
                  </div>
                  <div className="flex justify-center bg-slate-950 rounded-md p-2">
                    <canvas ref={previewCanvasRef} className="max-h-56 w-auto max-w-full rounded bg-white shadow" />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={previewProgress}
                    onChange={(e) => {
                      setIsPreviewPlaying(false);
                      setPreviewProgress(Number(e.target.value));
                    }}
                    className="w-full accent-sky-400"
                  />
                </div>

                {(ideaVideoUrl || ideaVideoMp4Url) && (
                  <div className="space-y-2.5 border-t border-blue-200/70 dark:border-blue-900 pt-2.5">
                    <video src={ideaVideoMp4Url || ideaVideoUrl} controls className="w-full max-h-64 rounded-lg bg-black" />
                    <div className="flex flex-wrap items-center gap-2">
                      {ideaVideoMp4Url && (
                        <a
                          href={ideaVideoMp4Url}
                          download={`janat-alhareth-idea-video-${Date.now()}.mp4`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                        >
                          <Download className="w-3.5 h-3.5" />
                          تنزيل فيديو MP4 ({ideaVideoMeta || 'HD'})
                        </a>
                      )}
                      {ideaVideoUrl && (
                        <a
                          href={ideaVideoUrl}
                          download={`janat-alhareth-idea-video-${Date.now()}.webm`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                        >
                          <Download className="w-3.5 h-3.5" />
                          تنزيل (.WebM {ideaVideoMeta ? `· ${ideaVideoMeta}` : ''})
                        </a>
                      )}
                      {ideaVideoThumbUrl && (
                        <a
                          href={ideaVideoThumbUrl}
                          download={`janat-alhareth-cover-${Date.now()}.jpg`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200"
                        >
                          <Download className="w-3.5 h-3.5" />
                          غلاف JPG
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onSendToPublish(buildProductFromIdea(result), buildCampaignFromIdea(result))}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        نشر الفيديو تلقائياً (فيس + تيك توك + انستا)
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2 max-h-[320px] overflow-y-auto pl-1">
                {result.videoScenes.map((scene, sIdx) => (
                  <div
                    key={scene.sceneNumber}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between font-bold text-blue-800 dark:text-blue-400">
                      <span>المشهد {scene.sceneNumber} (قابل للتعديل المباشر قبل التصوير)</span>
                      <span className="font-mono text-[11px] text-slate-500">{scene.durationSec} ثوانٍ</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400">
                      <strong>الكادر:</strong> {scene.visualDirection}
                    </p>
                    <input
                      type="text"
                      value={scene.onScreenText}
                      onChange={(e) => {
                        const updatedScenes = result.videoScenes.map((sc, i) =>
                          i === sIdx ? { ...sc, onScreenText: e.target.value } : sc,
                        );
                        setResult({ ...result, videoScenes: updatedScenes });
                      }}
                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      value={scene.voiceoverLine}
                      onChange={(e) => {
                        const updatedScenes = result.videoScenes.map((sc, i) =>
                          i === sIdx ? { ...sc, voiceoverLine: e.target.value } : sc,
                        );
                        setResult({ ...result, videoScenes: updatedScenes });
                      }}
                      className="w-full rounded border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs text-emerald-700 dark:text-emerald-300"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
