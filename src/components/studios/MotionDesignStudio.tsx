import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Pause, Play, Waves } from 'lucide-react';
import { COMPANY_PROFILE } from '../../data/catalog.ts';

type MotionTemplate = 'reveal' | 'kinetic' | 'pulse';

const PALETTES: Record<string, { bg1: string; bg2: string; accent: string; accent2: string; text: string }> = {
  obsidian: { bg1: '#05070d', bg2: '#0f172a', accent: '#3b82f6', accent2: '#8b5cf6', text: '#ffffff' },
  cyan: { bg1: '#040a10', bg2: '#0c1f2e', accent: '#22d3ee', accent2: '#3b82f6', text: '#f0f9ff' },
  violet: { bg1: '#090512', bg2: '#1e1036', accent: '#a855f7', accent2: '#ec4899', text: '#faf5ff' },
  gold: { bg1: '#090806', bg2: '#1f180c', accent: '#f59e0b', accent2: '#facc15', text: '#fffbeb' },
};

export const MotionDesignStudio: React.FC<{ isEn: boolean }> = ({ isEn }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const [template, setTemplate] = useState<MotionTemplate>('reveal');
  const [paletteKey, setPaletteKey] = useState<keyof typeof PALETTES>('obsidian');
  const [headline, setHeadline] = useState(COMPANY_PROFILE.name);
  const [subline, setSubline] = useState(isEn ? 'Industrial Pumps & Engineering Excellence' : 'مضخات صناعية · جودة أصلية · ضمان معتمد');
  const [durationSec, setDurationSec] = useState(4);
  const [playing, setPlaying] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState('');

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = '/nexus-icon.png';
    img.onload = () => {
      logoImgRef.current = img;
    };
  }, []);

  const drawFrame = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
    const p = PALETTES[paletteKey] || PALETTES.obsidian;
    const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, w * 0.7);
    bgGrad.addColorStop(0, p.bg2);
    bgGrad.addColorStop(1, p.bg1);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle animated grid / geometric arcs
    ctx.save();
    ctx.strokeStyle = `${p.accent}33`;
    ctx.lineWidth = 2;
    const ringRadius = 110 + Math.sin(t * Math.PI * 2) * 18;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, ringRadius + t * 90, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `${p.accent2}2b`;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, ringRadius + 55 + Math.cos(t * Math.PI * 2) * 20, t * 2, t * 2 + Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();

    if (template === 'reveal') {
      const k = ease(t * 2.2);
      ctx.save();
      ctx.globalAlpha = k;
      const logoSize = 118 * (0.85 + 0.15 * k);
      if (logoImgRef.current) {
        ctx.drawImage(logoImgRef.current, w / 2 - logoSize / 2, h * 0.22 - logoSize / 2 + (1 - k) * 30, logoSize, logoSize);
      }
      ctx.restore();

      const tk = ease((t - 0.18) * 2.2);
      ctx.save();
      ctx.globalAlpha = tk;
      ctx.fillStyle = p.text;
      ctx.font = 'bold 54px Cairo, Tajawal, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(headline, w / 2, h * 0.56 + (1 - tk) * 28);

      // Sweeping accent bar
      const barW = 280 * tk;
      const lg = ctx.createLinearGradient(w / 2 - barW / 2, 0, w / 2 + barW / 2, 0);
      lg.addColorStop(0, p.accent);
      lg.addColorStop(1, p.accent2);
      ctx.fillStyle = lg;
      ctx.fillRect(w / 2 - barW / 2, h * 0.62, barW, 5);

      ctx.fillStyle = 'rgba(226,232,240,0.85)';
      ctx.font = '600 28px Tajawal, sans-serif';
      ctx.fillText(subline, w / 2, h * 0.72 + (1 - tk) * 18);
      ctx.restore();
    } else if (template === 'kinetic') {
      const words = headline.split(/\s+/).filter(Boolean);
      const step = 1 / Math.max(1, words.length);
      ctx.textAlign = 'center';
      words.forEach((word, i) => {
        const local = ease((t - i * step * 0.65) * 3);
        const offsetX = (i % 2 === 0 ? -1 : 1) * (1 - local) * 180;
        ctx.save();
        ctx.globalAlpha = local;
        ctx.fillStyle = i % 2 === 0 ? p.text : p.accent;
        ctx.font = '800 64px Cairo, sans-serif';
        const yBase = h * 0.34 + i * 74 - (words.length > 3 ? (words.length - 3) * 24 : 0);
        ctx.fillText(word, w / 2 + offsetX, yBase);
        ctx.restore();
      });
      ctx.save();
      ctx.globalAlpha = ease((t - 0.45) * 2.5);
      ctx.fillStyle = 'rgba(226,232,240,0.82)';
      ctx.font = '600 26px Tajawal, sans-serif';
      ctx.fillText(subline, w / 2, h * 0.84);
      ctx.restore();
    } else {
      // Pulse geometric shapes + center brand card
      const count = 12;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + t * Math.PI * 2;
        const rx = w / 2 + Math.cos(angle) * 250;
        const ry = h / 2 + Math.sin(angle) * 160;
        ctx.fillStyle = i % 2 === 0 ? `${p.accent}66` : `${p.accent2}66`;
        ctx.beginPath();
        ctx.arc(rx, ry, 10 + Math.sin(t * Math.PI * 4 + i) * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = p.text;
      ctx.font = '800 58px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(headline, w / 2, h * 0.48);
      ctx.fillStyle = p.accent;
      ctx.font = '600 28px Tajawal, sans-serif';
      ctx.fillText(subline, w / 2, h * 0.6);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();
    const render = (now: number) => {
      const elapsed = ((now - start) / 1000) % durationSec;
      const t = playing ? elapsed / durationSec : 0.72;
      drawFrame(ctx, canvas.width, canvas.height, t);
      if (playing) raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [template, paletteKey, headline, subline, durationSec, playing]);

  const handleExportWebM = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      setExportMsg(isEn ? 'MediaRecorder not supported in this browser.' : 'المتصفح الحالي لا يدعم تصدير WebM.');
      return;
    }
    setExporting(true);
    setExportMsg('');
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context unavailable');
      const stream = canvas.captureStream(30);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });
      recorder.start();

      const totalFrames = durationSec * 30;
      for (let i = 0; i <= totalFrames; i++) {
        drawFrame(ctx, canvas.width, canvas.height, i / totalFrames);
        await new Promise((r) => setTimeout(r, 1000 / 30));
      }
      recorder.stop();
      const blob = await done;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nexus-motion-${Date.now()}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setExportMsg(isEn ? 'WebM video exported successfully.' : 'تم تصدير فيديو الموشن WebM بنجاح.');
    } catch (e: any) {
      setExportMsg(e?.message || 'تعذر التصدير.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div className="xl:col-span-4 studio-card p-4 space-y-3.5 h-fit">
        <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
          <Waves className="h-4 w-4 text-cyan-400" />
          <span>{isEn ? 'Motion Controls' : 'إعدادات الحركة'}</span>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-500 dark:text-slate-400">{isEn ? 'Template' : 'قالب الحركة'}</span>
          <select
            value={template}
            onChange={(e) => setTemplate(e.target.value as MotionTemplate)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white"
          >
            <option value="reveal">{isEn ? 'Logo Reveal & Title' : 'كشف الشعار والعنوان'}</option>
            <option value="kinetic">{isEn ? 'Kinetic Typography' : 'تايبوغرافي متحرك'}</option>
            <option value="pulse">{isEn ? 'Geometric Pulse' : 'حلقات هندسية نابضة'}</option>
          </select>
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-500 dark:text-slate-400">{isEn ? 'Headline' : 'العنوان الرئيسي'}</span>
          <input
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-500 dark:text-slate-400">{isEn ? 'Subtitle' : 'النص الفرعي'}</span>
          <input
            value={subline}
            onChange={(e) => setSubline(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">{isEn ? 'Palette' : 'الألوان'}</span>
            <select
              value={paletteKey}
              onChange={(e) => setPaletteKey(e.target.value as any)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="obsidian">Obsidian Blue</option>
              <option value="cyan">Electric Cyan</option>
              <option value="violet">Royal Violet</option>
              <option value="gold">Amber Gold</option>
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">{isEn ? 'Duration' : 'المدة'}</span>
            <select
              value={durationSec}
              onChange={(e) => setDurationSec(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value={3}>3s</option>
              <option value={4}>4s</option>
              <option value={6}>6s</option>
            </select>
          </label>
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? (isEn ? 'Pause' : 'إيقاف') : (isEn ? 'Play' : 'تشغيل')}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportWebM}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl titan-btn-primary py-2.5 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {exporting ? (isEn ? 'Rendering...' : 'جاري التصدير...') : (isEn ? 'Export WebM' : 'تصدير فيديو WebM')}
          </button>
        </div>

        {exportMsg && <p className="text-xs font-semibold text-emerald-500">{exportMsg}</p>}
      </div>

      <div className="xl:col-span-8 studio-card p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {isEn ? 'Motion Preview Canvas (1280×720 · 30fps)' : 'معاينة الموشن (1280×720 · 30fps)'}
          </span>
          <span className="font-mono">{durationSec}s</span>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-black">
          <canvas ref={canvasRef} width={1280} height={720} className="w-full aspect-video block" />
        </div>
      </div>
    </div>
  );
};
