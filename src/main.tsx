import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { AdminGate } from './components/AdminGate.tsx';
import './index.css';

// تقسيم الكود: الزبون ما يحمّل كود لوحة الأدمن (أخف وأسرع)
const AdminApp = lazy(() => import('./App.tsx'));
const CustomerSite = lazy(() => import('./customer/CustomerSite.tsx'));

const isAdmin = window.location.pathname.startsWith('/admin');

const Loading = () => (
  <div className="flex min-h-screen items-center justify-center text-sm font-semibold text-slate-500">جاري التحميل...</div>
);

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={<Loading />}>
    {isAdmin ? (
      <AdminGate>
        <AdminApp />
      </AdminGate>
    ) : (
      <CustomerSite />
    )}
  </Suspense>,
);
