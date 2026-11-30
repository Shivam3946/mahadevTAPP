import React, { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import BilingualLabel from './BilingualLabel';
import { hashPinOrPassword, db } from '../db/db';

export default function LoginScreen({ onSuccess, onNotify }) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const auth = await db.authSettings.get('owner');
      const inputHash = await hashPinOrPassword(password);
      if (auth && inputHash === auth.passwordHash) {
        onSuccess();
        onNotify('Welcome to Mahadev Transport / महादेव ट्रांसपोर्ट में आपका स्वागत है');
      } else {
        onNotify('Incorrect password (default: mahadev123) / गलत पासवर्ड (डिफ़ॉल्ट: mahadev123)', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#111827] rounded-3xl shadow-2xl border border-slate-800 p-7">
        <div className="flex flex-col items-center text-center mb-6">
          <img
            src="/logo.svg"
            alt="Mahadev Transport"
            className="w-16 h-16 rounded-2xl border border-amber-400/70 mb-3 shadow-lg shadow-amber-500/10"
          />
          <BilingualLabel
            en="Mahadev Transport Login"
            hi="महादेव ट्रांसपोर्ट लॉगिन"
            size="xl"
            tone="dark"
            className="items-center text-center"
          />
          <p className="text-xs text-slate-400 mt-1.5">
            Default Password: <span className="font-mono font-semibold text-amber-300">mahadev123</span>
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <BilingualLabel
              en="Account Password"
              hi="अकाउंट पासवर्ड"
              size="sm"
              tone="dark"
              className="mb-1.5"
            />
            <div className="relative">
              <KeyRound className="w-4 h-4 text-amber-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password / पासवर्ड डालें"
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center gap-2 transition shadow-lg shadow-amber-500/20"
          >
            <ShieldCheck className="w-4 h-4 text-slate-950" />
            <BilingualLabel
              en={loading ? 'Unlocking...' : 'Unlock System'}
              hi={loading ? 'खुल रहा है...' : 'सिस्टम खोलें'}
              size="sm"
              tone="light"
            />
          </button>
        </form>
      </div>
    </div>
  );
}
