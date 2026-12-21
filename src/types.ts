export type ProductCategory =
  | 'مضخات زراعية'
  | 'مضخات ضغط عالي'
  | 'منظومات حريق'
  | 'محركات كهربائية'
  | 'غطاسات'
  | 'بلورات هواء'
  | 'مضخات زفت'
  | 'مضخات دهن'
  | 'مضخات لطش دبل بشارة'
  | 'مضخات لطش بشارة واحدة';

export type ProductOrigin = 'إيطالي' | 'إسباني' | 'تركي' | 'إيراني' | 'صيني';

export type ElectricalPhase = 'سنكل فيز (220V)' | 'ثري فيز (380V)' | 'ميكانيكي / ديزل';

export type ImpellerType = 'دبل بشارة' | 'بشارة واحدة' | 'متعدد المراحل' | 'تروس حلزونية' | 'ريش هوائية' | 'غير محدد';

export interface ProductItem {
  id: string;
  name: string;
  category: ProductCategory;
  origin: ProductOrigin;
  phase: ElectricalPhase;
  impellerType: ImpellerType;
  powerHp: string;
  powerKw: string;
  maxHeadM: string;
  maxFlow: string;
  inletOutlet: string;
  priceIqd: string;
  warranty: string;
  description: string;
  imageUrl: string;
  processedImageUrl?: string;
  videoUrl?: string;
  sku?: string;
  stockStatus?: 'متوفر بالمخزن' | 'حسب الطلب' | 'عرض خاص';
  createdAt: string;
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  providerUsed?: string;
  imagePreview?: string;
  timestamp: string;
}

import type { KeyedProviderId } from './data/keyedProviders.ts';

export type AIProvider =
  | KeyedProviderId
  | 'auto-cascade'
  | 'gemini'
  | 'ollama'
  | 'ollama-vision'
  | 'ollama-reasoning'
  | 'pollinations'
  | 'pollinations-gpt4o'
  | 'pollinations-gpt41'
  | 'pollinations-gpt41-mini'
  | 'pollinations-openai-large'
  | 'pollinations-o1'
  | 'pollinations-o4-mini'
  | 'pollinations-deepseek'
  | 'pollinations-deepseek-v3'
  | 'pollinations-deepseek-r1'
  | 'pollinations-gemini'
  | 'pollinations-grok'
  | 'pollinations-sonar'
  | 'pollinations-qwen'
  | 'pollinations-qwen3'
  | 'pollinations-qwen-coder'
  | 'pollinations-codex'
  | 'pollinations-llama'
  | 'pollinations-llamascout'
  | 'pollinations-llama4-maverick'
  | 'pollinations-mistral'
  | 'pollinations-pixtral'
  | 'pollinations-searchgpt'
  | 'pollinations-elixposearch'
  | 'pollinations-phi'
  | 'pollinations-claude-hybrid'
  | 'pollinations-claude'
  | 'pollinations-gemini-search'
  | 'pollinations-gemini-flash'
  | 'pollinations-gemini-thinking'
  | 'pollinations-rtist'
  | 'pollinations-bidara'
  | 'pollinations-mirexa'
  | 'pollinations-unity'
  | 'pollinations-midijourney'
  | 'openrouter-free'
  | 'openrouter-llama33-free'
  | 'openrouter-qwen-free'
  | 'groq-free'
  | 'cerebras-free'
  | 'together-free'
  | 'mistral-free'
  | 'huggingface'
  | 'huggingface-mistral'
  | 'huggingface-llama'
  | 'wikipedia-rag'
  | 'wikidata-rag'
  | 'duckduckgo-rag'
  | 'arxiv-rag'
  | 'lmstudio'
  | 'janai'
  | 'gpt4all'
  | 'koboldcpp'
  | 'localai'
  | 'llamafile'
  | 'oobabooga'
  | 'vllm'
  | 'tabbyapi'
  | 'aphrodite'
  | 'custom-openai'
  | 'free';

export type VoiceProvider =
  | 'google-ar-tts'
  | 'google-ar-eg'
  | 'google-ar-sa'
  | 'google-en-us'
  | 'google-en-gb'
  | 'free-tts'
  | 'edge-tts-free'
  | 'se-hala-ar'
  | 'se-maged-ar'
  | 'se-salma-ar'
  | 'se-tarik-ar'
  | 'se-hamza-ar'
  | 'se-fatima-ar'
  | 'se-zeina-ar'
  | 'se-rami-ar'
  | 'se-layla-ar'
  | 'se-zayd-ar'
  | 'se-noura-ar'
  | 'se-faris-ar'
  | 'se-zainab-ar'
  | 'se-omar-ar'
  | 'se-amira-ar'
  | 'se-youssef-ar'
  | 'se-yasmin-ar'
  | 'se-khaled-ar'
  | 'se-nour-ar'
  | 'se-karim-ar'
  | 'se-nadia-ar'
  | 'se-samir-ar'
  | 'se-dina-ar'
  | 'se-asmaa-ar'
  | 'se-hassan-ar'
  | 'se-ammar-ar'
  | 'se-reem-ar'
  | 'pollinations-audio'
  | 'pollinations-nova'
  | 'pollinations-echo'
  | 'pollinations-shimmer'
  | 'pollinations-fable'
  | 'pollinations-onyx'
  | 'pollinations-ash'
  | 'pollinations-ballad'
  | 'pollinations-coral'
  | 'pollinations-sage'
  | 'pollinations-verse'
  | 'piper-local'
  | 'coqui-local'
  | 'alltalk-local'
  | 'kokoro-local'
  | 'gemini-tts'
  | 'browser-tts';

export type ImageEngineId =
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
  | 'huggingface-flux'
  | 'cloudflare-flux'
  | 'sd-webui-local'
  | 'studio-svg'
  | 'studio-svg-dark'
  | 'studio-svg-gold';

export interface CustomAiConfig {
  customBaseUrl: string;
  customModel: string;
  customApiKey: string;
  groqApiKey?: string;
  openrouterApiKey?: string;
  huggingfaceApiKey?: string;
  cerebrasApiKey?: string;
  sdWebuiUrl?: string;
  /** مفاتيح المزودين الجدد حسب id المزود (+ cloudflare-account-id) */
  extraKeys?: Record<string, string>;
  /** تغيير موديل أي مزود من الواجهة حسب id المزود */
  extraModels?: Record<string, string>;
}

export interface OllamaModelInfo {
  id: string;
  name: string;
  family: string;
  parameterSize: string;
  capability: 'Arabic & Copy' | 'Vision & Specs' | 'Reasoning' | 'Fast';
  ramRequired: string;
  description: string;
  installed?: boolean;
}

export interface GeneratedCampaign {
  title: string;
  facebookCaption: string;
  tiktokCaption: string;
  instagramCaption?: string;
  hashtags: string[];
  videoHook: string;
  videoSpecsBullets: string[];
  videoCta: string;
  extractedSpecs?: {
    category?: ProductCategory;
    origin?: ProductOrigin;
    phase?: ElectricalPhase;
    powerHp?: string;
    powerKw?: string;
    maxHeadM?: string;
    maxFlow?: string;
    inletOutlet?: string;
  };
  providerUsed: string;
}

export interface IdeaSceneItem {
  sceneNumber: number;
  durationSec: number;
  visualDirection: string;
  onScreenText: string;
  voiceoverLine: string;
}

export interface IdeaFactoryResult {
  ideaInput: string;
  providerUsed: string;
  title: string;
  tagline: string;
  targetAudience: string;
  suggestedProduct: {
    name: string;
    category: ProductCategory;
    origin: ProductOrigin;
    phase: ElectricalPhase;
    impellerType: ImpellerType;
    powerHp: string;
    powerKw: string;
    maxHeadM: string;
    maxFlow: string;
    inletOutlet: string;
    priceIqd: string;
    warranty: string;
    description: string;
  };
  facebookCaption: string;
  tiktokCaption: string;
  instagramCaption?: string;
  whatsappMessage: string;
  customerReplyScript: string;
  hashtags: string[];
  videoHook: string;
  videoSpecsBullets: string[];
  videoCta: string;
  videoScenes: IdeaSceneItem[];
  posterHeadline: string;
  posterSubline: string;
  posterBadge: string;
  imagePrompt: string;
  suggestedQuoteUsd: number;
}

export interface AuditCheckItem {
  id: string;
  name: string;
  category: 'system' | 'cloud' | 'local';
  ok: boolean;
  latencyMs: number;
  detail: string;
}

export interface SystemAuditReport {
  timestamp: string;
  totalDurationMs: number;
  stats: {
    productsCount: number;
    quotesCount: number;
    postsCount: number;
    mediaFilesCount: number;
    memoryMb: number;
    uptimeSec: number;
    dbLatencyMs: number;
  };
  checks: AuditCheckItem[];
}

export interface SelfHealReport {
  ok: boolean;
  repairedAt: string;
  actionsTaken: string[];
  fastestProvider: AIProvider;
  fastestProviderLabel: string;
  stats: {
    productsCount: number;
    quotesCount: number;
    postsCount: number;
    mediaFilesCount: number;
  };
}

export interface SearchSourceLink {
  title: string;
  url: string;
}

export interface SmartSearchResponse {
  answer: string;
  sources: SearchSourceLink[];
  providerUsed: string;
}

export interface QuoteLineItem {
  id: string;
  productId?: string;
  name: string;
  origin: string;
  specs: string;
  qty: number;
  unitPrice: number;
}

export interface CustomerQuote {
  id: string;
  quoteNumber: string;
  customerName: string;
  customerPhone: string;
  governorate: string;
  currency: 'IQD' | 'USD';
  discount: number;
  deliveryFee: number;
  validityDays: number;
  notes: string;
  items: QuoteLineItem[];
  createdAt: string;
}

export type PostPlatform = 'facebook' | 'tiktok' | 'instagram' | 'both' | 'all';

export type PostStatus = 'draft' | 'scheduled' | 'publishing' | 'published' | 'failed';

export interface ScheduledPost {
  id: string;
  productId: string;
  productName: string;
  platform: PostPlatform;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  caption: string;
  hashtags: string[];
  scheduledAt: string;
  status: PostStatus;
  publishMode: 'live' | 'test';
  resultLog?: string;
  externalPostId?: string;
  createdAt: string;
}

export interface SocialStatus {
  facebook: {
    connected: boolean;
    pageId?: string;
    pageName?: string;
    source: 'env' | 'local' | 'none';
  };
  tiktok: {
    connected: boolean;
    username?: string;
    source: 'env' | 'local' | 'none';
  };
  instagram: {
    connected: boolean;
    igUserId?: string;
    username?: string;
    source: 'env' | 'local' | 'none';
  };
}

export interface AutoPromoCampaign {
  id: string;
  productId: string;
  productName: string;
  platform: PostPlatform;
  goal: 'whatsapp-leads' | 'video-views' | 'wholesale-b2b' | 'organic-free';
  governorates: string[];
  audienceSegment: string;
  dailyBudgetUsd: number;
  durationDays: number;
  autoRepostHours: number;
  includeWhatsappLink: boolean;
  active: boolean;
  estimatedReach: string;
  estimatedLeads: string;
  scheduledPostsCount: number;
  createdAt: string;
}

export interface CompanyProfile {
  name: string;
  englishName: string;
  address: string;
  phone: string;
  logoUrl: string;
}

/** إعدادات واجهة الزبون العامة (يتحكم بها الأدمن) */
export interface StorefrontSettings {
  showPrices: boolean;
  advisorEnabled: boolean;
  requestsEnabled: boolean;
  /** رقم الواتساب بالصيغة الدولية بدون + (مثال 9647713213240) */
  whatsapp: string;
  heroTitle: string;
  heroSub: string;
  workingHours: string;
  hiddenProductIds: string[];
}

export type CustomerRequestStatus = 'new' | 'contacted' | 'done' | 'spam';

export interface CustomerRequest {
  id: string;
  createdAt: string;
  name: string;
  phone: string;
  city: string;
  productId: string;
  productName: string;
  quantity: string;
  notes: string;
  status: CustomerRequestStatus;
  adminNote: string;
}

/** إعدادات الإشعارات (تلغرام) — تُخزَّن على السيرفر فقط ولا تُرجَع كاملة للواجهة */
export interface NotificationSettings {
  telegramBotToken: string;
  telegramChatId: string;
}

/** الطيار الآلي: يولّد منشوراً جاهزاً بشكل دوري (مسودة للمراجعة أو جدولة مباشرة) */
export interface AutopilotSettings {
  enabled: boolean;
  /** عدد المنشورات بالأسبوع (1-7) */
  postsPerWeek: number;
  /** ساعة النشر بتوقيت بغداد (0-23) */
  hour: number;
  /** false: ينشئ مسودة تراجعها أنت. true: يجدول مباشرة */
  autoApprove: boolean;
  lastRunDay: string;
  lastResult: string;
}
