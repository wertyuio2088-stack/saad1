import type { AIProvider, ImageEngineId, VoiceProvider } from '../types.ts';
import { KEYED_PROVIDERS } from './keyedProviders.ts';

export type AiProviderGroup = 'smart' | 'cloud-free' | 'rag' | 'local' | 'custom';

export interface AiProviderCatalogItem {
  id: AIProvider;
  title: string;
  sub: string;
  group: AiProviderGroup;
  free: boolean;
}

export interface VoiceProviderCatalogItem {
  id: VoiceProvider;
  label: string;
  lang: 'ar' | 'en' | 'multi';
  category: 'google' | 'neural' | 'pollinations' | 'local' | 'cloud';
}

export interface ImageEngineCatalogItem {
  id: ImageEngineId;
  label: string;
  category: 'cloud' | 'local' | 'offline';
}

export const AI_PROVIDER_CATALOG: AiProviderCatalogItem[] = [
  { id: 'auto-cascade', title: 'Auto Cascade التلقائي', sub: 'يتنقل ذكياً بين +100 مزوداً بلا توقف', group: 'smart', free: true },
  { id: 'gemini', title: 'Gemini 4 Hydrogen', sub: 'سحابي ذكي + تحليل الصور والليبل', group: 'smart', free: false },
  { id: 'ollama', title: 'Ollama المحلي', sub: '100+ موديل مجاني على جهازك', group: 'local', free: true },
  { id: 'ollama-vision', title: 'Ollama Vision OCR', sub: 'قراءة لوحات المحركات بالصور محلياً', group: 'local', free: true },
  { id: 'ollama-reasoning', title: 'Ollama DeepSeek-R1', sub: 'تحليل هندسي عميق محلي :11434', group: 'local', free: true },

  // Pollinations & Cloud Free Models
  { id: 'pollinations', title: 'Pollinations GPT-4o', sub: 'سحابي مجاني بدون مفتاح أو حساب', group: 'cloud-free', free: true },
  { id: 'pollinations-gpt4o', title: 'GPT-4o Cloud Free', sub: 'كتابة إعلانات ومواصفات دقيقة مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-gpt41', title: 'OpenAI GPT-4.1 Cloud', sub: 'أحدث صياغة تجارية وهندسية مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-gpt41-mini', title: 'GPT-4.1 Mini Fast', sub: 'استجابة فائقة السرعة مجاناً 100%', group: 'cloud-free', free: true },
  { id: 'pollinations-openai-large', title: 'GPT-4o Large Free', sub: 'نموذج قوي لكتابة الحملات مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-o1', title: 'OpenAI o1/o3 Reason', sub: 'استنتاج هندسي عميق للحسابات مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-o4-mini', title: 'OpenAI o4-mini Reason', sub: 'تفكير منطقي سريع مجاني 100%', group: 'cloud-free', free: true },
  { id: 'pollinations-deepseek', title: 'DeepSeek V3 Free', sub: 'تفكير هندسي وإعلاني مجاني 100%', group: 'cloud-free', free: true },
  { id: 'pollinations-deepseek-v3', title: 'DeepSeek V3.1 Cloud', sub: 'إصدار مطور للوصف الفني الدقيق', group: 'cloud-free', free: true },
  { id: 'pollinations-deepseek-r1', title: 'DeepSeek R1 Cloud', sub: 'تحليل منطقي وخطوات متسلسلة مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-gemini', title: 'Gemini Cloud Free (بدون مفتاح)', sub: 'Gemini عبر Pollinations بدون تسجيل', group: 'cloud-free', free: true },
  { id: 'pollinations-grok', title: 'Grok xAI Free Bridge', sub: 'صياغة سريعة وحديثة مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-sonar', title: 'Perplexity Sonar Web', sub: 'بحث ويب معمّق بالمصادر مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-qwen', title: 'Qwen 2.5 Cloud Free', sub: 'تنسيق مواصفات ومقارنات بالعربية', group: 'cloud-free', free: true },
  { id: 'pollinations-qwen3', title: 'Qwen 3 Cloud Free', sub: 'الجيل الثالث القوي بالعربية مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-qwen-coder', title: 'Qwen 2.5 Coder 32B', sub: 'جداول هندسية وبيانات دقيقة مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-codex', title: 'Qwen Coder Specs', sub: 'دقة عالية بالجداول والأرقام مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-llama', title: 'Llama 3.3 Cloud Free', sub: 'سريع في كتابة بوستات فيسبوك', group: 'cloud-free', free: true },
  { id: 'pollinations-llamascout', title: 'Llama 4 Scout Free', sub: 'جيل ميتا الرابع مجاناً بدون مفتاح', group: 'cloud-free', free: true },
  { id: 'pollinations-llama4-maverick', title: 'Llama 4 Maverick Free', sub: 'قدرات لغوية وإعلانية متقدمة مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-mistral', title: 'Mistral Cloud Free', sub: 'صياغة احترافية لسكريبت الفيديو', group: 'cloud-free', free: true },
  { id: 'pollinations-pixtral', title: 'Mistral Pixtral Free', sub: 'توليد مواصفات ومقارنات تقنية مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-searchgpt', title: 'SearchGPT Live Free', sub: 'بحث ويب فوري مدمج مع الإجابة', group: 'cloud-free', free: true },
  { id: 'pollinations-elixposearch', title: 'Elixpo Web Search', sub: 'بحث سحابي مجاني عن الوكالات والمضخات', group: 'cloud-free', free: true },
  { id: 'pollinations-phi', title: 'Microsoft Phi-4 Free', sub: 'سريع ودقيق للمواصفات الفنية مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-claude-hybrid', title: 'Claude Hybrid Free', sub: 'صياغة إعلانية راقية مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-claude', title: 'Claude Sonnet Bridge', sub: 'أسلوب إبداعي وتجاري متقن مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-gemini-search', title: 'Gemini Bridge Free', sub: 'جسر سحابي مجاني بدون مفتاح', group: 'cloud-free', free: true },
  { id: 'pollinations-gemini-flash', title: 'Gemini Flash Free', sub: 'استجابة فورية للمونتاج والوصف', group: 'cloud-free', free: true },
  { id: 'pollinations-gemini-thinking', title: 'Gemini Thinking Free', sub: 'تحليل عميق وتخطيط حملات مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-rtist', title: 'Rtist Creative Free', sub: 'صياغة أفكار فيديو وخطافات مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-bidara', title: 'Bidara Research Free', sub: 'أبحاث هيدروليكية وهندسية مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-mirexa', title: 'Mirexa Ad Copy Free', sub: 'إعلانات تجارية مقنعة باللهجة العراقية', group: 'cloud-free', free: true },
  { id: 'pollinations-unity', title: 'Unity Tech Assistant', sub: 'مساعد تقني مفتوح وسريع مجاناً', group: 'cloud-free', free: true },
  { id: 'pollinations-midijourney', title: 'MidiJourney Prompt AI', sub: 'توليد أوصاف بصرية ومشاهد فيديو', group: 'cloud-free', free: true },

  // Open Inference & Free-Tier Cloud Bridges
  { id: 'openrouter-free', title: 'OpenRouter DeepSeek R1', sub: 'بوابة مجانية (يدعم مفتاح مجاني أو جسر)', group: 'cloud-free', free: true },
  { id: 'openrouter-llama33-free', title: 'OpenRouter Llama 3.3 70B', sub: 'نموذج ميتا المجاني عبر OpenRouter', group: 'cloud-free', free: true },
  { id: 'openrouter-qwen-free', title: 'OpenRouter Qwen 3 Free', sub: 'أداء عربي ممتاز مجاناً', group: 'cloud-free', free: true },
  { id: 'groq-free', title: 'Groq LPU Ultra-Fast', sub: 'أسرع استنتاج سحابي مجاني (Llama 3.3)', group: 'cloud-free', free: true },
  { id: 'cerebras-free', title: 'Cerebras Cloud Free', sub: 'استنتاج فائق السرعة لـ Llama / Qwen', group: 'cloud-free', free: true },
  { id: 'together-free', title: 'Together AI Open Bridge', sub: 'بوابة نماذج مفتوحة سريعة ومجانية', group: 'cloud-free', free: true },
  { id: 'mistral-free', title: 'Mistral La Plateforme', sub: 'بوابة Mistral المجانية للصياغة', group: 'cloud-free', free: true },
  { id: 'huggingface', title: 'HuggingFace Qwen 72B', sub: 'Qwen 2.5 72B مجاني بدون مفتاح', group: 'cloud-free', free: true },
  { id: 'huggingface-mistral', title: 'HuggingFace Mistral', sub: 'Mistral 7B/Mixtral مفتوح مجاناً', group: 'cloud-free', free: true },
  { id: 'huggingface-llama', title: 'HuggingFace Llama 3.3', sub: 'Llama 3.3 70B عبر HuggingFace', group: 'cloud-free', free: true },

  // مزودون مجانيون إضافيون (من السجل src/data/keyedProviders.ts — أضف مزوداً هناك فيظهر هنا تلقائياً)
  ...KEYED_PROVIDERS.map((p) => ({
    id: p.id as AIProvider,
    title: p.title,
    sub: p.sub,
    group: 'cloud-free' as const,
    free: true,
  })),

  // Live Knowledge & RAG
  { id: 'wikipedia-rag', title: 'Wikipedia Arabic RAG', sub: 'بحث ومعلومات هندسية موثقة مجاناً', group: 'rag', free: true },
  { id: 'wikidata-rag', title: 'Wikidata Specs RAG', sub: 'موسوعة بيانات مهيكلة مجانية 100%', group: 'rag', free: true },
  { id: 'duckduckgo-rag', title: 'DuckDuckGo RAG', sub: 'موسوعة وبحث سريع مجاني 100%', group: 'rag', free: true },
  { id: 'arxiv-rag', title: 'ArXiv Papers RAG', sub: 'أبحاث هيدروليك ومضخات مجاناً', group: 'rag', free: true },

  // Local Windows OpenAI-Compatible Engines
  { id: 'lmstudio', title: 'LM Studio (ويندوز)', sub: 'خادم محلي لمنفذ 1234', group: 'local', free: true },
  { id: 'janai', title: 'Jan.ai Desktop', sub: 'خادم محلي لمنفذ 1337', group: 'local', free: true },
  { id: 'gpt4all', title: 'GPT4All Local', sub: 'خادم محلي بدون إنترنت 4891', group: 'local', free: true },
  { id: 'koboldcpp', title: 'KoboldCpp', sub: 'تشغيل GGUF سريع 5001', group: 'local', free: true },
  { id: 'localai', title: 'LocalAI Server', sub: 'تشغيل محلي OpenAI API :8080', group: 'local', free: true },
  { id: 'llamafile', title: 'Mozilla Llamafile', sub: 'ملف EXE واحد محلي :8080', group: 'local', free: true },
  { id: 'oobabooga', title: 'Text-Gen WebUI', sub: 'واجهة Oobabooga المحلية :5000', group: 'local', free: true },
  { id: 'vllm', title: 'vLLM Engine', sub: 'تسريع كروت الشاشة المحلي :8000', group: 'local', free: true },
  { id: 'tabbyapi', title: 'TabbyAPI ExLlamaV2', sub: 'خادم محلي فائق السرعة :5000', group: 'local', free: true },
  { id: 'aphrodite', title: 'Aphrodite Engine', sub: 'تشغيل محلي متقدم GPU :2242', group: 'local', free: true },

  // Custom & Offline Fallback
  { id: 'custom-openai', title: 'مزود مخصص (OpenAI API)', sub: 'أدخل أي رابط Base URL وموديل مجاني', group: 'custom', free: true },
  { id: 'free', title: 'المحرك العراقي المدمج', sub: 'مجاني 100% ويعمل بدون إنترنت', group: 'smart', free: true },
];

export const VOICE_PROVIDER_CATALOG: VoiceProviderCatalogItem[] = [
  { id: 'google-ar-tts', label: 'Google عربي قياسي', lang: 'ar', category: 'google' },
  { id: 'google-ar-eg', label: 'Google عربي مصري', lang: 'ar', category: 'google' },
  { id: 'google-ar-sa', label: 'Google عربي خليجي', lang: 'ar', category: 'google' },
  { id: 'google-en-us', label: 'Google English US', lang: 'en', category: 'google' },
  { id: 'google-en-gb', label: 'Google English UK', lang: 'en', category: 'google' },
  { id: 'free-tts', label: 'Zeina Arabic مجاني', lang: 'ar', category: 'neural' },
  { id: 'edge-tts-free', label: 'Laila Neural عربي', lang: 'ar', category: 'neural' },
  { id: 'se-hala-ar', label: 'Hala Arabic مجاني', lang: 'ar', category: 'neural' },
  { id: 'se-maged-ar', label: 'Maged صوت رجالي', lang: 'ar', category: 'neural' },
  { id: 'se-salma-ar', label: 'Salma صوت نسائي', lang: 'ar', category: 'neural' },
  { id: 'se-tarik-ar', label: 'Tarik صوت إعلاني', lang: 'ar', category: 'neural' },
  { id: 'se-hamza-ar', label: 'Hamza صوت خليجي', lang: 'ar', category: 'neural' },
  { id: 'se-fatima-ar', label: 'Fatima صوت عربي', lang: 'ar', category: 'neural' },
  { id: 'se-zeina-ar', label: 'Zeina فصحى احترافي', lang: 'ar', category: 'neural' },
  { id: 'se-rami-ar', label: 'Rami صوت شبابي', lang: 'ar', category: 'neural' },
  { id: 'se-layla-ar', label: 'Layla ناعم وواضح', lang: 'ar', category: 'neural' },
  { id: 'se-zayd-ar', label: 'Zayd شامي/عراقي', lang: 'ar', category: 'neural' },
  { id: 'se-noura-ar', label: 'Noura صوت تسويقي', lang: 'ar', category: 'neural' },
  { id: 'se-faris-ar', label: 'Faris عميق رسمي', lang: 'ar', category: 'neural' },
  { id: 'se-zainab-ar', label: 'Zainab صوت إذاعي', lang: 'ar', category: 'neural' },
  { id: 'se-omar-ar', label: 'Omar صوت تجاري', lang: 'ar', category: 'neural' },
  { id: 'se-amira-ar', label: 'Amira واضح وهادئ', lang: 'ar', category: 'neural' },
  { id: 'se-youssef-ar', label: 'Youssef حماس عالي', lang: 'ar', category: 'neural' },
  { id: 'se-yasmin-ar', label: 'Yasmin عربي مشرق', lang: 'ar', category: 'neural' },
  { id: 'se-khaled-ar', label: 'Khaled رسمي قوي', lang: 'ar', category: 'neural' },
  { id: 'se-nour-ar', label: 'Nour صوت وثائقي', lang: 'ar', category: 'neural' },
  { id: 'se-karim-ar', label: 'Karim إعلاني واضح', lang: 'ar', category: 'neural' },
  { id: 'se-nadia-ar', label: 'Nadia شرح سلس', lang: 'ar', category: 'neural' },
  { id: 'se-samir-ar', label: 'Samir نبرة حماسية', lang: 'ar', category: 'neural' },
  { id: 'se-dina-ar', label: 'Dina عرض احترافي', lang: 'ar', category: 'neural' },
  { id: 'se-asmaa-ar', label: 'Asmaa عربي هادئ', lang: 'ar', category: 'neural' },
  { id: 'se-hassan-ar', label: 'Hassan إعلاني فخم', lang: 'ar', category: 'neural' },
  { id: 'se-ammar-ar', label: 'Ammar تعليق سريع', lang: 'ar', category: 'neural' },
  { id: 'se-reem-ar', label: 'Reem صوت واضح', lang: 'ar', category: 'neural' },
  { id: 'pollinations-audio', label: 'Pollinations Alloy', lang: 'multi', category: 'pollinations' },
  { id: 'pollinations-nova', label: 'Pollinations Nova', lang: 'multi', category: 'pollinations' },
  { id: 'pollinations-echo', label: 'Pollinations Echo', lang: 'multi', category: 'pollinations' },
  { id: 'pollinations-shimmer', label: 'Pollinations Shimmer', lang: 'multi', category: 'pollinations' },
  { id: 'pollinations-fable', label: 'Pollinations Fable', lang: 'multi', category: 'pollinations' },
  { id: 'pollinations-onyx', label: 'Pollinations Onyx', lang: 'multi', category: 'pollinations' },
  { id: 'pollinations-ash', label: 'Pollinations Ash', lang: 'multi', category: 'pollinations' },
  { id: 'pollinations-ballad', label: 'Pollinations Ballad', lang: 'multi', category: 'pollinations' },
  { id: 'pollinations-coral', label: 'Pollinations Coral', lang: 'multi', category: 'pollinations' },
  { id: 'pollinations-sage', label: 'Pollinations Sage', lang: 'multi', category: 'pollinations' },
  { id: 'pollinations-verse', label: 'Pollinations Verse', lang: 'multi', category: 'pollinations' },
  { id: 'piper-local', label: 'Piper أوفلاين :5002', lang: 'multi', category: 'local' },
  { id: 'coqui-local', label: 'Coqui XTTS :5002', lang: 'multi', category: 'local' },
  { id: 'alltalk-local', label: 'AllTalk TTS :7851', lang: 'multi', category: 'local' },
  { id: 'kokoro-local', label: 'Kokoro FastAPI :8880', lang: 'multi', category: 'local' },
  { id: 'gemini-tts', label: 'Gemini 3.8 TTS', lang: 'multi', category: 'cloud' },
  { id: 'browser-tts', label: 'ناطق الويندوز', lang: 'multi', category: 'local' },
];

export const IMAGE_ENGINE_CATALOG: ImageEngineCatalogItem[] = [
  { id: 'flux', label: 'Flux Standard (متوازن مجاني)', category: 'cloud' },
  { id: 'flux-realism', label: 'Flux Realism واقعي', category: 'cloud' },
  { id: 'flux-pro', label: 'Flux Pro فائق الدقة', category: 'cloud' },
  { id: 'flux-schnell', label: 'Flux Schnell سريع جداً', category: 'cloud' },
  { id: 'flux-dev', label: 'Flux Dev تفاصيل هندسية', category: 'cloud' },
  { id: 'flux-3d', label: 'Flux 3D مجسم ثلاثي الأبعاد', category: 'cloud' },
  { id: 'flux-anime', label: 'Flux Illustration رسم هندسي', category: 'cloud' },
  { id: 'flux-cablyai', label: 'Flux CablyAI إعلاني', category: 'cloud' },
  { id: 'flux-krea', label: 'Flux Krea فائق الجودة', category: 'cloud' },
  { id: 'kontext', label: 'Flux Kontext ستوديو', category: 'cloud' },
  { id: 'nanobanana', label: 'NanoBanana Studio', category: 'cloud' },
  { id: 'gptimage', label: 'GPT Image Cloud', category: 'cloud' },
  { id: 'turbo', label: 'Turbo فائق السرعة', category: 'cloud' },
  { id: 'huggingface-flux', label: 'HuggingFace FLUX.1 Schnell', category: 'cloud' },
  { id: 'cloudflare-flux', label: 'Cloudflare FLUX.1 Schnell (مجاني — مفتاح Cloudflare)', category: 'cloud' },
  { id: 'sd-webui-local', label: 'Stable Diffusion Forge محلي :7860', category: 'local' },
  { id: 'studio-svg', label: 'بطاقة ستوديو أبيض (أوفلاين)', category: 'offline' },
  { id: 'studio-svg-dark', label: 'بطاقة ستوديو داكن VIP (أوفلاين)', category: 'offline' },
  { id: 'studio-svg-gold', label: 'بطاقة ستوديو ذهبية (أوفلاين)', category: 'offline' },
];
