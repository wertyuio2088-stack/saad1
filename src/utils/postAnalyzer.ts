import { COMPANY_PROFILE } from '../data/catalog.ts';
import type { PostPlatform, ProductItem } from '../types.ts';

export interface PostAnalysisMetric {
  id: string;
  label: string;
  score: number;
  maxScore: number;
  passed: boolean;
  tip: string;
}

export interface PostAnalysisReport {
  totalScore: number;
  grade: 'A+' | 'A' | 'B' | 'C';
  reachMultiplier: string;
  bestBaghdadTime: string;
  metrics: PostAnalysisMetric[];
  hookVariants: string[];
  recommendedHashtags: string;
}

export function analyzePostPerformance(params: {
  caption: string;
  hashtagsText: string;
  mediaType: 'image' | 'video';
  platform: PostPlatform;
  product?: ProductItem;
}): PostAnalysisReport {
  const { caption, hashtagsText, mediaType, platform, product } = params;
  const trimmed = caption.trim();
  const firstLine = trimmed.split('\n')[0] || '';
  const tags = hashtagsText
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  // 1. Hook Impact (max 20)
  const hasPowerWord = /أقوى|عرض|متوفر|ضمان|أصلي|حل|حصري|فحص|جديد|تخفيض|🔥|⚡|✅/i.test(firstLine);
  const hookOk = firstLine.length >= 16 && firstLine.length <= 95;
  const hookScore = (hasPowerWord ? 12 : 5) + (hookOk ? 8 : 3);

  // 2. Specs & Value Proof (max 20)
  const hasSpecs = /حصان|kW|HP|متر|م3|لتر|ساعة|إيطالي|تركي|صيني|ضمان|نحاس|ثري فيز|سنكل/i.test(trimmed);
  const specsScore = hasSpecs ? 20 : trimmed.length > 80 ? 12 : 5;

  // 3. Call-to-Action & Contact (max 20)
  const hasPhone = trimmed.includes('07713213240') || /\b07[0-9]{9}\b/.test(trimmed);
  const hasAddress = trimmed.includes('سيد سلطان علي') || trimmed.includes('بغداد');
  const ctaScore = (hasPhone ? 12 : 2) + (hasAddress ? 8 : 2);

  // 4. Platform Length Fit (max 15)
  const len = trimmed.length;
  const idealLen =
    platform === 'tiktok'
      ? len >= 60 && len <= 260
      : platform === 'instagram'
        ? len >= 100 && len <= 500
        : len >= 120 && len <= 750;
  const lengthScore = idealLen ? 15 : len >= 40 ? 9 : 4;

  // 5. Hashtags Balance (max 10)
  const hasIraqTag = tags.some((t) => /بغداد|العراق|جنة_الحارث|سلطان/.test(t));
  const tagsOk = tags.length >= 3 && tags.length <= 12;
  const hashScore = (tagsOk ? 6 : tags.length > 0 ? 3 : 0) + (hasIraqTag ? 4 : 1);

  // 6. Media Quality (max 15)
  const mediaScore = mediaType === 'video' ? 15 : 11;

  const totalScore = Math.min(100, hookScore + specsScore + ctaScore + lengthScore + hashScore + mediaScore);
  const grade: PostAnalysisReport['grade'] =
    totalScore >= 90 ? 'A+' : totalScore >= 78 ? 'A' : totalScore >= 62 ? 'B' : 'C';

  const reachMultiplier =
    totalScore >= 90
      ? '3.4x وصول متوقع'
      : totalScore >= 78
        ? '2.3x وصول جيد'
        : totalScore >= 62
          ? '1.4x وصول اعتيادي'
          : '0.8x يحتاج تحسين';

  const bestBaghdadTime =
    platform === 'tiktok'
      ? '8:30 م – 11:00 م (ذروة تيك توك العراق)'
      : platform === 'instagram'
        ? '9:00 م – 10:30 م (ذروة انستقرام ريلز)'
        : '10:00 ص – 1:00 ظ أو 8:00 م (ذروة تجار فيسبوك)';

  const prodName = product?.name || 'مضخات شركة جنة الحارث';
  const prodOrigin = product?.origin || 'أصلي';
  const prodPower = product?.powerHp || 'قدرة عالية';

  const hookVariants = [
    `⚡ متوفر الآن في بغداد: ${prodName} (${prodOrigin} · ${prodPower}) بضمان وفحص حقيقي!`,
    `🔥 حل نهائي لمشكلة ضغط المياه والسقي مع ${prodName} — تسليم فوري لجميع المحافظات`,
    `✅ لأصحاب المزارع والمشاريع: أقوى عرض اليوم على ${prodName} في ${COMPANY_PROFILE.name}`,
  ];

  const recommendedHashtags =
    platform === 'tiktok'
      ? '#جنة_الحارث #بغداد #مضخات_العراق #زراعة_العراق #تيك_توك_العراق #شارع_سيد_سلطان_علي'
      : '#جنة_الحارث #بغداد #شارع_سيد_سلطان_علي #مضخات_زراعية #غطاسات #منظومات_حريق #العراق';

  return {
    totalScore,
    grade,
    reachMultiplier,
    bestBaghdadTime,
    hookVariants,
    recommendedHashtags,
    metrics: [
      {
        id: 'hook',
        label: 'قوة الجملة الافتتاحية (Hook)',
        score: hookScore,
        maxScore: 20,
        passed: hookScore >= 16,
        tip: 'ابدأ السطر الأول بكلمة جذب (متوفر الآن / أقوى عرض / ضمان حقيقي) لإيقاف التمرير.',
      },
      {
        id: 'specs',
        label: 'وضوح المواصفات والمنشأ',
        score: specsScore,
        maxScore: 20,
        passed: specsScore >= 16,
        tip: 'أضف القدرة (HP/kW) والمنشأ والرفع والتصريف والضمان لزيادة ثقة المشتري.',
      },
      {
        id: 'cta',
        label: 'الهاتف وعنوان المعرض (CTA)',
        score: ctaScore,
        maxScore: 20,
        passed: ctaScore >= 18,
        tip: `أرفق دائماً: ${COMPANY_PROFILE.address} ورقم الهاتف ${COMPANY_PROFILE.phone}.`,
      },
      {
        id: 'length',
        label: 'تناسب طول النص مع المنصة',
        score: lengthScore,
        maxScore: 15,
        passed: lengthScore >= 12,
        tip:
          platform === 'tiktok'
            ? 'لتيك توك يفضّل نص مختصر (60–240 حرف).'
            : 'لفيسبوك وانستقرام يفضّل نص منسّق بين 120–500 حرف.',
      },
      {
        id: 'hashtags',
        label: 'الهاشتاغات المحلية (بغداد/العراق)',
        score: hashScore,
        maxScore: 10,
        passed: hashScore >= 8,
        tip: 'استخدم 4 إلى 8 هاشتاغات تجمع بين #جنة_الحارث #بغداد ونوع المضخة.',
      },
      {
        id: 'media',
        label: 'تأثير الفيديو أو الصورة المرفقة',
        score: mediaScore,
        maxScore: 15,
        passed: mediaScore >= 11,
        tip: mediaType === 'video' ? 'ممتاز! الفيديو يحقق 2.5x وصول أعلى.' : 'صدّر فيديو 9:16 لرفع الوصول في ريلز وتيك توك.',
      },
    ],
  };
}

export function buildAutoOptimizedCaption(caption: string, product?: ProductItem): string {
  const clean = caption.trim();
  const hasPhone = clean.includes(COMPANY_PROFILE.phone);
  const hasAddr = clean.includes('سيد سلطان علي');
  const lines: string[] = [];

  if (!/^(🔥|⚡|✅|✨)/.test(clean)) {
    lines.push(`🔥 متوفر الآن في ${COMPANY_PROFILE.name} — جودة وفحص حقيقي 🔥`);
  }
  lines.push(clean);

  if (product && !/حصان|HP/i.test(clean)) {
    lines.push(`⚡ القدرة: ${product.powerHp} · الرفع: ${product.maxHeadM} · المنشأ: ${product.origin}`);
    lines.push(`🛡️ ${product.warranty}`);
  }

  if (!hasAddr) {
    lines.push(`📍 العنوان: ${COMPANY_PROFILE.address}`);
  }
  if (!hasPhone) {
    lines.push(`📞 للطلب والاستفسار (واتساب واتصال): ${COMPANY_PROFILE.phone}`);
  }

  return lines.join('\n\n');
}
