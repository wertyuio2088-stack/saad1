import React, { useRef, useState } from 'react';
import { Camera, CheckCircle2, Clapperboard, ImagePlus, Loader2, Save, Sparkles, Trash2, Wand2 } from 'lucide-react';
import type { ProductItem } from '../types.ts';

const CATEGORIES = ['مضخات زراعية', 'مضخات ضغط عالي', 'منظومات حريق', 'محركات كهربائية', 'غطاسات', 'بلورات هواء', 'مضخات زفت', 'مضخات دهن', 'مضخات لطش دبل بشارة', 'مضخات لطش بشارة واحدة'];
const ORIGINS = ['إيطالي', 'إسباني', 'تركي', 'إيراني', 'صيني'];
const PHASES = ['سنكل فيز (220V)', 'ثري فيز (380V)', 'ميكانيكي / ديزل'];
const IMPELLERS = ['دبل بشارة', 'بشارة واحدة', 'متعدد المراحل', 'تروس حلزونية', 'ريش هوائية', 'غير محدد'];
const STOCK = ['متوفر بالمخزن', 'حسب الطلب', 'عرض خاص'];

type Draft = Omit<ProductItem, 'id' | 'createdAt'> & { images?: string[] };

interface Props {
  onSave: (p: ProductItem) => Promise<void> | void;
  onGoVideo: (id: string) => void;
  onGoCatalog: () => void;
}

/** تصغير الصورة قبل الإرسال (أسرع وأخف على الذكاء) */
function downscale(file: File, max = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      const ctx = c.getContext('2d');
      if (!ctx) return reject(new Error('canvas'));
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('img'));
    };
    img.src = url;
  });
}

const fld =
  'w-full rounded-lg border bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100';
const ok = 'border-slate-300 dark:border-slate-700';
const warn = 'border-amber-400 dark:border-amber-600 ring-1 ring-amber-300/60';

export const SmartProductTab: React.FC<Props> = ({ onSave, onGoVideo, onGoCatalog }) => {
  const [photos, setPhotos] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [uncertain, setUncertain] = useState<string[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [mode, setMode] = useState('');
  const [error, setError] = useState('');
  const [savedId, setSavedId] = useState('');
  const [saving, setSaving] = useState(false);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const addFiles = async (files: FileList | File[] | null) => {
    if (!files) return;
    const list = Array.from(files).filter((f) => f.type.startsWith('image/')).slice(0, 3 - photos.length);
    const out: string[] = [];
    for (const f of list) {
      try {
        out.push(await downscale(f));
      } catch {
        /* تجاهل ملف تالف */
      }
    }
    setPhotos((p) => [...p, ...out].slice(0, 3));
  };

  const analyze = async () => {
    setBusy(true);
    setError('');
    setDraft(null);
    setSavedId('');
    try {
      const res = await fetch('/api/admin/product-from-input', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images: photos, text }),
      });
      const j = await res.json();
      if (!res.ok || !j.ok) {
        setError(j.error || 'تعذر التحليل.');
        return;
      }
      setDraft(j.draft);
      setUncertain(j.uncertain || []);
      setNotes(j.notes || []);
      setMode(j.mode || '');
    } catch {
      setError('تعذر الاتصال بالخادم.');
    } finally {
      setBusy(false);
    }
  };

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft((d) => (d ? { ...d, [k]: v } : d));
    setUncertain((u) => u.filter((x) => x !== k));
  };

  const save = async (): Promise<string | null> => {
    if (!draft) return null;
    setSaving(true);
    try {
      const { images: _imgs, ...rest } = draft;
      const product: ProductItem = { ...rest, id: `prod-${Date.now()}`, createdAt: new Date().toISOString() } as ProductItem;
      await onSave(product);
      setSavedId(product.id);
      return product.id;
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setPhotos([]);
    setText('');
    setDraft(null);
    setSavedId('');
    setNotes([]);
    setUncertain([]);
    setError('');
  };

  const f = (k: string) => (uncertain.includes(k) ? warn : ok);
  const label = 'block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1';

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* المدخلات */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
            <Sparkles className="w-4 h-4 text-amber-500" /> 1. أعطِ الذكاء صورة ومواصفات
          </h3>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              addFiles(e.dataTransfer.files);
            }}
            className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${drag ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30' : 'border-slate-300 dark:border-slate-700'}`}
          >
            {photos.length === 0 ? (
              <div className="space-y-2">
                <ImagePlus className="mx-auto w-8 h-8 text-slate-400" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">اسحب صورة المضخة هنا، أو</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-3 py-2 text-xs font-bold text-white cursor-pointer">
                    <ImagePlus className="w-4 h-4" /> اختر صورة
                  </button>
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <Camera className="w-4 h-4" /> تصوير بالكاميرا
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => addFiles(e.target.files)} />
                  </label>
                </div>
                <p className="text-[10px] text-slate-400">حتى 3 صور (مثلاً الجسم + لوحة المواصفات)</p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {photos.map((p, i) => (
                  <div key={i} className="relative h-24 w-24 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white">
                    <img src={p} alt="" className="h-full w-full object-contain" />
                    <button type="button" onClick={() => setPhotos((x) => x.filter((_, j) => j !== i))} aria-label="حذف" className="absolute end-1 top-1 rounded-full bg-black/60 p-1 cursor-pointer">
                      <Trash2 className="w-3 h-3 text-white" />
                    </button>
                  </div>
                ))}
                {photos.length < 3 && (
                  <button type="button" onClick={() => fileRef.current?.click()} className="flex h-24 w-24 items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-600 text-slate-400 cursor-pointer">
                    <ImagePlus className="w-6 h-6" />
                  </button>
                )}
              </div>
            )}
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
          </div>

          <label className="block">
            <span className={label}>المواصفات (اكتبها كما تعرفها أو الصقها — أي ترتيب)</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              placeholder={'مثال:\nمضخة لطش دبل بشارة ايطالي\n3 حصان - 220 فولت\nالرفع 58 متر، التصريف 160 لتر/دقيقة\nمدخل ومخرج 2 × 1.5 إنج، ضمان سنتين'}
              className={`${fld} ${ok} resize-y`}
            />
          </label>
          <button
            type="button"
            onClick={analyze}
            disabled={busy || (photos.length === 0 && !text.trim())}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-indigo-700 to-blue-700 px-4 py-3 text-sm font-extrabold text-white shadow-sm cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />} {busy ? 'الذكاء يحلل ويرتّب...' : 'حلّل ورتّب بالذكاء'}
          </button>
          {error && <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">{error}</div>}
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            يقرأ الصورة بالذكاء المجاني (Gemini / GitHub / Pollinations) ويستخرج النوع والقدرة والمنشأ، ويرتب نصك. إذا ما في إنترنت يستعمل محلل محلي يفهم الأرقام العربية والإنجليزية.
            لا يخترع مواصفات: الحقول غير المؤكدة تظهر بالأصفر لتراجعها.
          </p>
        </div>

        {/* النتيجة */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" /> 2. راجع البطاقة واحفظها
          </h3>
          {!draft ? (
            <div className="flex h-full min-h-[260px] items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-800/50 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              هنا تظهر بطاقة المنتج بعد التحليل، وتقدر تعدّل أي حقل قبل الحفظ.
            </div>
          ) : (
            <div className="space-y-3">
              {notes.length > 0 && (
                <div className="rounded-lg bg-indigo-50 dark:bg-indigo-950/30 px-3 py-2 text-[11px] text-indigo-900 dark:text-indigo-200 space-y-0.5">
                  {notes.map((n, i) => (
                    <div key={i}>• {n}</div>
                  ))}
                  <div className="text-[10px] opacity-70">الطريقة: {mode}</div>
                </div>
              )}
              <div className="flex gap-3">
                {draft.imageUrl && <img src={draft.imageUrl} alt="" className="h-24 w-24 shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white object-contain" />}
                <label className="flex-1">
                  <span className={label}>اسم المنتج</span>
                  <input className={`${fld} ${f('name')}`} value={draft.name} onChange={(e) => set('name', e.target.value)} />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label>
                  <span className={label}>الفئة</span>
                  <select className={`${fld} ${f('category')}`} value={draft.category} onChange={(e) => set('category', e.target.value as Draft['category'])}>
                    {CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className={label}>المنشأ</span>
                  <select className={`${fld} ${f('origin')}`} value={draft.origin} onChange={(e) => set('origin', e.target.value as Draft['origin'])}>
                    {ORIGINS.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className={label}>الطور الكهربائي</span>
                  <select className={`${fld} ${f('phase')}`} value={draft.phase} onChange={(e) => set('phase', e.target.value as Draft['phase'])}>
                    {PHASES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className={label}>نوع الدفاعة</span>
                  <select className={`${fld} ${ok}`} value={draft.impellerType} onChange={(e) => set('impellerType', e.target.value as Draft['impellerType'])}>
                    {IMPELLERS.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                {(
                  [
                    ['powerHp', 'القدرة (HP)'],
                    ['powerKw', 'القدرة (kW)'],
                    ['maxHeadM', 'أقصى ارتفاع'],
                    ['maxFlow', 'أقصى تدفق'],
                    ['inletOutlet', 'المدخل / المخرج'],
                    ['warranty', 'الضمان'],
                  ] as const
                ).map(([k, l]) => (
                  <label key={k}>
                    <span className={label}>{l}</span>
                    <input dir="auto" className={`${fld} ${f(k)}`} value={draft[k] as string} onChange={(e) => set(k, e.target.value)} />
                  </label>
                ))}
                <label>
                  <span className={label}>السعر</span>
                  <input className={`${fld} ${ok}`} value={draft.priceIqd} onChange={(e) => set('priceIqd', e.target.value)} />
                </label>
                <label>
                  <span className={label}>التوفر</span>
                  <select className={`${fld} ${ok}`} value={draft.stockStatus} onChange={(e) => set('stockStatus', e.target.value as Draft['stockStatus'])}>
                    {STOCK.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block">
                <span className={label}>الوصف التسويقي</span>
                <textarea className={`${fld} ${ok} resize-y`} rows={3} value={draft.description} onChange={(e) => set('description', e.target.value)} />
              </label>
              {uncertain.length > 0 && <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">الحقول بالأصفر غير مؤكدة — راجعها قبل الحفظ.</div>}

              {savedId ? (
                <div className="space-y-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" /> انحفظ بالكتالوج
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => onGoVideo(savedId)} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-2 text-xs font-bold text-white cursor-pointer">
                      <Clapperboard className="w-3.5 h-3.5" /> أنتج فيديو لهذا المنتج
                    </button>
                    <button type="button" onClick={onGoCatalog} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                      افتح الكتالوج
                    </button>
                    <button type="button" onClick={reset} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                      منتج جديد
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => save()} disabled={saving} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-sm font-extrabold text-white cursor-pointer disabled:opacity-60">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} احفظ بالكتالوج
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const id = await save();
                      if (id) onGoVideo(id);
                    }}
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-500 px-4 py-2.5 text-xs font-extrabold text-amber-700 dark:text-amber-300 cursor-pointer disabled:opacity-60"
                  >
                    <Clapperboard className="w-4 h-4" /> احفظ وأنتج فيديو
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
