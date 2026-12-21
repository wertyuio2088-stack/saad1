import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  KeyRound,
  Loader2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Save,
  XCircle,
  Zap,
} from 'lucide-react';
import { KEY_PAGE_PROVIDERS, type KeyedProviderDef } from '../data/keyedProviders.ts';
import { FALLBACK_GUIDE, PROVIDER_GUIDES } from '../data/providerGuides.ts';

interface HealthEntry {
  ok: number;
  fail: number;
  lastError?: string;
  lastLatencyMs?: number;
  coolingDown: boolean;
}

interface TestResult {
  ok: boolean;
  error?: string;
  latencyMs?: number;
  sample?: string;
}

interface StateShape {
  providerKeys: Record<string, boolean>;
  providerModels: Record<string, { current: string; isCustom: boolean }>;
  providerKeyPools: Record<string, { total: number; ready: number }>;
  cloudflareAccountId: string;
}

const inputCls =
  'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-900 dark:text-slate-100';

export const ProviderKeysPanel: React.FC = () => {
  const [state, setState] = useState<StateShape | null>(null);
  const [health, setHealth] = useState<Record<string, HealthEntry>>({});
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [models, setModels] = useState<Record<string, string>>({});
  const [accountId, setAccountId] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, TestResult>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'keyless' | 'connected'>('all');
  const [batchTesting, setBatchTesting] = useState(false);
  const [batchResults, setBatchResults] = useState<Array<{ id: string; title: string; ok: boolean; latencyMs?: number; error?: string; sample?: string }>>([]);

  const KEYLESS_TEST_TARGETS = [
    { id: 'pollinations-chat-fast', title: 'Pollinations Fast (openai-fast)' },
    { id: 'pollinations-chat-arabic', title: 'Pollinations Arabic (openai)' },
    { id: 'llm7-free', title: 'LLM7 Default Gateway' },
    { id: 'llm7-gpt41-free', title: 'LLM7 GPT-OSS 20B' },
    { id: 'llm7-qwen-free', title: 'LLM7 Gemma 4 31B' },
    { id: 'llm7-deepseek-free', title: 'LLM7 GPT-OSS 120B' },
  ];

  const load = useCallback(async () => {
    try {
      const [stRes, hRes] = await Promise.all([fetch('/api/state'), fetch('/api/ai/providers/health')]);
      if (stRes.ok) {
        const st = await stRes.json();
        const c = st?.aiConfig?.customAi;
        if (c) {
          setState({
            providerKeys: c.providerKeys || {},
            providerModels: c.providerModels || {},
            providerKeyPools: c.providerKeyPools || {},
            cloudflareAccountId: c.cloudflareAccountId || '',
          });
          setAccountId((prev) => prev || c.cloudflareAccountId || '');
        }
      }
      if (hRes.ok) {
        const h = await hRes.json();
        setHealth(h.health || {});
      }
    } catch {
      // الخادم غير متاح — اللوحة تبقى فارغة
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    setNotice('');
    try {
      const extraKeys: Record<string, string> = {};
      for (const [id, v] of Object.entries(keys)) if (v.trim()) extraKeys[id] = v.trim();
      if (accountId.trim() && accountId !== state?.cloudflareAccountId) extraKeys['cloudflare-account-id'] = accountId.trim();
      const extraModels: Record<string, string> = {};
      for (const [id, v] of Object.entries(models)) extraModels[id] = v.trim();

      const res = await fetch('/api/ai/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customAi: { extraKeys, extraModels } }),
      });
      if (res.ok) {
        setNotice('تم الحفظ. المفاتيح تُخزَّن على الخادم فقط ولا تظهر مرة ثانية.');
        setKeys({});
        setModels({});
        await load();
      } else {
        setNotice('تعذر الحفظ — تأكد أن الخادم يعمل.');
      }
    } catch {
      setNotice('تعذر الاتصال بالخادم.');
    } finally {
      setSaving(false);
    }
  };

  const test = async (id: string) => {
    setTesting(id);
    try {
      const res = await fetch('/api/ai/providers/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const j = (await res.json()) as TestResult;
      setResults((p) => ({ ...p, [id]: j }));
      await load();
    } catch {
      setResults((p) => ({ ...p, [id]: { ok: false, error: 'تعذر الاتصال بالخادم' } }));
    } finally {
      setTesting(null);
    }
  };

  const runBatchKeylessTest = async () => {
    setBatchTesting(true);
    setBatchResults([]);
    for (const target of KEYLESS_TEST_TARGETS) {
      try {
        const res = await fetch('/api/ai/providers/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: target.id }),
        });
        const j = (await res.json()) as TestResult;
        setBatchResults((prev) => [
          ...prev,
          { id: target.id, title: target.title, ok: Boolean(j.ok), latencyMs: j.latencyMs, error: j.error, sample: j.sample },
        ]);
      } catch {
        setBatchResults((prev) => [...prev, { id: target.id, title: target.title, ok: false, error: 'تعذر الاتصال بالخادم' }]);
      }
    }
    await load();
    setBatchTesting(false);
  };

  const resetCooldowns = async () => {
    await fetch('/api/ai/providers/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }).catch(() => {});
    await load();
  };

  const connectedCount = KEY_PAGE_PROVIDERS.filter((p) => p.keyOptional || state?.providerKeys?.[p.id]).length;
  const coolingCount = Object.values(health).filter((h) => h.coolingDown).length;
  const visibleProviders = KEY_PAGE_PROVIDERS.filter((p) => {
    if (filterMode === 'keyless') return Boolean(p.keyOptional);
    if (filterMode === 'connected') return Boolean(p.keyOptional || state?.providerKeys?.[p.id]);
    return true;
  });

  const renderCard = (p: KeyedProviderDef) => {
    const hasKey = Boolean(state?.providerKeys?.[p.id]);
    const h = health[p.id];
    const r = results[p.id];
    const guide = PROVIDER_GUIDES[p.id] || FALLBACK_GUIDE;
    const isOpen = open === p.id;
    const currentModel = state?.providerModels?.[p.id]?.current || p.model;

    return (
      <div
        key={p.id}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1221] p-3.5 space-y-2.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">{p.title}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{p.sub}</div>
          </div>
          <div className="shrink-0 flex flex-col items-end gap-1">
            {p.keyOptional ? (
              <span className="rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-700 dark:text-sky-300 px-2 py-0.5 text-[10px] font-bold">
                بدون مفتاح
              </span>
            ) : hasKey ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-bold">
                <CheckCircle2 className="w-3 h-3" /> مفتاح محفوظ
              </span>
            ) : (
              <span className="rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 text-[10px] font-bold">
                لا يوجد مفتاح
              </span>
            )}
            {h?.coolingDown && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 px-2 py-0.5 text-[10px] font-bold">
                <PauseCircle className="w-3 h-3" /> متوقف مؤقتاً
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {p.keyOptional ? 'توكن اختياري' : 'المفتاح (أو عدة مفاتيح — كل مفتاح بسطر)'}
              {state?.providerKeyPools?.[p.id]?.total ? (
                <span className="ms-1.5 rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-bold text-sky-700 dark:text-sky-300">
                  {state.providerKeyPools[p.id].total} مفتاح · {state.providerKeyPools[p.id].ready} جاهز
                </span>
              ) : null}
            </label>
            <textarea
              dir="ltr"
              rows={2}
              autoComplete="off"
              spellCheck={false}
              value={keys[p.id] || ''}
              onChange={(e) => setKeys((s) => ({ ...s, [p.id]: e.target.value }))}
              placeholder={hasKey ? 'محفوظ — الصق مفاتيح جديدة لاستبدالها' : 'الصق مفتاحاً أو أكثر (يتبدلون تلقائياً)'}
              className={`${inputCls} resize-y`}
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">الموديل</label>
            <input
              type="text"
              dir="ltr"
              value={models[p.id] ?? ''}
              onChange={(e) => setModels((s) => ({ ...s, [p.id]: e.target.value }))}
              placeholder={currentModel}
              className={inputCls}
            />
          </div>
        </div>

        {p.needsAccountId && (
          <div>
            <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Cloudflare Account ID</label>
            <input
              type="text"
              dir="ltr"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              placeholder="32 حرف/رقم من لوحة Cloudflare"
              className={inputCls}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => test(p.id)}
            disabled={testing === p.id}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-60"
          >
            {testing === p.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
            اختبار
          </button>
          <a
            href={p.signupUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
          >
            <ExternalLink className="w-3 h-3" /> رابط المفتاح
          </a>
          <button
            type="button"
            onClick={() => setOpen(isOpen ? null : p.id)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            شلون أجيب المفتاح؟
          </button>
          {h && (
            <span className="ms-auto text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
              نجاح {h.ok} · فشل {h.fail}
              {h.lastLatencyMs ? ` · ${h.lastLatencyMs}ms` : ''}
            </span>
          )}
        </div>

        {r && (
          <div
            className={`flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] ${
              r.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300'
            }`}
          >
            {r.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-px" /> : <XCircle className="w-3.5 h-3.5 shrink-0 mt-px" />}
            <span className="min-w-0 break-words">
              {r.ok ? `اشتغل (${r.latencyMs}ms)${r.sample ? ` — الرد: ${r.sample}` : ''}` : `فشل: ${r.error || 'سبب غير معروف'}`}
            </span>
          </div>
        )}

        {isOpen && (
          <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-2.5 text-[11px] text-slate-700 dark:text-slate-300 space-y-1.5">
            <ol className="list-decimal ps-4 space-y-1 leading-relaxed">
              {guide.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            {guide.note && <p className="text-amber-700 dark:text-amber-400 font-semibold">ملاحظة: {guide.note}</p>}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="studio-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            مركز اختبار المزودين بدون مفتاح + مفاتيح المزودين
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            كل مفتاح تضيفه يُخزَّن على الخادم فقط ويدخل تلقائياً بسلسلة <b>Auto Cascade</b>. اختبر المزودين المجانيين مباشرة لقياس الاستجابة الفعلية.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums">
            جاهز {connectedCount}/{KEY_PAGE_PROVIDERS.length}
          </span>
          {coolingCount > 0 && (
            <button
              type="button"
              onClick={resetCooldowns}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-200 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
            >
              <PlayCircle className="w-3.5 h-3.5" /> إعادة تفعيل {coolingCount} متوقف
            </button>
          )}
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> تحديث
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-3 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            حفظ المفاتيح
          </button>
        </div>
      </div>

      {/* Real Batch Keyless Speed Tester */}
      <div className="rounded-xl border border-sky-500/25 bg-sky-500/5 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-sky-500" />
              فحص السرعة الفعلي للمحركات المجانية (بدون مفتاح)
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              يرسل طلب اختبار حقيقي لكل محرك مجاني ويعرض زمن الاستجابة الفعلي أو سبب الرفض (مثل حدود الشبكة).
            </p>
          </div>
          <button
            type="button"
            onClick={runBatchKeylessTest}
            disabled={batchTesting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {batchTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
            {batchTesting ? 'جارٍ الاختبار الحقيقي...' : 'اختبر المحركات المجانية الآن'}
          </button>
        </div>

        {batchResults.length > 0 && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {batchResults.map((br) => (
              <div
                key={br.id}
                className={`rounded-lg border p-2.5 text-[11px] space-y-1 ${
                  br.ok
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                    : 'border-rose-500/25 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span className="truncate">{br.title}</span>
                  <span className="font-mono shrink-0 tabular-nums">{br.latencyMs ? `${br.latencyMs}ms` : '—'}</span>
                </div>
                <div className="truncate opacity-90">{br.ok ? `نجح · ${br.sample || 'جاهز'}` : `غير متاح الآن: ${br.error || 'خطأ'}`}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {([
          { id: 'all', label: `الكل (${KEY_PAGE_PROVIDERS.length})` },
          { id: 'keyless', label: 'بدون مفتاح' },
          { id: 'connected', label: `جاهز (${connectedCount})` },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterMode(tab.id)}
            className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold cursor-pointer transition-colors ${
              filterMode === tab.id
                ? 'border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 px-3 py-1.5 text-[11px] font-semibold">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">{visibleProviders.map(renderCard)}</div>

      <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
        ملاحظة صادقة: Pollinations بدون مفتاح يسمح برد واحد كل 45 ثانية لكل شبكة، وLLM7 بدون مفتاح يفرض حصة ساعية لكل عنوان IP. للحصول على سرعة عالية واستقرار يومي، أضف مفتاح Gemini أو Groq المجاني أعلاه.
      </p>
    </section>
  );
};
