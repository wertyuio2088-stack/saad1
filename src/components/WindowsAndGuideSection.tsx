import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  BookOpen,
  CheckCircle2,
  CloudUpload,
  Download,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileText,
  FolderCheck,
  Globe,
  Laptop,
  Layers,
  Loader2,
  RefreshCw,
  Share2,
  Terminal,
  Upload,
  Volume2,
  Wrench,
  XCircle,
} from 'lucide-react';
import { COMPANY_PROFILE } from '../data/catalog.ts';
import { useLang } from '../i18n/translations.ts';
import { renderCatalogSummaryPdf } from '../utils/documentExports.ts';
import type { ProductItem, SelfHealReport, SystemAuditReport } from '../types.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { DesktopEditionCard } from './DesktopEditionCard.tsx';

interface WindowsAndGuideSectionProps {
  onRefreshState?: () => Promise<void>;
}

interface DownloadManifest {
  totalFiles: number;
  totalBytes: number;
  totalMb: number;
  files: Array<{ path: string; sizeBytes: number }>;
}

export const WindowsAndGuideSection: React.FC<WindowsAndGuideSectionProps> = ({ onRefreshState }) => {
  const { isEn } = useLang();
  const [activeGuide, setActiveGuide] = useState<
    'download' | 'upload' | 'windows' | 'features' | 'quotes' | 'voice' | 'facebook' | 'tiktok' | 'instagram' | 'ollama'
  >('download');
  const [backupStatus, setBackupStatus] = useState('');
  const [downloadingKey, setDownloadingKey] = useState('');
  const [downloadStatus, setDownloadStatus] = useState('');
  const [downloadProgress, setDownloadProgress] = useState<{ pct: number | null; loadedMb: string; totalMb: string } | null>(null);
  const [manifest, setManifest] = useState<DownloadManifest | null>(null);
  const [showManifestFiles, setShowManifestFiles] = useState(false);
  const [featureFilter, setFeatureFilter] = useState('');
  const [diagBusy, setDiagBusy] = useState(false);
  const [healBusy, setHealBusy] = useState(false);
  const [auditReport, setAuditReport] = useState<SystemAuditReport | null>(null);
  const [healReport, setHealReport] = useState<SelfHealReport | null>(null);
  const [clientSupport] = useState({
    videoExportOk: typeof MediaRecorder !== 'undefined',
    pwaOfflineOk: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
  });
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const downloadFileSafely = async (url: string, filename: string, key: string) => {
    setDownloadingKey(key);
    setDownloadProgress({ pct: 0, loadedMb: '0.00', totalMb: '...' });
    setDownloadStatus(
      isEn
        ? `Streaming ${filename} safely...`
        : `جاري سحب وضغط الملف (${filename}) بشكل متدفق ومضمون...`,
    );
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const contentLengthHeader = res.headers.get('content-length');
      const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;
      const totalMbStr = totalBytes > 0 ? (totalBytes / (1024 * 1024)).toFixed(2) : '؟';

      let blob: Blob;
      if (res.body && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        const chunks: BlobPart[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            const loadedMbStr = (received / (1024 * 1024)).toFixed(2);
            const pct = totalBytes > 0 ? Math.min(100, Math.round((received / totalBytes) * 100)) : null;
            setDownloadProgress({ pct, loadedMb: loadedMbStr, totalMb: totalMbStr });
          }
        }
        blob = new Blob(chunks, { type: res.headers.get('content-type') || 'application/octet-stream' });
      } else {
        blob = await res.blob();
      }

      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(objUrl), 60000);
      const mb = (blob.size / (1024 * 1024)).toFixed(2);
      setDownloadProgress({ pct: 100, loadedMb: mb, totalMb: mb });
      setDownloadStatus(
        isEn
          ? `Downloaded ${filename} (${mb} MB) successfully! Check your Downloads folder.`
          : `اكتمل تنزيل الملف (${filename} · ${mb} MB) بنجاح! افتح مجلد التنزيلات (Downloads) في جهازك.`,
      );
    } catch {
      setDownloadProgress(null);
      setDownloadStatus(
        isEn
          ? `Direct browser download fallback triggered for ${filename}.`
          : `تعذر البث عبر الذاكرة المؤقتة، تم التحويل للرابط المباشر (${filename}) — أو انسخ الرابط المباشر أسفله.`,
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } finally {
      setDownloadingKey('');
    }
  };

  const runDiagnostics = async () => {
    setDiagBusy(true);
    try {
      const [auditRes, manifestRes] = await Promise.all([
        fetch('/api/audit/full'),
        fetch('/api/download/manifest'),
      ]);
      if (auditRes.ok) {
        const j = (await auditRes.json()) as SystemAuditReport;
        setAuditReport(j);
      }
      if (manifestRes.ok) {
        const m = (await manifestRes.json()) as DownloadManifest;
        setManifest(m);
      }
    } catch {
      // ignore
    } finally {
      setDiagBusy(false);
    }
  };

  const runSelfHeal = async () => {
    setHealBusy(true);
    try {
      const r = await fetch('/api/audit/self-heal', { method: 'POST' });
      if (r.ok) {
        const j = (await r.json()) as SelfHealReport;
        setHealReport(j);
        if (onRefreshState) await onRefreshState();
        await runDiagnostics();
      }
    } catch {
      // ignore
    } finally {
      setHealBusy(false);
    }
  };

  useEffect(() => {
    runDiagnostics();
  }, []);

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await fetch('/api/backup/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(json),
      });
      if (res.ok) {
        setBackupStatus('تمت استعادة النسخة الاحتياطية بنجاح!');
        if (onRefreshState) await onRefreshState();
      } else {
        setBackupStatus('فشل استيراد الملف، تأكد من أنه ملف نسخة احتياطية صالح.');
      }
    } catch {
      setBackupStatus('صيغة الملف غير صالحة للاستعادة.');
    }
  };

  return (
    <div className="space-y-6">
      <DesktopEditionCard
        onDownload={downloadFileSafely}
        downloadingKey={downloadingKey}
      />

      {/* Windows Installer, Download Center & Backup Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {isEn
                ? 'Complete Project Download Center, Free Hosting & Windows Installer'
                : 'مركز التنزيل الشامل (كل الملفات) والرفع المجاني والتشغيل على ويندوز'}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {isEn ? (
                <>
                  Download the full working codebase of <strong>{COMPANY_PROFILE.englishName}</strong> as a single ZIP
                  package with Windows installers, Docker/Render/Netlify hosting configs, Excel/Word/PDF exporters, and
                  local database snapshots.
                </>
              ) : (
                <>
                  حمّل منظومة <strong>{COMPANY_PROFILE.name}</strong> كاملة بملف ZIP واحد مضمون يشمل كل صفحات الكود،
                  الصور، قاعدة البيانات، ملفات الرفع السحابي المجاني، ومثبّتات الويندوز الفورية (مع دعم التحميل عبر Blob
                  لتجاوز مشاكل الحظر في المتصفح والموبايل).
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={downloadingKey === 'complete-zip'}
              onClick={() =>
                downloadFileSafely('/api/download/complete-zip', 'JanatAlHareth-Complete-App.zip', 'complete-zip')
              }
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-800 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {downloadingKey === 'complete-zip' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Archive className="w-4 h-4" />
              )}
              {isEn ? 'Download Full Project (.ZIP)' : 'تنزيل المشروع كاملاً بملف واحد (.ZIP)'}
            </button>
            <button
              type="button"
              disabled={downloadingKey === 'source-zip'}
              onClick={() =>
                downloadFileSafely('/api/download/source-zip', 'JanatAlHareth-Source-Fast.zip', 'source-zip')
              }
              className="inline-flex items-center gap-2 rounded-lg bg-slate-800 dark:bg-slate-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-900 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {downloadingKey === 'source-zip' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FolderCheck className="w-4 h-4 text-emerald-400" />
              )}
              {isEn ? 'Fast Source ZIP' : 'الكود المصدري السريع (.ZIP)'}
            </button>
            <button
              type="button"
              disabled={downloadingKey === 'dist-zip'}
              onClick={() =>
                downloadFileSafely('/api/download/dist-zip', 'JanatAlHareth-Static-Host-Dist.zip', 'dist-zip')
              }
              className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-sky-800 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {downloadingKey === 'dist-zip' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CloudUpload className="w-4 h-4" />
              )}
              {isEn ? 'Static Host ZIP (dist)' : 'ملف الرفع الثابت (dist.zip)'}
            </button>
            <button
              type="button"
              disabled={downloadingKey === 'portable-html'}
              onClick={() =>
                downloadFileSafely('/api/download/portable-html', 'JanatAlHareth-Portable-SingleFile.html', 'portable-html')
              }
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-teal-800 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {downloadingKey === 'portable-html' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              {isEn ? 'Portable Offline App (.HTML)' : 'النسخة المحمولة بملف واحد (بدون تثبيت)'}
            </button>
            <button
              type="button"
              disabled={downloadingKey === 'shortcut-bat'}
              onClick={() =>
                downloadFileSafely('/api/windows/script/shortcut-bat', 'create-desktop-shortcut.bat', 'shortcut-bat')
              }
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-amber-700 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {downloadingKey === 'shortcut-bat' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Laptop className="w-4 h-4" />
              )}
              {isEn ? 'Desktop App Shortcut (.BAT)' : 'أيقونة سطح مكتب ويندوز (.BAT)'}
            </button>
            <a
              href="/api/export/full-workbook-xlsx"
              download="JanatAlHareth-Complete-Workbook.xlsx"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-800 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              ملف Excel الشامل 3 أوراق (.XLSX)
            </a>
            <a
              href="/api/export/products-xlsx"
              download="JanatAlHareth-Products.xlsx"
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              منتجات Excel (.XLSX)
            </a>
            <a
              href="/api/export/quotes-xlsx"
              download="JanatAlHareth-Quotes.xlsx"
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              عروض Excel (.XLSX)
            </a>
            <a
              href="/api/export/catalog-word"
              download="JanatAlHareth-Catalog.doc"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-900 whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              كتالوج Word (.DOC)
            </a>
            <button
              type="button"
              onClick={async () => {
                const res = await fetch('/api/state');
                if (res.ok) {
                  const data = (await res.json()) as { products?: ProductItem[] };
                  if (Array.isArray(data.products)) {
                    await renderCatalogSummaryPdf(data.products);
                  }
                }
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-red-800 cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              كتالوج PDF الاحترافي
            </button>
            <a
              href="/api/export/catalog-html"
              download="JanatAlHareth-Interactive-Catalog.html"
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-amber-700 whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              الكتالوج التفاعلي (.HTML)
            </a>
            <a
              href="/api/export/products-csv"
              download="JanatAlHareth-Products-Excel.csv"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              CSV
            </a>
            <PWAInstallButton />
            <button
              type="button"
              disabled={downloadingKey === 'setup-bat'}
              onClick={() =>
                downloadFileSafely('/api/windows/script/setup-bat', 'setup-and-run-janat-alhareth.bat', 'setup-bat')
              }
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              المثبّت الشامل للويندوز (.bat)
            </button>
            <button
              type="button"
              disabled={downloadingKey === 'start-bat'}
              onClick={() =>
                downloadFileSafely('/api/windows/script/start-bat', 'start-janat-alhareth.bat', 'start-bat')
              }
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-700 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-600 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              مشغّل سريع (.bat)
            </button>
            <button
              type="button"
              disabled={downloadingKey === 'ollama-bat'}
              onClick={() =>
                downloadFileSafely('/api/windows/script/ollama-bat', 'install-ollama-models.bat', 'ollama-bat')
              }
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              <Terminal className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              مثبّت موديلات Ollama (.bat)
            </button>
          </div>
        </div>

        {/* Download Verification Banner & Manifest Proof */}
        {(downloadStatus || manifest) && (
          <div className="rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/30 p-4 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-bold text-blue-900 dark:text-blue-200">
                <FolderCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                {manifest ? (
                  <span>
                    {isEn
                      ? `Verified Bundle: ${manifest.totalFiles} files (${manifest.totalMb} MB uncompressed) inside Complete ZIP`
                      : `تم التحقق من اكتمال الحزمة: تحتوي على ${manifest.totalFiles} ملفاً كاملاً (${manifest.totalMb} MB قبل الضغط)`}
                  </span>
                ) : (
                  <span>حالة التحميل</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {manifest && (
                  <button
                    type="button"
                    onClick={() => setShowManifestFiles((s) => !s)}
                    className="inline-flex items-center gap-1 rounded-md border border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-blue-800 dark:text-blue-300 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {showManifestFiles ? 'إخفاء قائمة الملفات' : `استعراض كل الملفات (${manifest.totalFiles})`}
                  </button>
                )}
                <a
                  href="/api/download/complete-zip"
                  download="JanatAlHareth-Complete-App.zip"
                  className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 underline"
                >
                  رابط مباشر (Complete ZIP)
                </a>
                <a
                  href="/api/download/source-zip"
                  download="JanatAlHareth-Source-Fast.zip"
                  className="text-[11px] font-bold text-blue-700 dark:text-blue-400 underline"
                >
                  رابط مباشر (Source ZIP)
                </a>
                <a
                  href="/api/download/dist-zip"
                  download="JanatAlHareth-Static-Host-Dist.zip"
                  className="text-[11px] font-bold text-sky-700 dark:text-sky-400 underline"
                >
                  رابط مباشر (Dist ZIP)
                </a>
                <a
                  href="/api/download/portable-html"
                  download="JanatAlHareth-Portable-SingleFile.html"
                  className="text-[11px] font-bold text-teal-700 dark:text-teal-400 underline"
                >
                  رابط مباشر (ملف واحد HTML)
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`${window.location.origin}/api/download/complete-zip`);
                    setDownloadStatus('تم نسخ رابط التحميل المباشر للمشروع الكامل! يمكنك فتحه في متصفح آخر أو مدير التحميلات.');
                  }}
                  className="rounded border border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-blue-800 dark:text-blue-300 cursor-pointer"
                >
                  نسخ رابط Complete ZIP
                </button>
              </div>
            </div>

            {downloadProgress && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-blue-900 dark:text-blue-200">
                  <span>{downloadProgress.loadedMb} MB / {downloadProgress.totalMb} MB</span>
                  <span>{downloadProgress.pct !== null ? `${downloadProgress.pct}%` : 'جاري السحب...'}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100 dark:bg-blue-950">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-200"
                    style={{ width: `${downloadProgress.pct ?? 65}%` }}
                  />
                </div>
              </div>
            )}

            {downloadStatus && (
              <p className="font-semibold text-emerald-800 dark:text-emerald-300">{downloadStatus}</p>
            )}

            {showManifestFiles && manifest && (
              <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 font-mono text-[11px]" dir="ltr">
                {manifest.files.map((f) => (
                  <div key={f.path} className="flex items-center justify-between gap-2 truncate text-slate-700 dark:text-slate-300">
                    <span className="truncate">{f.path}</span>
                    <span className="text-slate-400 shrink-0">{Math.max(1, Math.round(f.sizeBytes / 1024))} KB</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Fast Comprehensive System & Speed Audit + 1-Click Auto-Heal */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Activity className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <span>الفحص العام السريع لكل الخوادم والذكاء + الإصلاح التلقائي</span>
              {auditReport && (
                <span className="rounded-md bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 font-mono text-[11px] text-emerald-800 dark:text-emerald-300">
                  سرعة الفحص: {auditReport.totalDurationMs} ms · الذاكرة: {auditReport.stats.memoryMb} MB · القاعدة: {auditReport.stats.dbLatencyMs} ms
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={runSelfHeal}
                disabled={healBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-60"
              >
                <Wrench className={`w-3.5 h-3.5 ${healBusy ? 'animate-spin' : ''}`} />
                إصلاح وفحص تلقائي الآن
              </button>
              <button
                type="button"
                onClick={runDiagnostics}
                disabled={diagBusy}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-blue-700 dark:text-blue-400 hover:bg-blue-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${diagBusy ? 'animate-spin' : ''}`} />
                فحص عام سريع الآن
              </button>
            </div>
          </div>

          {healReport && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/50 p-3 text-xs space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                <span>تم الفحص والإصلاح الذكي التلقائي بنجاح</span>
                <span>أسرع محرك مرشح: {healReport.fastestProviderLabel}</span>
              </div>
              <ul className="list-disc list-inside text-slate-700 dark:text-slate-300 space-y-0.5">
                {healReport.actionsTaken.map((act, idx) => (
                  <li key={idx}>{act}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex items-center justify-between gap-2">
              <div>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400">استوديو الفيديو WebM</span>
                <span className={`font-bold ${clientSupport.videoExportOk ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600'}`}>
                  {clientSupport.videoExportOk ? 'مدعوم بالكامل' : 'استخدم Chrome'}
                </span>
              </div>
              {clientSupport.videoExportOk ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <XCircle className="w-4 h-4 text-amber-500 shrink-0" />}
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex items-center justify-between gap-2">
              <div>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400">تطبيق سطح المكتب PWA</span>
                <span className={`font-bold ${clientSupport.pwaOfflineOk ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600'}`}>
                  {clientSupport.pwaOfflineOk ? 'جاهز للتثبيت' : 'متصفح عادي'}
                </span>
              </div>
              {clientSupport.pwaOfflineOk ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <XCircle className="w-4 h-4 text-amber-500 shrink-0" />}
            </div>

            {(auditReport?.checks || []).map((chk) => (
              <div key={chk.id} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">{chk.name}</span>
                  <span className={`font-bold text-[11px] block truncate ${chk.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                    {chk.detail}
                  </span>
                </div>
                {chk.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <XCircle className="w-4 h-4 text-amber-500 shrink-0" />}
              </div>
            ))}
          </div>
        </div>

        {/* Backup & Guide Downloads Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/backup/export"
              download="janat-alhareth-backup.json"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <FileDown className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              تنزيل نسخة احتياطية كاملة (JSON)
            </a>
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              استعادة نسخة احتياطية
            </button>
            <input ref={restoreInputRef} type="file" accept=".json" onChange={handleRestoreBackup} className="hidden" />
            <a
              href="/api/windows/script/readme-txt"
              download="windows-install-guide.txt"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <FileText className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
              تنزيل ملف شرح التثبيت والرفع (.txt)
            </a>
          </div>
          {backupStatus && <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{backupStatus}</span>}
        </div>
      </div>

      {/* Step-by-step interactive Arabic guide */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h3 className="px-2 pb-2 text-sm font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800">
            الشرح الكامل وطريقة التنزيل والفتح
          </h3>
          {[
            { id: 'download', title: '01. تحميل المشروع كاملاً بملف ZIP والنسخة المحمولة HTML' },
            { id: 'upload', title: '02. الرفع المجاني (Vercel / Fly / Render / Cloudflare / Netlify / LAN)' },
            { id: 'windows', title: '03. تشغيل المنظومة محلياً على ويندوز 10/11' },
            { id: 'features', title: '04. مصنع الأفكار وفيديو الفكرة وخريطة التصدير' },
            { id: 'quotes', title: '05. عروض أسعار الزبائن والواتساب والمونتاج' },
            { id: 'voice', title: '06. تيارات 104 مزود ذكاء و51 مزود صوت و18 محرك صور' },
            { id: 'facebook', title: '07. ربط النشر التلقائي لفيسبوك' },
            { id: 'tiktok', title: '08. ربط النشر التلقائي لتيك توك' },
            { id: 'instagram', title: '09. ربط النشر التلقائي لانستقرام Business' },
            { id: 'ollama', title: '10. تشغيل Ollama (100 موديل) وTabbyAPI وvLLM' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveGuide(item.id as typeof activeGuide)}
              className={`w-full rounded-lg px-3 py-2.5 text-right text-xs font-semibold transition-colors cursor-pointer ${
                activeGuide === item.id
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {item.title}
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          {activeGuide === 'download' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-blue-800 dark:text-blue-400">
                <Archive className="w-5 h-5" />
                <h3 className="text-base font-bold">طريقة تنزيل البرنامج كاملاً (.ZIP) أو بملف HTML محمول بدون تثبيت</h3>
              </div>
              <ol className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 list-decimal list-inside">
                <li>
                  <strong>التحميل المتدفق الآمن (Stream + Progress):</strong> اضغط زر <strong>"تنزيل المشروع كاملاً بملف واحد (.ZIP)"</strong> ليتم سحب كل ملفات المشروع ({manifest?.totalFiles ?? 'كامل'} ملفاً) مع شريط تقدم حي، أو اختر <strong>"النسخة المحمولة بملف واحد"</strong> للحصول على ملف HTML واحد يعمل فوراً على أي هاتف أو حاسوب أوفلاين بدون Node.js!
                </li>
                <li>
                  <strong>ماذا يوجد داخل ملف الـ Complete ZIP؟</strong> كل ملفات المشروع (<span className="font-mono text-xs">server.ts, src/*, public/*, dist/*, package.json</span>)، شعار الشركة وصور المضخات، قاعدة البيانات، ملفات الرفع السحابي (<span className="font-mono text-xs">vercel.json, fly.toml, render.yaml, railway.json, netlify.toml, Dockerfile, Procfile, .gitignore</span>)، وملفات التشغيل التلقائي للويندوز (<span className="font-mono text-xs">.bat</span>).
                </li>
                <li>
                  <strong>إذا تعطل التحميل داخل إطار المتصفح أو الموبايل:</strong> اضغط <strong>"نسخ رابط Complete ZIP"</strong> ثم الصق الرابط في علامة تبويب جديدة في Chrome/Safari أو مدير التحميلات، أو حمّل <strong>"ملف الرفع الثابت (dist.zip)"</strong> الأصغر حجماً للرفع المباشر على Netlify Drop / Vercel.
                </li>
              </ol>
            </div>
          )}

          {activeGuide === 'upload' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <CloudUpload className="w-5 h-5" />
                <h3 className="text-base font-bold">طرق الرفع المجانية على الإنترنت (Hosting) بدون أي تكلفة</h3>
              </div>
              <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-1.5">
                  <p className="font-bold text-blue-800 dark:text-blue-400 flex items-center gap-1.5">
                    <Globe className="w-4 h-4" />
                    1. استضافة كاملة مجانية على Render.com أو Fly.io أو Railway:
                  </p>
                  <p>• ملفات الإعداد جاهزة داخل الـ ZIP: <span className="font-mono">render.yaml</span> و <span className="font-mono">fly.toml</span> و <span className="font-mono">Dockerfile</span> و <span className="font-mono">railway.json</span>.</p>
                  <p>• ارفع مجلد المشروع إلى GitHub مجاناً ← في <strong>dashboard.render.com</strong> اختر New Web Service ← أمر البناء <code className="font-mono bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded">npm install --include=dev && npm run build</code> وأمر التشغيل <code className="font-mono bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded">npx tsx server.ts</code> ← خطة Free.</p>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-1.5">
                  <p className="font-bold text-emerald-700 dark:text-emerald-400">
                    2. نشر الواجهة الثابتة في 10 ثوانٍ على Netlify Drop أو Vercel أو Cloudflare Pages:
                  </p>
                  <p>• اضغط زر <strong>"ملف الرفع الثابت (dist.zip)"</strong> أعلاه وفك الضغط لتحصل على مجلد <span className="font-mono">dist</span> وملفي <span className="font-mono">netlify.toml</span> و <span className="font-mono">vercel.json</span>، ثم اسحبه وأفلته مباشرة في <strong>app.netlify.com/drop</strong>.</p>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-1.5">
                  <p className="font-bold text-amber-700 dark:text-amber-400">
                    3. رابط عالمي فوري من حاسوبك (Cloudflare Quick Tunnel) أو شبكة الواي فاي المحلية:
                  </p>
                  <p>• نفّذ <code className="font-mono bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded" dir="ltr">cloudflared tunnel --url http://localhost:3000</code> لتحصل فوراً على رابط HTTPS يفتح من أي هاتف بالعالم، أو افتح <span className="font-mono font-bold">http://[IP-الحاسوب]:3000</span> على شبكة المحل.</p>
                </div>
              </div>
            </div>
          )}

          {activeGuide === 'features' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-blue-800 dark:text-blue-400">
                <Layers className="w-5 h-5" />
                <h3 className="text-base font-bold">مصنع الأفكار وفيديو الفكرة وخريطة التصدير القوي</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs leading-relaxed">
                {[
                  {
                    t: 'مصنع الأفكار + فيديو 1080p Full HD / 60fps من الفكرة',
                    d: 'أدخل فكرة واحدة فيولد لك بطاقة منتج، بوستر، صورة Flux AI، منشورات فيسبوك وتيك توك وانستقرام وواتساب، وفيديو WebM بدقة 1080p أو 720p و60fps بـ 5 أنظمة ألوان و5 مشاهد قابلة للتعديل مع موسيقى خلفية مدمجة وتعليق صوتي.',
                  },
                  {
                    t: '104 مزود ذكاء اصطناعي + 100 موديل Ollama',
                    d: 'تيار Auto Cascade التلقائي، Gemini 4، Ollama (100 موديل)، GPT-4.1، o4-mini، OpenAI o1، DeepSeek V3/R1، Claude Sonnet، Gemini Thinking، Qwen Coder 32B، Llama 4 Scout، Grok، Perplexity Sonar، Elixpo، Bidara، Mirexa، Wikipedia وWikidata وDuckDuckGo وArXiv RAG.',
                  },
                  {
                    t: '51 مزود تعليق صوتي + 18 محرك صور + 12 قالب مونتاج',
                    d: 'Google عربي، 24 صوت StreamElements (Zeina، Karim، Nadia، Samir، Dina، Laila، Hala، Zainab، Omar، Amira، Youssef، Yasmin، Khaled، Nour...)، 6 أصوات Pollinations، Piper، Coqui، Gemini TTS، ناطق ويندوز، 18 محرك صور و12 نمط استوديو و12 قالب مونتاج.',
                  },
                  {
                    t: '5 حاسبات هندسية + فاحص ذكي للموقع',
                    d: 'حساب الغطاس (TDH)، أمبير 220V/380V والكابل النحاس، تحويل الوحدات، تخمين منظومات الحريق، تسعير الدولار والدينار + زر "تشخيص ذكي للموقع والأعطال" داخل المحادثة.',
                  },
                  {
                    t: 'تصدير رسمي متكامل (PDF + Word + Excel + ZIP + Portable HTML)',
                    d: 'تصدير PDF رسمي عربي بدون تشويه الخطوط، ملفات Microsoft Word (.doc)، دفاتر Excel (.xlsx) من 3 أوراق، حزمة المشروع الكاملة ZIP، ونسخة Portable HTML تفتح أوفلاين على أي جهاز.',
                  },
                  {
                    t: 'نشر تلقائي ثلاثي + محلل أداء المنشور الذكي',
                    d: 'تحليل 6 معايير للمنشور قبل النشر (تقييم من 100، أفضل وقت ببغداد، عناوين Hook بديلة، وتحسين تلقائي بضغطة زر)، مع جدولة ونشر لفيسبوك وتيك توك وانستقرام وتصدير الجدول CSV.',
                  },
                ].map((box, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3">
                    <p className="font-bold text-slate-900 dark:text-slate-100 mb-1">{box.t}</p>
                    <p className="text-slate-600 dark:text-slate-400">{box.d}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeGuide === 'windows' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-blue-800 dark:text-blue-400">
                <Laptop className="w-5 h-5" />
                <h3 className="text-base font-bold">كيف تفتح ملفات المشروع محلياً على جهازك (وحل مشكلة عدم التشغيل)</h3>
              </div>
              <ol className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 list-decimal list-inside">
                <li>
                  <strong>فك الضغط أولاً (الأهم):</strong> لا تفتح ملف <span className="font-mono text-xs">.bat</span> من داخل نافذة الـ ZIP مباشرة! اضغط بالزر الأيمن على <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">JanatAlHareth-Complete-App.zip</code> واختر <strong>استخراج الكل (Extract All)</strong> إلى مجلد واضح مثل <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">D:\JanatAlHareth</code>.
                </li>
                <li>
                  <strong>تثبيت Node.js:</strong> ثبّت <strong>Node.js LTS (إصدار 20 أو 22)</strong> مجاناً من <span className="font-mono text-xs">nodejs.org</span> (اضغط Next ← Next ← Finish، وأعد تشغيل الكمبيوتر إذا لم يتعرف عليه).
                </li>
                <li>
                  <strong>التشغيل التلقائي:</strong> افتح مجلد <span className="font-mono text-xs">JanatAlHareth-App</span> واضغط نقرتين على <strong>setup-and-run-janat-alhareth.bat</strong> (إذا ظهر تحذير أمان ويندوز اضغط More info ثم Run anyway). ستفتح نافذة سوداء وتنتظر حتى يصبح السيرفر جاهزاً ثم تفتح الصفحة تلقائياً على <span className="font-mono text-xs">http://127.0.0.1:3000</span>.
                </li>
                <li>
                  <strong>التشغيل اليدوي البديل (إذا لم يعمل .bat):</strong> افتح المجلد، اضغط Shift + زر أيمن واختر Open PowerShell / Terminal، ثم نفّذ الأمرين: <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded" dir="ltr">npm install --include=dev</code> ثم <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded" dir="ltr">npx tsx server.ts</code> وافتح المتصفح على <span className="font-mono text-xs">http://127.0.0.1:3000</span>.
                </li>
              </ol>
            </div>
          )}

          {activeGuide === 'quotes' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-blue-800 dark:text-blue-400">
                <FileText className="w-5 h-5" />
                <h3 className="text-base font-bold">شرح عروض الأسعار للزبائن وتحويلها إلى مونتاج</h3>
              </div>
              <ol className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 list-decimal list-inside">
                <li>افتح تبويب <strong>عروض الأسعار</strong> وأدخل اسم الزبون والمحافظة والعملة (دينار عراقي أو دولار).</li>
                <li>أضف المضخات والمحركات والغطاسات من الكتالوج مع تحديد الكمية والسعر والخصم وأجور التوصيل.</li>
                <li>اضغط <strong>"صورة واتساب"</strong> لإرساله فوراً، أو <strong>"تحويل إلى مونتاج فيديو"</strong> لصناعة فيديو ترويجي يضم عرض السعر ومواصفات المضخة.</li>
              </ol>
            </div>
          )}

          {activeGuide === 'voice' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <Volume2 className="w-5 h-5" />
                <h3 className="text-base font-bold">شرح مزودي الصوت والصور والبحث الذكي المجاني</h3>
              </div>
              <ol className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 list-decimal list-inside">
                <li>
                  في تبويب <strong>المزودون والبحث</strong> تتوفر <strong>50 منصة ذكاء اصطناعي</strong> (على رأسها <strong>Auto Cascade</strong>، وGPT-4.1، وo4-mini، وOpenAI o1، وClaude Sonnet، وGemini Thinking، وQwen Coder، وLlama 4 Scout، وGrok، وPerplexity Sonar، وDeepSeek R1، وBidara، وMirexa، و<strong>100 موديل Ollama</strong>)، و<strong>51 مزود صوت مجاني</strong> (Google، 24 صوت StreamElements، 6 أصوات Pollinations، Piper، Coqui، Gemini TTS، وناطق الويندوز).
                </li>
                <li>
                  يتوفر أيضاً <strong>مولد الصور الإعلانية بـ 18 محركاً مجانياً و12 نمط استوديو</strong> (بما فيها Flux Schnell وFlux Dev وFlux Krea وKontext وNanoBanana) لصناعة صور دعاية للمضخات ومنظومات الحريق بضغطة زر.
                </li>
                <li>
                  في <strong>البحث الذكي</strong> اختر وضع البحث (شامل / مقارنة مناشئ / حساب بئر وغطاس / ويب حي) ليأتيك الرد الموثق بالمصادر من Wikipedia وWikidata وDuckDuckGo وArXiv.
                </li>
                <li>
                  داخل <strong>مونتاج الفيديو</strong> اختر من <strong>12 قالب حركة</strong> بدقة <strong>1080p Full HD</strong> وسرعة <strong>60fps</strong> وجودة <strong>8Mbps</strong> واضغط <strong>"تعليق صوتي AI"</strong>، أو أنشئ الفيديو مباشرة من تبويب <strong>فكرة ← كلشي</strong> بـ 5 أنظمة ألوان وموسيقى خلفية مدمجة ومشاهد قابلة للتعديل.
                </li>
              </ol>
            </div>
          )}

          {activeGuide === 'facebook' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-blue-800 dark:text-blue-400">
                <BookOpen className="w-5 h-5" />
                <h3 className="text-base font-bold">شرح ربط صفحة فيسبوك للنشر التلقائي</h3>
              </div>
              <ol className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 list-decimal list-inside">
                <li>افتح <strong>developers.facebook.com</strong> وأنشئ تطبيق Business لصفحة شركة جنة الحارث.</li>
                <li>فعّل الصلاحيتين <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1 rounded text-xs">pages_manage_posts</span> و <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1 rounded text-xs">pages_read_engagement</span>.</li>
                <li>انسخ معرف الصفحة (Page ID) ورمز الوصول وأدخلهما في تبويب <strong>النشر التلقائي ← ربط الحسابات</strong>.</li>
              </ol>
            </div>
          )}

          {activeGuide === 'tiktok' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-blue-800 dark:text-blue-400">
                <CheckCircle2 className="w-5 h-5" />
                <h3 className="text-base font-bold">شرح ربط حساب تيك توك للنشر التلقائي</h3>
              </div>
              <ol className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 list-decimal list-inside">
                <li>افتح <strong>developers.tiktok.com</strong> وفعّل <strong>Content Posting API</strong> مع صلاحية <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1 rounded text-xs">video.publish</span>.</li>
                <li>صدّر الفيديو من استوديو المونتاج بمقاس <strong>9:16</strong> ثم اضغط <strong>إرسال للنشر التلقائي</strong>.</li>
              </ol>
            </div>
          )}

          {activeGuide === 'instagram' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-pink-700 dark:text-pink-400">
                <Share2 className="w-5 h-5" />
                <h3 className="text-base font-bold">شرح ربط حساب انستقرام Business للنشر التلقائي (صور + ريلز)</h3>
              </div>
              <ol className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 list-decimal list-inside">
                <li>حوّل حساب انستقرام إلى <strong>حساب أعمال (Professional / Business)</strong> واربطه بصفحة فيسبوك للشركة.</li>
                <li>من <strong>developers.facebook.com</strong> فعّل صلاحيتي <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1 rounded text-xs">instagram_basic</span> و <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1 rounded text-xs">instagram_content_publish</span>.</li>
                <li>أدخل <strong>IG User ID</strong> و<strong>Access Token</strong> في تبويب <strong>النشر التلقائي ← ربط الحسابات</strong>، ثم انشر لفيسبوك وتيك توك وانستقرام بضغطة واحدة.</li>
              </ol>
            </div>
          )}

          {activeGuide === 'ollama' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <Terminal className="w-5 h-5" />
                <h3 className="text-base font-bold">تشغيل Ollama (100 موديل) وLM Studio وJan.ai وGPT4All مجاناً</h3>
              </div>
              <ol className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 list-decimal list-inside">
                <li>ثبّت <strong>Ollama</strong> من <span className="font-mono text-xs">ollama.com</span> وشغّل ملف <strong>install-ollama-models.bat</strong> لتحميل الموديلات العربية والبصرية مجاناً.</li>
                <li>أو استخدم برامج سطح المكتب المجانية مثل <strong>LM Studio</strong> (منفذ 1234) أو <strong>Jan.ai</strong> (منفذ 1337) أو <strong>GPT4All</strong> (منفذ 4891) أو <strong>KoboldCpp</strong> (منفذ 5001) واخترها مباشرة من تبويب المزودون والبحث.</li>
              </ol>
            </div>
          )}
        </div>
      </div>

      {/* Searchable Built-in Capabilities & Enhancements Explorer (+500 items & options) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              مستكشف التطويرات والمزايا الكاملة المدمجة (+520 أداة وخيار وموديل مجاني)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ابحث في كافة المزودات والموديلات والقوالب والحاسبات ووسائل التصدير والرفع والترويج التلقائي المتوفرة داخل المنظومة
            </p>
          </div>
          <input
            type="text"
            value={featureFilter}
            onChange={(e) => setFeatureFilter(e.target.value)}
            placeholder="ابحث عن أي ميزة: ترويج، فيديو، PDF، Excel، Ollama، صوت، فيسبوك..."
            className="w-full sm:w-80 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            { cat: 'ذكاء وموديلات (150+)', items: '104 مزود ذكاء اصطناعي، 100 موديل Ollama (Aya/Qwen/DeepSeek/Llama/Gemma/Falcon/Phi/CodeLlama/Yi/Solar/WizardLM)، التبديل الذكي Auto Cascade، قراءة صور اللوحات Nameplate OCR، البحث الحر عبر Wikipedia/Wikidata/DuckDuckGo/ArXiv، 10 خوادم محلية لسطح المكتب.' },
            { cat: 'فيديو ومونتاج وصوت وصور (90+)', items: 'توليد صورة + صوت + فيديو 1080p Full HD و60fps و8Mbps بضغطة واحدة من الفكرة، 5 ألوان سينمائية لفيديو الفكرة، موسيقى خلفية مدمجة مع الصوت، 12 قالب مونتاج فيديو بالاستوديو، 51 مزود تعليق صوتي مجاني، 18 محرك صور Flux/NanoBanana/GPTImage، 12 خلفية استوديو، 6 قوالب خلفية بيضاء + فرشاة إزالة يدوية.' },
            { cat: 'تصدير واحترافية الملفات (45+)', items: 'تصدير PDF عربي كامل، ملفات Microsoft Word (.doc)، دفاتر Excel من 3 أوراق (.xlsx)، تقارير منتجات وعروض أسعار (.xlsx/.csv)، تصدير جدول المنشورات CSV وخطط الترويج TXT، كتالوج HTML تفاعلي، ملف HTML محمول يعمل بدون نت، أرشفة كاملة Complete ZIP وSource ZIP وDist ZIP، نسخ احتياطي JSON.' },
            { cat: 'حاسبات وهندسة المبيعات (45+)', items: 'حاسبة الغطاس والرفع الديناميكي (TDH)، حاسبة الأمبير والكابل النحاسي والقاطع، محول الوحدات (HP/kW/Bar/m/PSI/m3h/GPM/DN)، حاسبة منظومات الحريق UL/FM، حاسبة التسعير ($ و د.ع)، منشئ عروض الأسعار والفواتير الرسمية وواتساب.' },
            { cat: 'النشر والترويج التلقائي وتحليل الأداء (75+)', items: 'محرك الترويج التلقائي الذكي لكل محافظات العراق مع حساب الوصول والرسائل وجدولة التكرار كل 24/48/72 ساعة، محلل أداء المنشور من 100 نقطة مع تحسين تلقائي وعناوين Hook بديلة، نشر وجدولة تلقائية للفيسبوك وتيك توك وانستقرام Business، مصنع الأفكار المتكامل، المطور والمصلح الذكي للحملات.' },
            { cat: 'الرفع المجاني والفحص الشامل (125+)', items: 'ملفات Vercel وRender وFly.io وRailway وNetlify Drop وDocker وProcfile، ملفات تشغيل ويندوز الفورية (.bat)، فاحص الخوادم والذاكرة والقاعدة، زر الإصلاح التلقائي، بث Cloudflare Tunnel، دعم الجوال والكمبيوتر، واجهة ثنائية اللغة (عربي/إنجليزي) وليلي/نهاري.' },
          ]
            .filter(
              (box) =>
                !featureFilter.trim() ||
                box.cat.toLowerCase().includes(featureFilter.toLowerCase()) ||
                box.items.toLowerCase().includes(featureFilter.toLowerCase()),
            )
            .map((box) => (
              <div key={box.cat} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 space-y-1.5">
                <p className="font-bold text-blue-800 dark:text-blue-400">{box.cat}</p>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{box.items}</p>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
