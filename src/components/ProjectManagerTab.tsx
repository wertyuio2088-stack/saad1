import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CopyPlus,
  ExternalLink,
  FolderKanban,
  History,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import type { NavTabId } from '../data/siteHelp.ts';
import type { ProductItem } from '../types.ts';

interface ProjectSnapshot {
  id: string;
  label: string;
  createdAt: string;
}

interface NexusProject {
  id: string;
  title: string;
  type: 'video-ad' | 'quote' | 'social-campaign' | 'custom';
  status: 'active' | 'draft' | 'completed' | 'archived';
  favorite?: boolean;
  tags: string[];
  targetTab: 'studiovideo' | 'video' | 'quotes' | 'idea' | 'studio' | 'publish' | 'flow';
  productId?: string;
  notes: string;
  snapshots: ProjectSnapshot[];
  createdAt: string;
  updatedAt: string;
}

interface ProjectManagerTabProps {
  products: ProductItem[];
  onOpenProjectTab: (tab: NavTabId, productId?: string) => void;
}

const TEMPLATES: Array<{ title: string; type: NexusProject['type']; targetTab: NexusProject['targetTab']; tags: string[]; notes: string }> = [
  { title: 'إعلان ريلز لمنتج', type: 'video-ad', targetTab: 'studiovideo', tags: ['فيديو', 'ريلز'], notes: 'فيديو عمودي 9:16 مع تعليق صوتي عراقي وخطاف قوي.' },
  { title: 'عرض سعر رسمي لزبون', type: 'quote', targetTab: 'quotes', tags: ['عرض سعر', 'مبيعات'], notes: 'عرض PDF/WhatsApp بالدولار أو الدينار مع الضمان.' },
  { title: 'حملة سوشيال متكاملة', type: 'social-campaign', targetTab: 'idea', tags: ['إعلانات', 'نشر'], notes: 'بوستات فيسبوك وتيك توك وهاشتاغات مع خطة نشر.' },
  { title: 'مسار أتمتة إبداعية', type: 'custom', targetTab: 'flow', tags: ['أتمتة', 'Flow'], notes: 'تشغيل سلسلة AI ← صورة ← صوت ← نشر.' },
];

const STATUS_BADGE: Record<NexusProject['status'], { label: string; cls: string }> = {
  active: { label: 'نشط', cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  draft: { label: 'مسودة', cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
  completed: { label: 'مكتمل', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  archived: { label: 'مؤرشف', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
};

export const ProjectManagerTab: React.FC<ProjectManagerTabProps> = ({ products, onOpenProjectTab }) => {
  const [projects, setProjects] = useState<NexusProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'favorite' | NexusProject['status']>('all');
  const [newTitle, setNewTitle] = useState('');
  const [newProductId, setNewProductId] = useState(products[0]?.id || '');
  const [msg, setMsg] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/projects');
      if (res.ok) {
        const j = await res.json();
        setProjects(Array.isArray(j.projects) ? j.projects : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const createProject = async (tpl?: (typeof TEMPLATES)[number]) => {
    const title = tpl ? `${tpl.title} — ${products.find((p) => p.id === newProductId)?.name?.slice(0, 28) || 'جديد'}` : newTitle.trim();
    if (!title) return;
    setMsg('');
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        type: tpl?.type || 'video-ad',
        status: 'active',
        targetTab: tpl?.targetTab || 'studiovideo',
        productId: newProductId || undefined,
        tags: tpl?.tags || ['مشروع'],
        notes: tpl?.notes || '',
      }),
    });
    if (res.ok) {
      setNewTitle('');
      setMsg('تم حفظ المشروع فعلياً في data/projects.json.');
      await load();
    }
  };

  const patchProject = async (id: string, patch: Partial<NexusProject>) => {
    setBusyId(id);
    try {
      await fetch(`/api/projects/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const saveSnapshot = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(id)}/snapshot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: `نسخة ${new Date().toLocaleTimeString('ar-IQ')}` }),
      });
      if (res.ok) {
        setMsg('تم حفظ نسخة احتياطية (Snapshot) من المشروع.');
        await load();
      }
    } finally {
      setBusyId(null);
    }
  };

  const restoreSnapshot = async (id: string, snapId: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(id)}/restore/${encodeURIComponent(snapId)}`, {
        method: 'POST',
      });
      if (res.ok) {
        setMsg('تمت استعادة النسخة السابقة بنجاح.');
        await load();
      }
    } finally {
      setBusyId(null);
    }
  };

  const duplicateProject = async (p: NexusProject) => {
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: `${p.title} (نسخة)`,
        type: p.type,
        status: 'draft',
        targetTab: p.targetTab,
        productId: p.productId,
        tags: p.tags,
        notes: p.notes,
      }),
    });
    if (res.ok) await load();
  };

  const deleteProject = async (id: string) => {
    if (!window.confirm('حذف هذا المشروع نهائياً؟')) return;
    await fetch(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await load();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (filter === 'favorite' && !p.favorite) return false;
      if (filter !== 'all' && filter !== 'favorite' && p.status !== filter) return false;
      if (!q) return true;
      return `${p.title} ${p.notes} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q);
    });
  }, [projects, query, filter]);

  return (
    <div className="space-y-5">
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <FolderKanban className="w-5 h-5 text-cyan-400" />
              NEXUS Project Manager — المشاريع الدائمة والإصدارات
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              كل مشروع يُحفظ فعلياً على الخادم مع دعم النسخ الاحتياطية (Snapshots) والاستعادة والفتح المباشر في الاستوديو.
            </p>
          </div>
          <span className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-bold text-slate-200 tabular-nums">
            {projects.length} مشروع محفوظ
          </span>
        </div>

        {/* Create new project bar */}
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="اسم مشروع جديد (مثال: حملة مضخات الصيف 2026)..."
            className="flex-1 min-w-[220px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs text-slate-900 dark:text-white"
          />
          <select
            value={newProductId}
            onChange={(e) => setNewProductId(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white max-w-[220px]"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => createProject()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" /> إنشاء وحفظ
          </button>
        </div>

        {/* Quick Templates */}
        <div className="flex flex-wrap gap-2">
          {TEMPLATES.map((tpl) => (
            <button
              key={tpl.title}
              type="button"
              onClick={() => createProject(tpl)}
              className="rounded-lg border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 cursor-pointer"
            >
              + قالب: {tpl.title}
            </button>
          ))}
        </div>

        {msg && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">
            {msg}
          </div>
        )}
      </section>

      {/* Filters */}
      <div className="studio-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {([
            ['all', 'الكل'],
            ['favorite', 'المفضلة'],
            ['active', 'نشط'],
            ['draft', 'مسودة'],
            ['completed', 'مكتمل'],
            ['archived', 'مؤرشف'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`rounded-lg border px-3 py-1 text-[11px] font-bold cursor-pointer ${
                filter === id
                  ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative w-56">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث بالمشاريع..."
            className="w-full rounded-lg border border-slate-700 bg-slate-900 ps-8 pe-3 py-1.5 text-xs text-white"
          />
        </div>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="studio-card p-8 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-cyan-400" /> جاري تحميل المشاريع...
        </div>
      ) : filtered.length === 0 ? (
        <div className="studio-card p-8 text-center text-xs text-slate-400">
          لا توجد مشاريع بعد — أنشئ مشروعاً جديداً أو اختر قالباً بالأعلى.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => {
            const st = STATUS_BADGE[p.status];
            return (
              <div key={p.id} className="studio-card p-4 space-y-3 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{p.title}</h3>
                    <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                      آخر تحديث: {new Date(p.updatedAt).toLocaleString('ar-IQ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => patchProject(p.id, { favorite: !p.favorite })}
                    className={`p-1 cursor-pointer ${p.favorite ? 'text-amber-400' : 'text-slate-500 hover:text-amber-300'}`}
                  >
                    <Star className={`w-4 h-4 ${p.favorite ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>{st.label}</span>
                  {(p.tags || []).map((t) => (
                    <span key={t} className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                      #{t}
                    </span>
                  ))}
                </div>

                <textarea
                  rows={2}
                  defaultValue={p.notes}
                  onBlur={(e) => e.target.value !== p.notes && patchProject(p.id, { notes: e.target.value })}
                  placeholder="ملاحظات المشروع..."
                  className="w-full rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-[11px] text-slate-200"
                />

                {p.snapshots && p.snapshots.length > 0 && (
                  <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-2 space-y-1">
                    <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                      <History className="w-3 h-3" /> نسخ محفوظة ({p.snapshots.length})
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="truncate text-slate-300">{p.snapshots[0].label}</span>
                      <button
                        type="button"
                        onClick={() => restoreSnapshot(p.id, p.snapshots[0].id)}
                        className="inline-flex items-center gap-1 text-cyan-400 hover:underline shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> استعادة
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-auto pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenProjectTab(p.targetTab, p.productId)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" /> فتح بالاستوديو
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => saveSnapshot(p.id)}
                      title="حفظ نسخة احتياطية"
                      className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-cyan-300 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateProject(p)}
                      title="نسخ المشروع"
                      className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-sky-300 cursor-pointer"
                    >
                      <CopyPlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => patchProject(p.id, { status: p.status === 'archived' ? 'active' : 'archived' })}
                      title="أرشفة"
                      className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-amber-300 cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProject(p.id)}
                      title="حذف"
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
