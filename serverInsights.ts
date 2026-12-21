/**
 * إحصائيات واجهة الزبون (بدون أي بيانات شخصية) + إشعارات تلغرام.
 * الإحصائيات تُخزَّن بملف data/analytics.json منفصل حتى لا تثقل db.json.
 */
import fs from 'fs';
import path from 'path';

interface DayStats {
  views: number;
  productViews: Record<string, number>;
  advisor: number;
  requests: number;
}
interface Analytics {
  days: Record<string, DayStats>;
  questions: Array<{ t: string; q: string }>;
}

let file = '';
let cache: Analytics | null = null;
let dirty = false;

export function initInsights(dataDir: string): void {
  file = path.join(dataDir, 'analytics.json');
  setInterval(flush, 5000).unref();
}

const baghdadDay = (): string => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
export const baghdadNow = (): Date => new Date(Date.now() + 3 * 3600 * 1000);
export const todayBaghdad = baghdadDay;

function load(): Analytics {
  if (cache) return cache;
  try {
    cache = JSON.parse(fs.readFileSync(file, 'utf-8')) as Analytics;
    if (!cache.days || !Array.isArray(cache.questions)) throw new Error('bad');
  } catch {
    cache = { days: {}, questions: [] };
  }
  return cache;
}

function flush(): void {
  if (!dirty || !cache || !file) return;
  try {
    fs.writeFileSync(file, JSON.stringify(cache), 'utf-8');
    dirty = false;
  } catch {
    // الإحصائيات ثانوية: لا توقف التطبيق
  }
}

export function track(kind: 'view' | 'product' | 'advisor' | 'request', productId?: string, question?: string): void {
  if (!file) return;
  const a = load();
  const day = baghdadDay();
  const d = (a.days[day] ||= { views: 0, productViews: {}, advisor: 0, requests: 0 });
  if (kind === 'view') d.views += 1;
  else if (kind === 'advisor') {
    d.advisor += 1;
    if (question) {
      a.questions.unshift({ t: new Date().toISOString(), q: question.slice(0, 200) });
      a.questions = a.questions.slice(0, 60);
    }
  } else if (kind === 'request') d.requests += 1;
  else if (kind === 'product' && productId) {
    const id = productId.slice(0, 80);
    if (Object.keys(d.productViews).length < 300 || id in d.productViews) d.productViews[id] = (d.productViews[id] || 0) + 1;
  }
  // نحتفظ بآخر 90 يوم فقط
  const keys = Object.keys(a.days).sort();
  while (keys.length > 90) delete a.days[keys.shift()!];
  dirty = true;
}

export function getAnalytics(days = 14) {
  const a = load();
  const out: Array<{ day: string; views: number; advisor: number; requests: number }> = [];
  const top: Record<string, number> = {};
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.now() + 3 * 3600 * 1000 - i * 86400000).toISOString().slice(0, 10);
    const d = a.days[day];
    out.push({ day, views: d?.views || 0, advisor: d?.advisor || 0, requests: d?.requests || 0 });
    if (d) for (const [id, n] of Object.entries(d.productViews)) top[id] = (top[id] || 0) + n;
  }
  const topProducts = Object.entries(top)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 8)
    .map(([id, views]) => ({ id, views }));
  return {
    series: out,
    topProducts,
    questions: a.questions.slice(0, 15),
    totals: out.reduce(
      (t, d) => ({ views: t.views + d.views, advisor: t.advisor + d.advisor, requests: t.requests + d.requests }),
      { views: 0, advisor: 0, requests: 0 },
    ),
  };
}

export function flushInsightsNow(): void {
  flush();
}

// ===================== إشعارات تلغرام =====================

export async function sendTelegram(token: string, chatId: string, text: string): Promise<{ ok: boolean; error?: string }> {
  if (!token || !chatId) return { ok: false, error: 'إعدادات تلغرام ناقصة' };
  try {
    const r = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 3500), disable_web_page_preview: true }),
      signal: AbortSignal.timeout(10000),
    });
    const j: any = await r.json().catch(() => ({}));
    return r.ok && j.ok ? { ok: true } : { ok: false, error: j.description || `HTTP ${r.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'تعذر الاتصال بتلغرام' };
  }
}
