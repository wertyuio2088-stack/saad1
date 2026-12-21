import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Inbox, Loader2, MessageCircle, Phone, Save, Store, Trash2 } from 'lucide-react';
import { AnalyticsPanel, TelegramPanel } from './StorefrontExtras.tsx';
import type { CustomerRequest, CustomerRequestStatus, StorefrontSettings } from '../types.ts';

interface Data {
  settings: StorefrontSettings;
  requests: CustomerRequest[];
  products: Array<{ id: string; name: string; category: string }>;
}

const STATUS: Array<{ id: CustomerRequestStatus; label: string; cls: string }> = [
  { id: 'new', label: 'جديد', cls: 'bg-blue-100 text-blue-800' },
  { id: 'contacted', label: 'تم التواصل', cls: 'bg-amber-100 text-amber-800' },
  { id: 'done', label: 'مكتمل', cls: 'bg-emerald-100 text-emerald-800' },
  { id: 'spam', label: 'مزعج', cls: 'bg-slate-200 text-slate-600' },
];

const inp =
  'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100';

const intl = (phone: string) => {
  const d = phone.replace(/\D/g, '');
  return d.startsWith('964') ? d : d.startsWith('0') ? `964${d.slice(1)}` : d;
};

export const StorefrontAdminTab: React.FC = () => {
  const [data, setData] = useState<Data | null>(null);
  const [settings, setSettings] = useState<StorefrontSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [filter, setFilter] = useState<CustomerRequestStatus | 'all'>('all');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/storefront');
      if (!res.ok) return;
      const j = (await res.json()) as Data;
      setData(j);
      setSettings(j.settings);
    } catch {
      setMsg('تعذر الاتصال بالخادم.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveSettings = async () => {
    if (!settings) return;
    setSaving(true);
    setMsg('');
    try {
      const res = await fetch('/api/admin/storefront/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });
      setMsg(res.ok ? 'تم حفظ إعدادات واجهة الزبون ✅' : 'تعذر الحفظ.');
    } catch {
      setMsg('تعذر الاتصال بالخادم.');
    } finally {
      setSaving(false);
    }
  };

  const patchRequest = async (id: string, body: Partial<CustomerRequest>) => {
    setData((d) => (d ? { ...d, requests: d.requests.map((r) => (r.id === id ? { ...r, ...body } : r)) } : d));
    await fetch(`/api/admin/requests/${encodeURIComponent(id)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => {});
  };

  const removeRequest = async (id: string) => {
    if (!window.confirm('حذف هذا الطلب نهائياً؟')) return;
    await fetch(`/api/admin/requests/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    setData((d) => (d ? { ...d, requests: d.requests.filter((r) => r.id !== id) } : d));
  };

  if (!data || !settings)
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin" /> جاري التحميل...
      </div>
    );

  const hidden = new Set(settings.hiddenProductIds);
  const toggleProduct = (id: string) => {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSettings({ ...settings, hiddenProductIds: Array.from(next) });
  };
  const reqs = data.requests.filter((r) => filter === 'all' || r.status === filter);
  const newCount = data.requests.filter((r) => r.status === 'new').length;
  const siteUrl = `${window.location.origin}/store`;

  const toggle = (k: 'showPrices' | 'advisorEnabled' | 'requestsEnabled', label: string, hint: string) => (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3">
      <input type="checkbox" className="mt-0.5 h-4 w-4" checked={settings[k]} onChange={(e) => setSettings({ ...settings, [k]: e.target.checked })} />
      <span>
        <span className="block text-xs font-extrabold text-slate-900 dark:text-slate-100">{label}</span>
        <span className="block text-[11px] text-slate-500 dark:text-slate-400">{hint}</span>
      </span>
    </label>
  );

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <Store className="w-5 h-5 text-blue-700" /> واجهة الزبائن
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            صفحة عامة مخصصة للزبائن على المسار /store: يتصفحون المنتجات، يسألون المستشار الذكي، ويرسلون طلبات الأسعار مباشرة إلى هنا.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <code dir="ltr" className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-700 dark:text-slate-200">{siteUrl}</code>
          <a href="/store" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 px-3.5 py-2 text-xs font-bold text-white">
            <ExternalLink className="w-3.5 h-3.5" /> افتح واجهة الزبون
          </a>
        </div>
      </section>

      <AnalyticsPanel productNames={Object.fromEntries(data.products.map((p) => [p.id, p.name]))} />
      <TelegramPanel />

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3">
        <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">ماذا يشوف الزبون؟</h3>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          {toggle('showPrices', 'إظهار الأسعار', 'إذا مطفي يشوف «اطلب السعر» فقط')}
          {toggle('requestsEnabled', 'استقبال طلبات الأسعار', 'نموذج الاسم والهاتف بنافذة المنتج')}
          {toggle('advisorEnabled', 'المستشار الذكي', 'يرشّح المنتج المناسب (ذكاء مجاني، له سقف يومي)')}
        </div>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
            عنوان الصفحة الرئيسي
            <input className={inp} value={settings.heroTitle} maxLength={90} onChange={(e) => setSettings({ ...settings, heroTitle: e.target.value })} />
          </label>
          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
            رقم الواتساب (دولي بدون +)
            <input className={inp} dir="ltr" value={settings.whatsapp} maxLength={20} onChange={(e) => setSettings({ ...settings, whatsapp: e.target.value })} placeholder="9647713213240" />
          </label>
          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 md:col-span-2">
            جملة تحت العنوان
            <input className={inp} value={settings.heroSub} maxLength={200} onChange={(e) => setSettings({ ...settings, heroSub: e.target.value })} />
          </label>
          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 md:col-span-2">
            أوقات الدوام (اختياري)
            <input className={inp} value={settings.workingHours} maxLength={80} onChange={(e) => setSettings({ ...settings, workingHours: e.target.value })} placeholder="مثال: السبت - الخميس 9 ص - 6 م" />
          </label>
        </div>

        <div>
          <div className="mb-1.5 text-[11px] font-extrabold text-slate-700 dark:text-slate-300">المنتجات الظاهرة للزبون ({data.products.length - hidden.size} من {data.products.length})</div>
          <div className="grid max-h-56 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {data.products.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px]">
                <input type="checkbox" checked={!hidden.has(p.id)} onChange={() => toggleProduct(p.id)} className="h-3.5 w-3.5" />
                <span className="truncate font-semibold text-slate-800 dark:text-slate-100">{p.name}</span>
                <span className="ms-auto shrink-0 text-slate-400">{p.category}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button type="button" onClick={saveSettings} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} حفظ
          </button>
          {msg && <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">{msg}</span>}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-slate-100">
            <Inbox className="w-4 h-4 text-blue-700" /> طلبات الزبائن
            {newCount > 0 && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">{newCount} جديد</span>}
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {[{ id: 'all', label: 'الكل' }, ...STATUS].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setFilter(s.id as typeof filter)}
                className={`rounded-full border px-3 py-1 text-[11px] font-bold cursor-pointer ${filter === s.id ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
              >
                {s.label}
              </button>
            ))}
            <button type="button" onClick={load} className="rounded-full border border-slate-300 dark:border-slate-700 px-3 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer">تحديث</button>
          </div>
        </div>

        {reqs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">ما في طلبات {filter === 'all' ? 'بعد' : 'بهذي الحالة'}.</div>
        ) : (
          <div className="space-y-2.5">
            {reqs.map((r) => {
              const st = STATUS.find((s) => s.id === r.status)!;
              const text = `السلام عليكم ${r.name}، بخصوص طلبك: ${r.productName || 'استفسار'}${r.quantity ? ` (الكمية ${r.quantity})` : ''}`;
              return (
                <div key={r.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                        {r.name} <span className="font-semibold text-slate-400">· {r.city || 'بدون مدينة'}</span>
                      </div>
                      <div className="text-[11px] text-slate-500" dir="ltr">{new Date(r.createdAt).toLocaleString('ar-IQ')}</div>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${st.cls}`}>{st.label}</span>
                  </div>
                  <div className="text-[11px] text-slate-700 dark:text-slate-300">
                    <b>المنتج:</b> {r.productName || '—'} {r.quantity && <>· <b>الكمية:</b> {r.quantity}</>}
                  </div>
                  {r.notes && <div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-700 dark:text-slate-300">{r.notes}</div>}
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100" dir="ltr">
                      <Phone className="w-3.5 h-3.5" /> {r.phone}
                    </a>
                    <a href={`https://wa.me/${intl(r.phone)}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" onClick={() => r.status === 'new' && patchRequest(r.id, { status: 'contacted' })} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white">
                      <MessageCircle className="w-3.5 h-3.5" /> رد واتساب
                    </a>
                    <select value={r.status} onChange={(e) => patchRequest(r.id, { status: e.target.value as CustomerRequestStatus })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-[11px] text-slate-900 dark:text-slate-100">
                      {STATUS.map((s) => (
                        <option key={s.id} value={s.id}>{s.label}</option>
                      ))}
                    </select>
                    <input
                      defaultValue={r.adminNote}
                      onBlur={(e) => e.target.value !== r.adminNote && patchRequest(r.id, { adminNote: e.target.value })}
                      placeholder="ملاحظة داخلية..."
                      className="min-w-[140px] flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-900 dark:text-slate-100"
                    />
                    <button type="button" onClick={() => removeRequest(r.id)} aria-label="حذف" className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
