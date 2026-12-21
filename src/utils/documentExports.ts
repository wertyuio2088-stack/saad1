import * as XLSX from 'xlsx';
import { COMPANY_PROFILE } from '../data/catalog.ts';
import type { IdeaFactoryResult, ProductItem, QuoteLineItem } from '../types.ts';

function triggerDownloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

/**
 * Pure TypeScript JPEG-to-PDF 1.4 binary builder.
 * Rasterizes crisp RTL HTML5 Canvases into multi-page PDF without corrupting Arabic shaping.
 */
export function downloadCanvasPagesAsPdf(canvases: HTMLCanvasElement[], filename: string): void {
  const validCanvases = canvases.filter((c) => c && c.width > 0 && c.height > 0);
  if (validCanvases.length === 0) return;

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let byteOffset = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    byteOffset += bytes.byteLength;
  };
  const pushText = (txt: string) => pushBytes(encoder.encode(txt));

  // Header + binary marker
  pushText('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  const offsets: number[] = [0]; // 1-indexed object offsets

  const pageCount = validCanvases.length;
  const pageIds: number[] = [];
  for (let i = 0; i < pageCount; i++) {
    pageIds.push(3 + i * 3);
  }

  // Object 1: Catalog
  offsets[1] = byteOffset;
  pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Object 2: Pages
  offsets[2] = byteOffset;
  pushText(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`);

  validCanvases.forEach((canvas, idx) => {
    const pageObjId = 3 + idx * 3;
    const contentObjId = pageObjId + 1;
    const imgObjId = pageObjId + 2;

    // Flatten onto pure white canvas in case source canvas has alpha
    const flat = document.createElement('canvas');
    flat.width = canvas.width;
    flat.height = canvas.height;
    const fctx = flat.getContext('2d');
    if (fctx) {
      fctx.fillStyle = '#FFFFFF';
      fctx.fillRect(0, 0, flat.width, flat.height);
      fctx.drawImage(canvas, 0, 0);
    }

    const jpegDataUrl = flat.toDataURL('image/jpeg', 0.92);
    const jpegBase64 = jpegDataUrl.split(',')[1] || '';
    const jpegBytes = base64ToUint8Array(jpegBase64);

    const wPt = 595.28;
    const hPt = Number(((flat.height / flat.width) * wPt).toFixed(2));

    // Page Object
    offsets[pageObjId] = byteOffset;
    pushText(
      `${pageObjId} 0 obj\n` +
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] ` +
        `/Resources << /XObject << /Im${idx} ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\n` +
        `endobj\n`,
    );

    // Content Stream
    const streamStr = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im${idx} Do\nQ\n`;
    offsets[contentObjId] = byteOffset;
    pushText(`${contentObjId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream\nendobj\n`);

    // Image XObject
    offsets[imgObjId] = byteOffset;
    pushText(
      `${imgObjId} 0 obj\n` +
        `<< /Type /XObject /Subtype /Image /Width ${flat.width} /Height ${flat.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\n` +
        `stream\n`,
    );
    pushBytes(jpegBytes);
    pushText('\nendstream\nendobj\n');
  });

  // Cross-reference table
  const xrefOffset = byteOffset;
  const totalObjects = offsets.length;
  pushText(`xref\n0 ${totalObjects}\n0000000000 65535 f \n`);
  for (let i = 1; i < totalObjects; i++) {
    pushText(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushText(`trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const merged = new Uint8Array(byteOffset);
  let pos = 0;
  for (const c of chunks) {
    merged.set(c, pos);
    pos += c.byteLength;
  }

  const pdfBlob = new Blob([merged], { type: 'application/pdf' });
  triggerDownloadBlob(pdfBlob, filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function fetchLogoDataUri(): Promise<string> {
  try {
    const res = await fetch(COMPANY_PROFILE.logoUrl);
    if (!res.ok) return '';
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

export async function renderCatalogSummaryPdf(
  products: ProductItem[],
  filename = `JanatAlHareth-Catalog-${new Date().toISOString().slice(0, 10)}.pdf`,
): Promise<void> {
  const logo = await loadImageSafe(COMPANY_PROFILE.logoUrl);
  const perPage = 9;
  const pagesCount = Math.max(1, Math.ceil(products.length / perPage));
  const canvases: HTMLCanvasElement[] = [];

  for (let pageIdx = 0; pageIdx < pagesCount; pageIdx++) {
    const slice = products.slice(pageIdx * perPage, (pageIdx + 1) * perPage);
    const canvas = document.createElement('canvas');
    const W = 1240;
    const H = 1754; // A4 @ 150 DPI
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Corporate Header
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(0, 0, W, 24);
    ctx.fillStyle = '#15803D';
    ctx.fillRect(0, 24, W * 0.38, 8);

    if (logo) {
      const lh = 118;
      const lw = (logo.naturalWidth / logo.naturalHeight) * lh;
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(logo, W - lw - 54, 48, lw, lh);
      ctx.restore();
    }

    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1E3A8A';
    ctx.font = '800 36px Cairo, Tahoma, Arial';
    ctx.fillText(COMPANY_PROFILE.name, W - 210, 92);

    ctx.fillStyle = '#334155';
    ctx.font = '600 22px Tajawal, Tahoma, Arial';
    ctx.fillText(`الكتالوج الفني والتجاري الشامل (${products.length} منتج)`, W - 210, 130);

    ctx.fillStyle = '#15803D';
    ctx.font = 'bold 21px Tajawal, Tahoma, Arial';
    ctx.fillText(`${COMPANY_PROFILE.address}  |  هاتف: ${COMPANY_PROFILE.phone}`, W - 210, 164);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.fillText(`PAGE ${pageIdx + 1} / ${pagesCount}`, 54, 96);
    ctx.font = '600 18px Tajawal, Tahoma, Arial';
    ctx.fillText(new Date().toLocaleDateString('ar-IQ'), 54, 130);

    // Table header
    const tY = 205;
    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.roundRect(50, tY, W - 100, 56, 8);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px Cairo, Tahoma, Arial';
    ctx.textAlign = 'right';
    ctx.fillText('ت', W - 74, tY + 36);
    ctx.fillText('اسم المنتج والفئة', W - 125, tY + 36);
    ctx.textAlign = 'center';
    ctx.fillText('المنشأ', 670, tY + 36);
    ctx.fillText('الكهرباء', 520, tY + 36);
    ctx.fillText('القدرة والرفع', 345, tY + 36);
    ctx.textAlign = 'left';
    ctx.fillText('السعر / الحالة', 76, tY + 36);

    let y = tY + 68;
    const rowH = 148;
    slice.forEach((p, i) => {
      const globalIdx = pageIdx * perPage + i + 1;
      ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      ctx.fillRect(50, y, W - 100, rowH);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(50, y + rowH - 1, W - 100, 1);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 21px "JetBrains Mono", monospace';
      ctx.fillText(String(globalIdx).padStart(2, '0'), W - 74, y + 48);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 22px Cairo, Tahoma, Arial';
      ctx.fillText(p.name.slice(0, 38), W - 125, y + 44);

      ctx.fillStyle = '#1E3A8A';
      ctx.font = '600 18px Tajawal, Tahoma, Arial';
      ctx.fillText(`${p.category} · ${p.impellerType}`, W - 125, y + 78);

      ctx.fillStyle = '#475569';
      ctx.font = '500 17px Tajawal, Tahoma, Arial';
      ctx.fillText(`${p.maxFlow} | فتحات: ${p.inletOutlet}`, W - 125, y + 112);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 20px Tajawal, Tahoma, Arial';
      ctx.fillText(p.origin, 670, y + 58);

      ctx.fillStyle = '#334155';
      ctx.font = '600 18px Tajawal, Tahoma, Arial';
      ctx.fillText(p.phase, 520, y + 58);

      ctx.fillStyle = '#15803D';
      ctx.font = 'bold 20px "JetBrains Mono", monospace';
      ctx.fillText(`${p.powerHp} (${p.powerKw})`, 345, y + 52);
      ctx.fillStyle = '#475569';
      ctx.font = '600 18px Tajawal, Tahoma, Arial';
      ctx.fillText(p.maxHeadM, 345, y + 88);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#1E3A8A';
      ctx.font = 'bold 19px Cairo, Tahoma, Arial';
      ctx.fillText((p.priceIqd || 'اتصل للاستفسار').slice(0, 18), 74, y + 54);
      ctx.fillStyle = '#15803D';
      ctx.font = '600 17px Tajawal, Tahoma, Arial';
      ctx.fillText(p.stockStatus || 'متوفر بالمخزن', 74, y + 90);

      y += rowH;
    });

    // Footer band (NO developer attribution inside exported PDF)
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(0, H - 56, W, 56);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = '600 22px Tajawal, Tahoma, Arial';
    ctx.fillText(`${COMPANY_PROFILE.name} — ${COMPANY_PROFILE.address} — هاتف وواتساب: ${COMPANY_PROFILE.phone}`, W / 2, H - 20);
    ctx.restore();

    canvases.push(canvas);
  }

  downloadCanvasPagesAsPdf(canvases, filename);
}

export function downloadHtmlAsWordDoc(title: string, bodyHtml: string, filename: string): void {
  const docHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  @page { size: A4; margin: 1.5cm; }
  body { font-family: Tahoma, Arial, sans-serif; direction: rtl; color: #0f172a; line-height: 1.65; }
  h1 { color: #1e3a8a; font-size: 19pt; margin: 0 0 6px 0; }
  h2 { color: #15803d; font-size: 13pt; margin: 16px 0 8px 0; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
  p { margin: 4px 0; font-size: 10.5pt; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 9.5pt; }
  th { background: #1e3a8a; color: #ffffff; padding: 8px; border: 1px solid #cbd5e1; text-align: right; }
  td { padding: 7px; border: 1px solid #cbd5e1; text-align: right; vertical-align: top; }
  tr:nth-child(even) td { background: #f8fafc; }
  .box { border: 1px solid #cbd5e1; background: #f8fafc; padding: 10px; margin: 10px 0; }
  .footer { margin-top: 20px; border-top: 2px solid #15803d; padding-top: 8px; font-size: 10pt; font-weight: bold; color: #15803d; text-align: center; }
</style>
</head>
<body>
${bodyHtml}
<div class="footer">${COMPANY_PROFILE.name} (${COMPANY_PROFILE.englishName}) — ${COMPANY_PROFILE.address} — هاتف: ${COMPANY_PROFILE.phone}</div>
</body>
</html>`;

  const blob = new Blob(['\uFEFF' + docHtml], { type: 'application/msword;charset=utf-8' });
  triggerDownloadBlob(blob, filename.endsWith('.doc') ? filename : `${filename}.doc`);
}

export async function downloadQuoteWordDoc(params: {
  quoteNumber: string;
  customerName: string;
  customerPhone: string;
  governorate: string;
  currency: 'IQD' | 'USD';
  discount: number;
  deliveryFee: number;
  validityDays: number;
  notes: string;
  items: QuoteLineItem[];
}): Promise<void> {
  const logoUri = await fetchLogoDataUri();
  const fmt = (v: number) =>
    params.currency === 'IQD' ? `${v.toLocaleString('en-US')} د.ع` : `$${v.toLocaleString('en-US')}`;
  const subtotal = params.items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
  const grandTotal = Math.max(0, subtotal - params.discount + params.deliveryFee);

  const rowsHtml = params.items
    .map(
      (it, idx) => `<tr>
        <td>${idx + 1}</td>
        <td><b>${it.name}</b><br/><small>${it.specs}</small></td>
        <td>${it.origin}</td>
        <td>${it.qty}</td>
        <td>${fmt(it.unitPrice)}</td>
        <td><b>${fmt(it.qty * it.unitPrice)}</b></td>
      </tr>`,
    )
    .join('');

  const bodyHtml = `
    <div style="border-bottom:3px solid #1e3a8a;padding-bottom:10px;margin-bottom:12px;">
      ${logoUri ? `<img src="${logoUri}" width="72" height="72" style="float:left;" />` : ''}
      <h1>${COMPANY_PROFILE.name} — عرض سعر رسمي</h1>
      <p><b>رقم العرض:</b> ${params.quoteNumber} | <b>التاريخ:</b> ${new Date().toLocaleDateString('ar-IQ')} | <b>الصلاحية:</b> ${params.validityDays} أيام</p>
      <p>${COMPANY_PROFILE.address} | هاتف وواتساب: ${COMPANY_PROFILE.phone}</p>
    </div>
    <div class="box">
      <p><b>مقدم إلى السيد / الجهة:</b> ${params.customerName}</p>
      <p><b>المحافظة:</b> ${params.governorate} | <b>الهاتف:</b> ${params.customerPhone}</p>
    </div>
    <table>
      <thead>
        <tr><th>ت</th><th>المادة والمواصفات</th><th>المنشأ</th><th>الكمية</th><th>سعر المفرد</th><th>الإجمالي</th></tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="box">
      <p><b>المجموع الفرعي:</b> ${fmt(subtotal)}</p>
      <p><b>الخصم التجاري:</b> ${fmt(params.discount)}</p>
      <p><b>أجور التوصيل والنصب:</b> ${fmt(params.deliveryFee)}</p>
      <p style="font-size:13pt;color:#15803d;"><b>الصافي النهائي للدفع: ${fmt(grandTotal)}</b></p>
    </div>
    <p><b>الملاحظات وشروط الضمان:</b> ${params.notes}</p>
  `;

  downloadHtmlAsWordDoc(`عرض سعر ${params.quoteNumber}`, bodyHtml, `Quote-${params.quoteNumber}.doc`);
}

export function downloadQuoteExcelXlsx(params: {
  quoteNumber: string;
  customerName: string;
  customerPhone: string;
  governorate: string;
  currency: 'IQD' | 'USD';
  discount: number;
  deliveryFee: number;
  validityDays: number;
  notes: string;
  items: QuoteLineItem[];
}): void {
  const wb = XLSX.utils.book_new();
  const subtotal = params.items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
  const grandTotal = Math.max(0, subtotal - params.discount + params.deliveryFee);

  const summaryRows = [
    { 'البيان': 'الشركة', 'القيمة': COMPANY_PROFILE.name },
    { 'البيان': 'العنوان والهاتف', 'القيمة': `${COMPANY_PROFILE.address} | ${COMPANY_PROFILE.phone}` },
    { 'البيان': 'رقم العرض', 'القيمة': params.quoteNumber },
    { 'البيان': 'اسم الزبون', 'القيمة': params.customerName },
    { 'البيان': 'الهاتف', 'القيمة': params.customerPhone },
    { 'البيان': 'المحافظة', 'القيمة': params.governorate },
    { 'البيان': 'العملة', 'القيمة': params.currency },
    { 'البيان': 'المجموع الفرعي', 'القيمة': subtotal },
    { 'البيان': 'الخصم', 'القيمة': params.discount },
    { 'البيان': 'التوصيل', 'القيمة': params.deliveryFee },
    { 'البيان': 'الصافي النهائي', 'القيمة': grandTotal },
    { 'البيان': 'الصلاحية (أيام)', 'القيمة': params.validityDays },
    { 'البيان': 'الملاحظات', 'القيمة': params.notes },
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 24 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'ملخص العرض');

  const itemRows = params.items.map((it, i) => ({
    '#': i + 1,
    'المادة': it.name,
    'المواصفات': it.specs,
    'المنشأ': it.origin,
    'الكمية': it.qty,
    'سعر المفرد': it.unitPrice,
    'الإجمالي': it.qty * it.unitPrice,
  }));
  const wsItems = XLSX.utils.json_to_sheet(itemRows);
  wsItems['!cols'] = [{ wch: 5 }, { wch: 32 }, { wch: 36 }, { wch: 14 }, { wch: 10 }, { wch: 14 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsItems, 'بنود العرض');

  XLSX.writeFile(wb, `Quote-${params.quoteNumber}.xlsx`);
}

export async function downloadIdeaDossierWordDoc(result: IdeaFactoryResult, posterDataUrl?: string): Promise<void> {
  const logoUri = await fetchLogoDataUri();
  const sp = result.suggestedProduct;
  const scenesHtml = result.videoScenes
    .map(
      (s) =>
        `<div class="box"><p><b>المشهد ${s.sceneNumber} (${s.durationSec} ثوانٍ):</b> ${s.visualDirection}</p><p><b>النص على الشاشة:</b> ${s.onScreenText}</p><p><b>التعليق الصوتي:</b> ${s.voiceoverLine}</p></div>`,
    )
    .join('');

  const bodyHtml = `
    <div style="border-bottom:3px solid #1e3a8a;padding-bottom:10px;margin-bottom:12px;">
      ${logoUri ? `<img src="${logoUri}" width="68" height="68" style="float:left;" />` : ''}
      <h1>${result.title}</h1>
      <p>${result.tagline} — الفئة المستهدفة: ${result.targetAudience}</p>
      <p><b>${COMPANY_PROFILE.name}</b> · ${COMPANY_PROFILE.address} · هاتف: ${COMPANY_PROFILE.phone}</p>
    </div>
    ${posterDataUrl ? `<div style="text-align:center;margin:12px 0;"><img src="${posterDataUrl}" width="420" style="border:1px solid #cbd5e1;" /></div>` : ''}
    <h2>بطاقة المنتج والمواصفات المقترحة</h2>
    <table>
      <tr><th>اسم المنتج</th><td>${sp.name}</td><th>الفئة والمنشأ</th><td>${sp.category} · ${sp.origin}</td></tr>
      <tr><th>الكهرباء والبشارة</th><td>${sp.phase} · ${sp.impellerType}</td><th>القدرة</th><td>${sp.powerHp} (${sp.powerKw})</td></tr>
      <tr><th>الرفع والتصريف</th><td>${sp.maxHeadM} · ${sp.maxFlow}</td><th>الفتحات والضمان</th><td>${sp.inletOutlet} · ${sp.warranty}</td></tr>
      <tr><th>السعر التقديري</th><td colspan="3">${sp.priceIqd} (~$${result.suggestedQuoteUsd})</td></tr>
    </table>
    <h2>منشور فيسبوك</h2>
    <div class="box"><p style="white-space:pre-line;">${result.facebookCaption}\n\n${result.hashtags.join(' ')}</p></div>
    <h2>كابشن تيك توك</h2>
    <div class="box"><p>${result.tiktokCaption}</p></div>
    <h2>رسالة واتساب والرد على الزبون</h2>
    <div class="box"><p style="white-space:pre-line;">${result.whatsappMessage}</p><hr/><p style="white-space:pre-line;">${result.customerReplyScript}</p></div>
    <h2>سيناريو الفيديو التسويقي (5 مشاهد)</h2>
    <p><b>الافتتاحية (Hook):</b> ${result.videoHook}</p>
    ${scenesHtml}
  `;

  downloadHtmlAsWordDoc(result.title, bodyHtml, `JanatAlHareth-Campaign-${Date.now()}.doc`);
}

export async function downloadIdeaDossierPdf(
  result: IdeaFactoryResult,
  posterCanvas: HTMLCanvasElement | null,
): Promise<void> {
  const logo = await loadImageSafe(COMPANY_PROFILE.logoUrl);
  const pages: HTMLCanvasElement[] = [];

  if (posterCanvas) {
    pages.push(posterCanvas);
  }

  // Page 2: Complete Arabic Dossier Canvas
  const c2 = document.createElement('canvas');
  const W = 1240;
  const H = 1754;
  c2.width = W;
  c2.height = H;
  const ctx = c2.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(0, 0, W, 22);
    ctx.fillStyle = '#15803D';
    ctx.fillRect(0, 22, W * 0.4, 8);

    if (logo) {
      const lh = 95;
      const lw = (logo.naturalWidth / logo.naturalHeight) * lh;
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(logo, W - lw - 50, 44, lw, lh);
      ctx.restore();
    }

    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1E3A8A';
    ctx.font = '800 32px Cairo, Tahoma, Arial';
    ctx.fillText(result.title.slice(0, 48), W - 175, 86);
    ctx.fillStyle = '#475569';
    ctx.font = '600 20px Tajawal, Tahoma, Arial';
    ctx.fillText(`${COMPANY_PROFILE.name} — ${result.targetAudience.slice(0, 62)}`, W - 175, 124);

    // Specs Card
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(50, 175, W - 100, 185, 14);
    ctx.fill();
    ctx.stroke();

    const sp = result.suggestedProduct;
    ctx.fillStyle = '#15803D';
    ctx.font = '800 23px Cairo, Tahoma, Arial';
    ctx.fillText('المواصفات الفنية للمنتج المقترح:', W - 78, 214);

    ctx.fillStyle = '#0F172A';
    ctx.font = '600 20px Tajawal, Tahoma, Arial';
    ctx.fillText(`الاسم: ${sp.name.slice(0, 56)}  |  الفئة: ${sp.category}  |  المنشأ: ${sp.origin}`, W - 78, 256);
    ctx.fillText(`القدرة: ${sp.powerHp} (${sp.powerKw})  |  الكهرباء: ${sp.phase}  |  البشارة: ${sp.impellerType}`, W - 78, 294);
    ctx.fillText(`الرفع: ${sp.maxHeadM}  |  التصريف: ${sp.maxFlow}  |  الفتحات: ${sp.inletOutlet}  |  السعر: ~$${result.suggestedQuoteUsd}`, W - 78, 332);

    const drawWrappedSection = (heading: string, body: string, startY: number, boxH: number, accent: string) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.roundRect(50, startY, W - 100, boxH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.fillRect(W - 60, startY + 12, 6, boxH - 24);

      ctx.textAlign = 'right';
      ctx.font = '800 22px Cairo, Tahoma, Arial';
      ctx.fillText(heading, W - 82, startY + 38);

      ctx.fillStyle = '#1E293B';
      ctx.font = '500 18px Tajawal, Tahoma, Arial';
      const rawLines = body.replace(/\r/g, '').split('\n');
      const wrapped: string[] = [];
      for (const rl of rawLines) {
        const words = rl.split(' ');
        let cur = '';
        for (const w of words) {
          const test = cur ? `${cur} ${w}` : w;
          if (ctx.measureText(test).width > W - 170 && cur) {
            wrapped.push(cur);
            cur = w;
          } else {
            cur = test;
          }
        }
        if (cur) wrapped.push(cur);
      }

      let ly = startY + 72;
      const maxLines = Math.floor((boxH - 80) / 28);
      wrapped.slice(0, maxLines).forEach((ln) => {
        ctx.fillText(ln, W - 82, ly);
        ly += 28;
      });
    };

    drawWrappedSection('منشور فيسبوك والهاشتاغات:', `${result.facebookCaption}\n${result.hashtags.join(' ')}`, 385, 310, '#1E3A8A');
    drawWrappedSection('كابشن تيك توك + رسالة واتساب:', `${result.tiktokCaption}\n\n${result.whatsappMessage}`, 715, 290, '#15803D');

    const scenesText = [
      `الافتتاحية (Hook): ${result.videoHook}`,
      ...result.videoScenes.map((s) => `مشهد ${s.sceneNumber} (${s.durationSec}ث): ${s.onScreenText} — صوت: ${s.voiceoverLine}`),
    ].join('\n');
    drawWrappedSection('سيناريو مونتاج الفيديو (5 مشاهد):', scenesText, 1025, 620, '#B45309');

    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(0, H - 56, W, 56);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = '600 22px Tajawal, Tahoma, Arial';
    ctx.fillText(`${COMPANY_PROFILE.name} — ${COMPANY_PROFILE.address} — ${COMPANY_PROFILE.phone}`, W / 2, H - 20);
    ctx.restore();
    pages.push(c2);
  }

  downloadCanvasPagesAsPdf(pages, `JanatAlHareth-Campaign-${Date.now()}.pdf`);
}
