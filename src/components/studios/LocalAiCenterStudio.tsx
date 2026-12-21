import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Cpu, HardDrive, RefreshCw, Terminal } from 'lucide-react';
import type { NavTabId } from '../../data/siteHelp.ts';

interface LocalModel {
  name: string;
  sizeMb?: number;
}

interface LocalEngine {
  id: string;
  name: string;
  url: string;
  running: boolean;
  models: LocalModel[];
  recommendedFor8Gb: string[];
  installCmd: string;
}

interface LocalAiStatus {
  checkedAt: string;
  engines: LocalEngine[];
  totalMemMb: number;
  freeMemMb: number;
}

interface LocalAiCenterProps {
  isEn: boolean;
  onNavigate?: (tab: NavTabId) => void;
}

export const LocalAiCenterStudio: React.FC<LocalAiCenterProps> = ({ isEn, onNavigate }) => {
  const [status, setStatus] = useState<LocalAiStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState('');
  const [err, setErr] = useState('');

  const scanLocal = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await fetch('/api/omega/local-ai/status');
      if (!res.ok) throw new Error('Failed to probe local AI engines');
      setStatus(await res.json());
    } catch (e: any) {
      setErr(e?.message || (isEn ? 'Could not check local engines.' : 'تعذر فحص المحركات المحلية.'));
    } finally {
      setLoading(false);
    }
  }, [isEn]);

  useEffect(() => {
    scanLocal();
  }, [scanLocal]);

  const copyCmd = (id: string, cmd: string) => {
    navigator.clipboard?.writeText(cmd);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? '' : prev)), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="studio-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              {isEn ? 'Local AI Engine Center' : 'مركز الذكاء الاصطناعي المحلي (Offline)'}
            </div>
            <div className="text-xs text-slate-500">
              {status
                ? `${isEn ? 'Host RAM' : 'ذاكرة الجهاز'}: ${status.freeMemMb} MB ${isEn ? 'free' : 'متاح'} / ${status.totalMemMb} MB · ${new Date(status.checkedAt).toLocaleTimeString()}`
                : isEn ? 'Probing localhost ports 11434, 1234, 8188...' : 'جاري فحص المنافذ المحلية 11434 و1234 و8188...'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('ai')}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500/50 cursor-pointer"
            >
              {isEn ? 'AI Providers' : 'إعدادات المزودين'}
            </button>
          )}
          <button
            type="button"
            onClick={scanLocal}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl titan-btn-primary px-3.5 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {isEn ? 'Rescan Localhost' : 'إعادة الفحص'}
          </button>
        </div>
      </div>

      {err && <p className="text-xs font-semibold text-rose-400">{err}</p>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {(status?.engines || []).map((eng) => (
          <div key={eng.id} className="studio-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-extrabold text-slate-900 dark:text-white">{eng.name}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                    eng.running
                      ? 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  {eng.running ? (isEn ? 'RUNNING' : 'يعمل الآن') : (isEn ? 'OFFLINE' : 'غير مشغّل')}
                </span>
              </div>

              <div className="font-mono text-[11px] text-cyan-600 dark:text-cyan-400">{eng.url}</div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-500">
                  {isEn ? `Detected Models (${eng.models.length})` : `النماذج المكتشفة (${eng.models.length})`}
                </div>
                {eng.models.length === 0 ? (
                  <p className="text-xs text-slate-500 rounded-lg border border-dashed border-slate-300 dark:border-slate-800 p-2.5">
                    {eng.running
                      ? (isEn ? 'Engine running, no models listed.' : 'المحرك يعمل لكن لا توجد نماذج مسحوبة بعد.')
                      : (isEn ? 'Install & launch locally to detect models.' : 'شغّل المحرك محلياً على جهازك لاكتشاف النماذج تلقائياً.')}
                  </p>
                ) : (
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {eng.models.map((m) => (
                      <div key={m.name} className="flex items-center justify-between rounded-lg bg-slate-100 dark:bg-[#080a10] px-2.5 py-1.5 text-[11px] font-mono">
                        <span className="truncate text-slate-800 dark:text-slate-200">{m.name}</span>
                        {m.sizeMb ? <span className="text-slate-400 shrink-0 tabular-nums">{m.sizeMb} MB</span> : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-500">
                  {isEn ? 'Recommended for 8GB RAM' : 'نماذج موصى بها لذاكرة 8GB RAM'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {eng.recommendedFor8Gb.map((name) => (
                    <span
                      key={name}
                      className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#10131d] px-2 py-0.5 font-mono text-[10.5px] text-slate-600 dark:text-slate-300"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080a10] p-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Terminal className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="truncate font-mono text-[10.5px] text-slate-700 dark:text-slate-300">{eng.installCmd}</span>
              </div>
              <button
                type="button"
                onClick={() => copyCmd(eng.id, eng.installCmd)}
                className="text-slate-400 hover:text-cyan-400 shrink-0 cursor-pointer"
                title={isEn ? 'Copy command' : 'نسخ الأمر'}
              >
                {copiedId === eng.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Sequential Mode Advice */}
      <div className="studio-card p-5 flex items-start gap-3">
        <HardDrive className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <div className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
            {isEn ? 'Sequential 8GB RAM Mode' : 'إرشادات التشغيل المتسلسل للأجهزة المتوسطة (8GB RAM)'}
          </div>
          <p>
            {isEn
              ? 'Run only one local model at a time (e.g., Ollama for scripts OR ComfyUI in --lowvram mode for images). This center probes localhost honestly and never pretends an offline engine is running.'
              : 'شغّل محركاً محلياً واحداً فقط في كل مرة (مثلاً Ollama لكتابة النصوص أو ComfyUI بخيار --lowvram لتوليد الصور). هذا المركز يفحص المنافذ المحلية فعلياً ولا يعرض أي حالة متصلة وهمية.'}
          </p>
        </div>
      </div>
    </div>
  );
};
