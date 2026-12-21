import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Share2,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';

interface PublicProduct {
  id: string;
  name: string;
  category: string;
  origin: string;
  phase: string;
  impellerType: string;
  powerHp: string;
  powerKw: string;
  maxHeadM: string;
  maxFlow: string;
  inletOutlet: string;
  warranty: string;
  description: string;
  stockStatus: string;
  priceIqd: string;
  imageUrl: string;
}

interface Storefront {
  company: { name: string; englishName: string; address: string; phone: string; logoUrl: string };
  settings: {
    showPrices: boolean;
    advisorEnabled: boolean;
    requestsEnabled: boolean;
    whatsapp: string;
    heroTitle: string;
    heroSub: string;
    workingHours: string;
  };
  products: PublicProduct[];
}

const stockStyle: Record<string, string> = {
  'متوفر بالمخزن': 'bg-emerald-100 text-emerald-800',
  'عرض خاص': 'bg-amber-100 text-amber-800',
  'حسب الطلب': 'bg-slate-100 text-slate-700',
};

function waLink(number: string, text: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

const specRows = (p: PublicProduct): Array<[string, string]> =>
  (
    [
      ['الفئة', p.category],
      ['المنشأ', p.origin],
      ['القدرة', p.powerHp ? `${/hp/i.test(p.powerHp) ? p.powerHp : `${p.powerHp} HP`}${p.powerKw ? ` (${p.powerKw} kW)` : ''}` : ''],
      ['الطور الكهربائي', p.phase],
      ['أقصى ارتفاع', p.maxHeadM ? `${p.maxHeadM} م` : ''],
      ['أقصى تدفق', p.maxFlow],
      ['المدخل / المخرج', p.inletOutlet],
      ['نوع الدفاعة', p.impellerType],
      ['الضمان', p.warranty],
    ] as Array<[string, string]>
  ).filter(([, v]) => v && v.trim());

const Placeholder: React.FC = () => (
  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-300">
    <Package className="h-12 w-12" />
  </div>
);

const CustomerSite: React.FC = () => {
  const [data, setData] = useState<Storefront | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('الكل');
  const [selected, setSelected] = useState<PublicProduct | null>(null);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [minHead, setMinHead] = useState('');

  const track = (type: 'view' | 'product', productId?: string) => {
    fetch('/api/public/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, productId }) }).catch(() => {});
  };

  const openProduct = (p: PublicProduct) => {
    setSelected(p);
    track('product', p.id);
    if (!window.location.pathname.startsWith('/p/')) window.history.pushState({ p: p.id }, '', `/p/${encodeURIComponent(p.id)}`);
  };
  const closeProduct = () => {
    setSelected(null);
    if (window.location.pathname.startsWith('/p/')) window.history.pushState({}, '', '/');
  };

  useEffect(() => {
    document.title = 'جنة الحارث — مضخات ومحركات كهربائية';
    document.documentElement.classList.remove('dark');
    fetch('/api/public/storefront')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Storefront) => {
        setData(d);
        track('view');
        const m = window.location.pathname.match(/^\/p\/([^/]+)/);
        if (m) {
          const found = d.products.find((x) => x.id === decodeURIComponent(m[1]));
          if (found) {
            setSelected(found);
            track('product', found.id);
          }
        }
      })
      .catch(() => setError(true));
  }, []);

  useEffect(() => {
    const onPop = () => {
      const m = window.location.pathname.match(/^\/p\/([^/]+)/);
      if (!m) setSelected(null);
      else setSelected((cur) => (data?.products.find((x) => x.id === decodeURIComponent(m[1])) ?? cur));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [data]);

  const categories = useMemo(() => ['الكل', ...Array.from(new Set((data?.products || []).map((p) => p.category)))], [data]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const need = Number(minHead);
    return (data?.products || []).filter((p) => {
      if (cat !== 'الكل' && p.category !== cat) return false;
      if (q && !`${p.name} ${p.category} ${p.origin} ${p.description}`.toLowerCase().includes(q)) return false;
      if (need > 0) {
        const head = parseFloat((p.maxHeadM || '').replace(/[^0-9.]/g, ''));
        if (!(head >= need)) return false;
      }
      return true;
    });
  }, [data, query, cat, minHead]);

  if (error)
    return (
      <div dir="rtl" className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-center text-sm font-semibold text-slate-600">
        تعذر تحميل الصفحة حالياً. حاول مرة ثانية بعد قليل.
      </div>
    );
  if (!data)
    return (
      <div dir="rtl" className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-semibold text-slate-500">
        <Loader2 className="me-2 h-4 w-4 animate-spin" /> جاري التحميل...
      </div>
    );

  const { company, settings } = data;
  const phoneIntl = settings.whatsapp;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900" style={{ colorScheme: 'light' }}>
      {/* الهيدر */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <img src={company.logoUrl} alt={company.name} className="h-10 w-10 rounded-lg border border-slate-200 bg-white object-contain p-0.5" />
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold text-blue-900 sm:text-base">{company.name}</div>
              <div className="hidden truncate text-[10px] font-semibold text-slate-400 sm:block" dir="ltr">
                {company.englishName}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <a href={`tel:${company.phone}`} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50">
              <Phone className="h-4 w-4 text-blue-700" /> <span className="hidden sm:inline" dir="ltr">{company.phone}</span>
              <span className="sm:hidden">اتصل</span>
            </a>
            {phoneIntl && (
              <a
                href={waLink(phoneIntl, 'السلام عليكم، أريد الاستفسار عن منتجاتكم')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" /> واتساب
              </a>
            )}
          </div>
        </div>
      </header>

      {/* البطل */}
      <section className="bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 text-white">
        <div className="mx-auto max-w-6xl space-y-4 px-4 py-10 sm:py-14">
          <h1 className="max-w-2xl text-2xl font-extrabold leading-snug sm:text-4xl">{settings.heroTitle}</h1>
          {settings.heroSub && <p className="max-w-xl text-sm leading-relaxed text-blue-100 sm:text-base">{settings.heroSub}</p>}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <a href="#products" className="rounded-xl bg-white px-5 py-2.5 text-sm font-extrabold text-blue-900 hover:bg-blue-50">
              تصفح المنتجات
            </a>
            {settings.advisorEnabled && (
              <button
                type="button"
                onClick={() => setAdvisorOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-white/40 bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/20 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" /> اسأل المستشار الذكي
              </button>
            )}
          </div>
        </div>
      </section>

      {/* المنتجات */}
      <main id="products" className="mx-auto max-w-6xl space-y-5 px-4 py-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">منتجاتنا</h2>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <label className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-600">
            أحتاج ارتفاع (م) ≥
            <input value={minHead} onChange={(e) => setMinHead(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="مثلاً 40" className="w-16 bg-transparent text-center text-sm font-extrabold text-slate-900 outline-none" />
          </label>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن مضخة أو محرك..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 ps-9 pe-3 text-sm text-slate-900"
            />
          </div>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-bold cursor-pointer ${
                cat === c ? 'border-blue-800 bg-blue-800 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            ما لقينا منتجات مطابقة. جرّب كلمة ثانية أو اسأل المستشار الذكي.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => (
              <article key={p.id} className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-lg">
                <button type="button" onClick={() => openProduct(p)} className="block aspect-[4/3] w-full overflow-hidden bg-slate-100 cursor-pointer" aria-label={p.name}>
                  {p.imageUrl ? <img src={p.imageUrl} alt={p.name} loading="lazy" className="h-full w-full object-contain p-2 transition-transform group-hover:scale-105" /> : <Placeholder />}
                </button>
                <div className="flex flex-1 flex-col gap-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-extrabold leading-snug text-slate-900">{p.name}</h3>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${stockStyle[p.stockStatus] || stockStyle['حسب الطلب']}`}>{p.stockStatus}</span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">{p.category}</div>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold text-slate-700">
                    {p.powerHp && <span className="rounded-md bg-slate-100 px-2 py-1" dir="ltr">{/hp/i.test(p.powerHp) ? p.powerHp : `${p.powerHp} HP`}</span>}
                    {p.maxHeadM && <span className="rounded-md bg-slate-100 px-2 py-1">{/[^\d.\s]/.test(p.maxHeadM) ? p.maxHeadM : `${p.maxHeadM} م`}</span>}
                    {p.origin && <span className="rounded-md bg-slate-100 px-2 py-1">{p.origin}</span>}
                  </div>
                  {settings.showPrices && p.priceIqd && <div className="text-sm font-extrabold text-blue-900">{p.priceIqd} د.ع</div>}
                  <button
                    type="button"
                    onClick={() => openProduct(p)}
                    className="mt-auto rounded-xl bg-blue-800 py-2.5 text-xs font-extrabold text-white hover:bg-blue-900 cursor-pointer"
                  >
                    التفاصيل {settings.requestsEnabled ? 'واطلب السعر' : ''}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* التذييل */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-4 px-4 py-8 text-sm text-slate-600 sm:grid-cols-3">
          <div className="space-y-1">
            <div className="font-extrabold text-slate-900">{company.name}</div>
            <div className="text-xs">مضخات ومحركات كهربائية — بغداد</div>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" /> {company.address}</div>
            <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-blue-700" /> <a href={`tel:${company.phone}`} dir="ltr">{company.phone}</a></div>
            {settings.workingHours && <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-blue-700" /> {settings.workingHours}</div>}
          </div>
          <div className="text-xs sm:text-end">
            <a href="/" className="text-slate-400 hover:text-sky-600 transition-colors">الاستوديو</a>
          </div>
        </div>
      </footer>

      {selected && <ProductModal product={selected} data={data} onClose={closeProduct} />}
      {settings.advisorEnabled && (
        <Advisor
          open={advisorOpen}
          setOpen={setAdvisorOpen}
          products={data.products}
          onPick={(p) => {
            setAdvisorOpen(false);
            openProduct(p);
          }}
        />
      )}
    </div>
  );
};

// ======================= نافذة المنتج + طلب السعر =======================

const ProductModal: React.FC<{ product: PublicProduct; data: Storefront; onClose: () => void }> = ({ product, data, onClose }) => {
  const { settings } = data;
  const [form, setForm] = useState({ name: '', phone: '', city: '', quantity: '1', notes: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/public/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, productId: product.id, productName: product.name }),
      });
      const j = await res.json();
      if (res.ok && j.ok) setDone(true);
      else setErr(j.error || 'تعذر إرسال الطلب.');
    } catch {
      setErr('تعذر الاتصال. جرب مرة ثانية.');
    } finally {
      setBusy(false);
    }
  };

  const waText = `السلام عليكم، أريد الاستفسار عن: ${product.name}${form.quantity ? ` (الكمية: ${form.quantity})` : ''}`;
  const rows = specRows(product);
  const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <button type="button" aria-label="إغلاق" className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <button type="button" onClick={onClose} aria-label="إغلاق" className="absolute end-3 top-3 z-10 rounded-full bg-white/90 p-2 shadow cursor-pointer">
          <X className="h-5 w-5 text-slate-700" />
        </button>
        <div className="grid gap-0 sm:grid-cols-2">
          <div className="aspect-[4/3] bg-slate-100 sm:aspect-auto sm:min-h-[320px]">
            {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="h-full w-full object-contain p-3" /> : <Placeholder />}
          </div>
          <div className="space-y-3 p-5">
            <div>
              <h2 className="pe-8 text-lg font-extrabold leading-snug text-slate-900">{product.name}</h2>
              <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${stockStyle[product.stockStatus] || stockStyle['حسب الطلب']}`}>{product.stockStatus}</span>
            </div>
            {settings.showPrices && product.priceIqd && <div className="text-xl font-extrabold text-blue-900">{product.priceIqd} د.ع</div>}
            {product.description && <p className="text-xs leading-relaxed text-slate-600">{product.description}</p>}
            <div className="flex flex-wrap gap-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${product.name}\n${window.location.origin}/p/${encodeURIComponent(product.id)}`)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
              >
                <Share2 className="h-3.5 w-3.5" /> شارك
              </a>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/p/${encodeURIComponent(product.id)}`)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> انسخ الرابط
              </button>
            </div>
            <table className="w-full text-xs">
              <tbody>
                {rows.map(([k, v]) => (
                  <tr key={k} className="border-t border-slate-100">
                    <td className="w-2/5 py-1.5 font-bold text-slate-500">{k}</td>
                    <td className="py-1.5 font-semibold text-slate-900">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {settings.requestsEnabled && (
          <div className="border-t border-slate-200 bg-slate-50 p-5">
            {done ? (
              <div className="space-y-3 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <div className="text-sm font-extrabold text-slate-900">وصل طلبك، راح نتواصل وياك بأقرب وقت.</div>
                {settings.whatsapp && (
                  <a href={waLink(settings.whatsapp, waText)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700">
                    <MessageCircle className="h-4 w-4" /> كمّل على الواتساب
                  </a>
                )}
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-3">
                <h3 className="text-sm font-extrabold text-slate-900">اطلب سعر هذا المنتج</h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input required className={field} placeholder="الاسم" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} />
                  <input required className={field} placeholder="رقم الهاتف" dir="ltr" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={20} />
                  <input className={field} placeholder="المحافظة / المدينة" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} maxLength={40} />
                  <input className={field} placeholder="الكمية" inputMode="numeric" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} maxLength={20} />
                </div>
                <textarea className={field} rows={2} placeholder="ملاحظات (مثلاً: عمق البئر، الاستعمال...)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={600} />
                {/* حقل فخ للبوتات — مخفي عن البشر */}
                <input tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
                {err && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{err}</div>}
                <div className="flex flex-wrap gap-2">
                  <button type="submit" disabled={busy} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-800 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-blue-900 disabled:opacity-60 cursor-pointer">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} إرسال الطلب
                  </button>
                  {settings.whatsapp && (
                    <a href={waLink(settings.whatsapp, waText)} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-600 px-4 py-2.5 text-sm font-bold text-emerald-700 hover:bg-emerald-50">
                      <MessageCircle className="h-4 w-4" /> واتساب مباشر
                    </a>
                  )}
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ======================= المستشار الذكي =======================

interface AdvisorMsg {
  role: 'user' | 'assistant';
  content: string;
  productIds?: string[];
}

const Advisor: React.FC<{
  open: boolean;
  setOpen: (v: boolean) => void;
  products: PublicProduct[];
  onPick: (p: PublicProduct) => void;
}> = ({ open, setOpen, products, onPick }) => {
  const [msgs, setMsgs] = useState<AdvisorMsg[]>([
    { role: 'assistant', content: 'هلا بيك! أني مستشار المضخات. گلي شنو تحتاج (زراعة، بئر، إطفاء، غطاس...) وأرشحلك المنتج المناسب.' },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, busy, open]);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setInput('');
    const history = msgs.slice(-4).map((m) => ({ role: m.role, content: m.content }));
    setMsgs((p) => [...p, { role: 'user', content: q }]);
    setBusy(true);
    try {
      const res = await fetch('/api/public/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q, history }),
      });
      const j = await res.json();
      setMsgs((p) => [...p, { role: 'assistant', content: j.reply || j.error || 'ما قدرت أجاوب هسه.', productIds: j.productIds }]);
    } catch {
      setMsgs((p) => [...p, { role: 'assistant', content: 'تعذر الاتصال. حاول مرة ثانية أو تواصل وياهم واتساب.' }]);
    } finally {
      setBusy(false);
    }
  };

  const quick = ['أريد مضخة لبئر زراعي', 'مضخة غاطسة لبئر عميق', 'منظومة إطفاء حريق'];

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 start-5 z-40 inline-flex items-center gap-2 rounded-full bg-gradient-to-l from-blue-800 to-indigo-700 px-5 py-3.5 text-sm font-extrabold text-white shadow-xl hover:scale-105 transition-transform cursor-pointer"
        >
          <Sparkles className="h-5 w-5" /> المستشار الذكي
        </button>
      )}
      {open && (
        <div className="fixed bottom-4 start-4 z-50 flex max-h-[min(580px,80vh)] w-[min(390px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-gradient-to-l from-blue-800 to-indigo-700 px-4 py-3 text-white">
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <Sparkles className="h-4 w-4" /> مستشار المضخات
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="إغلاق" className="rounded-lg p-1 hover:bg-white/20 cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto bg-slate-50 p-3 text-[13px] leading-relaxed">
            {msgs.map((m, i) => {
              const picks = (m.productIds || []).map((id) => products.find((p) => p.id === id)).filter(Boolean) as PublicProduct[];
              return (
                <div key={i} className={m.role === 'user' ? 'flex justify-start' : 'flex justify-end'}>
                  <div className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3 py-2 ${m.role === 'user' ? 'bg-blue-800 text-white' : 'border border-slate-200 bg-white text-slate-800'}`}>
                    {m.content}
                    {picks.map((p) => (
                      <button key={p.id} type="button" onClick={() => onPick(p)} className="mt-2 flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 text-start hover:border-blue-400 cursor-pointer">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white">{p.imageUrl ? <img src={p.imageUrl} alt="" className="h-full w-full object-contain" /> : <Placeholder />}</div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-extrabold text-slate-900">{p.name}</div>
                          <div className="text-[10px] text-slate-500">{p.category}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {busy && (
              <div className="flex justify-end">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> أفكر...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
          {msgs.length <= 1 && (
            <div className="flex flex-wrap gap-1.5 border-t border-slate-200 px-3 py-2">
              {quick.map((q) => (
                <button key={q} type="button" onClick={() => send(q)} className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                  {q}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2 border-t border-slate-200 p-2.5">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send(input)}
              maxLength={500}
              placeholder="اكتب احتياجك..."
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
            <button type="button" onClick={() => send(input)} disabled={busy || !input.trim()} aria-label="إرسال" className="rounded-xl bg-blue-800 p-2.5 text-white disabled:opacity-50 cursor-pointer">
              <Send className="h-4 w-4 rtl:-scale-x-100" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default CustomerSite;
