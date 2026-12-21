/**
 * مصادقة الأدمن: كلمة مرور واحدة (APP_PASSWORD) + جلسة بكوكي HttpOnly موقّعة (بدون تخزين على السيرفر).
 * - المسارات العامة: ملفات الواجهة، /media، /api/health، /api/public/*، /api/auth/*
 * - كل /api/* الباقي يتطلب جلسة أدمن (أو Basic Auth لأدوات مثل curl).
 * - إذا APP_PASSWORD غير مضبوطة: لا توجد حماية (للاستعمال المحلي فقط).
 */
import crypto from 'crypto';
import type { Express, Request, Response, NextFunction } from 'express';

const COOKIE = 'jh_admin';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const sha = (s: string) => crypto.createHash('sha256').update(s).digest();

function safeEq(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha(a), sha(b));
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function setupAuth(app: Express): { required: boolean } {
  const password = (process.env.APP_PASSWORD || '').trim();
  const user = (process.env.APP_USER || 'admin').trim();
  const required = Boolean(password);
  const secret = sha(`jh-session|${user}|${password}`);

  const sign = (exp: number) => crypto.createHmac('sha256', secret).update(String(exp)).digest('hex');
  const makeToken = () => {
    const exp = Date.now() + SESSION_MS;
    return `${exp}.${sign(exp)}`;
  };
  const verifyToken = (token: string | undefined): boolean => {
    if (!token) return false;
    const [expStr, sig] = token.split('.');
    const exp = Number(expStr);
    if (!exp || exp < Date.now() || !sig) return false;
    const expected = sign(exp);
    return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  };
  const basicOk = (header: string | undefined): boolean => {
    if (!header?.startsWith('Basic ')) return false;
    const given = Buffer.from(header.slice(6), 'base64').toString('utf-8');
    return safeEq(given, `${user}:${password}`);
  };
  const isAdminReq = (req: Request): boolean =>
    verifyToken(parseCookies(req.headers.cookie)[COOKIE]) || basicOk(req.headers.authorization);

  const isPublicPath = (p: string): boolean =>
    !p.startsWith('/api/') ||
    p === '/api/health' ||
    p.startsWith('/api/public/') ||
    p.startsWith('/api/auth/');

  const attempts = new Map<string, { n: number; reset: number }>();

  app.post('/api/auth/login', (req: Request, res: Response) => {
    if (!required) {
      res.json({ ok: true, required: false });
      return;
    }
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'x').split(',')[0].trim();
    const now = Date.now();
    const a = attempts.get(ip);
    if (a && a.reset > now && a.n >= 8) {
      res.status(429).json({ ok: false, error: 'محاولات كثيرة. انتظر 5 دقائق.' });
      return;
    }
    const u = String(req.body?.user || '');
    const p = String(req.body?.password || '');
    // نفحص الاثنين دائماً حتى لا يتسرب أي منهما بالزمن
    const okUser = safeEq(u, user);
    const okPass = safeEq(p, password);
    if (okUser && okPass) {
      attempts.delete(ip);
      const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
      res.setHeader(
        'Set-Cookie',
        `${COOKIE}=${encodeURIComponent(makeToken())}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MS / 1000}${secure ? '; Secure' : ''}`,
      );
      res.json({ ok: true });
      return;
    }
    attempts.set(ip, { n: (a && a.reset > now ? a.n : 0) + 1, reset: a && a.reset > now ? a.reset : now + 5 * 60 * 1000 });
    res.status(401).json({ ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    res.json({ required, authenticated: !required || isAdminReq(req) });
  });

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!required || isPublicPath(req.path) || isAdminReq(req)) return next();
    res.status(401).json({ error: 'auth-required' });
  });

  if (required) console.log('🔒 حماية الأدمن مفعّلة (APP_PASSWORD) — واجهة الزبون عامة، لوحة الأدمن على /admin');
  else if (process.env.NODE_ENV === 'production')
    console.warn('⚠️  تحذير: لوحة الأدمن بدون كلمة مرور! اضبط APP_PASSWORD إذا الموقع منشور على الإنترنت.');

  return { required };
}
