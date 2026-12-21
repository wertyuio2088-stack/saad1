import { COMPANY_PROFILE } from '../data/catalog.ts';
import { CINEMATIC_TIMELINE, drawCinematicFrame } from './cinematicRenderer.ts';
import { scheduleMusic, type MusicStyle } from './musicEngine.ts';
import { measureMs, pickSafeSettings } from './renderGuard.ts';
import type { IdeaFactoryResult } from '../types.ts';

export type IdeaVideoRatio = '9:16' | '1:1' | '16:9';
export type IdeaVideoTheme =
  | 'royal-blue'
  | 'emerald-gold'
  | 'obsidian-vip'
  | 'crimson-fire'
  | 'clean-white'
  | 'titanium-cyan'
  | 'desert-amber';
export type IdeaVideoQuality = '720p' | '1080p';
export type IdeaVideoStyle = 'cinematic' | 'classic';

export type IdeaAudioMode = 'auto' | 'corporate' | 'energetic' | 'cinematic' | 'arabic' | 'none';

export interface IdeaVideoRenderOptions {
  result: IdeaFactoryResult;
  productImageUrl?: string;
  extraImages?: string[];
  voiceoverUrl?: string;
  ratio: IdeaVideoRatio;
  theme?: IdeaVideoTheme;
  durationSec?: number;
  quality?: IdeaVideoQuality;
  fps?: 30 | 60;
  audioMode?: IdeaAudioMode;
  /** cinematic (الافتراضي): صور ملء الشاشة + حركة كاميرا. classic: القالب القديم */
  style?: IdeaVideoStyle;
  mixAmbientWithVoice?: boolean;
  onProgress?: (percent: number) => void;
}

export interface IdeaVideoRenderOutput {
  localBlobUrl: string;
  serverMediaUrl?: string;
  mp4Url?: string;
  thumbnailUrl?: string;
  resolutionLabel: string;
  fps: number;
  /** ملاحظة إذا خُفّضت الإعدادات تلقائياً */
  note?: string;
}

const THEME_PALETTES: Record<
  IdeaVideoTheme,
  { primary: string; secondary: string; accent: string; darkBg1: string; darkBg2: string; lightTint: string }
> = {
  'royal-blue': {
    primary: '#1E3A8A',
    secondary: '#15803D',
    accent: '#38BDF8',
    darkBg1: '#0F172A',
    darkBg2: '#1E293B',
    lightTint: '#EFF6FF',
  },
  'emerald-gold': {
    primary: '#065F46',
    secondary: '#B45309',
    accent: '#FBBF24',
    darkBg1: '#022C22',
    darkBg2: '#064E3B',
    lightTint: '#ECFDF5',
  },
  'obsidian-vip': {
    primary: '#0F172A',
    secondary: '#D97706',
    accent: '#FDE047',
    darkBg1: '#090D16',
    darkBg2: '#111827',
    lightTint: '#F8FAFC',
  },
  'crimson-fire': {
    primary: '#991B1B',
    secondary: '#1E3A8A',
    accent: '#FB923C',
    darkBg1: '#1F0A0A',
    darkBg2: '#3B0D0C',
    lightTint: '#FEF2F2',
  },
  'clean-white': {
    primary: '#1D4ED8',
    secondary: '#047857',
    accent: '#0EA5E9',
    darkBg1: '#1E293B',
    darkBg2: '#334155',
    lightTint: '#F8FAFC',
  },
  'titanium-cyan': {
    primary: '#0E7490',
    secondary: '#1D4ED8',
    accent: '#22D3EE',
    darkBg1: '#082F49',
    darkBg2: '#0F172A',
    lightTint: '#ECFEFF',
  },
  'desert-amber': {
    primary: '#92400E',
    secondary: '#065F46',
    accent: '#F59E0B',
    darkBg1: '#1C1917',
    darkBg2: '#292524',
    lightTint: '#FFFBEB',
  },
};

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
}


/** يحفظ تسجيل المتصفح على الخادم ويحوّله لـ H.264/AAC بمعدل فريمات ثابت (يستعمله الفيديو السينمائي والمونتاج) */
export async function persistRecordedVideo(
  blob: Blob,
  fps: number,
  prefix: string,
): Promise<{ serverMediaUrl?: string; mp4Url?: string; thumbnailUrl?: string }> {
  let serverMediaUrl: string | undefined;
  let mp4Url: string | undefined;
  let thumbnailUrl: string | undefined;
  try {
    const dataUrl = await new Promise<string>((resData) => {
      const reader = new FileReader();
      reader.onloadend = () => resData(typeof reader.result === 'string' ? reader.result : '');
      reader.readAsDataURL(blob);
    });
    if (!dataUrl) return {};
    const saveRes = await fetch('/api/media/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, prefix }),
    });
    if (!saveRes.ok) return {};
    const json = await saveRes.json();
    if (!json.url) return {};
    serverMediaUrl = json.url;
    const isMp4Name = String(json.url).endsWith('.mp4');
    const convRes = await fetch('/api/media/convert-mp4', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mediaUrl: json.url, onlyIfNeeded: true, fps }),
    });
    if (convRes.ok) {
      const convJson = await convRes.json();
      if (convJson.mp4Url) {
        mp4Url = convJson.mp4Url;
        serverMediaUrl = convJson.mp4Url;
        thumbnailUrl = convJson.thumbnailUrl;
      }
    } else if (isMp4Name) {
      mp4Url = json.url;
    }
  } catch {
    // الرابط المحلي يبقى يعمل بدون خادم
  }
  return { serverMediaUrl, mp4Url, thumbnailUrl };
}

export function loadIdeaImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function getIdeaVideoResolution(ratio: IdeaVideoRatio, quality: IdeaVideoQuality) {
  if (quality === '1080p') {
    if (ratio === '9:16') return { w: 1080, h: 1920, scale: 1.5 };
    if (ratio === '16:9') return { w: 1920, h: 1080, scale: 1.5 };
    return { w: 1080, h: 1080, scale: 1.2 };
  }
  if (ratio === '9:16') return { w: 720, h: 1280, scale: 1 };
  if (ratio === '16:9') return { w: 1280, h: 720, scale: 1 };
  return { w: 900, h: 900, scale: 1 };
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 2): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    } else {
      cur = test;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

export interface IdeaFrameDrawParams {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  scale: number;
  p: number;
  result: IdeaFactoryResult;
  ratio: IdeaVideoRatio;
  theme: IdeaVideoTheme;
  audioMode: IdeaAudioMode;
  logoImg: HTMLImageElement | null;
  galleryImgs: HTMLImageElement[];
  style?: IdeaVideoStyle;
}

export function drawIdeaVideoFrame({
  ctx,
  w,
  h,
  scale,
  p,
  result,
  ratio,
  theme,
  audioMode,
  logoImg,
  galleryImgs,
  style = 'cinematic',
}: IdeaFrameDrawParams): void {
  const palette = THEME_PALETTES[theme] || THEME_PALETTES['royal-blue'];
  if (style === 'cinematic') {
    drawCinematicFrame({ ctx, w, h, scale, p, result, palette, logoImg, galleryImgs });
    return;
  }
  const fz = (px: number) => Math.round(px * scale);

  const drawBokehParticles = (phase: number, colorHex: string, alpha = 0.14) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colorHex;
    for (let i = 0; i < 12; i++) {
      const bx = ((Math.sin(i * 1.9 + phase * 3.1) + 1) * 0.5) * w;
      const by = ((Math.cos(i * 2.3 + phase * 2.4) + 1) * 0.5) * h;
      const r = (16 + (i % 4) * 11) * scale;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const drawHydraulicWave = (phase: number, yBase: number, colorHex: string) => {
    ctx.save();
    ctx.strokeStyle = colorHex;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = Math.max(2, 2.5 * scale);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 24 * scale) {
      const y = yBase + Math.sin(x * 0.012 + phase * 10) * fz(14);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  // Top progress strip
  ctx.fillStyle = palette.primary;
  ctx.fillRect(0, 0, w, fz(12));
  ctx.fillStyle = palette.secondary;
  ctx.fillRect(0, fz(12), w * p, fz(6));

  // Stage 1: Intro Hook (0 - 0.15)
  if (p < 0.15) {
    const local = easeOutCubic(p / 0.15);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(1, palette.lightTint);
    ctx.fillStyle = grad;
    ctx.fillRect(0, fz(18), w, h - fz(18));
    drawBokehParticles(p, palette.accent, 0.12);
    drawHydraulicWave(p, h * 0.88, palette.primary);

    if (logoImg) {
      const lh = (ratio === '16:9' ? 145 : 185) * scale;
      const lw = (logoImg.naturalWidth / logoImg.naturalHeight) * lh;
      ctx.save();
      ctx.globalAlpha = local;
      ctx.translate(w / 2, h * 0.31);
      ctx.scale(0.85 + 0.15 * local, 0.85 + 0.15 * local);
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(logoImg, -lw / 2, -lh / 2, lw, lh);
      ctx.restore();
    }

    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.globalAlpha = local;
    ctx.fillStyle = palette.primary;
    ctx.font = `800 ${fz(36)}px Cairo, Tahoma, sans-serif`;
    ctx.fillText(COMPANY_PROFILE.name, w / 2, h * 0.5);

    ctx.fillStyle = '#475569';
    ctx.font = `600 ${fz(20)}px Tajawal, sans-serif`;
    ctx.fillText(result.tagline.slice(0, 56), w / 2, h * 0.545);

    const slide = (1 - local) * fz(36);
    ctx.fillStyle = palette.secondary;
    ctx.beginPath();
    ctx.roundRect(w * 0.07, h * 0.6 + slide, w * 0.86, fz(124), fz(16));
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${fz(24)}px Cairo, Tahoma, sans-serif`;
    const hookLines = wrapTextLines(ctx, result.videoHook || result.title, w * 0.78, 2);
    hookLines.forEach((ln, idx) => {
      ctx.fillText(ln, w / 2, h * 0.6 + (hookLines.length === 1 ? fz(72) : fz(48) + idx * fz(36)) + slide);
    });
    ctx.restore();
    return;
  }

  // Stage 2: Product & Multi-Image Showcase (0.15 - 0.42)
  if (p < 0.42) {
    const local = (p - 0.15) / 0.27;
    const enter = easeOutCubic(Math.min(1, local * 2.5));
    const activeImg =
      galleryImgs.length > 1
        ? galleryImgs[Math.min(galleryImgs.length - 1, Math.floor(local * galleryImgs.length))]
        : galleryImgs[0] || null;

    const bgGrad = ctx.createLinearGradient(0, fz(18), 0, h * 0.68);
    bgGrad.addColorStop(0, '#FFFFFF');
    bgGrad.addColorStop(1, palette.lightTint);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, fz(18), w, h);
    drawHydraulicWave(p, h * 0.61, palette.accent);

    if (logoImg) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(logoImg, w - fz(92), fz(30), fz(64), fz(64));
      ctx.restore();
    }

    ctx.save();
    ctx.direction = 'rtl';
    ctx.fillStyle = palette.primary;
    ctx.font = `bold ${fz(24)}px Cairo, Tahoma, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(`${result.suggestedProduct.category} · ${result.suggestedProduct.origin}`, w - fz(106), fz(66));

    const badge = result.posterBadge || 'جديد · فحص وضمان حقيقي';
    ctx.fillStyle = palette.secondary;
    ctx.font = `bold ${fz(18)}px Cairo, Tahoma, sans-serif`;
    const bw = Math.min(ctx.measureText(badge).width + fz(38), w * 0.46);
    ctx.beginPath();
    ctx.roundRect(fz(36), fz(40), bw, fz(38), fz(10));
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(badge.slice(0, 26), fz(36) + bw / 2, fz(65));
    ctx.restore();

    const imgAreaY = ratio === '16:9' ? h * 0.43 : h * 0.4;
    const zoom = 0.91 + local * 0.14;
    const panX = Math.sin(local * Math.PI) * fz(12);
    if (activeImg) {
      const maxW = w * 0.78;
      const maxH = h * 0.44;
      const fit = Math.min(maxW / activeImg.naturalWidth, maxH / activeImg.naturalHeight);
      const dw = activeImg.naturalWidth * fit * zoom;
      const dh = activeImg.naturalHeight * fit * zoom;
      ctx.save();
      ctx.globalAlpha = enter;
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(activeImg, w / 2 - dw / 2 + panX, imgAreaY - dh / 2, dw, dh);
      ctx.restore();
    }

    // Sweeping studio light shine
    const shineX = -fz(140) + (w + fz(280)) * local;
    const shineGrad = ctx.createLinearGradient(shineX, 0, shineX + fz(140), 0);
    shineGrad.addColorStop(0, 'rgba(255,255,255,0)');
    shineGrad.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    shineGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shineGrad;
    ctx.fillRect(0, fz(90), w, h * 0.5);

    if (audioMode !== 'none') {
      const baseY = imgAreaY + h * 0.2;
      for (let b = 0; b < 16; b++) {
        const amp = fz(8) + Math.abs(Math.sin(p * 34 + b * 0.7)) * fz(24);
        ctx.fillStyle = b % 2 === 0 ? palette.secondary : palette.primary;
        ctx.fillRect(fz(38) + b * fz(10), baseY - amp, fz(6), amp);
      }
    }

    const barH = (ratio === '16:9' ? 165 : 255) * scale;
    const barY = h - barH;
    ctx.fillStyle = palette.darkBg1;
    ctx.fillRect(0, barY, w, barH);

    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${fz(28)}px Cairo, Tahoma, sans-serif`;
    ctx.fillText(result.suggestedProduct.name.slice(0, 42), w - fz(36), barY + fz(48));

    const cards = [
      { label: 'القدرة', val: result.suggestedProduct.powerHp },
      { label: 'الرفع', val: result.suggestedProduct.maxHeadM },
      { label: 'التصريف', val: result.suggestedProduct.maxFlow },
    ];
    const cw = (w - fz(72) - fz(24)) / 3;
    cards.forEach((c, idx) => {
      const cx = w - fz(36) - (idx + 1) * cw - idx * fz(12);
      const cy = barY + fz(72);
      ctx.fillStyle = palette.darkBg2;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cw, fz(78), fz(10));
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#94A3B8';
      ctx.font = `600 ${fz(16)}px Tajawal, sans-serif`;
      ctx.fillText(c.label, cx + cw / 2, cy + fz(27));
      ctx.fillStyle = palette.accent;
      ctx.font = `bold ${fz(20)}px Cairo, sans-serif`;
      ctx.fillText(c.val.slice(0, 14), cx + cw / 2, cy + fz(59));
    });

    if (ratio === '9:16') {
      ctx.fillStyle = palette.secondary;
      ctx.fillRect(0, h - fz(56), w, fz(56));
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold ${fz(22)}px "JetBrains Mono", monospace`;
      ctx.fillText(`${result.suggestedProduct.priceIqd || 'عرض خاص'} · ${COMPANY_PROFILE.phone}`, w / 2, h - fz(20));
    }
    ctx.restore();
    return;
  }

  // Stage 3: 5 Dynamic Storyboard Scenes from the Idea (0.42 - 0.86)
  if (p < 0.86) {
    const scenes =
      result.videoScenes.length > 0
        ? result.videoScenes
        : [
            {
              sceneNumber: 1,
              durationSec: 3,
              visualDirection: result.suggestedProduct.name,
              onScreenText: result.posterHeadline,
              voiceoverLine: result.tagline,
            },
          ];
    const localAll = (p - 0.42) / 0.44;
    const idx = Math.min(scenes.length - 1, Math.floor(localAll * scenes.length));
    const sceneLocal = localAll * scenes.length - idx;
    const enter = easeOutCubic(Math.min(1, sceneLocal * 3));
    const scene = scenes[idx];
    const activeSceneImg = galleryImgs.length > 0 ? galleryImgs[idx % galleryImgs.length] : null;

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, palette.darkBg1);
    bg.addColorStop(1, palette.darkBg2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, fz(18), w, h - fz(18));
    drawBokehParticles(p + idx * 0.4, palette.accent, 0.13);
    drawHydraulicWave(p + idx * 0.2, h * 0.36, palette.accent);

    // Scene Timeline Segmented Indicator Dots
    const segW = Math.min(fz(52), (w * 0.5) / scenes.length);
    const totalSegW = scenes.length * segW + (scenes.length - 1) * fz(6);
    const segStartX = w / 2 - totalSegW / 2;
    for (let s = 0; s < scenes.length; s++) {
      ctx.fillStyle = s <= idx ? palette.accent : 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.roundRect(segStartX + s * (segW + fz(6)), fz(32), segW, fz(6), fz(3));
      ctx.fill();
    }

    // Corner Logo Bug
    if (logoImg) {
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(w - fz(78), fz(30), fz(56), fz(56), fz(10));
      ctx.fill();
      ctx.drawImage(logoImg, w - fz(74), fz(34), fz(48), fz(48));
      ctx.restore();
    }

    // Product preview card with subtle Ken Burns
    if (activeSceneImg) {
      ctx.save();
      ctx.globalAlpha = 0.96;
      ctx.fillStyle = '#FFFFFF';
      const cardH = (ratio === '16:9' ? 175 : 244) * scale;
      const cardY = (ratio === '16:9' ? 50 : 108) * scale;
      ctx.beginPath();
      ctx.roundRect(w / 2 - fz(132), cardY, fz(264), cardH, fz(22));
      ctx.fill();
      const maxS = (ratio === '16:9' ? 152 : 210) * scale;
      const imgScale = 0.94 + sceneLocal * 0.1;
      const fit = Math.min(maxS / activeSceneImg.naturalWidth, maxS / activeSceneImg.naturalHeight) * imgScale;
      const dw = activeSceneImg.naturalWidth * fit;
      const dh = activeSceneImg.naturalHeight * fit;
      ctx.drawImage(activeSceneImg, w / 2 - dw / 2, cardY + cardH / 2 - dh / 2, dw, dh);
      ctx.restore();
    }

    const cardTop = ratio === '16:9' ? h * 0.4 : h * 0.43;
    ctx.save();
    ctx.direction = 'rtl';
    ctx.globalAlpha = enter;

    ctx.fillStyle = palette.secondary;
    ctx.beginPath();
    ctx.roundRect(w / 2 - fz(96), cardTop, fz(192), fz(42), fz(10));
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${fz(20)}px Cairo, sans-serif`;
    ctx.fillText(`مشهد ${scene.sceneNumber} / ${scenes.length}`, w / 2, cardTop + fz(28));

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${fz(31)}px Cairo, Tahoma, sans-serif`;
    const headLines = wrapTextLines(ctx, scene.onScreenText, w * 0.84, 2);
    headLines.forEach((hl, i) => {
      ctx.fillText(hl, w / 2, cardTop + fz(92) + i * fz(40));
    });

    ctx.fillStyle = palette.accent;
    ctx.font = `600 ${fz(21)}px Tajawal, sans-serif`;
    ctx.fillText(scene.visualDirection.slice(0, 56), w / 2, cardTop + (headLines.length > 1 ? fz(174) : fz(142)));

    // Lower-Third Dual-Line Caption Bar (Voiceover subtitle)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = Math.max(2, Math.round(2 * scale));
    ctx.beginPath();
    ctx.roundRect(w * 0.05, h - fz(165), w * 0.9, fz(114), fz(14));
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FDE047';
    ctx.font = `bold ${fz(22)}px Tajawal, sans-serif`;
    const subLines = wrapTextLines(ctx, scene.voiceoverLine, w * 0.82, 2);
    subLines.forEach((sl, i) => {
      ctx.fillText(sl, w / 2, h - (subLines.length === 1 ? fz(100) : fz(118) - i * fz(32)));
    });
    ctx.restore();
    return;
  }

  // Stage 4: Outro CTA (0.86 - 1.0)
  const local = easeOutCubic((p - 0.86) / 0.14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, fz(18), w, h - fz(18));
  drawBokehParticles(p, palette.primary, 0.08);
  drawHydraulicWave(p, h * 0.88, palette.secondary);

  if (logoImg) {
    const lh = (ratio === '16:9' ? 135 : 175) * scale;
    const lw = (logoImg.naturalWidth / logoImg.naturalHeight) * lh;
    ctx.save();
    ctx.globalAlpha = local;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(logoImg, w / 2 - lw / 2, h * 0.14, lw, lh);
    ctx.restore();
  }

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.globalAlpha = local;
  ctx.fillStyle = palette.primary;
  ctx.font = `800 ${fz(34)}px Cairo, sans-serif`;
  ctx.fillText(COMPANY_PROFILE.name, w / 2, h * 0.44);

  ctx.fillStyle = '#334155';
  ctx.font = `600 ${fz(25)}px Tajawal, sans-serif`;
  ctx.fillText(COMPANY_PROFILE.address, w / 2, h * 0.51);

  const pulse = 1 + Math.sin(local * Math.PI * 3) * 0.025;
  ctx.save();
  ctx.translate(w / 2, h * 0.64);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = palette.secondary;
  ctx.beginPath();
  ctx.roundRect(-fz(220), -fz(46), fz(440), fz(92), fz(16));
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${fz(42)}px "JetBrains Mono", monospace`;
  ctx.fillText(COMPANY_PROFILE.phone, 0, fz(14));
  ctx.restore();

  ctx.fillStyle = '#64748B';
  ctx.font = `600 ${fz(21)}px Tajawal, sans-serif`;
  ctx.fillText((result.videoCta || COMPANY_PROFILE.address).slice(0, 56), w / 2, h * 0.81);
  ctx.restore();
}

async function setupVideoAudio(
  totalSec: number,
  voiceoverUrl?: string,
  audioMode: IdeaAudioMode = 'auto',
  mixAmbientWithVoice = true,
  hits: number[] = [],
): Promise<{ stream: MediaStream | null; cleanup: () => void }> {
  if (audioMode === 'none' && !voiceoverUrl) {
    return { stream: null, cleanup: () => {} };
  }
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const dest = ctx.createMediaStreamDestination();

    let audioEl: HTMLAudioElement | null = null;
    if (voiceoverUrl) {
      audioEl = new Audio(voiceoverUrl);
      audioEl.crossOrigin = 'anonymous';
      const src = ctx.createMediaElementSource(audioEl);
      const voiceGain = ctx.createGain();
      voiceGain.gain.value = 1.05;
      src.connect(voiceGain);
      voiceGain.connect(dest);
      await audioEl.play();
    }

    if (audioMode !== 'none' && (!voiceoverUrl || mixAmbientWithVoice)) {
      const style: MusicStyle = audioMode === 'auto' ? 'corporate' : (audioMode as MusicStyle);
      // موسيقى توليدية حقيقية (إيقاع + باص + بيدات) مع Whoosh عند انتقالات المشاهد؛ تنخفض تحت الصوت
      scheduleMusic(ctx, dest, { style, totalSec, gain: voiceoverUrl ? 0.3 : 0.85, hits });
    }

    return {
      stream: dest.stream,
      cleanup: () => {
        if (audioEl) audioEl.pause();
        ctx.close().catch(() => {});
      },
    };
  } catch {
    return { stream: null, cleanup: () => {} };
  }
}

export async function renderIdeaToFullVideo(options: IdeaVideoRenderOptions): Promise<IdeaVideoRenderOutput> {
  const {
    result,
    productImageUrl,
    extraImages = [],
    voiceoverUrl,
    ratio,
    theme = 'royal-blue',
    durationSec = 14,
    quality: qualityIn = '1080p',
    fps: fpsIn = 30,
    audioMode = 'auto',
    style = 'cinematic',
    mixAmbientWithVoice = true,
    onProgress,
  } = options;

  const mainSrc = productImageUrl || '/src/assets/images/pump_double_impeller_1797165194371.jpg';
  const [logoImg, ...loadedGallery] = await Promise.all([
    loadIdeaImage(COMPANY_PROFILE.logoUrl),
    loadIdeaImage(mainSrc),
    ...extraImages.slice(0, 5).map((src) => loadIdeaImage(src)),
  ]);
  const galleryImgs = loadedGallery.filter((im): im is HTMLImageElement => Boolean(im));

  // حارس السرعة: نقيس زمن الرسم ونخفّض الدقة تلقائياً إذا الجهاز بطيء
  const safe = pickSafeSettings(qualityIn, fpsIn === 60 ? 60 : 30, (q) => {
    const r = getIdeaVideoResolution(ratio, q);
    const c = document.createElement('canvas');
    c.width = r.w;
    c.height = r.h;
    const cx = c.getContext('2d');
    if (!cx) return 0;
    return measureMs(
      (i) => drawIdeaVideoFrame({ ctx: cx, w: r.w, h: r.h, scale: r.scale, p: 0.3 + i * 0.07, result, ratio, theme, audioMode, logoImg, galleryImgs, style }),
      6,
      () => void cx.getImageData(0, 0, 1, 1),
    );
  });
  const quality = safe.quality;
  const fps = fpsIn === 60 ? safe.fps : fpsIn;
  const { w, h, scale } = getIdeaVideoResolution(ratio, quality);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unsupported');

  const nScenes = Math.max(1, result.videoScenes.length);
  const hitTimes =
    style === 'cinematic'
      ? [
          CINEMATIC_TIMELINE.intro,
          ...Array.from({ length: nScenes - 1 }, (_, i) => CINEMATIC_TIMELINE.intro + ((i + 1) / nScenes) * (CINEMATIC_TIMELINE.scenes - CINEMATIC_TIMELINE.intro)),
          CINEMATIC_TIMELINE.scenes,
          CINEMATIC_TIMELINE.specs,
        ].map((p) => p * durationSec)
      : [];
  const { stream: audioStream, cleanup: cleanupAudio } = await setupVideoAudio(
    durationSec,
    voiceoverUrl,
    audioMode,
    mixAmbientWithVoice,
    hitTimes,
  );
  const canvasStream = canvas.captureStream(fps);
  const tracks = [...canvasStream.getVideoTracks()];
  if (audioStream) tracks.push(...audioStream.getAudioTracks());
  const combinedStream = new MediaStream(tracks);

  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const selectedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
  const targetBps = quality === '1080p' || fps === 60 ? 8_000_000 : 4_800_000;
  const recorder = new MediaRecorder(combinedStream, { mimeType: selectedMime, videoBitsPerSecond: targetBps });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<IdeaVideoRenderOutput>((resolve) => {
    recorder.onstop = async () => {
      cleanupAudio();
      const blob = new Blob(chunks, { type: selectedMime });
      const localBlobUrl = URL.createObjectURL(blob);
      const saved = await persistRecordedVideo(blob, fps, `video_idea_${Date.now()}`);
      const { serverMediaUrl, mp4Url, thumbnailUrl } = saved;
      resolve({
        localBlobUrl,
        serverMediaUrl,
        mp4Url,
        thumbnailUrl,
        resolutionLabel: `${w}×${h}`,
        fps,
        note: safe.note,
      });
    };

    recorder.start(250);
    const startTs = performance.now();
    const totalMs = durationSec * 1000;
    const step = (now: number) => {
      const p = Math.min(1, (now - startTs) / totalMs);
      drawIdeaVideoFrame({
        ctx,
        w,
        h,
        scale,
        p,
        result,
        ratio,
        theme,
        audioMode,
        logoImg,
        galleryImgs,
        style,
      });
      // نطلب فريماً صراحةً بعد كل رسم: يضمن معدل فريمات منتظم حتى لو المتصفح ما صدّر فريمات تلقائياً
      (canvasStream.getVideoTracks()[0] as unknown as { requestFrame?: () => void } | undefined)?.requestFrame?.();
      if (onProgress) onProgress(Math.round(p * 100));
      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        setTimeout(() => recorder.stop(), 120);
      }
    };
    requestAnimationFrame(step);
  });
}
