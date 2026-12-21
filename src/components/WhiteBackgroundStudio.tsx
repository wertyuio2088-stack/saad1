import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clapperboard,
  Download,
  Eraser,
  FileText,
  FlipHorizontal,
  Loader2,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { COMPANY_PROFILE } from '../data/catalog.ts';
import { downloadCanvasPagesAsPdf } from '../utils/documentExports.ts';
import type { ProductItem } from '../types.ts';

interface WhiteBackgroundStudioProps {
  product: ProductItem;
  onSaveProcessedImage: (productId: string, newUrl: string) => Promise<void>;
  onSendToVideo: (product: ProductItem) => void;
  onSendToPublish: (product: ProductItem) => void;
}

type StudioTemplate =
  | 'pure-white'
  | 'industrial-card'
  | 'tiktok-vertical'
  | 'clean-cutout'
  | 'dark-luxury'
  | 'split-specs'
  | 'blueprint-pro'
  | 'gold-vip';
type AspectPreset = '1:1' | '4:5' | '9:16';

export const WhiteBackgroundStudio: React.FC<WhiteBackgroundStudioProps> = ({
  product,
  onSaveProcessedImage,
  onSendToVideo,
  onSendToPublish,
}) => {
  const [sourceSrc, setSourceSrc] = useState<string>(product.imageUrl);
  const [template, setTemplate] = useState<StudioTemplate>('pure-white');
  const [aspect, setAspect] = useState<AspectPreset>('1:1');

  // Image processing controls
  const [bgRemoveEnabled, setBgRemoveEnabled] = useState(true);
  const [bgThreshold, setBgThreshold] = useState(28);
  const [contactShadow, setContactShadow] = useState(true);
  const [brightness, setBrightness] = useState(104);
  const [contrast, setContrast] = useState(108);
  const [saturation, setSaturation] = useState(106);
  const [sharpness, setSharpness] = useState(25);
  const [scale, setScale] = useState(86);
  const [offsetY, setOffsetY] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);

  // Branding toggles
  const [showLogo, setShowLogo] = useState(true);
  const [logoCorner, setLogoCorner] = useState<'right' | 'left'>('right');
  const [bgTint, setBgTint] = useState<'#FFFFFF' | '#F8FAFC' | '#F1F5F9'>('#FFFFFF');
  const [showWarrantySeal, setShowWarrantySeal] = useState(true);
  const [showSpecsBar, setShowSpecsBar] = useState(true);
  const [showPriceBadge, setShowPriceBadge] = useState(true);
  const [studioGlow, setStudioGlow] = useState(true);
  const [showBeforeCompare, setShowBeforeCompare] = useState(false);
  const [customHeadline, setCustomHeadline] = useState(product.name);
  const [customSubtext, setCustomSubtext] = useState(`${product.origin} · ${product.phase} · ${product.powerHp}`);

  // Manual white-eraser brush
  const [eraserActive, setEraserActive] = useState(false);
  const [brushSize, setBrushSize] = useState(26);
  const [eraserMaskVersion, setEraserMaskVersion] = useState(0);

  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingBgAi, setIsGeneratingBgAi] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const rawImgRef = useRef<HTMLImageElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const uploadRef = useRef<HTMLInputElement>(null);

  // Sync product changes
  useEffect(() => {
    setSourceSrc(product.imageUrl);
    setCustomHeadline(product.name);
    setCustomSubtext(`${product.origin} · ${product.phase} · ${product.powerHp}`);
    if (maskCanvasRef.current) {
      const mctx = maskCanvasRef.current.getContext('2d');
      mctx?.clearRect(0, 0, maskCanvasRef.current.width, maskCanvasRef.current.height);
      setEraserMaskVersion((v) => v + 1);
    }
  }, [product]);

  // Load logo once
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      logoImgRef.current = img;
      renderStudio();
    };
    img.src = COMPANY_PROFILE.logoUrl;
  }, []);

  // Load source image
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      rawImgRef.current = img;
      if (!maskCanvasRef.current) {
        maskCanvasRef.current = document.createElement('canvas');
      }
      maskCanvasRef.current.width = img.naturalWidth || 800;
      maskCanvasRef.current.height = img.naturalHeight || 800;
      renderStudio();
    };
    img.src = sourceSrc;
  }, [sourceSrc]);

  const getCanvasDimensions = (preset: AspectPreset) => {
    if (preset === '4:5') return { w: 1080, h: 1350 };
    if (preset === '9:16') return { w: 1080, h: 1920 };
    return { w: 1080, h: 1080 };
  };

  // Process cutout + sharpen + brightness/contrast on offscreen canvas
  const buildProcessedProductCanvas = useCallback((): HTMLCanvasElement | null => {
    const img = rawImgRef.current;
    if (!img) return null;

    const maxDim = 900;
    const ratio = Math.min(maxDim / img.naturalWidth, maxDim / img.naturalHeight, 1);
    const w = Math.max(1, Math.round(img.naturalWidth * ratio));
    const h = Math.max(1, Math.round(img.naturalHeight * ratio));

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d', { willReadFrequently: true });
    if (!octx) return null;

    octx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
    octx.drawImage(img, 0, 0, w, h);
    octx.filter = 'none';

    const imgData = octx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // 1. Edge-seeded flood-fill background remover to pure transparent/white
    if (bgRemoveEnabled && bgThreshold > 0) {
      const sampleCorners = [
        [0, 0],
        [w - 1, 0],
        [0, h - 1],
        [w - 1, h - 1],
      ];
      let bgR = 0;
      let bgG = 0;
      let bgB = 0;
      for (const [cx, cy] of sampleCorners) {
        const idx = (cy * w + cx) * 4;
        bgR += data[idx];
        bgG += data[idx + 1];
        bgB += data[idx + 2];
      }
      bgR /= 4;
      bgG /= 4;
      bgB /= 4;

      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const pushIfBg = (x: number, y: number) => {
        const p = y * w + x;
        if (visited[p]) return;
        const i = p * 4;
        const dist = Math.abs(data[i] - bgR) + Math.abs(data[i + 1] - bgG) + Math.abs(data[i + 2] - bgB);
        const isBrightNeutral = data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235;
        if (dist <= bgThreshold * 3 || isBrightNeutral) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < w; x++) {
        pushIfBg(x, 0);
        pushIfBg(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        pushIfBg(0, y);
        pushIfBg(w - 1, y);
      }

      while (head < tail) {
        const p = queue[head++];
        const x = p % w;
        const y = Math.floor(p / w);
        const idx = p * 4;
        data[idx + 3] = 0;

        if (x > 0) pushIfBg(x - 1, y);
        if (x < w - 1) pushIfBg(x + 1, y);
        if (y > 0) pushIfBg(x, y - 1);
        if (y < h - 1) pushIfBg(x, y + 1);
      }
    }

    // 2. Apply manual eraser mask if user brushed areas
    if (maskCanvasRef.current) {
      const mCanvas = document.createElement('canvas');
      mCanvas.width = w;
      mCanvas.height = h;
      const mctx = mCanvas.getContext('2d');
      if (mctx) {
        mctx.drawImage(maskCanvasRef.current, 0, 0, w, h);
        const maskData = mctx.getImageData(0, 0, w, h).data;
        for (let i = 0; i < data.length; i += 4) {
          if (maskData[i + 3] > 20) {
            data[i + 3] = 0;
          }
        }
      }
    }

    // 3. Apply 3x3 Sharpen Filter
    if (sharpness > 0) {
      const amount = (sharpness / 100) * 0.85;
      const copy = new Uint8ClampedArray(data);
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = (y * w + x) * 4;
          if (copy[i + 3] === 0) continue;
          for (let c = 0; c < 3; c++) {
            const center = copy[i + c] * (1 + 4 * amount);
            const neighbors =
              (copy[((y - 1) * w + x) * 4 + c] +
                copy[((y + 1) * w + x) * 4 + c] +
                copy[(y * w + (x - 1)) * 4 + c] +
                copy[(y * w + (x + 1)) * 4 + c]) *
              amount;
            data[i + c] = Math.min(255, Math.max(0, center - neighbors));
          }
        }
      }
    }

    octx.putImageData(imgData, 0, 0);
    return off;
  }, [bgRemoveEnabled, bgThreshold, brightness, contrast, saturation, sharpness, eraserMaskVersion]);

  const renderStudio = useCallback(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { w, h } = getCanvasDimensions(aspect);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    // 1. Crisp Studio Base (Pure White default, Dark Luxury, Blueprint Pro, or Gold VIP)
    const isDarkTpl = template === 'dark-luxury' || template === 'blueprint-pro';
    ctx.fillStyle =
      template === 'blueprint-pro'
        ? '#0B1E3D'
        : template === 'gold-vip'
          ? '#FFFBEB'
          : isDarkTpl
            ? '#0F172A'
            : bgTint;
    ctx.fillRect(0, 0, w, h);

    if (studioGlow) {
      const glow = ctx.createRadialGradient(w / 2, h * 0.46, 20, w / 2, h * 0.46, w * 0.48);
      if (isDarkTpl) {
        glow.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
        glow.addColorStop(0.55, 'rgba(30, 58, 138, 0.14)');
        glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
      } else if (template === 'gold-vip') {
        glow.addColorStop(0, 'rgba(251, 191, 36, 0.35)');
        glow.addColorStop(0.65, 'rgba(254, 243, 199, 0.2)');
        glow.addColorStop(1, 'rgba(255, 251, 235, 0)');
      } else {
        glow.addColorStop(0, 'rgba(219, 234, 254, 0.55)');
        glow.addColorStop(0.65, 'rgba(241, 245, 249, 0.18)');
        glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      }
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    }

    // Optional subtle technical background for industrial-card / tiktok-vertical / split-specs / blueprint-pro / gold-vip
    if (
      template === 'industrial-card' ||
      template === 'tiktok-vertical' ||
      template === 'split-specs' ||
      template === 'gold-vip' ||
      isDarkTpl
    ) {
      ctx.strokeStyle =
        template === 'blueprint-pro'
          ? 'rgba(56, 189, 248, 0.18)'
          : template === 'gold-vip'
            ? 'rgba(217, 119, 6, 0.22)'
            : isDarkTpl
              ? 'rgba(51, 65, 85, 0.45)'
              : 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 1;
      const step = 54;
      for (let gx = 0; gx < w; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += step) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Top Royal Blue + Emerald / Gold accent bar
      ctx.fillStyle = template === 'gold-vip' ? '#B45309' : isDarkTpl ? '#38BDF8' : '#1E3A8A';
      ctx.fillRect(0, 0, w, 18);
      ctx.fillStyle = template === 'gold-vip' ? '#F59E0B' : '#15803D';
      ctx.fillRect(0, 18, w * 0.35, 6);
    }

    // 2. Product Zone Calculation
    const headerReserve = template === 'clean-cutout' ? 40 : template === 'tiktok-vertical' ? 260 : 170;
    const footerReserve = template === 'clean-cutout' ? 40 : template === 'tiktok-vertical' ? 380 : 250;
    const availableH = h - headerReserve - footerReserve;
    const centerY = headerReserve + availableH / 2 + offsetY * 3;
    const centerX = template === 'split-specs' ? w * 0.33 : w / 2;

    // 3. Soft Studio Contact Shadow beneath pump
    if (contactShadow) {
      const shadowY = centerY + availableH * 0.36;
      const grad = ctx.createRadialGradient(centerX, shadowY, 10, centerX, shadowY, w * 0.34);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.22)');
      grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.08)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.save();
      ctx.translate(centerX, shadowY);
      ctx.scale(1, 0.22);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Draw processed cutout product
    const processed = buildProcessedProductCanvas();
    if (processed) {
      const zoneW = template === 'split-specs' ? w * 0.52 : w * 0.84;
      const fitScale = Math.min(zoneW / processed.width, (availableH * 0.92) / processed.height);
      const finalScale = fitScale * (scale / 100);
      const drawW = processed.width * finalScale;
      const drawH = processed.height * finalScale;

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate((rotation * Math.PI) / 180);
      if (flipH) ctx.scale(-1, 1);
      ctx.drawImage(processed, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    if (template === 'split-specs') {
      const panelX = w * 0.62;
      const panelW = w * 0.34;
      const sideSpecs = [
        { k: 'المنشأ الأصلي', v: product.origin },
        { k: 'القدرة الكهربائية', v: `${product.powerHp} (${product.powerKw})` },
        { k: 'نظام التشغيل', v: product.phase },
        { k: 'الرفع والتصريف', v: `${product.maxHeadM} | ${product.maxFlow}` },
        { k: 'الفتحات والضمان', v: `${product.inletOutlet} · ${product.warranty}` },
      ];
      ctx.save();
      ctx.direction = 'rtl';
      sideSpecs.forEach((sp, idx) => {
        const sy = headerReserve + 30 + idx * 92;
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(panelX, sy, panelW, 76, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#64748B';
        ctx.textAlign = 'right';
        ctx.font = '600 16px Tajawal, sans-serif';
        ctx.fillText(sp.k, panelX + panelW - 18, sy + 27);

        ctx.fillStyle = '#1E3A8A';
        ctx.font = '800 19px Cairo, sans-serif';
        ctx.fillText(sp.v.slice(0, 26), panelX + panelW - 18, sy + 56);
      });
      ctx.restore();
    }

    if (template === 'clean-cutout') {
      return;
    }

    // 5. Header Brand Lockup + Logo
    if (showLogo && logoImgRef.current) {
      const logoH = aspect === '9:16' ? 115 : 95;
      const logoW = (logoImgRef.current.naturalWidth / logoImgRef.current.naturalHeight) * logoH;
      const lx = logoCorner === 'right' ? w - logoW - 44 : 44;
      ctx.save();
      if (isDarkTpl) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(lx - 8, 32, logoW + 16, logoH + 12, 12);
        ctx.fill();
      } else {
        ctx.globalCompositeOperation = 'multiply';
      }
      ctx.drawImage(logoImgRef.current, lx, 38, logoW, logoH);
      ctx.restore();
    }

    // Origin + Category Headline
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = logoCorner === 'right' ? 'left' : 'right';
    const textX = logoCorner === 'right' ? 48 : w - 48;
    ctx.fillStyle = isDarkTpl ? '#38BDF8' : '#1E3A8A';
    ctx.font = 'bold 26px Cairo, sans-serif';
    ctx.fillText(COMPANY_PROFILE.name, textX, 72);

    ctx.fillStyle = isDarkTpl ? '#86EFAC' : '#15803D';
    ctx.font = '600 22px Tajawal, sans-serif';
    ctx.fillText(`${product.category} · منشأ ${product.origin}`, textX, 108);

    if (showPriceBadge && product.priceIqd) {
      const badgeText = product.priceIqd;
      ctx.font = 'bold 24px Cairo, sans-serif';
      const tw = ctx.measureText(badgeText).width + 44;
      const bx = logoCorner === 'right' ? 48 : w - 48 - tw;
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.roundRect(bx, 128, tw, 44, 8);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(badgeText, bx + tw / 2, 158);
    }

    if (showWarrantySeal) {
      const sealX = logoCorner === 'right' ? w - 120 : 120;
      const sealY = headerReserve + 48;
      ctx.fillStyle = isDarkTpl ? '#1E293B' : '#EFF6FF';
      ctx.strokeStyle = isDarkTpl ? '#38BDF8' : '#1E3A8A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sealX, sealY, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isDarkTpl ? '#FFFFFF' : '#1E3A8A';
      ctx.textAlign = 'center';
      ctx.font = '800 18px Cairo, sans-serif';
      ctx.fillText('ضمان حقيقي', sealX, sealY - 4);
      ctx.fillStyle = isDarkTpl ? '#86EFAC' : '#15803D';
      ctx.font = 'bold 17px Tajawal, sans-serif';
      ctx.fillText(`منشأ ${product.origin}`, sealX, sealY + 22);
    }
    ctx.restore();

    // 6. Bottom Commercial Specifications & Contact Footer
    const footerH = aspect === '9:16' ? 320 : 215;
    const footerTop = h - footerH;

    ctx.fillStyle = template === 'pure-white' ? '#F8FAFC' : '#0F172A';
    ctx.fillRect(0, footerTop, w, footerH);

    // Hairline separator
    ctx.fillStyle = template === 'pure-white' ? '#E2E8F0' : '#1E3A8A';
    ctx.fillRect(0, footerTop, w, 4);

    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = template === 'pure-white' ? '#0F172A' : '#FFFFFF';
    ctx.font = aspect === '9:16' ? '800 38px Cairo, sans-serif' : '800 34px Cairo, sans-serif';
    ctx.fillText(customHeadline.slice(0, 44), w - 48, footerTop + 56);

    ctx.fillStyle = template === 'pure-white' ? '#334155' : '#CBD5E1';
    ctx.font = '600 24px Tajawal, sans-serif';
    ctx.fillText(customSubtext.slice(0, 62), w - 48, footerTop + 96);

    if (showSpecsBar) {
      const specs = [
        { k: 'القدرة', v: product.powerHp || '—' },
        { k: 'أقصى رفع', v: product.maxHeadM || '—' },
        { k: 'التصريف', v: product.maxFlow || '—' },
        { k: 'الفتحات', v: product.inletOutlet || '—' },
      ];
      const boxW = (w - 96 - 36) / 4;
      const boxY = footerTop + 114;
      specs.forEach((sp, i) => {
        const bx = w - 48 - (i + 1) * boxW - i * 12;
        ctx.fillStyle = template === 'pure-white' ? '#FFFFFF' : '#1E293B';
        ctx.strokeStyle = template === 'pure-white' ? '#CBD5E1' : '#334155';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx, boxY, boxW, 64, 8);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = template === 'pure-white' ? '#64748B' : '#94A3B8';
        ctx.font = '500 17px Tajawal, sans-serif';
        ctx.fillText(sp.k, bx + boxW / 2, boxY + 24);

        ctx.fillStyle = template === 'pure-white' ? '#1E3A8A' : '#FFFFFF';
        ctx.font = 'bold 19px Cairo, sans-serif';
        ctx.fillText(sp.v.slice(0, 16), bx + boxW / 2, boxY + 50);
      });
    }

    // Contact Strip at very bottom
    const stripY = h - 46;
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(0, stripY, w, 46);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'right';
    ctx.font = '600 20px Tajawal, sans-serif';
    ctx.fillText(`📍 ${COMPANY_PROFILE.address}`, w - 44, stripY + 30);

    ctx.textAlign = 'left';
    ctx.font = 'bold 23px "JetBrains Mono", monospace';
    ctx.fillText(`TEL: ${COMPANY_PROFILE.phone}`, 44, stripY + 30);
    ctx.restore();
  }, [
    aspect,
    template,
    bgTint,
    logoCorner,
    showWarrantySeal,
    offsetY,
    contactShadow,
    buildProcessedProductCanvas,
    scale,
    rotation,
    flipH,
    showLogo,
    showPriceBadge,
    product,
    customHeadline,
    customSubtext,
    showSpecsBar,
    studioGlow,
  ]);

  useEffect(() => {
    renderStudio();
  }, [renderStudio]);

  const handleTemplateChange = (t: StudioTemplate) => {
    setTemplate(t);
    if (t === 'tiktok-vertical') setAspect('9:16');
    else if (aspect === '9:16') setAspect('1:1');
  };

  const handleAutoEnhance = () => {
    setBrightness(106);
    setContrast(114);
    setSaturation(110);
    setSharpness(40);
    setBgRemoveEnabled(true);
    setBgThreshold(32);
    setContactShadow(true);
  };

  const handleResetAll = () => {
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setSharpness(15);
    setScale(86);
    setOffsetY(0);
    setRotation(0);
    setFlipH(false);
    setBgThreshold(28);
    if (maskCanvasRef.current) {
      const mctx = maskCanvasRef.current.getContext('2d');
      mctx?.clearRect(0, 0, maskCanvasRef.current.width, maskCanvasRef.current.height);
      setEraserMaskVersion((v) => v + 1);
    }
  };

  const paintEraserAtEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!eraserActive || !previewCanvasRef.current || !maskCanvasRef.current) return;
    const rect = previewCanvasRef.current.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;

    const mCanvas = maskCanvasRef.current;
    const mctx = mCanvas.getContext('2d');
    if (!mctx) return;

    mctx.fillStyle = '#000000';
    mctx.beginPath();
    mctx.arc(normX * mCanvas.width, normY * mCanvas.height, brushSize * 1.4, 0, Math.PI * 2);
    mctx.fill();
    setEraserMaskVersion((v) => v + 1);
  };

  const handleCustomPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateStudioAiImage = async () => {
    setIsGeneratingBgAi(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `Heavy duty ${product.origin} ${product.category} ${product.powerHp} industrial water pump isolated clean studio product shot`,
          style: 'commercial studio pure white background ultra sharp',
          model: 'flux',
          width: 1024,
          height: 1024,
        }),
      });
      const json = await res.json();
      if (res.ok && json.url) {
        setSourceSrc(json.url);
        setStatusMsg(`تم توليد صورة ستوديو جديدة عبر ${json.providerUsed || 'Flux AI'} وجاري تفريغها!`);
      } else {
        setStatusMsg(json.error || 'تعذر توليد صورة الاستوديو');
      }
    } catch {
      setStatusMsg('تعذر الاتصال بمولد الصور المجاني.');
    } finally {
      setIsGeneratingBgAi(false);
    }
  };

  const handleSaveToServer = async () => {
    if (!previewCanvasRef.current) return;
    setIsSaving(true);
    setStatusMsg('');
    try {
      const dataUrl = previewCanvasRef.current.toDataURL('image/png', 0.95);
      const res = await fetch('/api/media/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, prefix: `white_bg_${product.id}` }),
      });
      const json = await res.json();
      if (json.url) {
        await onSaveProcessedImage(product.id, json.url);
        setStatusMsg('تم حفظ التصميم بخلفية بيضاء وربطه بالمنتج بنجاح.');
      }
    } catch {
      setStatusMsg('حدث خطأ أثناء حفظ الصورة.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadPng = () => {
    if (!previewCanvasRef.current) return;
    const link = document.createElement('a');
    link.download = `janat-alhareth-${product.id}.png`;
    link.href = previewCanvasRef.current.toDataURL('image/png', 1.0);
    link.click();
  };

  const handleDownloadPdf = () => {
    if (!previewCanvasRef.current) return;
    downloadCanvasPagesAsPdf([previewCanvasRef.current], `JanatAlHareth-Poster-${product.id}.pdf`);
    setStatusMsg('تم تنزيل البوستر بصيغة PDF عالية الدقة بنجاح.');
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
      {/* Right Controls Sidebar (RTL) */}
      <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">استوديو الخلفية البيضاء والتصاميم</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">تفريغ وتنظيف الخلفية، تحسين الدقة، وإضافة شعار جنة الحارث</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isGeneratingBgAi}
              onClick={handleGenerateStudioAiImage}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {isGeneratingBgAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              توليد AI
            </button>
            <button
              type="button"
              onClick={() => uploadRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              تغيير الصورة
            </button>
          </div>
          <input ref={uploadRef} type="file" accept="image/*" onChange={handleCustomPhotoUpload} className="hidden" />
        </div>

        {/* Template & Aspect Selector */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">قالب التصميم والمقاس</span>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              {(['1:1', '4:5', '9:16'] as AspectPreset[]).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAspect(a)}
                  className={`rounded-md px-2.5 py-1 text-xs font-mono font-semibold cursor-pointer ${
                    aspect === a
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'pure-white', label: 'خلفية بيضاء + مواصفات' },
              { id: 'industrial-card', label: 'إطار هندسي فاخر' },
              { id: 'dark-luxury', label: 'استوديو ليلي فاخر VIP' },
              { id: 'split-specs', label: 'لوحة جانبية ومواصفات' },
              { id: 'tiktok-vertical', label: 'بوستر تيك توك عمودي' },
              { id: 'clean-cutout', label: 'منتج أبيض صافي 100%' },
              { id: 'blueprint-pro', label: 'مخطط هندسي أزرق' },
              { id: 'gold-vip', label: 'إطار ذهبي فاخر' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTemplateChange(item.id as StudioTemplate)}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold text-right transition-colors cursor-pointer ${
                  template === item.id
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* White Background & Manual Eraser */}
        <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">عزل وتبييض الخلفية</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAutoEnhance}
                className="inline-flex items-center gap-1 rounded-md bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                تحسين تلقائي
              </button>
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                إعادة
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={bgRemoveEnabled}
                onChange={(e) => setBgRemoveEnabled(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-700"
              />
              <span className="font-medium text-slate-700 dark:text-slate-300">إزالة الخلفية تلقائياً</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={contactShadow}
                onChange={(e) => setContactShadow(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-700"
              />
              <span className="font-medium text-slate-700 dark:text-slate-300">ظل استوديو واقعي</span>
            </label>

            <button
              type="button"
              onClick={() => setEraserActive((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold cursor-pointer ${
                eraserActive
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              {eraserActive ? 'وضع الممحاة مفعل (امسح بالماوس)' : 'فرشاة مسح يدوية'}
            </button>
          </div>

          {bgRemoveEnabled && (
            <div>
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                <span>حساسية إزالة الخلفية</span>
                <span className="font-mono">{bgThreshold}</span>
              </div>
              <input
                type="range"
                min={5}
                max={75}
                value={bgThreshold}
                onChange={(e) => setBgThreshold(Number(e.target.value))}
                className="w-full accent-blue-700"
              />
            </div>
          )}

          {eraserActive && (
            <div>
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                <span>حجم فرشاة المسح</span>
                <span className="font-mono">{brushSize}px</span>
              </div>
              <input
                type="range"
                min={8}
                max={70}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-full accent-amber-600"
              />
            </div>
          )}
        </div>

        {/* Sliders: Brightness, Contrast, Saturation, Sharpness, Scale, Rotation */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
          <div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
              <span>الإضاءة</span>
              <span className="font-mono">{brightness}%</span>
            </div>
            <input type="range" min={75} max={140} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-blue-700" />
          </div>

          <div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
              <span>التباين</span>
              <span className="font-mono">{contrast}%</span>
            </div>
            <input type="range" min={80} max={150} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-blue-700" />
          </div>

          <div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
              <span>الألوان</span>
              <span className="font-mono">{saturation}%</span>
            </div>
            <input type="range" min={60} max={150} value={saturation} onChange={(e) => setSaturation(Number(e.target.value))} className="w-full accent-blue-700" />
          </div>

          <div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
              <span>الحدة (Sharpness)</span>
              <span className="font-mono">{sharpness}%</span>
            </div>
            <input type="range" min={0} max={100} value={sharpness} onChange={(e) => setSharpness(Number(e.target.value))} className="w-full accent-blue-700" />
          </div>

          <div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
              <span>حجم المضخة</span>
              <span className="font-mono">{scale}%</span>
            </div>
            <input type="range" min={50} max={125} value={scale} onChange={(e) => setScale(Number(e.target.value))} className="w-full accent-blue-700" />
          </div>

          <div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
              <span>تدوير</span>
              <span className="font-mono">{rotation}°</span>
            </div>
            <input type="range" min={-15} max={15} value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="w-full accent-blue-700" />
          </div>

          <div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-1">
              <span>إزاحة عمودية</span>
              <span className="font-mono">{offsetY}</span>
            </div>
            <input type="range" min={-50} max={50} value={offsetY} onChange={(e) => setOffsetY(Number(e.target.value))} className="w-full accent-blue-700" />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setFlipH((f) => !f)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <FlipHorizontal className="w-3.5 h-3.5" />
              عكس الاتجاه
            </button>
          </div>
        </div>

        {/* Text & Branding Controls */}
        {template !== 'clean-cutout' && (
          <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">نصوص وعناصر التصميم</span>
            <input
              type="text"
              value={customHeadline}
              onChange={(e) => setCustomHeadline(e.target.value)}
              placeholder="العنوان الرئيسي على الصورة"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-semibold focus:border-blue-600 focus:outline-none"
            />
            <input
              type="text"
              value={customSubtext}
              onChange={(e) => setCustomSubtext(e.target.value)}
              placeholder="السطر الفرعي"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
            />
            <div className="flex flex-wrap gap-3 text-xs text-slate-700 dark:text-slate-300 pt-1">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={showLogo} onChange={(e) => setShowLogo(e.target.checked)} />
                شعار جنة الحارث
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={showWarrantySeal} onChange={(e) => setShowWarrantySeal(e.target.checked)} />
                ختم الضمان والمنشأ
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={showSpecsBar} onChange={(e) => setShowSpecsBar(e.target.checked)} />
                جدول المواصفات
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={showPriceBadge} onChange={(e) => setShowPriceBadge(e.target.checked)} />
                شارة السعر / العرض
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={studioGlow} onChange={(e) => setStudioGlow(e.target.checked)} />
                إضاءة استوديو دائرية
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">خلفية الاستوديو</span>
                <div className="flex gap-1">
                  {[
                    { c: '#FFFFFF' as const, l: 'أبيض نقي' },
                    { c: '#F8FAFC' as const, l: 'ثلجي' },
                    { c: '#F1F5F9' as const, l: 'رمادي' },
                  ].map((t) => (
                    <button
                      key={t.c}
                      type="button"
                      onClick={() => setBgTint(t.c)}
                      className={`flex-1 rounded border py-1 text-[11px] font-semibold cursor-pointer ${
                        bgTint === t.c ? 'border-blue-600 text-blue-700 dark:text-blue-400' : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {t.l}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">مكان الشعار</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setLogoCorner('right')}
                    className={`flex-1 rounded border py-1 text-[11px] font-semibold cursor-pointer ${
                      logoCorner === 'right' ? 'border-blue-600 text-blue-700 dark:text-blue-400' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    يمين
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoCorner('left')}
                    className={`flex-1 rounded border py-1 text-[11px] font-semibold cursor-pointer ${
                      logoCorner === 'left' ? 'border-blue-600 text-blue-700 dark:text-blue-400' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    يسار
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Left Live Studio Canvas Preview */}
      <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">معاينة التصميم الفورية (دقة عالية)</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              {aspect === '9:16' ? '1080 × 1920 px (TikTok / Reels)' : aspect === '4:5' ? '1080 × 1350 px (Facebook Portrait)' : '1080 × 1080 px (Facebook Square)'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBeforeCompare((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                showBeforeCompare
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {showBeforeCompare ? 'عرض التصميم النهائي' : 'مقارنة الأصل'}
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              تنزيل PNG
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              تنزيل PDF
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveToServer}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              حفظ للمنتج
            </button>
            <button
              type="button"
              onClick={() => onSendToVideo(product)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Clapperboard className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              للمونتاج
            </button>
            <button
              type="button"
              onClick={() => onSendToPublish(product)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              نشر تلقائي
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {statusMsg}
          </div>
        )}

        <div className="relative flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-950 p-6 min-h-[540px]">
          {showBeforeCompare && (
            <div className="absolute inset-4 z-10 flex flex-col items-center justify-center rounded-xl bg-white/95 dark:bg-slate-900/95 p-4 border border-blue-300">
              <span className="mb-2 text-xs font-bold text-blue-700 dark:text-blue-400">الصورة الأصلية قبل العزل والتبييض</span>
              <img src={sourceSrc} alt="الأصل" className="max-h-[480px] object-contain rounded-lg" />
            </div>
          )}
          <canvas
            ref={previewCanvasRef}
            onPointerDown={(e) => {
              if (!eraserActive) return;
              isDrawingRef.current = true;
              paintEraserAtEvent(e);
            }}
            onPointerMove={(e) => {
              if (!eraserActive || !isDrawingRef.current) return;
              paintEraserAtEvent(e);
            }}
            onPointerUp={() => {
              isDrawingRef.current = false;
            }}
            onPointerLeave={() => {
              isDrawingRef.current = false;
            }}
            className={`max-h-[560px] w-auto max-w-full rounded-lg bg-white shadow-sm border border-slate-200 dark:border-slate-700 ${
              eraserActive ? 'cursor-crosshair' : 'cursor-default'
            }`}
          />
        </div>

        <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Sparkles className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
          نصيحة: اضغط "حفظ للمنتج" بعد إنهاء التصميم ليتم اعتماده تلقائياً في استوديو الفيديو وجدول النشر التلقائي.
        </p>
      </div>
    </div>
  );
};
