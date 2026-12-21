import React, { useState } from 'react';
import { ExternalLink, Loader2, PenTool, Search, Sparkles } from 'lucide-react';
import type { AIProvider } from '../../types.ts';

interface ResearchSource {
  source: string;
  title: string;
  snippet: string;
  url: string;
  fetchedAt: string;
}

interface ResearchCenterProps {
  aiProvider: AIProvider;
  ollamaUrl: string;
  ollamaModel: string;
  lmStudioUrl: string;
  pollinationsModel: string;
  onSendToScript: (text: string) => void;
  isEn: boolean;
}

export const ResearchCenterStudio: React.FC<ResearchCenterProps> = ({
  aiProvider,
  ollamaUrl,
  ollamaModel,
  lmStudioUrl,
  pollinationsModel,
  onSendToScript,
  isEn,
}) => {
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState<'ar' | 'en'>(isEn ? 'en' : 'ar');
  const [loading, setLoading] = useState(false);
  const [sources, setSources] = useState<ResearchSource[]>([]);
  const [note, setNote] = useState('');
  const [summary, setSummary] = useState('');
  const [sumLoading, setSumLoading] = useState(false);
  const [err, setErr] = useState('');

  const runSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setErr('');
    setNote('');
    setSummary('');
    try {
      const res = await fetch('/api/omega/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query.trim(), lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل البحث');
      setSources(data.sources || []);
      if (data.note) setNote(data.note);
    } catch (e: any) {
      setErr(e?.message || 'تعذر الاتصال بمصادر البحث.');
    } finally {
      setLoading(false);
    }
  };

  const summarizeSources = async (format: 'report' | 'ad' | 'script') => {
    if (sources.length === 0) return;
    setSumLoading(true);
    setErr('');
    const context = sources.map((s, i) => `[${i + 1}] ${s.source} — ${s.title}\n${s.snippet}\n${s.url}`).join('\n\n');
    const goal =
      format === 'ad'
        ? 'حوّل هذه المصادر إلى أفكار إعلان تجاري مقنع مع 3 عناوين خطافة.'
        : format === 'script'
          ? 'حوّل هذه المصادر إلى سيناريو فيديو تعريفي مدته 45 ثانية.'
          : 'لخّص هذه المصادر الحقيقية في تقرير منظم مع الإشارة لأرقام المصادر [1]، [2] دون اختلاق أي معلومة.';

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: aiProvider,
          ollamaUrl,
          ollamaModel,
          lmStudioUrl,
          pollinationsModel,
          messages: [{ role: 'user', content: `${goal}\n\nالمصادر:\n${context}` }],
        }),
      });
      const data = await res.json();
      const reply = data.reply || data.content || data.text;
      if (!res.ok || !reply) throw new Error(data.error || 'تعذر التلخيص حالياً.');
      setSummary(reply);
    } catch (e: any) {
      setErr(e?.message || 'تعذر الاتصال بمحرك التلخيص.');
    } finally {
      setSumLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="studio-card p-4 flex flex-wrap items-center gap-2.5">
        <Search className="h-4 w-4 text-cyan-400 shrink-0" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && runSearch()}
          placeholder={
            isEn
              ? 'Search verified sources (Wikipedia, DuckDuckGo, ArXiv)...'
              : 'ابحث في مصادر حقيقية موثقة (مثل: مضخة غاطسة، محرك كهربائي، نظام إطفاء حريق)...'
          }
          className="flex-1 min-w-[220px] bg-transparent text-sm text-slate-900 dark:text-white outline-none"
        />
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value as 'ar' | 'en')}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
        >
          <option value="ar">العربية</option>
          <option value="en">English</option>
        </select>
        <button
          type="button"
          disabled={loading || !query.trim()}
          onClick={runSearch}
          className="inline-flex items-center gap-1.5 rounded-xl titan-btn-primary px-4 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {isEn ? 'Search Live' : 'بحث حقيقي'}
        </button>
      </div>

      {err && <p className="text-xs font-semibold text-rose-400">{err}</p>}
      {note && <p className="text-xs text-amber-400">{note}</p>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Live Sources */}
        <div className="xl:col-span-6 space-y-2.5">
          <div className="text-xs font-bold text-slate-500">
            {isEn ? `Verified Sources (${sources.length})` : `المصادر الحقيقية المسترجعة (${sources.length})`}
          </div>
          {sources.length === 0 ? (
            <div className="studio-card p-8 text-center text-xs text-slate-500">
              {isEn
                ? 'Run a live search to retrieve real URLs from Wikipedia, DuckDuckGo, and ArXiv.'
                : 'ابدأ بحثاً حقيقياً لجلب روابط ومقتطفات موثقة من Wikipedia وDuckDuckGo وArXiv.'}
            </div>
          ) : (
            sources.map((s, idx) => (
              <div key={`${s.url}-${idx}`} className="studio-card p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="font-semibold text-cyan-400">[{idx + 1}] {s.source}</span>
                  <span className="font-mono tabular-nums">{new Date(s.fetchedAt).toLocaleTimeString()}</span>
                </div>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-bold text-sm text-slate-900 dark:text-white hover:text-blue-400"
                >
                  <span>{s.title}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
                {s.snippet && <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{s.snippet}</p>}
              </div>
            ))
          )}
        </div>

        {/* AI Transformation Panel */}
        <div className="xl:col-span-6 studio-card p-4 space-y-3 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {isEn ? 'Transform Sources with AI' : 'تحويل المصادر بالذكاء'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={sources.length === 0 || sumLoading}
                onClick={() => summarizeSources('report')}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-500/15 border border-blue-500/30 px-2.5 py-1 text-[11px] font-bold text-blue-600 dark:text-blue-300 disabled:opacity-40 cursor-pointer"
              >
                <Sparkles className="h-3 w-3" />
                {isEn ? 'Report' : 'تقرير'}
              </button>
              <button
                type="button"
                disabled={sources.length === 0 || sumLoading}
                onClick={() => summarizeSources('script')}
                className="rounded-lg bg-violet-500/15 border border-violet-500/30 px-2.5 py-1 text-[11px] font-bold text-violet-600 dark:text-violet-300 disabled:opacity-40 cursor-pointer"
              >
                {isEn ? 'Video Script' : 'سيناريو'}
              </button>
              <button
                type="button"
                disabled={sources.length === 0 || sumLoading}
                onClick={() => summarizeSources('ad')}
                className="rounded-lg bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-[11px] font-bold text-amber-600 dark:text-amber-300 disabled:opacity-40 cursor-pointer"
              >
                {isEn ? 'Ad Concept' : 'إعلان'}
              </button>
            </div>
          </div>

          <textarea
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={14}
            placeholder={
              sumLoading
                ? (isEn ? 'Synthesizing real sources...' : 'جاري التلخيص من المصادر الحقيقية...')
                : (isEn ? 'Select Report, Video Script, or Ad Concept above.' : 'اضغط «تقرير» أو «سيناريو» أو «إعلان» لتلخيص المصادر الحقيقية هنا.')
            }
            className="flex-1 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080a10] p-3 text-xs leading-relaxed text-slate-900 dark:text-slate-100 outline-none resize-none"
          />

          <button
            type="button"
            disabled={!summary.trim()}
            onClick={() => onSendToScript(summary)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-cyan-500/50 disabled:opacity-40 cursor-pointer"
          >
            <PenTool className="h-3.5 w-3.5 text-cyan-400" />
            {isEn ? 'Send Result to Audio / Script' : 'إرسال النتيجة لاستوديو الصوت والسيناريو'}
          </button>
        </div>
      </div>
    </div>
  );
};
