import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Bell, Bot, CheckCircle2, Eye, Loader2, MessageSquareText, Play, Send, XCircle } from 'lucide-react';
import type { AutopilotSettings } from '../types.ts';

const inp =
  'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100';
const card = 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm';

interface Analytics {
  series: Array<{ day: string; views: number; advisor: number; requests: number }>;
  topProducts: Array<{ id: string; views: number }>;
  questions: Array<{ t: string; q: string }>;
  totals: { views: number; advisor: number; requests: number };
}

export const AnalyticsPanel: React.FC<{ productNames: Record<string, string> }> = ({ productNames }) => {
  const [a, setA] = useState<Analytics | null>(null);

  useEffect(() => {
    fetch('/api/admin/analytics')
      .then((r) => (r.ok ? r.json() : null))
      .then(setA)
      .catch(() => {});
  }, []);

  if (!a) return null;
  const max = Math.max(1, ...a.series.map((d) => d.views));
  const topMax = Math.max(1, ...a.topProducts.map((p) => p.views));

  return (
    <section className={`${card} space-y-4`}>
      <h3 className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-slate-100">
        <BarChart3 className="w-4 h-4 text-blue-700" /> إحصائيات واجهة الزبائن (آخر 14 يوم)
      </h3>
      <div className="grid grid-cols-3 gap-2.5">
        {[
          { icon: Eye, label: 'زيارات', v: a.totals.views },
          { icon: MessageSquareText, label: 'أسئلة المستشار', v: a.totals.advisor },
          { icon: Send, label: 'طلبات أسعار', v: a.totals.requests },
        ].map((x) => (
          <div key={x.label} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <x.icon className="w-3.5 h-3.5" /> {x.label}
            </div>
            <div className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">{x.v}</div>
          </div>
        ))}
      </div>

      <div>
        <div className="mb-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400">الزيارات اليومية</div>
        <div className="flex h-24 items-end gap-1">
          {a.series.map((d) => (
            <div key={d.day} className="group relative flex flex-1 flex-col justify-end" title={`${d.day}: ${d.views} زيارة`}>
              <div className="w-full rounded-t bg-blue-600/80 transition-colors group-hover:bg-blue-700" style={{ height: `${Math.max(3, (d.views / max) * 100)}%` }} />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <div className="mb-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400">أكثر المنتجات مشاهدة</div>
          {a.topProducts.length === 0 ? (
            <div className="text-[11px] text-slate-400">لا بيانات بعد.</div>
          ) : (
            <div className="space-y-1.5">
              {a.topProducts.map((p) => (
                <div key={p.id} className="text-[11px]">
                  <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-200">
                    <span className="truncate">{productNames[p.id] || p.id}</span>
                    <span className="tabular-nums">{p.views}</span>
                  </div>
                  <div className="h-1.5 rounded bg-slate-100 dark:bg-slate-800">
                    <div className="h-1.5 rounded bg-emerald-500" style={{ width: `${(p.views / topMax) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div>
          <div className="mb-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400">آخر أسئلة الزبائن للمستشار</div>
          {a.questions.length === 0 ? (
            <div className="text-[11px] text-slate-400">لا أسئلة بعد.</div>
          ) : (
            <ul className="max-h-36 space-y-1 overflow-y-auto text-[11px] text-slate-700 dark:text-slate-300">
              {a.questions.map((q, i) => (
                <li key={i} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5">{q.q}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};

export const TelegramPanel: React.FC = () => {
  const [state, setState] = useState<{ configured: boolean; telegramChatId: string; tokenMasked: string } | null>(null);
  const [token, setToken] = useState('');
  const [chat, setChat] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const j = await (await fetch('/api/admin/notifications')).json();
      setState(j);
      setChat(j.telegramChatId || '');
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    setBusy(true);
    await fetch('/api/admin/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ telegramBotToken: token, telegramChatId: chat }),
    }).catch(() => {});
    setToken('');
    await load();
    setMsg({ ok: true, text: 'تم الحفظ.' });
    setBusy(false);
  };
  const test = async () => {
    setBusy(true);
    try {
      const j = await (await fetch('/api/admin/notifications/test', { method: 'POST' })).json();
      setMsg({ ok: Boolean(j.ok), text: j.ok ? 'وصلت رسالة الاختبار على تلغرام ✅' : `فشل: ${j.error || 'سبب غير معروف'}` });
    } catch {
      setMsg({ ok: false, text: 'تعذر الاتصال بالخادم.' });
    }
    setBusy(false);
  };

  return (
    <section className={`${card} space-y-3`}>
      <h3 className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-slate-100">
        <Bell className="w-4 h-4 text-blue-700" /> إشعار تلغرام بكل طلب جديد
        {state?.configured && <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">مفعّل</span>}
      </h3>
      <ol className="list-decimal ps-5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400 space-y-0.5">
        <li>افتح تلغرام وابحث عن <b dir="ltr">@BotFather</b> ثم أرسل <b dir="ltr">/newbot</b> واتبع الخطوات، وانسخ التوكن.</li>
        <li>أرسل أي رسالة للبوت اللي سويته. بعدين ابحث عن <b dir="ltr">@userinfobot</b> وأرسل له لتحصل على رقمك (Chat ID).</li>
        <li>الصق التوكن والرقم هنا واضغط «حفظ» ثم «اختبار».</li>
      </ol>
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
          Bot Token {state?.tokenMasked && <span className="font-mono text-slate-400">({state.tokenMasked})</span>}
          <input className={inp} dir="ltr" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder={state?.tokenMasked ? 'محفوظ — اكتب للتحديث' : '123456:ABC...'} />
        </label>
        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
          Chat ID
          <input className={inp} dir="ltr" value={chat} onChange={(e) => setChat(e.target.value)} placeholder="123456789" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={save} disabled={busy} className="rounded-xl bg-blue-700 hover:bg-blue-800 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60">حفظ</button>
        <button type="button" onClick={test} disabled={busy || !state?.configured} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-50">
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />} اختبار
        </button>
        {msg && (
          <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${msg.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>
            {msg.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />} {msg.text}
          </span>
        )}
      </div>
    </section>
  );
};

export const AutopilotCard: React.FC = () => {
  const [s, setS] = useState<AutopilotSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/admin/autopilot')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setS(j.settings))
      .catch(() => {});
  }, []);

  if (!s) return null;

  const save = async (next: AutopilotSettings) => {
    setS(next);
    await fetch('/api/admin/autopilot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ settings: next }) }).catch(() => {});
  };
  const runNow = async () => {
    setBusy(true);
    setMsg('');
    try {
      const j = await (await fetch('/api/admin/autopilot/run-now', { method: 'POST' })).json();
      setMsg(j.ok ? `تم: ${j.message}` : j.message || 'تعذر التنفيذ');
      const st = await (await fetch('/api/admin/autopilot')).json();
      setS(st.settings);
    } catch {
      setMsg('تعذر الاتصال بالخادم.');
    }
    setBusy(false);
  };

  return (
    <section className={`${card} space-y-3`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-slate-100">
            <Bot className="w-4 h-4 text-indigo-600" /> الطيار الآلي للمحتوى
          </h3>
          <p className="mt-0.5 max-w-xl text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            يختار المنتج الأقدم نشراً، يكتب منشوراً بالذكاء المجاني، ويجهّزه بصورة المنتج. بالوضع الآمن يطلع مسودة تراجعها وتوافق عليها من تبويب النشر.
            (الفيديو يُصوَّر من تبويب «فيديو من فكرة» لأنه يحتاج المتصفح.)
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
          <input type="checkbox" className="h-4 w-4" checked={s.enabled} onChange={(e) => save({ ...s, enabled: e.target.checked })} />
          تشغيل
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
          منشورات بالأسبوع
          <select className={inp} value={s.postsPerWeek} onChange={(e) => save({ ...s, postsPerWeek: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5, 7].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
          الساعة (بغداد)
          <select className={inp} value={s.hour} onChange={(e) => save({ ...s, hour: Number(e.target.value) })}>
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>{h}:00</option>
            ))}
          </select>
        </label>
        <label className="col-span-2 flex cursor-pointer items-end gap-2 pb-2 text-[11px] font-bold text-slate-700 dark:text-slate-200">
          <input type="checkbox" className="h-4 w-4" checked={s.autoApprove} onChange={(e) => save({ ...s, autoApprove: e.target.checked })} />
          جدولة ونشر مباشر بدون مراجعتي (غير مفضّل)
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={runNow} disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 px-3.5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60">
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />} جهّز منشور هسه
        </button>
        {(msg || s.lastResult) && <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">{msg || `آخر تشغيل (${s.lastRunDay}): ${s.lastResult}`}</span>}
      </div>
    </section>
  );
};
