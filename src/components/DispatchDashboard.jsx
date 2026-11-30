import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  RotateCcw,
  Printer,
  Edit3,
  Archive,
  Trash2,
  FileSpreadsheet,
  KeyRound,
  TableProperties,
  ChevronDown,
  ChevronUp,
  CheckCircle2
} from 'lucide-react';
import BilingualLabel from './BilingualLabel';
import {
  db,
  getTodayISO,
  sanitizeDate,
  downloadCSV,
  hashPinOrPassword
} from '../db/db';

const EMPTY_FORM = {
  id: null,
  srNo: '',
  challanNo: '',
  date: getTodayISO(),
  partyRoute: '',
  vehicleNo: '',
  driverName: '',
  material: '',
  qty: '',
  rate: '',
  driverAdvance: '',
  diesel: '',
  partyAdvance: '',
  biltyCharge: '',
  accountTransfer: '',
  receivedAmount: '',
  paymentStatus: 'Pending',
  notes: ''
};

function calcDispatchTotals(d) {
  const qty = Number(d.qty) || 0;
  const rate = Number(d.rate) || 0;
  const freight = qty && rate ? qty * rate : Number(d.manualFreight) || 0;
  const driverAdvance = Number(d.driverAdvance) || 0;
  const diesel = Number(d.diesel) || 0;
  const partyAdvance = Number(d.partyAdvance) || 0;
  const biltyCharge = Number(d.biltyCharge) || 0;
  const accountTransfer = Number(d.accountTransfer) || 0;
  const deductions =
    driverAdvance + diesel + partyAdvance + biltyCharge + accountTransfer;
  const netBalance = freight - deductions;
  const received = Number(d.receivedAmount) || 0;
  const pending = Math.max(0, netBalance - received);
  return {
    freight,
    deductions,
    netBalance,
    received,
    pending
  };
}

export default function DispatchDashboard({ onNotify }) {
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const [openRecords, setOpenRecords] = useState(false);
  const [openCustomRegister, setOpenCustomRegister] = useState(false);
  const [openPasswordBox, setOpenPasswordBox] = useState(false);

  const [showRegisterPrint, setShowRegisterPrint] = useState(false);
  const [printSingleRecord, setPrintSingleRecord] = useState(null);

  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');

  const [customColumns, setCustomColumns] = useState([]);
  const [customRows, setCustomRows] = useState([]);
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState('text');
  const [newCustomRow, setNewCustomRow] = useState({});

  const loadAll = async () => {
    const all = await db.dispatches.orderBy('id').reverse().toArray();
    setRecords(all);
    const cols = await db.customColumns.orderBy('order').toArray();
    setCustomColumns(cols);
    const cRows = await db.customRows.orderBy('id').reverse().toArray();
    setCustomRows(cRows);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const generateNextAutoNumbers = async () => {
    const all = await db.dispatches.toArray();
    const nextNum = all.length + 1;
    return {
      srNo: String(nextNum).padStart(3, '0'),
      challanNo: `MT-CH-${String(1000 + nextNum)}`
    };
  };

  useEffect(() => {
    (async () => {
      if (!form.id && !form.srNo && !form.challanNo) {
        const auto = await generateNextAutoNumbers();
        setForm((prev) => ({
          ...prev,
          srNo: prev.srNo || auto.srNo,
          challanNo: prev.challanNo || auto.challanNo
        }));
      }
    })();
  }, [records.length]);

  const liveCalc = useMemo(() => calcDispatchTotals(form), [form]);

  const activeRecords = useMemo(
    () => records.filter((r) => !r.isArchived),
    [records]
  );

  const kpis = useMemo(() => {
    return activeRecords.reduce(
      (acc, item) => {
        const t = calcDispatchTotals(item);
        acc.totalDispatches += 1;
        acc.totalFreight += t.freight;
        acc.totalDeductions += t.deductions;
        acc.netPayable += t.netBalance;
        acc.partyReceived += t.received;
        acc.partyPending += t.pending;
        return acc;
      },
      {
        totalDispatches: 0,
        totalFreight: 0,
        totalDeductions: 0,
        netPayable: 0,
        partyReceived: 0,
        partyPending: 0
      }
    );
  }, [activeRecords]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (Boolean(r.isArchived) !== showArchived) return false;
      if (statusFilter !== 'ALL' && r.paymentStatus !== statusFilter) return false;
      const safeDate = sanitizeDate(r.date);
      if (fromDate && safeDate < fromDate) return false;
      if (toDate && safeDate > toDate) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${r.srNo || ''} ${r.challanNo || ''} ${r.partyRoute || ''} ${
          r.vehicleNo || ''
        } ${r.driverName || ''} ${r.material || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, showArchived, statusFilter, fromDate, toDate, searchQuery]);

  const handleSaveDispatch = async (e) => {
    e.preventDefault();
    const cleanDate = sanitizeDate(form.date);
    const auto = await generateNextAutoNumbers();
    const payload = {
      srNo: form.srNo.trim() || auto.srNo,
      challanNo: form.challanNo.trim() || auto.challanNo,
      date: cleanDate,
      partyRoute: form.partyRoute.trim(),
      vehicleNo: form.vehicleNo.trim().toUpperCase(),
      driverName: form.driverName.trim(),
      material: form.material.trim(),
      qty: form.qty,
      rate: form.rate,
      driverAdvance: form.driverAdvance,
      diesel: form.diesel,
      partyAdvance: form.partyAdvance,
      biltyCharge: form.biltyCharge,
      accountTransfer: form.accountTransfer,
      receivedAmount: form.receivedAmount,
      paymentStatus: form.paymentStatus || 'Pending',
      notes: form.notes.trim(),
      isArchived: false,
      updatedAt: new Date().toISOString()
    };

    if (form.id) {
      await db.dispatches.update(form.id, payload);
      onNotify('Dispatch updated / डिस्पैच अपडेट हो गया');
    } else {
      await db.dispatches.add({
        ...payload,
        createdAt: new Date().toISOString()
      });
      onNotify('Dispatch saved offline / डिस्पैच ऑफ़लाइन सेव हो गया');
    }

    const nextAuto = await generateNextAutoNumbers();
    setForm({
      ...EMPTY_FORM,
      date: cleanDate,
      srNo: String(Number(nextAuto.srNo) + (form.id ? 0 : 1)).padStart(3, '0'),
      challanNo: `MT-CH-${1000 + records.length + (form.id ? 0 : 1)}`
    });
    setOpenRecords(true);
    await loadAll();
  };

  const handleEditRecord = (rec) => {
    setForm({
      ...EMPTY_FORM,
      ...rec,
      date: sanitizeDate(rec.date)
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    onNotify('Loaded record for editing / रिकॉर्ड एडिट के लिए लोड हो गया');
  };

  const handleArchiveToggle = async (rec) => {
    await db.dispatches.update(rec.id, {
      isArchived: !rec.isArchived,
      updatedAt: new Date().toISOString()
    });
    onNotify(
      !rec.isArchived
        ? 'Moved to Archive / आर्काइव में भेजा गया'
        : 'Restored from Archive / आर्काइव से वापस लाया गया'
    );
    await loadAll();
  };

  const handlePermanentDelete = async (rec) => {
    const ok = window.confirm(
      `Permanently delete Challan ${rec.challanNo || rec.srNo}?
क्या आप चालान ${
        rec.challanNo || rec.srNo
      } को हमेशा के लिए डिलीट करना चाहते हैं?`
    );
    if (!ok) return;
    await db.dispatches.delete(rec.id);
    onNotify('Record permanently deleted / रिकॉर्ड स्थायी रूप से डिलीट हो गया');
    await loadAll();
  };

  const handleInlinePaymentUpdate = async (rec, newReceived, newStatus) => {
    await db.dispatches.update(rec.id, {
      receivedAmount: newReceived,
      paymentStatus: newStatus,
      updatedAt: new Date().toISOString()
    });
    await loadAll();
    onNotify('Payment updated / पेमेंट अपडेट हो गया');
  };

  const handleExportDispatchCSV = () => {
    const headers = [
      'Sr No',
      'Challan No',
      'Date (YYYY-MM-DD)',
      'Party / Route',
      'Vehicle No',
      'Driver',
      'Material',
      'Qty',
      'Rate',
      'Freight',
      'Driver Advance',
      'Diesel',
      'Party Advance',
      'Bilty Charge',
      'A/c Transfer',
      'Total Deductions',
      'Net Payable',
      'Party Received',
      'Party Pending',
      'Status'
    ];
    const rows = filteredRecords.map((r) => {
      const t = calcDispatchTotals(r);
      return [
        r.srNo || '',
        r.challanNo || '',
        sanitizeDate(r.date),
        r.partyRoute || '',
        r.vehicleNo || '',
        r.driverName || '',
        r.material || '',
        r.qty || 0,
        r.rate || 0,
        t.freight,
        r.driverAdvance || 0,
        r.diesel || 0,
        r.partyAdvance || 0,
        r.biltyCharge || 0,
        r.accountTransfer || 0,
        t.deductions,
        t.netBalance,
        t.received,
        t.pending,
        r.paymentStatus || 'Pending'
      ];
    });
    downloadCSV('mahadev-transport-dispatches', headers, rows);
    onNotify('CSV exported with exact YYYY-MM-DD dates / CSV डाउनलोड हो गई');
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    const auth = await db.authSettings.get('owner');
    const oldHash = await hashPinOrPassword(oldPass);
    if (!auth || oldHash !== auth.passwordHash) {
      onNotify('Current password is incorrect / पुराना पासवर्ड गलत है', 'error');
      return;
    }
    if (newPass.trim().length < 4) {
      onNotify('New password must be at least 4 characters / नया पासवर्ड कम से कम 4 अक्षर का हो', 'error');
      return;
    }
    const nextHash = await hashPinOrPassword(newPass);
    await db.authSettings.put({
      ...auth,
      passwordHash: nextHash,
      updatedAt: new Date().toISOString()
    });
    setOldPass('');
    setNewPass('');
    onNotify('Password changed successfully / पासवर्ड सफलतापूर्वक बदल गया');
  };

  const handleAddCustomColumn = async (e) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    await db.customColumns.add({
      name: newColName.trim(),
      type: newColType,
      order: customColumns.length + 1
    });
    setNewColName('');
    await loadAll();
    onNotify('Custom column added / कस्टम कॉलम जुड़ गया');
  };

  const handleDeleteCustomColumn = async (id) => {
    await db.customColumns.delete(id);
    await loadAll();
    onNotify('Custom column removed / कस्टम कॉलम हटा दिया गया');
  };

  const handleSaveCustomRow = async (e) => {
    e.preventDefault();
    await db.customRows.add({
      date: getTodayISO(),
      values: newCustomRow,
      updatedAt: new Date().toISOString()
    });
    setNewCustomRow({});
    await loadAll();
    onNotify('Custom row saved / कस्टम रो सेव हो गई');
  };

  const handleDeleteCustomRow = async (id) => {
    await db.customRows.delete(id);
    await loadAll();
    onNotify('Custom row deleted / कस्टम रो डिलीट हो गई');
  };

  const kpiCards = [
    {
      en: 'Total Dispatches',
      hi: 'कुल डिस्पैच',
      val: kpis.totalDispatches,
      isMoney: false,
      accent: 'border-l-amber-400',
      valueColor: 'text-white'
    },
    {
      en: 'Total Freight',
      hi: 'कुल भाड़ा',
      val: kpis.totalFreight,
      isMoney: true,
      accent: 'border-l-sky-400',
      valueColor: 'text-sky-300'
    },
    {
      en: 'Total Deductions',
      hi: 'कुल कटौती / एडवांस',
      val: kpis.totalDeductions,
      isMoney: true,
      accent: 'border-l-orange-400',
      valueColor: 'text-orange-300'
    },
    {
      en: 'Net Payable Balance',
      hi: 'शुद्ध देय बैलेंस',
      val: kpis.netPayable,
      isMoney: true,
      accent: 'border-l-indigo-400',
      valueColor: 'text-indigo-300'
    },
    {
      en: 'Party Received',
      hi: 'पार्टी से प्राप्त',
      val: kpis.partyReceived,
      isMoney: true,
      accent: 'border-l-emerald-400',
      valueColor: 'text-emerald-300'
    },
    {
      en: 'Party Pending',
      hi: 'पार्टी बकाया',
      val: kpis.partyPending,
      isMoney: true,
      accent: 'border-l-rose-400',
      valueColor: 'text-rose-300'
    }
  ];

  const inputClass =
    'w-full px-3 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700 text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 transition';

  return (
    <div className="space-y-6">
      {/* Single Challan Print Modal */}
      {printSingleRecord && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-slate-700 text-slate-100 rounded-2xl max-w-2xl w-full p-6 shadow-2xl print-only-block sm:block">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-3">
                <img src="/logo.svg" alt="Logo" className="w-10 h-10 rounded-lg" />
                <BilingualLabel
                  en={`Mahadev Transport — Challan ${printSingleRecord.challanNo || ''}`}
                  hi={`महादेव ट्रांसपोर्ट — चालान ${printSingleRecord.challanNo || ''}`}
                  size="lg"
                  tone="dark"
                />
              </div>
              <div className="flex gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  Print / प्रिंट
                </button>
                <button
                  type="button"
                  onClick={() => setPrintSingleRecord(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 text-xs font-semibold"
                >
                  Close / बंद करें
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <div><span className="text-slate-400 block text-xs">Sr. No / क्रम संख्या</span>{printSingleRecord.srNo}</div>
              <div><span className="text-slate-400 block text-xs">Date / तारीख</span>{sanitizeDate(printSingleRecord.date)}</div>
              <div><span className="text-slate-400 block text-xs">Vehicle No / गाड़ी नंबर</span>{printSingleRecord.vehicleNo || '-'}</div>
              <div className="col-span-2"><span className="text-slate-400 block text-xs">Party / Route / पार्टी व रूट</span>{printSingleRecord.partyRoute || '-'}</div>
              <div><span className="text-slate-400 block text-xs">Driver / ड्राइवर</span>{printSingleRecord.driverName || '-'}</div>
            </div>
            {(() => {
              const t = calcDispatchTotals(printSingleRecord);
              return (
                <div className="mt-4 pt-4 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-900 p-3.5 rounded-xl">
                  <div><span className="text-xs text-slate-400 block">Freight / भाड़ा</span><strong>₹{t.freight.toLocaleString('en-IN')}</strong></div>
                  <div><span className="text-xs text-slate-400 block">Deductions / कटौती</span><strong>₹{t.deductions.toLocaleString('en-IN')}</strong></div>
                  <div><span className="text-xs text-slate-400 block">Net Balance / शुद्ध शेष</span><strong>₹{t.netBalance.toLocaleString('en-IN')}</strong></div>
                  <div><span className="text-xs text-slate-400 block">Pending / बकाया</span><strong>₹{t.pending.toLocaleString('en-IN')}</strong></div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* 6 KPI Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 no-print">
        {kpiCards.map((card) => (
          <div
            key={card.en}
            className={`bg-[#111827] rounded-2xl p-4 shadow-md border border-slate-800/90 border-l-4 ${card.accent} hover:border-slate-700 transition`}
          >
            <BilingualLabel en={card.en} hi={card.hi} size="xs" tone="dark" />
            <div className={`mt-2.5 text-lg sm:text-xl font-extrabold ${card.valueColor}`}>
              {card.isMoney ? `₹${card.val.toLocaleString('en-IN')}` : card.val}
            </div>
          </div>
        ))}
      </section>

      {/* Add Challan & Dispatch Form */}
      <section className="bg-[#111827] rounded-2xl shadow-lg border border-slate-800/90 p-4 sm:p-6 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-800">
          <BilingualLabel
            en={form.id ? 'Edit Dispatch & Challan' : 'Add Challan & Dispatch (All Fields Optional)'}
            hi={form.id ? 'डिस्पैच व चालान एडिट करें' : 'नया चालान व डिस्पैच जोड़ें (सभी फ़ील्ड वैकल्पिक)'}
            size="lg"
            tone="dark"
          />
          {form.id && (
            <button
              type="button"
              onClick={() => setForm({ ...EMPTY_FORM, date: getTodayISO() })}
              className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
            >
              Cancel Edit / एडिट रद्द करें
            </button>
          )}
        </div>

        <form onSubmit={handleSaveDispatch} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
            <div>
              <BilingualLabel en="Auto Sr. No." hi="ऑटो क्रम संख्या" size="xs" tone="dark" className="mb-1" />
              <input
                type="text"
                value={form.srNo}
                onChange={(e) => setForm({ ...form, srNo: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <BilingualLabel en="Auto Challan No." hi="ऑटो चालान नंबर" size="xs" tone="dark" className="mb-1" />
              <input
                type="text"
                value={form.challanNo}
                onChange={(e) => setForm({ ...form, challanNo: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <BilingualLabel en="Date" hi="तारीख" size="xs" tone="dark" className="mb-1" />
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <BilingualLabel en="Vehicle No." hi="गाड़ी नंबर" size="xs" tone="dark" className="mb-1" />
              <input
                type="text"
                value={form.vehicleNo}
                onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })}
                placeholder="e.g. UP60AT1234"
                className={`${inputClass} uppercase`}
              />
            </div>

            <div className="sm:col-span-2">
              <BilingualLabel en="Party / Route" hi="पार्टी / रूट" size="xs" tone="dark" className="mb-1" />
              <input
                type="text"
                value={form.partyRoute}
                onChange={(e) => setForm({ ...form, partyRoute: e.target.value })}
                placeholder="Party name or route / पार्टी या रूट"
                className={inputClass}
              />
            </div>
            <div>
              <BilingualLabel en="Qty (Weight/Units)" hi="मात्रा (Qty)" size="xs" tone="dark" className="mb-1" />
              <input
                type="number"
                step="any"
                value={form.qty}
                onChange={(e) => setForm({ ...form, qty: e.target.value })}
                placeholder="0"
                className={inputClass}
              />
            </div>
            <div>
              <BilingualLabel en="Rate (₹)" hi="रेट (₹)" size="xs" tone="dark" className="mb-1" />
              <input
                type="number"
                step="any"
                value={form.rate}
                onChange={(e) => setForm({ ...form, rate: e.target.value })}
                placeholder="0"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 pt-3 border-t border-slate-800">
            <div>
              <BilingualLabel en="Driver Advance (₹)" hi="ड्राइवर एडवांस" size="xs" tone="dark" className="mb-1" />
              <input
                type="number"
                step="any"
                value={form.driverAdvance}
                onChange={(e) => setForm({ ...form, driverAdvance: e.target.value })}
                placeholder="0"
                className={inputClass}
              />
            </div>
            <div>
              <BilingualLabel en="Diesel (₹)" hi="डीज़ल" size="xs" tone="dark" className="mb-1" />
              <input
                type="number"
                step="any"
                value={form.diesel}
                onChange={(e) => setForm({ ...form, diesel: e.target.value })}
                placeholder="0"
                className={inputClass}
              />
            </div>
            <div>
              <BilingualLabel en="Party Advance (₹)" hi="पार्टी एडवांस" size="xs" tone="dark" className="mb-1" />
              <input
                type="number"
                step="any"
                value={form.partyAdvance}
                onChange={(e) => setForm({ ...form, partyAdvance: e.target.value })}
                placeholder="0"
                className={inputClass}
              />
            </div>
            <div>
              <BilingualLabel en="Bilty Charge (₹)" hi="बिल्टी चार्ज" size="xs" tone="dark" className="mb-1" />
              <input
                type="number"
                step="any"
                value={form.biltyCharge}
                onChange={(e) => setForm({ ...form, biltyCharge: e.target.value })}
                placeholder="0"
                className={inputClass}
              />
            </div>
            <div>
              <BilingualLabel en="A/c Transfer (₹)" hi="अकाउंट ट्रांसफर" size="xs" tone="dark" className="mb-1" />
              <input
                type="number"
                step="any"
                value={form.accountTransfer}
                onChange={(e) => setForm({ ...form, accountTransfer: e.target.value })}
                placeholder="0"
                className={inputClass}
              />
            </div>
          </div>

          {/* Live Auto-Calculation Bar */}
          <div className="bg-slate-950 border border-slate-800 text-white rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 items-center">
            <div>
              <span className="text-[11px] text-slate-400 block">Freight (Qty × Rate) • भाड़ा</span>
              <span className="text-base font-extrabold text-amber-300">
                ₹{liveCalc.freight.toLocaleString('en-IN')}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Total Deductions • कुल कटौती</span>
              <span className="text-base font-extrabold text-rose-300">
                ₹{liveCalc.deductions.toLocaleString('en-IN')}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Net Balance • शुद्ध बैलेंस</span>
              <span className="text-base font-extrabold text-emerald-300">
                ₹{liveCalc.netBalance.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold inline-flex items-center justify-center gap-2 transition shadow-md shadow-amber-500/20"
              >
                <Plus className="w-4 h-4" />
                <span>{form.id ? 'Update • अपडेट करें' : 'Save Dispatch • सेव करें'}</span>
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* On-Demand Section Toggle Buttons */}
      <section className="flex flex-wrap gap-3 no-print">
        <button
          type="button"
          onClick={() => setOpenRecords((v) => !v)}
          className="px-4 py-2.5 rounded-xl bg-[#111827] hover:bg-slate-800 border border-slate-700/90 shadow-sm inline-flex items-center gap-2 transition"
        >
          <BilingualLabel
            en="Saved Dispatch & Billing Records"
            hi="सेव किए गए डिस्पैच व बिलिंग रिकॉर्ड"
            size="sm"
            tone="dark"
          />
          {openRecords ? <ChevronUp className="w-4 h-4 text-amber-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>

        <button
          type="button"
          onClick={() => setOpenCustomRegister((v) => !v)}
          className="px-4 py-2.5 rounded-xl bg-[#111827] hover:bg-slate-800 border border-slate-700/90 shadow-sm inline-flex items-center gap-2 transition"
        >
          <TableProperties className="w-4 h-4 text-indigo-400" />
          <BilingualLabel
            en="Custom Register Builder"
            hi="कस्टम रजिस्टर बिल्डर"
            size="sm"
            tone="dark"
          />
          {openCustomRegister ? <ChevronUp className="w-4 h-4 text-amber-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>

        <button
          type="button"
          onClick={() => setOpenPasswordBox((v) => !v)}
          className="px-4 py-2.5 rounded-xl bg-[#111827] hover:bg-slate-800 border border-slate-700/90 shadow-sm inline-flex items-center gap-2 transition"
        >
          <KeyRound className="w-4 h-4 text-amber-400" />
          <BilingualLabel
            en="Set / Change Password"
            hi="पासवर्ड सेट / बदलें"
            size="sm"
            tone="dark"
          />
          {openPasswordBox ? <ChevronUp className="w-4 h-4 text-amber-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>

        <button
          type="button"
          onClick={() => setShowRegisterPrint((v) => !v)}
          className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md shadow-amber-500/15 inline-flex items-center gap-2 ml-auto transition"
        >
          <Printer className="w-4 h-4 text-slate-950" />
          <BilingualLabel
            en="16-Column Register Print"
            hi="16-कॉलम रजिस्टर प्रिंट"
            size="sm"
            tone="light"
          />
        </button>
      </section>

      {/* 16-Column Register Print View */}
      {showRegisterPrint && (
        <section className="bg-[#111827] rounded-2xl border border-slate-800 p-4 shadow-lg overflow-x-auto print-only-block sm:block">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-800">
            <BilingualLabel
              en="Mahadev Transport — 16-Column Register"
              hi="महादेव ट्रांसपोर्ट — 16-कॉलम रजिस्टर"
              size="lg"
              tone="dark"
            />
            <div className="flex gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Print Register / रजिस्टर प्रिंट करें
              </button>
              <button
                type="button"
                onClick={() => setShowRegisterPrint(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 text-xs font-semibold"
              >
                Hide / छुपाएं
              </button>
            </div>
          </div>

          <table className="w-full text-[11px] border-collapse border border-slate-700 text-slate-200">
            <thead className="bg-slate-900 text-amber-300">
              <tr>
                {[
                  'Sr',
                  'Challan',
                  'Date',
                  'Party/Route',
                  'Vehicle',
                  'Qty',
                  'Rate',
                  'Freight',
                  'Dr.Adv',
                  'Diesel',
                  'Pt.Adv',
                  'Bilty',
                  'A/c Trf',
                  'Deduct',
                  'Net Bal',
                  'Status'
                ].map((col) => (
                  <th key={col} className="border border-slate-700 px-1.5 py-1.5 text-left">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRecords.map((r) => {
                const t = calcDispatchTotals(r);
                return (
                  <tr key={r.id} className="hover:bg-slate-900/60">
                    <td className="border border-slate-800 px-1.5 py-1">{r.srNo}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{r.challanNo}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{sanitizeDate(r.date)}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{r.partyRoute}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{r.vehicleNo}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{r.qty || 0}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{r.rate || 0}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{t.freight}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{r.driverAdvance || 0}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{r.diesel || 0}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{r.partyAdvance || 0}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{r.biltyCharge || 0}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{r.accountTransfer || 0}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{t.deductions}</td>
                    <td className="border border-slate-800 px-1.5 py-1 font-bold text-emerald-300">{t.netBalance}</td>
                    <td className="border border-slate-800 px-1.5 py-1">{r.paymentStatus}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* Saved Dispatch & Billing Records Panel */}
      {openRecords && (
        <section className="bg-[#111827] rounded-2xl border border-slate-800 p-4 sm:p-6 shadow-lg space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <BilingualLabel
              en="Saved Dispatch & Billing Records"
              hi="सेव किए गए डिस्पैच व बिलिंग रिकॉर्ड"
              size="lg"
              tone="dark"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportDispatchCSV}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center gap-1.5 transition"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <BilingualLabel en="Export CSV" hi="CSV डाउनलोड" size="xs" tone="dark" />
              </button>
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
              >
                {showArchived ? 'Active Records / सक्रिय रिकॉर्ड' : 'Archived / आर्काइव देखें'}
              </button>
            </div>
          </div>

          {/* Search, Status & Date Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-950/80 p-3.5 rounded-xl border border-slate-800">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search vehicle, challan, party/route..."
                className={`${inputClass} pl-9`}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={inputClass}
            >
              <option value="ALL">All Status / सभी स्टेटस</option>
              <option value="Pending">Pending / बकाया</option>
              <option value="Partial">Partial / आंशिक</option>
              <option value="Settled">Settled / पूरा हुआ</option>
            </select>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From Date"
              className={inputClass}
            />

            <div className="flex gap-2">
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="To Date"
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                  setFromDate('');
                  setToDate('');
                }}
                title="Reset Filters / फ़िल्टर रीसेट"
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Records Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-900 text-slate-300 text-xs border-b border-slate-800">
                  <th className="p-2.5 text-left">Sr / Challan</th>
                  <th className="p-2.5 text-left">Date / तारीख</th>
                  <th className="p-2.5 text-left">Party / Route & Vehicle</th>
                  <th className="p-2.5 text-right">Net Bal / शुद्ध</th>
                  <th className="p-2.5 text-left">Inline Payment Update</th>
                  <th className="p-2.5 text-right">Actions / कार्य</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-slate-400">
                      No matching records found / कोई रिकॉर्ड नहीं मिला
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const t = calcDispatchTotals(rec);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-900/60 transition">
                        <td className="p-2.5 font-medium">
                          <div className="text-white">#{rec.srNo}</div>
                          <div className="text-xs text-slate-400">{rec.challanNo}</div>
                        </td>
                        <td className="p-2.5 whitespace-nowrap text-xs font-mono text-slate-300">
                          {sanitizeDate(rec.date)}
                        </td>
                        <td className="p-2.5">
                          <div className="font-semibold text-white">{rec.partyRoute || '-'}</div>
                          <div className="text-xs text-amber-300/90 font-mono">{rec.vehicleNo || '-'}</div>
                        </td>
                        <td className="p-2.5 text-right font-bold text-emerald-300">
                          ₹{t.netBalance.toLocaleString('en-IN')}
                          <div className="text-[11px] font-normal text-rose-400">
                            Pending: ₹{t.pending.toLocaleString('en-IN')}
                          </div>
                        </td>
                        <td className="p-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="number"
                              defaultValue={rec.receivedAmount || 0}
                              onBlur={(e) =>
                                handleInlinePaymentUpdate(
                                  rec,
                                  e.target.value,
                                  rec.paymentStatus || 'Pending'
                                )
                              }
                              aria-label="Received Amount"
                              className="w-24 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs"
                            />
                            <select
                              value={rec.paymentStatus || 'Pending'}
                              onChange={(e) =>
                                handleInlinePaymentUpdate(
                                  rec,
                                  rec.receivedAmount || 0,
                                  e.target.value
                                )
                              }
                              className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs"
                            >
                              <option value="Pending">Pending</option>
                              <option value="Partial">Partial</option>
                              <option value="Settled">Settled</option>
                            </select>
                          </div>
                        </td>
                        <td className="p-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setPrintSingleRecord(rec)}
                              title="Print Challan / चालान प्रिंट"
                              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-200"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditRecord(rec)}
                              title="Edit / एडिट"
                              className="p-1.5 rounded-lg hover:bg-slate-800 text-amber-400"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleArchiveToggle(rec)}
                              title="Archive / आर्काइव"
                              className="p-1.5 rounded-lg hover:bg-slate-800 text-sky-400"
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePermanentDelete(rec)}
                              title="Delete Permanently / स्थायी डिलीट"
                              className="p-1.5 rounded-lg hover:bg-slate-800 text-rose-400"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Custom Register Builder Panel */}
      {openCustomRegister && (
        <section className="bg-[#111827] rounded-2xl border border-slate-800 p-4 sm:p-6 shadow-lg space-y-4 no-print">
          <BilingualLabel
            en="Custom Register Builder"
            hi="कस्टम रजिस्टर बिल्डर"
            size="lg"
            tone="dark"
          />

          <form onSubmit={handleAddCustomColumn} className="flex flex-wrap gap-2.5 items-end">
            <div>
              <BilingualLabel en="New Column Name" hi="नया कॉलम नाम" size="xs" tone="dark" className="mb-1" />
              <input
                type="text"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="e.g. Toll / Haltage"
                className={inputClass}
              />
            </div>
            <div>
              <BilingualLabel en="Column Type" hi="कॉलम प्रकार" size="xs" tone="dark" className="mb-1" />
              <select
                value={newColType}
                onChange={(e) => setNewColType(e.target.value)}
                className={inputClass}
              >
                <option value="text">Text / टेक्स्ट</option>
                <option value="number">Number/₹ / राशि</option>
                <option value="date">Date / तारीख</option>
              </select>
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-bold transition"
            >
              Add Column • कॉलम जोड़ें
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {customColumns.map((col) => (
              <span
                key={col.id}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200"
              >
                {col.name} ({col.type})
                <button
                  type="button"
                  onClick={() => handleDeleteCustomColumn(col.id)}
                  className="text-rose-400 font-bold ml-1"
                >
                  ×
                </button>
              </span>
            ))}
          </div>

          <form onSubmit={handleSaveCustomRow} className="space-y-3 border-t border-slate-800 pt-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {customColumns.map((col) => (
                <div key={col.id}>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    {col.name}
                  </label>
                  <input
                    type={col.type === 'number' ? 'number' : col.type === 'date' ? 'date' : 'text'}
                    value={newCustomRow[col.name] || ''}
                    onChange={(e) =>
                      setNewCustomRow({ ...newCustomRow, [col.name]: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              ))}
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold transition"
            >
              Save Custom Row • कस्टम रो सेव करें
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse border border-slate-800 text-slate-200">
              <thead className="bg-slate-900 text-amber-300">
                <tr>
                  <th className="border border-slate-800 p-2 text-left">Date</th>
                  {customColumns.map((c) => (
                    <th key={c.id} className="border border-slate-800 p-2 text-left">
                      {c.name}
                    </th>
                  ))}
                  <th className="border border-slate-800 p-2 text-right">Delete</th>
                </tr>
              </thead>
              <tbody>
                {customRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-900/50">
                    <td className="border border-slate-800 p-2">{sanitizeDate(row.date)}</td>
                    {customColumns.map((c) => (
                      <td key={c.id} className="border border-slate-800 p-2">
                        {row.values?.[c.name] ?? '-'}
                      </td>
                    ))}
                    <td className="border border-slate-800 p-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomRow(row.id)}
                        className="text-rose-400 font-semibold"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Set / Change Password Panel */}
      {openPasswordBox && (
        <section className="bg-[#111827] rounded-2xl border border-slate-800 p-4 sm:p-6 shadow-lg max-w-lg no-print">
          <BilingualLabel
            en="Set / Change Account Password"
            hi="अकाउंट पासवर्ड सेट / बदलें"
            size="lg"
            tone="dark"
            className="mb-3"
          />
          <form onSubmit={handlePasswordChange} className="space-y-3">
            <div>
              <BilingualLabel en="Current Password" hi="वर्तमान पासवर्ड" size="xs" tone="dark" className="mb-1" />
              <input
                type="password"
                value={oldPass}
                onChange={(e) => setOldPass(e.target.value)}
                className={inputClass}
                required
              />
            </div>
            <div>
              <BilingualLabel en="New Password" hi="नया पासवर्ड" size="xs" tone="dark" className="mb-1" />
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className={inputClass}
                required
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm inline-flex items-center gap-1.5 transition"
            >
              <CheckCircle2 className="w-4 h-4" />
              Update Password • पासवर्ड अपडेट करें
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
