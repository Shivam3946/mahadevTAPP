import React, { useEffect, useMemo, useState } from 'react';
import {
  FilePlus2,
  FolderPlus,
  Truck,
  Trash2,
  X,
  Undo2,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Printer,
  Archive,
  Save,
  Search
} from 'lucide-react';
import BilingualLabel from './BilingualLabel';
import { db, getTodayISO, sanitizeDate } from '../db/db';

function makeEmptyVoucher() {
  return {
    id: null,
    voucherNo: `MT-PV-${Math.floor(1000 + Math.random() * 9000)}`,
    date: getTodayISO(),
    partyName: '',
    isArchived: false,
    routes: [
      {
        uid: `rt-${Date.now()}-1`,
        routeTitle: '',
        material: '',
        rows: [
          {
            uid: `vr-${Date.now()}-1`,
            vehicleNo: '',
            freight: '',
            advance: '',
            deduction: ''
          }
        ]
      }
    ]
  };
}

function calcVoucherSummary(voucher) {
  let totalFreight = 0;
  let totalAdvance = 0;
  let totalDeduction = 0;
  let vehicleCount = 0;

  for (const rt of voucher.routes || []) {
    for (const r of rt.rows || []) {
      vehicleCount += 1;
      totalFreight += Number(r.freight) || 0;
      totalAdvance += Number(r.advance) || 0;
      totalDeduction += Number(r.deduction) || 0;
    }
  }
  const netPayable = totalFreight - totalAdvance - totalDeduction;
  return { vehicleCount, totalFreight, totalAdvance, totalDeduction, netPayable };
}

export default function PaymentVoucherModule({ onNotify }) {
  const [currentVoucher, setCurrentVoucher] = useState(makeEmptyVoucher);
  const [historyStack, setHistoryStack] = useState([makeEmptyVoucher()]);
  const [stepIndex, setStepIndex] = useState(0);
  const [deletedStack, setDeletedStack] = useState([]);
  const [showPreview, setShowPreview] = useState(true);
  const [showSavePrintModal, setShowSavePrintModal] = useState(false);

  const [savedVouchers, setSavedVouchers] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [voucherTab, setVoucherTab] = useState('ACTIVE');

  const loadVouchers = async () => {
    const list = await db.vouchers.orderBy('id').reverse().toArray();
    setSavedVouchers(list);
  };

  useEffect(() => {
    loadVouchers();
  }, []);

  useEffect(() => {
    const onFocus = () => loadVouchers();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const commitStep = (nextVoucher) => {
    const cloned = JSON.parse(JSON.stringify(nextVoucher));
    const sliced = historyStack.slice(0, stepIndex + 1);
    const updated = [...sliced, cloned];
    setHistoryStack(updated);
    setStepIndex(updated.length - 1);
    setCurrentVoucher(cloned);
  };

  const handleBackStep = () => {
    if (stepIndex <= 0) return;
    const prevIdx = stepIndex - 1;
    setStepIndex(prevIdx);
    setCurrentVoucher(JSON.parse(JSON.stringify(historyStack[prevIdx])));
  };

  const handleForwardStep = () => {
    if (stepIndex >= historyStack.length - 1) return;
    const nextIdx = stepIndex + 1;
    setStepIndex(nextIdx);
    setCurrentVoucher(JSON.parse(JSON.stringify(historyStack[nextIdx])));
  };

  const handleNewClear = () => {
    const fresh = makeEmptyVoucher();
    setCurrentVoucher(fresh);
    setHistoryStack([fresh]);
    setStepIndex(0);
    setDeletedStack([]);
    onNotify('New voucher started / नया वाउचर शुरू हो गया');
  };

  const handleAddRoute = () => {
    const next = {
      ...currentVoucher,
      routes: [
        ...currentVoucher.routes,
        {
          uid: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          routeTitle: '',
          material: '',
          rows: [
            {
              uid: `vr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              vehicleNo: '',
              freight: '',
              advance: '',
              deduction: ''
            }
          ]
        }
      ]
    };
    commitStep(next);
  };

  const handleAddVehicleRow = (routeIdx) => {
    const next = {
      ...currentVoucher,
      routes: currentVoucher.routes.map((rt, idx) =>
        idx === routeIdx
          ? {
              ...rt,
              rows: [
                ...rt.rows,
                {
                  uid: `vr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  vehicleNo: '',
                  freight: '',
                  advance: '',
                  deduction: ''
                }
              ]
            }
          : rt
      )
    };
    commitStep(next);
  };

  const handleDeleteRoute = (routeIdx) => {
    const target = currentVoucher.routes[routeIdx];
    if (!target) return;
    setDeletedStack((prev) => [
      ...prev,
      { type: 'ROUTE', routeIdx, data: JSON.parse(JSON.stringify(target)) }
    ]);
    const remaining = currentVoucher.routes.filter((_, idx) => idx !== routeIdx);
    const next = {
      ...currentVoucher,
      routes:
        remaining.length > 0
          ? remaining
          : [
              {
                uid: `rt-${Date.now()}`,
                routeTitle: '',
                material: '',
                rows: [
                  {
                    uid: `vr-${Date.now()}`,
                    vehicleNo: '',
                    freight: '',
                    advance: '',
                    deduction: ''
                  }
                ]
              }
            ]
    };
    commitStep(next);
    onNotify('Route deleted (Undo Delete available) / रूट डिलीट हुआ (अंडू उपलब्ध)');
  };

  const handleDeleteVehicleRow = (routeIdx, rowIdx) => {
    const rt = currentVoucher.routes[routeIdx];
    const row = rt?.rows?.[rowIdx];
    if (!row) return;
    setDeletedStack((prev) => [
      ...prev,
      { type: 'ROW', routeIdx, rowIdx, data: JSON.parse(JSON.stringify(row)) }
    ]);
    const next = {
      ...currentVoucher,
      routes: currentVoucher.routes.map((item, idx) => {
        if (idx !== routeIdx) return item;
        const filtered = item.rows.filter((_, rIdx) => rIdx !== rowIdx);
        return {
          ...item,
          rows:
            filtered.length > 0
              ? filtered
              : [
                  {
                    uid: `vr-${Date.now()}`,
                    vehicleNo: '',
                    freight: '',
                    advance: '',
                    deduction: ''
                  }
                ]
        };
      })
    };
    commitStep(next);
    onNotify('Vehicle row deleted (Undo Delete available) / रो डिलीट हुई (अंडू उपलब्ध)');
  };

  const handleUndoDelete = () => {
    if (deletedStack.length === 0) return;
    const last = deletedStack[deletedStack.length - 1];
    setDeletedStack((prev) => prev.slice(0, -1));

    if (last.type === 'ROUTE') {
      const nextRoutes = [...currentVoucher.routes];
      nextRoutes.splice(Math.min(last.routeIdx, nextRoutes.length), 0, last.data);
      commitStep({ ...currentVoucher, routes: nextRoutes });
      onNotify('Restored deleted route / डिलीट किया गया रूट वापस आ गया');
    } else if (last.type === 'ROW') {
      const nextRoutes = currentVoucher.routes.map((rt, idx) => {
        if (idx !== last.routeIdx) return rt;
        const nextRows = [...rt.rows];
        nextRows.splice(Math.min(last.rowIdx, nextRows.length), 0, last.data);
        return { ...rt, rows: nextRows };
      });
      commitStep({ ...currentVoucher, routes: nextRoutes });
      onNotify('Restored deleted vehicle row / डिलीट की गई रो वापस आ गई');
    }
  };

  const updateMetaField = (field, value) => {
    commitStep({ ...currentVoucher, [field]: value });
  };

  const updateRouteField = (routeIdx, field, value) => {
    const next = {
      ...currentVoucher,
      routes: currentVoucher.routes.map((rt, idx) =>
        idx === routeIdx ? { ...rt, [field]: value } : rt
      )
    };
    commitStep(next);
  };

  const updateRowField = (routeIdx, rowIdx, field, value) => {
    const next = {
      ...currentVoucher,
      routes: currentVoucher.routes.map((rt, idx) => {
        if (idx !== routeIdx) return rt;
        return {
          ...rt,
          rows: rt.rows.map((r, rIdx) =>
            rIdx === rowIdx ? { ...r, [field]: value } : r
          )
        };
      })
    };
    commitStep(next);
  };

  const saveVoucherToDB = async () => {
    const cleanDate = sanitizeDate(currentVoucher.date);
    const payload = {
      voucherNo: currentVoucher.voucherNo.trim() || `MT-PV-${Date.now()}`,
      date: cleanDate,
      partyName: currentVoucher.partyName.trim(),
      routes: currentVoucher.routes,
      isArchived: Boolean(currentVoucher.isArchived),
      updatedAt: new Date().toISOString()
    };

    if (currentVoucher.id) {
      await db.vouchers.update(currentVoucher.id, payload);
      setCurrentVoucher((prev) => ({ ...prev, ...payload }));
      onNotify('Voucher updated / वाउचर अपडेट हो गया');
    } else {
      const newId = await db.vouchers.add({
        ...payload,
        createdAt: new Date().toISOString()
      });
      setCurrentVoucher((prev) => ({ ...prev, id: newId, ...payload }));
      onNotify('Voucher saved offline / वाउचर ऑफ़लाइन सेव हो गया');
    }
    await loadVouchers();
  };

  const handleLoadVoucherForEdit = (v) => {
    const loaded = {
      ...v,
      date: sanitizeDate(v.date),
      routes: Array.isArray(v.routes) && v.routes.length > 0 ? v.routes : makeEmptyVoucher().routes
    };
    setCurrentVoucher(loaded);
    setHistoryStack([JSON.parse(JSON.stringify(loaded))]);
    setStepIndex(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    onNotify('Voucher loaded for editing / वाउचर एडिट के लिए खुल गया');
  };

  const handleArchiveVoucher = async (v) => {
    await db.vouchers.update(v.id, {
      isArchived: !v.isArchived,
      updatedAt: new Date().toISOString()
    });
    await loadVouchers();
    onNotify(!v.isArchived ? 'Voucher archived / वाउचर आर्काइव हुआ' : 'Voucher restored / वाउचर वापस आया');
  };

  const handleDeleteVoucher = async (v) => {
    const ok = window.confirm(
      `Delete Payment Voucher ${v.voucherNo}?
क्या आप पेमेंट वाउचर ${v.voucherNo} डिलीट करना चाहते हैं?`
    );
    if (!ok) return;
    await db.vouchers.delete(v.id);
    if (currentVoucher.id === v.id) {
      handleNewClear();
    }
    await loadVouchers();
    onNotify('Voucher deleted / वाउचर डिलीट हो गया');
  };

  const summary = useMemo(() => calcVoucherSummary(currentVoucher), [currentVoucher]);

  const filteredVouchers = useMemo(() => {
    return savedVouchers.filter((v) => {
      const isArch = Boolean(v.isArchived);
      if (voucherTab === 'ACTIVE' && isArch) return false;
      if (voucherTab === 'ARCHIVED' && !isArch) return false;
      const d = sanitizeDate(v.date);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      if (searchText.trim()) {
        const q = searchText.toLowerCase();
        const hay = `${v.voucherNo || ''} ${v.partyName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [savedVouchers, voucherTab, fromDate, toDate, searchText]);

  const darkInput =
    'px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 transition';

  return (
    <div className="space-y-6">
      {/* Save & Print Modal */}
      {showSavePrintModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-[#111827] border border-slate-700 text-slate-100 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <BilingualLabel
              en="Save & Print A4 Landscape Voucher"
              hi="सेव करें और A4 लैंडस्केप वाउचर प्रिंट करें"
              size="lg"
              tone="dark"
            />
            <p className="text-xs text-slate-400">
              Voucher will be saved to offline database first, then opened for A4 Landscape Print / PDF.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSavePrintModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200 text-sm font-semibold"
              >
                Cancel / रद्द
              </button>
              <button
                type="button"
                onClick={async () => {
                  await saveVoucherToDB();
                  setShowSavePrintModal(false);
                  setShowPreview(true);
                  setTimeout(() => window.print(), 150);
                }}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-sm font-bold inline-flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                Save & Print / सेव व प्रिंट
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Navigation & Step Toolbar */}
      <section className="bg-[#111827] rounded-2xl border border-slate-800 p-3.5 shadow-lg flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleNewClear}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 inline-flex items-center gap-1.5 transition"
          >
            <FilePlus2 className="w-4 h-4 text-amber-400" />
            <BilingualLabel en="New / Clear" hi="नया / साफ़ करें" size="xs" tone="dark" />
          </button>

          <button
            type="button"
            onClick={handleBackStep}
            disabled={stepIndex <= 0}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border border-slate-700 inline-flex items-center gap-1.5 transition"
          >
            <ArrowLeft className="w-4 h-4 text-slate-200" />
            <BilingualLabel en="Back Step" hi="पीछे जाएं" size="xs" tone="dark" />
          </button>

          <span className="px-3 py-2 rounded-xl bg-amber-400/15 border border-amber-400/40 text-xs font-extrabold text-amber-300">
            Step: {stepIndex + 1} / {historyStack.length}
          </span>

          <button
            type="button"
            onClick={handleForwardStep}
            disabled={stepIndex >= historyStack.length - 1}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border border-slate-700 inline-flex items-center gap-1.5 transition"
          >
            <BilingualLabel en="Forward" hi="आगे जाएं" size="xs" tone="dark" />
            <ArrowRight className="w-4 h-4 text-slate-200" />
          </button>

          <button
            type="button"
            onClick={handleUndoDelete}
            disabled={deletedStack.length === 0}
            className="px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/60 disabled:opacity-35 border border-rose-800/60 inline-flex items-center gap-1.5 transition"
          >
            <Undo2 className="w-4 h-4 text-rose-300" />
            <BilingualLabel en="Undo Delete" hi="डिलीट वापस लाएं" size="xs" tone="dark" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 inline-flex items-center gap-1.5 transition"
          >
            {showPreview ? <EyeOff className="w-4 h-4 text-sky-300" /> : <Eye className="w-4 h-4 text-sky-300" />}
            <BilingualLabel
              en={showPreview ? 'Hide Preview' : 'Preview Voucher'}
              hi={showPreview ? 'प्रीव्यू छुपाएं' : 'वाउचर प्रीव्यू'}
              size="xs"
              tone="dark"
            />
          </button>

          <button
            type="button"
            onClick={saveVoucherToDB}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center gap-1.5 transition"
          >
            <Save className="w-4 h-4" />
            <BilingualLabel
              en={currentVoucher.id ? 'Update Voucher' : 'Save Voucher'}
              hi={currentVoucher.id ? 'वाउचर अपडेट करें' : 'वाउचर सेव करें'}
              size="xs"
              tone="dark"
            />
          </button>

          <button
            type="button"
            onClick={() => setShowSavePrintModal(true)}
            className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold inline-flex items-center gap-1.5 transition"
          >
            <Printer className="w-4 h-4 text-slate-950" />
            <BilingualLabel en="Save & Print" hi="सेव व प्रिंट" size="xs" tone="light" />
          </button>
        </div>
      </section>

      {/* Voucher Meta & Route Sections */}
      <section className="bg-[#111827] rounded-2xl border border-slate-800 p-4 sm:p-6 shadow-lg space-y-5 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <BilingualLabel en="Voucher No." hi="वाउचर नंबर" size="xs" tone="dark" className="mb-1" />
            <input
              type="text"
              value={currentVoucher.voucherNo}
              onChange={(e) => updateMetaField('voucherNo', e.target.value)}
              className={`${darkInput} w-full font-semibold`}
            />
          </div>
          <div>
            <BilingualLabel en="Voucher Date" hi="वाउचर तारीख" size="xs" tone="dark" className="mb-1" />
            <input
              type="date"
              value={currentVoucher.date}
              onChange={(e) => updateMetaField('date', e.target.value)}
              className={`${darkInput} w-full`}
            />
          </div>
          <div>
            <BilingualLabel en="Party / Account Name" hi="पार्टी / खाता नाम" size="xs" tone="dark" className="mb-1" />
            <input
              type="text"
              value={currentVoucher.partyName}
              onChange={(e) => updateMetaField('partyName', e.target.value)}
              placeholder="Party name / पार्टी का नाम"
              className={`${darkInput} w-full`}
            />
          </div>
        </div>

        <div className="space-y-4">
          {currentVoucher.routes.map((rt, rIdx) => (
            <div
              key={rt.uid}
              className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                  <input
                    type="text"
                    value={rt.routeTitle}
                    onChange={(e) => updateRouteField(rIdx, 'routeTitle', e.target.value)}
                    placeholder={`Route ${rIdx + 1} (e.g. Delhi -> Ballia) • रूट`}
                    className={`${darkInput} font-medium`}
                  />
                  <input
                    type="text"
                    value={rt.material}
                    onChange={(e) => updateRouteField(rIdx, 'material', e.target.value)}
                    placeholder="Material / माल विवरण"
                    className={darkInput}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddVehicleRow(rIdx)}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Truck className="w-3.5 h-3.5 text-amber-400" />
                    Add Vehicle Row • गाड़ी रो जोड़ें
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteRoute(rIdx)}
                    className="px-3 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900/70 border border-rose-800/70 text-rose-300 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Route • रूट हटाएं
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {rt.rows.map((row, rowIdx) => {
                  const rowNet =
                    (Number(row.freight) || 0) -
                    (Number(row.advance) || 0) -
                    (Number(row.deduction) || 0);
                  return (
                    <div
                      key={row.uid}
                      className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center bg-[#111827] p-2.5 rounded-xl border border-slate-800"
                    >
                      <input
                        type="text"
                        value={row.vehicleNo}
                        onChange={(e) =>
                          updateRowField(rIdx, rowIdx, 'vehicleNo', e.target.value.toUpperCase())
                        }
                        placeholder="Vehicle No / गाड़ी"
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs uppercase font-semibold"
                      />
                      <input
                        type="number"
                        step="any"
                        value={row.freight}
                        onChange={(e) => updateRowField(rIdx, rowIdx, 'freight', e.target.value)}
                        placeholder="Freight ₹ / भाड़ा"
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs"
                      />
                      <input
                        type="number"
                        step="any"
                        value={row.advance}
                        onChange={(e) => updateRowField(rIdx, rowIdx, 'advance', e.target.value)}
                        placeholder="Advance ₹ / एडवांस"
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs"
                      />
                      <input
                        type="number"
                        step="any"
                        value={row.deduction}
                        onChange={(e) => updateRowField(rIdx, rowIdx, 'deduction', e.target.value)}
                        placeholder="Deduction ₹ / कटौती"
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs"
                      />
                      <div className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-bold text-emerald-300">
                        Net: ₹{rowNet.toLocaleString('en-IN')}
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleDeleteVehicleRow(rIdx, rowIdx)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900/70 text-rose-300 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" />
                          Delete Row
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={handleAddRoute}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 transition"
          >
            <FolderPlus className="w-4 h-4" />
            Add Route Section • नया रूट सेक्शन जोड़ें
          </button>

          <div className="flex flex-wrap gap-4 text-sm font-bold bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl">
            <span>Vehicles: {summary.vehicleCount}</span>
            <span className="text-amber-300">Freight: ₹{summary.totalFreight.toLocaleString('en-IN')}</span>
            <span className="text-emerald-300">Net: ₹{summary.netPayable.toLocaleString('en-IN')}</span>
          </div>
        </div>
      </section>

      {/* Live Printable Voucher Sheet */}
      {showPreview && (
        <section className="bg-white text-slate-900 rounded-2xl border-2 border-amber-400/80 p-5 shadow-xl print-only-block sm:block">
          <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-4">
            <div className="flex items-center gap-3">
              <img src="/logo.svg" alt="Mahadev Transport" className="w-12 h-12 rounded-lg" />
              <BilingualLabel
                en="MAHADEV TRANSPORT — PAYMENT VOUCHER"
                hi="महादेव ट्रांसपोर्ट — भुगतान वाउचर"
                size="lg"
                tone="light"
              />
            </div>
            <div className="text-right text-xs text-slate-800">
              <div><strong>Voucher No:</strong> {currentVoucher.voucherNo}</div>
              <div><strong>Date:</strong> {sanitizeDate(currentVoucher.date)}</div>
              <div><strong>Party:</strong> {currentVoucher.partyName || '-'}</div>
            </div>
          </div>

          <div className="space-y-3">
            {currentVoucher.routes.map((rt, idx) => (
              <div key={rt.uid} className="border border-slate-300 rounded-lg p-3">
                <div className="text-xs font-bold text-slate-900 mb-2">
                  Route {idx + 1}: {rt.routeTitle || '-'} | Material: {rt.material || '-'}
                </div>
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-900">
                      <th className="border p-1.5 text-left">Vehicle No</th>
                      <th className="border p-1.5 text-right">Freight (₹)</th>
                      <th className="border p-1.5 text-right">Advance (₹)</th>
                      <th className="border p-1.5 text-right">Deduction (₹)</th>
                      <th className="border p-1.5 text-right">Net (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rt.rows.map((r) => {
                      const net =
                        (Number(r.freight) || 0) -
                        (Number(r.advance) || 0) -
                        (Number(r.deduction) || 0);
                      return (
                        <tr key={r.uid}>
                          <td className="border p-1.5">{r.vehicleNo || '-'}</td>
                          <td className="border p-1.5 text-right">{Number(r.freight) || 0}</td>
                          <td className="border p-1.5 text-right">{Number(r.advance) || 0}</td>
                          <td className="border p-1.5 text-right">{Number(r.deduction) || 0}</td>
                          <td className="border p-1.5 text-right font-semibold">{net}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-300 flex flex-wrap justify-end gap-6 text-sm font-bold text-slate-900">
            <span>Total Freight: ₹{summary.totalFreight.toLocaleString('en-IN')}</span>
            <span>Advance + Deduction: ₹{(summary.totalAdvance + summary.totalDeduction).toLocaleString('en-IN')}</span>
            <span className="underline">Net Payable: ₹{summary.netPayable.toLocaleString('en-IN')}</span>
          </div>
        </section>
      )}

      {/* Saved Voucher History */}
      <section className="bg-[#111827] rounded-2xl border border-slate-800 p-4 sm:p-6 shadow-lg space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <BilingualLabel
            en="Saved Payment Vouchers History"
            hi="सेव किए गए पेमेंट वाउचर हिस्ट्री"
            size="lg"
            tone="dark"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setVoucherTab('ACTIVE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                voucherTab === 'ACTIVE'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              Active / सक्रिय
            </button>
            <button
              type="button"
              onClick={() => setVoucherTab('ARCHIVED')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                voucherTab === 'ARCHIVED'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              Archived / आर्काइव
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search voucher no or party..."
              className={`${darkInput} w-full pl-9`}
            />
          </div>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className={darkInput}
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className={darkInput}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-900 text-xs text-slate-300 border-b border-slate-800">
                <th className="p-2.5 text-left">Voucher No</th>
                <th className="p-2.5 text-left">Date</th>
                <th className="p-2.5 text-left">Party</th>
                <th className="p-2.5 text-right">Net Payable</th>
                <th className="p-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredVouchers.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-6 text-center text-slate-400">
                    No vouchers found / कोई वाउचर नहीं मिला
                  </td>
                </tr>
              ) : (
                filteredVouchers.map((v) => {
                  const s = calcVoucherSummary(v);
                  return (
                    <tr key={v.id} className="hover:bg-slate-900/60">
                      <td className="p-2.5 font-semibold text-white">{v.voucherNo}</td>
                      <td className="p-2.5 font-mono text-xs text-slate-300">{sanitizeDate(v.date)}</td>
                      <td className="p-2.5 text-slate-200">{v.partyName || '-'}</td>
                      <td className="p-2.5 text-right font-bold text-emerald-300">
                        ₹{s.netPayable.toLocaleString('en-IN')}
                      </td>
                      <td className="p-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleLoadVoucherForEdit(v)}
                            className="px-2.5 py-1 rounded-lg bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs font-semibold"
                          >
                            Edit / एडिट
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleLoadVoucherForEdit(v);
                              setShowPreview(true);
                              setTimeout(() => window.print(), 200);
                            }}
                            title="Print / प्रिंट"
                            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-200"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleArchiveVoucher(v)}
                            title="Archive / आर्काइव"
                            className="p-1.5 rounded-lg hover:bg-slate-800 text-sky-400"
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVoucher(v)}
                            title="Delete / डिलीट"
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
    </div>
  );
}
