/**
 * قوالب سيناريو الفيديو بدون ذكاء اصطناعي: تُبنى من بيانات المنتج الحقيقية (لا اختلاق مواصفات).
 * يمكن بعدها تحسينها بزر «المخرج الذكي» أو تعديلها يدوياً.
 */
import { COMPANY_PROFILE } from '../data/catalog.ts';
import type { IdeaFactoryResult, IdeaSceneItem, ProductItem } from '../types.ts';

export type ProductTemplate = 'promo' | 'specs' | 'trust' | 'howto';

export const PRODUCT_TEMPLATES: Array<{ id: ProductTemplate; label: string; hint: string }> = [
  { id: 'promo', label: 'ترويجي', hint: 'إعلان قصير يبرز فوائد المنتج' },
  { id: 'specs', label: 'مواصفات', hint: 'أرقام المنتج بوضوح' },
  { id: 'trust', label: 'ثقة وضمان', hint: 'الضمان والمنشأ والشركة' },
  { id: 'howto', label: 'كيف تختار', hint: 'نصيحة ثم المنتج المناسب' },
];

const BENEFITS: Record<string, string[]> = {
  'مضخات لطش دبل بشارة': ['ضغط عالي للرشاشات والبنايات', 'ملف نحاس يتحمل الشغل الثقيل', 'تشغيل مستمر بصوت هادئ'],
  'مضخات لطش بشارة واحدة': ['تصريف عالي للسقي المباشر', 'سحب قوي للحدائق والمنازل', 'حماية حرارية للمحرك'],
  'غطاسات': ['مناسبة للآبار العميقة', 'جسم ستانلس يقاوم الصدأ', 'كفاءة عالية بالتشغيل المستمر'],
  'منظومات حريق': ['جاهزة وقت الطوارئ', 'ضغط ثابت ومستقر', 'تجهيز كامل للمشاريع والمصانع'],
  'محركات كهربائية': ['عزم قوي واستقرار بالأداء', 'تصميم للتشغيل المستمر', 'مناسب للمضخات والمكائن'],
  'بلورات هواء': ['تهوية قوية للورش والمعامل', 'تشغيل هادئ وكفاءة عالية', 'متانة للعمل الطويل'],
  'مضخات زفت': ['مخصصة للمواد اللزجة', 'تتحمل الحرارة العالية', 'أداء ثابت بالمعامل'],
  'مضخات دهن': ['نقل الزيوت والدهون بسلاسة', 'تروس متينة', 'مناسبة للمعامل والورش'],
  'مضخات ضغط عالي': ['ضغط عالي للمنازل والأبراج', 'تشغيل أوتوماتيكي', 'صامتة وموفرة للطاقة'],
  'مضخات زراعية': ['تصريف عالي للمزارع', 'تتحمل الشغل اليومي', 'صيانة سهلة'],
};

const clean = (s: string) => (s || '').replace(/\s+/g, ' ').trim();
const shortName = (n: string) => {
  const t = clean(n);
  return t.length > 44 ? t.slice(0, 42).trim() + '…' : t;
};
const hp = (p: ProductItem) => (p.powerHp ? (/hp/i.test(p.powerHp) ? p.powerHp : `${p.powerHp} HP`) : '');
const head = (p: ProductItem) => (p.maxHeadM ? (/[^\d.\s]/.test(p.maxHeadM) ? p.maxHeadM : `${p.maxHeadM} متر`) : '');
const benefits = (p: ProductItem) => BENEFITS[p.category] || ['جودة وأداء مضمون', 'مناسب للاستعمال اليومي', 'خدمة ودعم من الشركة'];

const sceneVisual = (p: ProductItem, shot: string) =>
  `${shot}, ${p.category} (${p.origin}) electric water pump, industrial product photography, clean modern lighting`;

function base(p: ProductItem, extra: Partial<IdeaFactoryResult>): IdeaFactoryResult {
  const name = clean(p.name);
  const tags = ['#مضخات', '#العراق', '#بغداد', '#جنة_الحارث'];
  const fb = `${name}\n${p.category} — منشأ ${p.origin}${hp(p) ? `\nالقدرة: ${hp(p)}` : ''}${head(p) ? `\nأقصى ارتفاع: ${head(p)}` : ''}${p.maxFlow ? `\nالتصريف: ${p.maxFlow}` : ''}\n📞 ${COMPANY_PROFILE.phone}\n📍 ${COMPANY_PROFILE.address}`;
  return {
    ideaInput: name,
    providerUsed: 'قالب محلي (بيانات المنتج الحقيقية)',
    title: name,
    tagline: benefits(p)[0],
    targetAudience: 'مزارعون، مقاولون، أصحاب منازل ومشاريع',
    suggestedProduct: {
      name,
      category: p.category,
      origin: p.origin,
      phase: p.phase,
      impellerType: p.impellerType,
      powerHp: p.powerHp,
      powerKw: p.powerKw,
      maxHeadM: p.maxHeadM,
      maxFlow: p.maxFlow,
      inletOutlet: p.inletOutlet,
      priceIqd: p.priceIqd,
      warranty: p.warranty,
      description: p.description,
    },
    facebookCaption: fb,
    tiktokCaption: `${shortName(name)} 🔥 ${benefits(p)[0]}\n${COMPANY_PROFILE.phone}`,
    whatsappMessage: `السلام عليكم، أريد الاستفسار عن: ${name}`,
    customerReplyScript: `أهلاً بيك! ${name} متوفر عدنا. تريد السعر والتفاصيل؟`,
    hashtags: tags,
    videoHook: '',
    videoSpecsBullets: [hp(p), head(p), p.maxFlow, p.warranty].filter(Boolean),
    videoCta: `اتصل الآن على ${COMPANY_PROFILE.phone}`,
    videoScenes: [],
    posterHeadline: shortName(name),
    posterSubline: `${p.category} — ${p.origin}`,
    posterBadge: p.warranty || 'ضمان',
    imagePrompt: `${p.category} ${p.origin} electric pump, professional studio product photo, white background, high detail`,
    suggestedQuoteUsd: 0,
    ...extra,
  };
}

const scene = (n: number, d: number, visual: string, text: string, voice: string): IdeaSceneItem => ({
  sceneNumber: n,
  durationSec: d,
  visualDirection: visual,
  onScreenText: text,
  voiceoverLine: voice,
});

export function buildProductResult(p: ProductItem, template: ProductTemplate): IdeaFactoryResult {
  const n = shortName(p.name);
  const b = benefits(p);
  const H = head(p);
  const P = hp(p);
  let hook = '';
  let scenes: IdeaSceneItem[] = [];

  if (template === 'promo') {
    hook = `تدور مضخة تعتمد عليها؟ شوف ${n}`;
    scenes = [
      scene(1, 4, sceneVisual(p, 'hero close-up'), b[0], `${n}. ${b[0]}.`),
      scene(2, 4, sceneVisual(p, 'side angle'), `منشأ ${p.origin}${P ? ` · ${P}` : ''}`, `منشأ ${p.origin}${P ? ` وبقدرة ${P}` : ''}، مصنوعة للشغل المستمر.`),
      scene(3, 4, sceneVisual(p, 'detail of motor and body'), b[1], `${b[1]}.`),
      scene(4, 4, sceneVisual(p, 'in use, farm or building'), H ? `ارتفاع حتى ${H}` : b[2], H ? `ترفع الماي لحد ${H}${p.maxFlow ? ` وبتصريف ${p.maxFlow}` : ''}.` : `${b[2]}.`),
      scene(5, 4, sceneVisual(p, 'product with warranty'), p.warranty || 'ضمان حقيقي', `${p.warranty || 'ضمان من الشركة'}. اتصل هسه واطلب سعرك.`),
    ];
  } else if (template === 'specs') {
    hook = `مواصفات ${n} بدقيقة`;
    scenes = [
      scene(1, 3, sceneVisual(p, 'hero shot'), n, `هذي مواصفات ${n}.`),
      scene(2, 4, sceneVisual(p, 'motor detail'), P ? `القدرة ${P}` : `منشأ ${p.origin}`, P ? `القدرة ${P}${p.powerKw ? ` يعني ${p.powerKw}` : ''}.` : `منشأ ${p.origin}.`),
      scene(3, 4, sceneVisual(p, 'pump body'), H ? `أقصى ارتفاع ${H}` : p.phase, H ? `أقصى ارتفاع ${H}.` : `تشتغل على ${p.phase}.`),
      scene(4, 4, sceneVisual(p, 'inlet outlet pipes'), p.maxFlow ? `التصريف ${p.maxFlow}` : `مدخل ومخرج ${p.inletOutlet}`, p.maxFlow ? `التصريف ${p.maxFlow}.` : `المدخل والمخرج ${p.inletOutlet}.`),
      scene(5, 4, sceneVisual(p, 'warranty'), p.warranty || 'ضمان', `${p.warranty || 'ضمان'}. للطلب اتصل بينا.`),
    ];
  } else if (template === 'trust') {
    hook = `ليش الزبائن يختارون ${n}؟`;
    scenes = [
      scene(1, 4, sceneVisual(p, 'hero shot'), 'اختيار يعتمد عليه', `${n}. اختيار الزبائن اللي يريدون شغل مضمون.`),
      scene(2, 4, sceneVisual(p, 'original label'), `منشأ ${p.origin} أصلي`, `منشأ ${p.origin} وبجودة تتحمل الشغل.`),
      scene(3, 4, sceneVisual(p, 'warranty'), p.warranty || 'ضمان من الشركة', `${p.warranty || 'ضمان من الشركة'} حتى تشتغل وانت مطمئن.`),
      scene(4, 4, sceneVisual(p, 'company office'), 'شركة جنة الحارث', `شركة جنة الحارث للتجارة العامة، ${COMPANY_PROFILE.address}.`),
      scene(5, 4, sceneVisual(p, 'phone call'), 'تواصل وياهم هسه', `اتصل على ${COMPANY_PROFILE.phone} وخلي فريقنا يساعدك.`),
    ];
  } else {
    hook = 'شلون تختار المضخة المناسبة؟';
    scenes = [
      scene(1, 4, sceneVisual(p, 'person looking at pumps'), 'شلون تختار مضخة؟', 'قبل ما تشتري مضخة، خلينا نبسطها بثلاث خطوات.'),
      scene(2, 4, sceneVisual(p, 'water well depth'), '1) كم ارتفاع الماي؟', 'أول شي: عمق البئر أو ارتفاع الوصول، لازم المضخة ترفع أكثر منه.'),
      scene(3, 4, sceneVisual(p, 'water flow'), '2) كم تحتاج تصريف؟', 'ثاني شي: كمية الماي المطلوبة بالدقيقة حسب الاستعمال.'),
      scene(4, 4, sceneVisual(p, 'electric power'), '3) نوع الكهرباء', 'ثالث شي: كهرباء سنكل فيز لو ثري فيز، وقدرة المحرك.'),
      scene(5, 4, sceneVisual(p, 'recommended product'), `مثال: ${n}`, `مثلاً ${n}${H ? ` يرفع لحد ${H}` : ''}. اتصل بينا ونختار لك المناسب.`),
    ];
  }
  return base(p, { videoHook: hook, videoScenes: scenes, title: `${PRODUCT_TEMPLATES.find((t) => t.id === template)?.label}: ${n}` });
}

export interface OfferInput {
  oldPrice: string;
  newPrice: string;
  until: string;
  bonus: string;
}

const toNum = (s: string) => Number(String(s).replace(/[^\d.]/g, '')) || 0;

export function buildOfferResult(p: ProductItem, o: OfferInput): IdeaFactoryResult {
  const n = shortName(p.name);
  const oldN = toNum(o.oldPrice);
  const newN = toNum(o.newPrice);
  const pct = oldN > 0 && newN > 0 && newN < oldN ? Math.round(((oldN - newN) / oldN) * 100) : 0;
  const fmt = (s: string) => (toNum(s) ? `${toNum(s).toLocaleString('en-US')} د.ع` : s);
  const priceText = newN ? fmt(o.newPrice) : 'اتصل للسعر';
  const until = clean(o.until);
  const bonus = clean(o.bonus);

  const scenes: IdeaSceneItem[] = [
    scene(1, 3, sceneVisual(p, 'dramatic hero with spotlight'), pct ? `عرض خاص — خصم ${pct}%` : 'عرض خاص!', pct ? `عرض خاص! خصم ${pct} بالمية على ${n}.` : `عرض خاص على ${n}!`),
    scene(2, 4, sceneVisual(p, 'product detail'), `${p.origin}${hp(p) ? ` · ${hp(p)}` : ''}`, `${n}${hp(p) ? ` بقدرة ${hp(p)}` : ''}، منشأ ${p.origin}${p.warranty ? ` و${p.warranty}` : ''}.`),
    scene(3, 4, sceneVisual(p, 'price tag spotlight'), oldN ? `بدل ${fmt(o.oldPrice)} صار ${priceText}` : `السعر ${priceText}`, oldN ? `بدل ${fmt(o.oldPrice)} هسه بس ${priceText}.` : `السعر ${priceText}.`),
    scene(4, 4, sceneVisual(p, 'limited time'), bonus || (until ? `العرض ${until}` : 'الكمية محدودة'), `${bonus ? `${bonus}. ` : ''}${until ? `العرض ${until}.` : 'الكمية محدودة، لا تفوتك الفرصة.'}`),
    scene(5, 4, sceneVisual(p, 'phone call to order'), 'اطلب هسه', `اتصل على ${COMPANY_PROFILE.phone} واحجز مضختك.`),
  ];
  const r = base(p, {
    title: `عرض: ${n}`,
    videoHook: pct ? `خصم ${pct}% على ${n}!` : `عرض خاص على ${n}`,
    videoScenes: scenes,
    posterBadge: pct ? `خصم ${pct}%` : 'عرض خاص',
    videoCta: `اتصل الآن ${COMPANY_PROFILE.phone}`,
  });
  r.suggestedProduct.priceIqd = newN ? fmt(o.newPrice) : p.priceIqd;
  r.facebookCaption = `🔥 عرض خاص 🔥\n${clean(p.name)}\n${oldN ? `بدل ${fmt(o.oldPrice)} ← ${priceText}${pct ? ` (خصم ${pct}%)` : ''}` : `السعر: ${priceText}`}\n${bonus ? `🎁 ${bonus}\n` : ''}${until ? `⏳ ${until}\n` : ''}📞 ${COMPANY_PROFILE.phone}\n📍 ${COMPANY_PROFILE.address}`;
  return r;
}

export function buildCollectionResult(products: ProductItem[], title: string): IdeaFactoryResult {
  const list = products.slice(0, 5);
  const first = list[0];
  const t = clean(title) || 'تشكيلة مضخاتنا';
  const scenes: IdeaSceneItem[] = list.map((p, i) =>
    scene(
      i + 1,
      4,
      sceneVisual(p, 'hero shot'),
      shortName(p.name),
      `${shortName(p.name)}${hp(p) ? `، ${hp(p)}` : ''}${head(p) ? `، ارتفاع حتى ${head(p)}` : ''}${p.origin ? `، منشأ ${p.origin}` : ''}.`,
    ),
  );
  const r = base(first, {
    title: t,
    videoHook: `${t} — اختار اللي يناسبك`,
    videoScenes: scenes,
    videoCta: `للطلب والاستفسار ${COMPANY_PROFILE.phone}`,
    posterHeadline: t,
    posterSubline: `${list.length} منتجات`,
  });
  r.suggestedProduct.name = t;
  r.suggestedProduct.description = list.map((p) => shortName(p.name)).join(' | ');
  r.facebookCaption = `${t}\n${list.map((p, i) => `${i + 1}) ${clean(p.name)}`).join('\n')}\n📞 ${COMPANY_PROFILE.phone}\n📍 ${COMPANY_PROFILE.address}`;
  return r;
}
