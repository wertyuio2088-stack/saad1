import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Boxes,
  Clapperboard,
  Lightbulb,
  Loader2,
  Package,
  Percent,
  Sparkles,
  Wand2,
} from 'lucide-react';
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
type AspectPreset = '9:16' | '16:9' | '1:1';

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
  { id: 'product', label: 'إعلان منتج جاهز', hint: 'من بيانات وصورة المنتج الحقيقية', icon: Package },
  { id: 'offer', label: 'عرض وخصم تجاري', hint: 'السعر القديم والجديد ومدة العرض', icon: Percent },
  { id: 'collection', label: 'تشكيلة منتجات', hint: 'مقارنة أو عرض حتى 5 منتجات', icon: Boxes },
  { id: 'idea', label: 'فكرة حرة بالذكاء', hint: 'اكتب الفكرة والذكاء يبني المشاهد', icon: Lightbulb },
];

const ASPECT_PRESETS: Array<{ id: AspectPreset; label: string; sub: string }> = [
  { id: '9:16', label: '9:16 عمودي', sub: 'تيك توك · ريلز · شورتس' },
  { id: '16:9', label: '16:9 عرضي', sub: 'فيسبوك · يوتيوب' },
  { id: '1:1', label: '1:1 مربع', sub: 'إنستغرام · واتساب' },
];

const IRAQI_AD_IDEAS = [
  {
    title: 'وصول وجبة جديدة',
    prompt: 'إعلان حماسي عن وصول وجبة جديدة من مضخات لطش إيطالية دبل بشارة ملف نحاس مع ضمان حقيقي وتوصيل لجميع المحافظات',
  },
  {
    title: 'عرض المزارع والآبار',
    prompt: 'عرض خاص لأصحاب المزارع والآبار الارتوازية على غطاسات ستانلس ستيل مقاومة للأملاح بقدرات متعددة وفحص مجاني',
  },
  {
    title: 'مقارنة أصلية',
    prompt: 'فيديو توعوي قصير يوضح الفرق بين المضخة الأصلية بملف نحاس والمضخة التجارية، مع دعوة لزيارة شارع سيد سلطان علي',
  },
  {
    title: 'منظومة حريق للمشاريع',
    prompt: 'إعلان احترافي موجّه للمقاولين وأصحاب المولات والمخازن عن منظومات إطفاء الحريق المعتمدة بضغط عالي',
  },
];

const fld =
  'w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#070B14] px-3.5 py-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-400 transition-colors';
const lbl = 'block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5';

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
  const [aspect, setAspect] = useState<AspectPreset>('9:16');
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
          body: JSON.stringify({
            idea: `${idea} (مقاس الفيديو: ${aspect})`,
            provider: aiProvider,
            ollamaUrl,
            ollamaModel,
            lmStudioUrl,
            pollinationsModel,
            tone: 'عراقي تجاري مقنع ومباشر',
          }),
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
    <div className="space-y-6">
      {/* Step 1: Source & Visual Setup */}
      <section className="studio-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/20 font-mono text-xs font-extrabold text-sky-600 dark:text-sky-400">
              01
            </span>
            <div>
              <h2 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                إعداد الفيديو الإعلاني
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">اختر نوع الإعلان والمقاس المطلوب للنشر</p>
            </div>
          </div>

          {/* Aspect Ratio Switcher */}
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] p-1">
            {ASPECT_PRESETS.map((ap) => (
              <button
                key={ap.id}
                type="button"
                onClick={() => setAspect(ap.id)}
                title={ap.sub}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  aspect === ap.id
                    ? 'bg-sky-500 text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {ap.label}
              </button>
            ))}
          </div>
        </div>

        {/* Source Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {SOURCES.map((s) => {
            const Icon = s.icon;
            const on = source === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSource(s.id)}
                className={`group flex flex-col items-start gap-2 rounded-2xl border p-4 text-start transition-all cursor-pointer ${
                  on
                    ? 'border-sky-500/60 bg-sky-500/12 shadow-sm shadow-sky-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B1221]/60 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                    on ? 'bg-sky-500 text-slate-950' : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <div>
                  <span className="block text-xs font-extrabold text-slate-900 dark:text-white">{s.label}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-slate-500 dark:text-slate-400">{s.hint}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Source Config + Live Preview */}
        {(source === 'product' || source === 'offer') && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 items-start">
            <div className="lg:col-span-2 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className={lbl}>المنتج المختار</span>
                <div className="flex gap-2">
                  <select className={fld} value={productId} onChange={(e) => setProductId(e.target.value)}>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={onGoAddProduct}
                    className="shrink-0 rounded-xl border border-slate-300 dark:border-slate-700/80 px-3.5 text-xs font-bold text-sky-600 dark:text-sky-400 hover:border-sky-400 cursor-pointer whitespace-nowrap"
                  >
                    + منتج جديد
                  </button>
                </div>
              </label>

              {source === 'product' && (
                <div className="sm:col-span-2">
                  <span className={lbl}>أسلوب الإعلان</span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {PRODUCT_TEMPLATES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTemplate(t.id)}
                        className={`rounded-xl border px-3.5 py-2.5 text-start transition-all cursor-pointer ${
                          template === t.id
                            ? 'border-amber-400/70 bg-amber-400/15 text-slate-900 dark:text-amber-200'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B1221]/60 text-slate-700 dark:text-slate-300 hover:border-slate-400/40'
                        }`}
                      >
                        <span className="block text-xs font-extrabold">{t.label}</span>
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400">{t.hint}</span>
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
                </>
              )}
            </div>

            {/* Live Selected Product Preview */}
            {product && (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070B14]/80 p-3.5 space-y-2.5">
                <div className="aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <img src={imgOf(product)} alt={product.name} className="h-full w-full object-cover" />
                </div>
                <div>
                  <div className="truncate text-xs font-extrabold text-slate-900 dark:text-white">{product.name}</div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {product.origin} · {product.powerHp} · {product.maxHeadM}
                  </div>
                  <div className="mt-1 text-[11px] text-sky-600 dark:text-sky-400 font-semibold">
                    {product.warranty} · {aspect}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {source === 'collection' && (
          <div className="space-y-3">
            <label className="block">
              <span className={lbl}>عنوان الفيديو التجمّعي</span>
              <input className={fld} value={collectionTitle} onChange={(e) => setCollectionTitle(e.target.value)} placeholder="مثلاً: أفضل مضخات الزراعة والمشاريع" />
            </label>
            <div>
              <span className={lbl}>اختر من 2 إلى 5 منتجات ({collectionIds.length}/5)</span>
              <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                {products.map((p) => {
                  const on = collectionIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleCollection(p.id)}
                      className={`flex items-center gap-3 rounded-xl border p-2.5 text-start transition-colors cursor-pointer ${
                        on
                          ? 'border-sky-500/60 bg-sky-500/12'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-[#0B1221]/50 hover:border-slate-400/50'
                      }`}
                    >
                      <img src={imgOf(p)} alt="" className="h-11 w-11 shrink-0 rounded-lg bg-white object-cover" loading="lazy" />
                      <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800 dark:text-slate-100">{p.name}</span>
                      {on && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-sky-500 font-mono text-[10px] font-bold text-slate-950">
                          {collectionIds.indexOf(p.id) + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {source === 'idea' && (
          <div className="space-y-3">
            <div>
              <span className={lbl}>قوالب أفكار إعلانية عراقية جاهزة (نقرة واحدة)</span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {IRAQI_AD_IDEAS.map((preset) => (
                  <button
                    key={preset.title}
                    type="button"
                    onClick={() => setIdea(preset.prompt)}
                    className="flex items-start gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0B1221]/70 p-3 text-start hover:border-amber-400/60 transition-colors cursor-pointer"
                  >
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{preset.title}</span>
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className={lbl}>اكتب فكرة الفيديو أو عدّل القالب</span>
              <textarea
                className={`${fld} resize-y`}
                rows={3}
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                placeholder="مثال: عرض خاص على مضخات الغطاس للآبار الزراعية بموسم الصيف مع فحص وضمان حقيقي..."
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={prepare}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/15 hover:bg-amber-300 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
            <span>جهّز السيناريو والمشاهد</span>
          </button>
          {error && <span className="text-xs font-semibold text-rose-500">{error}</span>}
        </div>
      </section>

      {/* Steps 2 + 3: Script & Production Pipeline */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-5"
        >
          <section className="studio-card p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/20 font-mono text-xs font-extrabold text-sky-600 dark:text-sky-400">
                02
              </span>
              <h2 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                السيناريو والمشاهد الجاهزة
              </h2>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">· {result.providerUsed}</span>
            </div>

            <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-3.5 text-xs">
              <strong className="text-amber-600 dark:text-amber-300">الخطاف الافتتاحي: </strong>
              <span className="font-semibold text-slate-900 dark:text-slate-100">{result.videoHook}</span>
            </div>

            <ol className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {result.videoScenes.map((s) => (
                <li
                  key={s.sceneNumber}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0B1221]/70 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 font-extrabold text-slate-900 dark:text-white">
                    <span>
                      {s.sceneNumber}. {s.onScreenText}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                      {s.durationSec}s
                    </span>
                  </div>
                  <div className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{s.voiceoverLine}</div>
                </li>
              ))}
            </ol>
          </section>

          <div className="flex items-center gap-2.5 px-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400/20 font-mono text-xs font-extrabold text-amber-600 dark:text-amber-400">
              03
            </span>
            <h2 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              الإنتاج والتعليق الصوتي والتصدير
            </h2>
            <Clapperboard className="w-4 h-4 text-amber-400" />
          </div>
          <VideoPipelinePanel
            key={runKey}
            result={result}
            voiceProvider={voiceProvider}
            presetImages={presets}
            onSendToPublish={publish}
          />
        </motion.div>
      )}
    </div>
  );
};
