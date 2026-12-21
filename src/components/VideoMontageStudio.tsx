import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  Eye,
  Film,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import { COMPANY_PROFILE } from '../data/catalog.ts';
import type { GeneratedCampaign, ProductItem, VoiceProvider } from '../types.ts';

interface VideoMontageStudioProps {
  product: ProductItem;
  campaign: GeneratedCampaign | null;
  voiceProvider: VoiceProvider;
  quoteMontage?: { imageUrl: string; summary: string } | null;
  onClearQuoteMontage?: () => void;
  onVideoSaved: (productId: string, videoUrl: string) => Promise<void>;
  onSendToPublish: (product: ProductItem, videoUrl?: string) => void;
}

type VideoRatio = '9:16' | '1:1' | '16:9';
type MotionStyle =
  | 'cinematic'
  | 'tiktok-fast'
  | 'blueprint'
  | 'showroom-3d'
  | 'flash-sale'
  | 'neon-industrial'
  | 'split-compare'
  | 'cinema-gold'
  | 'royal-emerald'
  | 'studio-spotlight'
  | 'obsidian-vip'
  | 'kinetic-wave'
  | 'titanium-hud'
  | 'crimson-hydraulic'
  | 'solar-desert'
  | 'minimal-clean';
type AudioPreset = 'corporate' | 'energetic' | 'luxury-ambient' | 'industrial-beat' | 'none' | 'voiceover';

export const VideoMontageStudio: React.FC<VideoMontageStudioProps> = ({
  product,
  campaign,
  voiceProvider,
  quoteMontage,
  onClearQuoteMontage,
  onVideoSaved,
  onSendToPublish,
}) => {
  const [ratio, setRatio] = useState<VideoRatio>('9:16');
  const [quality, setQuality] = useState<'720p' | '1080p'>('1080p');
  const [durationSec, setDurationSec] = useState<number>(12);
  const [fps, setFps] = useState<24 | 30 | 60>(30);
  const [highBitrate, setHighBitrate] = useState<boolean>(true);
  const [motionStyle, setMotionStyle] = useState<MotionStyle>('cinematic');
  const [audioPreset, setAudioPreset] = useState<AudioPreset>('corporate');
  const [showCornerLogo, setShowCornerLogo] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [promoBadge, setPromoBadge] = useState('جديد · فحص وضمان حقيقي');
  const [musicVolume, setMusicVolume] = useState(0.14);
  const [voiceVolume, setVoiceVolume] = useState(1.05);
  const [ffmpegAvailable, setFfmpegAvailable] = useState(false);
  const [isConvertingMp4, setIsConvertingMp4] = useState(false);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [mp4DownloadUrl, setMp4DownloadUrl] = useState('');
  const [coverThumbnailUrl, setCoverThumbnailUrl] = useState('');

  const [hookText, setHookText] = useState(
    quoteMontage?.summary || campaign?.videoHook || `أقوى ${product.category} — منشأ ${product.origin} أصلي`,
  );
  const [specsBullets, setSpecsBullets] = useState<string[]>(
    campaign?.videoSpecsBullets || [
      `القدرة: ${product.powerHp} (${product.phase})`,
      `أقصى رفع: ${product.maxHeadM}`,
      `التصريف: ${product.maxFlow}`,
      `${product.warranty}`,
    ],
  );
  const [ctaText, setCtaText] = useState(
    campaign?.videoCta || `اطلبها الآن من ${COMPANY_PROFILE.address} — ${COMPANY_PROFILE.phone}`,
  );
  const [extraImages, setExtraImages] = useState<string[]>(quoteMontage?.imageUrl ? [quoteMontage.imageUrl] : []);

  // Playback & Export state
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0.28);
  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [exportedVideoUrl, setExportedVideoUrl] = useState<string>('');
  const [savedServerVideoUrl, setSavedServerVideoUrl] = useState<string>(product.videoUrl || '');
  const [statusMessage, setStatusMessage] = useState('');

  // Microphone + AI TTS Voiceover
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [isGeneratingAiVoice, setIsGeneratingAiVoice] = useState(false);
  const [voiceoverUrl, setVoiceoverUrl] = useState<string>('');
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micChunksRef = useRef<Blob[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const productImgRef = useRef<HTMLImageElement | null>(null);
  const extraImgsRef = useRef<HTMLImageElement[]>([]);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const extraFileRef = useRef<HTMLInputElement>(null);

  const audioUploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/media/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ffmpegAvailable) setFfmpegAvailable(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (quoteMontage?.imageUrl) {
      setExtraImages([quoteMontage.imageUrl]);
      setHookText(quoteMontage.summary);
    } else {
      setHookText(campaign?.videoHook || `أقوى ${product.category} — منشأ ${product.origin} أصلي`);
    }
    setSpecsBullets(
      campaign?.videoSpecsBullets || [
        `القدرة: ${product.powerHp} (${product.phase})`,
        `أقصى رفع: ${product.maxHeadM}`,
        `التصريف: ${product.maxFlow}`,
        `${product.warranty}`,
      ],
    );
    setCtaText(campaign?.videoCta || `${COMPANY_PROFILE.address} — ${COMPANY_PROFILE.phone}`);
    setSavedServerVideoUrl(product.videoUrl || '');
  }, [product, campaign, quoteMontage]);


  useEffect(() => {
    const logo = new Image();
    logo.crossOrigin = 'anonymous';
    logo.onload = () => {
      logoImgRef.current = logo;
    };
    logo.src = COMPANY_PROFILE.logoUrl;
  }, []);


  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      productImgRef.current = img;
    };
    img.src = product.processedImageUrl || product.imageUrl;
  }, [product.processedImageUrl, product.imageUrl]);


  useEffect(() => {
    if (extraImages.length > 0) {
      let alive = true;
      Promise.all(
        extraImages.slice(0, 3).map(
          (src) =>
            new Promise<HTMLImageElement | null>((resolve) => {
              const img = new Image();
              img.crossOrigin = 'anonymous';
              img.onload = () => resolve(img);
              img.onerror = () => resolve(null);
              img.src = src;
            }),
        ),
      ).then((imgs) => {
        if (alive) {
          extraImgsRef.current = imgs.filter((im): im is HTMLImageElement => Boolean(im));
        }
      });
      return () => {
        alive = false;
      };
    } else {
      extraImgsRef.current = [];
    }
  }, [extraImages]);

  const getVideoResolution = (r: VideoRatio, q: '720p' | '1080p') => {
    const scale = q === '1080p' ? (r === '1:1' ? 1.2 : 1.5) : 1;
    if (r === '9:16') return { w: 720, h: 1280, scale };
    if (r === '16:9') return { w: 1280, h: 720, scale };
    return { w: 900, h: 900, scale };
  };

  const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

  const drawVideoFrame = useCallback(
    (p: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { w, h, scale } = getVideoResolution(ratio, quality);
      const targetW = Math.round(w * scale);
      const targetH = Math.round(h * scale);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);

      if (motionStyle === 'blueprint') {
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx < w; gx += 48) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
          ctx.stroke();
        }
        for (let gy = 0; gy < h; gy += 48) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }
      }

      ctx.fillStyle = '#1E3A8A';
      ctx.fillRect(0, 0, w, 14);
      ctx.fillStyle = '#15803D';
      ctx.fillRect(0, 14, w * p, 6);

      // Scene 1: Intro Hook
      if (p < 0.22) {
        const local = easeOutCubic(p / 0.22);
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#FFFFFF');
        bgGrad.addColorStop(1, '#F1F5F9');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 20, w, h - 20);

        if (logoImgRef.current) {
          const lh = ratio === '16:9' ? 150 : 190;
          const lw = (logoImgRef.current.naturalWidth / logoImgRef.current.naturalHeight) * lh;
          ctx.save();
          ctx.globalAlpha = local;
          ctx.translate(w / 2, h * 0.34);
          ctx.scale(0.85 + 0.15 * local, 0.85 + 0.15 * local);
          ctx.globalCompositeOperation = 'multiply';
          ctx.drawImage(logoImgRef.current, -lw / 2, -lh / 2, lw, lh);
          ctx.restore();
        }

        ctx.save();
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.globalAlpha = local;
        ctx.fillStyle = '#1E3A8A';
        ctx.font = ratio === '16:9' ? '800 42px Cairo, sans-serif' : '800 38px Cairo, sans-serif';
        ctx.fillText(COMPANY_PROFILE.name, w / 2, h * 0.54);

        const slideOffset = (1 - local) * 40;
        ctx.fillStyle = '#15803D';
        ctx.beginPath();
        ctx.roundRect(w * 0.08, h * 0.61 + slideOffset, w * 0.84, 110, 14);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 26px Cairo, sans-serif';
        ctx.fillText(hookText.slice(0, 48), w / 2, h * 0.61 + 64 + slideOffset);
        ctx.restore();
        return;
      }

      // Scene 2: Product & Optional Multi-Image Slideshow / Quote Card
      if (p < 0.62) {
        const local = (p - 0.22) / 0.4;
        const enter = easeOutCubic(Math.min(1, local * 2.5));
        const allGallery: HTMLImageElement[] = [
          ...(productImgRef.current ? [productImgRef.current] : []),
          ...extraImgsRef.current,
        ];
        const slideIdx = allGallery.length > 1 ? Math.min(allGallery.length - 1, Math.floor(local * allGallery.length)) : 0;
        const activeImg = allGallery[slideIdx] || productImgRef.current;

        const isNeon = motionStyle === 'neon-industrial' || motionStyle === 'titanium-hud';
        const isGold = motionStyle === 'cinema-gold' || motionStyle === 'solar-desert';
        const isEmerald = motionStyle === 'royal-emerald';
        const isSpotlight = motionStyle === 'studio-spotlight' || motionStyle === 'minimal-clean';
        const isObsidian = motionStyle === 'obsidian-vip' || motionStyle === 'crimson-hydraulic';
        const isKinetic = motionStyle === 'kinetic-wave';
        if (motionStyle === 'titanium-hud') {
          const hudBg = ctx.createLinearGradient(0, 0, w, h);
          hudBg.addColorStop(0, '#042F2E');
          hudBg.addColorStop(1, '#0F172A');
          ctx.fillStyle = hudBg;
          ctx.fillRect(0, 20, w, h - 20);
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
          ctx.lineWidth = 2;
          ctx.strokeRect(24, 34, w - 48, h - 54);
        } else if (motionStyle === 'crimson-hydraulic') {
          const crBg = ctx.createLinearGradient(0, 0, 0, h);
          crBg.addColorStop(0, '#1F0A0A');
          crBg.addColorStop(1, '#450A0A');
          ctx.fillStyle = crBg;
          ctx.fillRect(0, 20, w, h - 20);
        } else if (motionStyle === 'solar-desert') {
          const solBg = ctx.createLinearGradient(0, 0, w, h);
          solBg.addColorStop(0, '#FFFBEB');
          solBg.addColorStop(1, '#FDE68A');
          ctx.fillStyle = solBg;
          ctx.fillRect(0, 20, w, h - 20);
        } else if (isNeon) {
          const neonBg = ctx.createLinearGradient(0, 0, 0, h);
          neonBg.addColorStop(0, '#090D16');
          neonBg.addColorStop(1, '#111827');
          ctx.fillStyle = neonBg;
          ctx.fillRect(0, 20, w, h - 20);
        } else if (isObsidian) {
          const obsBg = ctx.createLinearGradient(0, 0, w, h);
          obsBg.addColorStop(0, '#0B0F19');
          obsBg.addColorStop(1, '#1E1B18');
          ctx.fillStyle = obsBg;
          ctx.fillRect(0, 20, w, h - 20);
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 4;
          ctx.strokeRect(18, 28, w - 36, h - 44);
        } else if (isKinetic) {
          const kinBg = ctx.createLinearGradient(0, 0, w, h);
          kinBg.addColorStop(0, '#EFF6FF');
          kinBg.addColorStop(1, '#DBEAFE');
          ctx.fillStyle = kinBg;
          ctx.fillRect(0, 20, w, h - 20);
          ctx.fillStyle = 'rgba(30, 58, 138, 0.08)';
          ctx.beginPath();
          ctx.arc(w * (0.25 + 0.5 * local), h * 0.35, w * 0.34, 0, Math.PI * 2);
          ctx.fill();
        } else if (isEmerald) {
          const emBg = ctx.createLinearGradient(0, 0, 0, h);
          emBg.addColorStop(0, '#022C22');
          emBg.addColorStop(1, '#064E3B');
          ctx.fillStyle = emBg;
          ctx.fillRect(0, 20, w, h - 20);
        } else if (isSpotlight) {
          const spBg = ctx.createRadialGradient(w / 2, h * 0.4, 40, w / 2, h * 0.4, w * 0.8);
          spBg.addColorStop(0, '#FFFFFF');
          spBg.addColorStop(0.55, '#EFF6FF');
          spBg.addColorStop(1, '#DBEAFE');
          ctx.fillStyle = spBg;
          ctx.fillRect(0, 20, w, h - 20);
        } else if (isGold) {
          const goldBg = ctx.createLinearGradient(0, 0, 0, h);
          goldBg.addColorStop(0, '#FFFBEB');
          goldBg.addColorStop(0.55, '#FEF3C7');
          goldBg.addColorStop(1, '#FFFDF7');
          ctx.fillStyle = goldBg;
          ctx.fillRect(0, 20, w, h - 20);
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 4;
          ctx.strokeRect(18, 28, w - 36, h - 44);
        } else if (motionStyle === 'showroom-3d') {
          const floorGrad = ctx.createLinearGradient(0, h * 0.5, 0, h);
          floorGrad.addColorStop(0, '#FFFFFF');
          floorGrad.addColorStop(1, '#E2E8F0');
          ctx.fillStyle = floorGrad;
          ctx.fillRect(0, h * 0.5, w, h * 0.5);
        } else if (motionStyle === 'flash-sale') {
          ctx.fillStyle = '#FEF2F2';
          ctx.fillRect(0, 20, w, 66);
        } else if (motionStyle === 'split-compare') {
          ctx.fillStyle = '#EFF6FF';
          ctx.fillRect(0, 20, w * 0.5, h - 20);
        }

        if (showCornerLogo && logoImgRef.current) {
          const lSize = 68;
          ctx.save();
          if (isNeon || isEmerald || isObsidian) {
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.roundRect(w - lSize - 26, 28, lSize + 10, lSize + 10, 10);
            ctx.fill();
          } else {
            ctx.globalCompositeOperation = 'multiply';
          }
          ctx.drawImage(logoImgRef.current, w - lSize - 21, 33, lSize, lSize);
          ctx.restore();
        }

        ctx.save();
        ctx.direction = 'rtl';
        ctx.fillStyle = isNeon ? '#38BDF8' : isObsidian ? '#FBBF24' : isEmerald ? '#6EE7B7' : isGold ? '#B45309' : motionStyle === 'flash-sale' ? '#B91C1C' : '#1E3A8A';
        ctx.font = 'bold 26px Cairo, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${product.category} · ${product.origin}`, showCornerLogo ? w - 108 : w - 40, 68);
        ctx.fillStyle = isNeon || isEmerald || isObsidian ? '#4ADE80' : isGold ? '#92400E' : '#15803D';
        ctx.font = 'bold 22px Tajawal, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(product.phase, 40, 68);

        if (promoBadge.trim()) {
          ctx.fillStyle = isNeon ? '#0EA5E9' : isObsidian ? '#D97706' : isEmerald ? '#10B981' : isGold ? '#D97706' : motionStyle === 'flash-sale' ? '#DC2626' : '#1E3A8A';
          ctx.font = 'bold 19px Cairo, sans-serif';
          const bw = ctx.measureText(promoBadge).width + 36;
          ctx.beginPath();
          ctx.roundRect(w / 2 - bw / 2, 92, bw, 36, 8);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.fillText(promoBadge, w / 2, 117);
        }
        ctx.restore();

        const zoom =
          motionStyle === 'tiktok-fast'
            ? 0.92 + Math.sin(local * Math.PI) * 0.14
            : isGold || isSpotlight
              ? 0.93 + Math.sin(local * Math.PI) * 0.09
              : motionStyle === 'showroom-3d' || isNeon || isEmerald
                ? 0.94 + Math.sin(local * Math.PI * 2) * 0.06
                : 0.9 + local * 0.14;
        const imgAreaY = ratio === '16:9' ? h * 0.44 : h * 0.41;

        const shadowGrad = ctx.createRadialGradient(w / 2, imgAreaY + h * 0.2, 8, w / 2, imgAreaY + h * 0.2, w * 0.34);
        shadowGrad.addColorStop(0, isNeon ? 'rgba(56,189,248,0.35)' : 'rgba(15,23,42,0.2)');
        shadowGrad.addColorStop(1, 'rgba(15,23,42,0)');
        ctx.save();
        ctx.translate(w / 2, imgAreaY + h * 0.2);
        ctx.scale(1, 0.22);
        ctx.fillStyle = shadowGrad;
        ctx.beginPath();
        ctx.arc(0, 0, w * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (activeImg) {
          const maxW = w * 0.8;
          const maxH = h * 0.48;
          const fit = Math.min(maxW / activeImg.naturalWidth, maxH / activeImg.naturalHeight);
          const dw = activeImg.naturalWidth * fit * zoom;
          const dh = activeImg.naturalHeight * fit * zoom;
          ctx.save();
          ctx.globalAlpha = enter;
          if (isNeon || isObsidian) {
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.roundRect(w / 2 - dw / 2 - 14, imgAreaY - dh / 2 - 14, dw + 28, dh + 28, 20);
            ctx.fill();
          }
          ctx.drawImage(activeImg, w / 2 - dw / 2, imgAreaY - dh / 2, dw, dh);
          ctx.restore();
        }

        // Animated audio spectrum bars during playback when audio is active
        if (audioPreset !== 'none') {
          ctx.save();
          const barCount = 14;
          const baseX = 44;
          const baseY = imgAreaY + h * 0.22;
          for (let b = 0; b < barCount; b++) {
            const amp = 8 + Math.abs(Math.sin(p * 28 + b * 0.7)) * 26;
            ctx.fillStyle = isNeon ? '#38BDF8' : '#15803D';
            ctx.fillRect(baseX + b * 10, baseY - amp, 6, amp);
          }
          ctx.restore();
        }

        const barH = ratio === '16:9' ? 165 : 270;
        const barY = h - barH;
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, barY, w, barH);

        ctx.save();
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 30px Cairo, sans-serif';
        ctx.fillText(product.name.slice(0, 40), w - 40, barY + 52);

        const cards = [
          { label: 'القدرة', val: product.powerHp },
          { label: 'الرفع', val: product.maxHeadM },
          { label: 'التصريف', val: product.maxFlow },
        ];
        const cw = (w - 80 - 24) / 3;
        cards.forEach((c, idx) => {
          const cardAppear = easeOutCubic(Math.max(0, Math.min(1, (local - idx * 0.12) * 3)));
          const cx = w - 40 - (idx + 1) * cw - idx * 12;
          const cy = barY + 78 + (1 - cardAppear) * 24;
          ctx.save();
          ctx.globalAlpha = cardAppear;
          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.roundRect(cx, cy, cw, 78, 10);
          ctx.fill();
          ctx.textAlign = 'center';
          ctx.fillStyle = '#94A3B8';
          ctx.font = '500 17px Tajawal, sans-serif';
          ctx.fillText(c.label, cx + cw / 2, cy + 28);
          ctx.fillStyle = '#38BDF8';
          ctx.font = 'bold 21px Cairo, sans-serif';
          ctx.fillText(c.val.slice(0, 14), cx + cw / 2, cy + 60);
          ctx.restore();
        });

        if (ratio === '9:16') {
          ctx.fillStyle = '#15803D';
          ctx.fillRect(0, h - 62, w, 62);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 26px "JetBrains Mono", monospace';
          ctx.fillText(`${COMPANY_PROFILE.name} · ${COMPANY_PROFILE.phone}`, w / 2, h - 22);
        }
        if (showSubtitles) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.beginPath();
          ctx.roundRect(w * 0.06, barY - 48, w * 0.88, 38, 8);
          ctx.fill();
          ctx.textAlign = 'center';
          ctx.fillStyle = '#FDE047';
          ctx.font = 'bold 19px Tajawal, sans-serif';
          ctx.fillText(hookText.slice(0, 54), w / 2, barY - 23);
        }
        ctx.restore();
        return;
      }

      // Scene 3: Key Technical Points
      if (p < 0.84) {
        const local = (p - 0.62) / 0.22;
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 20, w, h - 20);

        ctx.save();
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 34px Cairo, sans-serif';
        ctx.fillText('ليش تختار هذا الموديل؟', w / 2, h * 0.16);

        const startY = h * 0.26;
        const rowGap = ratio === '16:9' ? 88 : 120;
        specsBullets.slice(0, 4).forEach((bullet, i) => {
          const itemProgress = easeOutCubic(Math.max(0, Math.min(1, (local - i * 0.14) * 3)));
          const slideX = (1 - itemProgress) * 60;
          const ry = startY + i * rowGap;

          ctx.save();
          ctx.globalAlpha = itemProgress;
          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(w * 0.08 + slideX, ry, w * 0.84, 78, 12);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#15803D';
          ctx.beginPath();
          ctx.roundRect(w * 0.92 - 58 + slideX, ry + 18, 42, 42, 8);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.font = 'bold 22px "JetBrains Mono", monospace';
          ctx.fillText(`0${i + 1}`, w * 0.92 - 37 + slideX, ry + 47);

          ctx.textAlign = 'right';
          ctx.font = 'bold 24px Tajawal, sans-serif';
          ctx.fillText(bullet.slice(0, 42), w * 0.92 - 74 + slideX, ry + 48);
          ctx.restore();
        });
        ctx.restore();
        return;
      }

      // Scene 4: Outro CTA
      const local = easeOutCubic((p - 0.84) / 0.16);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 20, w, h - 20);

      if (logoImgRef.current) {
        const lh = ratio === '16:9' ? 140 : 180;
        const lw = (logoImgRef.current.naturalWidth / logoImgRef.current.naturalHeight) * lh;
        ctx.save();
        ctx.globalAlpha = local;
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(logoImgRef.current, w / 2 - lw / 2, h * 0.16, lw, lh);
        ctx.restore();
      }

      ctx.save();
      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.globalAlpha = local;
      ctx.fillStyle = '#1E3A8A';
      ctx.font = '800 34px Cairo, sans-serif';
      ctx.fillText(COMPANY_PROFILE.name, w / 2, h * 0.45);

      ctx.fillStyle = '#334155';
      ctx.font = '600 26px Tajawal, sans-serif';
      ctx.fillText(COMPANY_PROFILE.address, w / 2, h * 0.52);

      const pulse = 1 + Math.sin(local * Math.PI * 3) * 0.025;
      ctx.save();
      ctx.translate(w / 2, h * 0.65);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.roundRect(-220, -48, 440, 96, 16);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 44px "JetBrains Mono", monospace';
      ctx.fillText(COMPANY_PROFILE.phone, 0, 15);
      ctx.restore();

      ctx.fillStyle = '#64748B';
      ctx.font = '600 22px Tajawal, sans-serif';
      ctx.fillText(ctaText.slice(0, 56), w / 2, h * 0.82);
      ctx.restore();
      ctx.restore();
    },
    [ratio, quality, motionStyle, promoBadge, hookText, product, specsBullets, ctaText, audioPreset, showCornerLogo, showSubtitles],
  );


  useEffect(() => {
    if (!isPlaying && !isRendering) {
      drawVideoFrame(progress);
    }
  }, [progress, drawVideoFrame, isPlaying, isRendering]);


  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    const startTs = performance.now() - progress * durationSec * 1000;
    const tick = (now: number) => {
      const elapsed = (now - startTs) / (durationSec * 1000);
      if (elapsed >= 1) {
        setProgress(0);
        setIsPlaying(false);
        drawVideoFrame(0);
        return;
      }
      setProgress(elapsed);
      drawVideoFrame(elapsed);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, durationSec, drawVideoFrame]);

  const handleGenerateAiVoiceover = async () => {
    setIsGeneratingAiVoice(true);
    setStatusMessage('');
    const scriptToSpeak = `${hookText}. متوفر الآن في شركة جنة الحارث للتجارة العامة: ${product.name}، ${specsBullets.slice(0, 2).join('، ')}. بغداد شارع سيد سلطان علي، للطلب اتصل على ${COMPANY_PROFILE.phone}.`;

    if (voiceProvider === 'browser-tts') {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(scriptToSpeak));
        setStatusMessage('تم تشغيل ناطق الويندوز لمعاينة النص (لتضمين الصوت في ملف الفيديو استخدم Gemini TTS أو الصوت المجاني أو المايكروفون).');
      }
      setIsGeneratingAiVoice(false);
      return;
    }

    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: scriptToSpeak,
          provider: voiceProvider,
          voiceName: 'Puck',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMessage(json.error || 'تعذر توليد التعليق الصوتي');
      } else {
        setVoiceoverUrl(json.url);
        setAudioPreset('voiceover');
        setStatusMessage(`تم توليد التعليق الصوتي عبر ${json.providerUsed} وسيُدمج تلقائياً عند تصدير الفيديو!`);
      }
    } catch {
      setStatusMessage('حدث خطأ أثناء توليد التعليق الصوتي.');
    } finally {
      setIsGeneratingAiVoice(false);
    }
  };

  const handleAutoWriteScript = async () => {
    setIsGeneratingScript(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'auto-cascade',
          product,
          tone: 'سكريبت فيديو تسويقي قصير ومقنع جداً لتيك توك وريلز',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.videoHook) setHookText(data.videoHook);
        if (Array.isArray(data.videoSpecsBullets) && data.videoSpecsBullets.length > 0) {
          setSpecsBullets(data.videoSpecsBullets.slice(0, 4));
        }
        if (data.videoCta) setCtaText(data.videoCta);
        setStatusMessage(`تم توليد سيناريو الفيديو تلقائياً عبر ${data.providerUsed || 'الذكاء الاصطناعي'}!`);
      }
    } catch {
      setStatusMessage('تعذر توليد السيناريو الآن.');
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const handleCaptureThumbnail = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    setCoverThumbnailUrl(dataUrl);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `cover-${product.id}-${Date.now()}.png`;
    a.click();
    setStatusMessage('تم التقاط وتنزيل صورة غلاف الفيديو (Thumbnail PNG) بنجاح!');
  };

  const handleCustomAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setVoiceoverUrl(url);
    setAudioPreset('voiceover');
    setStatusMessage(`تم إرفاق ملف الصوت "${file.name}" وسيُدمج في الفيديو عند التصدير.`);
  };

  const handleConvertSavedToMp4 = async (sourceMediaUrl: string) => {
    setIsConvertingMp4(true);
    try {
      const convRes = await fetch('/api/media/convert-mp4', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mediaUrl: sourceMediaUrl }),
      });
      const convJson = await convRes.json();
      if (convRes.ok && convJson.mp4Url) {
        setMp4DownloadUrl(convJson.mp4Url);
        setSavedServerVideoUrl(convJson.mp4Url);
        if (convJson.thumbnailUrl) setCoverThumbnailUrl(convJson.thumbnailUrl);
        await onVideoSaved(product.id, convJson.mp4Url);
        setStatusMessage('تم إنتاج وتحويل الفيديو إلى MP4 (H.264/AAC) فائق التوافق مع تيك توك وانستقرام ريلز وآيفون!');
      } else {
        setStatusMessage(convJson.error || 'تعذر التحويل إلى MP4');
      }
    } catch {
      setStatusMessage('تعذر الاتصال بمحول MP4 على الخادم.');
    } finally {
      setIsConvertingMp4(false);
    }
  };

  const setupAudioTrack = async (totalSec: number): Promise<{ stream: MediaStream | null; cleanup: () => void }> => {
    if (audioPreset === 'none') return { stream: null, cleanup: () => {} };

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const dest = ctx.createMediaStreamDestination();

      let voiceEl: HTMLAudioElement | null = null;
      if (audioPreset === 'voiceover' && voiceoverUrl) {
        voiceEl = new Audio(voiceoverUrl);
        voiceEl.crossOrigin = 'anonymous';
        const src = ctx.createMediaElementSource(voiceEl);
        const voiceGain = ctx.createGain();
        voiceGain.gain.value = voiceVolume;
        src.connect(voiceGain);
        voiceGain.connect(dest);
        voiceGain.connect(ctx.destination);
        await voiceEl.play();
      }

      const master = ctx.createGain();
      master.gain.value = audioPreset === 'voiceover' ? Math.min(0.08, musicVolume * 0.4) : musicVolume;
      master.connect(dest);

      const notes =
        audioPreset === 'energetic'
          ? [220, 277.18, 329.63, 440, 329.63, 493.88]
          : audioPreset === 'industrial-beat'
            ? [146.83, 146.83, 220, 196, 164.81, 220]
            : audioPreset === 'luxury-ambient'
              ? [261.63, 329.63, 392, 493.88, 392]
              : [196, 246.94, 293.66, 392];
      const stepSec =
        audioPreset === 'energetic'
          ? 0.32
          : audioPreset === 'industrial-beat'
            ? 0.28
            : audioPreset === 'luxury-ambient'
              ? 0.75
              : 0.58;
      const steps = Math.ceil(totalSec / stepSec);

      for (let i = 0; i < steps; i++) {
        const t = ctx.currentTime + i * stepSec;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = audioPreset === 'industrial-beat' ? (i % 4 === 0 ? 'sawtooth' : 'triangle') : i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(notes[i % notes.length], t);
        env.gain.setValueAtTime(0.001, t);
        env.gain.exponentialRampToValueAtTime(0.45, t + 0.04);
        env.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 0.9);
        osc.connect(env);
        env.connect(master);
        osc.start(t);
        osc.stop(t + stepSec);
      }

      return {
        stream: dest.stream,
        cleanup: () => {
          if (voiceEl) voiceEl.pause();
          ctx.close().catch(() => {});
        },
      };
    } catch {
      return { stream: null, cleanup: () => {} };
    }
  };

  const handleRenderVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setIsPlaying(false);
    setIsRendering(true);
    setRenderProgress(0);
    setMp4DownloadUrl('');
    setStatusMessage('');

    const { stream: audioStream, cleanup: cleanupAudio } = await setupAudioTrack(durationSec);
    const canvasStream = canvas.captureStream(fps);
    const tracks = [...canvasStream.getVideoTracks()];
    if (audioStream) {
      tracks.push(...audioStream.getAudioTracks());
    }
    const combinedStream = new MediaStream(tracks);

    const mimeCandidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const selectedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
    const recorder = new MediaRecorder(combinedStream, {
      mimeType: selectedMime,
      videoBitsPerSecond: highBitrate ? (quality === '1080p' || fps === 60 ? 8_000_000 : 6_000_000) : 3_500_000,
    });
    const chunks: Blob[] = [];

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = async () => {
      cleanupAudio();
      const blob = new Blob(chunks, { type: selectedMime });
      const localObjUrl = URL.createObjectURL(blob);
      setExportedVideoUrl(localObjUrl);

      try {
        const reader = new FileReader();
        reader.onloadend = async () => {
          if (typeof reader.result === 'string') {
            const res = await fetch('/api/media/save', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ dataUrl: reader.result, prefix: `video_${product.id}` }),
            });
            const json = await res.json();
            if (json.url) {
              setSavedServerVideoUrl(json.url);
              if (String(json.url).endsWith('.mp4')) {
                setMp4DownloadUrl(json.url);
                await onVideoSaved(product.id, json.url);
                setStatusMessage('تم تصدير الفيديو MP4 الأصلي وحفظه بنجاح!');
              } else if (ffmpegAvailable) {
                setStatusMessage('تم التصوير، جاري التحويل التلقائي إلى MP4 (H.264) فائق الجودة...');
                await handleConvertSavedToMp4(json.url);
              } else {
                await onVideoSaved(product.id, json.url);
                setStatusMessage('تم تصدير الفيديو وحفظه بنجاح! جاهز للتحميل أو النشر التلقائي.');
              }
            }
          }
          setIsRendering(false);
        };
        reader.readAsDataURL(blob);
      } catch {
        setIsRendering(false);
        setStatusMessage('تم تصدير الفيديو محلياً ويمكنك تنزيله الآن.');
      }
    };

    recorder.start(250);
    const startTime = performance.now();
    const totalMs = durationSec * 1000;

    const step = (now: number) => {
      const p = Math.min(1, (now - startTime) / totalMs);
      drawVideoFrame(p);
      setRenderProgress(Math.round(p * 100));
      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        setTimeout(() => {
          recorder.stop();
        }, 120);
      }
    };
    requestAnimationFrame(step);
  };

  const toggleMicRecord = async () => {
    if (isRecordingMic && micRecorderRef.current) {
      micRecorderRef.current.stop();
      setIsRecordingMic(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      micChunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) micChunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(micChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setVoiceoverUrl(url);
        setAudioPreset('voiceover');
      };
      rec.start();
      micRecorderRef.current = rec;
      setIsRecordingMic(true);
    } catch {
      setStatusMessage('تعذر الوصول إلى المايكروفون لتسجيل التعليق الصوتي.');
    }
  };

  const handleExtraPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    if (files.length === 0) return;
    Promise.all(
      files.map(
        (file) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.readAsDataURL(file);
          }),
      ),
    ).then((urls) => {
      const valid = urls.filter(Boolean);
      if (valid.length > 0) setExtraImages((prev) => [...prev, ...valid].slice(0, 3));
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
      {/* Montage Settings */}
      <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">استوديو مونتاج الفيديو التسويقي المجاني</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            تحويل صورة المضخة أو عرض السعر إلى فيديو احترافي جاهز لفيسبوك وتيك توك وانستقرام ريلز مع تعليق صوتي مجاني.
          </p>
          {quoteMontage && (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50 px-3 py-2 text-xs text-blue-800 dark:text-blue-300">
              <span>مرتبط بعرض سعر الزبون لإدراجه داخل الفيديو</span>
              {onClearQuoteMontage && (
                <button type="button" onClick={onClearQuoteMontage} className="font-semibold underline cursor-pointer">
                  إزالة
                </button>
              )}
            </div>
          )}
        </div>

        {/* Aspect Ratio & Duration */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">مقاس الفيديو</span>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              {[
                { id: '9:16', label: 'تيك توك 9:16' },
                { id: '1:1', label: 'فيس 1:1' },
                { id: '16:9', label: 'عرضي 16:9' },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRatio(r.id as VideoRatio)}
                  className={`flex-1 rounded-md py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    ratio === r.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">المدة الزمنية</span>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              {[8, 12, 16, 20, 25, 30].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setDurationSec(sec)}
                  className={`flex-1 rounded-md py-1.5 text-[11px] font-mono font-semibold cursor-pointer ${
                    durationSec === sec
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Motion Style + FPS & Corner Logo */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">أسلوب المونتاج والدقة (16 قالب مجاني)</span>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                {(['720p', '1080p'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuality(q)}
                    className={`rounded px-2 py-1 font-mono text-[11px] font-bold cursor-pointer ${
                      quality === q ? 'bg-blue-700 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                {([24, 30, 60] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFps(f)}
                    className={`rounded px-2 py-1 font-mono text-[11px] font-semibold cursor-pointer ${
                      fps === f ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    {f}fps
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setHighBitrate((b) => !b)}
                className={`rounded-md border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                  highBitrate
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {highBitrate ? (quality === '1080p' || fps === 60 ? 'فائق 8Mbps' : 'دقة 6Mbps') : 'خفيف 3.5Mbps'}
              </button>
              <label className="inline-flex items-center gap-1 cursor-pointer text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={showCornerLogo} onChange={(e) => setShowCornerLogo(e.target.checked)} />
                شعار بالزاوية
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={showSubtitles} onChange={(e) => setShowSubtitles(e.target.checked)} />
                شريط ترجمة
              </label>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
            {[
              { id: 'cinematic', label: 'سينمائي' },
              { id: 'tiktok-fast', label: 'تيك توك' },
              { id: 'blueprint', label: 'هندسي' },
              { id: 'showroom-3d', label: 'معرض 3D' },
              { id: 'flash-sale', label: 'عرض عاجل' },
              { id: 'neon-industrial', label: 'نيون صناعي' },
              { id: 'split-compare', label: 'تقسيم ومقارنة' },
              { id: 'cinema-gold', label: 'سينما ذهبي' },
              { id: 'royal-emerald', label: 'زمردي ملكي' },
              { id: 'studio-spotlight', label: 'سبوت لايت' },
              { id: 'obsidian-vip', label: 'فخامة VIP' },
              { id: 'kinetic-wave', label: 'موجة حركية' },
              { id: 'titanium-hud', label: 'تيتانيوم HUD' },
              { id: 'crimson-hydraulic', label: 'هيدروليك قرمزي' },
              { id: 'solar-desert', label: 'طاقة شمسية' },
              { id: 'minimal-clean', label: 'مودرن نظيف' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMotionStyle(m.id as MotionStyle)}
                className={`rounded-lg border px-1.5 py-2 text-[11px] font-semibold cursor-pointer ${
                  motionStyle === m.id
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Script Scenes Editor */}
        <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">نصوص المشاهد والشارة الترويجية</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isGeneratingScript}
                onClick={handleAutoWriteScript}
                className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-2 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 cursor-pointer disabled:opacity-60"
              >
                {isGeneratingScript ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                توليد سيناريو AI
              </button>
              <button
                type="button"
                onClick={() => {
                  const hooks = [
                    `أقوى ${product.category} منشأ ${product.origin} — ملف نحاس وضمان حقيقي!`,
                    `حل مشكلة الضغط والتصريف مع ${product.name} (${product.powerHp})`,
                    `وصلت حديثاً لبغداد — ${product.name} بتجهيز لجميع المحافظات`,
                  ];
                  setHookText(hooks[Math.floor(Math.random() * hooks.length)]);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                توليد Hook جذاب
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">شارة أعلى الفيديو (Badge)</label>
            <input
              type="text"
              value={promoBadge}
              onChange={(e) => setPromoBadge(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">المشهد 1 — الجملة الافتتاحية (Hook)</label>
            <input
              type="text"
              value={hookText}
              onChange={(e) => setHookText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-semibold focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs text-slate-500 dark:text-slate-400">المشهد 3 — نقاط المواصفات على الشاشة</label>
            {specsBullets.slice(0, 4).map((b, i) => (
              <input
                key={i}
                type="text"
                value={b}
                onChange={(e) => {
                  const next = [...specsBullets];
                  next[i] = e.target.value;
                  setSpecsBullets(next);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
              />
            ))}
          </div>

          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">المشهد 4 — الخاتمة والعنوان</label>
            <input
              type="text"
              value={ctaText}
              onChange={(e) => setCtaText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Audio, AI Voiceover TTS & Extra Angle */}
        <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
              <Volume2 className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              الصوت والتعليق الصوتي
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isGeneratingAiVoice}
                onClick={handleGenerateAiVoiceover}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1.5 text-xs font-semibold text-blue-800 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 cursor-pointer"
              >
                {isGeneratingAiVoice ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                تعليق صوتي AI
              </button>
              <button
                type="button"
                onClick={toggleMicRecord}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  isRecordingMic
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {isRecordingMic ? <Square className="w-3 h-3 fill-current" /> : <Mic className="w-3 h-3" />}
                {isRecordingMic ? 'إيقاف' : 'تسجيل مايك'}
              </button>
              <button
                type="button"
                onClick={() => audioUploadRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Music className="w-3 h-3" />
                رفع صوت/موسيقى
              </button>
              <input ref={audioUploadRef} type="file" accept="audio/*" onChange={handleCustomAudioUpload} className="hidden" />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[
              { id: 'corporate', label: 'إيقاع هندسي حديث' },
              { id: 'energetic', label: 'موسيقى حماسية' },
              { id: 'luxury-ambient', label: 'هادئ فخم VIP' },
              { id: 'industrial-beat', label: 'إيقاع صناعي قوي' },
              { id: 'none', label: 'فيديو بدون صوت' },
              ...(voiceoverUrl ? [{ id: 'voiceover', label: 'التعليق الصوتي المدمج' }] : []),
            ].map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAudioPreset(a.id as AudioPreset)}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  audioPreset === a.id
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          {audioPreset !== 'none' && (
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2.5 text-[11px]">
              <div>
                <div className="flex justify-between font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  <span>مستوى الموسيقى</span>
                  <span className="font-mono">{Math.round(musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.4}
                  step={0.02}
                  value={musicVolume}
                  onChange={(e) => setMusicVolume(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>
              <div>
                <div className="flex justify-between font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  <span>مستوى التعليق</span>
                  <span className="font-mono">{Math.round(voiceVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={1.5}
                  step={0.05}
                  value={voiceVolume}
                  onChange={(e) => setVoiceVolume(Number(e.target.value))}
                  className="w-full accent-emerald-700"
                />
              </div>
            </div>
          )}

          {voiceoverUrl && <audio src={voiceoverUrl} controls className="w-full h-8" />}

          <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-600 dark:text-slate-400">
              صور إضافية للسلايد شو (حتى 3 صور · المضافة: {extraImages.length})
            </span>
            <div className="flex items-center gap-1.5">
              {extraImages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setExtraImages([])}
                  className="rounded-lg border border-red-200 dark:border-red-900 px-2.5 py-1.5 text-[11px] font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                >
                  مسح الصور
                </button>
              )}
              <button
                type="button"
                onClick={() => extraFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                إضافة صور ({extraImages.length}/3)
              </button>
            </div>
            <input ref={extraFileRef} type="file" accept="image/*" multiple onChange={handleExtraPhoto} className="hidden" />
          </div>
        </div>
      </div>

      {/* Video Canvas Stage & Exporter */}
      <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              disabled={isRendering}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isPlaying ? 'إيقاف مؤقت' : 'معاينة الحركة'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setProgress(0);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              title="العودة للبداية"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCaptureThumbnail}
              title="التقاط صورة غلاف من الإطار الحالي"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              غلاف PNG
            </button>
            {ratio === '9:16' && (
              <button
                type="button"
                onClick={() => setShowSafeZones((s) => !s)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold cursor-pointer ${
                  showSafeZones
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                حدود ريلز/تيك توك
              </button>
            )}
            <button
              type="button"
              disabled={isRendering || isConvertingMp4}
              onClick={handleRenderVideo}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {isRendering || isConvertingMp4 ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4" />}
              {isConvertingMp4
                ? 'جاري التحويل إلى MP4...'
                : isRendering
                  ? `جاري تصدير الفيديو (${renderProgress}%)`
                  : ffmpegAvailable
                    ? 'تصوير وتصدير MP4 مجاناً'
                    : 'تصوير وتصدير الفيديو مجاناً'}
            </button>

            {(savedServerVideoUrl || exportedVideoUrl) && (
              <button
                type="button"
                onClick={() => onSendToPublish(product, savedServerVideoUrl || undefined)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                إرسال للنشر التلقائي
              </button>
            )}
          </div>
        </div>

        {statusMessage && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {statusMessage}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
            <span>{(progress * durationSec).toFixed(1)}s</span>
            <div className="flex flex-wrap gap-1 font-sans">
              {[
                { label: '1. الافتتاحية', p: 0.1 },
                { label: '2. المنتج', p: 0.42 },
                { label: '3. المميزات', p: 0.72 },
                { label: '4. الخاتمة', p: 0.92 },
              ].map((sc) => (
                <button
                  key={sc.label}
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setProgress(sc.p);
                  }}
                  className="rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {sc.label}
                </button>
              ))}
            </div>
            <span>{durationSec}.0s</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={progress}
            onChange={(e) => {
              setIsPlaying(false);
              setProgress(Number(e.target.value));
            }}
            className="w-full accent-blue-700"
          />
        </div>

        <div className="relative flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 p-6 min-h-[500px]">
          <canvas ref={canvasRef} className="max-h-[520px] w-auto max-w-full rounded-lg bg-white shadow-lg" />
          {showSafeZones && ratio === '9:16' && (
            <div className="pointer-events-none absolute inset-6 flex flex-col justify-between items-center">
              <div className="w-56 rounded border border-dashed border-amber-400/80 bg-amber-500/10 py-1 text-center text-[10px] font-bold text-amber-300">
                منطقة أزرار تيك توك/ريلز العلوية
              </div>
              <div className="w-56 rounded border border-dashed border-amber-400/80 bg-amber-500/10 py-3 text-center text-[10px] font-bold text-amber-300">
                منطقة الوصف والتعليقات السفلية
              </div>
            </div>
          )}
        </div>

        {(exportedVideoUrl || mp4DownloadUrl) && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">الفيديو النهائي جاهز للمشاهدة والتنزيل</span>
              <div className="flex flex-wrap items-center gap-2">
                {mp4DownloadUrl && (
                  <a
                    href={mp4DownloadUrl}
                    download={`janat-alhareth-${product.id}.mp4`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    تنزيل MP4 عالية التوافق
                  </a>
                )}
                {exportedVideoUrl && (
                  <a
                    href={exportedVideoUrl}
                    download={`janat-alhareth-${product.id}.webm`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    تنزيل الملف الأصلي
                  </a>
                )}
                {coverThumbnailUrl && (
                  <a
                    href={coverThumbnailUrl}
                    download={`cover-${product.id}.jpg`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    صورة الغلاف
                  </a>
                )}
              </div>
            </div>
            <video src={mp4DownloadUrl || exportedVideoUrl} controls className="w-full max-h-72 rounded-lg bg-black" />
          </div>
        )}
      </div>
    </div>
  );
};
