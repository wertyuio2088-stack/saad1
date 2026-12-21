import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, HeartPulse, Loader2, MessageCircleQuestion, Send, Sparkles, Wrench, X } from 'lucide-react';
import { getTabInfo, offlineHelperAnswer, type NavTabId } from '../data/siteHelp.ts';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
  go?: NavTabId;
  meta?: string;
  fixes?: Array<{ id: string; label: string }>;
}

interface Props {
  currentTab: string;
  onNavigate: (tab: NavTabId) => void;
}

const SUGGESTIONS = [
  'شلون أضيف منتج بصورة ومواصفات؟',
  'شلون أسوي فيديو عرض بخصم؟',
  'شلون أضيف أكثر من مفتاح لمزود؟',
  'البرنامج بطيء، شنو أسوي؟',
];

export const SiteHelper: React.FC<Props> = ({ currentTab, onNavigate }) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      role: 'assistant',
      content: 'هلا! أني مساعد البرنامج (مجاني). اسألني شلون تستعمل أي تبويب، أو اختر سؤال من تحت.',
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, open, busy]);

  const runCheck = async () => {
    if (busy) return;
    setMsgs((p) => [...p, { role: 'user', content: 'افحص النظام وأصلح اللي يحتاج' }]);
    setBusy(true);
    try {
      const res = await fetch('/api/doctor');
      const j = await res.json();
      const checks: Array<{ title: string; status: string; detail: string; fixId?: string; fixLabel?: string }> = j.checks || [];
      const bad = checks.filter((c) => c.status !== 'ok');
      if (bad.length === 0) {
        setMsgs((p) => [...p, { role: 'assistant', content: `فحصت النظام (${j.score}/100) وكل شي سليم ✅`, meta: 'المشخّص الذكي' }]);
      } else {
        const text = `فحصت النظام (${j.score}/100) ولقيت ${bad.length} ملاحظة:\n` + bad.map((c, i) => `${i + 1}. ${c.title}: ${c.detail}`).join('\n');
        const fixes = bad.filter((c) => c.fixId).map((c) => ({ id: c.fixId!, label: c.fixLabel || 'إصلاح' }));
        setMsgs((p) => [...p, { role: 'assistant', content: text, go: 'doctor', fixes, meta: 'المشخّص الذكي' }]);
      }
    } catch {
      setMsgs((p) => [...p, { role: 'assistant', content: 'تعذر الاتصال بالخادم لإجراء الفحص.' }]);
    } finally {
      setBusy(false);
    }
  };

  const applyFix = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/doctor/fix', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      const j = await res.json();
      setMsgs((p) => [...p, { role: 'assistant', content: j.message || (j.ok ? 'تم الإصلاح ✅' : 'فشل الإصلاح'), meta: 'المشخّص الذكي' }]);
    } catch {
      setMsgs((p) => [...p, { role: 'assistant', content: 'تعذر الاتصال بالخادم.' }]);
    } finally {
      setBusy(false);
    }
  };

  const ask = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setInput('');
    const history = msgs.filter((m) => m.role === 'user' || m.content).slice(-6).map((m) => ({ role: m.role, content: m.content }));
    setMsgs((p) => [...p, { role: 'user', content: q }]);
    setBusy(true);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 45000);
      const res = await fetch('/api/ai/site-helper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q, tab: currentTab, history }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      const j = await res.json();
      if (j.ok && j.reply) {
        setMsgs((p) => [...p, { role: 'assistant', content: j.reply, go: j.go, meta: j.providerUsed }]);
      } else {
        const off = offlineHelperAnswer(q);
        setMsgs((p) => [...p, { role: 'assistant', content: off.reply, go: off.go, meta: 'جواب مدمج (بدون إنترنت)' }]);
      }
    } catch {
      const off = offlineHelperAnswer(q);
      setMsgs((p) => [...p, { role: 'assistant', content: off.reply, go: off.go, meta: 'جواب مدمج (بدون إنترنت)' }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="مساعد الاستوديو"
          className="fixed bottom-20 lg:bottom-6 end-4 z-50 inline-flex items-center gap-2 rounded-2xl border border-sky-400/35 bg-[#0D1526]/95 px-4 py-3 text-xs font-extrabold text-white shadow-2xl backdrop-blur-xl hover:border-sky-400 hover:bg-[#111D35] active:scale-[0.97] transition-all cursor-pointer"
        >
          <MessageCircleQuestion className="w-5 h-5 text-sky-400" />
          <span className="hidden sm:inline">مساعد الاستوديو</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-20 lg:bottom-6 end-4 z-50 flex w-[min(390px,calc(100vw-2rem))] max-h-[min(570px,76vh)] flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white/95 dark:bg-[#0B1221]/95 backdrop-blur-xl shadow-2xl">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 bg-slate-900 dark:bg-[#0F172A] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5 text-sm font-extrabold">
              <Sparkles className="w-4 h-4 text-sky-400" />
              <span>مساعد الاستوديو</span>
              <span className="text-[11px] font-medium text-sky-300">بدون مفتاح</span>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="إغلاق" className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-[13px] leading-relaxed bg-slate-50/70 dark:bg-[#070B14]/60">
            {msgs.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'flex justify-start' : 'flex justify-end'}>
                <div
                  className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 ${
                    m.role === 'user'
                      ? 'bg-sky-500 text-slate-950 font-semibold rounded-ss-sm'
                      : 'bg-white dark:bg-[#111B30] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700/80 rounded-se-sm'
                  }`}
                >
                  {m.content}
                  {m.go && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(m.go!);
                        setOpen(false);
                      }}
                      className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      افتح «{getTabInfo(m.go)?.ar}» <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {m.fixes?.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      disabled={busy}
                      onClick={() => applyFix(f.id)}
                      className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer disabled:opacity-60"
                    >
                      <Wrench className="w-3.5 h-3.5" /> {f.label}
                    </button>
                  ))}
                  {m.meta && <div className="mt-1 text-[10px] opacity-70">{m.meta}</div>}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-end">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111B30] px-3 py-2 text-xs text-slate-500 dark:text-slate-300">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" /> جاري الرد...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {msgs.length <= 1 && (
            <div className="flex flex-wrap gap-1.5 border-t border-slate-200 dark:border-slate-800 px-3 py-2.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => ask(s)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400/60 cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          <div className="flex border-t border-slate-200 dark:border-slate-800 px-3 pt-2.5">
            <button
              type="button"
              onClick={runCheck}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-sky-400/50 cursor-pointer disabled:opacity-60"
            >
              <HeartPulse className="w-3.5 h-3.5 text-rose-400" /> افحص النظام وأصلح
            </button>
          </div>
          <div className="flex items-center gap-2 p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && ask(input)}
              placeholder="اسأل عن الفيديو أو الإعلان أو عرض السعر..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-400"
            />
            <button
              type="button"
              onClick={() => ask(input)}
              disabled={busy || !input.trim()}
              aria-label="إرسال"
              className="rounded-xl bg-sky-500 hover:bg-sky-400 p-2.5 text-slate-950 disabled:opacity-50 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4 rtl:-scale-x-100" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
