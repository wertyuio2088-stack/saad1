import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Radio, Square, Volume2, VolumeX } from 'lucide-react';
import type { NavTabId } from '../data/siteHelp.ts';

export interface NexusToolMatch {
  tab: NavTabId;
  toolName: string;
  replyAr: string;
}

/** Real deterministic tool-calling matcher for Iraqi Arabic, Standard Arabic & English voice/text commands */
export function parseNexusToolCommand(raw: string): NexusToolMatch | null {
  const q = raw.toLowerCase().trim();
  const rules: Array<{ keys: string[]; tab: NavTabId; toolName: string; replyAr: string }> = [
    {
      keys: ['سويلي فيديو', 'اعمل فيديو', 'فيديو إعلان', 'فيديو اعلان', 'استوديو الفيديو', 'افتح الفيديو', 'open video studio', 'create video'],
      tab: 'studiovideo',
      toolName: 'open_video_studio',
      replyAr: 'تمام، فتحتلك استوديو الفيديو حتى تبدأ إنتاج الإعلان فوراً.',
    },
    {
      keys: ['مونتاج', 'خط زمني', 'قص الفيديو', 'تحرير الفيديو', 'editor', 'timeline', 'montage'],
      tab: 'video',
      toolName: 'open_montage_editor',
      replyAr: 'فتحتلك محرر المونتاج الاحترافي بخط الزمن.',
    },
    {
      keys: ['عرض سعر', 'عروض الأسعار', 'عروض الاسعار', 'فاتورة', 'open quotes', 'create quote'],
      tab: 'quotes',
      toolName: 'open_quote_builder',
      replyAr: 'فتحتلك منظومة عروض الأسعار والقوالب الجاهزة.',
    },
    {
      keys: ['مكتبة الوسائط', 'الأصول', 'الاصول', 'الملفات المحفوظة', 'asset library', 'open assets'],
      tab: 'assets',
      toolName: 'open_asset_library',
      replyAr: 'فتحتلك مكتبة الوسائط والملفات الفعلية.',
    },
    {
      keys: ['الفلو', 'الأتمتة', 'الاتمتة', 'سير العمل', 'workflow', 'flow builder', 'automation'],
      tab: 'flow',
      toolName: 'open_flow_builder',
      replyAr: 'فتحتلك محرر الأتمتة المرئية NEXUS Flow Builder.',
    },
    {
      keys: ['المشاريع', 'مشاريعي', 'المشاريع الأخيرة', 'مشاريع اخيرة', 'open projects', 'recent projects'],
      tab: 'projects',
      toolName: 'open_project_manager',
      replyAr: 'فتحتلك مدير المشاريع الدائم والنسخ المحفوظة.',
    },
    {
      keys: ['استوديو الصور', 'ولدلي صورة', 'صورة منتج', 'خلفية بيضاء', 'image studio', 'remove background'],
      tab: 'studio',
      toolName: 'open_image_studio',
      replyAr: 'فتحتلك استوديو الصور وإزالة الخلفية.',
    },
    {
      keys: ['مصنع الإعلانات', 'مصنع الاعلانات', 'سيناريو', 'بوست', 'سكريبت', 'ad factory', 'script'],
      tab: 'idea',
      toolName: 'open_ad_factory',
      replyAr: 'فتحتلك مصنع الإعلانات وكتابة السيناريو.',
    },
    {
      keys: ['افحص النظام', 'فحص النظام', 'مشخص', 'تشخيص', 'افحص المزودين', 'diagnostics', 'system check'],
      tab: 'doctor',
      toolName: 'run_system_diagnostics',
      replyAr: 'فتحتلك فحص النظام وتشخيص الأداء والمزودين.',
    },
    {
      keys: ['النشر', 'انشر', 'جدولة', 'فيسبوك', 'تيك توك', 'publish', 'schedule'],
      tab: 'publish',
      toolName: 'open_social_publisher',
      replyAr: 'فتحتلك مركز النشر والجدولة.',
    },
    {
      keys: ['الكتالوج', 'المنتجات', 'المضخات', 'open catalog'],
      tab: 'catalog',
      toolName: 'open_catalog',
      replyAr: 'فتحتلك كتالوج المنتجات والمضخات.',
    },
    {
      keys: ['المزودين', 'مزودون', 'بدون مفتاح', 'مفاتيح', 'ollama', 'providers'],
      tab: 'ai',
      toolName: 'open_ai_providers',
      replyAr: 'فتحتلك مركز مزودات الذكاء الاصطناعي والاختبار الحي.',
    },
    {
      keys: ['ملفات التشغيل', 'ويندوز', 'نسخة احتياطية', 'run guide', 'windows'],
      tab: 'windows',
      toolName: 'open_windows_guide',
      replyAr: 'فتحتلك ملفات تشغيل ويندوز والدليل العربي الكامل.',
    },
  ];
  for (const r of rules) {
    if (r.keys.some((k) => q.includes(k))) {
      return { tab: r.tab, toolName: r.toolName, replyAr: r.replyAr };
    }
  }
  return null;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
  resultIndex: number;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
}

interface NexusVoiceCoreProps {
  busy: boolean;
  lastAssistantText?: string;
  onTranscriptCommand: (text: string) => void;
  onNavigate?: (tab: NavTabId) => void;
}

export const NexusVoiceCore: React.FC<NexusVoiceCoreProps> = ({
  busy,
  lastAssistantText,
  onTranscriptCommand,
  onNavigate,
}) => {
  const [recognitionLang, setRecognitionLang] = useState<'ar-IQ' | 'ar-SA' | 'en-US'>('ar-IQ');
  const [handsFree, setHandsFree] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [rate, setRate] = useState(1.0);
  const [volume, setVolume] = useState(0.95);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [lastToolExecuted, setLastToolExecuted] = useState<string>('');

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const spokenRef = useRef<string>('');

  const speechRecCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
          (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as
          | (new () => SpeechRecognitionLike)
          | undefined
      : undefined;

  const sttSupported = Boolean(speechRecCtor);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || [];
      setVoices(list);
      if (!selectedVoiceUri && list.length > 0) {
        const arVoice = list.find((v) => v.lang.toLowerCase().startsWith('ar')) || list[0];
        setSelectedVoiceUri(arVoice.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [ttsSupported, selectedVoiceUri]);

  const speakText = (text: string) => {
    if (!ttsSupported || !text.trim()) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.slice(0, 600));
      const voice = voices.find((v) => v.voiceURI === selectedVoiceUri);
      if (voice) utter.voice = voice;
      utter.lang = voice?.lang || recognitionLang;
      utter.rate = rate;
      utter.volume = volume;
      utter.onstart = () => setSpeaking(true);
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeaking(false);
    }
  };

  const stopSpeaking = () => {
    if (!ttsSupported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  useEffect(() => {
    if (autoSpeak && lastAssistantText && lastAssistantText !== spokenRef.current) {
      spokenRef.current = lastAssistantText;
      speakText(lastAssistantText);
    }
  }, [autoSpeak, lastAssistantText]);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.abort();
      } catch {
        // ignore
      }
    };
  }, []);

  const startListening = () => {
    if (!speechRecCtor) {
      setVoiceError('التعرف الصوتي غير مدعوم بهذا المتصفح (استخدم Chrome أو Edge).');
      return;
    }
    setVoiceError('');
    try {
      const rec = new speechRecCtor();
      rec.lang = recognitionLang;
      rec.continuous = handsFree;
      rec.interimResults = true;
      rec.onstart = () => setListening(true);
      rec.onend = () => setListening(false);
      rec.onerror = (e) => {
        setListening(false);
        if (e?.error === 'not-allowed') setVoiceError('تم رفض صلاحية الميكروفون من المتصفح.');
        else if (e?.error && e.error !== 'no-speech' && e.error !== 'aborted') {
          setVoiceError(`خطأ الميكروفون: ${e.error}`);
        }
      };
      rec.onresult = (event) => {
        let interim = '';
        let finalChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const item = event.results[i];
          const tr = item?.[0]?.transcript || '';
          if (item?.isFinal) finalChunk += `${tr} `;
          else interim += tr;
        }
        setInterimText(interim.trim());
        const cleaned = finalChunk.trim();
        if (cleaned) {
          setInterimText('');
          const match = parseNexusToolCommand(cleaned);
          if (match && onNavigate) {
            setLastToolExecuted(`${match.toolName} → ${match.replyAr}`);
            if (autoSpeak) speakText(match.replyAr);
            onNavigate(match.tab);
          } else {
            onTranscriptCommand(cleaned);
          }
        }
      };
      recRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      setVoiceError('تعذر تشغيل الميكروفون — تحقق من إذن المتصفح.');
    }
  };

  const stopListening = () => {
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  };

  const statusLabel = listening ? 'أسمعك الآن...' : busy ? 'أفكر...' : speaking ? 'أتكلم...' : 'جاهز للأوامر الصوتية';
  const statusColor = listening
    ? 'text-cyan-400 border-cyan-500/40 bg-cyan-500/10'
    : busy
      ? 'text-violet-400 border-violet-500/40 bg-violet-500/10'
      : speaking
        ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
        : 'text-slate-400 border-slate-700/80 bg-slate-900/60';

  return (
    <div className="rounded-xl border border-cyan-500/20 bg-slate-950/70 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={listening ? stopListening : startListening}
            disabled={!sttSupported}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer disabled:opacity-40 ${
              listening
                ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-[0_0_16px_rgba(244,63,94,0.45)]'
                : 'bg-cyan-600 hover:bg-cyan-500 text-white'
            }`}
          >
            {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {listening ? 'إيقاف المايك' : 'أمر صوتي'}
          </button>

          <span className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${statusColor}`}>
            {/* Real state waveform */}
            <span className="inline-flex items-end gap-0.5 h-3">
              {[0.4, 0.9, 0.6, 1, 0.5].map((h, idx) => (
                <span
                  key={idx}
                  className={`w-0.5 rounded-full bg-current transition-all ${
                    listening || speaking || busy ? 'animate-pulse' : 'opacity-40'
                  }`}
                  style={{ height: `${Math.round((listening || speaking ? h : 0.35) * 12)}px` }}
                />
              ))}
            </span>
            {statusLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <select
            value={recognitionLang}
            onChange={(e) => setRecognitionLang(e.target.value as 'ar-IQ' | 'ar-SA' | 'en-US')}
            aria-label="لغة التعرف الصوتي"
            className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 focus:outline-none"
          >
            <option value="ar-IQ">عراقي (ar-IQ)</option>
            <option value="ar-SA">فصحى (ar-SA)</option>
            <option value="en-US">English (en-US)</option>
          </select>

          <button
            type="button"
            onClick={() => setHandsFree((h) => !h)}
            title="وضع الاستماع المستمر Hands-Free"
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-bold cursor-pointer ${
              handsFree
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            <Radio className="w-3 h-3" /> مستمر
          </button>

          <button
            type="button"
            onClick={() => setAutoSpeak((v) => !v)}
            title="نطق ردود المساعد تلقائياً"
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-bold cursor-pointer ${
              autoSpeak
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            {autoSpeak ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
            نطق تلقائي
          </button>

          {speaking && (
            <button
              type="button"
              onClick={stopSpeaking}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 hover:bg-amber-700 px-2 py-1 font-bold text-white cursor-pointer"
            >
              <Square className="w-3 h-3" /> إيقاف
            </button>
          )}
        </div>
      </div>

      {/* Voice tuning bar */}
      {ttsSupported && (
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-400 pt-1 border-t border-slate-800/80">
          <select
            value={selectedVoiceUri}
            onChange={(e) => setSelectedVoiceUri(e.target.value)}
            className="max-w-[180px] rounded border border-slate-800 bg-slate-900 px-2 py-0.5 text-slate-200 focus:outline-none"
          >
            {voices.length === 0 ? <option value="">الصوت الافتراضي للمتصفح</option> : null}
            {voices.slice(0, 25).map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5">
            السرعة {rate.toFixed(1)}x
            <input
              type="range"
              min={0.7}
              max={1.5}
              step={0.1}
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              className="w-16 accent-cyan-500"
            />
          </label>
          <label className="flex items-center gap-1.5">
            الصوت {Math.round(volume * 100)}%
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-16 accent-cyan-500"
            />
          </label>
        </div>
      )}

      {interimText && (
        <div className="rounded-lg bg-cyan-500/10 border border-cyan-500/25 px-2.5 py-1.5 text-[11px] text-cyan-200">
          “{interimText}”
        </div>
      )}

      {lastToolExecuted && (
        <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1.5 text-[11px] text-emerald-300 font-semibold">
          تم تنفيذ أداة حقيقية: <span className="font-mono text-[10px]">{lastToolExecuted}</span>
        </div>
      )}

      {voiceError && (
        <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-2.5 py-1.5 text-[11px] text-rose-300">
          {voiceError}
        </div>
      )}
    </div>
  );
};
