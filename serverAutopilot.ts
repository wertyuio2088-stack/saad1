/**
 * الطيار الآلي: يختار منتجاً (الأقدم نشراً)، يكتب منشوراً بالذكاء المجاني، وينشئ مسودة (أو جدولة مباشرة).
 * يستعمل صورة المنتج الموجودة (موثوقة وسريعة). الفيديو يُنتج من تبويب «فيديو من فكرة» لأنه يُصوَّر بالمتصفح.
 */
import crypto from 'crypto';
import type { Express } from 'express';
import type { AutopilotSettings, CustomAiConfig, ProductItem, ScheduledPost } from './src/types.ts';
import { cascadeFreeCloudFallback } from './serverHelpers.ts';
import { baghdadNow, todayBaghdad } from './serverInsights.ts';

export const DEFAULT_AUTOPILOT: AutopilotSettings = {
  enabled: false,
  postsPerWeek: 3,
  hour: 18,
  autoApprove: false,
  lastRunDay: '',
  lastResult: '',
};

export function normalizeAutopilot(raw: Partial<AutopilotSettings> | undefined): AutopilotSettings {
  const r = raw || {};
  const clamp = (v: unknown, lo: number, hi: number, d: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
  };
  return {
    enabled: Boolean(r.enabled),
    postsPerWeek: clamp(r.postsPerWeek, 1, 7, 3),
    hour: clamp(r.hour, 0, 23, 18),
    autoApprove: Boolean(r.autoApprove),
    lastRunDay: typeof r.lastRunDay === 'string' ? r.lastRunDay.slice(0, 10) : '',
    lastResult: typeof r.lastResult === 'string' ? r.lastResult.slice(0, 300) : '',
  };
}

interface Ctx {
  readDb: () => any;
  writeDb: (db: any) => void;
  notify: (text: string) => Promise<void>;
  company: { name: string; phone: string };
}

function extractJson(text: string): any | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

export async function runAutopilotOnce(ctx: Ctx, force = false): Promise<{ ok: boolean; message: string }> {
  const db = ctx.readDb();
  const ap = normalizeAutopilot(db.autopilot);
  const hidden = new Set<string>(db.storefront?.hiddenProductIds || []);
  const products: ProductItem[] = (db.products as ProductItem[]).filter((p) => !hidden.has(p.id) && (p.processedImageUrl || p.imageUrl));
  if (!products.length) return { ok: false, message: 'ما في منتجات بصور متاحة.' };

  // المنتج الأقدم نشراً
  const last: Record<string, number> = {};
  for (const post of db.posts as ScheduledPost[]) last[post.productId] = Math.max(last[post.productId] || 0, new Date(post.createdAt).getTime() || 0);
  const product = [...products].sort((a, b) => (last[a.id] || 0) - (last[b.id] || 0))[0];

  let caption = '';
  let hashtags: string[] = [];
  try {
    const r = await cascadeFreeCloudFallback({
      customAi: db.aiConfig?.customAi as CustomAiConfig | undefined,
      ollamaUrl: db.aiConfig?.ollamaUrl,
      ollamaModel: db.aiConfig?.selectedOllamaModel,
      jsonMode: true,
      systemPrompt:
        'أنت كاتب محتوى تسويقي لشركة مضخات عراقية. أعد JSON فقط: {"caption":"منشور فيسبوك قصير بالعراقي (4-6 أسطر) فيه عنوان جذاب وأهم 3 مواصفات ودعوة للتواصل بدون اختلاق أسعار","hashtags":["#..."]} بحد أقصى 6 هاشتاغات.',
      messages: [
        {
          role: 'user',
          content: `المنتج: ${product.name}\nالفئة: ${product.category}\nالمنشأ: ${product.origin}\nالقدرة: ${product.powerHp} HP\nالارتفاع الأقصى: ${product.maxHeadM} م\nالتدفق: ${product.maxFlow}\nالضمان: ${product.warranty}\nالوصف: ${product.description}\nهاتف الشركة: ${ctx.company.phone}`,
        },
      ],
    });
    const j = r.ok && r.text ? extractJson(r.text) : null;
    if (j?.caption) {
      caption = String(j.caption).slice(0, 1500);
      hashtags = (Array.isArray(j.hashtags) ? j.hashtags : []).map((h: unknown) => String(h).slice(0, 40)).slice(0, 6);
    }
  } catch {
    // fallback below
  }
  if (!caption) {
    caption = `${product.name}\n${product.category} — منشأ ${product.origin}\nقدرة ${product.powerHp} HP · ارتفاع حتى ${product.maxHeadM} م\nللاستفسار والطلب: ${ctx.company.phone}`;
    hashtags = ['#مضخات', '#العراق', '#بغداد'];
  }

  const now = new Date();
  const post: ScheduledPost = {
    id: `auto-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
    productId: product.id,
    productName: product.name,
    platform: 'facebook',
    mediaType: 'image',
    mediaUrl: product.processedImageUrl || product.imageUrl,
    caption,
    hashtags,
    scheduledAt: new Date(now.getTime() + 5 * 60 * 1000).toISOString(),
    status: ap.autoApprove ? 'scheduled' : 'draft',
    publishMode: 'live',
    resultLog: 'أُنشئ بواسطة الطيار الآلي',
    createdAt: now.toISOString(),
  };
  db.posts.unshift(post);
  db.autopilot = { ...ap, lastRunDay: todayBaghdad(), lastResult: `${product.name} — ${ap.autoApprove ? 'مجدول' : 'مسودة بانتظار موافقتك'}` };
  ctx.writeDb(db);
  await ctx.notify(
    ap.autoApprove
      ? `🤖 الطيار الآلي جدول منشوراً لـ: ${product.name}`
      : `🤖 الطيار الآلي جهّز مسودة منشور لـ: ${product.name}\nراجعها من تبويب «النشر التلقائي» ووافق عليها.`,
  );
  return { ok: true, message: db.autopilot.lastResult };
}

export function registerAutopilot(app: Express, ctx: Ctx): void {
  app.get('/api/admin/autopilot', (_req, res) => {
    res.json({ settings: normalizeAutopilot(ctx.readDb().autopilot) });
  });
  app.post('/api/admin/autopilot', (req, res) => {
    const db = ctx.readDb();
    const prev = normalizeAutopilot(db.autopilot);
    db.autopilot = normalizeAutopilot({ ...prev, ...(req.body?.settings || {}), lastRunDay: prev.lastRunDay, lastResult: prev.lastResult });
    ctx.writeDb(db);
    res.json({ ok: true, settings: db.autopilot });
  });
  app.post('/api/admin/autopilot/run-now', async (_req, res) => {
    const r = await runAutopilotOnce(ctx, true);
    res.json(r);
  });

  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const db = ctx.readDb();
      const ap = normalizeAutopilot(db.autopilot);
      if (!ap.enabled) return;
      const today = todayBaghdad();
      if (ap.lastRunDay === today || baghdadNow().getUTCHours() < ap.hour) return;
      const gapDays = Math.max(1, Math.floor(7 / ap.postsPerWeek));
      if (ap.lastRunDay) {
        const diff = (Date.parse(today) - Date.parse(ap.lastRunDay)) / 86400000;
        if (diff < gapDays) return;
      }
      await runAutopilotOnce(ctx);
    } catch {
      // الحلقة تبقى حية
    } finally {
      running = false;
    }
  }, 10 * 60 * 1000).unref();
}
