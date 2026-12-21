import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  Scissors,
  Send,
  Sparkles,
  Square,
  Trash2,
  Type,
  Upload,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ProductItem, VoiceProvider } from '../types.ts';
import { loadIdeaImage } from '../utils/ideaVideoRenderer.ts';
import { COMPANY_PROFILE } from '../data/catalog.ts';
import {
  MIN_CLIP,
  clipsTotal,
  defaultProject,
  drawMontageFrame,
  exportMontage,
  loadMedia,
  pauseAllVideos,
  projectDuration,
  segments,
  syncVideos,
  uid,
  videoDuration,
  type ExportResult,
  type FilterId,
  type FitMode,
  type MediaMap,
  type MontageClip,
  type MontageProject,
  type MontageText,
  type Motion,
  type TextPos,
  type TextPreset,
  type Transition,
} from '../utils/montageEngine.ts';
import type { MusicStyle } from '../utils/musicEngine.ts';
import { measureMs, pickSafeSettings } from '../utils/renderGuard.ts';
import { getIdeaVideoResolution } from '../utils/ideaVideoRenderer.ts';

interface Props {
  products: ProductItem[];
  selectedProductId: string;
  voiceProvider: VoiceProvider;
  onPublishVideo: (videoUrl: string, productId: string) => void;
}

const PREVIEW: Record<string, { w: number; h: number }> = { '9:16': { w: 340, h: 604 }, '1:1': { w: 460, h: 460 }, '16:9': { w: 640, h: 360 } };
const MOTIONS: Array<[Motion, string]> = [['zoomin', 'تقريب'], ['zoomout', 'تبعيد'], ['panleft', 'حركة يسار'], ['panright', 'حركة يمين'], ['none', 'ثابت']];
const TRANS: Array<[Transition, string]> = [['fade', 'تلاشي'], ['slide', 'انزلاق'], ['zoom', 'تكبير'], ['cut', 'قطع مباشر']];
const PRESETS: Array<[TextPreset, string, string]> = [
  ['title', 'عنوان كبير', 'مضختك هنا'],
  ['subtitle', 'نص فرعي', 'أفضل جودة بأفضل سعر'],
  ['lowerthird', 'شريط معلومات', 'منشأ إيطالي · ضمان'],
  ['price', 'سعر نابض', '390,000 د.ع'],
  ['badge', 'شارة', 'عرض خاص'],
  ['caption', 'ترجمة بالكلمات', 'اتصل الآن واطلب عرضك'],
];
const FILTERS: Array<[FilterId, string]> = [['none', 'بدون'], ['warm', 'دافئ'], ['cool', 'بارد'], ['vivid', 'حيوي'], ['bw', 'أبيض/أسود']];
const MUSIC: Array<[MusicStyle, string]> = [['arabic', 'عربية (عود + دربوكة)'], ['energetic', 'حماسية'], ['cinematic', 'سينمائية'], ['corporate', 'رسمية ناعمة'], ['none', 'بدون']];
const ACCENTS = ['#FBBF24', '#22C55E', '#38BDF8', '#F43F5E', '#A78BFA', '#FFFFFF'];

const sel = 'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100';
const lab = 'block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1';
const panel = 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm';
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s % 1) * 10)}`;

export const MontageEditor: React.FC<Props> = ({ products, selectedProductId, voiceProvider, onPublishVideo }) => {
  const [project, setProject] = useState<MontageProject>(defaultProject);
  const [selected, setSelected] = useState<{ type: 'clip' | 'text'; id: string } | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [pps, setPps] = useState(64);
  const [mediaVer, setMediaVer] = useState(0);
  const [productId, setProductId] = useState(selectedProductId || products[0]?.id || '');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [voiceText, setVoiceText] = useState('');
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceDur, setVoiceDur] = useState(0);
  const [msg, setMsg] = useState('');
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ExportResult | null>(null);

  const mediaRef = useRef<MediaMap>(new Map());
  const logoRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timeRef = useRef(0);
  const cancelRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const musicFileRef = useRef<HTMLInputElement>(null);
  const voiceFileRef = useRef<HTMLInputElement>(null);

  const total = projectDuration(project);
  const clipsLen = clipsTotal(project);
  const pv = PREVIEW[project.ratio];
  const product = products.find((p) => p.id === productId) || products[0];

  useEffect(() => {
    loadIdeaImage(COMPANY_PROFILE.logoUrl).then((i) => {
      logoRef.current = i;
      setMediaVer((v) => v + 1);
    });
  }, []);

  // ---------- رسم المعاينة ----------
  const draw = useCallback(
    (t: number, isPlaying: boolean) => {
      const c = canvasRef.current;
      const ctx = c?.getContext('2d');
      if (!c || !ctx) return;
      syncVideos(project, mediaRef.current, t, isPlaying);
      drawMontageFrame(ctx, project, mediaRef.current, logoRef.current, t, c.width, c.height);
    },
    [project],
  );

  useEffect(() => {
    if (playing) return;
    draw(time, false);
    // الفيديو يحتاج لحظة بعد القفز لزمن جديد
    const id = setTimeout(() => draw(time, false), 160);
    return () => clearTimeout(id);
  }, [draw, time, playing, mediaVer]);

  useEffect(() => {
    if (!playing) {
      pauseAllVideos(mediaRef.current);
      return;
    }
    const startAt = performance.now() - timeRef.current * 1000;
    let raf = 0;
    let lastUi = 0;
    const loop = (now: number) => {
      const t = (now - startAt) / 1000;
      if (t >= total) {
        timeRef.current = 0;
        setTime(0);
        setPlaying(false);
        return;
      }
      timeRef.current = t;
      draw(t, true);
      if (now - lastUi > 60) {
        setTime(t);
        lastUi = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, draw, total]);

  const seek = (t: number) => {
    const v = Math.max(0, Math.min(total, t));
    timeRef.current = v;
    setTime(v);
  };

  // ---------- تعديل المشروع ----------
  const patch = (fn: (p: MontageProject) => MontageProject) => setProject((p) => fn(p));
  const patchClip = (id: string, ch: Partial<MontageClip>) => patch((p) => ({ ...p, clips: p.clips.map((c) => (c.id === id ? { ...c, ...ch } : c)) }));
  const patchText = (id: string, ch: Partial<MontageText>) => patch((p) => ({ ...p, texts: p.texts.map((c) => (c.id === id ? { ...c, ...ch } : c)) }));

  const addClip = async (src: string, kind: 'image' | 'video', name: string) => {
    const idx = project.clips.length;
    const clip: MontageClip = {
      id: uid(),
      kind,
      src,
      name,
      duration: 3,
      trimIn: 0,
      fit: 'auto',
      motion: (['zoomin', 'panleft', 'zoomout', 'panright'] as Motion[])[idx % 4],
      transition: idx === 0 ? 'cut' : 'fade',
    };
    const m = await loadMedia(clip);
    if (!m.ok) {
      setMsg(`تعذر تحميل: ${name}`);
      return;
    }
    mediaRef.current.set(clip.id, m);
    if (kind === 'video') {
      const d = videoDuration(m);
      clip.maxDuration = d;
      clip.duration = Math.min(Math.max(MIN_CLIP, d), 6);
    }
    setMediaVer((v) => v + 1);
    patch((p) => ({ ...p, clips: [...p.clips, clip] }));
    setSelected({ type: 'clip', id: clip.id });
  };

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files)) {
      if (f.type.startsWith('image/')) await addClip(URL.createObjectURL(f), 'image', f.name);
      else if (f.type.startsWith('video/')) await addClip(URL.createObjectURL(f), 'video', f.name);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const removeSel = () => {
    if (!selected) return;
    if (selected.type === 'clip') {
      mediaRef.current.get(selected.id)?.video?.pause();
      mediaRef.current.delete(selected.id);
      patch((p) => ({ ...p, clips: p.clips.filter((c) => c.id !== selected.id) }));
    } else patch((p) => ({ ...p, texts: p.texts.filter((c) => c.id !== selected.id) }));
    setSelected(null);
  };

  const duplicateSel = async () => {
    if (!selected) return;
    if (selected.type === 'clip') {
      const c = project.clips.find((x) => x.id === selected.id);
      if (!c) return;
      const copy = { ...c, id: uid(), transition: 'fade' as Transition };
      const m = await loadMedia(copy);
      mediaRef.current.set(copy.id, m);
      patch((p) => {
        const i = p.clips.findIndex((x) => x.id === c.id);
        const arr = [...p.clips];
        arr.splice(i + 1, 0, copy);
        return { ...p, clips: arr };
      });
      setSelected({ type: 'clip', id: copy.id });
    } else {
      const t = project.texts.find((x) => x.id === selected.id);
      if (!t) return;
      const copy = { ...t, id: uid(), start: t.start + 0.4 };
      patch((p) => ({ ...p, texts: [...p.texts, copy] }));
      setSelected({ type: 'text', id: copy.id });
    }
  };

  const moveClip = (id: string, dir: -1 | 1) =>
    patch((p) => {
      const i = p.clips.findIndex((c) => c.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= p.clips.length) return p;
      const arr = [...p.clips];
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return { ...p, clips: arr };
    });

  const splitClip = () => {
    if (!selected || selected.type !== 'clip') return;
    const seg = segments(project).find((s) => s.clip.id === selected.id);
    if (!seg) return;
    const at = time - seg.start;
    if (at < MIN_CLIP || seg.end - seg.start - at < MIN_CLIP) {
      setMsg('حرّك المؤشر الأحمر داخل المقطع (بعيداً عن حدّيه) ثم اضغط قص.');
      return;
    }
    const second: MontageClip = { ...seg.clip, id: uid(), duration: seg.end - seg.start - at, trimIn: seg.clip.trimIn + at, transition: 'cut' };
    const m = mediaRef.current.get(seg.clip.id);
    if (m) {
      // نفس عنصر الصورة، وفيديو جديد لنسخة ثانية حتى لا يتعارض التشغيل
      loadMedia(second).then((mm) => {
        mediaRef.current.set(second.id, mm);
        setMediaVer((v) => v + 1);
      });
    }
    patch((p) => {
      const i = p.clips.findIndex((c) => c.id === seg.clip.id);
      const arr = [...p.clips];
      arr[i] = { ...arr[i], duration: at };
      arr.splice(i + 1, 0, second);
      return { ...p, clips: arr };
    });
    setSelected({ type: 'clip', id: second.id });
  };

  const addText = (preset: TextPreset, sample: string) => {
    const it: MontageText = {
      id: uid(),
      text: sample,
      start: Math.min(time, Math.max(0, clipsLen - 1)),
      duration: preset === 'badge' ? 3 : 2.6,
      preset,
      pos: preset === 'badge' || preset === 'title' ? 'top' : preset === 'price' ? 'center' : 'bottom',
    };
    if (preset === 'title') it.pos = 'center';
    patch((p) => ({ ...p, texts: [...p.texts, it] }));
    setSelected({ type: 'text', id: it.id });
  };

  // ---------- من المنتجات ----------
  const imgOf = (p: ProductItem) => p.processedImageUrl || p.imageUrl;

  const quickStart = async () => {
    if (!product) return;
    setMsg('');
    mediaRef.current.forEach((m) => m.video?.pause());
    mediaRef.current = new Map();
    const src = imgOf(product);
    const motions: Motion[] = ['zoomin', 'panleft', 'zoomout'];
    const fits: FitMode[] = ['auto', 'auto', 'auto'];
    const clips: MontageClip[] = [0, 1, 2].map((i) => ({
      id: uid(),
      kind: 'image',
      src,
      name: product.name,
      duration: 3.2,
      trimIn: 0,
      fit: fits[i],
      motion: motions[i],
      transition: i === 0 ? 'cut' : (['fade', 'slide'] as Transition[])[i - 1],
    }));
    for (const c of clips) mediaRef.current.set(c.id, await loadMedia(c));
    const hp = /hp/i.test(product.powerHp) ? product.powerHp : `${product.powerHp} HP`;
    const texts: MontageText[] = [
      { id: uid(), text: 'عرض خاص', start: 0.3, duration: 3, preset: 'badge', pos: 'top' },
      { id: uid(), text: product.name.slice(0, 60), start: 0.5, duration: 3, preset: 'title', pos: 'center' },
      { id: uid(), text: `منشأ ${product.origin}${product.powerHp ? ` · ${hp}` : ''}`, start: 3.4, duration: 3, preset: 'lowerthird', pos: 'bottom' },
      { id: uid(), text: product.maxHeadM ? `ارتفاع حتى ${product.maxHeadM}` : product.warranty, start: 6.8, duration: 2.6, preset: 'subtitle', pos: 'bottom' },
    ];
    setProject((p) => ({ ...p, clips, texts }));
    setSelected(null);
    seek(0);
    setMediaVer((v) => v + 1);
  };

  const addProductPhoto = (p: ProductItem) => addClip(imgOf(p), 'image', p.name);

  const genAi = async () => {
    if (!aiPrompt.trim()) return;
    setAiBusy(true);
    setMsg('');
    try {
      const size = project.ratio === '9:16' ? { width: 720, height: 1280 } : project.ratio === '16:9' ? { width: 1280, height: 720 } : { width: 1024, height: 1024 };
      const res = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt, model: 'flux', ...size }),
      });
      const j = await res.json();
      if (res.ok && j.url) {
        await addClip(j.url, 'image', 'صورة AI');
        setAiPrompt('');
      } else setMsg(j.error || 'تعذر توليد الصورة.');
    } catch {
      setMsg('تعذر الاتصال بالخادم.');
    } finally {
      setAiBusy(false);
    }
  };

  // ---------- الصوت ----------
  const readDuration = (src: string) => {
    const a = new Audio(src);
    a.onloadedmetadata = () => setVoiceDur(Number.isFinite(a.duration) ? a.duration : 0);
  };
  const makeVoice = async () => {
    if (!voiceText.trim()) return;
    setVoiceBusy(true);
    setMsg('');
    try {
      const res = await fetch('/api/ai/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: voiceText.slice(0, 1000), provider: voiceProvider }) });
      const j = await res.json();
      if (res.ok && j.url) {
        patch((p) => ({ ...p, voiceSrc: j.url, voiceName: 'تعليق صوتي (AI)', voiceOffset: 0 }));
        readDuration(j.url);
      } else setMsg(j.error || 'تعذر توليد التعليق الصوتي.');
    } catch {
      setMsg('تعذر الاتصال بالخادم.');
    } finally {
      setVoiceBusy(false);
    }
  };

  // ---------- التصدير ----------
  const doExport = async () => {
    if (!project.clips.length) {
      setMsg('أضف مقاطع أو صور أولاً.');
      return;
    }
    setPlaying(false);
    setExporting(true);
    setResult(null);
    setProgress(0);
    cancelRef.current = false;
    try {
      // حارس السرعة: نقيس سرعة الرسم ونخفّض الدقة تلقائياً إذا الجهاز بطيء
      const safe = pickSafeSettings(project.quality, project.fps, (q) => {
        const r = getIdeaVideoResolution(project.ratio, q);
        const c = document.createElement('canvas');
        c.width = r.w;
        c.height = r.h;
        const cx = c.getContext('2d');
        if (!cx) return 0;
        return measureMs(
          (i) => drawMontageFrame(cx, project, mediaRef.current, logoRef.current, Math.min(total, 0.4 + i * 0.5), r.w, r.h),
          6,
          () => void cx.getImageData(0, 0, 1, 1),
        );
      });
      const effective = { ...project, quality: safe.quality, fps: safe.fps };
      if (safe.note) setMsg(safe.note);
      const r = await exportMontage(effective, mediaRef.current, setProgress, () => cancelRef.current);
      if (r) setResult(r);
      else setMsg('تم إلغاء التصدير.');
    } catch {
      setMsg('تعذر التصدير في هذا المتصفح. استعمل Chrome أو Edge على الحاسوب.');
    } finally {
      setExporting(false);
      draw(time, false);
    }
  };

  // اختصارات: مسافة = تشغيل، Delete = حذف
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'Delete' || e.key === 'Backspace') removeSel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const selClip = selected?.type === 'clip' ? project.clips.find((c) => c.id === selected.id) : undefined;
  const selText = selected?.type === 'text' ? project.texts.find((c) => c.id === selected.id) : undefined;
  const segs = useMemo(() => segments(project), [project]);

  // ---------- سحب الخط الزمني ----------
  const dragRef = useRef<{ kind: 'resize-clip' | 'resize-text' | 'move-text'; id: string; x0: number; v0: number; v1?: number } | null>(null);
  const startDrag = (e: React.PointerEvent, kind: 'resize-clip' | 'resize-text' | 'move-text', id: string, v0: number, v1?: number) => {
    e.stopPropagation();
    e.preventDefault();
    dragRef.current = { kind, id, x0: e.clientX, v0, v1 };
    const move = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dt = (ev.clientX - d.x0) / pps;
      if (d.kind === 'resize-clip') {
        const c = project.clips.find((x) => x.id === d.id);
        const max = c?.kind === 'video' ? (c.maxDuration ?? 30) - (c.trimIn || 0) : 30;
        patchClip(d.id, { duration: Math.round(Math.max(MIN_CLIP, Math.min(max, d.v0 + dt)) * 10) / 10 });
      } else if (d.kind === 'resize-text') patchText(d.id, { duration: Math.round(Math.max(0.5, d.v0 + dt) * 10) / 10 });
      else patchText(d.id, { start: Math.round(Math.max(0, Math.min(total - 0.5, d.v0 + dt)) * 10) / 10 });
    };
    const up = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const rulerClick = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const go = (cx: number) => seek((cx - rect.left) / pps);
    go(e.clientX);
    const move = (ev: PointerEvent) => go(ev.clientX);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const dropOn = (to: number) => {
    if (dragIdx === null || dragIdx === to) return;
    patch((p) => {
      const arr = [...p.clips];
      const [m] = arr.splice(dragIdx, 1);
      arr.splice(to, 0, m);
      return { ...p, clips: arr };
    });
    setDragIdx(null);
  };

  const tlWidth = Math.max(total + 2, 12) * pps;

  return (
    <div className="space-y-4">
      {/* الشريط العلوي */}
      <div className={`${panel} flex flex-wrap items-center gap-3 p-3`}>
        <select className={`${sel} !w-auto`} value={project.ratio} onChange={(e) => patch((p) => ({ ...p, ratio: e.target.value as MontageProject['ratio'] }))}>
          <option value="9:16">9:16 ريلز / تيك توك</option>
          <option value="1:1">1:1 منشور</option>
          <option value="16:9">16:9 يوتيوب</option>
        </select>
        <select className={`${sel} !w-auto`} value={project.quality} onChange={(e) => patch((p) => ({ ...p, quality: e.target.value as MontageProject['quality'] }))}>
          <option value="1080p">1080p Full HD</option>
          <option value="720p">720p أسرع</option>
        </select>
        <select className={`${sel} !w-auto`} value={project.fps} onChange={(e) => patch((p) => ({ ...p, fps: Number(e.target.value) as 30 | 60 }))}>
          <option value={30}>30 fps</option>
          <option value={60}>60 fps</option>
        </select>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">المدة الكلية {total.toFixed(1)}ث · {project.clips.length} مقطع · {project.texts.length} نص</span>
        <div className="ms-auto flex items-center gap-2">
          {exporting ? (
            <button type="button" onClick={() => (cancelRef.current = true)} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white cursor-pointer">
              <Square className="w-4 h-4" /> إيقاف ({progress}%)
            </button>
          ) : (
            <button type="button" onClick={doExport} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm cursor-pointer">
              <Film className="w-4 h-4" /> تصدير الفيديو
            </button>
          )}
        </div>
      </div>
      {exporting && (
        <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div className="h-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}
      {msg && <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300">{msg}</div>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* مكتبة الوسائط */}
        <aside className={`${panel} p-3 space-y-3 xl:col-span-3 xl:order-3`}>
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">الوسائط</h3>
          <input ref={fileRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
          <button type="button" onClick={() => fileRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 py-3 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer">
            <Upload className="w-4 h-4" /> رفع صور / فيديو
          </button>

          <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/30 p-2.5 space-y-2">
            <div className="text-[11px] font-extrabold text-indigo-900 dark:text-indigo-200">بداية سريعة من منتج</div>
            <select className={sel} value={productId} onChange={(e) => setProductId(e.target.value)}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button type="button" onClick={quickStart} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 py-2 text-xs font-bold text-white cursor-pointer">
              <Wand2 className="w-3.5 h-3.5" /> جهّز مشروعاً جاهزاً
            </button>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400">صور منتجاتك (اضغط للإضافة)</div>
            <div className="grid max-h-44 grid-cols-4 gap-1.5 overflow-y-auto">
              {products.map((p) => (
                <button key={p.id} type="button" onClick={() => addProductPhoto(p)} title={p.name} className="aspect-square overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-white hover:border-blue-500 cursor-pointer">
                  <img src={imgOf(p)} alt="" className="h-full w-full object-contain" loading="lazy" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">توليد صورة بالذكاء</div>
            <div className="flex gap-1.5">
              <input className={sel} value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} placeholder="مضخة في مزرعة وقت الغروب" onKeyDown={(e) => e.key === 'Enter' && genAi()} />
              <button type="button" onClick={genAi} disabled={aiBusy} className="shrink-0 rounded-lg bg-blue-700 px-3 text-white disabled:opacity-60 cursor-pointer" aria-label="توليد">
                {aiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">إضافة نص (عند المؤشر)</div>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESETS.map(([id, label, sample]) => (
                <button key={id} type="button" onClick={() => addText(id, sample)} className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-2 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <Type className="w-3 h-3" /> {label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* المعاينة */}
        <section className={`${panel} p-3 xl:col-span-5 xl:order-2`}>
          <div className="flex justify-center rounded-xl bg-slate-100 dark:bg-slate-950 p-3">
            <canvas ref={canvasRef} width={pv.w} height={pv.h} className="max-w-full rounded-lg bg-black shadow-lg" style={{ width: pv.w, height: 'auto', maxHeight: 620 }} />
          </div>
          <div className="mt-3 flex items-center gap-3">
            <button type="button" onClick={() => setPlaying((p) => !p)} disabled={!project.clips.length || exporting} className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-700 hover:bg-blue-800 text-white disabled:opacity-50 cursor-pointer" aria-label="تشغيل">
              {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            </button>
            <span className="w-24 text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200" dir="ltr">
              {fmt(time)} / {fmt(total)}
            </span>
            <input type="range" min={0} max={Math.max(0.1, total)} step={0.05} value={time} onChange={(e) => seek(Number(e.target.value))} className="flex-1" aria-label="موضع التشغيل" />
          </div>
          <p className="mt-2 text-[10px] text-slate-400">المسافة = تشغيل/إيقاف · Delete = حذف المحدد. المعاينة بدون صوت؛ الموسيقى والتعليق يُضافان عند التصدير.</p>
        </section>

        {/* المفتش */}
        <aside className={`${panel} p-3 space-y-3 xl:col-span-4 xl:order-1`}>
          {selClip ? (
            <>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">مقطع: <span className="font-semibold text-slate-500">{selClip.name.slice(0, 28)}</span></h3>
                <div className="flex gap-1">
                  <button type="button" onClick={splitClip} title="قص عند المؤشر" className="rounded-lg border border-slate-300 dark:border-slate-700 p-1.5 cursor-pointer"><Scissors className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={duplicateSel} title="تكرار" className="rounded-lg border border-slate-300 dark:border-slate-700 p-1.5 cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={removeSel} title="حذف" className="rounded-lg border border-rose-300 p-1.5 text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
              <label className="block">
                <span className={lab}>المدة: {selClip.duration.toFixed(1)} ثانية</span>
                <input type="range" min={MIN_CLIP} max={selClip.kind === 'video' ? Math.max(MIN_CLIP, (selClip.maxDuration ?? 15) - selClip.trimIn) : 15} step={0.1} value={selClip.duration} onChange={(e) => patchClip(selClip.id, { duration: Number(e.target.value) })} className="w-full" />
              </label>
              {selClip.kind === 'video' && (
                <label className="block">
                  <span className={lab}>بداية المقطع (قص من البداية): {selClip.trimIn.toFixed(1)}ث</span>
                  <input type="range" min={0} max={Math.max(0, (selClip.maxDuration ?? 10) - MIN_CLIP)} step={0.1} value={selClip.trimIn} onChange={(e) => patchClip(selClip.id, { trimIn: Number(e.target.value) })} className="w-full" />
                </label>
              )}
              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className={lab}>الحركة</span>
                  <select className={sel} value={selClip.motion} onChange={(e) => patchClip(selClip.id, { motion: e.target.value as Motion })}>
                    {MOTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <label>
                  <span className={lab}>الانتقال للداخل</span>
                  <select className={sel} value={selClip.transition} onChange={(e) => patchClip(selClip.id, { transition: e.target.value as Transition })}>
                    {TRANS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <label className="col-span-2">
                  <span className={lab}>ملاءمة الصورة</span>
                  <select className={sel} value={selClip.fit} onChange={(e) => patchClip(selClip.id, { fit: e.target.value as FitMode })}>
                    <option value="auto">تلقائي (الأنسب)</option>
                    <option value="cover">ملء الشاشة (قص الأطراف)</option>
                    <option value="contain">كاملة فوق خلفية ضبابية</option>
                  </select>
                </label>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => moveClip(selClip.id, -1)} className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 py-1.5 text-[11px] font-bold cursor-pointer">→ قبل</button>
                <button type="button" onClick={() => moveClip(selClip.id, 1)} className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 py-1.5 text-[11px] font-bold cursor-pointer">بعد ←</button>
              </div>
            </>
          ) : selText ? (
            <>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">نص</h3>
                <div className="flex gap-1">
                  <button type="button" onClick={duplicateSel} title="تكرار" className="rounded-lg border border-slate-300 dark:border-slate-700 p-1.5 cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={removeSel} title="حذف" className="rounded-lg border border-rose-300 p-1.5 text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
              <textarea className={`${sel} resize-y`} rows={2} value={selText.text} onChange={(e) => patchText(selText.id, { text: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className={lab}>الشكل</span>
                  <select className={sel} value={selText.preset} onChange={(e) => patchText(selText.id, { preset: e.target.value as TextPreset })}>
                    {PRESETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <label>
                  <span className={lab}>الموضع</span>
                  <select className={sel} value={selText.pos} onChange={(e) => patchText(selText.id, { pos: e.target.value as TextPos })}>
                    <option value="top">أعلى</option>
                    <option value="center">وسط</option>
                    <option value="bottom">أسفل</option>
                  </select>
                </label>
                <label>
                  <span className={lab}>يبدأ عند (ث)</span>
                  <input type="number" step={0.1} min={0} className={sel} value={selText.start} onChange={(e) => patchText(selText.id, { start: Math.max(0, Number(e.target.value)) })} />
                </label>
                <label>
                  <span className={lab}>المدة (ث)</span>
                  <input type="number" step={0.1} min={0.5} className={sel} value={selText.duration} onChange={(e) => patchText(selText.id, { duration: Math.max(0.5, Number(e.target.value)) })} />
                </label>
              </div>
            </>
          ) : (
            <>
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">إعدادات المشروع</h3>
              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className={lab}>فلتر الألوان</span>
                  <select className={sel} value={project.filter} onChange={(e) => patch((p) => ({ ...p, filter: e.target.value as FilterId }))}>
                    {FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <div>
                  <span className={lab}>لون التمييز</span>
                  <div className="flex gap-1.5">
                    {ACCENTS.map((c) => (
                      <button key={c} type="button" aria-label={c} onClick={() => patch((p) => ({ ...p, accent: c }))} className={`h-7 w-7 rounded-full border-2 cursor-pointer ${project.accent === c ? 'border-slate-900 dark:border-white' : 'border-transparent'}`} style={{ background: c }} />
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                {([['logo', 'شعار الشركة'], ['phoneBar', 'شريط الهاتف'], ['outro', 'خاتمة بالهاتف (3ث)'], ['vignette', 'تعتيم الحواف']] as const).map(([k, l]) => (
                  <label key={k} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-2">
                    <input type="checkbox" checked={project[k]} onChange={(e) => patch((p) => ({ ...p, [k]: e.target.checked }))} className="h-3.5 w-3.5" /> {l}
                  </label>
                ))}
              </div>

              <div className="space-y-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-800 dark:text-slate-100"><Music className="w-3.5 h-3.5" /> الموسيقى</div>
                <select className={sel} value={project.musicSrc ? 'file' : project.musicStyle} onChange={(e) => (e.target.value === 'file' ? musicFileRef.current?.click() : patch((p) => ({ ...p, musicStyle: e.target.value as MusicStyle, musicSrc: undefined, musicName: undefined })))}>
                  {MUSIC.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  <option value="file">{project.musicName ? `ملفي: ${project.musicName.slice(0, 18)}` : 'رفع ملف صوتي...'}</option>
                </select>
                <input ref={musicFileRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) patch((p) => ({ ...p, musicSrc: URL.createObjectURL(f), musicName: f.name })); }} />
                <label className="block">
                  <span className={lab}>مستوى الموسيقى {project.musicVolume}%</span>
                  <input type="range" min={0} max={100} value={project.musicVolume} onChange={(e) => patch((p) => ({ ...p, musicVolume: Number(e.target.value) }))} className="w-full" />
                </label>
              </div>

              <div className="space-y-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-800 dark:text-slate-100"><Mic className="w-3.5 h-3.5" /> التعليق الصوتي</div>
                <textarea className={`${sel} resize-y`} rows={2} value={voiceText} onChange={(e) => setVoiceText(e.target.value)} placeholder="اكتب نص التعليق ليتحول لصوت (مجاني)" />
                <div className="flex gap-1.5">
                  <button type="button" onClick={makeVoice} disabled={voiceBusy || !voiceText.trim()} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-700 py-2 text-[11px] font-bold text-white disabled:opacity-50 cursor-pointer">
                    {voiceBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />} ولّد صوتاً
                  </button>
                  <button type="button" onClick={() => voiceFileRef.current?.click()} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 text-[11px] font-bold cursor-pointer">رفع</button>
                  <input ref={voiceFileRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { const u = URL.createObjectURL(f); patch((p) => ({ ...p, voiceSrc: u, voiceName: f.name, voiceOffset: 0 })); readDuration(u); } }} />
                </div>
                {project.voiceSrc && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      <span>✓ {project.voiceName}</span>
                      <button type="button" onClick={() => { patch((p) => ({ ...p, voiceSrc: undefined, voiceName: undefined })); setVoiceDur(0); }} className="text-rose-600 cursor-pointer">إزالة</button>
                    </div>
                    <audio src={project.voiceSrc} controls className="h-8 w-full" />
                    <label className="block">
                      <span className={lab}>تأخير بداية الصوت {project.voiceOffset.toFixed(1)}ث</span>
                      <input type="range" min={0} max={5} step={0.1} value={project.voiceOffset} onChange={(e) => patch((p) => ({ ...p, voiceOffset: Number(e.target.value) }))} className="w-full" />
                    </label>
                    {voiceDur > 0 && voiceDur + project.voiceOffset > total && <div className="text-[10px] font-semibold text-amber-600">الصوت أطول من الفيديو بـ {(voiceDur + project.voiceOffset - total).toFixed(1)}ث — زد مدة المقاطع.</div>}
                  </div>
                )}
              </div>
              <p className="text-[10px] text-slate-400">اختر مقطعاً أو نصاً من الخط الزمني لتعديله.</p>
            </>
          )}
        </aside>
      </div>

      {/* الخط الزمني */}
      <section className={`${panel} p-3`}>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">الخط الزمني</h3>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setPps((v) => Math.max(24, v - 12))} className="rounded-lg border border-slate-300 dark:border-slate-700 p-1.5 cursor-pointer" aria-label="تصغير"><ZoomOut className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => setPps((v) => Math.min(160, v + 12))} className="rounded-lg border border-slate-300 dark:border-slate-700 p-1.5 cursor-pointer" aria-label="تكبير"><ZoomIn className="w-3.5 h-3.5" /></button>
          </div>
        </div>
        <div className="overflow-x-auto pb-2" dir="ltr">
          <div className="relative select-none" style={{ width: tlWidth }}>
            {/* المسطرة */}
            <div className="relative h-7 cursor-pointer border-b border-slate-200 dark:border-slate-700" onPointerDown={rulerClick}>
              {Array.from({ length: Math.ceil(total + 2) }, (_, s) => (
                <div key={s} className="absolute top-0 h-full border-s border-slate-200 dark:border-slate-700 ps-1 text-[9px] font-semibold text-slate-400" style={{ left: s * pps }}>
                  {s}s
                </div>
              ))}
            </div>

            {/* مسار الفيديو */}
            <div className="relative mt-1.5 h-[68px] rounded-lg bg-slate-50 dark:bg-slate-800/50">
              {segs.map((s) => {
                const on = selected?.type === 'clip' && selected.id === s.clip.id;
                return (
                  <div
                    key={s.clip.id}
                    draggable
                    onDragStart={() => setDragIdx(s.index)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => dropOn(s.index)}
                    onClick={() => {
                      setSelected({ type: 'clip', id: s.clip.id });
                      seek(s.start + 0.01);
                    }}
                    className={`absolute top-1 bottom-1 overflow-hidden rounded-lg border-2 cursor-grab ${on ? 'border-blue-500 ring-2 ring-blue-300/50' : 'border-slate-300 dark:border-slate-600'}`}
                    style={{ left: s.start * pps, width: (s.end - s.start) * pps - 2, backgroundImage: s.clip.kind === 'image' ? `url(${s.clip.src})` : undefined, backgroundSize: 'cover', backgroundPosition: 'center', backgroundColor: '#0f172a' }}
                  >
                    <div className="absolute inset-x-0 top-0 flex items-center gap-1 bg-black/55 px-1.5 py-0.5 text-[9px] font-bold text-white">
                      {s.clip.kind === 'video' ? <Film className="w-2.5 h-2.5" /> : <ImageIcon className="w-2.5 h-2.5" />}
                      <span className="truncate">{s.clip.name}</span>
                    </div>
                    <div className="absolute bottom-0.5 start-1 rounded bg-black/60 px-1 text-[9px] font-bold text-white">{(s.end - s.start).toFixed(1)}s</div>
                    <div onPointerDown={(e) => startDrag(e, 'resize-clip', s.clip.id, s.end - s.start)} className="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize bg-white/40 hover:bg-white/80" />
                  </div>
                );
              })}
              {project.outro && segs.length > 0 && (
                <div className="absolute top-1 bottom-1 flex items-center justify-center rounded-lg border-2 border-dashed border-slate-400 bg-slate-200/70 dark:bg-slate-700/60 text-[9px] font-bold text-slate-600 dark:text-slate-300" style={{ left: clipsLen * pps, width: 3 * pps - 2 }}>
                  خاتمة
                </div>
              )}
              {!segs.length && <div className="flex h-full items-center justify-center text-[11px] text-slate-400">اسحب أو أضف مقاطع من «الوسائط»</div>}
            </div>

            {/* مسار النصوص */}
            <div className="relative mt-1.5 h-12 rounded-lg bg-slate-50 dark:bg-slate-800/50">
              {project.texts.map((it) => {
                const on = selected?.type === 'text' && selected.id === it.id;
                return (
                  <div
                    key={it.id}
                    onClick={() => {
                      setSelected({ type: 'text', id: it.id });
                      seek(it.start + 0.01);
                    }}
                    onPointerDown={(e) => startDrag(e, 'move-text', it.id, it.start)}
                    className={`absolute top-1 bottom-1 flex items-center overflow-hidden rounded-md border px-1.5 text-[10px] font-bold cursor-grab ${on ? 'border-amber-500 bg-amber-200 text-amber-950 ring-2 ring-amber-300/60' : 'border-amber-400/70 bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100'}`}
                    style={{ left: it.start * pps, width: Math.max(28, it.duration * pps - 2) }}
                  >
                    <Type className="me-1 w-3 h-3 shrink-0" />
                    <span className="truncate" dir="rtl">{it.text}</span>
                    <div onPointerDown={(e) => startDrag(e, 'resize-text', it.id, it.duration)} className="absolute inset-y-0 right-0 w-2 cursor-ew-resize bg-amber-500/50 hover:bg-amber-500" />
                  </div>
                );
              })}
            </div>

            {/* مسار الصوت */}
            <div className="relative mt-1.5 h-9 rounded-lg bg-slate-50 dark:bg-slate-800/50">
              {(project.musicStyle !== 'none' || project.musicSrc) && (
                <div className="absolute top-0.5 h-4 rounded bg-violet-200 dark:bg-violet-900/60 px-1.5 text-[9px] font-bold text-violet-900 dark:text-violet-200" style={{ left: 0, width: Math.max(0, total * pps - 2) }}>
                  ♪ {project.musicSrc ? project.musicName : MUSIC.find(([v]) => v === project.musicStyle)?.[1]}
                </div>
              )}
              {project.voiceSrc && (
                <div className="absolute bottom-0.5 h-4 rounded bg-emerald-200 dark:bg-emerald-900/60 px-1.5 text-[9px] font-bold text-emerald-900 dark:text-emerald-200" style={{ left: project.voiceOffset * pps, width: Math.max(40, (voiceDur || 3) * pps - 2) }}>
                  🎙 {project.voiceName}
                </div>
              )}
            </div>

            {/* المؤشر */}
            <div className="pointer-events-none absolute inset-y-0 z-10 w-px bg-rose-500" style={{ left: time * pps }}>
              <div className="absolute -top-0.5 -left-1.5 h-3 w-3 rounded-full bg-rose-500" />
            </div>
          </div>
        </div>
      </section>

      {result && (
        <section className={`${panel} space-y-3 p-4`}>
          <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">الفيديو جاهز ✓ — {result.label}</div>
          <video src={result.mp4Url || result.blobUrl} controls playsInline className={`mx-auto rounded-xl bg-black ${project.ratio === '9:16' ? 'max-h-[480px]' : 'max-h-[340px]'} max-w-full`} />
          <div className="flex flex-wrap justify-center gap-2">
            {result.mp4Url && (
              <a href={result.mp4Url} download={`janat-montage-${Date.now()}.mp4`} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white">
                <Download className="w-3.5 h-3.5" /> تنزيل MP4
              </a>
            )}
            <a href={result.blobUrl} download={`janat-montage-${Date.now()}.webm`} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-bold text-white">
              <Download className="w-3.5 h-3.5" /> تنزيل WebM
            </a>
            {result.thumbnailUrl && (
              <a href={result.thumbnailUrl} download className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                <Download className="w-3.5 h-3.5" /> غلاف
              </a>
            )}
            {(result.mp4Url || result.serverUrl) && product && (
              <button type="button" onClick={() => onPublishVideo((result.mp4Url || result.serverUrl) as string, product.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-3.5 py-2 text-xs font-bold text-white cursor-pointer">
                <Send className="w-3.5 h-3.5" /> ارسل للنشر
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
