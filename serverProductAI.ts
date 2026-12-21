/**
 * إضافة منتج بالذكاء: صورة المضخة + مواصفات (نص حر) → بطاقة منتج مرتبة وجاهزة للحفظ.
 * التسلسل: تحليل صورة (Gemini/GitHub/Pollinations) ← تحليل نص (Auto Cascade) ← محلل مواصفات محلي بدون إنترنت.
 * يرجع مسودة فقط؛ الحفظ بالكتالوج يتم بعد مراجعة الأدمن.
 */
import fs from 'fs';
import path from 'path';
import type { Express } from 'express';
import type { CustomAiConfig, ProductItem } from './src/types.ts';
import { KEYED_PROVIDER_MAP } from './src/data/keyedProviders.ts';
import {
  cascadeFreeCloudFallback,
  keyedPoolId,
  resolveKeyedProviderKeyRaw,
  resolveKeyedProviderModel,
  withKeyRotation,
} from './serverHelpers.ts';

export const CATEGORIES = [
  'مضخات زراعية',
  'مضخات ضغط عالي',
  'منظومات حريق',
  'محركات كهربائية',
  'غطاسات',
  'بلورات هواء',
  'مضخات زفت',
  'مضخات دهن',
  'مضخات لطش دبل بشارة',
  'مضخات لطش بشارة واحدة',
] as const;
export const ORIGINS = ['إيطالي', 'إسباني', 'تركي', 'إيراني', 'صيني'] as const;
export const PHASES = ['سنكل فيز (220V)', 'ثري فيز (380V)', 'ميكانيكي / ديزل'] as const;
export const IMPELLERS = ['دبل بشارة', 'بشارة واحدة', 'متعدد المراحل', 'تروس حلزونية', 'ريش هوائية', 'غير محدد'] as const;
const STOCK = ['متوفر بالمخزن', 'حسب الطلب', 'عرض خاص'] as const;

const toWestern = (s: string) => s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
const num = (v: string | undefined) => (v ? Number(v) : NaN);
const trimNum = (n: number) => String(Math.round(n * 10) / 10).replace(/\.0$/, '');

type Draft = Partial<Record<'name' | 'category' | 'origin' | 'phase' | 'impellerType' | 'powerHp' | 'powerKw' | 'maxHeadM' | 'maxFlow' | 'inletOutlet' | 'warranty' | 'description' | 'sku' | 'priceIqd' | 'stockStatus', string>>;

/** محلل مواصفات بدون إنترنت: يستخرج الأرقام والكلمات المفتاحية من نص عربي/إنجليزي */
export function parseSpecsLocal(raw: string): Draft {
  const text = toWestern(raw || '');
  const t = text.toLowerCase();
  const out: Draft = {};

  const hp = t.match(/(\d+(?:\.\d+)?)\s*(?:hp|حصان|حصانا|اتش\s*بي)/i);
  const kw = t.match(/(\d+(?:\.\d+)?)\s*(?:kw|كيلو\s*واط|كيلوواط)/i);
  if (hp) out.powerHp = `${trimNum(num(hp[1]))} HP`;
  if (kw) out.powerKw = `${trimNum(num(kw[1]))} kW`;
  if (hp && !kw) out.powerKw = `${trimNum(num(hp[1]) * 0.7457)} kW`;
  if (kw && !hp) out.powerHp = `${trimNum(Math.round((num(kw[1]) / 0.7457) * 2) / 2)} HP`;

  const head =
    t.match(/(?:رفع|ارتفاع|head|hmax|h\s*max|max\s*head)\D{0,10}(\d+(?:\.\d+)?)\s*(?:m\b|متر|م\b)?/i) ||
    t.match(/(\d+(?:\.\d+)?)\s*(?:متر|m)\b(?!\s*3|³)/i);
  if (head) out.maxHeadM = `${trimNum(num(head[1]))} متر`;

  const flow = t.match(/(\d+(?:\.\d+)?)\s*(l\s*\/\s*min|لتر\s*\/\s*دقيقة|لتر\/دقيقة|لتر\s*بالدقيقة|l\/s|لتر\s*\/\s*ثانية|m3\s*\/\s*h|م3\s*\/\s*س|m³\s*\/\s*h)/i);
  if (flow) {
    const u = flow[2].replace(/\s/g, '').toLowerCase();
    const unit = /min|دقيقة|بالدقيقة/.test(u) ? 'لتر/دقيقة' : /l\/s|ثانية/.test(u) ? 'لتر/ثانية' : 'م³/ساعة';
    out.maxFlow = `${trimNum(num(flow[1]))} ${unit}`;
  }

  if (/380|ثري\s*فيز|ثلاثي|three\s*phase|trifase|3\s*phase/.test(t)) out.phase = 'ثري فيز (380V)';
  else if (/ديزل|diesel|ميكانيك/.test(t)) out.phase = 'ميكانيكي / ديزل';
  else if (/220|سنكل|احادي|أحادي|single\s*phase|monofase/.test(t)) out.phase = 'سنكل فيز (220V)';

  if (/ايطال|إيطال|italy|italian|italia/.test(t)) out.origin = 'إيطالي';
  else if (/اسبان|إسبان|spain|spanish|espa/.test(t)) out.origin = 'إسباني';
  else if (/ترك|turk/.test(t)) out.origin = 'تركي';
  else if (/ايران|إيران|iran/.test(t)) out.origin = 'إيراني';
  else if (/صين|china|chinese/.test(t)) out.origin = 'صيني';

  const inlet = t.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(?:inch|"|إنج|انج|بوصة)?/i);
  if (inlet) out.inletOutlet = `${trimNum(num(inlet[1]))} × ${trimNum(num(inlet[2]))} إنج`;

  if (/غطاس|submersible|borehole/.test(t)) out.category = 'غطاسات';
  else if (/حريق|fire/.test(t)) out.category = 'منظومات حريق';
  else if (/بلور|blower/.test(t)) out.category = 'بلورات هواء';
  else if (/زفت|bitumen|asphalt/.test(t)) out.category = 'مضخات زفت';
  else if (/دهن|زيت|oil|gear\s*pump|تروس/.test(t)) out.category = 'مضخات دهن';
  else if (/دبل|double/.test(t)) out.category = 'مضخات لطش دبل بشارة';
  else if (/بشارة\s*واحدة|single\s*impeller|بشارة\s*منفردة/.test(t)) out.category = 'مضخات لطش بشارة واحدة';
  else if (/ضغط\s*عالي|high\s*pressure|booster/.test(t)) out.category = 'مضخات ضغط عالي';
  else if (/محرك|motor/.test(t) && !/مضخ|pump/.test(t)) out.category = 'محركات كهربائية';
  else if (/زراع|agri|irrigation|سقي/.test(t)) out.category = 'مضخات زراعية';

  if (out.category === 'مضخات لطش دبل بشارة' || /دبل|double\s*impeller/.test(t)) out.impellerType = 'دبل بشارة';
  else if (out.category === 'مضخات لطش بشارة واحدة') out.impellerType = 'بشارة واحدة';
  else if (out.category === 'غطاسات' || /multistage|متعدد\s*المراحل/.test(t)) out.impellerType = 'متعدد المراحل';
  else if (out.category === 'مضخات دهن' || out.category === 'مضخات زفت') out.impellerType = 'تروس حلزونية';
  else if (out.category === 'بلورات هواء') out.impellerType = 'ريش هوائية';

  const w = t.match(/ضمان\s*([^\n.,،]{2,30})/);
  if (w) out.warranty = `ضمان ${w[1].trim()}`;

  const firstLine = text.split('\n').map((l) => l.trim()).find((l) => l.length >= 4 && l.length <= 90);
  if (firstLine) out.name = firstLine;
  return out;
}

const pick = <T extends readonly string[]>(list: T, v: unknown): T[number] | '' => {
  const s = String(v ?? '').trim();
  if (!s) return '';
  const exact = list.find((x) => x === s);
  if (exact) return exact;
  const part = list.find((x) => s.includes(x) || x.includes(s));
  return part || '';
};

function extractJson(text: string): any | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

const SYSTEM_PROMPT =
  'أنت مدخل بيانات خبير بمضخات ومحركات كهربائية لشركة عراقية. حلّل الصورة (إن وُجدت) والنص، واستخرج بطاقة منتج. ' +
  'أعد JSON فقط بدون شرح بهذه المفاتيح: name (اسم تجاري عربي واضح يتضمن النوع والمنشأ والقدرة), ' +
  `category (واحدة من: ${CATEGORIES.join(' | ')}), origin (واحدة من: ${ORIGINS.join(' | ')} أو فارغ إذا غير معروف), ` +
  `phase (واحدة من: ${PHASES.join(' | ')} أو فارغ), impellerType (واحدة من: ${IMPELLERS.join(' | ')}), ` +
  'powerHp (مثل "3 HP"), powerKw (مثل "2.2 kW"), maxHeadM (مثل "58 متر"), maxFlow (مثل "160 لتر/دقيقة"), inletOutlet (مثل "2 × 1.5 إنج"), ' +
  'warranty (إن ذُكر), description (جملتان تسويقيتان بالعربية بناءً على المعلومات الحقيقية فقط). ' +
  'قاعدة صارمة: لا تخترع أرقاماً أو مواصفات غير ظاهرة بالصورة أو غير مذكورة بالنص؛ اترك الحقل فارغاً إذا لم تعرفه.';

async function visionCall(
  baseUrl: string,
  model: string,
  key: string | undefined,
  userText: string,
  images: string[],
  extraHeaders: Record<string, string> = {},
): Promise<{ ok: boolean; text?: string; error?: string }> {
  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}), ...extraHeaders },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 900,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [{ type: 'text', text: userText }, ...images.map((u) => ({ type: 'image_url', image_url: { url: u } }))],
          },
        ],
      }),
      signal: AbortSignal.timeout(40000),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const j: any = await res.json();
    const text = j?.choices?.[0]?.message?.content;
    return text ? { ok: true, text: String(text) } : { ok: false, error: 'استجابة فارغة' };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'خطأ' };
  }
}

function saveDataUrl(mediaDir: string, dataUrl: string, prefix: string): string | null {
  const m = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
  if (!m) return null;
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const name = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
  fs.writeFileSync(path.join(mediaDir, name), Buffer.from(m[2], 'base64'));
  return `/media/${name}`;
}

export function registerProductAI(
  app: Express,
  ctx: { readDb: () => any; mediaDir: string },
): void {
  app.post('/api/admin/product-from-input', async (req, res) => {
    const text = String(req.body?.text || '').slice(0, 4000);
    const images: string[] = (Array.isArray(req.body?.images) ? req.body.images : [])
      .filter((u: unknown) => typeof u === 'string' && /^data:image\/(png|jpeg|jpg|webp);base64,/.test(u as string))
      .slice(0, 3);
    if (!text.trim() && images.length === 0) {
      res.status(400).json({ ok: false, error: 'ارفع صورة أو اكتب المواصفات.' });
      return;
    }

    const db = ctx.readDb();
    const customAi = db.aiConfig?.customAi as CustomAiConfig | undefined;
    const notes: string[] = [];
    let aiJson: any = null;
    let mode = 'local-parser';

    // 1) تحليل الصورة
    if (images.length) {
      const userText = `حلّل صورة المضخة/المحرك${text.trim() ? ` مع هذه المعلومات من صاحب المتجر:\n${text}` : ''}.`;
      const gem = KEYED_PROVIDER_MAP['gemini-openai-free'];
      const gh = KEYED_PROVIDER_MAP['github-models-free'];
      const attempts: Array<{ label: string; run: () => Promise<{ ok: boolean; text?: string; error?: string } | null> }> = [
        {
          label: 'Gemini',
          run: () =>
            withKeyRotation(keyedPoolId(gem), resolveKeyedProviderKeyRaw(gem, customAi), (k) =>
              visionCall(gem.baseUrl, resolveKeyedProviderModel(gem, customAi), k, userText, images),
            ),
        },
        {
          label: 'GitHub Models',
          run: () =>
            withKeyRotation(keyedPoolId(gh), resolveKeyedProviderKeyRaw(gh, customAi), (k) =>
              visionCall(gh.baseUrl, 'openai/gpt-4.1-mini', k, userText, images),
            ),
        },
        { label: 'Pollinations', run: () => visionCall('https://text.pollinations.ai/openai', 'openai', undefined, userText, images) },
      ];
      for (const a of attempts) {
        const r = await a.run();
        if (r?.ok && r.text) {
          const j = extractJson(r.text);
          if (j) {
            aiJson = j;
            mode = `vision-${a.label.toLowerCase().replace(/\s/g, '-')}`;
            notes.push(`تم تحليل الصورة عبر ${a.label}.`);
            break;
          }
        }
      }
      if (!aiJson) notes.push('تعذر تحليل الصورة بالذكاء (لا يوجد مزود رؤية متاح أو لا إنترنت). اعتمدت على النص.');
    }

    // 2) تحليل النص
    if (!aiJson && text.trim()) {
      try {
        const r = await cascadeFreeCloudFallback({
          customAi,
          ollamaUrl: db.aiConfig?.ollamaUrl,
          ollamaModel: db.aiConfig?.selectedOllamaModel,
          jsonMode: true,
          systemPrompt: SYSTEM_PROMPT,
          messages: [{ role: 'user', content: `المعلومات من صاحب المتجر:\n${text}` }],
        });
        const j = r.ok && r.text ? extractJson(r.text) : null;
        if (j) {
          aiJson = j;
          mode = 'text-ai';
          notes.push(`تم ترتيب المواصفات عبر ${r.label || 'الذكاء'}.`);
        }
      } catch {
        // نكمل بالمحلل
      }
    }

    // 3) المحلل المحلي (دائماً يعمل كأساس + احتياط)
    const local = parseSpecsLocal(text);
    if (!aiJson) notes.push('تم الاستخراج بالمحلل المحلي (بدون ذكاء) — راجع الحقول بعناية.');

    const ai = aiJson || {};
    const pickStr = (k: keyof Draft) => String(ai[k] ?? '').trim() || local[k] || '';

    const uncertain: string[] = [];
    const category = pick(CATEGORIES, ai.category) || pick(CATEGORIES, local.category) || (uncertain.push('category'), 'مضخات زراعية');
    const origin = pick(ORIGINS, ai.origin) || pick(ORIGINS, local.origin) || (uncertain.push('origin'), 'تركي');
    const phase = pick(PHASES, ai.phase) || pick(PHASES, local.phase) || (uncertain.push('phase'), 'سنكل فيز (220V)');
    const impellerType = pick(IMPELLERS, ai.impellerType) || pick(IMPELLERS, local.impellerType) || 'غير محدد';
    const powerHp = pickStr('powerHp');
    const powerKw = pickStr('powerKw');
    const maxHeadM = pickStr('maxHeadM');
    const maxFlow = pickStr('maxFlow');
    const inletOutlet = pickStr('inletOutlet');
    if (!powerHp) uncertain.push('powerHp');
    if (!maxHeadM) uncertain.push('maxHeadM');
    if (!maxFlow) uncertain.push('maxFlow');
    if (!inletOutlet) uncertain.push('inletOutlet');

    const nameRaw = pickStr('name');
    const name =
      nameRaw && nameRaw.length >= 4
        ? nameRaw
        : `${category.replace(/^مضخات\s/, 'مضخة ')} ${origin}${powerHp ? ` ${powerHp.replace(' HP', '')} حصان` : ''}`.trim();
    if (!nameRaw) uncertain.push('name');

    const skuBase = `JHC-${({ إيطالي: 'IT', إسباني: 'ES', تركي: 'TR', إيراني: 'IR', صيني: 'CN' } as Record<string, string>)[origin]}-${String(Date.now()).slice(-5)}`;
    const savedImages = images.map((u, i) => saveDataUrl(ctx.mediaDir, u, `product_${i}`)).filter(Boolean) as string[];

    const draft: Omit<ProductItem, 'id' | 'createdAt'> & { images: string[] } = {
      name: name.slice(0, 120),
      category,
      origin,
      phase,
      impellerType,
      powerHp,
      powerKw,
      maxHeadM,
      maxFlow,
      inletOutlet,
      priceIqd: String(ai.priceIqd || '').trim() || 'اتصل للاستفسار',
      warranty: pickStr('warranty') || 'ضمان حقيقي سنة',
      description:
        String(ai.description || '').trim().slice(0, 500) ||
        `${name} — ${category}، منشأ ${origin}${powerHp ? `، بقدرة ${powerHp}` : ''}${maxHeadM ? `، ارتفاع حتى ${maxHeadM}` : ''}. للاستفسار والطلب تواصل مع الشركة.`,
      imageUrl: savedImages[0] || '',
      sku: skuBase,
      stockStatus: (STOCK as readonly string[]).includes(String(ai.stockStatus)) ? (ai.stockStatus as ProductItem['stockStatus']) : 'حسب الطلب',
      images: savedImages,
    };
    res.json({ ok: true, mode, notes, uncertain, draft });
  });
}
