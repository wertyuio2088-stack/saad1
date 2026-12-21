import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import type { CustomAiConfig } from './src/types.ts';
import { KEYED_PROVIDERS, KEYED_PROVIDER_MAP, isKeyedProvider, type KeyedProviderDef } from './src/data/keyedProviders.ts';

let cachedFfmpegPath: string | null | undefined;

export function findFfmpegBinary(): string | null {
  if (cachedFfmpegPath !== undefined) return cachedFfmpegPath;

  const candidates: string[] = [];
  if (process.env.FFMPEG_PATH) candidates.push(process.env.FFMPEG_PATH);

  // Check standard Windows / WinGet paths
  const localAppData = process.env.LOCALAPPDATA || '';
  if (localAppData) {
    const wingetPkgs = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
    if (fs.existsSync(wingetPkgs)) {
      try {
        for (const pkg of fs.readdirSync(wingetPkgs)) {
          if (pkg.toLowerCase().includes('ffmpeg')) {
            const pkgDir = path.join(wingetPkgs, pkg);
            for (const sub of fs.readdirSync(pkgDir)) {
              const exe = path.join(pkgDir, sub, 'bin', 'ffmpeg.exe');
              if (fs.existsSync(exe)) candidates.push(exe);
            }
          }
        }
      } catch {
        // ignore fs scan errors
      }
    }
  }
  candidates.push('C:\\ffmpeg\\bin\\ffmpeg.exe', 'C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe');

  for (const c of candidates) {
    if (c && fs.existsSync(c)) {
      cachedFfmpegPath = c;
      return c;
    }
  }

  // Also check PATH dirs synchronously
  const pathDirs = (process.env.PATH || '').split(path.delimiter);
  const binName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  for (const dir of pathDirs) {
    if (!dir) continue;
    const full = path.join(dir, binName);
    if (fs.existsSync(full)) {
      cachedFfmpegPath = full;
      return full;
    }
  }

  cachedFfmpegPath = null;
  return null;
}

export function convertMediaToMp4(inputPath: string, outputPath: string, fps?: number): Promise<{ ok: boolean; error?: string }> {
  const ffmpeg = findFfmpegBinary();
  if (!ffmpeg) {
    return Promise.resolve({ ok: false, error: 'FFmpeg غير مثبت على الخادم' });
  }
  return new Promise((resolve) => {
    execFile(
      ffmpeg,
      [
        '-y',
        '-i',
        inputPath,
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        '21',
        '-vf',
        'scale=trunc(iw/2)*2:trunc(ih/2)*2',
        // معدل فريمات ثابت: المتصفح يسجّل بمعدل متغير ومنصات كثيرة ترفضه
        ...(fps && fps >= 24 && fps <= 60 ? ['-r', String(Math.round(fps))] : []),
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        '-movflags',
        '+faststart',
        outputPath,
      ],
      { timeout: 90000 },
      (err, _stdout, stderr) => {
        if (err || !fs.existsSync(outputPath)) {
          resolve({ ok: false, error: err?.message || stderr || 'فشل التحويل إلى MP4' });
          return;
        }
        resolve({ ok: true });
      },
    );
  });
}


/** يفحص ترميز الفيديو والصوت بملف (عبر ffmpeg -i) */
export function probeMediaCodecs(file: string): Promise<{ video?: string; audio?: string }> {
  const ffmpeg = findFfmpegBinary();
  if (!ffmpeg) return Promise.resolve({});
  return new Promise((resolve) => {
    execFile(ffmpeg, ['-hide_banner', '-i', file], { timeout: 15000 }, (_err, _stdout, stderr) => {
      const text = String(stderr || '');
      resolve({
        video: text.match(/Video:\s*([a-z0-9_]+)/i)?.[1]?.toLowerCase(),
        audio: text.match(/Audio:\s*([a-z0-9_]+)/i)?.[1]?.toLowerCase(),
      });
    });
  });
}

/** MP4 صالح للمشاركة (واتساب/تيك توك/آيفون): H.264 + AAC (أو بدون صوت) */
export async function isShareableMp4(file: string): Promise<boolean> {
  if (!file.toLowerCase().endsWith('.mp4')) return false;
  const c = await probeMediaCodecs(file);
  return c.video === 'h264' && (!c.audio || c.audio === 'aac');
}

export function extractVideoThumbnail(videoPath: string, outputJpgPath: string): Promise<boolean> {
  const ffmpeg = findFfmpegBinary();
  if (!ffmpeg) return Promise.resolve(false);
  return new Promise((resolve) => {
    execFile(
      ffmpeg,
      ['-y', '-ss', '00:00:01.2', '-i', videoPath, '-frames:v', '1', '-q:v', '2', outputJpgPath],
      { timeout: 20000 },
      (err) => {
        resolve(!err && fs.existsSync(outputJpgPath));
      },
    );
  });
}

export async function callOpenAiCompatibleChat(params: {
  baseUrl: string;
  model: string;
  apiKey?: string;
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  jsonMode?: boolean;
  timeoutMs?: number;
  extraHeaders?: Record<string, string>;
}): Promise<{ ok: boolean; text?: string; error?: string }> {
  const {
    baseUrl,
    model,
    apiKey,
    systemPrompt,
    messages,
    jsonMode = false,
    timeoutMs = 13000,
    extraHeaders = {},
  } = params;
  const cleanBase = baseUrl.replace(/\/$/, '');
  const endpoint = cleanBase.endsWith('/chat/completions') ? cleanBase : `${cleanBase}/chat/completions`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...extraHeaders,
    };
    if (apiKey && apiKey.trim()) {
      headers.Authorization = `Bearer ${apiKey.trim()}`;
    }
    const bodyObj: Record<string, unknown> = {
      model,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
      temperature: 0.65,
      max_tokens: 1100,
    };
    if (jsonMode) {
      bodyObj.response_format = { type: 'json_object' };
    }
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify(bodyObj),
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = json.choices?.[0]?.message?.content?.trim();
    if (!text) return { ok: false, error: 'استجابة فارغة' };
    return { ok: true, text };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function callPollinationsText(params: {
  model: string;
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  jsonMode?: boolean;
  timeoutMs?: number;
}): Promise<{ ok: boolean; text?: string }> {
  const { model, systemPrompt, messages, jsonMode = false, timeoutMs = 13000 } = params;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const bodyObj: Record<string, unknown> = {
      model,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    };
    if (jsonMode) bodyObj.jsonMode = true;

    const res = await fetch('https://text.pollinations.ai/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(bodyObj),
    });
    clearTimeout(timer);
    if (!res.ok) return { ok: false };
    const txt = (await res.text()).trim();
    if (!txt || txt.startsWith('<!DOCTYPE') || txt.includes('Bad Gateway')) return { ok: false };
    return { ok: true, text: txt };
  } catch {
    return { ok: false };
  }
}

// ===================== صحة المزودين + الإيقاف المؤقت (Circuit Breaker) =====================

interface ProviderHealth {
  ok: number;
  fail: number;
  lastError?: string;
  lastOkAt?: number;
  lastFailAt?: number;
  lastLatencyMs?: number;
  cooldownUntil?: number;
}

const providerHealth = new Map<string, ProviderHealth>();
/** بعد هذا العدد من الفشل المتتالي يتوقف المزود مؤقتاً */
const COOLDOWN_AFTER_FAILS = 2;
const COOLDOWN_MS = 5 * 60 * 1000;
const consecutiveFails = new Map<string, number>();

function recordProviderResult(id: string, ok: boolean, latencyMs: number, error?: string): void {
  const h = providerHealth.get(id) || { ok: 0, fail: 0 };
  if (ok) {
    h.ok += 1;
    h.lastOkAt = Date.now();
    h.lastLatencyMs = latencyMs;
    h.cooldownUntil = undefined;
    consecutiveFails.set(id, 0);
  } else {
    h.fail += 1;
    h.lastFailAt = Date.now();
    h.lastError = error;
    const n = (consecutiveFails.get(id) || 0) + 1;
    consecutiveFails.set(id, n);
    if (n >= COOLDOWN_AFTER_FAILS) h.cooldownUntil = Date.now() + COOLDOWN_MS;
  }
  providerHealth.set(id, h);
}

export function isProviderCoolingDown(id: string): boolean {
  const h = providerHealth.get(id);
  return Boolean(h?.cooldownUntil && h.cooldownUntil > Date.now());
}

export function resetProviderCooldown(id?: string): void {
  if (id) {
    const h = providerHealth.get(id);
    if (h) h.cooldownUntil = undefined;
    consecutiveFails.set(id, 0);
    return;
  }
  for (const h of providerHealth.values()) h.cooldownUntil = undefined;
  consecutiveFails.clear();
}

export function getProviderHealthSnapshot(): Record<string, ProviderHealth & { coolingDown: boolean }> {
  const out: Record<string, ProviderHealth & { coolingDown: boolean }> = {};
  for (const [id, h] of providerHealth.entries()) {
    out[id] = { ...h, coolingDown: Boolean(h.cooldownUntil && h.cooldownUntil > Date.now()) };
  }
  return out;
}


// ===================== تدوير المفاتيح التلقائي (Key Rotation) =====================
// المستخدم يضع أكثر من مفتاح للمزود (كل مفتاح بسطر أو مفصولة بفاصلة). نوزّع الطلبات بالدور،
// وإذا مفتاح فشل بسبب الحصة (429) أو صلاحيته (401/403/402) نوقفه مؤقتاً ونكمل بالمفتاح التالي.

const keyCooldown = new Map<string, number>();
const keyCursor = new Map<string, number>();

export function splitKeys(raw?: string): string[] {
  return Array.from(
    new Set(
      String(raw || '')
        .split(/[\s,;]+/)
        .map((k) => k.trim())
        .filter((k) => k.length > 5),
    ),
  );
}

function orderedKeys(pool: string, raw?: string): string[] {
  const all = splitKeys(raw);
  if (all.length <= 1) return all;
  const now = Date.now();
  const ready = all.filter((k) => (keyCooldown.get(`${pool}|${k}`) || 0) <= now);
  const list = ready.length ? ready : all; // إذا الكل موقوف نجرب الكل
  const start = (keyCursor.get(pool) || 0) % list.length;
  keyCursor.set(pool, start + 1); // توزيع بالدور بين الطلبات
  return [...list.slice(start), ...list.slice(0, start)];
}

function markKeyFailure(pool: string, key: string, error?: string): boolean {
  const m = String(error || '').match(/HTTP (\d{3})/);
  const code = m ? Number(m[1]) : 0;
  const ms = code === 429 ? 90_000 : code === 401 || code === 403 ? 6 * 3600_000 : code === 402 ? 3600_000 : 0;
  if (!ms) return false;
  keyCooldown.set(`${pool}|${key}`, Date.now() + ms);
  return true; // فشل متعلق بالمفتاح نفسه → جرّب المفتاح التالي
}

export function getKeyPoolInfo(pool: string, raw?: string): { total: number; ready: number } {
  const all = splitKeys(raw);
  const now = Date.now();
  return { total: all.length, ready: all.filter((k) => (keyCooldown.get(`${pool}|${k}`) || 0) <= now).length };
}

export async function withKeyRotation<T extends { ok: boolean; error?: string }>(
  pool: string,
  raw: string | undefined,
  fn: (key: string, index: number, total: number) => Promise<T>,
  maxTries = 3,
): Promise<(T & { keyIndex?: number; keyTotal?: number }) | null> {
  const keys = orderedKeys(pool, raw);
  if (!keys.length) return null;
  let last: T | null = null;
  for (let i = 0; i < Math.min(maxTries, keys.length); i++) {
    const r = await fn(keys[i], i, keys.length);
    if (r.ok) return Object.assign(r, { keyIndex: splitKeys(raw).indexOf(keys[i]) + 1, keyTotal: keys.length });
    last = r;
    if (!markKeyFailure(pool, keys[i], r.error)) break; // فشل غير متعلق بالمفتاح
  }
  return last;
}

// ===================== المزودون المسجّلون (سجل البيانات) =====================

/** كل مفاتيح المزود كنص خام (قد تحتوي عدة مفاتيح) */
export function resolveKeyedProviderKeyRaw(def: KeyedProviderDef, customAi?: Partial<CustomAiConfig>): string {
  if (def.keyFrom && KEYED_PROVIDER_MAP[def.keyFrom]) {
    const own = customAi?.extraKeys?.[def.id]?.trim();
    return own || resolveKeyedProviderKeyRaw(KEYED_PROVIDER_MAP[def.keyFrom], customAi);
  }
  const fromLegacy = def.legacyKeyField ? (customAi?.[def.legacyKeyField] as string | undefined)?.trim() : '';
  const fromExtra = customAi?.extraKeys?.[def.id]?.trim() || '';
  const fromEnv = process.env[def.envKey]?.trim() || '';
  return fromLegacy || fromExtra || fromEnv;
}

/** أول مفتاح (للاستعمالات التي لا تحتاج تدوير) */
export function resolveKeyedProviderKey(def: KeyedProviderDef, customAi?: Partial<CustomAiConfig>): string {
  return splitKeys(resolveKeyedProviderKeyRaw(def, customAi))[0] || '';
}

export function keyedPoolId(def: KeyedProviderDef): string {
  return def.legacyKeyField || def.keyFrom || def.id;
}

export function resolveKeyedProviderModel(def: KeyedProviderDef, customAi?: Partial<CustomAiConfig>): string {
  return customAi?.extraModels?.[def.id]?.trim() || process.env[def.envModel]?.trim() || def.model;
}

export function keyedProviderHasKey(def: KeyedProviderDef, customAi?: Partial<CustomAiConfig>): boolean {
  if (def.keyOptional) return true;
  if (!resolveKeyedProviderKey(def, customAi)) return false;
  if (def.needsAccountId) {
    const acct = customAi?.extraKeys?.['cloudflare-account-id']?.trim() || process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    return Boolean(acct);
  }
  return true;
}

export async function callKeyedProvider(params: {
  def: KeyedProviderDef;
  customAi?: Partial<CustomAiConfig>;
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  jsonMode?: boolean;
  /** تجاوز الإيقاف المؤقت (للاختبار اليدوي) */
  ignoreCooldown?: boolean;
}): Promise<{ ok: boolean; text?: string; label?: string; error?: string }> {
  const { def, customAi, systemPrompt, messages, jsonMode = false, ignoreCooldown = false } = params;

  if (!ignoreCooldown && isProviderCoolingDown(def.id)) {
    return { ok: false, error: 'المزود متوقف مؤقتاً بعد فشل متكرر (يعاد المحاولة بعد 5 دقائق)' };
  }
  if (!keyedProviderHasKey(def, customAi)) {
    return { ok: false, error: 'لا يوجد مفتاح لهذا المزود' };
  }

  let baseUrl = def.baseUrl;
  if (def.needsAccountId) {
    const acct = customAi?.extraKeys?.['cloudflare-account-id']?.trim() || process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || '';
    baseUrl = baseUrl.replace('{accountId}', encodeURIComponent(acct));
  }

  const model = resolveKeyedProviderModel(def, customAi);
  const started = Date.now();
  const callWith = (key: string) =>
    callOpenAiCompatibleChat({
      baseUrl,
      model,
      apiKey: key || (def.keyOptional ? 'unused' : undefined),
      systemPrompt,
      messages,
      jsonMode,
      timeoutMs: 15000,
      extraHeaders: def.extraHeaders,
    });

  let r: { ok: boolean; text?: string; error?: string; keyIndex?: number; keyTotal?: number } | null;
  if (def.keyOptional) {
    const raw = resolveKeyedProviderKeyRaw(def, customAi);
    r = splitKeys(raw).length ? await withKeyRotation(keyedPoolId(def), raw, (k) => callWith(k)) : await callWith('');
  } else {
    r = await withKeyRotation(keyedPoolId(def), resolveKeyedProviderKeyRaw(def, customAi), (k) => callWith(k));
  }
  if (!r) return { ok: false, error: 'لا يوجد مفتاح لهذا المزود' };
  recordProviderResult(def.id, r.ok, Date.now() - started, r.error);
  if (r.ok) {
    const multi = r.keyTotal && r.keyTotal > 1 ? ` · مفتاح ${r.keyIndex}/${r.keyTotal}` : '';
    return { ok: true, text: r.text, label: `${def.title} (${model})${multi}` };
  }
  return { ok: false, error: r.error };
}

/** هل هذا المزود يُعالَج عبر tryExtendedProviderText؟ (يوحّد الشروط المكررة في server.ts) */
export function isExtendedProviderId(provider: string): boolean {
  return (
    provider === 'custom-openai' ||
    provider === 'groq-free' ||
    provider === 'cerebras-free' ||
    provider === 'together-free' ||
    provider === 'mistral-free' ||
    provider.startsWith('openrouter-') ||
    provider.startsWith('huggingface') ||
    isKeyedProvider(provider)
  );
}

export async function tryExtendedProviderText(params: {
  provider: string;
  customAi?: Partial<CustomAiConfig>;
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  jsonMode?: boolean;
}): Promise<{ ok: boolean; text?: string; label?: string; error?: string }> {
  const { provider, customAi, systemPrompt, messages, jsonMode = false } = params;

  // المزودون الجدد من السجل (Gemini/SambaNova/NVIDIA/GitHub/Cloudflare/GLM/...)
  if (isKeyedProvider(provider)) {
    const def = KEYED_PROVIDER_MAP[provider];
    const r = await callKeyedProvider({ def, customAi, systemPrompt, messages, jsonMode });
    if (r.ok) return r;
    if (def.bridge) {
      const p = await callPollinationsText({ model: def.bridge, systemPrompt, messages, jsonMode });
      if (p.ok) return { ok: true, text: p.text, label: `${def.title} ← جسر مجاني (${def.bridge})` };
    }
    return { ok: false, error: r.error };
  }

  if (provider === 'custom-openai') {
    const url = customAi?.customBaseUrl?.trim();
    if (!url) {
      return { ok: false, error: 'يرجى إدخال رابط Base URL للمزود المخصص في تبويب المزودون' };
    }
    const model = customAi?.customModel?.trim() || 'gpt-4o-mini';
    const r = await callOpenAiCompatibleChat({
      baseUrl: url,
      model,
      apiKey: customAi?.customApiKey,
      systemPrompt,
      messages,
      jsonMode,
    });
    return r.ok ? { ok: true, text: r.text, label: `Custom API (${model})` } : { ok: false, error: r.error };
  }

  if (provider === 'groq-free') {
    const raw = customAi?.groqApiKey?.trim() || process.env.GROQ_API_KEY?.trim();
    const r = await withKeyRotation('groqApiKey', raw, (key) =>
      callOpenAiCompatibleChat({ baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', apiKey: key, systemPrompt, messages, jsonMode }),
    );
    if (r?.ok) return { ok: true, text: r.text, label: `Groq Cloud LPU (Llama 3.3 70B)${r.keyTotal && r.keyTotal > 1 ? ` · مفتاح ${r.keyIndex}/${r.keyTotal}` : ''}` };
    const p = await callPollinationsText({ model: 'llama', systemPrompt, messages, jsonMode });
    if (p.ok) return { ok: true, text: p.text, label: 'Groq / Llama 3.3 Free Bridge (مجاني)' };
  }

  if (provider === 'cerebras-free') {
    const raw = customAi?.cerebrasApiKey?.trim() || process.env.CEREBRAS_API_KEY?.trim();
    const r = await withKeyRotation('cerebrasApiKey', raw, (key) =>
      callOpenAiCompatibleChat({ baseUrl: 'https://api.cerebras.ai/v1', model: 'llama-3.3-70b', apiKey: key, systemPrompt, messages, jsonMode }),
    );
    if (r?.ok) return { ok: true, text: r.text, label: 'Cerebras Ultra-Fast (Llama 3.3)' };
    const p = await callPollinationsText({ model: 'llama', systemPrompt, messages, jsonMode });
    if (p.ok) return { ok: true, text: p.text, label: 'Cerebras / Llama 3.3 Free Bridge (مجاني)' };
  }

  if (provider === 'openrouter-free' || provider === 'openrouter-llama33-free' || provider === 'openrouter-qwen-free') {
    const orRaw = customAi?.openrouterApiKey?.trim() || process.env.OPENROUTER_API_KEY?.trim();
    const orModel =
      provider === 'openrouter-llama33-free'
        ? 'meta-llama/llama-3.3-70b-instruct:free'
        : provider === 'openrouter-qwen-free'
          ? 'qwen/qwen3-32b:free'
          : 'deepseek/deepseek-r1:free';
    {
      const r = await withKeyRotation('openrouterApiKey', orRaw, (key) =>
        callOpenAiCompatibleChat({
          baseUrl: 'https://openrouter.ai/api/v1',
          model: orModel,
          apiKey: key,
          systemPrompt,
          messages,
          jsonMode,
          extraHeaders: { 'HTTP-Referer': 'https://janatalhareth.local', 'X-Title': 'Janat Al-Hareth Studio' },
        }),
      );
      if (r?.ok) return { ok: true, text: r.text, label: `OpenRouter (${orModel})` };
    }
    const fallbackModel = provider === 'openrouter-llama33-free' ? 'llama' : provider === 'openrouter-qwen-free' ? 'qwen-coder' : 'deepseek-reasoning';
    const p = await callPollinationsText({ model: fallbackModel, systemPrompt, messages, jsonMode });
    if (p.ok) return { ok: true, text: p.text, label: `OpenRouter Free Bridge (${fallbackModel})` };
  }

  if (provider === 'together-free') {
    const key = process.env.TOGETHER_API_KEY?.trim();
    if (key) {
      const r = await callOpenAiCompatibleChat({
        baseUrl: 'https://api.together.xyz/v1',
        model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free',
        apiKey: key,
        systemPrompt,
        messages,
        jsonMode,
      });
      if (r.ok) return { ok: true, text: r.text, label: 'Together AI Free' };
    }
    const p = await callPollinationsText({ model: 'llamascout', systemPrompt, messages, jsonMode });
    if (p.ok) return { ok: true, text: p.text, label: 'Together / Llama 4 Free Bridge (مجاني)' };
  }

  if (provider === 'mistral-free') {
    const key = process.env.MISTRAL_API_KEY?.trim();
    if (key) {
      const r = await callOpenAiCompatibleChat({
        baseUrl: 'https://api.mistral.ai/v1',
        model: 'mistral-small-latest',
        apiKey: key,
        systemPrompt,
        messages,
        jsonMode,
      });
      if (r.ok) return { ok: true, text: r.text, label: 'Mistral Cloud Free' };
    }
    const p = await callPollinationsText({ model: 'mistral', systemPrompt, messages, jsonMode });
    if (p.ok) return { ok: true, text: p.text, label: 'Mistral Free Bridge (مجاني)' };
  }

  if (provider === 'huggingface' || provider === 'huggingface-mistral' || provider === 'huggingface-llama') {
    const hfModel =
      provider === 'huggingface-mistral'
        ? 'mistralai/Mistral-7B-Instruct-v0.3'
        : provider === 'huggingface-llama'
          ? 'meta-llama/Llama-3.3-70B-Instruct'
          : 'Qwen/Qwen2.5-72B-Instruct';
    const hfRaw = customAi?.huggingfaceApiKey?.trim() || process.env.HUGGINGFACE_API_KEY?.trim();
    const hfCall = (key?: string) =>
      callOpenAiCompatibleChat({
        baseUrl: `https://api-inference.huggingface.co/models/${hfModel}/v1`,
        model: hfModel,
        apiKey: key,
        systemPrompt,
        messages,
        jsonMode,
      });
    const r = splitKeys(hfRaw).length ? (await withKeyRotation('huggingfaceApiKey', hfRaw, (k) => hfCall(k))) || { ok: false } : await hfCall();
    if (r.ok) return { ok: true, text: r.text, label: `HuggingFace (${hfModel.split('/')[1]})` };
  }

  return { ok: false };
}

export async function cascadeFreeCloudFallback(params: {
  customAi?: Partial<CustomAiConfig>;
  ollamaUrl?: string;
  ollamaModel?: string;
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  jsonMode?: boolean;
}): Promise<{ ok: boolean; text?: string; label?: string }> {
  const { customAi, ollamaUrl, ollamaModel, systemPrompt, messages, jsonMode = false } = params;

  // 1. Custom OpenAI if configured
  if (customAi?.customBaseUrl?.trim()) {
    const customRes = await tryExtendedProviderText({
      provider: 'custom-openai',
      customAi,
      systemPrompt,
      messages,
      jsonMode,
    });
    if (customRes.ok && customRes.text) return customRes;
  }

  // 2. Groq / OpenRouter / Cerebras if keys exist
  if (customAi?.groqApiKey?.trim() || process.env.GROQ_API_KEY) {
    const groqRes = await tryExtendedProviderText({ provider: 'groq-free', customAi, systemPrompt, messages, jsonMode });
    if (groqRes.ok && groqRes.text) return groqRes;
  }
  if (customAi?.openrouterApiKey?.trim() || process.env.OPENROUTER_API_KEY) {
    const orRes = await tryExtendedProviderText({ provider: 'openrouter-qwen-free', customAi, systemPrompt, messages, jsonMode });
    if (orRes.ok && orRes.text) return orRes;
  }

  // 2.5 كل مزود مسجّل عنده مفتاح، مرتب حسب السرعة (المتوقفون مؤقتاً يُتخطّون)
  const effectiveRank = (d: KeyedProviderDef): number => {
    const hh = providerHealth.get(d.id);
    // مزود نجح سابقاً: نرتبه بسرعته الفعلية (بالثواني). غير مختبر: بعد المجرَّبين حسب الترتيب الافتراضي.
    if (hh?.lastOkAt && hh.lastLatencyMs) return hh.lastLatencyMs / 1000;
    return 50 + d.speedRank;
  };
  const keyedWithKeys = KEYED_PROVIDERS.filter((d) => !d.keyOptional && keyedProviderHasKey(d, customAi)).sort(
    (a, b) => effectiveRank(a) - effectiveRank(b),
  );
  const seenModels = new Set<string>();
  let keyedAttempts = 0;
  for (const def of keyedWithKeys) {
    if (isProviderCoolingDown(def.id)) continue;
    if (keyedAttempts >= 8) break;
    keyedAttempts += 1;
    const dedupe = `${def.baseUrl}|${resolveKeyedProviderModel(def, customAi)}`;
    if (seenModels.has(dedupe)) continue;
    seenModels.add(dedupe);
    const r = await callKeyedProvider({ def, customAi, systemPrompt, messages, jsonMode });
    if (r.ok && r.text) return { ok: true, text: r.text, label: `Auto Cascade ← ${r.label}` };
  }

  // 3. Fast Local Ollama probe (1.2s timeout so cloud servers don't hang)
  if (ollamaUrl) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 1400);
      const ping = await fetch(`${ollamaUrl.replace(/\/$/, '')}/api/tags`, { signal: controller.signal });
      clearTimeout(t);
      if (ping.ok) {
        const olRes = await fetch(`${ollamaUrl.replace(/\/$/, '')}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: ollamaModel || 'aya-expanse:8b',
            stream: false,
            ...(jsonMode ? { format: 'json' } : {}),
            messages: [{ role: 'system', content: systemPrompt }, ...messages],
          }),
        });
        if (olRes.ok) {
          const j = (await olRes.json()) as { message?: { content?: string } };
          if (j.message?.content) {
            return { ok: true, text: j.message.content, label: `Auto Cascade ← Ollama (${ollamaModel || 'aya-expanse:8b'})` };
          }
        }
      }
    } catch {
      // Ollama not running locally, continue cascade
    }
  }

  // 4. Live Free Cloud Pollinations Multi-Model Cascade
  const pollCandidates = ['openai', 'deepseek', 'qwen-coder', 'llama', 'mistral', 'gemini'];
  for (const m of pollCandidates) {
    const hid = `pollinations:${m}`;
    if (isProviderCoolingDown(hid)) continue;
    const t0 = Date.now();
    const res = await callPollinationsText({ model: m, systemPrompt, messages, jsonMode, timeoutMs: 11000 });
    recordProviderResult(hid, Boolean(res.ok && res.text), Date.now() - t0, res.ok ? undefined : 'فشل أو انتهت المهلة');
    if (res.ok && res.text) {
      return { ok: true, text: res.text, label: `Auto Cascade ← Pollinations (${m}) مجاني` };
    }
  }

  // 4.5 بوابة LLM7 وPollinations OpenAI المجانية بدون مفتاح
  for (const id of [
    'llm7-gpt41-free',
    'llm7-gemini-free',
    'llm7-qwen-free',
    'llm7-deepseek-free',
    'llm7-claude-free',
    'llm7-free',
    'llm7-fast',
    'llm7-pro',
    'pollinations-chat-fast',
    'pollinations-chat-arabic',
    'pollinations-chat-sales',
  ] as const) {
    if (isProviderCoolingDown(id)) continue;
    const def = KEYED_PROVIDER_MAP[id];
    if (!def) continue;
    const llm7 = await callKeyedProvider({ def, customAi, systemPrompt, messages, jsonMode });
    if (llm7.ok && llm7.text) return { ok: true, text: llm7.text, label: `Auto Cascade ← ${llm7.label}` };
  }

  // 5. HuggingFace Open Inference fallback
  const hfRes = await tryExtendedProviderText({ provider: 'huggingface', customAi, systemPrompt, messages, jsonMode });
  if (hfRes.ok && hfRes.text) return hfRes;

  return { ok: false };
}
