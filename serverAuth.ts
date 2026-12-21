import type { Express, Request, Response } from 'express';

/**
 * التطبيق يعمل مفتوحاً بالكامل كاستوديو إنتاج فيديو وعروض أسعار وإعلانات
 * بدون أي كلمة مرور أو بوابة أدمن.
 */
export function setupAuth(app: Express): { required: boolean } {
  app.post('/api/auth/login', (_req: Request, res: Response) => {
    res.json({ ok: true, required: false, authenticated: true });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    res.json({ ok: true, required: false, authenticated: true });
  });

  app.get('/api/auth/me', (_req: Request, res: Response) => {
    res.json({ required: false, authenticated: true });
  });

  return { required: false };
}
