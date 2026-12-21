import React, { useEffect, useState } from 'react';
import { Archive, Download, FileDown, FileSpreadsheet, FileText, FolderOpen, RefreshCw } from 'lucide-react';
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

export const ExportStudio: React.FC<ExportStudioProps> = ({ products, isEn }) => {
  const [media, setMedia] = useState<MediaFile[]>([]);
  const [loading, setLoading] = useState(false);

  const loadMedia = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/media/list');
      if (r.ok) {
        const j = await r.json();
        setMedia(
          (j.files || []).map((f: any) => ({
            filename: f.filename || f.name,
            url: f.url,
            sizeBytes: f.sizeBytes ?? f.size,
          })),
        );
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMedia();
  }, []);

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
