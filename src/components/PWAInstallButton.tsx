import React, { useState } from 'react';
import { Download, MonitorDown } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
        <MonitorDown className="w-4 h-4" />
        مثبت كبرنامج مستقل
      </span>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4" />
        {compact ? 'تثبيت على ويندوز' : 'تثبيت الأداة كبرنامج ويندوز'}
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <MonitorDown className="w-4 h-4 text-blue-700 dark:text-blue-400" />
        {compact ? 'تثبيت ويندوز' : 'تثبيت كبرنامج على ويندوز / الهاتف'}
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">تثبيت استوديو جنة الحارث كبرنامج مستقل</h3>
            {isIOS ? (
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                1. اضغط على زر <strong>المشاركة (Share)</strong> أسفل متصفح سفاري.
                <br />
                2. اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
              </p>
            ) : (
              <div className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  1. في متصفح <strong>Microsoft Edge</strong> أو <strong>Google Chrome</strong> على ويندوز، اضغط على
                  أيقونة التثبيت في شريط العنوان أو قائمة المتصفح.
                </p>
                <p>
                  2. اختر <strong>تطبيقات (Apps)</strong> ثم <strong>تثبيت هذا الموقع كتطبيق (Install this site as an app)</strong>.
                </p>
                <p>
                  3. أو حمّل ملف التشغيل المحلي <strong>start-janat-alhareth.bat</strong> من تبويب أداة ويندوز لتشغيله مباشرة بنقرة مزدوجة.
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-slate-900 dark:bg-blue-700 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-800 transition-colors cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/90 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 shadow-sm">
      الوضع المحلي غير المتصل — أدوات التصميم والمونتاج وOllama المحلي تعمل بشكل طبيعي
    </div>
  );
};
