/**
 * سجل المزودين المجانيين (OpenAI-compatible) — ملف بيانات واحد يستخدمه السيرفر والواجهة.
 *
 * لإضافة مزود جديد: أضف سطراً هنا فقط. يظهر تلقائياً في قائمة المزودين وفي صفحة المفاتيح،
 * ويدخل تلقائياً في سلسلة Auto Cascade عند وجود مفتاحه.
 *
 * ملاحظة: أسماء الموديلات تتغير عند المزودين مع الوقت، لذلك يمكن تغيير أي موديل من الواجهة
 * (حقل "الموديل") أو من متغير البيئة المذكور في envModel بدون تعديل الكود.
 */

export type KeyedProviderId =
  | 'gemini-openai-free'
  | 'sambanova-free'
  | 'nvidia-nim-free'
  | 'github-models-free'
  | 'cloudflare-ai-free'
  | 'zhipu-glm-free'
  | 'siliconflow-free'
  | 'cohere-free'
  | 'llm7-free'
  | 'groq-gptoss'
  | 'groq-llama4'
  | 'openrouter-gptoss-free'
  | 'openrouter-gemma-free'
  | 'gemini-pro-free'
  | 'gemini-lite-free'
  | 'sambanova-deepseek'
  | 'sambanova-llama4'
  | 'nvidia-deepseek'
  | 'nvidia-qwen'
  | 'github-deepseek'
  | 'github-llama'
  | 'groq-kimi'
  | 'groq-qwen3'
  | 'cerebras-gptoss'
  | 'cerebras-qwen3'
  | 'openrouter-deepseek-free'
  | 'openrouter-qwen-free'
  | 'openrouter-llama-free'
  | 'openrouter-kimi-free'
  | 'cloudflare-gptoss'
  | 'huggingface-router-free'
  | 'deepinfra-free'
  | 'hyperbolic-free'
  | 'novita-free'
  | 'nebius-free'
  | 'aimlapi-free'
  | 'nvidia-gptoss'
  | 'zhipu-glm45-flash'
  | 'groq-instant'
  | 'llm7-fast'
  | 'llm7-pro';

export interface KeyedProviderDef {
  id: KeyedProviderId;
  /** الاسم الظاهر في الواجهة */
  title: string;
  /** وصف قصير بالعربي */
  sub: string;
  baseUrl: string;
  /** يستبدل {accountId} من حقل extraKeys عند الحاجة (Cloudflare) */
  needsAccountId?: boolean;
  model: string;
  /** متغير البيئة للمفتاح */
  envKey: string;
  /** متغير البيئة لتغيير الموديل */
  envModel: string;
  /** حقل قديم في CustomAiConfig يشترك به أكثر من مزود (مثل مفتاح Groq) */
  legacyKeyField?: 'groqApiKey' | 'openrouterApiKey' | 'cerebrasApiKey' | 'huggingfaceApiKey';
  /** يستعمل مفتاح مزود مسجّل آخر (موديل إضافي بدون مفتاح جديد) */
  keyFrom?: KeyedProviderId;
  /** المزود يعمل بدون مفتاح */
  keyOptional?: boolean;
  /** موديل Pollinations المجاني كجسر احتياطي إذا ما في مفتاح (اختياري) */
  bridge?: string;
  /** رابط إنشاء المفتاح المجاني */
  signupUrl: string;
  /** سرعة تقريبية لترتيب الـ cascade: الأقل أسرع */
  speedRank: number;
  extraHeaders?: Record<string, string>;
  /** يظهر في صفحة المفاتيح (false للمزودين اللي مفتاحهم مشترك مع مزود ثاني) */
  showInKeysPage?: boolean;
}

export const KEYED_PROVIDERS: KeyedProviderDef[] = [
  {
    id: 'gemini-openai-free',
    title: 'Google Gemini Free (AI Studio)',
    sub: 'طبقة مجانية سخية — ممتاز بالعربي والصور',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-flash',
    envKey: 'GOOGLE_AI_STUDIO_KEY',
    envModel: 'GEMINI_FREE_MODEL',
    bridge: 'openai',
    signupUrl: 'https://aistudio.google.com/apikey',
    speedRank: 3,
    showInKeysPage: true,
  },
  {
    id: 'sambanova-free',
    title: 'SambaNova Cloud',
    sub: 'Llama 3.3 70B سريع جداً — طبقة مجانية',
    baseUrl: 'https://api.sambanova.ai/v1',
    model: 'Meta-Llama-3.3-70B-Instruct',
    envKey: 'SAMBANOVA_API_KEY',
    envModel: 'SAMBANOVA_MODEL',
    bridge: 'llama',
    signupUrl: 'https://cloud.sambanova.ai/apis',
    speedRank: 2,
    showInKeysPage: true,
  },
  {
    id: 'nvidia-nim-free',
    title: 'NVIDIA NIM',
    sub: 'رصيد مجاني لموديلات Llama/Qwen/DeepSeek',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    model: 'meta/llama-3.3-70b-instruct',
    envKey: 'NVIDIA_API_KEY',
    envModel: 'NVIDIA_MODEL',
    bridge: 'llama',
    signupUrl: 'https://build.nvidia.com',
    speedRank: 5,
    showInKeysPage: true,
  },
  {
    id: 'github-models-free',
    title: 'GitHub Models',
    sub: 'GPT-4.1 مجاناً بتوكن GitHub (حدود يومية)',
    baseUrl: 'https://models.github.ai/inference',
    model: 'openai/gpt-4.1-mini',
    envKey: 'GITHUB_MODELS_TOKEN',
    envModel: 'GITHUB_MODELS_MODEL',
    bridge: 'openai',
    signupUrl: 'https://github.com/settings/personal-access-tokens',
    speedRank: 6,
    showInKeysPage: true,
  },
  {
    id: 'cloudflare-ai-free',
    title: 'Cloudflare Workers AI',
    sub: 'حصة يومية مجانية — يحتاج Account ID + Token',
    baseUrl: 'https://api.cloudflare.com/client/v4/accounts/{accountId}/ai/v1',
    needsAccountId: true,
    model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    envKey: 'CLOUDFLARE_API_TOKEN',
    envModel: 'CLOUDFLARE_MODEL',
    bridge: 'llama',
    signupUrl: 'https://dash.cloudflare.com/profile/api-tokens',
    speedRank: 7,
    showInKeysPage: true,
  },
  {
    id: 'zhipu-glm-free',
    title: 'Zhipu GLM-4 Flash',
    sub: 'موديل GLM Flash مجاني من Zhipu AI',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4-flash',
    envKey: 'ZHIPU_API_KEY',
    envModel: 'ZHIPU_MODEL',
    bridge: 'qwen-coder',
    signupUrl: 'https://open.bigmodel.cn/usercenter/apikeys',
    speedRank: 8,
    showInKeysPage: true,
  },
  {
    id: 'siliconflow-free',
    title: 'SiliconFlow',
    sub: 'موديلات Qwen/GLM صغيرة مجانية',
    baseUrl: 'https://api.siliconflow.com/v1',
    model: 'Qwen/Qwen2.5-7B-Instruct',
    envKey: 'SILICONFLOW_API_KEY',
    envModel: 'SILICONFLOW_MODEL',
    bridge: 'qwen-coder',
    signupUrl: 'https://cloud.siliconflow.com/account/ak',
    speedRank: 9,
    showInKeysPage: true,
  },
  {
    id: 'cohere-free',
    title: 'Cohere Trial',
    sub: 'مفتاح تجريبي مجاني — قوي بالعربي والـ RAG',
    baseUrl: 'https://api.cohere.ai/compatibility/v1',
    model: 'command-r-08-2024',
    envKey: 'COHERE_API_KEY',
    envModel: 'COHERE_MODEL',
    bridge: 'mistral',
    signupUrl: 'https://dashboard.cohere.com/api-keys',
    speedRank: 10,
    showInKeysPage: true,
  },
  {
    id: 'llm7-free',
    title: 'LLM7 (بدون مفتاح)',
    sub: 'بوابة عامة مجانية بدون تسجيل — احتياطي أخير',
    baseUrl: 'https://api.llm7.io/v1',
    model: 'default',
    envKey: 'LLM7_API_KEY',
    envModel: 'LLM7_MODEL',
    keyOptional: true,
    signupUrl: 'https://token.llm7.io',
    speedRank: 20,
    showInKeysPage: true,
  },

  // ===== موديلات إضافية تستعمل نفس مفتاح مزود موجود (بدون حقل مفتاح جديد) =====
  {
    id: 'groq-gptoss',
    title: 'Groq — GPT-OSS 120B',
    sub: 'موديل مفتوح كبير على Groq بنفس مفتاح Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'openai/gpt-oss-120b',
    envKey: 'GROQ_API_KEY',
    envModel: 'GROQ_GPTOSS_MODEL',
    legacyKeyField: 'groqApiKey',
    bridge: 'openai',
    signupUrl: 'https://console.groq.com/keys',
    speedRank: 1,
    showInKeysPage: false,
  },
  {
    id: 'groq-llama4',
    title: 'Groq — Llama 4 Scout',
    sub: 'Llama 4 على Groq بنفس مفتاح Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'meta-llama/llama-4-scout-17b-16e-instruct',
    envKey: 'GROQ_API_KEY',
    envModel: 'GROQ_LLAMA4_MODEL',
    legacyKeyField: 'groqApiKey',
    bridge: 'llamascout',
    signupUrl: 'https://console.groq.com/keys',
    speedRank: 1,
    showInKeysPage: false,
  },
  {
    id: 'openrouter-gptoss-free',
    title: 'OpenRouter — GPT-OSS 120B Free',
    sub: 'موديل OpenAI المفتوح مجاناً بنفس مفتاح OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-oss-120b:free',
    envKey: 'OPENROUTER_API_KEY',
    envModel: 'OPENROUTER_GPTOSS_MODEL',
    legacyKeyField: 'openrouterApiKey',
    bridge: 'openai',
    signupUrl: 'https://openrouter.ai/keys',
    speedRank: 12,
    extraHeaders: { 'HTTP-Referer': 'https://janatalhareth.local', 'X-Title': 'Janat Al-Hareth Studio' },
    showInKeysPage: false,
  },
  {
    id: 'openrouter-gemma-free',
    title: 'OpenRouter — Gemma 3 27B Free',
    sub: 'Gemma من Google مجاناً بنفس مفتاح OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'google/gemma-3-27b-it:free',
    envKey: 'OPENROUTER_API_KEY',
    envModel: 'OPENROUTER_GEMMA_MODEL',
    legacyKeyField: 'openrouterApiKey',
    bridge: 'mistral',
    signupUrl: 'https://openrouter.ai/keys',
    speedRank: 13,
    extraHeaders: { 'HTTP-Referer': 'https://janatalhareth.local', 'X-Title': 'Janat Al-Hareth Studio' },
    showInKeysPage: false,
  },
  {
    id: 'gemini-lite-free',
    title: 'Gemini 2.5 Flash-Lite',
    sub: 'أسرع موديل Gemini — بنفس مفتاح Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-flash-lite',
    envKey: 'GOOGLE_AI_STUDIO_KEY',
    envModel: 'GEMINI_LITE_FREE_MODEL',
    keyFrom: 'gemini-openai-free',
    bridge: 'openai',
    signupUrl: 'https://aistudio.google.com/apikey',
    speedRank: 2,
    showInKeysPage: false,
  },
  {
    id: 'gemini-pro-free',
    title: 'Gemini 2.5 Pro',
    sub: 'أقوى موديل Gemini — حصة مجانية قليلة',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-pro',
    envKey: 'GOOGLE_AI_STUDIO_KEY',
    envModel: 'GEMINI_PRO_FREE_MODEL',
    keyFrom: 'gemini-openai-free',
    bridge: 'openai',
    signupUrl: 'https://aistudio.google.com/apikey',
    speedRank: 14,
    showInKeysPage: false,
  },
  {
    id: 'sambanova-deepseek',
    title: 'SambaNova — DeepSeek V3.1',
    sub: 'DeepSeek قوي بنفس مفتاح SambaNova',
    baseUrl: 'https://api.sambanova.ai/v1',
    model: 'DeepSeek-V3.1',
    envKey: 'SAMBANOVA_API_KEY',
    envModel: 'SAMBANOVA_DEEPSEEK_MODEL',
    keyFrom: 'sambanova-free',
    bridge: 'deepseek',
    signupUrl: 'https://cloud.sambanova.ai/apis',
    speedRank: 4,
    showInKeysPage: false,
  },
  {
    id: 'sambanova-llama4',
    title: 'SambaNova — Llama 4 Maverick',
    sub: 'Llama 4 بنفس مفتاح SambaNova',
    baseUrl: 'https://api.sambanova.ai/v1',
    model: 'Llama-4-Maverick-17B-128E-Instruct',
    envKey: 'SAMBANOVA_API_KEY',
    envModel: 'SAMBANOVA_LLAMA4_MODEL',
    keyFrom: 'sambanova-free',
    bridge: 'llamascout',
    signupUrl: 'https://cloud.sambanova.ai/apis',
    speedRank: 4,
    showInKeysPage: false,
  },
  {
    id: 'nvidia-deepseek',
    title: 'NVIDIA — DeepSeek V3.1',
    sub: 'DeepSeek بنفس مفتاح NVIDIA',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    model: 'deepseek-ai/deepseek-v3.1',
    envKey: 'NVIDIA_API_KEY',
    envModel: 'NVIDIA_DEEPSEEK_MODEL',
    keyFrom: 'nvidia-nim-free',
    bridge: 'deepseek',
    signupUrl: 'https://build.nvidia.com',
    speedRank: 11,
    showInKeysPage: false,
  },
  {
    id: 'nvidia-qwen',
    title: 'NVIDIA — Qwen3 235B',
    sub: 'Qwen3 الكبير بنفس مفتاح NVIDIA',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    model: 'qwen/qwen3-235b-a22b',
    envKey: 'NVIDIA_API_KEY',
    envModel: 'NVIDIA_QWEN_MODEL',
    keyFrom: 'nvidia-nim-free',
    bridge: 'qwen-coder',
    signupUrl: 'https://build.nvidia.com',
    speedRank: 12,
    showInKeysPage: false,
  },
  {
    id: 'github-deepseek',
    title: 'GitHub — DeepSeek V3',
    sub: 'DeepSeek عبر GitHub Models',
    baseUrl: 'https://models.github.ai/inference',
    model: 'deepseek/DeepSeek-V3-0324',
    envKey: 'GITHUB_MODELS_TOKEN',
    envModel: 'GITHUB_DEEPSEEK_MODEL',
    keyFrom: 'github-models-free',
    bridge: 'deepseek',
    signupUrl: 'https://github.com/settings/personal-access-tokens',
    speedRank: 15,
    showInKeysPage: false,
  },
  {
    id: 'github-llama',
    title: 'GitHub — Llama 3.3 70B',
    sub: 'Llama عبر GitHub Models',
    baseUrl: 'https://models.github.ai/inference',
    model: 'meta/Llama-3.3-70B-Instruct',
    envKey: 'GITHUB_MODELS_TOKEN',
    envModel: 'GITHUB_LLAMA_MODEL',
    keyFrom: 'github-models-free',
    bridge: 'llama',
    signupUrl: 'https://github.com/settings/personal-access-tokens',
    speedRank: 15,
    showInKeysPage: false,
  },
  {
    id: 'groq-kimi',
    title: 'Groq — Kimi K2',
    sub: 'Kimi K2 على Groq بنفس مفتاح Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'moonshotai/kimi-k2-instruct',
    envKey: 'GROQ_API_KEY',
    envModel: 'GROQ_KIMI_MODEL',
    legacyKeyField: 'groqApiKey',
    bridge: 'openai',
    signupUrl: 'https://console.groq.com/keys',
    speedRank: 1,
    showInKeysPage: false,
  },
  {
    id: 'groq-qwen3',
    title: 'Groq — Qwen3 32B',
    sub: 'Qwen3 على Groq بنفس مفتاح Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'qwen/qwen3-32b',
    envKey: 'GROQ_API_KEY',
    envModel: 'GROQ_QWEN3_MODEL',
    legacyKeyField: 'groqApiKey',
    bridge: 'qwen-coder',
    signupUrl: 'https://console.groq.com/keys',
    speedRank: 1,
    showInKeysPage: false,
  },
  {
    id: 'cerebras-gptoss',
    title: 'Cerebras — GPT-OSS 120B',
    sub: 'سرعة خرافية بنفس مفتاح Cerebras',
    baseUrl: 'https://api.cerebras.ai/v1',
    model: 'gpt-oss-120b',
    envKey: 'CEREBRAS_API_KEY',
    envModel: 'CEREBRAS_GPTOSS_MODEL',
    legacyKeyField: 'cerebrasApiKey',
    bridge: 'openai',
    signupUrl: 'https://cloud.cerebras.ai',
    speedRank: 1,
    showInKeysPage: false,
  },
  {
    id: 'cerebras-qwen3',
    title: 'Cerebras — Qwen3 235B',
    sub: 'Qwen3 بنفس مفتاح Cerebras',
    baseUrl: 'https://api.cerebras.ai/v1',
    model: 'qwen-3-235b-a22b-instruct-2507',
    envKey: 'CEREBRAS_API_KEY',
    envModel: 'CEREBRAS_QWEN3_MODEL',
    legacyKeyField: 'cerebrasApiKey',
    bridge: 'qwen-coder',
    signupUrl: 'https://cloud.cerebras.ai',
    speedRank: 2,
    showInKeysPage: false,
  },
  {
    id: 'openrouter-deepseek-free',
    title: 'OpenRouter — DeepSeek V3 Free',
    sub: 'DeepSeek مجاني بنفس مفتاح OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'deepseek/deepseek-chat-v3-0324:free',
    envKey: 'OPENROUTER_API_KEY',
    envModel: 'OPENROUTER_DEEPSEEK_FREE_MODEL',
    legacyKeyField: 'openrouterApiKey',
    bridge: 'deepseek',
    signupUrl: 'https://openrouter.ai/keys',
    speedRank: 16,
    extraHeaders: { 'HTTP-Referer': 'https://janatalhareth.local', 'X-Title': 'Janat Al-Hareth Studio' },
    showInKeysPage: false,
  },
  {
    id: 'openrouter-qwen-free',
    title: 'OpenRouter — Qwen3 235B Free',
    sub: 'Qwen3 مجاني بنفس مفتاح OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'qwen/qwen3-235b-a22b:free',
    envKey: 'OPENROUTER_API_KEY',
    envModel: 'OPENROUTER_QWEN_FREE_MODEL',
    legacyKeyField: 'openrouterApiKey',
    bridge: 'qwen-coder',
    signupUrl: 'https://openrouter.ai/keys',
    speedRank: 17,
    extraHeaders: { 'HTTP-Referer': 'https://janatalhareth.local', 'X-Title': 'Janat Al-Hareth Studio' },
    showInKeysPage: false,
  },
  {
    id: 'openrouter-llama-free',
    title: 'OpenRouter — Llama 3.3 70B Free',
    sub: 'Llama مجاني بنفس مفتاح OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    envKey: 'OPENROUTER_API_KEY',
    envModel: 'OPENROUTER_LLAMA_FREE_MODEL',
    legacyKeyField: 'openrouterApiKey',
    bridge: 'llama',
    signupUrl: 'https://openrouter.ai/keys',
    speedRank: 18,
    extraHeaders: { 'HTTP-Referer': 'https://janatalhareth.local', 'X-Title': 'Janat Al-Hareth Studio' },
    showInKeysPage: false,
  },
  {
    id: 'openrouter-kimi-free',
    title: 'OpenRouter — Kimi K2 Free',
    sub: 'Kimi مجاني بنفس مفتاح OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'moonshotai/kimi-k2:free',
    envKey: 'OPENROUTER_API_KEY',
    envModel: 'OPENROUTER_KIMI_FREE_MODEL',
    legacyKeyField: 'openrouterApiKey',
    bridge: 'openai',
    signupUrl: 'https://openrouter.ai/keys',
    speedRank: 19,
    extraHeaders: { 'HTTP-Referer': 'https://janatalhareth.local', 'X-Title': 'Janat Al-Hareth Studio' },
    showInKeysPage: false,
  },
  {
    id: 'cloudflare-gptoss',
    title: 'Cloudflare — GPT-OSS 120B',
    sub: 'GPT-OSS بنفس مفتاح Cloudflare',
    baseUrl: 'https://api.cloudflare.com/client/v4/accounts/{accountId}/ai/v1',
    needsAccountId: true,
    model: '@cf/openai/gpt-oss-120b',
    envKey: 'CLOUDFLARE_API_TOKEN',
    envModel: 'CLOUDFLARE_GPTOSS_MODEL',
    keyFrom: 'cloudflare-ai-free',
    bridge: 'openai',
    signupUrl: 'https://dash.cloudflare.com/profile/api-tokens',
    speedRank: 9,
    showInKeysPage: false,
  },
  {
    id: 'huggingface-router-free',
    title: 'HuggingFace Router',
    sub: 'موديلات مفتوحة برصيد HF الشهري المجاني',
    baseUrl: 'https://router.huggingface.co/v1',
    model: 'meta-llama/Llama-3.3-70B-Instruct',
    envKey: 'HUGGINGFACE_API_KEY',
    envModel: 'HUGGINGFACE_ROUTER_FREE_MODEL',
    legacyKeyField: 'huggingfaceApiKey',
    bridge: 'llama',
    signupUrl: 'https://huggingface.co/settings/tokens',
    speedRank: 13,
    showInKeysPage: true,
  },
  {
    id: 'deepinfra-free',
    title: 'DeepInfra',
    sub: 'موديلات مفتوحة رخيصة/مجانية بحدود',
    baseUrl: 'https://api.deepinfra.com/v1/openai',
    model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    envKey: 'DEEPINFRA_API_KEY',
    envModel: 'DEEPINFRA_FREE_MODEL',
    bridge: 'llama',
    signupUrl: 'https://deepinfra.com/dash/api_keys',
    speedRank: 8,
    showInKeysPage: true,
  },
  {
    id: 'hyperbolic-free',
    title: 'Hyperbolic',
    sub: 'رصيد تجريبي لموديلات كبيرة',
    baseUrl: 'https://api.hyperbolic.xyz/v1',
    model: 'meta-llama/Llama-3.3-70B-Instruct',
    envKey: 'HYPERBOLIC_API_KEY',
    envModel: 'HYPERBOLIC_FREE_MODEL',
    bridge: 'llama',
    signupUrl: 'https://app.hyperbolic.xyz/settings',
    speedRank: 9,
    showInKeysPage: true,
  },
  {
    id: 'novita-free',
    title: 'Novita AI',
    sub: 'رصيد تجريبي لموديلات Llama/DeepSeek',
    baseUrl: 'https://api.novita.ai/v3/openai',
    model: 'meta-llama/llama-3.3-70b-instruct',
    envKey: 'NOVITA_API_KEY',
    envModel: 'NOVITA_FREE_MODEL',
    bridge: 'llama',
    signupUrl: 'https://novita.ai/settings/key-management',
    speedRank: 10,
    showInKeysPage: true,
  },
  {
    id: 'nebius-free',
    title: 'Nebius AI Studio',
    sub: 'رصيد تجريبي لموديلات مفتوحة',
    baseUrl: 'https://api.studio.nebius.com/v1',
    model: 'meta-llama/Llama-3.3-70B-Instruct',
    envKey: 'NEBIUS_API_KEY',
    envModel: 'NEBIUS_FREE_MODEL',
    bridge: 'llama',
    signupUrl: 'https://studio.nebius.com/settings/api-keys',
    speedRank: 11,
    showInKeysPage: true,
  },
  {
    id: 'aimlapi-free',
    title: 'AI/ML API',
    sub: 'بوابة موديلات كثيرة بحصة مجانية بالساعة',
    baseUrl: 'https://api.aimlapi.com/v1',
    model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    envKey: 'AIMLAPI_KEY',
    envModel: 'AIMLAPI_FREE_MODEL',
    bridge: 'llama',
    signupUrl: 'https://aimlapi.com/app/keys',
    speedRank: 12,
    showInKeysPage: true,
  },
  {
    id: 'nvidia-gptoss',
    title: 'NVIDIA — GPT-OSS 120B',
    sub: 'GPT-OSS بنفس مفتاح NVIDIA (حد يومي مرتفع)',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    model: 'openai/gpt-oss-120b',
    envKey: 'NVIDIA_API_KEY',
    envModel: 'NVIDIA_GPTOSS_MODEL',
    keyFrom: 'nvidia-nim-free',
    bridge: 'openai',
    signupUrl: 'https://build.nvidia.com',
    speedRank: 6,
    showInKeysPage: false,
  },
  {
    id: 'zhipu-glm45-flash',
    title: 'Zhipu — GLM-4.5 Flash',
    sub: 'موديل Flash أحدث بنفس مفتاح Zhipu',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4.5-flash',
    envKey: 'ZHIPU_API_KEY',
    envModel: 'ZHIPU_GLM45_MODEL',
    keyFrom: 'zhipu-glm-free',
    bridge: 'qwen-coder',
    signupUrl: 'https://open.bigmodel.cn/usercenter/apikeys',
    speedRank: 9,
    showInKeysPage: false,
  },
  {
    id: 'groq-instant',
    title: 'Groq — Llama 3.1 8B Instant',
    sub: 'أسرع موديل على Groq (حد يومي كبير)',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.1-8b-instant',
    envKey: 'GROQ_API_KEY',
    envModel: 'GROQ_INSTANT_MODEL',
    legacyKeyField: 'groqApiKey',
    bridge: 'llama',
    signupUrl: 'https://console.groq.com/keys',
    speedRank: 1,
    showInKeysPage: false,
  },
  {
    id: 'llm7-fast',
    title: 'LLM7 Fast (بدون مفتاح)',
    sub: 'موديل سريع على بوابة LLM7 المجانية',
    baseUrl: 'https://api.llm7.io/v1',
    model: 'fast',
    envKey: 'LLM7_API_KEY',
    envModel: 'LLM7_FAST_MODEL',
    keyFrom: 'llm7-free',
    keyOptional: true,
    signupUrl: 'https://token.llm7.io',
    speedRank: 21,
    showInKeysPage: false,
  },
  {
    id: 'llm7-pro',
    title: 'LLM7 Pro (بدون مفتاح)',
    sub: 'موديل أقوى على بوابة LLM7 المجانية',
    baseUrl: 'https://api.llm7.io/v1',
    model: 'pro',
    envKey: 'LLM7_API_KEY',
    envModel: 'LLM7_PRO_MODEL',
    keyFrom: 'llm7-free',
    keyOptional: true,
    signupUrl: 'https://token.llm7.io',
    speedRank: 22,
    showInKeysPage: false,
  },
];

export const KEYED_PROVIDER_MAP: Record<string, KeyedProviderDef> = Object.fromEntries(
  KEYED_PROVIDERS.map((p) => [p.id, p]),
);

export function isKeyedProvider(id: string): id is KeyedProviderId {
  return Object.prototype.hasOwnProperty.call(KEYED_PROVIDER_MAP, id);
}

/** المزودون اللي لهم حقل مفتاح مستقل في صفحة المفاتيح */
export const KEY_PAGE_PROVIDERS = KEYED_PROVIDERS.filter((p) => p.showInKeysPage);
