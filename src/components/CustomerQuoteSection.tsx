import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clapperboard,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import { COMPANY_PROFILE } from '../data/catalog.ts';
import {
  downloadCanvasPagesAsPdf,
  downloadQuoteExcelXlsx,
  downloadQuoteWordDoc,
} from '../utils/documentExports.ts';
import type { CustomerQuote, ProductItem, QuoteLineItem } from '../types.ts';

interface CustomerQuoteSectionProps {
  products: ProductItem[];
  savedQuotes: CustomerQuote[];
  onRefreshState: () => Promise<void>;
  onSendQuoteToMontage: (quoteImageUrl: string, quoteSummary: string, firstProduct?: ProductItem) => void;
}

const IRAQ_GOVS = [
  'بغداد',
  'البصرة',
  'نينوى',
  'أربيل',
  'النجف الأشرف',
  'كربلاء المقدسة',
  'بابل',
  'الأنبار',
  'ديالى',
  'ذي قار',
  'صلاح الدين',
  'واسط',
  'كركوك',
  'القادسية',
  'المثنى',
  'ميسان',
  'دهوك',
  'السليمانية',
];

export const CustomerQuoteSection: React.FC<CustomerQuoteSectionProps> = ({
  products,
  savedQuotes,
  onRefreshState,
  onSendQuoteToMontage,
}) => {
  const [quoteNumber, setQuoteNumber] = useState(`JHC-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`);
  const [customerName, setCustomerName] = useState('شركة / السيد المحترم');
  const [customerPhone, setCustomerPhone] = useState('07700000000');
  const [governorate, setGovernorate] = useState('بغداد');
  const [currency, setCurrency] = useState<'IQD' | 'USD'>('USD');
  const [discount, setDiscount] = useState(0);
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [validityDays, setValidityDays] = useState(7);
  const [notes, setNotes] = useState('يشمل الفحص الموقعي في شارع سيد سلطان علي والضمان الحقيقي على الملف النحاس والتجهيز لجميع المحافظات.');

  const [items, setItems] = useState<QuoteLineItem[]>(() => {
    const first = products[0];
    return first
      ? [
          {
            id: `qi-${Date.now()}`,
            productId: first.id,
            name: first.name,
            origin: first.origin,
            specs: `${first.powerHp} · ${first.phase} · رفع ${first.maxHeadM}`,
            qty: 1,
            unitPrice: 285,
          },
        ]
      : [];
  });

  const [selectedCatalogId, setSelectedCatalogId] = useState(products[0]?.id || '');
  const [exchangeRate, setExchangeRate] = useState(1500);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  const subtotal = items.reduce((sum, it) => sum + it.qty * it.unitPrice, 0);
  const grandTotal = Math.max(0, subtotal - discount + deliveryFee);

  const formatMoney = (val: number) =>
    currency === 'IQD' ? `${val.toLocaleString('en-US')} د.ع` : `$${val.toLocaleString('en-US')}`;

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      logoImgRef.current = img;
      renderQuoteCanvas();
    };
    img.src = COMPANY_PROFILE.logoUrl;
  }, []);

  const renderQuoteCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 1240;
    const h = 1650;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    // Pure White Paper
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    // Top Corporate Header Band
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(0, 0, w, 24);
    ctx.fillStyle = '#15803D';
    ctx.fillRect(0, 24, w * 0.4, 8);

    // Logo
    if (logoImgRef.current) {
      const lh = 160;
      const lw = (logoImgRef.current.naturalWidth / logoImgRef.current.naturalHeight) * lh;
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(logoImgRef.current, w - lw - 60, 58, lw, lh);
      ctx.restore();
    }

    // Header Text
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1E3A8A';
    ctx.font = '800 40px Cairo, sans-serif';
    ctx.fillText(COMPANY_PROFILE.name, w - 260, 108);

    ctx.fillStyle = '#334155';
    ctx.font = '600 24px Tajawal, sans-serif';
    ctx.fillText('لبيع المضخات الزراعية والضغط العالي ومنظومات الحريق والمحركات والغطاسات', w - 260, 150);

    ctx.fillStyle = '#15803D';
    ctx.font = 'bold 24px Tajawal, sans-serif';
    ctx.fillText(`${COMPANY_PROFILE.address}  |  هاتف: ${COMPANY_PROFILE.phone}`, w - 260, 192);

    // Quote Title Box on Left
    ctx.fillStyle = '#F1F5F9';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(60, 66, 360, 146, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 32px Cairo, sans-serif';
    ctx.fillText('عرض سعر رسمي', 240, 114);

    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.fillText(quoteNumber, 240, 154);

    ctx.fillStyle = '#475569';
    ctx.font = '500 20px Tajawal, sans-serif';
    ctx.fillText(`التاريخ: ${new Date().toLocaleDateString('ar-IQ')} · صالح لـ ${validityDays} أيام`, 240, 190);

    // Divider
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(60, 242, w - 120, 2);

    // Customer Card
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(60, 268, w - 120, 110, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748B';
    ctx.font = '600 20px Tajawal, sans-serif';
    ctx.fillText('مقدم إلى السيد / الجهة:', w - 90, 306);
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 28px Cairo, sans-serif';
    ctx.fillText(customerName, w - 90, 348);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#334155';
    ctx.font = '600 22px Tajawal, sans-serif';
    ctx.fillText(`المحافظة: ${governorate}`, 90, 308);
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText(`TEL: ${customerPhone}`, 90, 348);

    // Table Header
    const tableTop = 410;
    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.roundRect(60, tableTop, w - 120, 58, 8);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 22px Cairo, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('ت', w - 85, tableTop + 37);
    ctx.fillText('المادة والمواصفات الفنية', w - 140, tableTop + 37);
    ctx.textAlign = 'center';
    ctx.fillText('المنشأ', 550, tableTop + 37);
    ctx.fillText('الكمية', 410, tableTop + 37);
    ctx.fillText('سعر المفرد', 270, tableTop + 37);
    ctx.textAlign = 'left';
    ctx.fillText('الإجمالي', 85, tableTop + 37);

    // Table Rows
    let curY = tableTop + 72;
    items.slice(0, 8).forEach((item, idx) => {
      const rowH = 92;
      ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      ctx.fillRect(60, curY, w - 120, rowH);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(60, curY + rowH - 1, w - 120, 1);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 22px "JetBrains Mono", monospace';
      ctx.fillText(String(idx + 1).padStart(2, '0'), w - 85, curY + 42);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 24px Cairo, sans-serif';
      ctx.fillText(item.name.slice(0, 42), w - 140, curY + 38);

      ctx.fillStyle = '#475569';
      ctx.font = '500 19px Tajawal, sans-serif';
      ctx.fillText(item.specs.slice(0, 52), w - 140, curY + 70);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#1E3A8A';
      ctx.font = 'bold 21px Tajawal, sans-serif';
      ctx.fillText(item.origin, 550, curY + 52);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 24px "JetBrains Mono", monospace';
      ctx.fillText(String(item.qty), 410, curY + 52);
      ctx.fillText(formatMoney(item.unitPrice), 270, curY + 52);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#15803D';
      ctx.font = 'bold 25px "JetBrains Mono", monospace';
      ctx.fillText(formatMoney(item.qty * item.unitPrice), 85, curY + 52);

      curY += rowH;
    });

    // Totals Box
    const totalsY = Math.max(curY + 30, 1180);
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.roundRect(60, totalsY, 500, 210, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#334155';
    ctx.font = '600 22px Tajawal, sans-serif';
    ctx.fillText('المجموع الفرعي:', 530, totalsY + 48);
    ctx.fillText('الخصم التجاري:', 530, totalsY + 92);
    ctx.fillText('أجور التوصيل والنصب:', 530, totalsY + 136);

    ctx.textAlign = 'left';
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillStyle = '#0F172A';
    ctx.fillText(formatMoney(subtotal), 90, totalsY + 48);
    ctx.fillStyle = '#DC2626';
    ctx.fillText(`-${formatMoney(discount)}`, 90, totalsY + 92);
    ctx.fillStyle = '#0F172A';
    ctx.fillText(formatMoney(deliveryFee), 90, totalsY + 136);

    ctx.fillStyle = '#15803D';
    ctx.beginPath();
    ctx.roundRect(60, totalsY + 154, 500, 56, 10);
    ctx.fill();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 25px Cairo, sans-serif';
    ctx.fillText('الصافي النهائي للدفع:', 530, totalsY + 190);
    ctx.textAlign = 'left';
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.fillText(formatMoney(grandTotal), 90, totalsY + 190);

    // Notes & Stamp Box on Right
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.roundRect(590, totalsY, w - 650, 210, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'bold 23px Cairo, sans-serif';
    ctx.fillText('الملاحظات وشروط الضمان:', w - 90, totalsY + 44);

    ctx.fillStyle = '#334155';
    ctx.font = '500 20px Tajawal, sans-serif';
    const noteLine1 = notes.slice(0, 55);
    const noteLine2 = notes.slice(55, 110);
    ctx.fillText(noteLine1, w - 90, totalsY + 84);
    if (noteLine2) ctx.fillText(noteLine2, w - 90, totalsY + 116);

    ctx.fillStyle = '#64748B';
    ctx.font = '600 19px Tajawal, sans-serif';
    ctx.fillText('ختم وتوقيع شركة جنة الحارث للتجارة العامة', w - 90, totalsY + 184);

    // Bottom Strip
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(0, h - 54, w, 54);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = '600 22px Tajawal, sans-serif';
    ctx.fillText(`${COMPANY_PROFILE.name} — ${COMPANY_PROFILE.address} — هاتف وواتساب: ${COMPANY_PROFILE.phone}`, w / 2, h - 19);
    ctx.restore();
  }, [quoteNumber, customerName, customerPhone, governorate, currency, discount, deliveryFee, validityDays, notes, items, subtotal, grandTotal]);

  useEffect(() => {
    renderQuoteCanvas();
  }, [renderQuoteCanvas]);

  const handleAddCatalogItem = () => {
    const p = products.find((x) => x.id === selectedCatalogId);
    if (!p) return;
    setItems((prev) => [
      ...prev,
      {
        id: `qi-${Date.now()}`,
        productId: p.id,
        name: p.name,
        origin: p.origin,
        specs: `${p.powerHp} · ${p.phase} · ${p.maxHeadM}`,
        qty: 1,
        unitPrice: currency === 'IQD' ? 375000 : 250,
      },
    ]);
  };

  const handleAddCustomItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `qi-${Date.now()}`,
        productId: 'custom',
        name: 'ملحقات / كابل نحاس / قاطع حماية',
        origin: 'عراقي / إيطالي',
        specs: 'مواصفات مخصصة حسب الطلب',
        qty: 1,
        unitPrice: currency === 'IQD' ? 50000 : 35,
      },
    ]);
  };

  const handleConvertCurrency = (target: 'USD' | 'IQD') => {
    if (target === currency) return;
    const factor = target === 'IQD' ? exchangeRate : 1 / exchangeRate;
    setItems((prev) => prev.map((it) => ({ ...it, unitPrice: Math.round(it.unitPrice * factor * 10) / 10 })));
    setDiscount((d) => Math.round(d * factor));
    setDeliveryFee((f) => Math.round(f * factor));
    setCurrency(target);
  };

  const buildWhatsAppSummaryText = () => {
    const lines = items.map((it, i) => `${i + 1}. ${it.name} (${it.qty} × ${formatMoney(it.unitPrice)}) = ${formatMoney(it.qty * it.unitPrice)}`);
    return (
      `📄 *عرض سعر رسمي — ${COMPANY_PROFILE.name}*\n` +
      `رقم العرض: ${quoteNumber}\n` +
      `السيد / الجهة: ${customerName} (${governorate})\n` +
      `--------------------------------\n` +
      lines.join('\n') +
      `\n--------------------------------\n` +
      `✅ *الصافي النهائي: ${formatMoney(grandTotal)}*\n` +
      `📍 ${COMPANY_PROFILE.address}\n📞 ${COMPANY_PROFILE.phone}`
    );
  };

  const getWhatsAppDirectHref = () => {
    const clean = customerPhone.replace(/\D/g, '');
    const intl = clean.startsWith('07') && clean.length >= 10 ? `964${clean.slice(1)}` : clean.startsWith('964') ? clean : '9647713213240';
    return `https://wa.me/${intl}?text=${encodeURIComponent(buildWhatsAppSummaryText())}`;
  };

  const handleCopyWhatsAppText = () => {
    navigator.clipboard?.writeText(buildWhatsAppSummaryText());
    setMsg('تم نسخ رسالة عرض السعر المنسقة للواتساب!');
  };

  const handleSaveQuote = async () => {
    if (items.length === 0) return;
    setSaving(true);
    setMsg('');
    try {
      const res = await fetch('/api/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: `quote-${Date.now()}`,
          quoteNumber,
          customerName,
          customerPhone,
          governorate,
          currency,
          discount,
          deliveryFee,
          validityDays,
          notes,
          items,
          createdAt: new Date().toISOString(),
        }),
      });
      if (res.ok) {
        await onRefreshState();
        setMsg(`تم حفظ عرض السعر رقم ${quoteNumber} بنجاح.`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadQuotePng = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `quote-${quoteNumber}.png`;
    link.href = canvasRef.current.toDataURL('image/png', 1.0);
    link.click();
  };

  const handleDownloadQuotePdf = () => {
    if (!canvasRef.current) return;
    downloadCanvasPagesAsPdf([canvasRef.current], `Quote-${quoteNumber}.pdf`);
    setMsg(`تم تصدير عرض السعر رقم ${quoteNumber} بصيغة PDF بنجاح.`);
  };

  const handleDownloadQuoteWord = async () => {
    await downloadQuoteWordDoc({
      quoteNumber,
      customerName,
      customerPhone,
      governorate,
      currency,
      discount,
      deliveryFee,
      validityDays,
      notes,
      items,
    });
    setMsg(`تم تصدير عرض السعر رقم ${quoteNumber} بصيغة Word (.doc) بنجاح.`);
  };

  const handleDownloadQuoteExcel = () => {
    downloadQuoteExcelXlsx({
      quoteNumber,
      customerName,
      customerPhone,
      governorate,
      currency,
      discount,
      deliveryFee,
      validityDays,
      notes,
      items,
    });
    setMsg(`تم تصدير عرض السعر رقم ${quoteNumber} بصيغة Excel (.xlsx) بنجاح.`);
  };

  const handleSendToMontage = async () => {
    if (!canvasRef.current) return;
    setSaving(true);
    try {
      const dataUrl = canvasRef.current.toDataURL('image/png', 0.92);
      const res = await fetch('/api/media/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, prefix: `quote_${quoteNumber}` }),
      });
      const json = await res.json();
      const firstProd = products.find((p) => p.id === items[0]?.productId) || products[0];
      const summary = `عرض سعر خاص لـ ${customerName} (${governorate}) — الإجمالي ${formatMoney(grandTotal)} شامل الضمان`;
      onSendQuoteToMontage(json.url || dataUrl, summary, firstProd);
    } finally {
      setSaving(false);
    }
  };

  const handleLoadSavedQuote = (q: CustomerQuote) => {
    setQuoteNumber(q.quoteNumber);
    setCustomerName(q.customerName);
    setCustomerPhone(q.customerPhone);
    setGovernorate(q.governorate);
    setCurrency(q.currency);
    setDiscount(q.discount);
    setDeliveryFee(q.deliveryFee);
    setValidityDays(q.validityDays);
    setNotes(q.notes);
    setItems(q.items);
  };

  const handleDeleteSavedQuote = async (id: string) => {
    await fetch(`/api/quotes/${id}`, { method: 'DELETE' });
    await onRefreshState();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Quote Builder Controls */}
        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">منظومة عروض الأسعار الرسمية للزبائن + مونتاج</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                جهّز عرض سعر رسمي بشعار جنة الحارث وأرسله واتساب أو حوّله مباشرة إلى فيديو مونتاج للزبون.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setQuoteNumber(`JHC-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              رقم جديد
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">اسم الزبون / الشركة</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-semibold focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">رقم هاتف الزبون</label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-mono focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">المحافظة</label>
              <select
                value={governorate}
                onChange={(e) => setGovernorate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-semibold focus:outline-none"
              >
                {IRAQ_GOVS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">العملة وسعر الصرف</label>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => handleConvertCurrency('USD')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
                    currency === 'USD'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  دولار ($)
                </button>
                <button
                  type="button"
                  onClick={() => handleConvertCurrency('IQD')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
                    currency === 'IQD'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  دينار (د.ع)
                </button>
                <input
                  type="number"
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(Math.max(1000, Number(e.target.value)))}
                  title="سعر صرف 1 دولار بالدينار"
                  className="w-16 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-1 text-[11px] font-mono text-center"
                />
              </div>
            </div>
          </div>

          {/* Add Product Line */}
          <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedCatalogId}
                onChange={(e) => setSelectedCatalogId(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-xs font-semibold focus:outline-none"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.origin})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddCatalogItem}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                إضافة للعرض
              </button>
              <button
                type="button"
                onClick={handleAddCustomItem}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3 h-3" />
                بند مخصص
              </button>
            </div>

            {/* Line items list */}
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={item.id} className="grid grid-cols-12 gap-2 items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-2.5 text-xs">
                  <div className="col-span-12 sm:col-span-5">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...item, name: e.target.value };
                        setItems(next);
                      }}
                      className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-2 py-1 font-semibold"
                    />
                    <input
                      type="text"
                      value={item.specs}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...item, specs: e.target.value };
                        setItems(next);
                      }}
                      className="mt-1 w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[10px] text-slate-500 dark:text-slate-400">الكمية</label>
                    <input
                      type="number"
                      min={1}
                      value={item.qty}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...item, qty: Math.max(1, Number(e.target.value)) };
                        setItems(next);
                      }}
                      className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-2 py-1 font-mono"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-4">
                    <label className="block text-[10px] text-slate-500 dark:text-slate-400">السعر ({currency})</label>
                    <input
                      type="number"
                      min={0}
                      value={item.unitPrice}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx] = { ...item, unitPrice: Math.max(0, Number(e.target.value)) };
                        setItems(next);
                      }}
                      className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-2 py-1 font-mono"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                      className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Discount, Delivery, Validity & Notes */}
          <div className="grid grid-cols-3 gap-3 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">خصم ({currency})</label>
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">التوصيل ({currency})</label>
              <input
                type="number"
                min={0}
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">صلاحية العرض (أيام)</label>
              <input
                type="number"
                min={1}
                value={validityDays}
                onChange={(e) => setValidityDays(Math.max(1, Number(e.target.value)))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-2.5 py-1.5 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">ملاحظات الضمان والتسليم</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 p-2.5 text-xs focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 px-4 py-3 text-white">
            <span className="text-xs font-semibold text-slate-300">المبلغ الصافي النهائي</span>
            <span className="font-mono text-lg font-bold text-emerald-400 tabular-nums">{formatMoney(grandTotal)}</span>
          </div>

          {msg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {msg}
            </div>
          )}
        </div>

        {/* Live Official Quote Preview & Montage Export */}
        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">المعاينة الرسمية لعرض السعر</h3>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={getWhatsAppDirectHref()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                إرسال واتساب مباشر
              </a>
              <button
                type="button"
                onClick={handleCopyWhatsAppText}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-emerald-600" />
                نسخ نص واتساب
              </button>
              <button
                type="button"
                onClick={handleDownloadQuotePng}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                صورة واتساب
              </button>
              <button
                type="button"
                onClick={handleDownloadQuotePdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                PDF رسمي
              </button>
              <button
                type="button"
                onClick={handleDownloadQuoteWord}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-900 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Word (.doc)
              </button>
              <button
                type="button"
                onClick={handleDownloadQuoteExcel}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                طباعة
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveQuote}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                حفظ
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSendToMontage}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
              >
                <Clapperboard className="w-3.5 h-3.5" />
                تحويل إلى مونتاج فيديو
              </button>
            </div>
          </div>

          <div className="flex justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-4">
            <canvas ref={canvasRef} className="max-h-[600px] w-auto max-w-full rounded bg-white shadow-sm" />
          </div>
        </div>
      </div>

      {/* Saved Quotes History */}
      {savedQuotes.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            سجل عروض الأسعار المحفوظة ({savedQuotes.length})
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {savedQuotes.map((q) => {
              const tot = Math.max(
                0,
                q.items.reduce((s, it) => s + it.qty * it.unitPrice, 0) - q.discount + q.deliveryFee,
              );
              return (
                <div key={q.id} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-blue-800 dark:text-blue-400">{q.quoteNumber}</span>
                    <span className="text-slate-500 dark:text-slate-400">{q.governorate}</span>
                  </div>
                  <p className="font-bold text-slate-900 dark:text-white">{q.customerName}</p>
                  <p className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {q.currency === 'IQD' ? `${tot.toLocaleString()} د.ع` : `$${tot.toLocaleString()}`} · {q.items.length} مواد
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => handleLoadSavedQuote(q)}
                      className="font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      فتح وتعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSavedQuote(q.id)}
                      className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
