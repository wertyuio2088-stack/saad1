import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clapperboard,
  Copy,
  Download,
  ExternalLink,
  FileAudio,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ProductItem } from '../types.ts';

interface MediaAsset {
  filename: string;
  url: string;
  kind: 'image' | 'svg' | 'audio' | 'video';
  sizeBytes: number;
  updatedAt: string;
  source: 'media';
}

interface AssetLibraryTabProps {
  products: ProductItem[];
  onGoVideoStudio: (product?: ProductItem) => void;
  onGoMontage: () => void;
}

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const KIND_META: Record<MediaAsset['kind'], { label: string; badgeCls: string }> = {
  image: { label: 'صورة', badgeCls: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30' },
  svg: { label: 'بطاقة تصميم', badgeCls: 'bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/30' },
  audio: { label: 'تعليق صوتي', badgeCls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  video: { label: 'فيديو', badgeCls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
};

export const AssetLibraryTab: React.FC<AssetLibraryTabProps> = ({
  products,
  onGoVideoStudio,
  onGoMontage,
}) => {
  const [files, setFiles] = useState<MediaAsset[]>([]);
  const [totalBytes, setTotalBytes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | MediaAsset['kind']>('all');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [deletingName, setDeletingName] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<MediaAsset | null>(null);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/media/list');
      if (!res.ok) throw new Error('تعذر جلب قائمة الوسائط من الخادم');
      const data = await res.json();
      setFiles(Array.isArray(data.files) ? data.files : []);
      setTotalBytes(Number(data.totalBytes) || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  const counts = useMemo(() => {
    return {
      all: files.length,
      image: files.filter((f) => f.kind === 'image').length,
      svg: files.filter((f) => f.kind === 'svg').length,
      audio: files.filter((f) => f.kind === 'audio').length,
      video: files.filter((f) => f.kind === 'video').length,
    };
  }, [files]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((f) => {
      if (filterKind !== 'all' && f.kind !== filterKind) return false;
      if (!q) return true;
      return f.filename.toLowerCase().includes(q);
    });
  }, [files, query, filterKind]);

  const handleCopy = async (url: string) => {
    try {
      const full = `${window.location.origin}${url}`;
      await navigator.clipboard.writeText(full);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl((cur) => (cur === url ? null : cur)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDelete = async (filename: string) => {
    if (!window.confirm(`حذف الملف "${filename}" نهائياً من مجلد الوسائط؟`)) return;
    setDeletingName(filename);
    try {
      const res = await fetch(`/api/media/${encodeURIComponent(filename)}`, { method: 'DELETE' });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.error || 'تعذر حذف الملف');
      } else {
        setFiles((prev) => {
          const next = prev.filter((f) => f.filename !== filename);
          setTotalBytes(next.reduce((s, f) => s + f.sizeBytes, 0));
          return next;
        });
        if (previewItem?.filename === filename) setPreviewItem(null);
      }
    } finally {
      setDeletingName(null);
    }
  };

  const productImagesCount = products.filter((p) => p.imageUrl || p.processedImageUrl).length;

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <section className="studio-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-sky-500" />
            مكتبة الوسائط والأصول الإبداعية
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            كل الملفات الفعلية المولّدة والمحفوظة داخل مجلد الوسائط ({files.length} ملف · {formatBytes(totalBytes)}) بالإضافة إلى صور {productImagesCount} منتج في الكتالوج.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onGoVideoStudio()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Clapperboard className="w-3.5 h-3.5" /> إنتاج فيديو جديد
          </button>
          <button
            type="button"
            onClick={onGoMontage}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-sky-400/50 cursor-pointer"
          >
            <Film className="w-3.5 h-3.5 text-amber-500" /> فتح المونتاج
          </button>
          <button
            type="button"
            onClick={loadAssets}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> تحديث
          </button>
        </div>
      </section>

      {/* Search & Filter */}
      <div className="studio-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            { id: 'all', label: `الكل (${counts.all})` },
            { id: 'image', label: `صور (${counts.image})` },
            { id: 'svg', label: `تصاميم (${counts.svg})` },
            { id: 'audio', label: `صوتيات (${counts.audio})` },
            { id: 'video', label: `فيديو (${counts.video})` },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id)}
              className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold cursor-pointer transition-colors ${
                filterKind === tab.id
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative min-w-[220px] flex-1 sm:flex-initial">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث باسم الملف..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 ps-8 pe-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Assets Grid */}
      {loading ? (
        <div className="studio-card p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-sky-500" /> جاري قراءة الملفات الفعلية...
        </div>
      ) : filtered.length === 0 ? (
        <div className="studio-card p-10 text-center space-y-2">
          <Sparkles className="w-6 h-6 text-slate-400 mx-auto" />
          <p className="text-xs font-bold text-slate-700 dark:text-slate-300">لا توجد ملفات مطابقة لهذا الفلتر.</p>
          <p className="text-[11px] text-slate-500">ولّد صورة أو تعليقاً صوتياً أو فيديو من الاستوديو ليظهر هنا مباشرة.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((item) => {
            const meta = KIND_META[item.kind];
            return (
              <div key={item.filename} className="studio-card overflow-hidden flex flex-col">
                <div className="relative h-40 bg-slate-100 dark:bg-slate-950/90 flex items-center justify-center overflow-hidden">
                  {item.kind === 'image' || item.kind === 'svg' ? (
                    <img
                      src={item.url}
                      alt={item.filename}
                      onClick={() => setPreviewItem(item)}
                      className="h-full w-full object-contain p-2 cursor-pointer transition-transform hover:scale-105"
                      loading="lazy"
                    />
                  ) : item.kind === 'video' ? (
                    <video src={item.url} controls className="h-full w-full object-contain bg-black" />
                  ) : (
                    <div className="w-full px-4 flex flex-col items-center gap-2.5">
                      <FileAudio className="w-8 h-8 text-amber-500" />
                      <audio src={item.url} controls className="w-full h-8" />
                    </div>
                  )}
                  <span className={`absolute top-2 start-2 rounded-md border px-2 py-0.5 text-[10px] font-bold backdrop-blur-sm ${meta.badgeCls}`}>
                    {meta.label}
                  </span>
                </div>

                <div className="p-3 space-y-2 flex-1 flex flex-col">
                  <div className="text-[11px] font-mono font-semibold text-slate-800 dark:text-slate-100 truncate" dir="ltr" title={item.filename}>
                    {item.filename}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>{formatBytes(item.sizeBytes)}</span>
                    <span>{new Date(item.updatedAt).toLocaleDateString('ar-IQ')}</span>
                  </div>

                  <div className="mt-auto pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopy(item.url)}
                        title="نسخ الرابط"
                        className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:border-sky-400/60 hover:text-sky-500 cursor-pointer"
                      >
                        {copiedUrl === item.url ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <a
                        href={item.url}
                        download={item.filename}
                        title="تحميل الملف"
                        className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:border-sky-400/60 hover:text-sky-500"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        title="فتح بعلامة تبويب جديدة"
                        className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:border-sky-400/60 hover:text-sky-500"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                    <button
                      type="button"
                      disabled={deletingName === item.filename}
                      onClick={() => handleDelete(item.filename)}
                      title="حذف الملف"
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                    >
                      {deletingName === item.filename ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Catalog Product Visuals Reference */}
      {products.length > 0 && (
        <section className="studio-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-sky-500" />
              صور وفيديوهات المنتجات المرتبطة بالكتالوج ({products.length})
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {products.map((p) => {
              const img = p.processedImageUrl || p.imageUrl;
              return (
                <div key={p.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 p-2.5 space-y-2">
                  <div className="h-24 rounded-lg bg-white dark:bg-slate-950 overflow-hidden flex items-center justify-center">
                    {img ? (
                      <img src={img} alt={p.name} className="h-full w-full object-contain p-1" loading="lazy" />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                  <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">{p.name}</div>
                  <button
                    type="button"
                    onClick={() => onGoVideoStudio(p)}
                    className="w-full rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 py-1 text-[10px] font-bold text-sky-700 dark:text-sky-300 cursor-pointer"
                  >
                    استعمال بالفيديو
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Lightbox Preview */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="max-w-3xl w-full studio-card p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono font-bold text-slate-900 dark:text-white truncate" dir="ltr">
                {previewItem.filename}
              </span>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
            <div className="rounded-xl bg-slate-950 p-3 flex items-center justify-center max-h-[70vh] overflow-auto">
              <img src={previewItem.url} alt={previewItem.filename} className="max-h-[65vh] w-auto object-contain rounded" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
