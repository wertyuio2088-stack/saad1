import React, { useEffect, useRef, useState } from 'react';
import { Download, LayoutTemplate } from 'lucide-react';
import { COMPANY_PROFILE } from '../../data/catalog.ts';
import type { ProductItem } from '../../types.ts';

interface DesignStudioProps {
  products: ProductItem[];
  selectedProduct: ProductItem | undefined;
  isEn: boolean;
}

const RATIOS = {
  '1:1': { w: 1080, h: 1080, label: '1:1 Post' },
  '4:5': { w: 1080, h: 1350, label: '4:5 IG' },
  '9:16': { w: 1080, h: 1920, label: '9:16 Reel' },
  '16:9': { w: 1280, h: 720, label: '16:9 Banner' },
};

const THEMES = {
  obsidian: { bg: '#070a12', card: '#101626', accent: '#3b82f6', accent2: '#8b5cf6', text: '#ffffff', sub: '#cbd5e1' },
  emerald: { bg: '#06100e', card: '#0d221d', accent: '#10b981', accent2: '#06b6d4', text: '#ecfdf5', sub: '#a7f3d0' },
  amber: { bg: '#100c06', card: '#1f170c', accent: '#f59e0b', accent2: '#ea580c', text: '#fffbeb', sub: '#fde68a' },
  light: { bg: '#f8fafc', card: '#ffffff', accent: '#2563eb', accent2: '#7c3aed', text: '#0f172a', sub: '#475569' },
};

export const DesignStudio: React.FC<DesignStudioProps> = ({ products, selectedProduct, isEn }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState<keyof typeof RATIOS>('1:1');
  const [themeKey, setThemeKey] = useState<keyof typeof THEMES>('obsidian');
  const [productId, setProductId] = useState(selectedProduct?.id || products[0]?.id || '');
  const [headline, setHeadline] = useState(selectedProduct?.name || COMPANY_PROFILE.name);
  const [subline, setSubline] = useState(
    selectedProduct ? `${selectedProduct.powerHp} · ${selectedProduct.maxHeadM} · ${selectedProduct.origin}` : COMPANY_PROFILE.address,
  );
  const [badge, setBadge] = useState(isEn ? 'Special Offer' : 'متوفر الآن');
  const [priceText, setPriceText] = useState(selectedProduct?.priceIqd || '');

  const product = products.find((p) => p.id === productId) || selectedProduct;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { w, h } = RATIOS[ratio];
    canvas.width = w;
    canvas.height = h;
    const th = THEMES[themeKey];

    const drawPoster = (prodImg?: HTMLImageElement) => {
      ctx.fillStyle = th.bg;
      ctx.fillRect(0, 0, w, h);

      // Ambient gradient accent
      const g = ctx.createRadialGradient(w * 0.85, h * 0.15, 20, w * 0.5, h * 0.5, w * 0.8);
      g.addColorStop(0, `${th.accent}35`);
      g.addColorStop(0.5, `${th.accent2}15`);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Inner frame
      const pad = Math.round(w * 0.06);
      ctx.fillStyle = th.card;
      ctx.strokeStyle = `${th.accent}40`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, 32);
      ctx.fill();
      ctx.stroke();

      // Top brand + badge
      ctx.fillStyle = th.text;
      ctx.font = '800 30px Cairo, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(COMPANY_PROFILE.name, w - pad * 1.6, pad * 1.9);

      if (badge.trim()) {
        ctx.fillStyle = th.accent;
        ctx.beginPath();
        ctx.roundRect(pad * 1.5, pad * 1.35, 210, 52, 26);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 24px Cairo, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(badge, pad * 1.5 + 105, pad * 1.35 + 34);
      }

      // Product image slot
      const imgAreaH = Math.round(h * (ratio === '16:9' ? 0.5 : 0.48));
      const imgAreaW = ratio === '16:9' ? Math.round(w * 0.42) : w - pad * 3.4;
      const imgX = ratio === '16:9' ? pad * 1.6 : pad * 1.7;
      const imgY = ratio === '16:9' ? Math.round(h * 0.25) : Math.round(h * 0.22);

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(imgX, imgY, imgAreaW, imgAreaH, 24);
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(imgX, imgY, imgAreaW, imgAreaH);
      if (prodImg) {
        const scale = Math.min(imgAreaW / prodImg.width, imgAreaH / prodImg.height) * 0.92;
        const dw = prodImg.width * scale;
        const dh = prodImg.height * scale;
        ctx.drawImage(prodImg, imgX + (imgAreaW - dw) / 2, imgY + (imgAreaH - dh) / 2, dw, dh);
      }
      ctx.restore();

      // Copy zone
      const textX = ratio === '16:9' ? w - pad * 1.6 : w / 2;
      const align = ratio === '16:9' ? 'right' : 'center';
      ctx.textAlign = align;
      ctx.fillStyle = th.text;
      ctx.font = `800 ${ratio === '16:9' ? 44 : 46}px Cairo, sans-serif`;
      const headY = ratio === '16:9' ? h * 0.42 : h * 0.78;
      ctx.fillText(headline.slice(0, 38), textX, headY);

      ctx.fillStyle = th.sub;
      ctx.font = '600 26px Tajawal, sans-serif';
      ctx.fillText(subline.slice(0, 56), textX, headY + 52);

      if (priceText.trim()) {
        ctx.fillStyle = th.accent;
        ctx.font = '800 50px JetBrains Mono, Cairo, sans-serif';
        ctx.fillText(priceText, textX, headY + 118);
      }

      // Footer phone
      ctx.fillStyle = th.sub;
      ctx.font = '600 22px Tajawal, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${COMPANY_PROFILE.address}  ·  ${COMPANY_PROFILE.phone}`, w / 2, h - pad * 1.45);
    };

    drawPoster();
    const imgUrl = product?.processedImageUrl || product?.imageUrl;
    if (imgUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = imgUrl;
      img.onload = () => drawPoster(img);
    }
  }, [ratio, themeKey, product, headline, subline, badge, priceText]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `nexus-design-${ratio.replace(':', 'x')}-${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div className="xl:col-span-4 studio-card p-4 space-y-3 h-fit">
        <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
          <LayoutTemplate className="h-4 w-4 text-violet-400" />
          <span>{isEn ? 'Poster & Banner Setup' : 'إعداد التصميم والبوستر'}</span>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-500 dark:text-slate-400">{isEn ? 'Product' : 'المنتج'}</span>
          <select
            value={productId}
            onChange={(e) => {
              const id = e.target.value;
              setProductId(id);
              const found = products.find((p) => p.id === id);
              if (found) {
                setHeadline(found.name);
                setSubline(`${found.powerHp} · ${found.maxHeadM} · ${found.origin}`);
                setPriceText(found.priceIqd || '');
              }
            }}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">{isEn ? 'Ratio' : 'المقاس'}</span>
            <select
              value={ratio}
              onChange={(e) => setRatio(e.target.value as any)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
            >
              {Object.entries(RATIOS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">{isEn ? 'Theme' : 'النمط'}</span>
            <select
              value={themeKey}
              onChange={(e) => setThemeKey(e.target.value as any)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="obsidian">Obsidian Blue</option>
              <option value="emerald">Emerald Pro</option>
              <option value="amber">Amber Gold</option>
              <option value="light">Clean White</option>
            </select>
          </label>
        </div>

        <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder={isEn ? 'Headline' : 'العنوان الرئيسي'} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white" />
        <input value={subline} onChange={(e) => setSubline(e.target.value)} placeholder={isEn ? 'Specs / subtitle' : 'المواصفات'} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white" />
        <div className="grid grid-cols-2 gap-2">
          <input value={badge} onChange={(e) => setBadge(e.target.value)} placeholder={isEn ? 'Label' : 'شارة'} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs text-slate-900 dark:text-white" />
          <input value={priceText} onChange={(e) => setPriceText(e.target.value)} placeholder={isEn ? 'Price' : 'السعر'} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-white" />
        </div>

        <button
          type="button"
          onClick={handleDownloadPng}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl titan-btn-primary py-2.5 text-xs font-bold cursor-pointer"
        >
          <Download className="h-4 w-4" />
          {isEn ? 'Download High-Res PNG' : 'تحميل التصميم بدقة عالية (PNG)'}
        </button>
      </div>

      <div className="xl:col-span-8 studio-card p-4 flex flex-col items-center justify-center bg-slate-100/60 dark:bg-[#07090f]">
        <canvas
          ref={canvasRef}
          className="max-h-[580px] w-auto max-w-full rounded-xl shadow-2xl border border-slate-200/80 dark:border-slate-800"
        />
      </div>
    </div>
  );
};
