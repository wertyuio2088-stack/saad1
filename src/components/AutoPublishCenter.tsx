import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Copy,
  Download,
  Link2,
  Loader2,
  Megaphone,
  PauseCircle,
  Play,
  PlayCircle,
  Send,
  Sparkles,
  Trash2,
  Unlink,
  Wand2,
  XCircle,
} from 'lucide-react';
import { COMPANY_PROFILE } from '../data/catalog.ts';
import { useLang } from '../i18n/translations.ts';
import { analyzePostPerformance, buildAutoOptimizedCaption } from '../utils/postAnalyzer.ts';
import type {
  AutoPromoCampaign,
  GeneratedCampaign,
  PostPlatform,
  ProductItem,
  ScheduledPost,
  SocialStatus,
} from '../types.ts';

const IRAQ_PROMO_GOVS = ['بغداد', 'البصرة', 'أربيل', 'نينوى', 'النجف', 'كربلاء', 'بابل', 'الأنبار', 'ديالى', 'كركوك'];

interface AutoPublishCenterProps {
  products: ProductItem[];
  selectedProduct: ProductItem;
  campaign: GeneratedCampaign | null;
  posts: ScheduledPost[];
  promotions?: AutoPromoCampaign[];
  socialStatus: SocialStatus;
  onRefreshState: () => Promise<void>;
  onOpenGuide: () => void;
}

export const AutoPublishCenter: React.FC<AutoPublishCenterProps> = ({
  products,
  selectedProduct,
  campaign,
  posts,
  promotions = [],
  socialStatus,
  onRefreshState,
  onOpenGuide,
}) => {
  const { isEn } = useLang();
  const [targetProductId, setTargetProductId] = useState(selectedProduct.id);
  const [platform, setPlatform] = useState<PostPlatform>('all');
  const [mediaType, setMediaType] = useState<'image' | 'video'>(selectedProduct.videoUrl ? 'video' : 'image');
  const [publishMode, setPublishMode] = useState<'live' | 'test'>(
    socialStatus.facebook?.connected || socialStatus.tiktok?.connected || socialStatus.instagram?.connected ? 'live' : 'test',
  );
  const [caption, setCaption] = useState('');
  const [hashtagsText, setHashtagsText] = useState('');
  const [scheduledAt, setScheduledAt] = useState(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });

  // Social Connection inputs
  const [showConnectPanel, setShowConnectPanel] = useState(false);
  const [fbPageId, setFbPageId] = useState('');
  const [fbToken, setFbToken] = useState('');
  const [ttUsername, setTtUsername] = useState('@janatalhareth');
  const [ttToken, setTtToken] = useState('');
  const [igUserId, setIgUserId] = useState('');
  const [igUsername, setIgUsername] = useState('@janatalhareth.iq');
  const [igToken, setIgToken] = useState('');
  const [skipVerify, setSkipVerify] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [connectBusy, setConnectBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Auto-Promotion Engine state
  const [promoGoal, setPromoGoal] = useState<AutoPromoCampaign['goal']>('whatsapp-leads');
  const [promoGovs, setPromoGovs] = useState<string[]>(['بغداد', 'البصرة', 'النجف', 'أربيل']);
  const [promoAudience, setPromoAudience] = useState('أصحاب المزارع والآبار والمقاولين');
  const [promoBudget, setPromoBudget] = useState<number>(10);
  const [promoDays, setPromoDays] = useState<number>(7);
  const [promoRepostHrs, setPromoRepostHrs] = useState<number>(48);
  const [promoWaLink, setPromoWaLink] = useState<boolean>(true);
  const [promoBusy, setPromoBusy] = useState<boolean>(false);

  const activeProduct = products.find((p) => p.id === targetProductId) || selectedProduct;

  useEffect(() => {
    setTargetProductId(selectedProduct.id);
    setMediaType(selectedProduct.videoUrl ? 'video' : 'image');
  }, [selectedProduct]);

  useEffect(() => {
    if (campaign) {
      setCaption(
        platform === 'tiktok'
          ? campaign.tiktokCaption
          : platform === 'instagram' && campaign.instagramCaption
            ? campaign.instagramCaption
            : campaign.facebookCaption,
      );
      setHashtagsText(campaign.hashtags.join(' '));
    } else if (activeProduct) {
      setCaption(
        `متوفر الآن في ${COMPANY_PROFILE.name}\n\n` +
          `✅ ${activeProduct.name}\n` +
          `🌍 المنشأ: ${activeProduct.origin} · ${activeProduct.phase}\n` +
          `⚡ القدرة: ${activeProduct.powerHp} · الرفع: ${activeProduct.maxHeadM} · التصريف: ${activeProduct.maxFlow}\n` +
          `🛡️ ${activeProduct.warranty}\n\n` +
          `📍 ${COMPANY_PROFILE.address}\n` +
          `📞 للطلب والاستفسار: ${COMPANY_PROFILE.phone}`,
      );
      setHashtagsText('#جنة_الحارث #مضخات_بغداد #شارع_سيد_سلطان_علي #مضخات_زراعية #غطاسات #منظومات_حريق');
    }
  }, [activeProduct, campaign, platform]);

  const activeMediaUrl =
    mediaType === 'video'
      ? activeProduct.videoUrl || ''
      : activeProduct.processedImageUrl || activeProduct.imageUrl;

  const setQuickIraqHour = (hour: number, minute: number, addDays = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + addDays);
    d.setHours(hour, minute, 0, 0);
    if (d.getTime() < Date.now() && addDays === 0) {
      d.setDate(d.getDate() + 1);
    }
    setScheduledAt(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
  };

  const applyCaptionTone = (mode: 'iraqi' | 'technical' | 'offer' | 'instagram') => {
    if (mode === 'instagram') {
      setCaption(
        `✨ ${activeProduct.name} | ${COMPANY_PROFILE.name}\n\n` +
          `🔹 المنشأ: ${activeProduct.origin} أصلي · ${activeProduct.phase}\n` +
          `🔹 القدرة: ${activeProduct.powerHp} · الرفع: ${activeProduct.maxHeadM}\n` +
          `🔹 التصريف: ${activeProduct.maxFlow} · ${activeProduct.warranty}\n\n` +
          `📍 بغداد - شارع سيد سلطان علي\n📞 للطلب والاستفسار (واتساب): ${COMPANY_PROFILE.phone}`,
      );
      setHashtagsText('#جنة_الحارث #بغداد #انستقرام_العراق #مضخات #غطاسات #منظومات_حريق #شارع_سيد_سلطان_علي');
    } else if (mode === 'iraqi') {
      setCaption(
        `🔥 متوفر الآن في ${COMPANY_PROFILE.name} — بغداد 🔥\n\n` +
          `✅ ${activeProduct.name}\n` +
          `🌍 منشأ ${activeProduct.origin} أصلي · ${activeProduct.phase}\n` +
          `⚡ قوة ${activeProduct.powerHp} · رفع ${activeProduct.maxHeadM} · تصريف ${activeProduct.maxFlow}\n` +
          `🛡️ ${activeProduct.warranty}\n\n` +
          `📍 ${COMPANY_PROFILE.address}\n📞 للطلب (واتساب واتصال): ${COMPANY_PROFILE.phone}`,
      );
    } else if (mode === 'technical') {
      setCaption(
        `المواصفات الهندسية القياسية — ${activeProduct.name}\n` +
          `• الفئة: ${activeProduct.category} (${activeProduct.impellerType})\n` +
          `• القدرة الكهربائية: ${activeProduct.powerHp} (${activeProduct.powerKw}) — ${activeProduct.phase}\n` +
          `• أقصى ارتفاع ضغط: ${activeProduct.maxHeadM} | التصريف: ${activeProduct.maxFlow}\n` +
          `• أقطار السحب والدفع: ${activeProduct.inletOutlet}\n` +
          `التجهيز والفحص في ${COMPANY_PROFILE.name} — ${COMPANY_PROFILE.address} (${COMPANY_PROFILE.phone}).`,
      );
    } else {
      setCaption(
        `⚡ عرض خاص ومحدود من ${COMPANY_PROFILE.name} ⚡\n` +
          `${activeProduct.name} (${activeProduct.origin} · ${activeProduct.powerHp})\n` +
          `💰 السعر / العرض: ${activeProduct.priceIqd} · ${activeProduct.warranty}\n` +
          `🚚 شحن سريع لبغداد وكافة المحافظات العراقية\n` +
          `📞 احجز الآن: ${COMPANY_PROFILE.phone} | 📍 ${COMPANY_PROFILE.address}`,
      );
    }
  };

  const handleCreatePost = async (publishImmediately: boolean) => {
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const hashtags = hashtagsText
        .split(/\s+/)
        .map((h) => h.trim())
        .filter(Boolean)
        .map((h) => (h.startsWith('#') ? h : `#${h}`));

      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: activeProduct.id,
          productName: activeProduct.name,
          platform,
          mediaType,
          mediaUrl: activeMediaUrl,
          caption,
          hashtags,
          scheduledAt: new Date(scheduledAt).toISOString(),
          publishMode,
          publishImmediately,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: json.error || 'تعذر حفظ أو نشر المنشور' });
      } else {
        await onRefreshState();
        setFeedback({
          type: 'ok',
          text: publishImmediately
            ? `تم تنفيذ النشر: ${json.resultLog || json.status}`
            : 'تمت جدولة المنشور في قائمة النشر التلقائي بنجاح.',
        });
      }
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'خطأ في الاتصال' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAutoBatchWeek = async () => {
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const baseDate = new Date();
      for (let i = 0; i < Math.min(products.length, 5); i++) {
        const p = products[i];
        const scheduleDate = new Date(baseDate.getTime() + (i + 1) * 24 * 60 * 60 * 1000);
        scheduleDate.setHours(10, 0, 0, 0);

        await fetch('/api/posts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: p.id,
            productName: p.name,
            platform: 'all',
            mediaType: p.videoUrl ? 'video' : 'image',
            mediaUrl: p.videoUrl || p.processedImageUrl || p.imageUrl,
            caption: `عرض شركة جنة الحارث اليوم: ${p.name} (${p.origin} · ${p.powerHp} · ${p.phase})\n📍 ${COMPANY_PROFILE.address}\n📞 ${COMPANY_PROFILE.phone}`,
            hashtags: ['#جنة_الحارث', '#بغداد', '#مضخات', '#سيد_سلطان_علي'],
            scheduledAt: scheduleDate.toISOString(),
            publishMode,
            publishImmediately: false,
          }),
        });
      }
      await onRefreshState();
      setFeedback({
        type: 'ok',
        text: isEn
          ? `Scheduled ${Math.min(products.length, 5)} automated posts for Facebook, TikTok & Instagram.`
          : `تمت جدولة ${Math.min(products.length, 5)} منشورات تلقائية لفيسبوك وتيك توك وانستقرام الساعة 10:00 صباحاً.`,
      });
    } catch {
      setFeedback({ type: 'err', text: isEn ? 'Batch schedule failed' : 'فشلت الجدولة التلقائية المجمعة' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConnectPlatform = async (plat: 'facebook' | 'tiktok' | 'instagram') => {
    setConnectBusy(true);
    setFeedback(null);
    try {
      const payload =
        plat === 'facebook'
          ? { platform: 'facebook', pageId: fbPageId, accessToken: fbToken, skipVerify }
          : plat === 'instagram'
            ? { platform: 'instagram', igUserId, username: igUsername, accessToken: igToken, skipVerify }
            : { platform: 'tiktok', username: ttUsername, accessToken: ttToken };

      const res = await fetch('/api/social/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: json.error || 'فشل الربط' });
      } else {
        await onRefreshState();
        setPublishMode('live');
        setFeedback({
          type: 'ok',
          text:
            plat === 'facebook'
              ? 'تم ربط صفحة فيسبوك بنجاح!'
              : plat === 'instagram'
                ? 'تم ربط حساب انستقرام Business بنجاح!'
                : 'تم ربط حساب تيك توك بنجاح!',
        });
      }
    } catch {
      setFeedback({ type: 'err', text: 'خطأ في الاتصال بالخادم' });
    } finally {
      setConnectBusy(false);
    }
  };

  const handleDisconnect = async (plat: 'facebook' | 'tiktok' | 'instagram') => {
    await fetch('/api/social/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform: plat }),
    });
    await onRefreshState();
  };

  const handleTriggerNow = async (id: string) => {
    await fetch(`/api/posts/${id}/publish`, { method: 'POST' });
    await onRefreshState();
  };

  const handleDeletePost = async (id: string) => {
    await fetch(`/api/posts/${id}`, { method: 'DELETE' });
    await onRefreshState();
  };

  const publishedCount = posts.filter((p) => p.status === 'published').length;
  const scheduledCount = posts.filter((p) => p.status === 'scheduled').length;

  const postAnalysis = analyzePostPerformance({
    caption,
    hashtagsText,
    mediaType,
    platform,
    product: activeProduct,
  });

  const handleAutoBoostPost = () => {
    setCaption(buildAutoOptimizedCaption(caption, activeProduct));
    setHashtagsText(postAnalysis.recommendedHashtags);
    setFeedback({
      type: 'ok',
      text: 'تم تحسين المنشور والهاشتاغات تلقائياً لرفع تقييم الوصول والمبيعات!',
    });
  };

  const handleApplyHookVariant = (hookLine: string) => {
    const rest = caption.split('\n').slice(1).join('\n').trim();
    setCaption(rest ? `${hookLine}\n\n${rest}` : hookLine);
  };

  const handleExportScheduleCsv = () => {
    const header = ['ID', 'المنتج', 'المنصة', 'النوع', 'الموعد', 'الحالة', 'النتيجة', 'النص'];
    const rows = posts.map((p) => [
      p.id,
      p.productName,
      p.platform,
      p.mediaType,
      p.scheduledAt,
      p.status,
      p.resultLog || '',
      p.caption.replace(/\n+/g, ' | '),
    ]);
    const csv =
      '\uFEFF' +
      [header, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `janat-alhareth-schedule-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleGov = (gov: string) => {
    setPromoGovs((prev) => (prev.includes(gov) ? prev.filter((g) => g !== gov) : [...prev, gov]));
  };

  const handleLaunchAutoPromo = async () => {
    setPromoBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/promotions/launch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: activeProduct.id,
          platform,
          goal: promoGoal,
          governorates: promoGovs,
          audienceSegment: promoAudience,
          dailyBudgetUsd: promoBudget,
          durationDays: promoDays,
          autoRepostHours: promoRepostHrs,
          includeWhatsappLink: promoWaLink,
          publishMode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: json.error || 'تعذر إطلاق حملة الترويج التلقائي' });
      } else {
        await onRefreshState();
        setFeedback({
          type: 'ok',
          text: `تم تشغيل الترويج التلقائي لـ (${activeProduct.name}) وجدولة ${json.promo?.scheduledPostsCount || 2} منشورات ترويجية تلقائية!`,
        });
      }
    } catch {
      setFeedback({ type: 'err', text: 'تعذر الاتصال بالخادم لتشغيل الترويج.' });
    } finally {
      setPromoBusy(false);
    }
  };

  const handleTogglePromo = async (id: string) => {
    await fetch(`/api/promotions/${id}/toggle`, { method: 'PATCH' });
    await onRefreshState();
  };

  const handleDeletePromo = async (id: string) => {
    await fetch(`/api/promotions/${id}`, { method: 'DELETE' });
    await onRefreshState();
  };

  const handleExportPromoBlueprint = (pr: AutoPromoCampaign) => {
    const txt = [
      `=== خطة الترويج التلقائي — ${COMPANY_PROFILE.name} ===`,
      `المنتج: ${pr.productName}`,
      `المنصة: ${pr.platform}`,
      `الهدف: ${pr.goal}`,
      `المحافظات المستهدفة: ${pr.governorates.join('، ')}`,
      `شريحة الجمهور: ${pr.audienceSegment}`,
      `الميزانية اليومية: ${pr.dailyBudgetUsd === 0 ? 'ترويج عضوي مجاني ($0)' : `$${pr.dailyBudgetUsd}/يوم × ${pr.durationDays} أيام`}`,
      `الوصول المتوقع: ${pr.estimatedReach}`,
      `الطلبات المتوقعة: ${pr.estimatedLeads}`,
      `العنوان: ${COMPANY_PROFILE.address} — هاتف: ${COMPANY_PROFILE.phone}`,
    ].join('\n');
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `promo-plan-${pr.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* KPI & Social Connection Strip (Facebook + TikTok + Instagram + Queue + Published) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">{isEn ? 'Facebook Page' : 'صفحة فيسبوك'}</span>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {socialStatus.facebook?.connected ? socialStatus.facebook.pageName || 'Connected' : isEn ? 'Not Linked' : 'غير مربوطة'}
            </span>
            <span className={`text-xs font-semibold shrink-0 ${socialStatus.facebook?.connected ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
              {socialStatus.facebook?.connected ? (isEn ? 'Linked' : 'متصل') : isEn ? 'Pending' : 'بانتظار الربط'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">{isEn ? 'TikTok Account' : 'حساب تيك توك'}</span>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {socialStatus.tiktok?.connected ? socialStatus.tiktok.username || 'Connected' : isEn ? 'Not Linked' : 'غير مربوط'}
            </span>
            <span className={`text-xs font-semibold shrink-0 ${socialStatus.tiktok?.connected ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
              {socialStatus.tiktok?.connected ? (isEn ? 'Linked' : 'متصل') : isEn ? 'Pending' : 'بانتظار الربط'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">{isEn ? 'Instagram Business' : 'حساب انستقرام'}</span>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {socialStatus.instagram?.connected ? socialStatus.instagram.username || 'Connected' : isEn ? 'Not Linked' : 'غير مربوط'}
            </span>
            <span className={`text-xs font-semibold shrink-0 ${socialStatus.instagram?.connected ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
              {socialStatus.instagram?.connected ? (isEn ? 'Linked' : 'متصل') : isEn ? 'Pending' : 'بانتظار الربط'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">{isEn ? 'Scheduled Queue' : 'بانتظار النشر التلقائي'}</span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-blue-700 dark:text-blue-400 tabular-nums">{scheduledCount}</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">{isEn ? '15s auto check' : 'فحص كل 15 ثانية'}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">{isEn ? 'Published' : 'تم نشره بنجاح'}</span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{publishedCount}</span>
            <button
              type="button"
              onClick={() => setShowConnectPanel((v) => !v)}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {showConnectPanel ? (isEn ? 'Hide Links' : 'إخفاء الربط') : isEn ? 'Link Accounts' : 'ربط الحسابات'}
            </button>
          </div>
        </div>
      </div>

      {/* Connect Accounts Drawer */}
      {showConnectPanel && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isEn ? 'Link Facebook, TikTok & Instagram Business API' : 'ربط صفحة فيسبوك وحساب تيك توك وانستقرام للنشر التلقائي الفعلي'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn ? 'Tokens stay stored locally inside your server.' : 'تحفظ الرموز محلياً داخل الخادم في جهازك ولا ترسل لأي طرف ثالث.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenGuide}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {isEn ? 'Step-by-step API Guide' : 'علمني خطوة بخطوة كيف أجلب رموز فيسبوك وتيك توك وانستقرام؟'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Facebook Card */}
            <div className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-white">Facebook Graph API v21.0</span>
                {socialStatus.facebook?.connected && (
                  <button
                    type="button"
                    onClick={() => handleDisconnect('facebook')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    فصل
                  </button>
                )}
              </div>
              <input
                type="text"
                value={fbPageId}
                onChange={(e) => setFbPageId(e.target.value)}
                placeholder="معرف صفحة فيسبوك (Page ID)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none"
              />
              <input
                type="password"
                value={fbToken}
                onChange={(e) => setFbToken(e.target.value)}
                placeholder="رمز وصول الصفحة الدائم (Page Access Token)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none"
              />
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={skipVerify} onChange={(e) => setSkipVerify(e.target.checked)} />
                حفظ محلي بدون تحقق فوري من الشبكة
              </label>
              <div>
                <button
                  type="button"
                  disabled={connectBusy}
                  onClick={() => handleConnectPlatform('facebook')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  ربط وحفظ فيسبوك
                </button>
              </div>
            </div>

            {/* TikTok Card */}
            <div className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-white">TikTok Content Posting API v2</span>
                {socialStatus.tiktok?.connected && (
                  <button
                    type="button"
                    onClick={() => handleDisconnect('tiktok')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    فصل
                  </button>
                )}
              </div>
              <input
                type="text"
                value={ttUsername}
                onChange={(e) => setTtUsername(e.target.value)}
                placeholder="اسم حساب تيك توك (مثال: @janatalhareth)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none"
              />
              <input
                type="password"
                value={ttToken}
                onChange={(e) => setTtToken(e.target.value)}
                placeholder="رمز TikTok OAuth Token (بصلاحية video.publish)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none"
              />
              <div>
                <button
                  type="button"
                  disabled={connectBusy}
                  onClick={() => handleConnectPlatform('tiktok')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-emerald-800 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  ربط وحفظ تيك توك
                </button>
              </div>
            </div>

            {/* Instagram Card */}
            <div className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-white">Instagram Graph API v21.0</span>
                {socialStatus.instagram?.connected && (
                  <button
                    type="button"
                    onClick={() => handleDisconnect('instagram')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    فصل
                  </button>
                )}
              </div>
              <input
                type="text"
                value={igUserId}
                onChange={(e) => setIgUserId(e.target.value)}
                placeholder="معرف انستقرام التجاري (IG Business ID)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none"
              />
              <input
                type="text"
                value={igUsername}
                onChange={(e) => setIgUsername(e.target.value)}
                placeholder="اسم حساب انستقرام (@janatalhareth.iq)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none"
              />
              <input
                type="password"
                value={igToken}
                onChange={(e) => setIgToken(e.target.value)}
                placeholder="رمز Meta Access Token (instagram_content_publish)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none"
              />
              <div>
                <button
                  type="button"
                  disabled={connectBusy}
                  onClick={() => handleConnectPlatform('instagram')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  ربط وحفظ انستقرام
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
              : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Composer */}
        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">تجهيز وجدولة المنشور التلقائي</h3>
            <button
              type="button"
              onClick={() => setShowConnectPanel((v) => !v)}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              إعدادات الحسابات
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">اختر المنتج</label>
            <select
              value={targetProductId}
              onChange={(e) => setTargetProductId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-semibold focus:border-blue-600 focus:outline-none"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.origin})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isEn ? 'Target Platform' : 'المنصة المستهدفة'}
              </label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as PostPlatform)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-semibold focus:outline-none"
              >
                <option value="all">{isEn ? 'Facebook + TikTok + Instagram (All)' : 'فيسبوك + تيك توك + انستقرام معاً'}</option>
                <option value="both">{isEn ? 'Facebook + TikTok' : 'فيسبوك + تيك توك معاً'}</option>
                <option value="facebook">{isEn ? 'Facebook Only' : 'فيسبوك فقط'}</option>
                <option value="tiktok">{isEn ? 'TikTok Only' : 'تيك توك فقط'}</option>
                <option value="instagram">{isEn ? 'Instagram Only (Reels / Post)' : 'انستقرام فقط (Reels / بوست)'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">نوع المرفق</label>
              <select
                value={mediaType}
                onChange={(e) => setMediaType(e.target.value as 'image' | 'video')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-semibold focus:outline-none"
              >
                <option value="image">صورة بخلفية بيضاء</option>
                <option value="video" disabled={!activeProduct.videoUrl}>
                  {activeProduct.videoUrl ? 'الفيديو المنتج (جاهز)' : 'الفيديو (صدّره من المونتاج أولاً)'}
                </option>
              </select>
            </div>
          </div>

          {/* Media Preview */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-3 flex items-center gap-3">
            {mediaType === 'video' && activeProduct.videoUrl ? (
              <video src={activeProduct.videoUrl} className="h-20 w-20 rounded-md object-cover bg-black shrink-0" />
            ) : (
              <img
                src={activeProduct.processedImageUrl || activeProduct.imageUrl}
                alt={activeProduct.name}
                className="h-20 w-20 rounded-md object-contain bg-white border border-slate-200 dark:border-slate-700 shrink-0"
              />
            )}
            <div className="text-xs text-slate-600 dark:text-slate-300 min-w-0">
              <p className="font-bold text-slate-900 dark:text-white truncate">{activeProduct.name}</p>
              <p className="mt-1">
                {mediaType === 'video' ? 'ملف فيديو WebM جاهز للريلز وتيك توك' : 'تصميم خلفية بيضاء عالي الدقة'}
              </p>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                نص الإعلان ({caption.length} حرف)
              </label>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => applyCaptionTone('iraqi')} className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-700 cursor-pointer">
                  عراقي
                </button>
                <button type="button" onClick={() => applyCaptionTone('technical')} className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-700 cursor-pointer">
                  هندسي
                </button>
                <button type="button" onClick={() => applyCaptionTone('instagram')} className="text-[11px] font-semibold text-rose-700 dark:text-rose-400 hover:underline cursor-pointer">
                  انستقرام
                </button>
                <button type="button" onClick={() => applyCaptionTone('offer')} className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-700 cursor-pointer">
                  عرض خصم
                </button>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(`${caption}\n\n${hashtagsText}`)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  نسخ
                </button>
              </div>
            </div>
            <textarea
              rows={6}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 p-3 text-xs leading-relaxed focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">الهاشتاغات</label>
            <input
              type="text"
              value={hashtagsText}
              onChange={(e) => setHashtagsText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-blue-700 dark:text-blue-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-500 dark:text-slate-400 font-semibold">أوقات الذروة بالعراق:</span>
              <button type="button" onClick={() => setQuickIraqHour(10, 0)} className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 hover:border-blue-500 cursor-pointer">
                10:00 ص
              </button>
              <button type="button" onClick={() => setQuickIraqHour(14, 0)} className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 hover:border-blue-500 cursor-pointer">
                2:00 ظ
              </button>
              <button type="button" onClick={() => setQuickIraqHour(20, 30)} className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 hover:border-blue-500 cursor-pointer">
                8:30 م (تيك توك)
              </button>
              <button type="button" onClick={() => setQuickIraqHour(9, 30, 1)} className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 hover:border-blue-500 cursor-pointer">
                غداً صباحاً
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">موعد النشر التلقائي</label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-2.5 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">وضع التنفيذ</label>
              <select
                value={publishMode}
                onChange={(e) => setPublishMode(e.target.value as 'live' | 'test')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-2.5 py-2 text-xs font-semibold focus:outline-none"
              >
                <option value="test">وضع التجربة والمحاكاة الآمنة</option>
                <option value="live">نشر حقيقي مباشر عبر API</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleCreatePost(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              نشر فوري الآن
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleCreatePost(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-60"
            >
              <CalendarClock className="w-4 h-4" />
              جدولة تلقائية
            </button>
          </div>
        </div>

        {/* Queue Table & Post Performance Analyzer */}
        <div className="xl:col-span-7 space-y-6">
          {/* Post Performance & Virality Analyzer */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    محلل أداء المنشور الذكي قبل النشر
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    أفضل وقت مقترح ببغداد: <strong className="text-blue-700 dark:text-blue-400">{postAnalysis.bestBaghdadTime}</strong>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div
                  className={`rounded-lg px-3 py-1.5 text-xs font-extrabold font-mono tabular-nums ${
                    postAnalysis.totalScore >= 85
                      ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                      : postAnalysis.totalScore >= 65
                        ? 'bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300'
                        : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {postAnalysis.totalScore}/100 ({postAnalysis.grade}) · {postAnalysis.reachMultiplier}
                </div>
                <button
                  type="button"
                  onClick={handleAutoBoostPost}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  تحسين تلقائي للمنشور
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {postAnalysis.metrics.map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-1 font-bold">
                    <span className="text-slate-800 dark:text-slate-200 truncate">{m.label}</span>
                    <span className={`font-mono shrink-0 ${m.passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                      {m.score}/{m.maxScore}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{m.tip}</p>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                عناوين افتتاحية بديلة (اضغط لتجربة أفضل Hook لجذب الزبائن):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {postAnalysis.hookVariants.map((hv, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleApplyHookVariant(hv)}
                    className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-blue-900 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 cursor-pointer text-right"
                  >
                    {hv}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">جدول النشر التلقائي وسجل العمليات</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">يقوم الخادم بفحص الجدول كل 15 ثانية ونشر المنشورات المستحقة تلقائياً.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {posts.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportScheduleCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  تصدير الجدول CSV
                </button>
              )}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleAutoBatchWeek}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                جدولة أسبوعية ذكية للكتالوج
              </button>
            </div>
          </div>

          {posts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-10 text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">قائمة النشر التلقائي فارغة حالياً</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                اختر منتجاً من اليمين واضغط "نشر فوري الآن" أو "جدولة أسبوعية ذكية" لتجربة النظام.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pl-3 font-semibold">المنتج</th>
                    <th className="py-2.5 px-3 font-semibold">المنصة</th>
                    <th className="py-2.5 px-3 font-semibold">الموعد</th>
                    <th className="py-2.5 px-3 font-semibold">الحالة</th>
                    <th className="py-2.5 pr-3 font-semibold">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {posts.map((post) => (
                    <tr key={post.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                      <td className="py-3 pl-3">
                        <p className="font-bold text-slate-900 dark:text-white">{post.productName}</p>
                        {post.resultLog && <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 max-w-xs truncate">{post.resultLog}</p>}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {post.platform === 'all'
                          ? 'فيسبوك + تيك توك + انستقرام'
                          : post.platform === 'both'
                            ? 'فيسبوك + تيك توك'
                            : post.platform === 'facebook'
                              ? 'فيسبوك'
                              : post.platform === 'instagram'
                                ? 'انستقرام'
                                : 'تيك توك'}
                        <span className="block text-[11px] text-slate-400 dark:text-slate-500">
                          {post.mediaType === 'video' ? 'فيديو' : 'صورة'} · {post.publishMode === 'live' ? 'فعلي' : 'تجريبي'}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {new Date(post.scheduledAt).toLocaleString('ar-IQ', {
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {post.status === 'published' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            تم النشر
                          </span>
                        )}
                        {post.status === 'scheduled' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400">
                            <CalendarClock className="w-3.5 h-3.5" />
                            مجدول
                          </span>
                        )}
                        {post.status === 'publishing' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            جاري النشر
                          </span>
                        )}
                        {post.status === 'failed' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-400">
                            <XCircle className="w-3.5 h-3.5" />
                            فشل
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {post.status !== 'published' && (
                            <button
                              type="button"
                              onClick={() => handleTriggerNow(post.id)}
                              title="تنفيذ النشر الآن"
                              className="rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post.id)}
                            title="حذف"
                            className="rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Automated Promotion & Iraq Ad Boost Studio */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                محرك الترويج التلقائي الذكي (بغداد وكافة محافظات العراق)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                جدولة إعادة النشر التلقائي كل 24/48/72 ساعة + استهداف المحافظات + حساب الوصول والمبيعات وتصدير خطة الإعلان المموّل أو العضوي.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={promoBusy}
            onClick={handleLaunchAutoPromo}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm cursor-pointer disabled:opacity-60"
          >
            {promoBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Megaphone className="w-4 h-4" />}
            تشغيل وجدولة الترويج التلقائي الآن
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">هدف الترويج</label>
                <select
                  value={promoGoal}
                  onChange={(e) => setPromoGoal(e.target.value as AutoPromoCampaign['goal'])}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-semibold text-slate-900 dark:text-slate-100"
                >
                  <option value="whatsapp-leads">رسائل واتساب ومكالمات مباشرة</option>
                  <option value="video-views">انتشار ومشاهدات ريلز وتيك توك</option>
                  <option value="wholesale-b2b">استقطاب تجار الجملة والمقاولين</option>
                  <option value="organic-free">ترويج تلقائي مجاني ($0 صرف)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">شريحة الجمهور المستهدفة</label>
                <select
                  value={promoAudience}
                  onChange={(e) => setPromoAudience(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-semibold text-slate-900 dark:text-slate-100"
                >
                  <option value="أصحاب المزارع والآبار والمقاولين">أصحاب المزارع والآبار والمقاولين</option>
                  <option value="تجار الجملة ومحلات المواد الإنشائية">تجار الجملة ومحلات المواد الإنشائية</option>
                  <option value="مهندسو المشاريع ومنظومات الحريق">مهندسو المشاريع ومنظومات الحريق</option>
                  <option value="أصحاب المنازل والأبراج السكنية">أصحاب المنازل والأبراج السكنية</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">الميزانية اليومية</label>
                <select
                  value={promoBudget}
                  onChange={(e) => setPromoBudget(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 font-mono font-bold text-slate-900 dark:text-slate-100"
                >
                  <option value={0}>$0 (مجاني عضوي)</option>
                  <option value={5}>$5 / يوم</option>
                  <option value={10}>$10 / يوم</option>
                  <option value={20}>$20 / يوم</option>
                  <option value={50}>$50 / يوم</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">المدة</label>
                <select
                  value={promoDays}
                  onChange={(e) => setPromoDays(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 font-mono font-bold text-slate-900 dark:text-slate-100"
                >
                  <option value={3}>3 أيام</option>
                  <option value={7}>7 أيام</option>
                  <option value={14}>14 يوم</option>
                  <option value={30}>30 يوم</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">تكرار النشر</label>
                <select
                  value={promoRepostHrs}
                  onChange={(e) => setPromoRepostHrs(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 font-mono font-bold text-slate-900 dark:text-slate-100"
                >
                  <option value={24}>كل 24 ساعة</option>
                  <option value={48}>كل 48 ساعة</option>
                  <option value={72}>كل 72 ساعة</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 dark:text-slate-300">استهداف المحافظات العراقية:</span>
                <button
                  type="button"
                  onClick={() => setPromoGovs(IRAQ_PROMO_GOVS)}
                  className="text-[11px] font-bold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  تحديد كل العراق
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {IRAQ_PROMO_GOVS.map((gov) => {
                  const active = promoGovs.includes(gov);
                  return (
                    <button
                      key={gov}
                      type="button"
                      onClick={() => toggleGov(gov)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer transition-colors ${
                        active
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {gov}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={promoWaLink}
                onChange={(e) => setPromoWaLink(e.target.checked)}
              />
              تضمين رابط الواتساب المباشر للشركة (wa.me/9647713213240) تلقائياً في كل منشور
            </label>
          </div>

          {/* Live Reach Forecast & Active Campaigns */}
          <div className="lg:col-span-5 space-y-3">
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-2 text-xs">
              <p className="font-extrabold text-emerald-900 dark:text-emerald-300">
                توقعات الترويج للمنتج: {activeProduct.name}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="rounded-lg bg-white dark:bg-slate-900 p-2.5 border border-emerald-100 dark:border-emerald-900">
                  <span className="block text-[10px] text-slate-500">الوصول التقديري</span>
                  <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                    {promoBudget > 0
                      ? `${(promoBudget * promoDays * 360).toLocaleString('en-US')}+`
                      : `${(promoDays * 450).toLocaleString('en-US')}+`}
                  </span>
                </div>
                <div className="rounded-lg bg-white dark:bg-slate-900 p-2.5 border border-emerald-100 dark:border-emerald-900">
                  <span className="block text-[10px] text-slate-500">عدد الدفعات المجدولة</span>
                  <span className="font-mono font-extrabold text-blue-700 dark:text-blue-400">
                    {Math.max(2, Math.min(8, Math.ceil((promoDays * 24) / promoRepostHrs)))} منشورات
                  </span>
                </div>
              </div>
            </div>

            {promotions.length > 0 && (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                <span className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  حملات الترويج التلقائي النشطة ({promotions.length})
                </span>
                {promotions.map((pr) => (
                  <div
                    key={pr.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white truncate">{pr.productName}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          pr.active
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {pr.active ? 'نشط' : 'متوقف'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {pr.governorates.slice(0, 4).join('، ')} · {pr.dailyBudgetUsd === 0 ? 'مجاني عضوي' : `$${pr.dailyBudgetUsd}/يوم`} · {pr.estimatedReach} وصول
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleTogglePromo(pr.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {pr.active ? <PauseCircle className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
                        {pr.active ? 'إيقاف مؤقت' : 'استئناف'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportPromoBlueprint(pr)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        خطة الترويج TXT
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePromo(pr.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer mr-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
