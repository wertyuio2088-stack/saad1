import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  CheckCircle2,
  GitBranch,
  Image as ImageIcon,
  Loader2,
  Package,
  Play,
  Plus,
  Save,
  Send,
  Square,
  Trash2,
  Volume2,
  Wand2,
  XCircle,
} from 'lucide-react';
import type { ProductItem } from '../types.ts';

type NodeKind = 'product' | 'ai-script' | 'ai-image' | 'ai-tts' | 'save-post';

interface FlowNode {
  id: string;
  kind: NodeKind;
  title: string;
  config: Record<string, string>;
}

interface SavedWorkflow {
  id: string;
  name: string;
  description: string;
  nodes: FlowNode[];
  lastRunAt?: string;
  lastRunOk?: boolean;
  updatedAt: string;
}

interface NodeRunState {
  status: 'idle' | 'running' | 'done' | 'error';
  output?: string;
  mediaUrl?: string;
  error?: string;
}

interface FlowBuilderTabProps {
  products: ProductItem[];
  onOpenAssets: () => void;
  onOpenPublish: () => void;
}

const NODE_LIBRARY: Array<{ kind: NodeKind; label: string; desc: string; icon: React.ComponentType<{ className?: string }>; accent: string }> = [
  { kind: 'product', label: 'اختيار منتج', desc: 'يحمّل مواصفات وصورة المنتج من الكتالوج', icon: Package, accent: 'text-sky-400 border-sky-500/30 bg-sky-500/10' },
  { kind: 'ai-script', label: 'سكريبت إعلاني AI', desc: 'يكتب نص إعلان وخطاف ريلز عبر الخادم', icon: Wand2, accent: 'text-violet-400 border-violet-500/30 bg-violet-500/10' },
  { kind: 'ai-image', label: 'توليد صورة / بطاقة', desc: 'يولّد صورة حقيقية عبر /api/ai/image', icon: ImageIcon, accent: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10' },
  { kind: 'ai-tts', label: 'تعليق صوتي TTS', desc: 'يحوّل النص لصوت MP3 عبر /api/ai/tts', icon: Volume2, accent: 'text-amber-400 border-amber-500/30 bg-amber-500/10' },
  { kind: 'save-post', label: 'حفظ كمسودة نشر', desc: 'يضيف النتيجة لمركز النشر (/api/posts)', icon: Send, accent: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' },
];

const DEFAULT_NODES = (productId: string): FlowNode[] => [
  { id: 'n-prod', kind: 'product', title: 'بيانات المنتج', config: { productId } },
  { id: 'n-script', kind: 'ai-script', title: 'كتابة سكريبت ريلز عراقي', config: { prompt: 'اكتب إعلان قصير وجذاب باللهجة العراقية لمدة 20 ثانية مع خطاف قوي وهاشتاغات.' } },
  { id: 'n-tts', kind: 'ai-tts', title: 'تحويل السكريبت لتعليق صوتي', config: { voice: 'google-ar-tts' } },
];

export const FlowBuilderTab: React.FC<FlowBuilderTabProps> = ({ products, onOpenAssets, onOpenPublish }) => {
  const [workflowName, setWorkflowName] = useState('حملة إعلان منتج كاملة');
  const [nodes, setNodes] = useState<FlowNode[]>(() => DEFAULT_NODES(products[0]?.id || ''));
  const [savedFlows, setSavedFlows] = useState<SavedWorkflow[]>([]);
  const [runStates, setRunStates] = useState<Record<string, NodeRunState>>({});
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const loadWorkflows = useCallback(async () => {
    try {
      const res = await fetch('/api/workflows');
      if (res.ok) {
        const j = await res.json();
        setSavedFlows(Array.isArray(j.workflows) ? j.workflows : []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadWorkflows();
  }, [loadWorkflows]);

  const appendLog = (line: string) => {
    const t = new Date().toLocaleTimeString('ar-IQ');
    setLogs((prev) => [`[${t}] ${line}`, ...prev].slice(0, 30));
  };

  const addNode = (kind: NodeKind) => {
    const meta = NODE_LIBRARY.find((n) => n.kind === kind)!;
    setNodes((prev) => [
      ...prev,
      {
        id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind,
        title: meta.label,
        config:
          kind === 'product'
            ? { productId: products[0]?.id || '' }
            : kind === 'ai-script'
              ? { prompt: 'اكتب كابشن إعلاني عراقي قوي للمنتج.' }
              : kind === 'ai-image'
                ? { prompt: 'صورة احترافية للمضخة بإضاءة استوديو داكنة فاخرة' }
                : kind === 'ai-tts'
                  ? { voice: 'google-ar-tts' }
                  : { platform: 'facebook' },
      },
    ]);
  };

  const saveWorkflow = async () => {
    setStatusMsg('');
    try {
      const res = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: workflowName,
          description: `${nodes.length} عقدة مترابطة`,
          nodes,
        }),
      });
      if (res.ok) {
        setStatusMsg('تم حفظ المسار بنجاح على الخادم.');
        await loadWorkflows();
      } else {
        setStatusMsg('تعذر حفظ المسار.');
      }
    } catch {
      setStatusMsg('تعذر الاتصال بالخادم.');
    }
  };

  const deleteWorkflow = async (id: string) => {
    if (!window.confirm('حذف هذا المسار المحفوظ؟')) return;
    await fetch(`/api/workflows/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    await loadWorkflows();
  };

  const stopRun = () => {
    abortRef.current?.abort();
    setRunning(false);
    appendLog('تم إيقاف التشغيل بطلب المستخدم.');
  };

  const runWorkflow = async () => {
    if (nodes.length === 0) return;
    setRunning(true);
    setLogs([]);
    setStatusMsg('');
    const ac = new AbortController();
    abortRef.current = ac;

    const initial: Record<string, NodeRunState> = {};
    nodes.forEach((n) => (initial[n.id] = { status: 'idle' }));
    setRunStates(initial);

    let ctxProduct: ProductItem | undefined = products[0];
    let ctxText = '';
    let ctxMediaUrl = '';
    let allOk = true;

    for (const node of nodes) {
      if (ac.signal.aborted) {
        allOk = false;
        break;
      }
      setRunStates((p) => ({ ...p, [node.id]: { status: 'running' } }));
      try {
        if (node.kind === 'product') {
          const found = products.find((x) => x.id === node.config.productId) || products[0];
          if (!found) throw new Error('لا يوجد منتج متاح بالكتالوج');
          ctxProduct = found;
          ctxText = `${found.name} — ${found.origin} — ${found.powerHp} — ${found.maxHeadM} — ${found.warranty}`;
          setRunStates((p) => ({ ...p, [node.id]: { status: 'done', output: `تم تحميل: ${found.name}` } }));
          appendLog(`تم تحميل المنتج: ${found.name}`);
        } else if (node.kind === 'ai-script') {
          const userPrompt = `${node.config.prompt || 'اكتب إعلان قصير'}\nالمنتج: ${ctxProduct?.name || 'مضخة صناعية'} (${ctxProduct?.origin || ''}, ${ctxProduct?.powerHp || ''}, ${ctxProduct?.maxHeadM || ''})`;
          const res = await fetch('/api/ai/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: ac.signal,
            body: JSON.stringify({
              provider: 'auto-cascade',
              messages: [{ role: 'user', content: userPrompt }],
              productContext: ctxProduct,
            }),
          });
          const j = await res.json();
          if (!res.ok || !j.reply) {
            throw new Error(j.error || 'فشل توليد النص (تأكد من توفر مزود أو مفتاح API)');
          }
          ctxText = String(j.reply);
          setRunStates((p) => ({ ...p, [node.id]: { status: 'done', output: ctxText.slice(0, 260) } }));
          appendLog(`تم توليد النص عبر: ${j.providerUsed || 'AI'}`);
        } else if (node.kind === 'ai-image') {
          const prompt = `${node.config.prompt || 'Industrial pump commercial studio photo'} — ${ctxProduct?.name || ''}`;
          const res = await fetch('/api/ai/image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: ac.signal,
            body: JSON.stringify({ prompt, productName: ctxProduct?.name, aspect: '1:1' }),
          });
          const j = await res.json();
          const imgUrl = j.imageUrl || j.url;
          if (!res.ok || !imgUrl) {
            throw new Error(j.error || 'فشل توليد الصورة عبر الخادم');
          }
          ctxMediaUrl = String(imgUrl);
          setRunStates((p) => ({ ...p, [node.id]: { status: 'done', output: `تم حفظ الصورة (${j.providerUsed || 'Image AI'})`, mediaUrl: ctxMediaUrl } }));
          appendLog(`تم توليد وحفظ صورة: ${ctxMediaUrl}`);
        } else if (node.kind === 'ai-tts') {
          const ttsText = (ctxText || ctxProduct?.name || 'شركة جنة الحارث للمضخات والمحركات').slice(0, 450);
          const res = await fetch('/api/ai/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: ac.signal,
            body: JSON.stringify({ text: ttsText, voice: node.config.voice || 'google-ar-tts' }),
          });
          const j = await res.json();
          const audioUrl = j.audioUrl || j.url;
          if (!res.ok || !audioUrl) {
            throw new Error(j.error || 'فشل توليد التعليق الصوتي');
          }
          ctxMediaUrl = String(audioUrl);
          setRunStates((p) => ({ ...p, [node.id]: { status: 'done', output: 'تم توليد ملف الصوت MP3 وحفظه بمكتبة الوسائط', mediaUrl: ctxMediaUrl } }));
          appendLog(`تم توليد تعليق صوتي حقيقي: ${ctxMediaUrl}`);
        } else if (node.kind === 'save-post') {
          const res = await fetch('/api/posts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: ac.signal,
            body: JSON.stringify({
              productId: ctxProduct?.id || 'custom',
              productName: ctxProduct?.name || workflowName,
              platform: node.config.platform || 'facebook',
              caption: ctxText || `إعلان ${ctxProduct?.name || 'منتج'}`,
              mediaUrl: ctxMediaUrl || ctxProduct?.imageUrl,
              status: 'draft',
            }),
          });
          const j = await res.json();
          if (!res.ok) throw new Error(j.error || 'فشل حفظ المسودة');
          setRunStates((p) => ({ ...p, [node.id]: { status: 'done', output: 'تم حفظ المسودة بمركز النشر' } }));
          appendLog('تم حفظ المسودة الفعلية في مركز النشر.');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'خطأ غير معروف';
        setRunStates((p) => ({ ...p, [node.id]: { status: 'error', error: msg } }));
        appendLog(`فشلت العقدة "${node.title}": ${msg}`);
        allOk = false;
        break;
      }
    }

    setRunning(false);
    setStatusMsg(allOk ? 'اكتمل تشغيل جميع عقد المسار فعلياً!' : 'توقف المسار عند خطأ — راجع السجل أدناه.');
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <section className="studio-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-violet-400" />
            NEXUS Flow Builder — الأتمتة المرئية الحقيقية
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            كل عقدة تستدعي API حقيقي داخل الخادم (بدون محاكاة): منتج ← سكريبت AI ← صورة ← تعليق صوتي ← مسودة نشر.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={workflowName}
            onChange={(e) => setWorkflowName(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white w-52"
          />
          <button
            type="button"
            onClick={saveWorkflow}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-sky-500 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> حفظ المسار
          </button>
          {running ? (
            <button
              type="button"
              onClick={stopRun}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" /> إيقاف
            </button>
          ) : (
            <button
              type="button"
              onClick={runWorkflow}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> تشغيل المسار فعلياً
            </button>
          )}
        </div>
      </section>

      {statusMsg && (
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs font-bold text-sky-300">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
        {/* Node Palette */}
        <aside className="xl:col-span-3 studio-card p-4 space-y-3">
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">أضف عقدة جديدة</h3>
          <div className="space-y-2">
            {NODE_LIBRARY.map((n) => {
              const Icon = n.icon;
              return (
                <button
                  key={n.kind}
                  type="button"
                  onClick={() => addNode(n.kind)}
                  className="w-full flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 p-2.5 text-start hover:border-violet-500/40 transition-colors cursor-pointer"
                >
                  <span className={`p-1.5 rounded-lg border shrink-0 ${n.accent}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">{n.label}</span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400">{n.desc}</span>
                  </span>
                  <Plus className="w-3.5 h-3.5 text-slate-400 mt-1 shrink-0" />
                </button>
              );
            })}
          </div>

          {savedFlows.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <h4 className="text-[11px] font-bold text-slate-400">مسارات محفوظة ({savedFlows.length})</h4>
              {savedFlows.map((wf) => (
                <div key={wf.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setWorkflowName(wf.name);
                      setNodes(wf.nodes);
                    }}
                    className="truncate font-bold text-sky-400 hover:underline cursor-pointer text-start"
                  >
                    {wf.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteWorkflow(wf.id)}
                    className="text-rose-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* Visual Connected Flow Canvas */}
        <div className="xl:col-span-6 space-y-2">
          {nodes.map((node, idx) => {
            const meta = NODE_LIBRARY.find((m) => m.kind === node.kind)!;
            const Icon = meta.icon;
            const st = runStates[node.id] || { status: 'idle' };
            return (
              <React.Fragment key={node.id}>
                <div
                  className={`studio-card p-4 space-y-3 border-2 transition-colors ${
                    st.status === 'running'
                      ? 'border-cyan-500/70'
                      : st.status === 'done'
                        ? 'border-emerald-500/50'
                        : st.status === 'error'
                          ? 'border-rose-500/60'
                          : 'border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`p-2 rounded-xl border ${meta.accent}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                          <span>{idx + 1}. {node.title}</span>
                          {st.status === 'running' && <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />}
                          {st.status === 'done' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                          {st.status === 'error' && <XCircle className="w-3.5 h-3.5 text-rose-400" />}
                        </div>
                        <div className="text-[10px] text-slate-500">{meta.desc}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNodes((prev) => prev.filter((x) => x.id !== node.id))}
                      className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Node Config */}
                  {node.kind === 'product' && (
                    <select
                      value={node.config.productId || products[0]?.id || ''}
                      onChange={(e) =>
                        setNodes((prev) =>
                          prev.map((x) => (x.id === node.id ? { ...x, config: { ...x.config, productId: e.target.value } } : x)),
                        )
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} ({p.origin})</option>
                      ))}
                    </select>
                  )}

                  {(node.kind === 'ai-script' || node.kind === 'ai-image') && (
                    <textarea
                      rows={2}
                      value={node.config.prompt || ''}
                      onChange={(e) =>
                        setNodes((prev) =>
                          prev.map((x) => (x.id === node.id ? { ...x, config: { ...x.config, prompt: e.target.value } } : x)),
                        )
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  )}

                  {node.kind === 'save-post' && (
                    <select
                      value={node.config.platform || 'facebook'}
                      onChange={(e) =>
                        setNodes((prev) =>
                          prev.map((x) => (x.id === node.id ? { ...x, config: { ...x.config, platform: e.target.value } } : x)),
                        )
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="facebook">Facebook</option>
                      <option value="tiktok">TikTok</option>
                      <option value="instagram">Instagram</option>
                    </select>
                  )}

                  {/* Real Node Execution Output */}
                  {st.output && (
                    <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/25 p-2.5 text-[11px] text-emerald-200 whitespace-pre-wrap">
                      {st.output}
                      {st.mediaUrl && st.mediaUrl.match(/\.(mp3|wav)$/i) && (
                        <audio src={st.mediaUrl} controls className="w-full h-8 mt-2" />
                      )}
                      {st.mediaUrl && st.mediaUrl.match(/\.(jpg|jpeg|png|webp|svg)$/i) && (
                        <img src={st.mediaUrl} alt="generated" className="mt-2 max-h-40 rounded-lg object-contain bg-black" />
                      )}
                    </div>
                  )}
                  {st.error && (
                    <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-2.5 text-[11px] text-rose-300">
                      {st.error}
                    </div>
                  )}
                </div>
                {idx < nodes.length - 1 && (
                  <div className="flex justify-center">
                    <ArrowDown className="w-4 h-4 text-violet-400/70" />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Execution Log & Shortcuts */}
        <aside className="xl:col-span-3 studio-card p-4 space-y-3">
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">سجل التشغيل الفعلي</h3>
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 min-h-[200px] max-h-[380px] overflow-y-auto space-y-1.5 font-mono text-[10px] text-slate-300">
            {logs.length === 0 ? (
              <span className="text-slate-500">اضغط «تشغيل المسار فعلياً» لمشاهدة نتائج كل عقدة هنا.</span>
            ) : (
              logs.map((line, i) => <div key={i}>{line}</div>)
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenAssets}
              className="rounded-lg border border-slate-700 bg-slate-900 py-1.5 text-[11px] font-bold text-slate-200 hover:border-sky-500 cursor-pointer"
            >
              مكتبة الوسائط
            </button>
            <button
              type="button"
              onClick={onOpenPublish}
              className="rounded-lg border border-slate-700 bg-slate-900 py-1.5 text-[11px] font-bold text-slate-200 hover:border-emerald-500 cursor-pointer"
            >
              مركز النشر
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
