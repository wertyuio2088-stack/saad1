import React, { useState } from 'react';
import {
  Activity,
  Clapperboard,
  Cpu,
  FileText,
  Layers,
  Paintbrush,
  Palette,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { getTabInfo, type NavTabId } from '../../data/siteHelp.ts';
import type { AIProvider, ProductItem, VoiceProvider } from '../../types.ts';
import type { WorkspaceTab } from './TitanTabBar.tsx';

export interface SystemMetricsSnapshot {
  nodeVersion?: string;
  platform?: string;
  arch?: string;
  cpuCount?: number;
  procRssMb?: number;
  heapUsedMb?: number;
  totalMemMb?: number;
  freeMemMb?: number;
  ffmpegAvailable?: boolean;
  mediaCount?: number;
  mediaMb?: number;
  projectsCount?: number;
  workflowsCount?: number;
  lowMemoryModeRecommended?: boolean;
}

interface TitanInspectorProps {
  open: boolean;
  onClose: () => void;
  activeTab: NavTabId;
  selectedProduct: ProductItem | undefined;
  openTabs: WorkspaceTab[];
  aiProvider: AIProvider;
  onChangeProvider: (p: AIProvider) => void;
  voiceProvider: VoiceProvider;
  onChangeVoiceProvider: (v: VoiceProvider) => void;
  ollamaUrl: string;
  onChangeOllamaUrl: (u: string) => void;
  ollamaModel: string;
  onChangeOllamaModel: (m: string) => void;
  onNavigate: (id: NavTabId) => void;
  metrics: SystemMetricsSnapshot | null;
  onRefreshMetrics: () => void;
  metricsLoading: boolean;
  lowRamMode: boolean;
  onToggleLowRam: () => void;
  isEn: boolean;
}

const PROVIDER_QUICK_OPTIONS: Array<{ id: AIProvider; label: string }> = [
  { id: 'auto-cascade', label: 'Auto Cascade (تلقائي ذكي)' },
  { id: 'pollinations-chat-fast', label: 'Pollinations Fast' },
  { id: 'pollinations-gpt41-mini', label: 'Pollinations GPT-4.1 Mini' },
  { id: 'ollama', label: 'Ollama (محلي)' },
  { id: 'lmstudio', label: 'LM Studio (محلي)' },
];

export const TitanInspector: React.FC<TitanInspectorProps> = ({
  open,
  onClose,
  activeTab,
  selectedProduct,
  openTabs,
  aiProvider,
  onChangeProvider,
  voiceProvider,
  onChangeVoiceProvider,
  ollamaUrl,
  onChangeOllamaUrl,
  ollamaModel,
  onChangeOllamaModel,
  onNavigate,
  metrics,
  onRefreshMetrics,
  metricsLoading,
  lowRamMode,
  onToggleLowRam,
  isEn,
}) => {
  const [section, setSection] = useState<'props' | 'ai' | 'layers' | 'sys'>('props');
  const tabMeta = getTabInfo(activeTab);

  if (!open) return null;

  return (
    <aside className="hidden xl:flex w-[286px] shrink-0 flex-col border-s border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#090b12] select-none">
      <div className="flex h-10 items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 px-3">
        <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
          <SlidersHorizontal className="h-3.5 w-3.5 text-blue-500" />
          {isEn ? 'Inspector' : 'لوحة الخصائص'}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Inspector Tabs */}
      <div className="grid grid-cols-4 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#0b0e17] p-1 gap-1">
        {([
          ['props', isEn ? 'Props' : 'خصائص', Layers],
          ['ai', 'AI', Cpu],
          ['layers', isEn ? 'Tabs' : 'تبويبات', Palette],
          ['sys', isEn ? 'System' : 'النظام', Activity],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`flex flex-col items-center gap-0.5 rounded-md py-1.5 text-[10.5px] font-bold transition-colors cursor-pointer ${
              section === id
                ? 'bg-white dark:bg-[#141927] text-blue-600 dark:text-blue-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
        {section === 'props' && (
          <>
            <div className="space-y-1.5 pb-3 border-b border-slate-200/70 dark:border-slate-800/70">
              <div className="text-[11px] font-semibold text-slate-400">
                {isEn ? 'Current Workspace' : 'الاستوديو الحالي'}
              </div>
              <div className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                {tabMeta ? (isEn ? tabMeta.en : tabMeta.ar) : activeTab}
              </div>
              <p className="text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                {tabMeta?.desc}
              </p>
            </div>

            {selectedProduct && (
              <div className="space-y-2.5 pb-3 border-b border-slate-200/70 dark:border-slate-800/70">
                <div className="text-[11px] font-semibold text-slate-400">
                  {isEn ? 'Active Product' : 'المنتج النشط'}
                </div>
                <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f131f]">
                  <img
                    src={selectedProduct.processedImageUrl || selectedProduct.imageUrl}
                    alt={selectedProduct.name}
                    referrerPolicy="no-referrer"
                    className="h-28 w-full object-cover"
                  />
                  <div className="p-2.5 space-y-1">
                    <div className="font-bold text-slate-900 dark:text-white truncate">{selectedProduct.name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedProduct.origin} · {selectedProduct.powerHp} · {selectedProduct.maxHeadM}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('studiovideo')}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600/15 border border-blue-500/30 py-1.5 text-[11px] font-bold text-blue-600 dark:text-blue-300 hover:bg-blue-600/25 cursor-pointer"
                  >
                    <Clapperboard className="h-3 w-3" />
                    {isEn ? 'Video' : 'فيديو'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('designstudio')}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-violet-600/15 border border-violet-500/30 py-1.5 text-[11px] font-bold text-violet-600 dark:text-violet-300 hover:bg-violet-600/25 cursor-pointer"
                  >
                    <Paintbrush className="h-3 w-3" />
                    {isEn ? 'Poster' : 'تصميم'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('quotes')}
                    className="col-span-2 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500/40 cursor-pointer"
                  >
                    <FileText className="h-3 w-3" />
                    {isEn ? 'Create Quote for Product' : 'إنشاء عرض سعر للمنتج'}
                  </button>
                </div>
              </div>
            )}

            {tabMeta?.steps && tabMeta.steps.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400">
                  {isEn ? 'Quick Guide' : 'خطوات سريعة'}
                </div>
                <ol className="space-y-1.5 text-[11.5px] text-slate-600 dark:text-slate-300 list-decimal list-inside">
                  {tabMeta.steps.map((s, i) => (
                    <li key={i} className="leading-relaxed">{s}</li>
                  ))}
                </ol>
              </div>
            )}
          </>
        )}

        {section === 'ai' && (
          <div className="space-y-3.5">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-400">
                {isEn ? 'Default Text AI Engine' : 'محرك النصوص الافتراضي'}
              </span>
              <select
                value={aiProvider}
                onChange={(e) => onChangeProvider(e.target.value as AIProvider)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
              >
                {PROVIDER_QUICK_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-400">
                {isEn ? 'Voice Engine (TTS)' : 'محرك التعليق الصوتي'}
              </span>
              <select
                value={voiceProvider}
                onChange={(e) => onChangeVoiceProvider(e.target.value as VoiceProvider)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value="google-ar-tts">Google Arabic TTS (مجاني)</option>
                <option value="pollinations-tts-alloy">Pollinations Alloy</option>
                <option value="browser-speech">Browser Speech (محلي)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-400">Ollama URL</span>
              <input
                type="text"
                dir="ltr"
                value={ollamaUrl}
                onChange={(e) => onChangeOllamaUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-1.5 font-mono text-[11px] text-slate-900 dark:text-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-400">Ollama Model</span>
              <input
                type="text"
                dir="ltr"
                value={ollamaModel}
                onChange={(e) => onChangeOllamaModel(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-2.5 py-1.5 font-mono text-[11px] text-slate-900 dark:text-white"
              />
            </label>

            <button
              type="button"
              onClick={() => onNavigate('ai')}
              className="w-full rounded-lg titan-btn-primary py-2 text-xs font-bold cursor-pointer"
            >
              {isEn ? 'Open AI Connect Studio' : 'إدارة جميع المزودين والمفاتيح'}
            </button>
          </div>
        )}

        {section === 'layers' && (
          <div className="space-y-3">
            <div className="text-[11px] font-bold text-slate-400">
              {isEn ? `Open Workspaces (${openTabs.length})` : `التبويبات المفتوحة (${openTabs.length})`}
            </div>
            <div className="space-y-1">
              {openTabs.map((t) => {
                const info = getTabInfo(t.id);
                const on = t.id === activeTab;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onNavigate(t.id)}
                    className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                      on
                        ? 'border-blue-500/40 bg-blue-500/12 text-blue-600 dark:text-blue-300 font-bold'
                        : 'border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="truncate">{info ? (isEn ? info.en : info.ar) : t.id}</span>
                    {t.pinned && <span className="text-[10px] text-blue-400">{isEn ? 'Pinned' : 'مثبت'}</span>}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/70 space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <div className="font-bold text-slate-400">{isEn ? 'Shortcuts' : 'اختصارات سريعة'}</div>
              <div className="flex justify-between"><span>{isEn ? 'Command Palette' : 'البحث والأوامر'}</span><kbd className="font-mono text-slate-300">Ctrl+K</kbd></div>
              <div className="flex justify-between"><span>{isEn ? 'Inspector' : 'لوحة الخصائص'}</span><kbd className="font-mono text-slate-300">Ctrl+I</kbd></div>
              <div className="flex justify-between"><span>{isEn ? 'Sidebar' : 'القائمة الجانبية'}</span><kbd className="font-mono text-slate-300">Ctrl+B</kbd></div>
              <div className="flex justify-between"><span>{isEn ? 'History Back' : 'رجوع'}</span><kbd className="font-mono text-slate-300">Alt+←</kbd></div>
            </div>
          </div>
        )}

        {section === 'sys' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400">
                {isEn ? 'Live Server Metrics' : 'بيانات الخادم الحقيقية'}
              </span>
              <button
                type="button"
                onClick={onRefreshMetrics}
                disabled={metricsLoading}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-500 hover:underline cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${metricsLoading ? 'animate-spin' : ''}`} />
                {isEn ? 'Refresh' : 'تحديث'}
              </button>
            </div>

            {metrics ? (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80 rounded-lg border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1019] text-[11.5px]">
                <div className="flex justify-between px-2.5 py-2"><span className="text-slate-500">Node.js</span><span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">{metrics.nodeVersion || '—'}</span></div>
                <div className="flex justify-between px-2.5 py-2"><span className="text-slate-500">{isEn ? 'Server RAM' : 'ذاكرة الخادم'}</span><span className="font-mono tabular-nums text-cyan-500">{metrics.procRssMb ?? '—'} MB</span></div>
                <div className="flex justify-between px-2.5 py-2"><span className="text-slate-500">{isEn ? 'Heap Used' : 'الذاكرة المستخدمة'}</span><span className="font-mono tabular-nums">{metrics.heapUsedMb ?? '—'} MB</span></div>
                <div className="flex justify-between px-2.5 py-2"><span className="text-slate-500">FFmpeg</span><span className={metrics.ffmpegAvailable ? 'text-emerald-500 font-bold' : 'text-amber-500 font-bold'}>{metrics.ffmpegAvailable ? (isEn ? 'Available' : 'متاح') : (isEn ? 'Missing' : 'غير متوفر')}</span></div>
                <div className="flex justify-between px-2.5 py-2"><span className="text-slate-500">{isEn ? 'Media Files' : 'ملفات الوسائط'}</span><span className="font-mono tabular-nums">{metrics.mediaCount ?? 0} ({metrics.mediaMb ?? 0} MB)</span></div>
                <div className="flex justify-between px-2.5 py-2"><span className="text-slate-500">{isEn ? 'Projects' : 'المشاريع'}</span><span className="font-mono tabular-nums">{metrics.projectsCount ?? 0}</span></div>
                <div className="flex justify-between px-2.5 py-2"><span className="text-slate-500">{isEn ? 'Workflows' : 'مسارات الأتمتة'}</span><span className="font-mono tabular-nums">{metrics.workflowsCount ?? 0}</span></div>
              </div>
            ) : (
              <p className="text-[11.5px] text-slate-500">{isEn ? 'Loading real metrics...' : 'جاري جلب قراءات الخادم...'}</p>
            )}

            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1019] p-2.5 cursor-pointer">
              <div>
                <div className="font-bold text-slate-800 dark:text-slate-100">{isEn ? '8GB RAM Lite Mode' : 'وضع الأداء لأجهزة 8GB'}</div>
                <div className="text-[10.5px] text-slate-500">{isEn ? 'Reduce blur & motion' : 'تقليل التأثيرات لتوفير الذاكرة'}</div>
              </div>
              <input
                type="checkbox"
                checked={lowRamMode}
                onChange={onToggleLowRam}
                className="h-4 w-4 accent-blue-500"
              />
            </label>
          </div>
        )}
      </div>
    </aside>
  );
};
