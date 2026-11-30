import React, { useEffect, useState } from 'react';
import { ensureDefaultAuth } from './db/db';
import BrandHeader from './components/BrandHeader';
import LoginScreen from './components/LoginScreen';
import DispatchDashboard from './components/DispatchDashboard';
import PaymentVoucherModule from './components/PaymentVoucherModule';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    ensureDefaultAuth();
  }, []);

  const notify = (msg, type = 'info') => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev ? null : prev));
    }, 3200);
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col">
      <BrandHeader
        isAuthenticated={isAuthenticated}
        onLogout={() => {
          setIsAuthenticated(false);
          notify('Logged out / लॉगआउट हो गया');
        }}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onNotify={notify}
      />

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 no-print">
          <div
            className={`px-4 py-2.5 rounded-xl shadow-2xl text-xs font-bold text-white ${
              toast.type === 'error'
                ? 'bg-rose-600'
                : 'bg-slate-900 border border-amber-400/70 text-amber-200'
            }`}
          >
            {toast.msg}
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5">
        {!isAuthenticated ? (
          <LoginScreen onSuccess={() => setIsAuthenticated(true)} onNotify={notify} />
        ) : activeTab === 'dashboard' ? (
          <DispatchDashboard onNotify={notify} />
        ) : (
          <PaymentVoucherModule onNotify={notify} />
        )}
      </main>
    </div>
  );
}
