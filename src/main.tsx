import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

// الاستوديو هو التطبيق الرئيسي مباشرة بدون أي كلمة مرور أو بوابة أدمن
const StudioApp = lazy(() => import('./App.tsx'));
const CustomerSite = lazy(() => import('./customer/CustomerSite.tsx'));

const isStorefront = window.location.pathname.startsWith('/store');

const Loading = () => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#070B14] text-slate-300" dir="rtl">
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-700 border-t-sky-400" />
    <p className="text-sm font-semibold tracking-wide text-slate-400">جاري تشغيل استوديو جنة الحارث...</p>
  </div>
);

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={<Loading />}>
    {isStorefront ? <CustomerSite /> : <StudioApp />}
  </Suspense>,
);
