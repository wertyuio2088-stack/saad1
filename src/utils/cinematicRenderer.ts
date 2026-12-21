/**
 * محرك الرندر السينمائي لفيديو الفكرة:
 *  - صورة ملء الشاشة لكل مشهد مع حركة كاميرا (Ken Burns) وانتقال متدرّج بين المشاهد
 *  - أي صورة (حتى لو بنسبة مختلفة أو خلفية بيضاء) تُعرض فوق نسخة ضبابية منها — لا مساحات فارغة
 *  - عنوان كبير يظهر كلمة كلمة + تعليق صوتي مكتوب تتلوّن كلماته مع الكلام (Karaoke)
 *  - مقدمة، لوحة مواصفات، وخاتمة بهاتف الشركة
 * يعمل على أي Canvas 2D (المتصفح، أو node-canvas للاختبار).
 */
import { COMPANY_PROFILE } from '../data/catalog.ts';
import type { IdeaFactoryResult } from '../types.ts';

export interface CinematicPalette {
  primary: string;
  secondary: string;
  accent: string;
  darkBg1: string;
  darkBg2: string;
  lightTint: string;
}

export interface CinematicParams {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  scale: number;
  p: number;
  result: IdeaFactoryResult;
  palette: CinematicPalette;
  logoImg: HTMLImageElement | null;
  galleryImgs: HTMLImageElement[];
  showPhone?: boolean;
}

type Img = HTMLImageElement;

export const FONT_HEAD = 'Cairo, "Noto Sans Arabic", Tahoma, sans-serif';
export const FONT_BODY = 'Tajawal, Cairo, "Noto Sans Arabic", Tahoma, sans-serif';

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeInOut = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

// ---------- ضباب خفيف (صورة مصغرة تُكبَّر) — يعمل في كل المتصفحات بدون ctx.filter ----------
const blurCache = new WeakMap<object, HTMLCanvasElement>();
export function blurred(img: Img): HTMLCanvasElement {
  const hit = blurCache.get(img);
  if (hit) return hit;
  const c = document.createElement('canvas');
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  c.width = 40;
  c.height = Math.max(24, Math.round((40 * ih) / iw));
  const cx = c.getContext('2d');
  if (cx) {
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(img, 0, 0, c.width, c.height);
  }
  blurCache.set(img, c);
  return c;
}

export function drawCover(ctx: CanvasRenderingContext2D, src: CanvasImageSource, iw: number, ih: number, w: number, h: number, zoom = 1, panX = 0, panY = 0) {
  const s = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * s;
  const dh = ih * s;
  ctx.drawImage(src, (w - dw) / 2 + panX, (h - dh) / 2 + panY, dw, dh);
}

export function roundedPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
  else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}

export function imageMatchesFrame(img: Img, w: number, h: number): boolean {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return true;
  return Math.abs(Math.log(iw / ih / (w / h))) < 0.22;
}

/** الصورة كخلفية كاملة: تطابق الإطار → Cover مع حركة كاميرا، وإلا → فوق نسخة ضبابية بدون فراغات */
function drawBackdrop(ctx: CanvasRenderingContext2D, img: Img, w: number, h: number, t: number, dir: number, intensity = 1, cardless = false, left = false, detail = 0) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const frameAspect = w / h;
  const imgAspect = iw / ih;
  const match = Math.abs(Math.log(imgAspect / frameAspect)) < 0.22;
  const e = easeInOut(t);

  if (match) {
    drawCover(ctx, img, iw, ih, w, h, 1.03 + 0.11 * e * intensity, dir * (e - 0.5) * w * 0.035 * intensity, (0.5 - e) * h * 0.012 * intensity);
    return;
  }
  // خلفية ضبابية
  const b = blurred(img);
  drawCover(ctx, b, b.width, b.height, w, h, cardless ? 1.15 + 0.1 * e : 1.25);
  ctx.fillStyle = 'rgba(2,6,23,0.35)';
  ctx.fillRect(0, 0, w, h);
  if (cardless) return; // شاشات النص (مقدمة/مواصفات): خلفية فقط حتى لا يتداخل النص مع الصورة
  // الصورة نفسها واضحة داخل منطقة آمنة
  const portrait = h > w * 1.1;
  const bx = left ? w * 0.04 : w * 0.06;
  const bw = left ? w * 0.44 : w * 0.88;
  const by = left ? h * 0.1 : portrait ? h * 0.1 : h * 0.08;
  const bh = left ? h * 0.66 : portrait ? h * 0.44 : h * 0.6;
  const fit = Math.min(bw / iw, bh / ih) * (0.95 + 0.07 * e * intensity);
  const dw = iw * fit;
  const dh = ih * fit;
  const dx = bx + (bw - dw) / 2 + dir * (e - 0.5) * w * 0.01;
  const dy = by + (bh - dh) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = Math.round(w * 0.03);
  ctx.shadowOffsetY = Math.round(w * 0.012);
  ctx.fillStyle = '#FFFFFF';
  roundedPath(ctx, dx, dy, dw, dh, w * 0.025);
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundedPath(ctx, dx, dy, dw, dh, w * 0.025);
  ctx.clip();
  if (detail > 0) {
    // لقطة تفصيلية: نفس الصورة مكبّرة ومنزاحة داخل نفس الإطار (تنويع بصري بدون صور إضافية)
    const z = 1 + 0.38 * detail + 0.08 * e;
    const fx = (detail === 1 ? 0.16 : -0.16) * dw;
    ctx.drawImage(img, dx + (dw - dw * z) / 2 + fx, dy + (dh - dh * z) / 2, dw * z, dh * z);
  } else {
    ctx.drawImage(img, dx, dy, dw, dh);
  }
  ctx.restore();
}

function shade(ctx: CanvasRenderingContext2D, w: number, h: number, top = 0.55, bottom = 0.9) {
  const g1 = ctx.createLinearGradient(0, 0, 0, h * 0.2);
  g1.addColorStop(0, `rgba(2,6,23,${top})`);
  g1.addColorStop(1, 'rgba(2,6,23,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h * 0.2);
  const g2 = ctx.createLinearGradient(0, h * 0.42, 0, h);
  g2.addColorStop(0, 'rgba(2,6,23,0)');
  g2.addColorStop(0.55, `rgba(2,6,23,${bottom * 0.7})`);
  g2.addColorStop(1, `rgba(2,6,23,${bottom})`);
  ctx.fillStyle = g2;
  ctx.fillRect(0, h * 0.42, w, h * 0.58);
}

// ---------- نص ----------
export function fitLines(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number, startPx: number, minPx: number, weight: number, family: string) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  for (let px = startPx; px >= minPx; px -= 2) {
    ctx.font = `${weight} ${px}px ${family}`;
    const lines: string[] = [];
    let cur = '';
    let tooLong = false;
    for (const wd of words) {
      const test = cur ? `${cur} ${wd}` : wd;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = wd;
      } else cur = test;
      if (ctx.measureText(wd).width > maxW) tooLong = true;
    }
    if (cur) lines.push(cur);
    if (!tooLong && lines.length <= maxLines) return { lines, px };
  }
  ctx.font = `${weight} ${minPx}px ${family}`;
  const lines: string[] = [];
  let cur = '';
  for (const wd of words) {
    const test = cur ? `${cur} ${wd}` : wd;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = wd;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return { lines: lines.slice(0, maxLines), px: minPx };
}

/** يرسم أسطراً عربية كلمة كلمة (RTL). colorFn/alphaFn تحدد لون وشفافية كل كلمة حسب رقمها العام */
export function drawWordsRTL(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  cx: number,
  firstBaseline: number,
  lineGap: number,
  wordColor: (gi: number) => string,
  wordAlpha: (gi: number) => number,
  wordLift: (gi: number) => number,
) {
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  const space = ctx.measureText(' ').width || 8;
  let gi = 0;
  lines.forEach((line, li) => {
    const words = line.split(/\s+/).filter(Boolean);
    const widths = words.map((wd) => ctx.measureText(wd).width);
    const total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
    let xr = cx + total / 2;
    words.forEach((wd, i) => {
      const a = wordAlpha(gi);
      if (a > 0.01) {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = wordColor(gi);
        ctx.fillText(wd, xr, firstBaseline + li * lineGap + wordLift(gi));
        ctx.restore();
      }
      xr -= widths[i] + space;
      gi += 1;
    });
  });
}

export function logoPlate(ctx: CanvasRenderingContext2D, logo: Img | null, x: number, y: number, size: number, r: number) {
  if (!logo) return;
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  roundedPath(ctx, x, y, size, size, r);
  ctx.fill();
  const pad = size * 0.1;
  const fit = Math.min((size - pad * 2) / logo.naturalWidth, (size - pad * 2) / logo.naturalHeight);
  const dw = logo.naturalWidth * fit;
  const dh = logo.naturalHeight * fit;
  ctx.drawImage(logo, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
  ctx.restore();
}

const fmtHp = (v: string) => (/^\s*\d+(\.\d+)?\s*$/.test(v) ? `${v.trim()} HP` : v);
const fmtM = (v: string) => (/^\s*\d+(\.\d+)?\s*$/.test(v) ? `${v.trim()} م` : v);


export function vignette(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 0.38) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** لمعة ضوء قطرية تمرّ بسرعة عند بداية المشهد */
function lightSweep(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  if (t > 0.3) return;
  const k = t / 0.3;
  const x = -w * 0.3 + k * w * 1.6;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.2 * (1 - k);
  const g = ctx.createLinearGradient(x - w * 0.12, 0, x + w * 0.12, h * 0.35);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** يعدّ أول رقم بالنص من 0 إلى قيمته (مثلاً "58 متر" → 0..58) */
function countUp(text: string, e: number): string {
  const m = String(text).match(/\d+(?:\.\d+)?/);
  if (!m) return text;
  const target = Number(m[0]);
  const decimals = (m[0].split('.')[1] || '').length;
  const v = (target * Math.min(1, Math.max(0, e))).toFixed(decimals);
  return String(text).replace(m[0], v);
}

export const CINEMATIC_TIMELINE = { intro: 0.09, scenes: 0.8, specs: 0.89 } as const;

// ===================== الإطار =====================

export function drawCinematicFrame(P: CinematicParams): void {
  const { ctx, w, h, scale, p, result, palette, logoImg, galleryImgs } = P;
  const fz = (px: number) => Math.round(px * scale);
  const portrait = h > w * 1.1;
  const scenes = result.videoScenes.length
    ? result.videoScenes
    : [{ sceneNumber: 1, durationSec: 4, visualDirection: '', onScreenText: result.posterHeadline, voiceoverLine: result.tagline }];

  const hero = galleryImgs[0] || null;
  const sceneImg = (i: number): Img | null => {
    if (!galleryImgs.length) return null;
    return galleryImgs.length >= scenes.length + 1 ? galleryImgs[i + 1] : galleryImgs[i % galleryImgs.length];
  };

  ctx.fillStyle = palette.darkBg1;
  ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = 'alphabetic';

  const T_INTRO = CINEMATIC_TIMELINE.intro;
  const T_SCENES = CINEMATIC_TIMELINE.scenes;
  const T_SPECS = CINEMATIC_TIMELINE.specs;

  // ------------------------------------------------ المقدمة
  if (p < T_INTRO) {
    const t = p / T_INTRO;
    if (hero) drawBackdrop(ctx, hero, w, h, t, 1, 1.4, true);
    ctx.fillStyle = 'rgba(2,6,23,0.4)';
    ctx.fillRect(0, 0, w, h);
    shade(ctx, w, h, 0.5, 0.92);
    vignette(ctx, w, h, 0.45);
    const fade = easeOut(t * 2.2);
    ctx.save();
    ctx.globalAlpha = fade;
    const plate = fz(portrait ? 120 : 100);
    logoPlate(ctx, logoImg, w / 2 - plate / 2, h * (portrait ? 0.13 : 0.1), plate, fz(24));
    ctx.restore();

    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${fz(26)}px ${FONT_HEAD}`;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = fz(8);
    ctx.fillText(COMPANY_PROFILE.name, w / 2, h * (portrait ? 0.13 : 0.1) + plate + fz(40));
    ctx.restore();

    const hook = result.videoHook || result.title;
    const fit = fitLines(ctx, hook, w * 0.84, 3, fz(portrait ? 54 : 40), fz(30), 800, FONT_HEAD);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = fz(10);
    ctx.font = `800 ${fit.px}px ${FONT_HEAD}`;
    const base = h * (portrait ? 0.66 : 0.62);
    drawWordsRTL(
      ctx,
      fit.lines,
      w / 2,
      base,
      fit.px * 1.35,
      () => '#FFFFFF',
      (gi) => easeOut((t - 0.15 - gi * 0.07) * 4),
      (gi) => (1 - easeOut((t - 0.15 - gi * 0.07) * 4)) * fz(26),
    );
    ctx.restore();
    ctx.fillStyle = palette.secondary;
    ctx.fillRect(w / 2 - fz(46), base + fit.lines.length * fit.px * 1.35 + fz(10), fz(92) * easeOut(t * 2), fz(6));
    // دخول من الأسود
    ctx.fillStyle = `rgba(2,6,23,${1 - easeOut(t * 5)})`;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  // ------------------------------------------------ المشاهد
  if (p < T_SCENES) {
    const localAll = (p - T_INTRO) / (T_SCENES - T_INTRO);
    const idx = Math.min(scenes.length - 1, Math.floor(localAll * scenes.length));
    const t = localAll * scenes.length - idx;
    const scene = scenes[idx];
    const img = sceneImg(idx);
    // أفقي + صورة بنسبة مختلفة: الصورة يسار والنص يمين حتى لا يتداخلان
    const split = !portrait && Boolean(img) && !imageMatchesFrame(img as Img, w, h);
    const tx = split ? w * 0.74 : w / 2;
    const tw = split ? w * 0.46 : w * 0.86;

    // انتقال متدرّج من المشهد السابق
    if (idx > 0 && t < 0.2) {
      const prev = sceneImg(idx - 1);
      if (prev) drawBackdrop(ctx, prev, w, h, 1, (idx - 1) % 2 ? 1 : -1, 1, false, split && !imageMatchesFrame(prev, w, h));
    }
    if (img) {
      ctx.save();
      ctx.globalAlpha = idx > 0 ? easeOut(t / 0.2) : 1;
      drawBackdrop(ctx, img, w, h, t, idx % 2 ? 1 : -1, 1, false, split, galleryImgs.length < scenes.length ? idx % 3 : 0);
      ctx.restore();
    }
    shade(ctx, w, h, 0.55, 0.92);
    vignette(ctx, w, h);
    lightSweep(ctx, w, h, t);

    // شريط التقدم بين المشاهد
    const gap = fz(6);
    const segW = Math.min(fz(70), (w * 0.62) / scenes.length);
    const totalW = scenes.length * segW + (scenes.length - 1) * gap;
    const sx = w / 2 - totalW / 2;
    for (let s = 0; s < scenes.length; s++) {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      roundedPath(ctx, sx + s * (segW + gap), fz(34), segW, fz(6), fz(3));
      ctx.fill();
      const fill = s < idx ? 1 : s === idx ? t : 0;
      if (fill > 0) {
        ctx.fillStyle = palette.accent;
        roundedPath(ctx, sx + s * (segW + gap), fz(34), segW * fill, fz(6), fz(3));
        ctx.fill();
      }
    }
    logoPlate(ctx, logoImg, w - fz(86), fz(52), fz(62), fz(14));

    // شارة المنتج أعلى اليسار
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.font = `700 ${fz(18)}px ${FONT_BODY}`;
    const chip = `${result.suggestedProduct.category}`.slice(0, 30);
    const cw = Math.min(ctx.measureText(chip).width + fz(34), w * 0.55);
    ctx.fillStyle = palette.secondary;
    roundedPath(ctx, fz(24), fz(58), cw, fz(40), fz(12));
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(chip, fz(24) + cw / 2, fz(85));
    ctx.restore();

    // العنوان الكبير — يظهر كلمة كلمة
    const headBase = split ? h * 0.36 : h * (portrait ? 0.63 : 0.58);
    const head = fitLines(ctx, scene.onScreenText || result.posterHeadline, tw, split ? 3 : 2, fz(portrait ? 50 : 38), fz(26), 800, FONT_HEAD);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = fz(12);
    ctx.font = `800 ${head.px}px ${FONT_HEAD}`;
    drawWordsRTL(
      ctx,
      head.lines,
      tx,
      headBase,
      head.px * 1.35,
      () => '#FFFFFF',
      (gi) => easeOut((t - 0.04 - gi * 0.06) * 5),
      (gi) => (1 - easeOut((t - 0.04 - gi * 0.06) * 5)) * fz(30),
    );
    ctx.restore();
    // خط تحت العنوان
    const lineY = headBase + (head.lines.length - 1) * head.px * 1.35 + fz(18);
    ctx.fillStyle = palette.secondary;
    ctx.fillRect(tx - fz(50), lineY, fz(100) * easeOut(t * 3), fz(6));

    // التعليق الصوتي (Karaoke)
    const voice = scene.voiceoverLine || '';
    if (voice) {
      const cap = fitLines(ctx, voice, split ? tw * 0.9 : w * 0.8, 4, fz(portrait ? 30 : 24), fz(18), 700, FONT_BODY);
      const lh = cap.px * 1.5;
      const boxH = cap.lines.length * lh + fz(34);
      const boxY = split ? Math.min(h - fz(90) - boxH, h * 0.5) : h - fz(portrait ? 190 : 150) - boxH;
      const boxX = split ? tx - tw / 2 : w * 0.06;
      const boxW = split ? tw : w * 0.88;
      ctx.save();
      ctx.fillStyle = 'rgba(2,6,23,0.62)';
      roundedPath(ctx, boxX, boxY, boxW, boxH, fz(22));
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = Math.max(1, fz(1.5));
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.font = `700 ${cap.px}px ${FONT_BODY}`;
      const totalWords = cap.lines.reduce((a, l) => a + l.split(/\s+/).filter(Boolean).length, 0);
      const spoken = clamp01((t - 0.06) / 0.86) * totalWords;
      drawWordsRTL(
        ctx,
        cap.lines,
        tx,
        boxY + fz(17) + cap.px * 1.05,
        lh,
        (gi) => (gi < Math.floor(spoken) + 1 && gi >= Math.floor(spoken) ? '#FDE047' : '#FFFFFF'),
        (gi) => (gi <= spoken ? 1 : 0.5),
        () => 0,
      );
      ctx.restore();
    }

    // شريط الهاتف السفلي
    drawFooterBar(ctx, w, h, fz, palette, result.suggestedProduct.name, p);
    return;
  }

  // ------------------------------------------------ المواصفات
  if (p < T_SPECS) {
    const t = (p - T_SCENES) / (T_SPECS - T_SCENES);
    const img = hero || sceneImg(0);
    if (img) drawBackdrop(ctx, img, w, h, 0.5 + t * 0.4, 1, 0.6, true);
    ctx.fillStyle = 'rgba(2,6,23,0.6)';
    ctx.fillRect(0, 0, w, h);
    shade(ctx, w, h, 0.4, 0.8);
    logoPlate(ctx, logoImg, w - fz(86), fz(40), fz(62), fz(14));

    const prod = result.suggestedProduct;
    const nameFit = fitLines(ctx, prod.name, w * 0.86, 2, fz(portrait ? 44 : 34), fz(26), 800, FONT_HEAD);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = fz(10);
    ctx.font = `800 ${nameFit.px}px ${FONT_HEAD}`;
    const nameBase = h * (portrait ? 0.3 : 0.3);
    drawWordsRTL(ctx, nameFit.lines, w / 2, nameBase, nameFit.px * 1.35, () => '#FFFFFF', (gi) => easeOut((t - gi * 0.08) * 4), () => 0);
    ctx.restore();

    const cards = [
      { label: 'القدرة', val: fmtHp(prod.powerHp || '—') },
      { label: 'الرفع', val: fmtM(prod.maxHeadM || '—') },
      { label: 'التصريف', val: prod.maxFlow || '—' },
    ];
    const cardW = portrait ? w * 0.84 : (w * 0.84 - fz(24)) / 3;
    const cardH = fz(portrait ? 110 : 120);
    cards.forEach((c, i) => {
      const e = easeOut((t - 0.1 - i * 0.12) * 3.5);
      const cx0 = portrait ? w * 0.08 : w * 0.08 + i * (cardW + fz(12));
      const cy0 = portrait ? h * 0.42 + i * (cardH + fz(16)) : h * 0.5;
      ctx.save();
      ctx.globalAlpha = e;
      ctx.translate(0, (1 - e) * fz(40));
      ctx.fillStyle = 'rgba(15,23,42,0.82)';
      roundedPath(ctx, cx0, cy0, cardW, cardH, fz(20));
      ctx.fill();
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = Math.max(2, fz(2));
      ctx.stroke();
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94A3B8';
      ctx.font = `600 ${fz(22)}px ${FONT_BODY}`;
      ctx.fillText(c.label, cx0 + cardW - fz(26), cy0 + fz(38));
      const vf = fitLines(ctx, countUp(String(c.val), easeOut((t - 0.1 - i * 0.12) * 2.2)), cardW - fz(52), 1, fz(40), fz(22), 800, FONT_HEAD);
      ctx.fillStyle = palette.accent;
      ctx.font = `800 ${vf.px}px ${FONT_HEAD}`;
      ctx.fillText(vf.lines[0] || '', cx0 + cardW - fz(26), cy0 + cardH - fz(26));
      ctx.restore();
    });
    drawFooterBar(ctx, w, h, fz, palette, prod.priceIqd ? `${prod.priceIqd}` : 'عرض خاص', p);
    return;
  }

  // ------------------------------------------------ الخاتمة
  const t = (p - T_SPECS) / (1 - T_SPECS);
  const last = sceneImg(scenes.length - 1) || hero;
  if (last) {
    const b = blurred(last);
    drawCover(ctx, b, b.width, b.height, w, h, 1.3 + t * 0.05);
  }
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  ctx.fillRect(0, 0, w, h);
  const e = easeOut(t * 2.5);
  const plate = fz(portrait ? 150 : 120);
  ctx.save();
  ctx.globalAlpha = e;
  logoPlate(ctx, logoImg, w / 2 - plate / 2, h * (portrait ? 0.15 : 0.1), plate, fz(30));
  ctx.restore();

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.globalAlpha = e;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${fz(36)}px ${FONT_HEAD}`;
  ctx.fillText(COMPANY_PROFILE.name, w / 2, h * (portrait ? 0.15 : 0.1) + plate + fz(60));
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `600 ${fz(24)}px ${FONT_BODY}`;
  const addr = fitLines(ctx, COMPANY_PROFILE.address, w * 0.84, 2, fz(24), fz(18), 600, FONT_BODY);
  addr.lines.forEach((ln, i) => ctx.fillText(ln, w / 2, h * (portrait ? 0.15 : 0.1) + plate + fz(104) + i * fz(34)));
  ctx.restore();

  const pulse = 1 + Math.sin(t * Math.PI * 4) * 0.03;
  ctx.save();
  ctx.globalAlpha = e;
  ctx.translate(w / 2, h * (portrait ? 0.6 : 0.64));
  ctx.scale(pulse, pulse);
  ctx.fillStyle = palette.secondary;
  roundedPath(ctx, -w * 0.4, -fz(56), w * 0.8, fz(112), fz(24));
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.direction = 'ltr';
  ctx.font = `800 ${fz(portrait ? 54 : 44)}px "JetBrains Mono", "DejaVu Sans Mono", monospace`;
  ctx.fillText(COMPANY_PROFILE.phone, 0, fz(18));
  ctx.restore();

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.globalAlpha = e;
  ctx.fillStyle = palette.accent;
  const ctaFit = fitLines(ctx, result.videoCta || 'اتصل الآن واطلب عرضك', w * 0.84, 2, fz(30), fz(20), 700, FONT_BODY);
  ctx.font = `700 ${ctaFit.px}px ${FONT_BODY}`;
  ctaFit.lines.forEach((ln, i) => ctx.fillText(ln, w / 2, h * (portrait ? 0.74 : 0.8) + i * ctaFit.px * 1.5));
  ctx.restore();
}

function drawFooterBar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fz: (n: number) => number,
  palette: CinematicPalette,
  leftText: string,
  progress = 0,
) {
  const bh = fz(60);
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(0, h - bh - fz(4), w, fz(4));
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, h - bh - fz(4), w * progress, fz(4));
  ctx.fillStyle = palette.secondary;
  ctx.fillRect(0, h - bh, w, bh);
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.font = `800 ${fz(24)}px "JetBrains Mono", "DejaVu Sans Mono", monospace`;
  ctx.fillText(COMPANY_PROFILE.phone, fz(24), h - bh / 2);
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  const fit = fitLines(ctx, leftText, w * 0.5, 1, fz(20), fz(14), 700, FONT_BODY);
  ctx.font = `700 ${fit.px}px ${FONT_BODY}`;
  ctx.fillText(fit.lines[0] || '', w - fz(24), h - bh / 2);
  ctx.restore();
}
