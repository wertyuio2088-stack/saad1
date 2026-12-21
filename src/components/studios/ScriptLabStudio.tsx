import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  Mic,
  PenTool,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { AIProvider, ProductItem } from '../../types.ts';

interface ScriptLabProps {
  aiProvider: AIProvider;
  ollamaUrl: string;
  ollamaModel: string;
  lmStudioUrl: string;
  pollinationsModel: string;
  selectedProduct: ProductItem | undefined;
  onSendToAudio: (scriptText: string) => void;
  isEn: boolean;
}

interface SavedScript {
  id: string;
  title: string;
  mode: string;
  content: string;
  createdAt: string;
}

const STORAGE_KEY = 'nexus_titan_scripts_v1';

const SCRIPT_MODES = [
  { id: 'ad', ar: 'إعلان فيديو قصير (Reels/TikTok)', en: 'Short Video Ad' },
  { id: 'story', ar: 'قصة تسويقية', en: 'Brand Story' },
  { id: 'dialogue', ar: 'حوار بين بائع وزبون', en: 'Dialogue Script' },
  { id: 'scenes', ar: 'تقسيم مشاهد (Storyboard)', en: 'Scene Breakdown' },
  { id: 'hooks', ar: '10 عناوين خطّافة (Hooks)', en: '10 Viral Hooks' },
];

export const ScriptLabStudio: React.FC<ScriptLabProps> = ({
  aiProvider,
  ollamaUrl,
  ollamaModel,
  lmStudioUrl,
  pollinationsModel,
  selectedProduct,
  onSendToAudio,
  isEn,
}) => {
  const [mode, setMode] = useState('ad');
  const [topic, setTopic] = useState(selectedProduct?.name || '');
  const [duration, setDuration] = useState('30');
  const [dialect, setDialect] = useState<'iraqi' | 'msa' | 'en'>('iraqi');
  const [output, setOutput] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [drafts, setDrafts] = useState<SavedScript[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
    } catch {
      // ignore quota
    }
  }, [drafts]);

  const handleGenerate = async () => {
    if (!topic.trim()) {
      setErrorMsg(isEn ? 'Enter a topic or product name.' : 'اكتب موضوع السيناريو أو اسم المنتج.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    const modeLabel = SCRIPT_MODES.find((m) => m.id === mode)?.ar || mode;
    const dialectInstruction =
      dialect === 'iraqi'
        ? 'اكتب باللهجة العراقية التجارية الواضحة والاحترافية.'
        : dialect === 'msa'
          ? 'اكتب باللغة العربية الفصحى الجذابة.'
          : 'Write in clear, persuasive English.';
    const prompt = `أنت كاتب سيناريوهات إعلانية محترف.\nالمهمة: ${modeLabel}\nالموضوع/المنتج: ${topic.trim()}\nالمدة المستهدفة: ${duration} ثانية\nالأسلوب: ${dialectInstruction}\n${selectedProduct ? `مواصفات مساعدة: ${selectedProduct.powerHp} · ${selectedProduct.maxHeadM} · ${selectedProduct.origin}` : ''}\nقدّم نصاً منظماً وعملياً جاهزاً للتصوير أو التعليق الصوتي مباشرة.`;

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
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      const data = await res.json();
      const reply = data.reply || data.content || data.text || '';
      if (!res.ok || !reply) {
        throw new Error(data.error || 'تعذر الاتصال بمحرك الذكاء حالياً.');
      }
      setOutput(reply);
      setDrafts((prev) => [
        {
          id: `scr_${Date.now()}`,
          title: topic.trim().slice(0, 48),
          mode,
          content: reply,
          createdAt: new Date().toLocaleDateString(),
        },
        ...prev.slice(0, 19),
      ]);
    } catch (e: any) {
      setErrorMsg(e?.message || 'حدث خطأ أثناء توليد السيناريو.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = () => {
    if (!output) return;
    navigator.clipboard?.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (!output) return;
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-script-${Date.now()}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left: Script Parameters */}
      <div className="xl:col-span-4 studio-card p-4 space-y-3.5 h-fit">
        <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
          <PenTool className="h-4 w-4 text-violet-400" />
          <span>{isEn ? 'Script Setup' : 'إعداد السيناريو'}</span>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-500 dark:text-slate-400">{isEn ? 'Format' : 'نوع النص'}</span>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white"
          >
            {SCRIPT_MODES.map((m) => (
              <option key={m.id} value={m.id}>{isEn ? m.en : m.ar}</option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-500 dark:text-slate-400">{isEn ? 'Product / Topic' : 'المنتج أو الفكرة'}</span>
          <textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            rows={3}
            placeholder={isEn ? 'Describe your product or ad angle...' : 'اكتب اسم المضخة أو فكرة الإعلان...'}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] p-2.5 text-xs text-slate-900 dark:text-white resize-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">{isEn ? 'Duration (s)' : 'المدة (ثانية)'}</span>
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="15">15s</option>
              <option value="30">30s</option>
              <option value="45">45s</option>
              <option value="60">60s</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">{isEn ? 'Dialect' : 'اللهجة'}</span>
            <select
              value={dialect}
              onChange={(e) => setDialect(e.target.value as any)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="iraqi">عراقي تجاري</option>
              <option value="msa">عربي فصحى</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={busy}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl titan-btn-primary py-2.5 text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
          {isEn ? 'Generate Script' : 'كتابة السيناريو بالذكاء'}
        </button>

        {errorMsg && <p className="text-xs font-semibold text-rose-400">{errorMsg}</p>}
      </div>

      {/* Center: Script Editor */}
      <div className="xl:col-span-5 studio-card p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            {isEn ? 'Script Editor' : 'محرر السيناريو'}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!output}
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500/40 disabled:opacity-40 cursor-pointer"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
              {copied ? (isEn ? 'Copied' : 'تم النسخ') : (isEn ? 'Copy' : 'نسخ')}
            </button>
            <button
              type="button"
              disabled={!output}
              onClick={handleDownload}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500/40 disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-3 w-3" />
              .TXT
            </button>
            <button
              type="button"
              disabled={!output}
              onClick={() => onSendToAudio(output)}
              className="inline-flex items-center gap-1 rounded-lg bg-cyan-600/20 border border-cyan-500/35 px-2.5 py-1 text-[11px] font-bold text-cyan-600 dark:text-cyan-300 hover:bg-cyan-600/30 disabled:opacity-40 cursor-pointer"
            >
              <Mic className="h-3 w-3" />
              {isEn ? 'Send to Audio' : 'للصوت'}
            </button>
          </div>
        </div>

        <textarea
          value={output}
          onChange={(e) => setOutput(e.target.value)}
          rows={15}
          placeholder={
            isEn
              ? 'Your generated script will appear here — edit freely and send to Audio Lab.'
              : 'سيظهر السيناريو المكتوب هنا... يمكنك تعديله بحرية ثم إرساله مباشرة لاستوديو الصوت.'
          }
          className="flex-1 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080a10] p-3.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 outline-none resize-none"
        />
      </div>

      {/* Right: Saved Drafts */}
      <div className="xl:col-span-3 studio-card p-4 space-y-3 flex flex-col">
        <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
          {isEn ? `Saved Drafts (${drafts.length})` : `المسودات المحفوظة (${drafts.length})`}
        </div>
        <div className="flex-1 max-h-[420px] overflow-y-auto space-y-1.5">
          {drafts.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              {isEn ? 'Generated scripts are saved here automatically.' : 'تُحفظ السيناريوهات المولّدة هنا تلقائياً.'}
            </p>
          ) : (
            drafts.map((d) => (
              <div
                key={d.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0e111a] p-2.5"
              >
                <button
                  type="button"
                  onClick={() => setOutput(d.content)}
                  className="min-w-0 flex-1 text-start cursor-pointer"
                >
                  <div className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">{d.title}</div>
                  <div className="text-[10.5px] text-slate-400">{d.createdAt}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setDrafts((prev) => prev.filter((x) => x.id !== d.id))}
                  aria-label="Delete draft"
                  className="text-slate-400 hover:text-rose-400 p-1 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
