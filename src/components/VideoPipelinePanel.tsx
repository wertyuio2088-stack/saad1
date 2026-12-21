import React, { useRef, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  ChevronDown,
  Circle,
  Clapperboard,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  Mic,
  RefreshCw,
  Send,
  Square,
  Upload,
  Wand2,
  XCircle,
} from 'lucide-react';
import type { IdeaFactoryResult, IdeaSceneItem, VoiceProvider } from '../types.ts';
import {
  renderIdeaToFullVideo,
  type IdeaAudioMode,
  type IdeaVideoQuality,
  type IdeaVideoRatio,
  type IdeaVideoStyle,
  type IdeaVideoTheme,
} from '../utils/ideaVideoRenderer.ts';

interface Props {
  result: IdeaFactoryResult;
  voiceProvider: VoiceProvider;
  onSendToPublish: (videoUrl?: string) => void;
  /** صور المنتجات الحقيقية (للقوالب): تُستعمل بدل توليد صور بالذكاء */
  presetImages?: string[];
}

type StepState = 'idle' | 'running' | 'done' | 'error' | 'skipped';

interface SceneImage {
  label: string;
  prompt: string;
  url?: string;
  loading?: boolean;
  failed?: boolean;
  custom?: boolean;
}

const STYLES: Array<{ id: string; label: string; suffix: string }> = [
  { id: 'real', label: 'واقعي تجاري', suffix: 'photorealistic commercial photography, studio lighting, sharp focus, 8k' },
  { id: 'cinema', label: 'سينمائي', suffix: 'cinematic lighting, dramatic shadows, shallow depth of field, film grade' },
  { id: 'cartoon', label: 'كرتوني 3D', suffix: 'pixar style 3d cartoon render, vibrant colors, clean background' },
  { id: 'vector', label: 'رسم مسطح', suffix: 'flat vector illustration, bold colors, minimal, modern infographic style' },
];

const THEMES: Array<{ id: IdeaVideoTheme; label: string }> = [
  { id: 'royal-blue', label: 'أزرق ملكي' },
  { id: 'emerald-gold', label: 'أخضر وذهبي' },
  { id: 'obsidian-vip', label: 'أسود VIP' },
  { id: 'crimson-fire', label: 'أحمر ناري' },
  { id: 'clean-white', label: 'أبيض نظيف' },
  { id: 'titanium-cyan', label: 'تيتانيوم' },
  { id: 'desert-amber', label: 'كهرماني' },
];

function sizeFor(ratio: IdeaVideoRatio): { width: number; height: number } {
  if (ratio === '9:16') return { width: 720, height: 1280 };
  if (ratio === '16:9') return { width: 1280, height: 720 };
  return { width: 1024, height: 1024 };
}

const selectCls =
  'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100';

const StepIcon: React.FC<{ s: StepState }> = ({ s }) => {
  if (s === 'running') return <Loader2 className="w-4 h-4 animate-spin text-blue-600" />;
  if (s === 'done') return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
  if (s === 'error') return <XCircle className="w-4 h-4 text-rose-600" />;
  if (s === 'skipped') return <Circle className="w-4 h-4 text-slate-300" />;
  return <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600" />;
};

export const VideoPipelinePanel: React.FC<Props> = ({ result, voiceProvider, onSendToPublish, presetImages }) => {
  const [ratio, setRatio] = useState<IdeaVideoRatio>('9:16');
  const [quality, setQuality] = useState<IdeaVideoQuality>('1080p');
  const [theme, setTheme] = useState<IdeaVideoTheme>('royal-blue');
  const [styleId, setStyleId] = useState('real');
  const [audioMode, setAudioMode] = useState<IdeaAudioMode>('auto');
  const [withVoice, setWithVoice] = useState(true);
  const [vstyle, setVstyle] = useState<IdeaVideoStyle>('cinematic');
  const hasPreset = Boolean(presetImages && presetImages.length);
  const [imgSource, setImgSource] = useState<'real' | 'ai'>(hasPreset ? 'real' : 'ai');

  const [images, setImages] = useState<SceneImage[]>([]);
  const [steps, setSteps] = useState<{ images: StepState; voice: StepState; render: StepState }>({
    images: 'idle',
    voice: 'idle',
    render: 'idle',
  });
  const [progress, setProgress] = useState(0);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const [voiceUrl, setVoiceUrl] = useState('');
  const [videos, setVideos] = useState<Array<{ ratio: IdeaVideoRatio; blob: string; mp4?: string; thumb?: string; meta: string; server?: string; note?: string }>>([]);
  const [exportAll, setExportAll] = useState(false);
  const [scenes, setScenes] = useState<IdeaSceneItem[]>(result.videoScenes);
  const [hook, setHook] = useState(result.videoHook);
  const [cta, setCta] = useState(result.videoCta);
  const [editorOpen, setEditorOpen] = useState(false);
  const [goal, setGoal] = useState<'sell' | 'offer' | 'educate' | 'trust'>('sell');
  const [directing, setDirecting] = useState(false);
  const [directorMsg, setDirectorMsg] = useState('');
  const [clips, setClips] = useState<Record<number, { status: 'running' | 'done' | 'error'; url?: string; msg?: string }>>({});
  const [extOpen, setExtOpen] = useState(false);
  const cancelRef = useRef(false);

  const style = STYLES.find((s) => s.id === styleId) || STYLES[0];
  const effResult: IdeaFactoryResult = { ...result, videoHook: hook, videoCta: cta, videoScenes: scenes };

  const buildPlan = (): SceneImage[] => {
    if (imgSource === 'real' && presetImages && presetImages.length) {
      return presetImages.map((u, i) => ({ label: presetImages.length === 1 ? 'صورة المنتج' : `صورة ${i + 1}`, prompt: '', url: u, custom: true }));
    }
    const prod = effResult.suggestedProduct.name;
    const base = `${effResult.imagePrompt}`;
    const plan: SceneImage[] = [
      { label: 'الافتتاحية', prompt: `${base}. Hero shot of ${prod}. ${style.suffix}. no text, no watermark` },
    ];
    effResult.videoScenes.slice(0, 5).forEach((s) => {
      plan.push({
        label: `مشهد ${s.sceneNumber}`,
        prompt: `${s.visualDirection}. Subject: ${prod}. ${style.suffix}. no text, no watermark, no logo`,
      });
    });
    return plan;
  };

  const genImage = async (prompt: string): Promise<string | null> => {
    const { width, height } = sizeFor(ratio);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch('/api/ai/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt, style: style.suffix, model: 'flux', width, height }),
        });
        const j = await res.json();
        if (res.ok && j.url) return j.url as string;
      } catch {
        // retry
      }
    }
    return null;
  };

  const regenerateOne = async (idx: number) => {
    setImages((p) => p.map((im, i) => (i === idx ? { ...im, loading: true, failed: false } : im)));
    const url = await genImage(images[idx].prompt);
    setImages((p) => p.map((im, i) => (i === idx ? { ...im, loading: false, failed: !url, url: url || im.url, custom: false } : im)));
  };

  const uploadOne = (idx: number, file?: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      if (url) setImages((p) => p.map((im, i) => (i === idx ? { ...im, url, failed: false, custom: true } : im)));
    };
    reader.readAsDataURL(file);
  };

  const updateScene = (i: number, patch: Partial<IdeaSceneItem>) => {
    setScenes((p) => p.map((sc, idx) => (idx === i ? { ...sc, ...patch } : sc)));
    setImages([]); // الصور تُبنى من السيناريو، لازم تتجدد
    setVoiceUrl('');
  };

  const runDirector = async () => {
    setDirecting(true);
    setDirectorMsg('');
    try {
      const res = await fetch('/api/ai/video-director', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: result.ideaInput,
          product: result.suggestedProduct.name,
          goal,
          count: 5,
          scenes,
        }),
      });
      const j = await res.json();
      if (j.ok && Array.isArray(j.scenes)) {
        setScenes(j.scenes as IdeaSceneItem[]);
        if (j.hook) setHook(j.hook);
        if (j.cta) setCta(j.cta);
        setImages([]);
        setVoiceUrl('');
        setVideos([]);
        setClips({});
        setDirectorMsg(`تم تحسين السيناريو عبر ${j.providerUsed || 'الذكاء'} — راجعه من «تعديل السيناريو».`);
        setEditorOpen(true);
      } else {
        setDirectorMsg(j.error || 'تعذر تحسين السيناريو.');
      }
    } catch {
      setDirectorMsg('تعذر الاتصال بالخادم.');
    } finally {
      setDirecting(false);
    }
  };

  const makeClip = async (i: number) => {
    setClips((p) => ({ ...p, [i]: { status: 'running', msg: 'يرسل الطلب...' } }));
    try {
      const prompt = `${scenes[i].visualDirection}. ${style.suffix}. smooth camera motion, no text`;
      const res = await fetch('/api/ai/motion-clip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const j = await res.json();
      if (!res.ok || !j.taskId) {
        setClips((p) => ({ ...p, [i]: { status: 'error', msg: j.error || 'فشل الطلب' } }));
        return;
      }
      for (let n = 0; n < 40; n++) {
        await new Promise((r) => setTimeout(r, 6000));
        const pr = await fetch(`/api/ai/motion-clip/${encodeURIComponent(j.taskId)}`);
        const pj = await pr.json();
        if (pj.status === 'SUCCESS' && pj.url) {
          setClips((p) => ({ ...p, [i]: { status: 'done', url: pj.url } }));
          return;
        }
        if (pj.status === 'FAIL' || pj.ok === false) {
          setClips((p) => ({ ...p, [i]: { status: 'error', msg: pj.error || 'فشل التوليد' } }));
          return;
        }
        setClips((p) => ({ ...p, [i]: { status: 'running', msg: `قيد التوليد... (${(n + 1) * 6}ث)` } }));
      }
      setClips((p) => ({ ...p, [i]: { status: 'error', msg: 'انتهت المهلة، جرب لاحقاً.' } }));
    } catch {
      setClips((p) => ({ ...p, [i]: { status: 'error', msg: 'تعذر الاتصال بالخادم.' } }));
    }
  };

  const stop = () => {
    cancelRef.current = true;
    setNote('جاري الإيقاف بعد الخطوة الحالية...');
  };

  const run = async () => {
    cancelRef.current = false;
    setRunning(true);
    setError('');
    setVideos([]);
    setProgress(0);
    setNote('');
    setSteps({ images: 'running', voice: 'idle', render: 'idle' });

    try {
      // 1) صور المشاهد (نحتفظ بما رفعه المستخدم أو ولّده سابقاً)
      const plan = images.length ? images : buildPlan();
      setImages(plan);
      const working = [...plan];
      for (let i = 0; i < working.length; i++) {
        if (cancelRef.current) throw new Error('cancelled');
        if (working[i].url && (working[i].custom || !working[i].failed)) continue;
        setNote(`رسم صورة ${working[i].label} (${i + 1}/${working.length})`);
        working[i] = { ...working[i], loading: true };
        setImages([...working]);
        const url = await genImage(working[i].prompt);
        working[i] = { ...working[i], loading: false, url: url || undefined, failed: !url };
        setImages([...working]);
      }
      const okImages = working.filter((w) => w.url).map((w) => w.url as string);
      if (okImages.length === 0) {
        setSteps((s) => ({ ...s, images: 'error' }));
        setNote('تعذر توليد أي صورة — راح نستعمل صورة المنتج الافتراضية.');
      } else {
        setSteps((s) => ({ ...s, images: 'done' }));
      }

      // 2) التعليق الصوتي
      if (cancelRef.current) throw new Error('cancelled');
      let voice = voiceUrl;
      if (withVoice && voiceProvider !== 'browser-tts') {
        setSteps((s) => ({ ...s, voice: 'running' }));
        setNote('تسجيل التعليق الصوتي...');
        if (!voice) {
          try {
            const script = [effResult.videoHook, ...effResult.videoScenes.map((s) => s.voiceoverLine), effResult.videoCta].filter(Boolean).join(' ');
            const res = await fetch('/api/ai/tts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: script.slice(0, 1000), provider: voiceProvider }),
            });
            const j = await res.json();
            if (res.ok && j.url) {
              voice = j.url;
              setVoiceUrl(j.url);
            }
          } catch {
            // نكمل بموسيقى فقط
          }
        }
        setSteps((s) => ({ ...s, voice: voice ? 'done' : 'error' }));
        if (!voice) setNote('تعذر التعليق الصوتي — راح نكمل بموسيقى خلفية.');
      } else {
        setSteps((s) => ({ ...s, voice: 'skipped' }));
      }

      // 3) التصوير
      if (cancelRef.current) throw new Error('cancelled');
      setSteps((s) => ({ ...s, render: 'running' }));
      setNote('تصوير الفيديو — لا تغلق التبويب...');
      const total = effResult.videoScenes.reduce((a, s) => a + (Number(s.durationSec) || 3), 0) + 3;
      const durationSec = Math.min(45, Math.max(12, total));
      const ratios: IdeaVideoRatio[] = exportAll ? [ratio, ...(['9:16', '1:1', '16:9'] as IdeaVideoRatio[]).filter((r) => r !== ratio)] : [ratio];
      const outVideos: typeof videos = [];
      for (let ri = 0; ri < ratios.length; ri++) {
        if (cancelRef.current) throw new Error('cancelled');
        setNote(`تصوير الفيديو ${ratios[ri]} (${ri + 1}/${ratios.length}) — لا تغلق التبويب...`);
        setProgress(0);
        const rendered = await renderIdeaToFullVideo({
          result: effResult,
          productImageUrl: okImages[0],
          extraImages: okImages.slice(1),
          voiceoverUrl: voice || undefined,
          ratio: ratios[ri],
          quality,
          fps: 30,
          style: vstyle,
          theme,
          durationSec,
          audioMode: audioMode === 'auto' ? (voice ? 'auto' : 'energetic') : audioMode,
          mixAmbientWithVoice: true,
          onProgress: setProgress,
        });
        outVideos.push({
          ratio: ratios[ri],
          blob: rendered.localBlobUrl,
          mp4: rendered.mp4Url,
          thumb: rendered.thumbnailUrl,
          server: rendered.mp4Url || rendered.serverMediaUrl,
          note: rendered.note,
          meta: `${rendered.resolutionLabel} · ${rendered.fps}fps`,
        });
        setVideos([...outVideos]);
      }
      setSteps((s) => ({ ...s, render: 'done' }));
      setNote('');
    } catch (e) {
      if (e instanceof Error && e.message === 'cancelled') {
        setNote('تم الإيقاف.');
        setSteps((s) => ({
          images: s.images === 'running' ? 'idle' : s.images,
          voice: s.voice === 'running' ? 'idle' : s.voice,
          render: s.render === 'running' ? 'idle' : s.render,
        }));
      } else {
        setError('تعذر تصوير الفيديو في هذا المتصفح. استعمل Chrome أو Edge على الحاسوب.');
        setSteps((s) => ({ ...s, render: 'error' }));
      }
    } finally {
      setRunning(false);
    }
  };

  const stepRow = (label: string, icon: React.ReactNode, state: StepState, extra?: string) => (
    <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2">
      <StepIcon s={state} />
      <span className="text-slate-500 dark:text-slate-400">{icon}</span>
      <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{label}</span>
      {extra && <span className="ms-auto text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{extra}</span>}
    </div>
  );

  const imgDone = images.filter((i) => i.url).length;

  return (
    <section className="rounded-2xl border-2 border-amber-300 dark:border-amber-700/70 bg-gradient-to-b from-amber-50/80 to-white dark:from-amber-950/20 dark:to-slate-900 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <Wand2 className="w-4 h-4 text-amber-600" /> إنتاج الفيديو الاحترافي من الفكرة
          </h3>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
            صورة ذكاء اصطناعي مختلفة لكل مشهد + تعليق صوتي + موسيقى + تصوير 1080p. تقدر تعيد رسم أي مشهد أو ترفع صورتك بدالها.
          </p>
        </div>
        <span className="rounded-full bg-amber-100 dark:bg-amber-900/40 px-2.5 py-1 text-[10px] font-extrabold text-amber-800 dark:text-amber-300">PRO</span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
          القياس
          <select className={selectCls} value={ratio} onChange={(e) => setRatio(e.target.value as IdeaVideoRatio)} disabled={running}>
            <option value="9:16">9:16 ريلز/تيك توك</option>
            <option value="1:1">1:1 منشور</option>
            <option value="16:9">16:9 يوتيوب</option>
          </select>
        </label>
        {hasPreset && (
          <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
            صور المشاهد
            <select
              className={selectCls}
              value={imgSource}
              onChange={(e) => {
                setImgSource(e.target.value as 'real' | 'ai');
                setImages([]);
              }}
              disabled={running}
            >
              <option value="real">صور المنتج الحقيقية (موصى به)</option>
              <option value="ai">توليد بالذكاء (أجواء فقط)</option>
            </select>
          </label>
        )}
        <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
          نمط الفيديو
          <select className={selectCls} value={vstyle} onChange={(e) => setVstyle(e.target.value as IdeaVideoStyle)} disabled={running}>
            <option value="cinematic">سينمائي (ملء الشاشة)</option>
            <option value="classic">كلاسيكي (قالب أبيض)</option>
          </select>
        </label>
        <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
          الجودة
          <select className={selectCls} value={quality} onChange={(e) => setQuality(e.target.value as IdeaVideoQuality)} disabled={running}>
            <option value="1080p">1080p Full HD</option>
            <option value="720p">720p أسرع</option>
          </select>
        </label>
        <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
          أسلوب الصور
          <select className={selectCls} value={styleId} onChange={(e) => setStyleId(e.target.value)} disabled={running || images.length > 0}>
            {STYLES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
          ألوان الفيديو
          <select className={selectCls} value={theme} onChange={(e) => setTheme(e.target.value as IdeaVideoTheme)} disabled={running}>
            {THEMES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
          الموسيقى
          <select className={selectCls} value={audioMode} onChange={(e) => setAudioMode(e.target.value as IdeaAudioMode)} disabled={running}>
            <option value="auto">تلقائي (هادئة)</option>
            <option value="arabic">عربية (عود + دربوكة)</option>
            <option value="energetic">حماسية (إيقاع قوي)</option>
            <option value="cinematic">سينمائية</option>
            <option value="corporate">رسمية ناعمة</option>
            <option value="none">بدون موسيقى</option>
          </select>
        </label>
        <label className="flex items-end gap-2 pb-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
          <input type="checkbox" checked={withVoice} onChange={(e) => setWithVoice(e.target.checked)} disabled={running} className="h-4 w-4" />
          تعليق صوتي
        </label>
      </div>
      <label className="flex items-center gap-2 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
        <input type="checkbox" checked={exportAll} onChange={(e) => setExportAll(e.target.checked)} disabled={running} className="h-4 w-4" />
        صدّر كل القياسات دفعة وحدة (9:16 ريلز + 1:1 منشور + 16:9 يوتيوب) بنفس الصور والصوت
      </label>

      {/* المخرج الذكي + محرر السيناريو */}
      <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/20 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-900 dark:text-indigo-200">
            <Brain className="w-4 h-4" /> المخرج الذكي
          </span>
          <select className={`${selectCls} !w-auto`} value={goal} onChange={(e) => setGoal(e.target.value as typeof goal)} disabled={running || directing}>
            <option value="sell">هدف: بيع مباشر</option>
            <option value="offer">هدف: عرض / خصم</option>
            <option value="educate">هدف: تعليمي</option>
            <option value="trust">هدف: بناء ثقة</option>
          </select>
          <button
            type="button"
            onClick={runDirector}
            disabled={running || directing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {directing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
            أعد كتابة السيناريو بالذكاء
          </button>
          <button
            type="button"
            onClick={() => setEditorOpen((o) => !o)}
            className="ms-auto inline-flex items-center gap-1 text-[11px] font-bold text-indigo-800 dark:text-indigo-300 cursor-pointer"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${editorOpen ? 'rotate-180' : ''}`} /> تعديل السيناريو يدوياً
          </button>
        </div>
        {directorMsg && <div className="text-[11px] font-semibold text-indigo-900 dark:text-indigo-200">{directorMsg}</div>}

        {editorOpen && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
                الافتتاحية (Hook)
                <input className={selectCls} value={hook} onChange={(e) => { setHook(e.target.value); setVoiceUrl(''); }} disabled={running} />
              </label>
              <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
                الدعوة الختامية (CTA)
                <input className={selectCls} value={cta} onChange={(e) => { setCta(e.target.value); setVoiceUrl(''); }} disabled={running} />
              </label>
            </div>
            {scenes.map((sc, i) => (
              <div key={i} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                  <span>مشهد {sc.sceneNumber}</span>
                  <label className="flex items-center gap-1 font-bold text-slate-500">
                    المدة
                    <input
                      type="number"
                      min={2}
                      max={8}
                      value={sc.durationSec}
                      onChange={(e) => updateScene(i, { durationSec: Math.min(8, Math.max(2, Number(e.target.value) || 4)) })}
                      disabled={running}
                      className="w-14 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-0.5 text-center text-xs"
                    />
                    ث
                  </label>
                </div>
                <textarea
                  dir="ltr"
                  rows={2}
                  value={sc.visualDirection}
                  onChange={(e) => updateScene(i, { visualDirection: e.target.value })}
                  disabled={running}
                  placeholder="وصف الصورة (يفضّل بالإنجليزية)"
                  className={`${selectCls} resize-y`}
                />
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  <input className={selectCls} value={sc.onScreenText} onChange={(e) => updateScene(i, { onScreenText: e.target.value })} disabled={running} placeholder="نص الشاشة" />
                  <input className={selectCls} value={sc.voiceoverLine} onChange={(e) => updateScene(i, { voiceoverLine: e.target.value })} disabled={running} placeholder="التعليق الصوتي" />
                </div>
              </div>
            ))}
            <p className="text-[10px] text-slate-500">أي تعديل يمسح الصور القديمة لتُرسم من جديد حسب السيناريو الجديد.</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!running ? (
          <button
            type="button"
            onClick={run}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm cursor-pointer"
          >
            <Clapperboard className="w-4 h-4" /> {videos.length ? 'أعد إنتاج الفيديو' : 'أنتج الفيديو كامل'}
          </button>
        ) : (
          <button
            type="button"
            onClick={stop}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-xs font-extrabold text-white cursor-pointer"
          >
            <Square className="w-4 h-4" /> إيقاف
          </button>
        )}
        {note && <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">{note}</span>}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {stepRow('1. صور المشاهد', <ImageIcon className="w-3.5 h-3.5" />, steps.images, images.length ? `${imgDone}/${images.length}` : undefined)}
        {stepRow('2. التعليق الصوتي', <Mic className="w-3.5 h-3.5" />, steps.voice)}
        {stepRow('3. تصوير الفيديو', <Clapperboard className="w-3.5 h-3.5" />, steps.render, steps.render === 'running' ? `${progress}%` : undefined)}
      </div>

      {steps.render === 'running' && (
        <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}

      {error && <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-800 dark:text-rose-300">{error}</div>}

      {images.length > 0 && (
        <div>
          <div className="mb-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300">مشاهد الفيديو — اضغط لإعادة الرسم أو ارفع صورتك</div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {images.map((im, i) => (
              <div key={i} className="group relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                <div className={`${ratio === '16:9' ? 'aspect-video' : ratio === '1:1' ? 'aspect-square' : 'aspect-[9/16]'} w-full`}>
                  {im.url ? (
                    <img src={im.url} alt={im.label} className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">{im.failed ? 'فشل' : 'بانتظار'}</div>
                  )}
                  {im.loading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                      <Loader2 className="w-5 h-5 animate-spin text-white" />
                    </div>
                  )}
                </div>
                <div className="absolute inset-x-0 top-0 bg-black/55 px-1.5 py-0.5 text-[9px] font-bold text-white">{im.label}</div>
                {!running && (
                  <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-black/55 p-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <button type="button" onClick={() => regenerateOne(i)} aria-label="إعادة رسم" className="rounded bg-white/90 p-1 cursor-pointer">
                      <RefreshCw className="w-3 h-3 text-slate-800" />
                    </button>
                    <label className="rounded bg-white/90 p-1 cursor-pointer" aria-label="رفع صورة">
                      <Upload className="w-3 h-3 text-slate-800" />
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadOne(i, e.target.files?.[0])} />
                    </label>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {videos.map((video) => (
        <div key={video.ratio} className="space-y-3 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/20 p-3">
          <div className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
            الفيديو جاهز — {video.ratio === '9:16' ? 'ريلز / تيك توك' : video.ratio === '1:1' ? 'منشور مربع' : 'يوتيوب / عرض'} ({video.meta})
          </div>
          <video src={video.mp4 || video.blob} controls playsInline className={`mx-auto rounded-xl bg-black ${video.ratio === '9:16' ? 'max-h-[460px]' : 'max-h-[320px]'} max-w-full`} />
          <div className="flex flex-wrap items-center justify-center gap-2">
            {video.mp4 && (
              <a href={video.mp4} download={`janat-video-${video.ratio.replace(':', 'x')}-${Date.now()}.mp4`} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3 py-2 text-xs font-bold text-white">
                <Download className="w-3.5 h-3.5" /> تنزيل MP4
              </a>
            )}
            <a href={video.blob} download={`janat-video-${video.ratio.replace(':', 'x')}-${Date.now()}.webm`} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-white">
              <Download className="w-3.5 h-3.5" /> تنزيل WebM
            </a>
            {video.thumb && (
              <a href={video.thumb} download={`janat-cover-${Date.now()}.jpg`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                <Download className="w-3.5 h-3.5" /> غلاف
              </a>
            )}
            <button type="button" onClick={() => onSendToPublish(video.server)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-3 py-2 text-xs font-bold text-white cursor-pointer">
              <Send className="w-3.5 h-3.5" /> ارسل للنشر
            </button>
          </div>
          {video.note && <p className="rounded-lg bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-center text-[11px] font-semibold text-amber-800 dark:text-amber-300">{video.note}</p>}
          {!video.mp4 && <p className="text-center text-[10px] text-slate-500">MP4 يحتاج FFmpeg على السيرفر؛ بدونه استعمل WebM (يشتغل بكل المنصات تقريباً).</p>}
        </div>
      ))}

      {/* مقاطع حركة مجانية بالذكاء */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-slate-100">
            <Film className="w-4 h-4 text-purple-600" /> مقاطع حركة حقيقية بالذكاء <span className="rounded-full bg-purple-100 dark:bg-purple-900/40 px-2 py-0.5 text-[9px] text-purple-800 dark:text-purple-300">تجريبي</span>
          </span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          يولّد مقطع فيديو قصير لكل مشهد عبر موديل Zhipu CogVideoX-Flash المجاني (يحتاج مفتاح Zhipu من تبويب المزودين). التوليد ياخذ دقيقة أو أكثر، والمقطع يتحفظ محلياً وتقدر تنزّله وتستعمله بتبويب المونتاج.
        </p>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {scenes.map((sc, i) => {
            const c = clips[i];
            return (
              <div key={i} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">مشهد {sc.sceneNumber}</span>
                  <button
                    type="button"
                    onClick={() => makeClip(i)}
                    disabled={c?.status === 'running'}
                    className="inline-flex items-center gap-1 rounded-md bg-purple-700 hover:bg-purple-800 px-2 py-1 text-[10px] font-bold text-white cursor-pointer disabled:opacity-60"
                  >
                    {c?.status === 'running' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Film className="w-3 h-3" />}
                    {c?.status === 'done' ? 'أعد التوليد' : 'ولّد مقطع'}
                  </button>
                </div>
                {c?.status === 'running' && <div className="text-[10px] text-slate-500">{c.msg}</div>}
                {c?.status === 'error' && <div className="text-[10px] font-semibold text-rose-600">{c.msg}</div>}
                {c?.status === 'done' && c.url && (
                  <div className="space-y-1">
                    <video src={c.url} controls playsInline className="w-full max-h-48 rounded-md bg-black" />
                    <a href={c.url} download className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 dark:text-blue-400">
                      <Download className="w-3 h-3" /> تنزيل المقطع
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* مولدات فيديو مجانية خارجية */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
        <button type="button" onClick={() => setExtOpen((o) => !o)} className="flex w-full items-center justify-between text-xs font-extrabold text-slate-900 dark:text-slate-100 cursor-pointer">
          <span className="inline-flex items-center gap-1.5">
            <ExternalLink className="w-4 h-4 text-blue-700" /> مولدات فيديو بالذكاء مجانية (مواقع خارجية)
          </span>
          <ChevronDown className={`w-4 h-4 transition-transform ${extOpen ? 'rotate-180' : ''}`} />
        </button>
        {extOpen && (
          <div className="mt-2 space-y-2 text-[11px] text-slate-600 dark:text-slate-300">
            <p className="leading-relaxed">
              هذي المواقع تعطي رصيد مجاني (غالباً يومي) لتحويل صورة المشهد إلى مقطع متحرك. الحدود والعلامة المائية تتغير باستمرار، فتأكد من شروط كل موقع قبل الاستعمال التجاري.
              انسخ وصف المشهد من «تعديل السيناريو»، ولّد المقطع، ثم ارفعه في تبويب «مونتاج الفيديو».
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { n: 'Kling AI', u: 'https://klingai.com' },
                { n: 'Dreamina (CapCut)', u: 'https://dreamina.capcut.com' },
                { n: 'PixVerse', u: 'https://pixverse.ai' },
                { n: 'Luma Dream Machine', u: 'https://lumalabs.ai' },
              ].map((l) => (
                <a key={l.u} href={l.u} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 font-bold text-blue-700 dark:text-blue-400 hover:underline">
                  <ExternalLink className="w-3 h-3" /> {l.n}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
