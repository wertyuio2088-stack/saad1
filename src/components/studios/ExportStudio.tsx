import React, { useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { renderCatalogSummaryPdf } from '../../utils/documentExports.ts';
import type { ProductItem } from '../../types.ts';

interface ExportStudioProps {
  products: ProductItem[];
  isEn: boolean;
}

interface MediaFile {
  filename: string;
  url: string;
  sizeBytes?: number;
}

interface FfmpegCaps {
  available: boolean;
  binary: string | null;
  version: string | null;
  encoders: Record<string, boolean>;
  formats: string[];
  resolutions?: string[];
  fpsOptions?: number[];
}

export const ExportStudio: React.FC<ExportStudioProps> = ({ products, isEn }) => {
  const [media, setMedia] = useState<MediaFile[]>([]);
  const [loading, setLoading] = useState(false);

  const [caps, setCaps] = useState<FfmpegCaps | null>(null);
  const [srcFile, setSrcFile] = useState('');
  const [outFormat, setOutFormat] = useState('mp4');
  const [outRes, setOutRes] = useState('source');
  const [outFps, setOutFps] = useState(30);
  const [converting, setConverting] = useState(false);
  const [convertErr, setConvertErr] = useState('');
  const [convertOk, setConvertOk] = useState<{ filename: string; url: string; sizeBytes: number } | null>(null);

  const loadMedia = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/media/list');
      if (r.ok) {
        const j = await r.json();
        const files: MediaFile[] = (j.files || []).map((f: any) => ({
          filename: f.filename || f.name,
          url: f.url,
          sizeBytes: f.sizeBytes ?? f.size,
        }));
        setMedia(files);
        if (!srcFile && files.length > 0) setSrcFile(files[0].filename);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const loadFfmpeg = async () => {
    try {
      const r = await fetch('/api/omega/ffmpeg/capabilities');
      if (r.ok) setCaps(await r.json());
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadMedia();
    loadFfmpeg();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConvert = async () => {
    if (!srcFile || converting) return;
    setConverting(true);
    setConvertErr('');
    setConvertOk(null);
    try {
      const res = await fetch('/api/omega/export/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: srcFile,
          format: outFormat,
          resolution: outRes,
          fps: outFps,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Conversion failed');
      setConvertOk({ filename: data.filename, url: data.url, sizeBytes: data.sizeBytes });
      await loadMedia();
    } catch (e: any) {
      setConvertErr(e?.message || (isEn ? 'FFmpeg conversion failed.' : 'فشل التحويل بواسطة FFmpeg.'));
    } finally {
      setConverting(false);
    }
  };

  const exportPackages = [
    { title: isEn ? 'Complete Workbook (.XLSX)' : 'دفتر Excel الشامل (3 أوراق)', sub: 'Products + Quotes + Posts', href: '/api/export/full-workbook-xlsx', file: 'JanatAlHareth-Complete-Workbook.xlsx', icon: FileSpreadsheet, tone: 'text-emerald-400' },
    { title: isEn ? 'Products Catalog (.XLSX)' : 'كتالوج المنتجات (Excel)', sub: 'Formatted spreadsheet', href: '/api/export/products-xlsx', file: 'JanatAlHareth-Products.xlsx', icon: FileSpreadsheet, tone: 'text-emerald-400' },
    { title: isEn ? 'Quotes Sheet (.XLSX)' : 'عروض الأسعار (Excel)', sub: 'Saved customer quotes', href: '/api/export/quotes-xlsx', file: 'JanatAlHareth-Quotes.xlsx', icon: FileSpreadsheet, tone: 'text-teal-400' },
    { title: isEn ? 'Word Catalog (.DOC)' : 'كتالوج Word الرسمي', sub: 'Editable Microsoft Word', href: '/api/export/catalog-word', file: 'JanatAlHareth-Catalog.doc', icon: FileText, tone: 'text-blue-400' },
    { title: isEn ? 'Interactive HTML Catalog' : 'الكتالوج التفاعلي (.HTML)', sub: 'Offline single file', href: '/api/export/catalog-html', file: 'JanatAlHareth-Interactive-Catalog.html', icon: FileDown, tone: 'text-amber-400' },
    { title: isEn ? 'Products CSV' : 'ملف CSV للمنتجات', sub: 'Universal UTF-8 import', href: '/api/export/products-csv', file: 'JanatAlHareth-Products.csv', icon: FileDown, tone: 'text-cyan-400' },
    { title: isEn ? 'Full Project Package (.ZIP)' : 'المشروع الكامل (.ZIP)', sub: 'Code + data + scripts', href: '/api/download/complete-zip', file: 'JanatAlHareth-Complete-App.zip', icon: Archive, tone: 'text-violet-400' },
    { title: isEn ? 'Static Dist Bundle (.ZIP)' : 'ملف الرفع الثابت (dist.zip)', sub: 'Netlify / Vercel ready', href: '/api/download/dist-zip', file: 'JanatAlHareth-Static-Host-Dist.zip', icon: Archive, tone: 'text-sky-400' },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => renderCatalogSummaryPdf(products)}
          className="studio-card studio-card-hover p-4 text-start space-y-2 cursor-pointer"
        >
          <FileText className="h-5 w-5 text-rose-400" />
          <div className="font-bold text-sm text-slate-900 dark:text-white">
            {isEn ? 'Official PDF Catalog' : 'كتالوج PDF الرسمي'}
          </div>
          <div className="text-xs text-slate-500">{products.length} {isEn ? 'products formatted' : 'منتج جاهز للطباعة'}</div>
        </button>

        {exportPackages.map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.href}
              href={item.href}
              download={item.file}
              className="studio-card studio-card-hover p-4 flex flex-col justify-between gap-2"
            >
              <Icon className={`h-5 w-5 ${item.tone}`} />
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-white">{item.title}</div>
                <div className="text-xs text-slate-500">{item.sub}</div>
              </div>
            </a>
          );
        })}
      </div>

      {/* Real FFmpeg Video & Audio Transcoder */}
      <div className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
            <Film className="h-4 w-4 text-violet-400" />
            <span>{isEn ? 'FFmpeg Media Transcoder' : 'محوّل الفيديو والصوت الحقيقي (FFmpeg)'}</span>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
              caps?.available
                ? 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400'
                : 'bg-rose-500/15 text-rose-400'
            }`}
          >
            {caps === null
              ? (isEn ? 'Checking...' : 'جاري الفحص...')
              : caps.available
                ? (isEn ? `READY · ${caps.binary}` : `جاهز · ${caps.binary}`)
                : (isEn ? 'UNAVAILABLE' : 'غير متوفر')}
          </span>
        </div>

        {caps?.available && (
          <div className="flex flex-wrap gap-1.5 text-[10.5px] font-mono">
            {Object.entries(caps.encoders).map(([enc, ok]) => (
              <span
                key={enc}
                className={`rounded-md border px-2 py-0.5 ${
                  ok
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-400'
                }`}
              >
                {enc.toUpperCase()} {ok ? '✓' : '—'}
              </span>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={srcFile}
            onChange={(e) => setSrcFile(e.target.value)}
            className="lg:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080a10] px-3 py-2 text-xs text-slate-900 dark:text-white"
          >
            <option value="">{isEn ? 'Select source media...' : 'اختر ملف الوسائط...'}</option>
            {media.map((f) => (
              <option key={f.filename} value={f.filename}>{f.filename}</option>
            ))}
          </select>

          <select
            value={outFormat}
            onChange={(e) => setOutFormat(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080a10] px-3 py-2 text-xs text-slate-900 dark:text-white uppercase"
          >
            {(caps?.formats || ['mp4', 'webm', 'mov', 'mkv', 'gif', 'mp3', 'wav']).map((fmt) => (
              <option key={fmt} value={fmt}>{fmt.toUpperCase()}</option>
            ))}
          </select>

          <select
            value={outRes}
            onChange={(e) => setOutRes(e.target.value)}
            disabled={outFormat === 'mp3' || outFormat === 'wav'}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080a10] px-3 py-2 text-xs text-slate-900 dark:text-white disabled:opacity-40"
          >
            {(caps?.resolutions || ['source', '480p', '720p', '1080p']).map((r) => (
              <option key={r} value={r}>{r === 'source' ? (isEn ? 'Original Res' : 'الدقة الأصلية') : r}</option>
            ))}
          </select>

          <select
            value={outFps}
            onChange={(e) => setOutFps(Number(e.target.value))}
            disabled={outFormat === 'mp3' || outFormat === 'wav'}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080a10] px-3 py-2 text-xs text-slate-900 dark:text-white disabled:opacity-40"
          >
            {(caps?.fpsOptions || [24, 25, 30, 50, 60]).map((fps) => (
              <option key={fps} value={fps}>{fps} FPS</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!caps?.available || !srcFile || converting}
            onClick={handleConvert}
            className="inline-flex items-center gap-1.5 rounded-xl titan-btn-primary px-4 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            {converting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Film className="h-3.5 w-3.5" />}
            {converting
              ? (isEn ? 'Transcoding...' : 'جاري التحويل عبر FFmpeg...')
              : (isEn ? 'Convert with FFmpeg' : 'تحويل وتصدير الملف')}
          </button>

          {convertErr && <span className="text-xs font-semibold text-rose-400">{convertErr}</span>}

          {convertOk && (
            <a
              href={convertOk.url}
              download={convertOk.filename}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-500 dark:text-emerald-300"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span className="font-mono">{convertOk.filename}</span>
              <span className="opacity-75">({Math.max(1, Math.round(convertOk.sizeBytes / 1024))} KB)</span>
            </a>
          )}
        </div>
      </div>

      {/* Rendered Media Assets Queue */}
      <div className="studio-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
            <FolderOpen className="h-4 w-4 text-cyan-400" />
            <span>{isEn ? `Saved Media Outputs (${media.length})` : `مخرجات الوسائط المحفوظة (${media.length})`}</span>
          </div>
          <button
            type="button"
            onClick={loadMedia}
            disabled={loading}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-500 hover:underline cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {isEn ? 'Refresh' : 'تحديث'}
          </button>
        </div>

        <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80 max-h-[340px] overflow-y-auto">
          {media.map((f) => (
            <div key={f.filename} className="flex items-center justify-between gap-3 py-2.5 text-xs">
              <span className="truncate font-mono text-slate-700 dark:text-slate-200">{f.filename}</span>
              <div className="flex items-center gap-3 shrink-0">
                {f.sizeBytes ? (
                  <span className="font-mono tabular-nums text-slate-400">{Math.max(1, Math.round(f.sizeBytes / 1024))} KB</span>
                ) : null}
                <a
                  href={f.url}
                  download
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500/50"
                >
                  <Download className="h-3 w-3" />
                  {isEn ? 'Download' : 'تحميل'}
                </a>
              </div>
            </div>
          ))}
          {media.length === 0 && (
            <p className="py-6 text-center text-xs text-slate-500">
              {isEn ? 'No exported media files yet.' : 'لا توجد ملفات وسائط مصدّرة بعد.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
