import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Layers, Plus, Search, Trash2 } from 'lucide-react';
import type { NavTabId } from '../../data/siteHelp.ts';

interface TemplateItem {
  id: string;
  title: string;
  category: 'video' | 'ad' | 'image' | 'industrial' | 'social';
  description: string;
  prompt: string;
  targetTab: NavTabId;
  builtIn?: boolean;
}

const BUILT_IN_TEMPLATES: TemplateItem[] = [
  { id: 't-water', title: 'إعلان مضخات ماء منزلية وزراعية', category: 'industrial', description: 'عرض احترافي لقوة الضخ، الضمان، والتوفير بالكهرباء.', prompt: 'اكتب إعلان فيديو 30 ثانية لمضخة ماء من شركة جنة الحارث (بغداد - شارع سيد سلطان علي) باللهجة العراقية التجارية.', targetTab: 'studiovideo', builtIn: true },
  { id: 't-iran', title: 'مضخات إيرانية — جودة وسعر تنافسي', category: 'ad', description: 'قالب مقارنة وإبراز القيمة مقابل السعر للزبائن.', prompt: 'أعد حملة إعلانية لمضخات المياه الإيرانية الأصلية مع التأكيد على توفر قطع الغيار والضمان.', targetTab: 'idea', builtIn: true },
  { id: 't-turkey', title: 'مضخات تركية — اعتمادية صناعية عالية', category: 'industrial', description: 'سيناريو سينمائي مخصص للمشاريع والمزارع الكبيرة.', prompt: 'اكتب سيناريو سينمائي لمضخة تركية صناعية يوضح التحمل العالي للعمل المتواصل.', targetTab: 'scriptlab', builtIn: true },
  { id: 't-sub', title: 'المضخات الغاطسة للآبار العميقة', category: 'video', description: 'عرض تقني لعمق السحب (TDH) وقدرة الحصان.', prompt: 'أنشئ فيديو إعلاني لمضخة غاطسة مع مشاهد للماء المتدفق وبيانات القدرة والرفع بدقة.', targetTab: 'studiovideo', builtIn: true },
  { id: 't-motor', title: 'ماطورات كهربائية صناعية', category: 'industrial', description: 'بوستر تقني يوضح ملفات النحاس والعزل.', prompt: 'صمم بوستر احترافي لماطور كهربائي صناعي بألوان داكنة وإبراز الضمان.', targetTab: 'designstudio', builtIn: true },
  { id: 't-fire', title: 'منظومات الحريق المعتمدة للمباني', category: 'ad', description: 'عرض سعر وفيديو توعوي للمقاولين وأصحاب المشاريع.', prompt: 'اكتب إعلاناً موجهاً للمقاولين وأصحاب المعامل حول أهمية منظومات الحريق المعتمدة من جنة الحارث.', targetTab: 'quotes', builtIn: true },
  { id: 't-oil', title: 'مضخات نفطية ومعدات نقل الوقود', category: 'industrial', description: 'قالب مخصص للطلبات الصناعية الثقيلة.', prompt: 'جهّز عرضاً تسويقياً تقنياً لمضخات الوقود والنفط مع دعوة لطلب عرض سعر رسمي.', targetTab: 'quotes', builtIn: true },
  { id: 't-reel', title: 'ريلز كشف شعار سريع (Logo Reveal)', category: 'social', description: 'مقدمة متحركة 4 ثوانٍ للفيديوهات القصيرة.', prompt: 'استخدم موشن ديزاين لتصدير مقدمة فيديو متحركة باسم الشركة.', targetTab: 'motionlab', builtIn: true },
];

interface TemplateMarketplaceProps {
  onUseTemplate: (tab: NavTabId, prompt: string) => void;
  isEn: boolean;
}

export const TemplateMarketplaceStudio: React.FC<TemplateMarketplaceProps> = ({ onUseTemplate, isEn }) => {
  const [custom, setCustom] = useState<TemplateItem[]>([]);
  const [cat, setCat] = useState<'all' | TemplateItem['category']>('all');
  const [search, setSearch] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState<TemplateItem['category']>('ad');
  const [newDesc, setNewDesc] = useState('');
  const [newPrompt, setNewPrompt] = useState('');

  const loadCustom = async () => {
    try {
      const r = await fetch('/api/omega/templates');
      if (r.ok) {
        const j = await r.json();
        setCustom(j.items || []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadCustom();
  }, []);

  const allItems = useMemo(() => [...custom, ...BUILT_IN_TEMPLATES], [custom]);
  const filtered = useMemo(
    () =>
      allItems.filter((t) => {
        if (cat !== 'all' && t.category !== cat) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
        }
        return true;
      }),
    [allItems, cat, search],
  );

  const handleCreate = async () => {
    if (!newTitle.trim()) return;
    try {
      const r = await fetch('/api/omega/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          category: newCat,
          description: newDesc.trim(),
          prompt: newPrompt.trim(),
          targetTab: 'scriptlab',
        }),
      });
      if (r.ok) {
        setNewTitle('');
        setNewDesc('');
        setNewPrompt('');
        await loadCustom();
      }
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/omega/templates/${id}`, { method: 'DELETE' });
      await loadCustom();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="studio-card p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="flex flex-1 min-w-[200px] items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080a10] px-3 py-1.5">
          <Search className="h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isEn ? 'Search templates...' : 'ابحث في القوالب...'}
            className="w-full bg-transparent text-xs outline-none text-slate-900 dark:text-white"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {([
            ['all', isEn ? 'All' : 'الكل'],
            ['industrial', isEn ? 'Industrial' : 'صناعي ومضخات'],
            ['video', isEn ? 'Video' : 'فيديو'],
            ['ad', isEn ? 'Ads' : 'إعلانات'],
            ['social', isEn ? 'Social' : 'سوشيال'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCat(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                cat === id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-[#121622] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Templates Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((tpl) => (
          <div key={tpl.id} className="studio-card studio-card-hover p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="font-semibold text-violet-400">{tpl.category}</span>
                <span>{tpl.builtIn ? (isEn ? 'Built-in' : 'جاهز') : (isEn ? 'Custom' : 'مخصص')}</span>
              </div>
              <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">{tpl.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{tpl.description}</p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onUseTemplate(tpl.targetTab, tpl.prompt)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg titan-btn-primary py-2 text-xs font-bold cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                {isEn ? 'Use Template' : 'استخدم القالب'}
              </button>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(tpl.prompt)}
                title={isEn ? 'Copy prompt' : 'نسخ النص'}
                className="rounded-lg border border-slate-300 dark:border-slate-700 p-2 text-slate-500 hover:text-blue-400 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              {!tpl.builtIn && (
                <button
                  type="button"
                  onClick={() => handleDelete(tpl.id)}
                  title={isEn ? 'Delete template' : 'حذف'}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 p-2 text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Save Custom Template */}
      <div className="studio-card p-5 space-y-3">
        <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
          <Plus className="h-4 w-4 text-cyan-400" />
          <span>{isEn ? 'Save Custom Template' : 'حفظ قالب مخصص جديد'}</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder={isEn ? 'Template title' : 'عنوان القالب'} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080a10] px-3 py-2 text-xs text-slate-900 dark:text-white" />
          <select value={newCat} onChange={(e) => setNewCat(e.target.value as any)} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080a10] px-3 py-2 text-xs text-slate-900 dark:text-white">
            <option value="ad">Ads / إعلان</option>
            <option value="industrial">Industrial / صناعي</option>
            <option value="video">Video / فيديو</option>
            <option value="social">Social / سوشيال</option>
          </select>
          <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder={isEn ? 'Short description' : 'وصف مختصر'} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080a10] px-3 py-2 text-xs text-slate-900 dark:text-white" />
        </div>
        <textarea value={newPrompt} onChange={(e) => setNewPrompt(e.target.value)} rows={2} placeholder={isEn ? 'Template prompt or brief...' : 'نص أو برومبت القالب...'} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080a10] p-2.5 text-xs text-slate-900 dark:text-white resize-none" />
        <button
          type="button"
          disabled={!newTitle.trim()}
          onClick={handleCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-40 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          {isEn ? 'Save to Library' : 'حفظ القالب بالخادم'}
        </button>
      </div>
    </div>
  );
};
