import React, { useEffect, useState } from 'react';
import { Wifi, WifiOff, Lock, LogOut, Download, Upload } from 'lucide-react';
import BilingualLabel from './BilingualLabel';
import { exportFullJSONBackup, importFullJSONBackup } from '../db/db';

export default function BrandHeader({
  isAuthenticated,
  onLogout,
  activeTab,
  setActiveTab,
  onNotify
}) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const handleRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importFullJSONBackup(file);
      onNotify('Backup restored safely! / बैकअप सफलतापूर्वक रिस्टोर हो गया!');
    } catch {
      onNotify('Invalid JSON backup file / अमान्य बैकअप फ़ाइल', 'error');
    }
    e.target.value = '';
  };

  return (
    <header className="bg-[#0d1322]/95 backdrop-blur-md text-slate-100 border-b border-slate-800/90 sticky top-0 z-30 shadow-lg shadow-black/40 no-print">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src="/logo.svg"
            alt="Mahadev Transport Logo"
            className="w-12 h-12 rounded-2xl border border-amber-400/60 bg-slate-900 p-0.5 shrink-0 shadow-md shadow-amber-500/10"
          />
          <div>
            <BilingualLabel
              en="Mahadev Transport"
              hi="महादेव ट्रांसपोर्ट"
              size="lg"
              tone="dark"
            />
            <p className="text-[11px] text-amber-300/90 mt-0.5 font-medium">
              Offline-First Dispatch & Voucher System • ऑफ़लाइन सुरक्षित सिस्टम
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${
              isOnline
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60'
                : 'bg-amber-950/80 text-amber-300 border-amber-700/60'
            }`}
          >
            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>
              {isOnline
                ? 'Offline DB Ready • लोकल DB सक्रिय'
                : '100% Offline • ऑफ़लाइन मोड'}
            </span>
          </span>

          <button
            type="button"
            onClick={async () => {
              await exportFullJSONBackup();
              onNotify('Full JSON backup downloaded / पूरा JSON बैकअप डाउनलोड हो गया');
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 inline-flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <BilingualLabel en="JSON Backup" hi="JSON बैकअप" size="xs" tone="dark" />
          </button>

          <label className="px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 inline-flex items-center gap-1.5 cursor-pointer transition">
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            <BilingualLabel en="Restore" hi="रिस्टोर" size="xs" tone="dark" />
            <input
              type="file"
              accept="application/json"
              onChange={handleRestoreFile}
              className="hidden"
            />
          </label>

          {isAuthenticated ? (
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white inline-flex items-center gap-1.5 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <BilingualLabel en="Logout" hi="लॉगआउट" size="xs" tone="dark" />
            </button>
          ) : (
            <span className="px-3 py-1.5 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-300 inline-flex items-center gap-1 text-xs">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              Locked • लॉक
            </span>
          )}
        </div>
      </div>

      {/* Main Module Navigation Tabs */}
      <div className="bg-[#090d16]/90 border-t border-slate-800/80">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 flex flex-wrap gap-2 py-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`px-4 py-2 rounded-xl transition ${
              activeTab === 'dashboard'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                : 'bg-slate-900 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <BilingualLabel
              en="Dispatch & Billing Dashboard"
              hi="डिस्पैच व बिलिंग डैशबोर्ड"
              size="sm"
              tone={activeTab === 'dashboard' ? 'light' : 'dark'}
            />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('voucher')}
            className={`px-4 py-2 rounded-xl transition ${
              activeTab === 'voucher'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                : 'bg-slate-900 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <BilingualLabel
              en="Payment Voucher & Routes"
              hi="पेमेंट वाउचर व रूट"
              size="sm"
              tone={activeTab === 'voucher' ? 'light' : 'dark'}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
