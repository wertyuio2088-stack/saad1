import React, { useRef, useState } from 'react';
import {
  Bot,
  Calculator,
  Check,
  Copy,
  Flame,
  Gauge,
  ImagePlus,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
  Wrench,
  Zap,
} from 'lucide-react';
import { COMPANY_PROFILE } from '../data/catalog.ts';
import { AI_PROVIDER_CATALOG } from '../data/providers.ts';
import type { AIChatMessage, AIProvider, ProductItem, VoiceProvider } from '../types.ts';

interface AIAssistantTabProps {
  aiProvider: AIProvider;
  onChangeProvider: (provider: AIProvider) => void;
  ollamaUrl: string;
  ollamaModel: string;
  lmStudioUrl: string;
  pollinationsModel: string;
  voiceProvider: VoiceProvider;
  selectedProduct: ProductItem;
  products?: ProductItem[];
  onSendTextToPublish: (text: string) => void;
}

type CalcMode = 'tdh' | 'amps' | 'units' | 'fire' | 'pipes';

const QUICK_PROMPTS = [
  'كيف أحمّل الموقع كاملاً بملف ZIP وأرفعه مجاناً على Render أو Cloudflare؟',
  'كيف أربط النشر التلقائي لانستقرام Business مع فيسبوك وتيك توك؟',
  'افحص لي كل أقسام الموقع والكتالوج والمنشورات وأعطني خطة تطوير سريعة',
  'احسب لي غطاس لبئر عمق 65 متر ويرفع لرشاشات أرض زراعية 10 دونم',
  'طوّر وصحّح هذا النص والمواصفات إلى إعلان عراقي مقنع ومنسق لفيسبوك وتيك توك وانستقرام',
  'ما الفرق العملي بين مضخة اللطش دبل بشارة وبشارة واحدة للضغط العالي؟',
  'أقنع زبون حائر بين المنشأ الإيطالي والتركي والصيني بأسلوب تجاري محترم',
  'استخرج المواصفات من صورة اللوحة المرفقة واقترح الكابل المناسب',
];

export const AIAssistantTab: React.FC<AIAssistantTabProps> = ({
  aiProvider,
  onChangeProvider,
  ollamaUrl,
  ollamaModel,
  lmStudioUrl,
  pollinationsModel,
  voiceProvider,
  selectedProduct,
  products = [],
  onSendTextToPublish,
}) => {
  const [messages, setMessages] = useState<AIChatMessage[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      providerUsed: 'المستشار الشامل العارف بالمنظومة',
      content: `أهلاً بك في المستشار الذكي العارف بكل تبويبات وأدوات منظومة ${COMPANY_PROFILE.name} (${COMPANY_PROFILE.address}).\nأستطيع مساعدتك في: فحص أخطاء الموقع والملفات، شرح التحميل والرفع المجاني، ربط فيسبوك وتيك توك وانستقرام، اختيار الغطاسات والكابلات، قراءة لوحات المواصفات (Nameplate)، وصياغة وتطوير الإعلانات!`,
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [attachedImage, setAttachedImage] = useState<string>('');
  const [isSending, setIsSending] = useState(false);
  const [auditingSite, setAuditingSite] = useState(false);
  const [copiedId, setCopiedId] = useState<string>('');
  const [speakingId, setSpeakingId] = useState<string>('');
  const [calcMode, setCalcMode] = useState<CalcMode>('tdh');

  // Calculator 1: TDH & Pump Sizing
  const [wellDepth, setWellDepth] = useState(45);
  const [surfaceLift, setSurfaceLift] = useState(12);
  const [pipeDist, setPipeDist] = useState(80);
  const [targetFlowLpm, setTargetFlowLpm] = useState(180);

  // Calculator 2: Amps & Copper Cable
  const [motorHp, setMotorHp] = useState(5.5);
  const [motorPhase, setMotorPhase] = useState<'220' | '380'>('380');
  const [cableLen, setCableLen] = useState(60);

  // Calculator 3: Unit Converter
  const [unitHp, setUnitHp] = useState(3);
  const [unitBar, setUnitBar] = useState(5);
  const [unitM3h, setUnitM3h] = useState(12);
  const [unitInch, setUnitInch] = useState(2);

  // Calculator 4: Fire System Estimator
  const [fireFloors, setFireFloors] = useState(6);
  const [fireAreaSqm, setFireAreaSqm] = useState(1200);

  // Calculator 5: Pipe Flow Velocity & Friction Loss
  const [pipeFlowLpm, setPipeFlowLpm] = useState(200);
  const [pipeDiameterInch, setPipeDiameterInch] = useState(2);
  const [pipeLengthM, setPipeLengthM] = useState(100);

  const fileRef = useRef<HTMLInputElement>(null);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAttachedImage(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const sendMessage = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text && !attachedImage) return;

    const userMsg: AIChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text || 'حلل صورة لوحة المواصفات المرفقة',
      imagePreview: attachedImage || undefined,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!customText) setInput('');
    const currentImage = attachedImage;
    setAttachedImage('');
    setIsSending(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.content })),
          provider: aiProvider,
          ollamaUrl,
          ollamaModel,
          lmStudioUrl,
          pollinationsModel,
          productContext: selectedProduct,
          imageBase64: currentImage || undefined,
        }),
      });
      const json = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          providerUsed: json.providerUsed || aiProvider,
          content: res.ok ? json.reply : json.error || 'تعذر الحصول على رد من المحرك.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          providerUsed: 'تنبيه الاتصال',
          content: 'تعذر الوصول للخادم المحلي، تأكد من تشغيل البرنامج أو جرّب المزود المجاني المدمج.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const runSmartSiteAudit = async () => {
    setAuditingSite(true);
    try {
      const [auditRes, manifestRes] = await Promise.all([
        fetch('/api/audit/full'),
        fetch('/api/download/manifest'),
      ]);
      const auditJson = auditRes.ok ? await auditRes.json() : null;
      const manifestJson = manifestRes.ok ? await manifestRes.json() : null;

      const lines: string[] = ['تقرير التشخيص الذكي للموقع وحزمة الملفات:'];
      if (auditJson) {
        lines.push(
          `• الحالة العامة: ${auditJson.ok ? 'سليم ويعمل بكفاءة' : 'توجد تنبيهات تحتاج مراجعة'} (زمن الفحص: ${auditJson.totalDurationMs} ms · الذاكرة: ${auditJson.stats?.memoryMb || 0} MB)`,
        );
        lines.push(
          `• البيانات المخزنة: ${auditJson.stats?.products ?? 0} منتج · ${auditJson.stats?.quotes ?? 0} عرض سعر · ${auditJson.stats?.posts ?? 0} منشور (عالق/فاشل: ${auditJson.stats?.failedPosts ?? 0})`,
        );
        for (const c of auditJson.checks || []) {
          lines.push(`  - ${c.ok ? '[ناجح]' : '[تنبيه]'} ${c.name}: ${c.detail}`);
        }
      } else {
        lines.push('• تعذر سحب تقرير الخادم الحالي (/api/audit/full).');
      }

      if (manifestJson) {
        lines.push(
          `• حزمة التنزيل الكاملة (ZIP): جاهزة وتشمل ${manifestJson.totalFiles} ملف (الحجم التقريبي الخام: ${manifestJson.totalMb} MB) متضمنة ملفات الرفع السحابي (Render / Railway / Netlify / Docker) ومشغلات الويندوز.`,
        );
      }

      lines.push(
        '• نصيحة سريعة: إذا أردت إصلاح أي منشورات عالقة أو اختبار المحركات افتح تبويب "التنزيل والفحص" واضغط "إصلاح وفحص تلقائي الآن".',
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `audit-${Date.now()}`,
          role: 'assistant',
          providerUsed: 'الفاحص الذكي الشامل للموقع',
          content: lines.join('\n'),
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `audit-err-${Date.now()}`,
          role: 'assistant',
          providerUsed: 'الفاحص الذكي الشامل للموقع',
          content: 'تعذر إكمال الفحص الذكي للخادم الآن، تأكد من تشغيل السيرفر على المنفذ 3000.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setAuditingSite(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 1800);
  };

  const handleSpeakReply = async (id: string, text: string) => {
    setSpeakingId(id);
    if (voiceProvider === 'browser-tts' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.slice(0, 350));
      u.lang = 'ar-IQ';
      u.onend = () => setSpeakingId('');
      window.speechSynthesis.speak(u);
      return;
    }
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.slice(0, 320),
          provider: voiceProvider === 'browser-tts' ? 'google-ar-tts' : voiceProvider,
        }),
      });
      const json = await res.json();
      if (res.ok && json.url) {
        const audio = new Audio(json.url);
        audio.onended = () => setSpeakingId('');
        await audio.play();
      } else {
        setSpeakingId('');
      }
    } catch {
      setSpeakingId('');
    }
  };

  // Calculations
  const frictionLossM = Math.round((wellDepth + surfaceLift) * 0.12 + pipeDist * 0.05);
  const totalHeadM = wellDepth + surfaceLift + frictionLossM;
  const estKw = (targetFlowLpm * totalHeadM) / (367 * 0.62 * 60);
  const recHp = Math.max(0.5, Math.ceil((estKw * 1.341) * 2) / 2);

  const motorKw = motorHp * 0.746;
  const ratedAmps =
    motorPhase === '220' ? (motorKw * 1000) / (220 * 0.85 * 0.85) : (motorKw * 1000) / (1.732 * 380 * 0.85 * 0.88);
  const cableMm2 =
    ratedAmps <= 12 && cableLen <= 50
      ? '2.5 ملم'
      : ratedAmps <= 20 && cableLen <= 75
        ? '4 ملم'
        : ratedAmps <= 32
          ? '6 ملم'
          : ratedAmps <= 48
            ? '10 ملم'
            : '16 ملم';
  const breakerAmp = Math.ceil((ratedAmps * 1.35) / 5) * 5;

  const fireHeadM = Math.round(fireFloors * 4 + 35);
  const fireBar = (fireHeadM / 10.2).toFixed(1);
  const fireGpm = fireAreaSqm > 2500 ? 500 : fireAreaSqm > 1000 ? 250 : 150;

  const pipeDiameterMm = pipeDiameterInch * 25.4;
  const pipeAreaM2 = Math.PI * Math.pow(pipeDiameterMm / 2000, 2);
  const flowM3s = pipeFlowLpm / 60000;
  const flowVelocityMs = pipeAreaM2 > 0 ? flowM3s / pipeAreaM2 : 0;
  const pipeFrictionLossM = Number(((0.025 * (pipeLengthM / (pipeDiameterMm / 1000)) * (flowVelocityMs * flowVelocityMs)) / (2 * 9.81)).toFixed(2));
  const recommendedInch = pipeFlowLpm <= 80 ? '1 – 1.25 إنج' : pipeFlowLpm <= 180 ? '1.5 – 2 إنج' : pipeFlowLpm <= 380 ? '2.5 – 3 إنج' : '4 إنج فما فوق';

  // Smart technical catalog match for TDH calculator
  const matchedCatalogProducts = products
    .filter((p) => {
      const hpNum = parseFloat(p.powerHp.replace(/[^0-9.]/g, '')) || 0;
      const headNum = parseFloat(p.maxHeadM.replace(/[^0-9.]/g, '')) || 0;
      return (hpNum >= recHp * 0.7 && hpNum <= recHp * 1.8) || (headNum >= totalHeadM * 0.85 && headNum <= totalHeadM * 1.9);
    })
    .slice(0, 3);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
      {/* Main Interactive AI Advisor Chat */}
      <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4 bg-slate-50/70 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                المستشار الذكي التفاعلي وقراءة لوحات المضخات
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                مرتبط بالمنتج النشط: <strong className="text-slate-700 dark:text-slate-200">{selectedProduct.name}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={runSmartSiteAudit}
              disabled={auditingSite}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {auditingSite ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              تشخيص ذكي للموقع والأعطال
            </button>
            <select
              value={aiProvider}
              onChange={(e) => onChangeProvider(e.target.value as AIProvider)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none"
            >
              {AI_PROVIDER_CATALOG.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id === 'ollama' ? `Ollama (${ollamaModel})` : p.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setMessages((prev) => prev.slice(0, 1))}
              title="مسح المحادثة"
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Prompts Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 dark:border-slate-800 px-4 py-2.5 bg-white dark:bg-slate-900">
          {QUICK_PROMPTS.map((q, i) => (
            <button
              key={i}
              type="button"
              onClick={() => sendMessage(q)}
              disabled={isSending}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-700 dark:hover:text-blue-400 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {q.slice(0, 40)}...
            </button>
          ))}
        </div>

        {/* Messages Thread */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 min-h-[430px] max-h-[540px] bg-slate-50/40 dark:bg-slate-950/50">
          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-start' : 'items-end'}`}>
              <div
                className={`max-w-[90%] rounded-xl px-4 py-3 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-blue-700 text-white'
                    : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-xs'
                }`}
              >
                {m.imagePreview && (
                  <img src={m.imagePreview} alt="مرفق" className="mb-2 max-h-40 rounded-lg border border-white/20 object-contain bg-white" />
                )}
                <p className="whitespace-pre-line">{m.content}</p>

                {m.role === 'assistant' && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{m.providerUsed}</span>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isSending}
                        onClick={() =>
                          sendMessage(
                            'طوّر ردك السابق وأضف تفاصيل هندسية وإقناعية أكثر للسوق العراقي مع تنسيق واضح لفيسبوك وواتساب.',
                          )
                        }
                        className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        <Wand2 className="w-3 h-3" />
                        طوّر الرد أكثر
                      </button>
                      <button
                        type="button"
                        disabled={isSending}
                        onClick={() =>
                          sendMessage(
                            'راجع وصحّح أي نقص أو أرقام تقنية في الرد السابق وأعد صياغته بشكل احترافي جاهز للنشر فوراً.',
                          )
                        }
                        className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        <Wrench className="w-3 h-3" />
                        صحّح وصِغ احترافياً
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpeakReply(m.id, m.content)}
                        className="inline-flex items-center gap-1 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                      >
                        <Volume2 className={`w-3.5 h-3.5 ${speakingId === m.id ? 'animate-pulse text-emerald-600' : ''}`} />
                        استماع
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(m.id, m.content)}
                        className="inline-flex items-center gap-1 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                      >
                        {copiedId === m.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedId === m.id ? 'تم النسخ' : 'نسخ'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendTextToPublish(m.content)}
                        className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        أرسل للنشر
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {isSending && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-blue-700 dark:text-blue-400" />
              جاري التحليل والرد عبر المحرك الذكي...
            </div>
          )}
        </div>

        {/* Chat Input Composer */}
        <div className="border-t border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-slate-900 space-y-2.5">
          {attachedImage && (
            <div className="flex items-center justify-between rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <img src={attachedImage} alt="مرفق" className="h-10 w-10 rounded object-contain bg-white" />
                <span className="font-semibold text-blue-800 dark:text-blue-300">تم إرفاق صورة للتحليل الهندسي</span>
              </div>
              <button type="button" onClick={() => setAttachedImage('')} className="text-red-600 font-semibold cursor-pointer">
                إزالة
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title="إرفاق صورة مضخة أو لوحة مواصفات (Nameplate)"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
            >
              <ImagePlus className="w-4 h-4" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="اسأل المستشار الذكي عن أي مضخة، غطاس، كابل، أو اطلب كتابة إعلان..."
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3.5 py-2.5 text-xs focus:border-blue-600 focus:outline-none"
            />

            <button
              type="button"
              disabled={isSending}
              onClick={() => sendMessage()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-60 shrink-0"
            >
              <Send className="w-4 h-4" />
              إرسال
            </button>
          </div>
        </div>
      </div>

      {/* Side Panel: 5 Industrial & Commercial Calculators */}
      <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">5 حاسبات هندسية وهيدروليكية فورية</h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            تعمل فوراً بدون إنترنت لاختيار المضخة والغطاس والأنابيب والكابلات بدقة هندسية.
          </p>
        </div>

        {/* Sub-tabs */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs">
          {[
            { id: 'tdh', label: 'الغطاس والرفع' },
            { id: 'amps', label: 'الأمبير والكابل' },
            { id: 'units', label: 'محول الوحدات' },
            { id: 'fire', label: 'منظومة الحريق' },
            { id: 'pipes', label: 'الأنابيب والضغط' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCalcMode(t.id as CalcMode)}
              className={`rounded-md py-1.5 px-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                calcMode === t.id
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {calcMode === 'tdh' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">عمق الماء بالبئر (متر)</label>
                <input
                  type="number"
                  min={0}
                  value={wellDepth}
                  onChange={(e) => setWellDepth(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">الارتفاع فوق الأرض (متر)</label>
                <input
                  type="number"
                  min={0}
                  value={surfaceLift}
                  onChange={(e) => setSurfaceLift(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">المسافة الأفقية (متر)</label>
                <input
                  type="number"
                  min={0}
                  value={pipeDist}
                  onChange={(e) => setPipeDist(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">التصريف المطلوب (لتر/دقيقة)</label>
                <input
                  type="number"
                  min={20}
                  value={targetFlowLpm}
                  onChange={(e) => setTargetFlowLpm(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono"
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-900 dark:bg-slate-950 border border-slate-800 p-4 text-white space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-400">الرفع الديناميكي الكلي (TDH):</span>
                <span className="font-mono font-bold text-sky-400">{totalHeadM} متر ({(totalHeadM / 10.2).toFixed(1)} بار)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">القدرة المقترحة للمضخة:</span>
                <span className="font-mono font-bold text-emerald-400">{recHp} HP ({(recHp * 0.746).toFixed(2)} kW)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">الكهرباء الموصى بها:</span>
                <span className="font-bold">{recHp >= 4 ? 'ثري فيز 380V' : 'سنكل 220V أو ثري فيز'}</span>
              </div>
            </div>

            {matchedCatalogProducts.length > 0 && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 space-y-2">
                <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                  موديلات مطابقة تلقائياً من كتالوج جنة الحارث:
                </p>
                <div className="space-y-1.5">
                  {matchedCatalogProducts.map((mp) => (
                    <div
                      key={mp.id}
                      className="flex items-center justify-between rounded-lg bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="font-bold text-slate-800 dark:text-slate-100 truncate">{mp.name}</span>
                      <span className="font-mono text-emerald-700 dark:text-emerald-400 shrink-0 mr-2">
                        {mp.powerHp} · {mp.maxHeadM}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                sendMessage(
                  `أريد مضخة أو غطاس بعمق بئر ${wellDepth} متر ورفع فوق الأرض ${surfaceLift} متر ومسافة ${pipeDist} متر وتصريف ${targetFlowLpm} لتر/دقيقة (النتيجة المقدرة ${totalHeadM} متر و ${recHp} حصان). ما أفضل خيار متوفر في جنة الحارث؟`,
                )
              }
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              اسأل المستشار الذكي عن أفضل موديل لهذه الحسبة
            </button>
          </div>
        )}

        {calcMode === 'amps' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">القدرة (HP)</label>
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  value={motorHp}
                  onChange={(e) => setMotorHp(Math.max(0.5, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">الفولتية</label>
                <select
                  value={motorPhase}
                  onChange={(e) => setMotorPhase(e.target.value as '220' | '380')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 font-semibold"
                >
                  <option value="220">سنكل 220V</option>
                  <option value="380">ثري فيز 380V</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">طول الكابل (م)</label>
                <input
                  type="number"
                  min={5}
                  value={cableLen}
                  onChange={(e) => setCableLen(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 font-mono"
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-900 dark:bg-slate-950 border border-slate-800 p-4 text-white space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 flex items-center gap-1"><Zap className="w-3.5 h-3.5 text-amber-400" /> الأمبير التشغيلي:</span>
                <span className="font-mono font-bold text-amber-400">{ratedAmps.toFixed(1)} أمبير</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">مقطع الكابل النحاسي المطلوب:</span>
                <span className="font-bold text-emerald-400">{cableMm2} نحاس صافي</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">القاطع الحراري / السيركت:</span>
                <span className="font-mono font-bold text-sky-400">{breakerAmp} A</span>
              </div>
            </div>
          </div>
        )}

        {calcMode === 'units' && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">الحصان (HP) ↔ الكيلوواط (kW)</label>
                <input
                  type="number"
                  step="0.5"
                  value={unitHp}
                  onChange={(e) => setUnitHp(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 font-mono"
                />
                <p className="mt-1.5 font-mono font-bold text-blue-700 dark:text-blue-400">
                  = {(unitHp * 0.7457).toFixed(2)} kW
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">الضغط (Bar) ↔ متر رفع</label>
                <input
                  type="number"
                  step="0.5"
                  value={unitBar}
                  onChange={(e) => setUnitBar(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 font-mono"
                />
                <p className="mt-1.5 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  = {(unitBar * 10.197).toFixed(1)} متر · {(unitBar * 14.5).toFixed(0)} PSI
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">التصريف (m³/h) ↔ لتر/دقيقة</label>
                <input
                  type="number"
                  value={unitM3h}
                  onChange={(e) => setUnitM3h(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 font-mono"
                />
                <p className="mt-1.5 font-mono font-bold text-blue-700 dark:text-blue-400">
                  = {Math.round(unitM3h * 16.667)} لتر/د · {(unitM3h * 4.403).toFixed(1)} GPM
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">قطر الأنبوب (إنج ↔ ملم)</label>
                <input
                  type="number"
                  step="0.5"
                  value={unitInch}
                  onChange={(e) => setUnitInch(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 font-mono"
                />
                <p className="mt-1.5 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  = {Math.round(unitInch * 25.4)} ملم (DN{Math.round(unitInch * 25)})
                </p>
              </div>
            </div>
          </div>
        )}

        {calcMode === 'fire' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">عدد طوابق البناية</label>
                <input
                  type="number"
                  min={1}
                  value={fireFloors}
                  onChange={(e) => setFireFloors(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">المساحة الإجمالية (م²)</label>
                <input
                  type="number"
                  min={100}
                  step={100}
                  value={fireAreaSqm}
                  onChange={(e) => setFireAreaSqm(Math.max(100, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div className="rounded-xl bg-slate-900 dark:bg-slate-950 border border-slate-800 p-4 text-white space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-400 flex items-center gap-1"><Flame className="w-3.5 h-3.5 text-red-400" /> تصريف المنظومة المقترح:</span>
                <span className="font-mono font-bold text-amber-400">{fireGpm} GPM</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">الضغط المطلوب:</span>
                <span className="font-mono font-bold text-emerald-400">{fireBar} بار ({fireHeadM} متر)</span>
              </div>
              <p className="text-[11px] text-slate-300 pt-1 border-t border-slate-800">
                المكونات: مضخة كهربائية رئيسية + مضخة ديزل احتياطية + مضخة جوكي عمودية + لوحة تحكم أوتوماتيك UL/FM.
              </p>
            </div>
          </div>
        )}

        {calcMode === 'pipes' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">التصريف (لتر/د)</label>
                <input
                  type="number"
                  min={10}
                  value={pipeFlowLpm}
                  onChange={(e) => setPipeFlowLpm(Math.max(10, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">قطر الأنبوب (إنج)</label>
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  value={pipeDiameterInch}
                  onChange={(e) => setPipeDiameterInch(Math.max(0.5, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">طول الخط (م)</label>
                <input
                  type="number"
                  min={1}
                  value={pipeLengthM}
                  onChange={(e) => setPipeLengthM(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 font-mono"
                />
              </div>
            </div>
            <div className="rounded-xl bg-slate-900 dark:bg-slate-950 border border-slate-800 p-4 text-white space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-400 flex items-center gap-1"><Gauge className="w-3.5 h-3.5 text-sky-400" /> سرعة جريان الماء:</span>
                <span className={`font-mono font-bold ${flowVelocityMs > 2.5 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {flowVelocityMs.toFixed(2)} م/ثانية
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">خسائر الاحتكاك المقدرة:</span>
                <span className="font-mono font-bold text-sky-400">{pipeFrictionLossM} متر ({(pipeFrictionLossM / 10.2).toFixed(2)} بار)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">القطر الهندسي الأمثل للتصريف:</span>
                <span className="font-bold text-emerald-400">{recommendedInch}</span>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
          <span>تواصل مع مزودين خارجيين أو بحث الويب الحي من تبويب المزودون</span>
          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
        </div>
      </div>
    </div>
  );
};
