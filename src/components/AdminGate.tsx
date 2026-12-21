import React, { useEffect, useState } from 'react';
import { Lock, Loader2, ShieldCheck } from 'lucide-react';

/** بوابة لوحة الأدمن: إذا APP_PASSWORD مفعّلة يظهر نموذج دخول، وإلا تفتح اللوحة مباشرة (محلياً). */
export const AdminGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<'loading' | 'login' | 'ok'>('loading');
  const [user, setUser] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((j) => setState(j.authenticated ? 'ok' : 'login'))
      .catch(() => setState('ok')); // خادم غير متاح: نترك اللوحة تظهر رسائلها
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user, password }),
      });
      const j = await res.json();
      if (res.ok && j.ok) setState('ok');
      else setError(j.error || 'تعذر تسجيل الدخول.');
    } catch {
      setError('تعذر الاتصال بالخادم.');
    } finally {
      setBusy(false);
    }
  };

  if (state === 'ok') return <>{children}</>;
  if (state === 'loading')
    return <div className="flex min-h-screen items-center justify-center text-sm font-semibold text-slate-500">جاري التحميل...</div>;

  return (
    <div dir="rtl" className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100">
            <Lock className="h-6 w-6 text-blue-800" />
          </div>
          <h1 className="text-lg font-extrabold text-slate-900">لوحة الإدارة</h1>
          <p className="text-xs text-slate-500">دخول المسؤولين فقط — جنة الحارث</p>
        </div>
        <label className="block text-xs font-bold text-slate-700">
          اسم المستخدم
          <input
            value={user}
            onChange={(e) => setUser(e.target.value)}
            autoComplete="username"
            dir="ltr"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </label>
        <label className="block text-xs font-bold text-slate-700">
          كلمة المرور
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            autoFocus
            dir="ltr"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </label>
        {error && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</div>}
        <button
          type="submit"
          disabled={busy || !password}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-800 py-2.5 text-sm font-extrabold text-white hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} دخول
        </button>
        <a href="/" className="block text-center text-[11px] font-semibold text-blue-700 hover:underline">
          العودة لواجهة الزبائن
        </a>
      </form>
    </div>
  );
};
