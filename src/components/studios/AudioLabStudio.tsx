import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  RefreshCw,
  Volume2,
  Wand2,
} from 'lucide-react';
import type { VoiceProvider } from '../../types.ts';

interface AudioLabStudioProps {
  voiceProvider: VoiceProvider;
  onChangeVoiceProvider: (v: VoiceProvider) => void;
  isEn: boolean;
}

interface MediaAudioFile {
  filename: string;
  url: string;
  sizeBytes?: number;
  createdAt?: string;
}

export const AudioLabStudio: React.FC<AudioLabStudioProps> = ({
  voiceProvider,
  onChangeVoiceProvider,
  isEn,
}) => {
  const [text, setText] = useState(() => {
    try {
      const pending = localStorage.getItem('nexus_pending_tts');
      if (pending) {
        localStorage.removeItem('nexus_pending_tts');
        return pending;
      }
    } catch {
      // ignore
    }
    return '';
  });
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [activeAudioUrl, setActiveAudioUrl] = useState('');
  const [activeLabel, setActiveLabel] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [savedAudio, setSavedAudio] = useState<MediaAudioFile[]>([]);
  const [loadingLib, setLoadingLib] = useState(false);

  // Speech-to-Text state
  const [sttLang, setSttLang] = useState<'ar-IQ' | 'ar-SA' | 'en-US'>('ar-IQ');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Audio playback + waveform canvas
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const rafRef = useRef<number>(0);

  const loadAudioLibrary = useCallback(async () => {
    setLoadingLib(true);
    try {
      const res = await fetch('/api/media/list');
      if (!res.ok) return;
      const data = await res.json();
      const files: MediaAudioFile[] = (data.files || []).filter((f: any) =>
        /\.(mp3|wav|ogg|m4a|webm)$/i.test(String(f.filename || f.name || '')),
      ).map((f: any) => ({
        filename: f.filename || f.name,
        url: f.url,
        sizeBytes: f.sizeBytes ?? f.size,
        createdAt: f.createdAt || f.mtime,
      }));
      setSavedAudio(files);
    } catch {
      // ignore offline
    } finally {
      setLoadingLib(false);
    }
  }, []);

  useEffect(() => {
    loadAudioLibrary();
  }, [loadAudioLibrary]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
      audioRef.current.volume = volume;
    }
  }, [rate, volume]);

  const drawWaveform = useCallback(() => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle baseline grid
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    if (analyser && isPlaying) {
      const buf = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(buf);
      const barCount = Math.min(72, buf.length);
      const barW = w / barCount;
      for (let i = 0; i < barCount; i++) {
        const val = buf[i] / 255;
        const barH = Math.max(4, val * (h - 24));
        const x = i * barW;
        const y = (h - barH) / 2;
        const grad = ctx.createLinearGradient(0, y, 0, y + barH);
        grad.addColorStop(0, '#22d3ee');
        grad.addColorStop(0.5, '#3b82f6');
        grad.addColorStop(1, '#8b5cf6');
        ctx.fillStyle = grad;
        ctx.fillRect(x + 2, y, Math.max(2, barW - 4), barH);
      }
      rafRef.current = requestAnimationFrame(drawWaveform);
    } else {
      // Quiet idle bars
      const barCount = 56;
      const barW = w / barCount;
      ctx.fillStyle = 'rgba(59,130,246,0.28)';
      for (let i = 0; i < barCount; i++) {
        ctx.fillRect(i * barW + 3, h / 2 - 2, Math.max(2, barW - 6), 4);
      }
    }
  }, [isPlaying]);

  useEffect(() => {
    drawWaveform();
    return () => cancelAnimationFrame(rafRef.current);
  }, [drawWaveform]);

  const ensureAnalyser = () => {
    const el = audioRef.current;
    if (!el || sourceNodeRef.current) return;
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new Ctx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      const src = ctx.createMediaElementSource(el);
      src.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      sourceNodeRef.current = src;
    } catch {
      // Fallback: play without visualization if CORS/WebAudio restricted
    }
  };

  const handleGenerateTts = async () => {
    const clean = text.trim();
    if (!clean) {
      setErrorMsg(isEn ? 'Enter script text first.' : 'اكتب نص التعليق الصوتي أولاً.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean, provider: voiceProvider }),
      });
      const data = await res.json();
      const url = data.url || data.audioUrl;
      if (!res.ok || !url) {
        throw new Error(data.error || 'فشل توليد الصوت');
      }
      setActiveAudioUrl(url);
      setActiveLabel(data.providerUsed || voiceProvider);
      setStatusMsg(isEn ? 'Voiceover generated and saved.' : `تم توليد وحفظ الصوت بنجاح (${data.providerUsed || 'TTS'})`);
      await loadAudioLibrary();
    } catch (e: any) {
      setErrorMsg(e?.message || 'تعذر توليد الصوت حالياً.');
    } finally {
      setBusy(false);
    }
  };

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el || !activeAudioUrl) return;
    ensureAnalyser();
    if (audioCtxRef.current?.state === 'suspended') {
      await audioCtxRef.current.resume().catch(() => {});
    }
    if (el.paused) {
      await el.play().catch(() => {});
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const toggleStt = () => {
    if (listening) {
      recognitionRef.current?.stop?.();
      setListening(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setErrorMsg(isEn ? 'Speech recognition not supported in this browser.' : 'المتصفح الحالي لا يدعم تحويل الكلام لنص — استخدم Chrome أو Edge.');
      return;
    }
    const rec = new SR();
    rec.lang = sttLang;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (evt: any) => {
      let chunk = '';
      for (let i = evt.resultIndex; i < evt.results.length; i++) {
        chunk += evt.results[i][0]?.transcript || '';
      }
      if (chunk.trim()) {
        setText((prev) => (prev ? `${prev} ${chunk.trim()}` : chunk.trim()));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
    setErrorMsg('');
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left: Voice Controls */}
      <div className="xl:col-span-4 space-y-4">
        <div className="studio-card p-4 space-y-3.5">
          <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
            <Volume2 className="h-4 w-4 text-cyan-400" />
            <span>{isEn ? 'Voice Synthesis Controls' : 'إعدادات توليد الصوت'}</span>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              {isEn ? 'Voice Provider' : 'محرك الصوت'}
            </span>
            <select
              value={voiceProvider}
              onChange={(e) => onChangeVoiceProvider(e.target.value as VoiceProvider)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="google-ar-tts">Google Translate Arabic TTS (مجاني ومجرب)</option>
              <option value="pollinations-tts-alloy">Pollinations Alloy Voice</option>
              <option value="browser-speech">Browser Native Speech</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              {isEn ? 'Dictation Language (STT)' : 'لغة الإملاء الصوتي (الميكروفون)'}
            </span>
            <select
              value={sttLang}
              onChange={(e) => setSttLang(e.target.value as any)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="ar-IQ">العربية — العراقية (ar-IQ)</option>
              <option value="ar-SA">العربية — الفصحى (ar-SA)</option>
              <option value="en-US">English (US)</option>
            </select>
          </label>

          <div className="space-y-2 pt-1">
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{isEn ? 'Playback Speed' : 'سرعة التشغيل'}</span>
              <span className="font-mono tabular-nums text-cyan-400">{rate.toFixed(2)}x</span>
            </div>
            <input type="range" min="0.7" max="1.5" step="0.05" value={rate} onChange={(e) => setRate(Number(e.target.value))} className="w-full accent-blue-500" />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{isEn ? 'Volume' : 'مستوى الصوت'}</span>
              <span className="font-mono tabular-nums text-cyan-400">{Math.round(volume * 100)}%</span>
            </div>
            <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="w-full accent-violet-500" />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={handleGenerateTts}
              disabled={busy}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl titan-btn-primary py-2.5 text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {isEn ? 'Generate Voice' : 'توليد الصوت'}
            </button>
            <button
              type="button"
              onClick={toggleStt}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold border transition-colors cursor-pointer ${
                listening
                  ? 'border-rose-500/60 bg-rose-500/20 text-rose-300'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#10131d] text-slate-700 dark:text-slate-200 hover:border-cyan-500/50'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {listening ? (isEn ? 'Stop' : 'إيقاف') : (isEn ? 'Dictate' : 'إملاء')}
            </button>
          </div>

          {statusMsg && <p className="text-xs font-semibold text-emerald-500">{statusMsg}</p>}
          {errorMsg && <p className="text-xs font-semibold text-rose-400">{errorMsg}</p>}
        </div>
      </div>

      {/* Center: Waveform Monitor & Script Input */}
      <div className="xl:col-span-5 space-y-4">
        <div className="studio-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {isEn ? 'Live Waveform Monitor' : 'مراقب الموجة الصوتية (Waveform)'}
            </span>
            <span className="font-mono text-[11px] text-slate-400 truncate max-w-[180px]">
              {activeLabel || (isEn ? 'No track loaded' : 'لم يُحمّل ملف بعد')}
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-3">
            <canvas ref={canvasRef} width={640} height={130} className="w-full h-[130px] block" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!activeAudioUrl}
              onClick={togglePlay}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-40 cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? (isEn ? 'Pause' : 'إيقاف مؤقت') : (isEn ? 'Play' : 'تشغيل')}
            </button>
            {activeAudioUrl && (
              <a
                href={activeAudioUrl}
                download
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500/40"
              >
                <Download className="h-3.5 w-3.5" />
                {isEn ? 'Download Audio' : 'تحميل الملف'}
              </a>
            )}
            <audio
              ref={audioRef}
              src={activeAudioUrl || undefined}
              crossOrigin="anonymous"
              onEnded={() => setIsPlaying(false)}
              onPause={() => setIsPlaying(false)}
              onPlay={() => setIsPlaying(true)}
              className="hidden"
            />
          </div>
        </div>

        <div className="studio-card p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              {isEn ? 'Voiceover Script' : 'نص التعليق الصوتي'}
            </span>
            <span className="font-mono tabular-nums text-slate-400">{text.length}</span>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            placeholder={
              isEn
                ? 'Type or dictate your voiceover script here...'
                : 'اكتب نص الإعلان أو التعليق الصوتي هنا، أو اضغط زر «إملاء» للتحدث بالميكروفون...'
            }
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080a10] p-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 outline-none resize-none"
          />
        </div>
      </div>

      {/* Right: Real Saved Audio Library */}
      <div className="xl:col-span-3">
        <div className="studio-card p-4 space-y-3 h-full flex flex-col">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {isEn ? 'Saved Audio Assets' : 'التسجيلات المحفوظة'}
            </span>
            <button
              type="button"
              onClick={loadAudioLibrary}
              disabled={loadingLib}
              aria-label="Refresh audio library"
              className="text-slate-400 hover:text-blue-500 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingLib ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex-1 max-h-[380px] overflow-y-auto space-y-1.5">
            {savedAudio.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {isEn ? 'No saved audio yet. Generate your first voiceover.' : 'لا توجد ملفات صوتية بعد. ولّد أول تعليق صوتي.'}
              </p>
            ) : (
              savedAudio.map((f) => (
                <button
                  key={f.filename}
                  type="button"
                  onClick={() => {
                    setActiveAudioUrl(f.url);
                    setActiveLabel(f.filename);
                    setIsPlaying(false);
                  }}
                  className={`w-full rounded-lg border p-2.5 text-start transition-colors cursor-pointer ${
                    activeAudioUrl === f.url
                      ? 'border-blue-500/50 bg-blue-500/12 text-blue-600 dark:text-cyan-300'
                      : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0e111a] text-slate-700 dark:text-slate-300 hover:border-blue-500/30'
                  }`}
                >
                  <div className="truncate font-mono text-[11px] font-semibold">{f.filename}</div>
                  {f.sizeBytes ? (
                    <div className="text-[10.5px] text-slate-400 tabular-nums">
                      {Math.max(1, Math.round(f.sizeBytes / 1024))} KB
                    </div>
                  ) : null}
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
