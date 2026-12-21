/**
 * محرك المونتاج: نموذج المشروع + رسم الإطار عند أي لحظة + مزامنة الفيديو + الصوت + التصدير.
 * نفس دالة الرسم تُستعمل للمعاينة الحية وللتصدير، فما تراه هو ما يُسجَّل.
 */
import { COMPANY_PROFILE } from '../data/catalog.ts';
import {
  FONT_BODY,
  FONT_HEAD,
  blurred,
  clamp01,
  drawCover,
  drawWordsRTL,
  easeInOut,
  easeOut,
  fitLines,
  logoPlate,
  roundedPath,
  vignette,
} from './cinematicRenderer.ts';
import { getIdeaVideoResolution, loadIdeaImage, persistRecordedVideo, type IdeaVideoQuality, type IdeaVideoRatio } from './ideaVideoRenderer.ts';
import { scheduleMusic, type MusicStyle } from './musicEngine.ts';

export type FitMode = 'auto' | 'cover' | 'contain';
export type Motion = 'none' | 'zoomin' | 'zoomout' | 'panleft' | 'panright';
export type Transition = 'cut' | 'fade' | 'slide' | 'zoom';
export type TextPreset = 'title' | 'subtitle' | 'lowerthird' | 'price' | 'badge' | 'caption';
export type TextPos = 'top' | 'center' | 'bottom';
export type FilterId = 'none' | 'warm' | 'cool' | 'vivid' | 'bw';

export interface MontageClip {
  id: string;
  kind: 'image' | 'video';
  src: string;
  name: string;
  duration: number;
  trimIn: number;
  /** أقصى مدة متاحة (للفيديو) */
  maxDuration?: number;
  fit: FitMode;
  motion: Motion;
  transition: Transition;
}

export interface MontageText {
  id: string;
  text: string;
  start: number;
  duration: number;
  preset: TextPreset;
  pos: TextPos;
}

export interface MontageProject {
  ratio: IdeaVideoRatio;
  quality: IdeaVideoQuality;
  fps: 30 | 60;
  clips: MontageClip[];
  texts: MontageText[];
  musicStyle: MusicStyle;
  musicSrc?: string;
  musicName?: string;
  /** 0..100 */
  musicVolume: number;
  voiceSrc?: string;
  voiceName?: string;
  voiceVolume: number;
  voiceOffset: number;
  logo: boolean;
  phoneBar: boolean;
  outro: boolean;
  vignette: boolean;
  filter: FilterId;
  accent: string;
}

export const OUTRO_SEC = 3;
export const MIN_CLIP = 0.8;

export const uid = () => Math.random().toString(36).slice(2, 9);

export function defaultProject(): MontageProject {
  return {
    ratio: '9:16',
    quality: '1080p',
    fps: 30,
    clips: [],
    texts: [],
    musicStyle: 'arabic',
    musicVolume: 60,
    voiceVolume: 100,
    voiceOffset: 0,
    logo: true,
    phoneBar: true,
    outro: true,
    vignette: true,
    filter: 'none',
    accent: '#FBBF24',
  };
}

export interface Seg {
  clip: MontageClip;
  start: number;
  end: number;
  index: number;
}

export function segments(p: MontageProject): Seg[] {
  let t = 0;
  return p.clips.map((clip, index) => {
    const d = Math.max(MIN_CLIP, clip.duration);
    const seg = { clip, start: t, end: t + d, index };
    t += d;
    return seg;
  });
}

export const clipsTotal = (p: MontageProject) => p.clips.reduce((a, c) => a + Math.max(MIN_CLIP, c.duration), 0);
export const projectDuration = (p: MontageProject) => clipsTotal(p) + (p.outro && p.clips.length ? OUTRO_SEC : 0);

export interface MediaEntry {
  img?: HTMLImageElement;
  video?: HTMLVideoElement;
  w: number;
  h: number;
  ok: boolean;
}

export type MediaMap = Map<string, MediaEntry>;

export async function loadMedia(clip: MontageClip): Promise<MediaEntry> {
  if (clip.kind === 'image') {
    const img = await loadIdeaImage(clip.src);
    return img ? { img, w: img.naturalWidth, h: img.naturalHeight, ok: true } : { w: 0, h: 0, ok: false };
  }
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.crossOrigin = 'anonymous';
    v.onloadedmetadata = () => resolve({ video: v, w: v.videoWidth, h: v.videoHeight, ok: v.videoWidth > 0 });
    v.onerror = () => resolve({ w: 0, h: 0, ok: false });
    v.src = clip.src;
    v.load();
  });
}

export function videoDuration(m?: MediaEntry): number {
  const d = m?.video?.duration;
  return d && Number.isFinite(d) ? d : 0;
}

// ===================== مزامنة الفيديو =====================

export function syncVideos(p: MontageProject, media: MediaMap, t: number, playing: boolean): void {
  const segs = segments(p);
  const active = segs.find((s) => t >= s.start && t < s.end);
  for (const s of segs) {
    const m = media.get(s.clip.id);
    const v = m?.video;
    if (!v) continue;
    const prevActive = active && active.index === s.index + 1 && t - active.start < 0.55; // نترك السابق عند آخر لقطة أثناء الانتقال
    if (active && active.index === s.index) {
      const want = s.clip.trimIn + (t - s.start);
      if (playing) {
        if (v.paused) {
          try {
            v.currentTime = want;
          } catch {
            /* ignore */
          }
          void v.play().catch(() => {});
        } else if (Math.abs(v.currentTime - want) > 0.4) {
          try {
            v.currentTime = want;
          } catch {
            /* ignore */
          }
        }
      } else {
        if (!v.paused) v.pause();
        if (Math.abs(v.currentTime - want) > 0.05) {
          try {
            v.currentTime = want;
          } catch {
            /* ignore */
          }
        }
      }
    } else {
      if (!v.paused) v.pause();
      if (prevActive) {
        const endT = s.clip.trimIn + (s.end - s.start);
        if (Math.abs(v.currentTime - endT) > 0.1) {
          try {
            v.currentTime = Math.max(0, endT - 0.05);
          } catch {
            /* ignore */
          }
        }
      }
    }
  }
}

export function pauseAllVideos(media: MediaMap): void {
  media.forEach((m) => m.video?.pause());
}

// ===================== رسم الإطار =====================

const scratch: { c: HTMLCanvasElement | null } = { c: null };

function videoBlur(v: HTMLVideoElement): HTMLCanvasElement {
  if (!scratch.c) scratch.c = document.createElement('canvas');
  const c = scratch.c;
  c.width = 40;
  c.height = Math.max(24, Math.round((40 * (v.videoHeight || 9)) / (v.videoWidth || 16)));
  const cx = c.getContext('2d');
  if (cx) cx.drawImage(v, 0, 0, c.width, c.height);
  return c;
}

function drawLayer(
  ctx: CanvasRenderingContext2D,
  clip: MontageClip,
  m: MediaEntry | undefined,
  local: number,
  w: number,
  h: number,
  alpha: number,
) {
  if (!m || !m.ok) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const src = (m.img || m.video) as CanvasImageSource | undefined;
  if (!src) return;
  const iw = m.w;
  const ih = m.h;
  const e = easeInOut(local / Math.max(0.1, clip.duration));
  let zoom = 1;
  let panX = 0;
  if (clip.motion === 'zoomin') zoom = 1.02 + 0.14 * e;
  else if (clip.motion === 'zoomout') zoom = 1.16 - 0.14 * e;
  else if (clip.motion === 'panleft') {
    zoom = 1.12;
    panX = (0.5 - e) * w * 0.08;
  } else if (clip.motion === 'panright') {
    zoom = 1.12;
    panX = (e - 0.5) * w * 0.08;
  }
  const matches = Math.abs(Math.log(iw / ih / (w / h))) < 0.22;
  const mode = clip.fit === 'auto' ? (matches ? 'cover' : 'contain') : clip.fit;

  ctx.save();
  ctx.globalAlpha *= alpha;
  if (mode === 'cover') {
    drawCover(ctx, src, iw, ih, w, h, zoom, panX, 0);
  } else {
    const b = m.img ? blurred(m.img) : videoBlur(m.video as HTMLVideoElement);
    drawCover(ctx, b, b.width, b.height, w, h, 1.25);
    ctx.fillStyle = 'rgba(2,6,23,0.4)';
    ctx.fillRect(0, 0, w, h);
    const portrait = h > w * 1.1;
    const bx = w * 0.05;
    const bw = w * 0.9;
    const by = h * (portrait ? 0.1 : 0.07);
    const bh = h * (portrait ? 0.62 : 0.8);
    const fit = Math.min(bw / iw, bh / ih) * (clip.motion === 'none' ? 1 : 0.94 + 0.06 * zoom);
    const dw = iw * fit;
    const dh = ih * fit;
    const dx = bx + (bw - dw) / 2 + panX * 0.4;
    const dy = by + (bh - dh) / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = Math.round(w * 0.03);
    ctx.shadowOffsetY = Math.round(w * 0.012);
    ctx.fillStyle = '#fff';
    roundedPath(ctx, dx, dy, dw, dh, w * 0.02);
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundedPath(ctx, dx, dy, dw, dh, w * 0.02);
    ctx.clip();
    ctx.drawImage(src, dx, dy, dw, dh);
    ctx.restore();
  }
  ctx.restore();
}

const FILTERS: Record<FilterId, string> = {
  none: 'none',
  warm: 'sepia(0.28) saturate(1.2) contrast(1.05)',
  cool: 'hue-rotate(-12deg) saturate(1.1) brightness(1.03)',
  vivid: 'saturate(1.35) contrast(1.12)',
  bw: 'grayscale(1) contrast(1.1)',
};

function drawText(ctx: CanvasRenderingContext2D, it: MontageText, t: number, w: number, h: number, fz: (n: number) => number, accent: string) {
  const local = t - it.start;
  if (local < 0 || local > it.duration) return;
  const inn = easeOut(local / 0.35);
  const out = 1 - easeOut((local - (it.duration - 0.3)) / 0.3);
  const a = clamp01(Math.min(inn, out));
  if (a <= 0.01) return;
  const yBase = it.pos === 'top' ? h * 0.2 : it.pos === 'center' ? h * 0.47 : h * 0.74;
  const text = it.text.trim();
  if (!text) return;

  ctx.save();
  ctx.globalAlpha = a;
  ctx.direction = 'rtl';
  ctx.textBaseline = 'alphabetic';

  if (it.preset === 'title') {
    const fit = fitLines(ctx, text, w * 0.86, 3, fz(58), fz(30), 800, FONT_HEAD);
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = fz(12);
    ctx.font = `800 ${fit.px}px ${FONT_HEAD}`;
    drawWordsRTL(ctx, fit.lines, w / 2, yBase, fit.px * 1.35, () => '#FFFFFF', (gi) => easeOut((local - gi * 0.06) * 5), (gi) => (1 - easeOut((local - gi * 0.06) * 5)) * fz(28));
    ctx.shadowBlur = 0;
    ctx.fillStyle = accent;
    ctx.fillRect(w / 2 - fz(50), yBase + (fit.lines.length - 1) * fit.px * 1.35 + fz(16), fz(100) * easeOut(local * 3), fz(6));
  } else if (it.preset === 'subtitle' || it.preset === 'caption') {
    const size = it.preset === 'caption' ? 30 : 34;
    const fit = fitLines(ctx, text, w * 0.8, 3, fz(size), fz(20), 700, FONT_BODY);
    const lh = fit.px * 1.5;
    const boxH = fit.lines.length * lh + fz(30);
    const y0 = it.pos === 'top' ? h * 0.12 : it.pos === 'center' ? h * 0.5 - boxH / 2 : h * 0.8 - boxH;
    ctx.fillStyle = 'rgba(2,6,23,0.66)';
    roundedPath(ctx, w * 0.07, y0, w * 0.86, boxH, fz(22));
    ctx.fill();
    ctx.font = `700 ${fit.px}px ${FONT_BODY}`;
    if (it.preset === 'caption') {
      const totalWords = fit.lines.reduce((s, l) => s + l.split(/\s+/).filter(Boolean).length, 0);
      const spoken = clamp01(local / Math.max(0.5, it.duration - 0.2)) * totalWords;
      drawWordsRTL(ctx, fit.lines, w / 2, y0 + fz(15) + fit.px * 1.05, lh, (gi) => (gi === Math.floor(spoken) ? '#FDE047' : '#FFFFFF'), (gi) => (gi <= spoken ? 1 : 0.5), () => 0);
    } else {
      drawWordsRTL(ctx, fit.lines, w / 2, y0 + fz(15) + fit.px * 1.05, lh, () => '#FFFFFF', () => 1, () => 0);
    }
  } else if (it.preset === 'lowerthird') {
    const fit = fitLines(ctx, text, w * 0.7, 2, fz(36), fz(22), 800, FONT_HEAD);
    const bh = fit.lines.length * fit.px * 1.35 + fz(26);
    const slide = (1 - inn) * w * 0.35;
    const y0 = it.pos === 'top' ? h * 0.14 : it.pos === 'center' ? h * 0.46 : h * 0.76 - bh;
    const x1 = w * 0.94 + slide;
    const g = ctx.createLinearGradient(x1 - w * 0.8, 0, x1, 0);
    g.addColorStop(0, 'rgba(2,6,23,0)');
    g.addColorStop(0.25, 'rgba(2,6,23,0.78)');
    g.addColorStop(1, 'rgba(2,6,23,0.85)');
    ctx.fillStyle = g;
    ctx.fillRect(x1 - w * 0.8, y0, w * 0.8, bh);
    ctx.fillStyle = accent;
    ctx.fillRect(x1, y0, fz(10), bh);
    ctx.font = `800 ${fit.px}px ${FONT_HEAD}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    fit.lines.forEach((ln, i) => ctx.fillText(ln, x1 - fz(20), y0 + fz(13) + fit.px * 1.05 + i * fit.px * 1.35));
  } else if (it.preset === 'price') {
    const fit = fitLines(ctx, text, w * 0.6, 1, fz(64), fz(30), 800, FONT_HEAD);
    ctx.font = `800 ${fit.px}px ${FONT_HEAD}`;
    const tw = ctx.measureText(fit.lines[0] || '').width + fz(70);
    const bh = fit.px * 1.75;
    const s = 0.6 + 0.4 * (1 - Math.pow(1 - clamp01(local / 0.45), 3)) + Math.sin(local * 5) * 0.012;
    ctx.translate(w / 2, yBase);
    ctx.scale(s, s);
    ctx.fillStyle = accent;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = fz(18);
    roundedPath(ctx, -tw / 2, -bh / 2, tw, bh, bh / 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#111827';
    ctx.textAlign = 'center';
    ctx.fillText(fit.lines[0] || '', 0, fit.px * 0.34);
  } else {
    // badge
    ctx.font = `800 ${fz(26)}px ${FONT_BODY}`;
    const tw = ctx.measureText(text).width + fz(44);
    const bh = fz(52);
    const x0 = w - tw - fz(26) + (1 - inn) * tw;
    const y0 = fz(120);
    ctx.fillStyle = accent;
    roundedPath(ctx, x0, y0, tw, bh, fz(14));
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.textAlign = 'center';
    ctx.fillText(text, x0 + tw / 2, y0 + bh * 0.68);
  }
  ctx.restore();
}

function drawOutro(ctx: CanvasRenderingContext2D, p: MontageProject, media: MediaMap, logo: HTMLImageElement | null, local: number, w: number, h: number, fz: (n: number) => number) {
  const last = p.clips[p.clips.length - 1];
  const m = last ? media.get(last.id) : undefined;
  ctx.fillStyle = '#0b1224';
  ctx.fillRect(0, 0, w, h);
  if (m?.ok) {
    const b = m.img ? blurred(m.img) : videoBlur(m.video as HTMLVideoElement);
    drawCover(ctx, b, b.width, b.height, w, h, 1.3 + local * 0.03);
  }
  ctx.fillStyle = 'rgba(2,6,23,0.74)';
  ctx.fillRect(0, 0, w, h);
  const e = easeOut(local * 2.2);
  const portrait = h > w * 1.1;
  const plate = fz(portrait ? 150 : 120);
  ctx.save();
  ctx.globalAlpha = e;
  logoPlate(ctx, logo, w / 2 - plate / 2, h * (portrait ? 0.15 : 0.1), plate, fz(30));
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = `800 ${fz(36)}px ${FONT_HEAD}`;
  ctx.fillText(COMPANY_PROFILE.name, w / 2, h * (portrait ? 0.15 : 0.1) + plate + fz(60));
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `600 ${fz(24)}px ${FONT_BODY}`;
  const addr = fitLines(ctx, COMPANY_PROFILE.address, w * 0.84, 2, fz(24), fz(18), 600, FONT_BODY);
  addr.lines.forEach((ln, i) => ctx.fillText(ln, w / 2, h * (portrait ? 0.15 : 0.1) + plate + fz(104) + i * fz(34)));
  const pulse = 1 + Math.sin(local * Math.PI * 4) * 0.03;
  ctx.translate(w / 2, h * (portrait ? 0.6 : 0.66));
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#15803d';
  roundedPath(ctx, -w * 0.4, -fz(56), w * 0.8, fz(112), fz(24));
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.direction = 'ltr';
  ctx.font = `800 ${fz(portrait ? 54 : 44)}px "JetBrains Mono","DejaVu Sans Mono",monospace`;
  ctx.fillText(COMPANY_PROFILE.phone, 0, fz(18));
  ctx.restore();
}

export function drawMontageFrame(
  ctx: CanvasRenderingContext2D,
  p: MontageProject,
  media: MediaMap,
  logo: HTMLImageElement | null,
  t: number,
  w: number,
  h: number,
): void {
  const scale = Math.min(w, h) / 720;
  const fz = (n: number) => Math.round(n * scale);
  ctx.save();
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = 'alphabetic';

  const segs = segments(p);
  const total = clipsTotal(p);
  const inOutro = p.outro && segs.length > 0 && t >= total;

  if (!segs.length) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#64748b';
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.font = `700 ${fz(30)}px ${FONT_BODY}`;
    ctx.fillText('أضف صوراً أو مقاطع للبدء', w / 2, h / 2);
    ctx.restore();
    return;
  }

  const filter = FILTERS[p.filter];
  if (!inOutro) {
    const seg = segs.find((s) => t >= s.start && t < s.end) || segs[segs.length - 1];
    const local = Math.min(seg.end - seg.start, Math.max(0, t - seg.start));
    const trLen = Math.min(0.55, (seg.end - seg.start) * 0.5);
    const prev = seg.index > 0 ? segs[seg.index - 1] : null;
    if ('filter' in ctx) (ctx as CanvasRenderingContext2D & { filter: string }).filter = filter;

    if (prev && seg.clip.transition !== 'cut' && local < trLen) {
      const k = easeInOut(local / trLen);
      drawLayer(ctx, prev.clip, media.get(prev.clip.id), prev.end - prev.start, w, h, 1);
      ctx.save();
      if (seg.clip.transition === 'fade') {
        ctx.globalAlpha = k;
      } else if (seg.clip.transition === 'slide') {
        ctx.translate((1 - k) * w, 0);
      } else if (seg.clip.transition === 'zoom') {
        ctx.globalAlpha = k;
        const s = 1.35 - 0.35 * k;
        ctx.translate(w / 2, h / 2);
        ctx.scale(s, s);
        ctx.translate(-w / 2, -h / 2);
      }
      drawLayer(ctx, seg.clip, media.get(seg.clip.id), local, w, h, 1);
      ctx.restore();
    } else {
      drawLayer(ctx, seg.clip, media.get(seg.clip.id), local, w, h, 1);
    }
    if ('filter' in ctx) (ctx as CanvasRenderingContext2D & { filter: string }).filter = 'none';
    if (p.vignette) vignette(ctx, w, h, 0.34);
  } else {
    drawOutro(ctx, p, media, logo, t - total, w, h, fz);
  }

  if (!inOutro) {
    p.texts.forEach((it) => drawText(ctx, it, t, w, h, fz, p.accent));
    if (p.phoneBar) {
      const bh = fz(54);
      ctx.fillStyle = 'rgba(21,128,61,0.96)';
      ctx.fillRect(0, h - bh, w, bh);
      ctx.fillStyle = '#fff';
      ctx.textBaseline = 'middle';
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.font = `800 ${fz(24)}px "JetBrains Mono","DejaVu Sans Mono",monospace`;
      ctx.fillText(COMPANY_PROFILE.phone, fz(24), h - bh / 2);
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.font = `700 ${fz(19)}px ${FONT_BODY}`;
      ctx.fillText(COMPANY_PROFILE.name, w - fz(24), h - bh / 2);
      ctx.textBaseline = 'alphabetic';
    }
    if (p.logo) logoPlate(ctx, logo, w - fz(86), fz(34), fz(62), fz(14));
  }
  ctx.restore();
}

// ===================== الصوت والتصدير =====================

async function decode(ctx: AudioContext, src: string): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(src);
    const arr = await res.arrayBuffer();
    return await ctx.decodeAudioData(arr);
  } catch {
    return null;
  }
}

async function buildAudio(p: MontageProject, total: number): Promise<{ stream: MediaStream | null; cleanup: () => void }> {
  const hasMusic = p.musicStyle !== 'none' || Boolean(p.musicSrc);
  if (!hasMusic && !p.voiceSrc) return { stream: null, cleanup: () => {} };
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    await ctx.resume().catch(() => {});
    const dest = ctx.createMediaStreamDestination();
    const hasVoice = Boolean(p.voiceSrc);
    const musicVol = (p.musicVolume / 100) * (hasVoice ? 0.38 : 1);

    if (p.musicSrc) {
      const buf = await decode(ctx, p.musicSrc);
      if (buf) {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = ctx.createGain();
        const t0 = ctx.currentTime + 0.05;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.9 * musicVol, t0 + 0.6);
        g.gain.setValueAtTime(0.9 * musicVol, t0 + total - 1.4);
        g.gain.linearRampToValueAtTime(0.0001, t0 + total);
        src.connect(g);
        g.connect(dest);
        src.start(t0);
      }
    } else if (p.musicStyle !== 'none') {
      const hits = segments(p).filter((s) => s.index > 0 && s.clip.transition !== 'cut').map((s) => s.start);
      scheduleMusic(ctx, dest, { style: p.musicStyle, totalSec: total, gain: 0.9 * musicVol, hits });
    }

    if (p.voiceSrc) {
      const buf = await decode(ctx, p.voiceSrc);
      if (buf) {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const g = ctx.createGain();
        g.gain.value = (p.voiceVolume / 100) * 1.1;
        src.connect(g);
        g.connect(dest);
        src.start(ctx.currentTime + 0.05 + Math.max(0, p.voiceOffset));
      }
    }
    return { stream: dest.stream, cleanup: () => void ctx.close().catch(() => {}) };
  } catch {
    return { stream: null, cleanup: () => {} };
  }
}

export interface ExportResult {
  blobUrl: string;
  mp4Url?: string;
  thumbnailUrl?: string;
  serverUrl?: string;
  label: string;
}

export async function exportMontage(
  p: MontageProject,
  media: MediaMap,
  onProgress: (pct: number) => void,
  shouldCancel: () => boolean,
): Promise<ExportResult | null> {
  const { w, h } = getIdeaVideoResolution(p.ratio, p.quality);
  const total = projectDuration(p);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unsupported');
  const logo = await loadIdeaImage(COMPANY_PROFILE.logoUrl);

  const { stream: audio, cleanup } = await buildAudio(p, total);
  const cs = canvas.captureStream(p.fps);
  const vt = cs.getVideoTracks()[0] as unknown as { requestFrame?: () => void };
  const tracks = [...cs.getVideoTracks()];
  if (audio) tracks.push(...audio.getAudioTracks());
  const mimes = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const mime = mimes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
  const rec = new MediaRecorder(new MediaStream(tracks), { mimeType: mime, videoBitsPerSecond: p.quality === '1080p' ? 8_000_000 : 4_800_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);

  return new Promise<ExportResult | null>((resolve) => {
    let cancelled = false;
    rec.onstop = async () => {
      cleanup();
      pauseAllVideos(media);
      if (cancelled) return resolve(null);
      const blob = new Blob(chunks, { type: mime });
      const saved = await persistRecordedVideo(blob, p.fps, `video_montage_${Date.now()}`);
      resolve({
        blobUrl: URL.createObjectURL(blob),
        mp4Url: saved.mp4Url,
        thumbnailUrl: saved.thumbnailUrl,
        serverUrl: saved.serverMediaUrl,
        label: `${w}×${h} · ${p.fps}fps · ${total.toFixed(1)}ث`,
      });
    };
    rec.start(250);
    const t0 = performance.now();
    const step = (now: number) => {
      const t = (now - t0) / 1000;
      if (shouldCancel()) {
        cancelled = true;
        rec.stop();
        return;
      }
      const tt = Math.min(total, t);
      syncVideos(p, media, tt, true);
      drawMontageFrame(ctx, p, media, logo, tt, w, h);
      vt?.requestFrame?.();
      onProgress(Math.round((tt / total) * 100));
      if (t < total) requestAnimationFrame(step);
      else setTimeout(() => rec.stop(), 150);
    };
    requestAnimationFrame(step);
  });
}
