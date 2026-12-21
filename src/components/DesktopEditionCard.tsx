import React, { useEffect, useState } from 'react';
import {
  Bell,
  Download,
  FolderOpen,
  HardDrive,
  Monitor,
  Play,
  RefreshCw,
  ShieldCheck,
  Square,
  Stethoscope,
  Wrench,
} from 'lucide-react';
import type { NexusDesktopInfo, NexusDesktopPaths } from '../types/desktop.d.ts';

interface DesktopEditionCardProps {
  onDownload: (url: string, filename: string, key: string) => void;
  downloadingKey: string;
}

export const DesktopEditionCard: React.FC<DesktopEditionCardProps> = ({
  onDownload,
  downloadingKey,
}) => {
  const desktopApi = typeof window !== 'undefined' ? window.nexusDesktop : undefined;
  const isDesktop = Boolean(desktopApi?.isDesktop);
  const [info, setInfo] = useState<NexusDesktopInfo | null>(null);
  const [paths, setPaths] = useState<NexusDesktopPaths | null>(null);
  const [actionMsg, setActionMsg] = useState('');

  useEffect(() => {
    if (!desktopApi?.isDesktop) return;
    Promise.all([desktopApi.getAppInfo(), desktopApi.getUserDataPaths()])
      .then(([appInfo, appPaths]) => {
        setInfo(appInfo);
        setPaths(appPaths);
      })
      .catch(() => {
        // ignore
      });
  }, [desktopApi]);

  const handleOpenDir = async (dir: string | undefined, label: string) => {
    if (!desktopApi || !dir) return;
    await desktopApi.openPath(dir);
    setActionMsg(`تم فتح ${label}`);
  };

  const handleTestNotification = async () => {
    if (!desktopApi) return;
    const ok = await desktopApi.showNotification(
      'SAAD NEXUS',
      'إشعارات سطح المكتب تعمل بنجاح داخل استوديو جنة الحارث.',
    );
    setActionMsg(ok ? 'تم إرسال إشعار ويندوز بنجاح.' : 'النظام لا يدعم الإشعارات حالياً.');
  };

  const scriptButtons = [
    { key: 'build-bat', label: 'BUILD.bat (بناء EXE)', url: '/api/windows/script/build-bat', file: 'BUILD.bat', icon: HardDrive, cls: 'bg-sky-600 hover:bg-sky-500 text-white' },
    { key: 'install-bat', label: 'install.bat', url: '/api/windows/script/install-bat', file: 'install.bat', icon: Download, cls: 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700' },
    { key: 'start-bat-file', label: 'start.bat', url: '/api/windows/script/start-bat', file: 'start-janat-alhareth.bat', icon: Play, cls: 'bg-emerald-700 hover:bg-emerald-600 text-white' },
    { key: 'stop-bat', label: 'STOP.bat', url: '/api/windows/script/stop-bat', file: 'STOP.bat', icon: Square, cls: 'bg-rose-800 hover:bg-rose-700 text-white' },
    { key: 'restart-bat', label: 'RESTART.bat', url: '/api/windows/script/restart-bat', file: 'RESTART.bat', icon: RefreshCw, cls: 'bg-cyan-700 hover:bg-cyan-600 text-white' },
    { key: 'update-bat', label: 'UPDATE.bat', url: '/api/windows/script/update-bat', file: 'UPDATE.bat', icon: RefreshCw, cls: 'bg-indigo-700 hover:bg-indigo-600 text-white' },
    { key: 'diagnostics-bat', label: 'diagnostics.bat', url: '/api/windows/script/diagnostics-bat', file: 'diagnostics.bat', icon: Stethoscope, cls: 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700' },
    { key: 'repair-bat', label: 'repair.bat', url: '/api/windows/script/repair-bat', file: 'repair.bat', icon: Wrench, cls: 'bg-amber-700 hover:bg-amber-600 text-white' },
    { key: 'build-guide', label: 'دليل بناء EXE (.md)', url: '/api/windows/script/build-guide', file: 'BUILD_WINDOWS_AR.md', icon: Monitor, cls: 'bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-800/70' },
  ];

  return (
    <div className="rounded-2xl border border-sky-500/25 bg-[#090E1A] p-5 sm:p-6 text-slate-100 shadow-lg space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <img
            src="/nexus-icon.png"
            alt="SAAD NEXUS Icon"
            className="h-16 w-16 rounded-2xl border border-sky-400/30 object-cover shadow-md shrink-0"
          />
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                SAAD NEXUS — Desktop Edition v7.0
              </h2>
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                isDesktop
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
              }`}>
                <ShieldCheck className="w-3.5 h-3.5" />
                {isDesktop ? 'يعمل داخل تطبيق Windows' : 'وضع المتصفح (حزمة Electron جاهزة)'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
              {isDesktop
                ? `إصدار سطح مكتب فعلي لنظام ${info?.platform || 'windows'} (${info?.arch || 'x64'}) بدون كلمة مرور وبدون لوحة Admin، مع حفظ محلي آمن للبيانات والوسائط.`
                : 'بيئة العرض الحالية تعمل على Linux، لذا لا يُجمَّع ملف EXE هنا مباشرة. يمكنك استخراج SAAD_NEXUS_SETUP.exe و SAAD_NEXUS_PORTABLE.exe تلقائياً عبر GitHub Actions (workflow جاهز) أو محلياً على ويندوز عبر BUILD.bat مع خادم مدمج يعمل بدون Node.js.'}
            </p>
          </div>
        </div>

        <a
          href="/nexus-icon.png"
          download="SAAD-NEXUS-Icon.png"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-bold text-slate-100 hover:bg-slate-700 shrink-0"
        >
          <Download className="w-4 h-4 text-sky-400" />
          تحميل أيقونة البرنامج
        </a>
      </div>

      {isDesktop && paths && (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleOpenDir(paths.dataDir, 'مجلد البيانات والمشاريع')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-700 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
              فتح مجلد المشاريع والبيانات
            </button>
            <button
              type="button"
              onClick={() => handleOpenDir(paths.mediaDir, 'مكتبة الوسائط')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-700 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-emerald-400" />
              فتح مكتبة الوسائط
            </button>
            <button
              type="button"
              onClick={() => handleOpenDir(paths.exportsDir, 'مجلد التصدير')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-700 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
              فتح مجلد التصدير
            </button>
            <button
              type="button"
              onClick={handleTestNotification}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-600 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              اختبار إشعار ويندوز
            </button>
          </div>
          {actionMsg && <p className="text-xs font-semibold text-emerald-300">{actionMsg}</p>}
        </div>
      )}

      <div className="space-y-2.5 border-t border-slate-800 pt-4">
        <p className="text-xs font-bold text-slate-300">
          سكربتات ويندوز والتشغيل والبناء (جاهزة للتنزيل الفوري):
        </p>
        <div className="flex flex-wrap gap-2">
          {scriptButtons.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.key}
                type="button"
                disabled={downloadingKey === btn.key}
                onClick={() => onDownload(btn.url, btn.file, btn.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${btn.cls}`}
              >
                <Icon className="w-3.5 h-3.5" />
                {btn.label}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          ملاحظة: للبناء التلقائي بدون برامج محلية، زامن المشروع إلى GitHub ثم افتح تبويب{' '}
          <strong className="text-slate-200">Actions</strong> ←{' '}
          <strong className="text-sky-300">Build Windows EXE (SAAD NEXUS)</strong> ← وحمّل{' '}
          <span className="font-mono text-slate-200">SAAD_NEXUS_SETUP.exe</span> و{' '}
          <span className="font-mono text-slate-200">SAAD_NEXUS_PORTABLE.exe</span>.
        </p>
      </div>
    </div>
  );
};
