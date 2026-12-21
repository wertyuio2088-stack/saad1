/**
 * المشخّص الذكي (System Doctor):
 *  - فحص صحة النظام (قاعدة البيانات، FFmpeg، القرص، الإنترنت، المزودون، الأمان)
 *  - نسخ احتياطي يومي تلقائي + إنقاذ ذاتي لقاعدة البيانات التالفة
 *  - اختبار كل المزودين وترتيبهم بالسرعة الفعلية (Auto-Tune)
 *  - شرح التقرير بالعراقي عبر الذكاء الاصطناعي المجاني مع حلول بزر واحد
 */
import fs from 'fs';
import path from 'path';
import type { Express } from 'express';
import type { CustomAiConfig } from './src/types.ts';
import { KEYED_PROVIDERS } from './src/data/keyedProviders.ts';
import {
  callKeyedProvider,
  cascadeFreeCloudFallback,
  findFfmpegBinary,
  getProviderHealthSnapshot,
  keyedProviderHasKey,
  resetProviderCooldown,
} from './serverHelpers.ts';

interface DoctorPaths {
  DATA_DIR: string;
  MEDIA_DIR: string;
  DB_FILE: string;
}

let paths: DoctorPaths | null = null;
const BACKUP_KEEP = 7;

export function initDoctorPaths(p: DoctorPaths): void {
  paths = p;
}

function backupDir(): string {
  const d = path.join(paths!.DATA_DIR, 'backups');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

export function listBackups(): Array<{ name: string; size: number; mtime: number }> {
  if (!paths) return [];
  try {
    return fs
      .readdirSync(backupDir())
      .filter((n) => n.startsWith('db-') && n.endsWith('.json'))
      .map((name) => {
        const st = fs.statSync(path.join(backupDir(), name));
        return { name, size: st.size, mtime: st.mtimeMs };
      })
      .sort((a, b) => b.mtime - a.mtime);
  } catch {
    return [];
  }
}

function isValidDbFile(file: string): boolean {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf-8'));
    return j && typeof j === 'object' && Array.isArray(j.products);
  } catch {
    return false;
  }
}

/** نسخة احتياطية يومية (مرة بكل يوم) — تُستدعى قبل كل حفظ */
export function maybeDailyBackup(): void {
  if (!paths || !fs.existsSync(paths.DB_FILE)) return;
  try {
    if (!isValidDbFile(paths.DB_FILE)) return; // لا ننسخ ملفاً تالفاً فوق نسخة سليمة
    const day = new Date().toISOString().slice(0, 10);
    const target = path.join(backupDir(), `db-${day}.json`);
    if (fs.existsSync(target)) return;
    fs.copyFileSync(paths.DB_FILE, target);
    for (const old of listBackups().slice(BACKUP_KEEP)) fs.unlinkSync(path.join(backupDir(), old.name));
  } catch {
    // النسخ الاحتياطي لا يجب أن يوقف التطبيق
  }
}

export function backupNow(): string | null {
  if (!paths || !fs.existsSync(paths.DB_FILE) || !isValidDbFile(paths.DB_FILE)) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const name = `db-${stamp}.json`;
  fs.copyFileSync(paths.DB_FILE, path.join(backupDir(), name));
  return name;
}

/** يُستدعى عند فشل قراءة db.json: يحفظ الملف التالف جانباً ويحاول الاسترجاع من آخر نسخة سليمة */
export function quarantineAndRestore(): { restored: boolean; from?: string } {
  if (!paths) return { restored: false };
  try {
    if (fs.existsSync(paths.DB_FILE)) {
      fs.copyFileSync(paths.DB_FILE, path.join(paths.DATA_DIR, `db.corrupt-${Date.now()}.json`));
    }
    for (const b of listBackups()) {
      const full = path.join(backupDir(), b.name);
      if (isValidDbFile(full)) {
        fs.copyFileSync(full, paths.DB_FILE);
        return { restored: true, from: b.name };
      }
    }
  } catch {
    // ignore
  }
  return { restored: false };
}

// ============================ الفحص ============================

export type CheckStatus = 'ok' | 'warn' | 'fail';
export interface DoctorCheck {
  id: string;
  title: string;
  status: CheckStatus;
  detail: string;
  fixId?: string;
  fixLabel?: string;
}

function dirSize(dir: string): { bytes: number; files: number } {
  let bytes = 0;
  let files = 0;
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else {
        try {
          bytes += fs.statSync(p).size;
          files += 1;
        } catch {
          // ignore
        }
      }
    }
  };
  try {
    if (fs.existsSync(dir)) walk(dir);
  } catch {
    // ignore
  }
  return { bytes, files };
}

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(n > 1024 * 1024 * 100 ? 0 : 1)} MB`;

async function checkInternet(): Promise<{ ok: boolean; ms: number }> {
  const t0 = Date.now();
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    await fetch('https://text.pollinations.ai/', { method: 'GET', signal: ctrl.signal });
    clearTimeout(timer);
    return { ok: true, ms: Date.now() - t0 };
  } catch {
    return { ok: false, ms: Date.now() - t0 };
  }
}

export async function runDiagnostics(customAi?: Partial<CustomAiConfig>, hasSocial?: { fb: boolean; tt: boolean; ig: boolean }): Promise<DoctorCheck[]> {
  const checks: DoctorCheck[] = [];
  if (!paths) return checks;

  // 1) قاعدة البيانات
  if (!fs.existsSync(paths.DB_FILE)) {
    checks.push({ id: 'db', title: 'قاعدة البيانات', status: 'warn', detail: 'الملف غير موجود بعد (يُنشأ عند أول حفظ).' });
  } else if (isValidDbFile(paths.DB_FILE)) {
    checks.push({ id: 'db', title: 'قاعدة البيانات', status: 'ok', detail: `سليمة (${mb(fs.statSync(paths.DB_FILE).size)}).` });
  } else {
    checks.push({
      id: 'db',
      title: 'قاعدة البيانات',
      status: 'fail',
      detail: 'ملف db.json تالف! لا تحفظ شي قبل الاسترجاع من نسخة احتياطية.',
      fixId: 'restore-backup',
      fixLabel: 'استرجاع آخر نسخة سليمة',
    });
  }

  // 2) النسخ الاحتياطية
  const backups = listBackups();
  checks.push(
    backups.length > 0
      ? { id: 'backups', title: 'النسخ الاحتياطية', status: 'ok', detail: `${backups.length} نسخة، آخرها ${new Date(backups[0].mtime).toLocaleString('ar-IQ')}.` }
      : {
          id: 'backups',
          title: 'النسخ الاحتياطية',
          status: 'warn',
          detail: 'ما في نسخة احتياطية بعد. تُنشأ تلقائياً يومياً، أو سوّ وحدة هسه.',
          fixId: 'backup-db',
          fixLabel: 'خذ نسخة احتياطية الآن',
        },
  );

  // 3) FFmpeg
  const ff = findFfmpegBinary();
  checks.push(
    ff
      ? { id: 'ffmpeg', title: 'FFmpeg (تحويل MP4 وغلاف الفيديو)', status: 'ok', detail: 'موجود.' }
      : {
          id: 'ffmpeg',
          title: 'FFmpeg (تحويل MP4 وغلاف الفيديو)',
          status: 'warn',
          detail: 'غير مثبّت: الفيديو يطلع WebM فقط. ثبّته بـ: winget install ffmpeg (ويندوز) ثم أعد تشغيل البرنامج.',
        },
  );

  // 4) القرص والوسائط
  try {
    const sf = (fs as any).statfsSync?.(paths.DATA_DIR);
    const media = dirSize(paths.MEDIA_DIR);
    const freeBytes = sf ? Number(sf.bavail) * Number(sf.bsize) : null;
    const low = freeBytes !== null && freeBytes < 500 * 1024 * 1024;
    checks.push({
      id: 'disk',
      title: 'المساحة والوسائط',
      status: low ? 'fail' : media.bytes > 2 * 1024 * 1024 * 1024 ? 'warn' : 'ok',
      detail: `الوسائط ${media.files} ملف (${mb(media.bytes)})${freeBytes !== null ? ` — متبقي على القرص ${mb(freeBytes)}` : ''}.${low ? ' المساحة قليلة جداً!' : ''}`,
    });
  } catch {
    checks.push({ id: 'disk', title: 'المساحة والوسائط', status: 'warn', detail: 'تعذر قياس المساحة.' });
  }

  // 5) الإنترنت
  const net = await checkInternet();
  checks.push(
    net.ok
      ? { id: 'internet', title: 'الإنترنت', status: 'ok', detail: `متصل (${net.ms}ms).` }
      : { id: 'internet', title: 'الإنترنت', status: 'fail', detail: 'ما أكدر أوصل للإنترنت: المزودون السحابيون ما راح يشتغلون (يبقى المحرك المدمج وOllama المحلي).' },
  );

  // 6) المزودون
  const withKeys = KEYED_PROVIDERS.filter((d) => !d.keyOptional && !d.keyFrom && keyedProviderHasKey(d, customAi));
  const health = getProviderHealthSnapshot();
  const cooling = Object.entries(health).filter(([, h]) => h.coolingDown).map(([id]) => id);
  checks.push(
    withKeys.length === 0
      ? {
          id: 'keys',
          title: 'مفاتيح المزودين',
          status: 'warn',
          detail: 'ما أضفت أي مفتاح. البرنامج يشتغل عبر Pollinations المجاني، لكن مفتاح Gemini أو Groq مجاني يعطيك سرعة واستقرار أعلى.',
        }
      : { id: 'keys', title: 'مفاتيح المزودين', status: 'ok', detail: `${withKeys.length} مزود عنده مفتاح.` },
  );
  if (cooling.length > 0) {
    checks.push({
      id: 'cooling',
      title: 'مزودون متوقفون مؤقتاً',
      status: 'warn',
      detail: `${cooling.length} مزود توقف بعد فشل متكرر: ${cooling.slice(0, 5).join('، ')}.`,
      fixId: 'reset-cooldowns',
      fixLabel: 'أعد تفعيلهم',
    });
  }
  if (withKeys.length > 0) {
    const tested = withKeys.filter((d) => health[d.id]?.lastOkAt).length;
    if (tested < withKeys.length) {
      checks.push({
        id: 'autotune',
        title: 'اختبار المزودين',
        status: 'warn',
        detail: `${withKeys.length - tested} مزود لم يُختبر. الاختبار الشامل يتأكد من المفاتيح ويرتّب المزودين حسب السرعة الفعلية.`,
        fixId: 'autotune',
        fixLabel: 'اختبر الكل ورتّب بالسرعة',
      });
    }
  }

  // 7) الأمان
  const hasPw = Boolean((process.env.APP_PASSWORD || '').trim());
  checks.push(
    hasPw
      ? { id: 'security', title: 'حماية الدخول', status: 'ok', detail: 'كلمة المرور مفعّلة.' }
      : {
          id: 'security',
          title: 'حماية الدخول',
          status: process.env.NODE_ENV === 'production' ? 'fail' : 'warn',
          detail: 'ما في كلمة مرور (APP_PASSWORD). إذا الموقع منشور على الإنترنت فأي شخص يقدر يستعمل مفاتيحك وينشر على صفحتك. اضبطها بمتغيرات البيئة.',
        },
  );

  // 8) السوشيال
  if (hasSocial) {
    const n = [hasSocial.fb, hasSocial.tt, hasSocial.ig].filter(Boolean).length;
    checks.push({
      id: 'social',
      title: 'ربط السوشيال',
      status: n === 0 ? 'warn' : 'ok',
      detail: n === 0 ? 'ما في أي حساب مربوط: النشر التلقائي ما يشتغل لحد ما تضيف التوكنات.' : `${n} من 3 حسابات مربوطة.`,
    });
  }

  // 9) Node
  const major = Number(process.versions.node.split('.')[0]);
  checks.push({
    id: 'node',
    title: 'نسخة Node.js',
    status: major >= 20 ? 'ok' : 'warn',
    detail: `v${process.versions.node}${major >= 20 ? '' : ' — يفضّل 20 أو أحدث.'}`,
  });

  return checks;
}

// ============================ الإصلاح ============================

export async function autoTuneProviders(customAi?: Partial<CustomAiConfig>): Promise<
  Array<{ id: string; title: string; ok: boolean; ms: number; error?: string }>
> {
  const targets = KEYED_PROVIDERS.filter((d) => !d.keyFrom && keyedProviderHasKey(d, customAi));
  const out: Array<{ id: string; title: string; ok: boolean; ms: number; error?: string }> = [];
  const queue = [...targets];
  const worker = async () => {
    while (queue.length) {
      const def = queue.shift()!;
      const t0 = Date.now();
      const r = await callKeyedProvider({
        def,
        customAi,
        systemPrompt: 'أجب بكلمة واحدة فقط.',
        messages: [{ role: 'user', content: 'قل: جاهز' }],
        ignoreCooldown: true,
      });
      out.push({ id: def.id, title: def.title, ok: r.ok, ms: Date.now() - t0, error: r.ok ? undefined : r.error });
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return out.sort((a, b) => Number(b.ok) - Number(a.ok) || a.ms - b.ms);
}

export async function runFix(id: string, customAi?: Partial<CustomAiConfig>): Promise<{ ok: boolean; message: string; data?: unknown }> {
  switch (id) {
    case 'reset-cooldowns':
      resetProviderCooldown();
      return { ok: true, message: 'تم إعادة تفعيل كل المزودين المتوقفين.' };
    case 'backup-db': {
      const n = backupNow();
      return n ? { ok: true, message: `تم إنشاء نسخة احتياطية: ${n}` } : { ok: false, message: 'تعذر إنشاء نسخة (قاعدة البيانات غير سليمة أو غير موجودة).' };
    }
    case 'restore-backup': {
      const r = quarantineAndRestore();
      return r.restored
        ? { ok: true, message: `تم الاسترجاع من ${r.from}. حدّث الصفحة. (الملف التالف انحفظ جانباً باسم db.corrupt-*.json)` }
        : { ok: false, message: 'ما لقيت نسخة سليمة للاسترجاع.' };
    }
    case 'autotune': {
      const results = await autoTuneProviders(customAi);
      const good = results.filter((r) => r.ok).length;
      return { ok: true, message: `اختبرت ${results.length} مزود: اشتغل ${good}. المزودون الآن مرتبون بالسرعة الفعلية.`, data: results };
    }
    default:
      return { ok: false, message: 'إصلاح غير معروف.' };
  }
}

function localSummary(checks: DoctorCheck[]): string {
  const bad = checks.filter((c) => c.status === 'fail');
  const warn = checks.filter((c) => c.status === 'warn');
  if (!bad.length && !warn.length) return 'كل شي سليم ✅ ما أشوف أي مشكلة.';
  const lines: string[] = [];
  if (bad.length) lines.push('مشاكل لازم تنحل أول شي:\n' + bad.map((c, i) => `${i + 1}. ${c.title}: ${c.detail}`).join('\n'));
  if (warn.length) lines.push('تنبيهات تحسّن الشغل:\n' + warn.map((c, i) => `${i + 1}. ${c.title}: ${c.detail}`).join('\n'));
  return lines.join('\n\n');
}

export async function explainReport(
  checks: DoctorCheck[],
  ctx: { customAi?: Partial<CustomAiConfig>; ollamaUrl?: string; ollamaModel?: string },
): Promise<{ text: string; byAi: boolean }> {
  const brief = checks.map((c) => `- [${c.status}] ${c.title}: ${c.detail}`).join('\n');
  try {
    const r = await cascadeFreeCloudFallback({
      customAi: ctx.customAi,
      ollamaUrl: ctx.ollamaUrl,
      ollamaModel: ctx.ollamaModel,
      systemPrompt:
        'أنت مهندس دعم فني يشرح تقرير فحص برنامج (إدارة شركة مضخات) لمستخدم غير تقني. اكتب بالعراقية المبسطة، رتّب المشاكل من الأهم للأقل، وأعطِ لكل مشكلة خطوة حل واضحة ومحددة. لا تخترع مشاكل غير موجودة بالتقرير. اختصر (حد أقصى 10 أسطر).',
      messages: [{ role: 'user', content: `تقرير الفحص:\n${brief}` }],
    });
    if (r.ok && r.text) return { text: r.text.trim(), byAi: true };
  } catch {
    // fall through
  }
  return { text: localSummary(checks), byAi: false };
}

export function registerDoctorRoutes(
  app: Express,
  getCtx: () => {
    customAi?: Partial<CustomAiConfig>;
    ollamaUrl?: string;
    ollamaModel?: string;
    social: { fb: boolean; tt: boolean; ig: boolean };
  },
): void {
  app.get('/api/doctor', async (_req, res) => {
    const c = getCtx();
    const checks = await runDiagnostics(c.customAi, c.social);
    const score = Math.round(
      (checks.reduce((a, x) => a + (x.status === 'ok' ? 1 : x.status === 'warn' ? 0.5 : 0), 0) / Math.max(1, checks.length)) * 100,
    );
    res.json({ checks, score, at: new Date().toISOString() });
  });

  app.post('/api/doctor/fix', async (req, res) => {
    const id = String(req.body?.id || '');
    const r = await runFix(id, getCtx().customAi);
    res.json(r);
  });

  app.post('/api/doctor/explain', async (_req, res) => {
    const c = getCtx();
    const checks = await runDiagnostics(c.customAi, c.social);
    const e = await explainReport(checks, c);
    res.json({ ok: true, ...e });
  });

  app.get('/api/doctor/backups', (_req, res) => {
    res.json({ backups: listBackups() });
  });
}
