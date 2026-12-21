import React, { useMemo, useState } from 'react';
import { Boxes, Clapperboard, Lightbulb, Loader2, Package, Percent, Wand2 } from 'lucide-react';
import type { AIProvider, GeneratedCampaign, IdeaFactoryResult, ProductItem, VoiceProvider } from '../types.ts';
import { VideoPipelinePanel } from './VideoPipelinePanel.tsx';
import {
  PRODUCT_TEMPLATES,
  buildCollectionResult,
  buildOfferResult,
  buildProductResult,
  type ProductTemplate,
} from '../utils/videoTemplates.ts';

type Source = 'product' | 'offer' | 'collection' | 'idea';

interface Props {
  products: ProductItem[];
  selectedProductId: string;
  aiProvider: AIProvider;
  ollamaUrl: string;
  ollamaModel: string;
  lmStudioUrl: string;
  pollinationsModel: string;
  voiceProvider: VoiceProvider;
  onUpdateProduct: (p: ProductItem) => Promise<void> | void;
  onSendToPublish: (p: ProductItem, camp: GeneratedCampaign) => void;
  onGoAddProduct: () => void;
}

const SOURCES: Array<{ id: Source; label: string; hint: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'product', label: 'منتج من الكتالوج', hint: 'إعلان من بيانات وصورة المنتج الحقيقية', icon: Package },
  { id: 'offer', label: 'عرض وخصم', hint: 'السعر القديم والجديد ومدة العرض', icon: Percent },
  { id: 'collection', label: 'تشكيلة منتجات', hint: 'عدة منتجات بفيديو واحد (حتى 5)', icon: Boxes },
  { id: 'idea', label: 'فكرة حرة بالذكاء', hint: 'تكتب فكرة والذكاء يبني كل شي', icon: Lightbulb },
];

const fld =
  'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100';
const lbl = 'block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1';

export const VideoStudioTab: React.FC<Props> = ({
  products,
  selectedProductId,
  aiProvider,
  ollamaUrl,
  ollamaModel,
  lmStudioUrl,
  pollinationsModel,
  voiceProvider,
  onUpdateProduct,
  onSendToPublish,
  onGoAddProduct,
}) => {
  const [source, setSource] = useState<Source>('product');
  const [productId, setProductId] = useState(selectedProductId || products[0]?.id || '');
  const [template, setTemplate] = useState<ProductTemplate>('promo');
  const [offer, setOffer] = useState({ oldPrice: '', newPrice: '', until: 'لحد نهاية الشهر', bonus: '' });
  const [collectionIds, setCollectionIds] = useState<string[]>([]);
  const [collectionTitle, setCollectionTitle] = useState('');
  const [idea, setIdea] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<IdeaFactoryResult | null>(null);
  const [presets, setPresets] = useState<string[] | undefined>(undefined);
  const [runKey, setRunKey] = useState(0);

  const product = useMemo(() => products.find((p) => p.id === productId) || products[0], [products, productId]);
  const imgOf = (p: ProductItem) => p.processedImageUrl || p.imageUrl;

  const prepare = async () => {
    setError('');
    setBusy(true);
    try {
      let r: IdeaFactoryResult | null = null;
      let imgs: string[] | undefined;
      if (source === 'product') {
        if (!product) throw new Error('اختر منتجاً');
        r = buildProductResult(product, template);
        imgs = [imgOf(product)];
      } else if (source === 'offer') {
        if (!product) throw new Error('اختر منتجاً');
        if (!offer.newPrice.trim() && !offer.bonus.trim()) throw new Error('اكتب السعر الجديد أو ميزة العرض.');
        r = buildOfferResult(product, offer);
        imgs = [imgOf(product)];
      } else if (source === 'collection') {
        const list = collectionIds.map((id) => products.find((p) => p.id === id)).filter(Boolean) as ProductItem[];
        if (list.length < 2) throw new Error('اختر منتجين على الأقل.');
        r = buildCollectionResult(list, collectionTitle);
        imgs = list.map(imgOf);
      } else {
        if (idea.trim().length < 6) throw new Error('اكتب الفكرة (جملة واحدة على الأقل).');
        const res = await fetch('/api/ai/idea-factory', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idea, provider: aiProvider, ollamaUrl, ollamaModel, lmStudioUrl, pollinationsModel, tone: 'عراقي تجاري مقنع ومباشر' }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'تعذر توليد الفكرة');
        r = j as IdeaFactoryResult;
        imgs = undefined;
      }
      setResult(r);
      setPresets(imgs);
      setRunKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'حدث خطأ');
    } finally {
      setBusy(false);
    }
  };

  const toCampaign = (r: IdeaFactoryResult): GeneratedCampaign => ({
    title: r.title,
    facebookCaption: r.facebookCaption,
    tiktokCaption: r.tiktokCaption,
    instagramCaption: r.instagramCaption || r.facebookCaption,
    hashtags: r.hashtags,
    videoHook: r.videoHook,
    videoSpecsBullets: r.videoSpecsBullets,
    videoCta: r.videoCta,
    providerUsed: r.providerUsed,
  });

  const publish = async (videoUrl?: string) => {
    if (!result) return;
    const target = (source === 'collection' ? products.find((p) => p.id === collectionIds[0]) : product) || products[0];
    if (!target) return;
    const withVideo = videoUrl ? { ...target, videoUrl } : target;
    if (videoUrl) await onUpdateProduct(withVideo);
    onSendToPublish(withVideo, toCampaign(result));
  };

  const toggleCollection = (id: string) =>
    setCollectionIds((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 5 ? c : [...c, id]));

  return (
    <div className="space-y-5">
      {/* الخطوة 1: المصدر */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-700 text-[11px] text-white">1</span> شنو تريد تسوي فيديو عنه؟
        </div>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {SOURCES.map((s) => {
            const Icon = s.icon;
            const on = source === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSource(s.id)}
                className={`flex flex-col items-start gap-1 rounded-xl border-2 p-3 text-start transition-colors cursor-pointer ${
                  on ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/30' : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                }`}
              >
                <Icon className={`w-5 h-5 ${on ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500'}`} />
                <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{s.label}</span>
                <span className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">{s.hint}</span>
              </button>
            );
          })}
        </div>

        {/* نماذج المصدر */}
        {(source === 'product' || source === 'offer') && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="md:col-span-2">
              <span className={lbl}>المنتج</span>
              <div className="flex gap-2">
                <select className={fld} value={productId} onChange={(e) => setProductId(e.target.value)}>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={onGoAddProduct} className="shrink-0 rounded-lg border border-slate-300 dark:border-slate-700 px-3 text-[11px] font-bold text-blue-700 dark:text-blue-400 cursor-pointer">
                  + منتج جديد
                </button>
              </div>
            </label>
            {source === 'product' && (
              <div className="md:col-span-2">
                <span className={lbl}>نوع الفيديو</span>
                <div className="flex flex-wrap gap-2">
                  {PRODUCT_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTemplate(t.id)}
                      className={`rounded-xl border px-3.5 py-2 text-start cursor-pointer ${template === t.id ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`}
                    >
                      <span className="block text-xs font-extrabold">{t.label}</span>
                      <span className={`block text-[10px] ${template === t.id ? 'text-blue-100' : 'text-slate-400'}`}>{t.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {source === 'offer' && (
              <>
                <label>
                  <span className={lbl}>السعر القديم (اختياري)</span>
                  <input className={fld} inputMode="numeric" value={offer.oldPrice} onChange={(e) => setOffer({ ...offer, oldPrice: e.target.value })} placeholder="مثلاً 450000" />
                </label>
                <label>
                  <span className={lbl}>السعر الجديد</span>
                  <input className={fld} inputMode="numeric" value={offer.newPrice} onChange={(e) => setOffer({ ...offer, newPrice: e.target.value })} placeholder="مثلاً 390000" />
                </label>
                <label>
                  <span className={lbl}>مدة العرض</span>
                  <input className={fld} value={offer.until} onChange={(e) => setOffer({ ...offer, until: e.target.value })} />
                </label>
                <label>
                  <span className={lbl}>ميزة إضافية (اختياري)</span>
                  <input className={fld} value={offer.bonus} onChange={(e) => setOffer({ ...offer, bonus: e.target.value })} placeholder="مثلاً: توصيل مجاني لبغداد" />
                </label>
                <p className="md:col-span-2 text-[10px] text-slate-400">اكتب فقط الميزات اللي فعلاً تقدمونها — البرنامج ما يضيف وعوداً من عنده.</p>
              </>
            )}
          </div>
        )}

        {source === 'collection' && (
          <div className="space-y-3">
            <label className="block">
              <span className={lbl}>عنوان الفيديو</span>
              <input className={fld} value={collectionTitle} onChange={(e) => setCollectionTitle(e.target.value)} placeholder="مثلاً: أفضل مضخات الزراعة" />
            </label>
            <div>
              <span className={lbl}>اختر من 2 إلى 5 منتجات ({collectionIds.length}/5)</span>
              <div className="grid max-h-60 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                {products.map((p) => {
                  const on = collectionIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleCollection(p.id)}
                      className={`flex items-center gap-2.5 rounded-lg border p-2 text-start cursor-pointer ${on ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/30' : 'border-slate-200 dark:border-slate-700'}`}
                    >
                      <img src={imgOf(p)} alt="" className="h-10 w-10 shrink-0 rounded-md bg-white object-contain" loading="lazy" />
                      <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-slate-800 dark:text-slate-100">{p.name}</span>
                      {on && <span className="rounded-full bg-blue-700 px-1.5 text-[10px] font-bold text-white">{collectionIds.indexOf(p.id) + 1}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {source === 'idea' && (
          <label className="block">
            <span className={lbl}>الفكرة (الذكاء يختار المنتج ويكتب السيناريو ويرسم الصور)</span>
            <textarea className={`${fld} resize-y`} rows={3} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="مثال: عرض خاص على مضخات الغطاس للآبار الزراعية بموسم الصيف مع فحص وضمان" />
          </label>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={prepare}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-indigo-700 to-blue-700 px-5 py-3 text-sm font-extrabold text-white shadow-sm cursor-pointer disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />} جهّز السيناريو
          </button>
          {error && <span className="text-xs font-semibold text-rose-600">{error}</span>}
        </div>
      </section>

      {/* الخطوة 2+3 */}
      {result && (
        <>
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-700 text-[11px] text-white">2</span> السيناريو
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-500">{result.providerUsed}</span>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
              <b className="text-slate-500">الافتتاحية:</b> <span className="font-semibold text-slate-900 dark:text-slate-100">{result.videoHook}</span>
            </div>
            <ol className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {result.videoScenes.map((s) => (
                <li key={s.sceneNumber} className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5 text-[11px]">
                  <div className="font-extrabold text-slate-900 dark:text-slate-100">
                    {s.sceneNumber}. {s.onScreenText} <span className="font-semibold text-slate-400">({s.durationSec}ث)</span>
                  </div>
                  <div className="mt-0.5 text-slate-600 dark:text-slate-300">{s.voiceoverLine}</div>
                </li>
              ))}
            </ol>
            <p className="text-[10px] text-slate-400">تقدر تعدّل كل شي بالأسفل (المخرج الذكي ومحرر السيناريو) قبل الإنتاج.</p>
          </section>

          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-700 text-[11px] text-white">3</span> الإنتاج والتصدير
            <Clapperboard className="w-4 h-4 text-amber-600" />
          </div>
          <VideoPipelinePanel key={runKey} result={result} voiceProvider={voiceProvider} presetImages={presets} onSendToPublish={publish} />
        </>
      )}
    </div>
  );
};
