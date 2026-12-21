import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Brain, CheckCircle2, Database, HeartPulse, Loader2, RefreshCw, Wrench, XCircle } from 'lucide-react';

interface Check {
  id: string;
  title: string;
  status: 'ok' | 'warn' | 'fail';
  detail: string;
  fixId?: string;
  fixLabel?: string;
}

interface TuneRow {
  id: string;
  title: string;
  ok: boolean;
  ms: number;
  error?: string;
}

const statusStyle = {
  ok: { Icon: CheckCircle2, cls: 'text-emerald-600', bg: 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20' },
  warn: { Icon: AlertTriangle, cls: 'text-amber-600', bg: 'border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/20' },
  fail: { Icon: XCircle, cls: 'text-rose-600', bg: 'border-rose-200 dark:border-rose-900 bg-rose-50/60 dark:bg-rose-950/20' },
} as const;

export const DoctorTab: React.FC = () => {
  const [checks, setChecks] = useState<Check[]>([]);
  const [score, setScore] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyFix, setBusyFix] = useState<string | null>(null);
  const [fixMsg, setFixMsg] = useState('');
  const [tune, setTune] = useState<TuneRow[] | null>(null);
  const [explain, setExplain] = useState<{ text: string; byAi: boolean } | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [error, setError] = useState('');

  const scan = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/doctor');
      if (!res.ok) throw new Error('bad');
      const j = await res.json();
      setChecks(j.checks || []);
      setScore(typeof j.score === 'number' ? j.score : null);
    } catch {
      setError('تعذر الاتصال بالخادم لإجراء الفحص.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    scan();
  }, [scan]);

  const fix = async (id: string) => {
    setBusyFix(id);
    setFixMsg('');
    try {
      const res = await fetch('/api/doctor/fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const j = await res.json();
      setFixMsg(j.message || (j.ok ? 'تم.' : 'فشل الإصلاح.'));
      if (id === 'autotune' && Array.isArray(j.data)) setTune(j.data as TuneRow[]);
      await scan();
    } catch {
      setFixMsg('تعذر الاتصال بالخادم.');
    } finally {
      setBusyFix(null);
    }
  };

  const doExplain = async () => {
    setExplaining(true);
    try {
      const res = await fetch('/api/doctor/explain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const j = await res.json();
      if (j.ok) setExplain({ text: j.text, byAi: Boolean(j.byAi) });
    } catch {
      setExplain({ text: 'تعذر الاتصال بالخادم.', byAi: false });
    } finally {
      setExplaining(false);
    }
  };

  const scoreColor = score === null ? 'text-slate-400' : score >= 85 ? 'text-emerald-600' : score >= 60 ? 'text-amber-600' : 'text-rose-600';
  const fixable = checks.filter((c) => c.fixId);

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <div className={`flex h-20 w-20 flex-col items-center justify-center rounded-full border-4 ${score === null ? 'border-slate-200' : score >= 85 ? 'border-emerald-500' : score >= 60 ? 'border-amber-500' : 'border-rose-500'}`}>
            <span className={`text-2xl font-extrabold tabular-nums ${scoreColor}`}>{score === null ? '—' : score}</span>
            <span className="text-[9px] font-bold text-slate-400">من 100</span>
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
              <HeartPulse className="w-5 h-5 text-rose-500" /> المشخّص الذكي
            </h2>
            <p className="mt-0.5 max-w-md text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              يفحص البرنامج من الداخل (قاعدة البيانات، النسخ الاحتياطي، FFmpeg، الإنترنت، المزودون، الأمان) ويصلح المشاكل بزر واحد.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={scan} disabled={loading} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-60">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} افحص مرة ثانية
          </button>
          <button type="button" onClick={doExplain} disabled={explaining || loading} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 px-3.5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60">
            {explaining ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />} اشرح لي بالعراقي
          </button>
        </div>
      </section>

      {error && <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-semibold text-rose-800 dark:text-rose-300">{error}</div>}

      {explain && (
        <section className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/20 p-4">
          <div className="mb-1.5 flex items-center gap-2 text-xs font-extrabold text-indigo-900 dark:text-indigo-200">
            <Brain className="w-4 h-4" /> {explain.byAi ? 'تحليل الذكاء الاصطناعي' : 'ملخص مدمج (الذكاء غير متاح حالياً)'}
          </div>
          <div className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800 dark:text-slate-100">{explain.text}</div>
        </section>
      )}

      {fixable.length > 0 && (
        <section className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/20 p-4">
          <h3 className="mb-2 flex items-center gap-2 text-xs font-extrabold text-amber-900 dark:text-amber-200">
            <Wrench className="w-4 h-4" /> إصلاحات جاهزة بضغطة وحدة
          </h3>
          <div className="flex flex-wrap gap-2">
            {fixable.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => fix(c.fixId!)}
                disabled={busyFix !== null}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
              >
                {busyFix === c.fixId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wrench className="w-3.5 h-3.5" />}
                {c.fixLabel}
              </button>
            ))}
          </div>
        </section>
      )}

      {fixMsg && <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">{fixMsg}</div>}

      <section className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        {checks.map((c) => {
          const st = statusStyle[c.status];
          const Icon = st.Icon;
          return (
            <div key={c.id} className={`flex items-start gap-3 rounded-xl border p-3.5 ${st.bg}`}>
              <Icon className={`mt-0.5 w-5 h-5 shrink-0 ${st.cls}`} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{c.title}</div>
                <div className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{c.detail}</div>
              </div>
            </div>
          );
        })}
        {!loading && checks.length === 0 && !error && <div className="text-xs text-slate-500">لا توجد نتائج.</div>}
      </section>

      {tune && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <h3 className="mb-2 flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-slate-100">
            <Database className="w-4 h-4 text-blue-700" /> نتيجة اختبار المزودين (مرتبة بالسرعة)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="text-start text-slate-500">
                  <th className="py-1 pe-3 text-start">المزود</th>
                  <th className="py-1 pe-3 text-start">الحالة</th>
                  <th className="py-1 pe-3 text-start">الزمن</th>
                  <th className="py-1 text-start">ملاحظة</th>
                </tr>
              </thead>
              <tbody>
                {tune.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-1.5 pe-3 font-bold text-slate-800 dark:text-slate-100">{r.title}</td>
                    <td className={`py-1.5 pe-3 font-bold ${r.ok ? 'text-emerald-600' : 'text-rose-600'}`}>{r.ok ? 'يشتغل' : 'فشل'}</td>
                    <td className="py-1.5 pe-3 tabular-nums text-slate-600 dark:text-slate-300">{r.ms}ms</td>
                    <td className="py-1.5 text-slate-500 dark:text-slate-400">{r.error || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="flex flex-wrap gap-2">
        <button type="button" onClick={() => fix('autotune')} disabled={busyFix !== null} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-60">
          {busyFix === 'autotune' ? <Loader2 className="w-4 h-4 animate-spin" /> : <HeartPulse className="w-4 h-4" />} اختبر كل المزودين ورتّبهم بالسرعة
        </button>
        <button type="button" onClick={() => fix('backup-db')} disabled={busyFix !== null} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-60">
          <Database className="w-4 h-4" /> نسخة احتياطية الآن
        </button>
      </section>
    </div>
  );
};
