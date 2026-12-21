import React from 'react';
import { Cpu, Download, Globe, HeartPulse, Keyboard, Monitor, Palette, Zap } from 'lucide-react';
import type { NavTabId } from '../../data/siteHelp.ts';
import type { AIProvider, VoiceProvider } from '../../types.ts';
import type { SystemMetricsSnapshot } from '../titan/TitanInspector.tsx';

export type TitanAccent = 'blue' | 'violet' | 'cyan';

interface TitanSettingsProps {
  isDark: boolean;
  onToggleTheme: () => void;
  isEn: boolean;
  onToggleLang: () => void;
  accent: TitanAccent;
  onChangeAccent: (a: TitanAccent) => void;
  lowRamMode: boolean;
  onToggleLowRam: () => void;
  aiProvider: AIProvider;
  onChangeProvider: (p: AIProvider) => void;
  voiceProvider: VoiceProvider;
  onChangeVoiceProvider: (v: VoiceProvider) => void;
  metrics: SystemMetricsSnapshot | null;
  onNavigate: (id: NavTabId) => void;
}

export const TitanSettingsStudio: React.FC<TitanSettingsProps> = ({
  isDark,
  onToggleTheme,
  isEn,
  onToggleLang,
  accent,
  onChangeAccent,
  lowRamMode,
  onToggleLowRam,
  aiProvider,
  onChangeProvider,
  voiceProvider,
  onChangeVoiceProvider,
  metrics,
  onNavigate,
}) => {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Appearance */}
      <div className="studio-card p-5 space-y-4">
        <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
          <Palette className="h-4 w-4 text-violet-400" />
          <span>{isEn ? 'Appearance & Theme' : 'المظهر والألوان'}</span>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200">{isEn ? 'Color Mode' : 'وضع العرض'}</span>
          <button
            type="button"
            onClick={onToggleTheme}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {isDark ? (isEn ? 'Obsidian Dark' : 'داكن Obsidian') : (isEn ? 'Light Mode' : 'وضع فاتح')}
          </button>
        </div>

        <div className="space-y-2 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200 block">{isEn ? 'Primary Accent' : 'اللون الأساسي للواجهة'}</span>
          <div className="grid grid-cols-3 gap-2">
            {([
              ['blue', 'Electric Blue', 'bg-blue-600'],
              ['violet', 'Royal Violet', 'bg-violet-600'],
              ['cyan', 'Studio Cyan', 'bg-cyan-500'],
            ] as const).map(([id, label, swatch]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeAccent(id)}
                className={`flex items-center gap-2 rounded-lg border p-2 text-[11px] font-bold cursor-pointer ${
                  accent === id ? 'border-blue-500 bg-blue-500/12 text-slate-900 dark:text-white' : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                <span className={`h-3.5 w-3.5 rounded-full ${swatch}`} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
            <Globe className="h-3.5 w-3.5 text-blue-400" />
            {isEn ? 'Interface Language' : 'لغة الواجهة واتجاهها'}
          </span>
          <button
            type="button"
            onClick={onToggleLang}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-bold cursor-pointer"
          >
            {isEn ? 'English (LTR)' : 'العربية (RTL)'}
          </button>
        </div>
      </div>

      {/* Performance & AI Defaults */}
      <div className="studio-card p-5 space-y-4">
        <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
          <Zap className="h-4 w-4 text-cyan-400" />
          <span>{isEn ? 'Performance & AI Defaults' : 'الأداء والذكاء الافتراضي'}</span>
        </div>

        <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0e111a] p-3 cursor-pointer text-xs">
          <div>
            <div className="font-bold text-slate-900 dark:text-white">{isEn ? '8GB RAM Lite Mode' : 'وضع الأداء لأجهزة 8GB RAM'}</div>
            <div className="text-[11px] text-slate-500">{isEn ? 'Disables blur filters & heavy transitions' : 'يعطّل الضبابية والحركات الثقيلة لتخفيف الذاكرة'}</div>
          </div>
          <input type="checkbox" checked={lowRamMode} onChange={onToggleLowRam} className="h-4 w-4 accent-blue-500" />
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-500">{isEn ? 'Default Text AI' : 'محرك النصوص الافتراضي'}</span>
          <select
            value={aiProvider}
            onChange={(e) => onChangeProvider(e.target.value as AIProvider)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white"
          >
            <option value="auto-cascade">Auto Cascade (تلقائي)</option>
            <option value="pollinations-chat-fast">Pollinations Fast</option>
            <option value="pollinations-gpt41-mini">Pollinations GPT-4.1 Mini</option>
            <option value="ollama">Ollama (محلي)</option>
          </select>
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-500">{isEn ? 'Default Voice Engine' : 'محرك الصوت الافتراضي'}</span>
          <select
            value={voiceProvider}
            onChange={(e) => onChangeVoiceProvider(e.target.value as VoiceProvider)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10131d] px-3 py-2 text-xs text-slate-900 dark:text-white"
          >
            <option value="google-ar-tts">Google Arabic TTS</option>
            <option value="pollinations-tts-alloy">Pollinations Alloy</option>
            <option value="browser-speech">Browser Native Speech</option>
          </select>
        </label>
      </div>

      {/* Shortcuts */}
      <div className="studio-card p-5 space-y-3">
        <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
          <Keyboard className="h-4 w-4 text-blue-400" />
          <span>{isEn ? 'Keyboard Shortcuts' : 'اختصارات لوحة المفاتيح'}</span>
        </div>
        <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80 text-xs">
          {[
            [isEn ? 'Open Command Palette' : 'فتح البحث والأوامر السريعة', 'Ctrl + K'],
            [isEn ? 'Toggle Left Sidebar' : 'طي / توسيع القائمة الجانبية', 'Ctrl + B'],
            [isEn ? 'Toggle Right Inspector' : 'إظهار / إخفاء لوحة الخصائص', 'Ctrl + I'],
            [isEn ? 'Previous Workspace Tab' : 'الرجوع للتبويب السابق', 'Alt + Left'],
            [isEn ? 'Next Workspace Tab' : 'التقدم للتبويب التالي', 'Alt + Right'],
          ].map(([label, keys]) => (
            <div key={keys} className="flex items-center justify-between py-2">
              <span className="text-slate-600 dark:text-slate-300">{label}</span>
              <kbd className="rounded border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#10131d] px-2 py-0.5 font-mono text-[11px]">{keys}</kbd>
            </div>
          ))}
        </div>
      </div>

      {/* System & Storage Shortcuts */}
      <div className="studio-card p-5 space-y-3">
        <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
          <Monitor className="h-4 w-4 text-emerald-400" />
          <span>{isEn ? 'System & Desktop Edition' : 'النظام ونسخة سطح المكتب'}</span>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 tabular-nums">
          <div>Node.js: <strong className="font-mono text-slate-800 dark:text-slate-200">{metrics?.nodeVersion || '—'}</strong></div>
          <div>RAM RSS: <strong className="font-mono text-cyan-400">{metrics?.procRssMb ?? '—'} MB</strong></div>
          <div>Media Files: <strong className="font-mono text-slate-800 dark:text-slate-200">{metrics?.mediaCount ?? 0}</strong></div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('ai')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-bold cursor-pointer"
          >
            <Cpu className="h-3.5 w-3.5 text-blue-400" />
            {isEn ? 'AI Connect' : 'إدارة المزودين'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('doctor')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-bold cursor-pointer"
          >
            <HeartPulse className="h-3.5 w-3.5 text-emerald-400" />
            {isEn ? 'Run Diagnostics' : 'فحص النظام'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('windows')}
            className="inline-flex items-center gap-1.5 rounded-lg titan-btn-primary px-3 py-2 text-xs font-bold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            {isEn ? 'Windows EXE & Scripts' : 'ملفات Windows وEXE'}
          </button>
        </div>
      </div>
    </div>
  );
};
