import Dexie from 'dexie';

export const db = new Dexie('MahadevTransportDB_v1');

db.version(1).stores({
  dispatches: '++id, srNo, challanNo, date, partyRoute, vehicleNo, paymentStatus, isArchived, updatedAt',
  vouchers: '++id, voucherNo, date, partyName, isArchived, updatedAt',
  customColumns: '++id, name, type, order',
  customRows: '++id, date, updatedAt',
  authSettings: 'id, updatedAt'
});

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sanitizeDate(val, fallback = getTodayISO()) {
  if (!val || typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return fallback;
}

export async function hashPinOrPassword(text) {
  const enc = new TextEncoder().encode(String(text || '').trim());
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function ensureDefaultAuth() {
  const existing = await db.authSettings.get('owner');
  if (!existing) {
    const defaultHash = await hashPinOrPassword('mahadev123');
    await db.authSettings.put({
      id: 'owner',
      username: 'Mahadev Admin',
      passwordHash: defaultHash,
      updatedAt: new Date().toISOString()
    });
  }
  const cols = await db.customColumns.count();
  if (cols === 0) {
    await db.customColumns.bulkAdd([
      { name: 'Remark / Material', type: 'text', order: 1 },
      { name: 'Extra Charge (₹)', type: 'number', order: 2 },
      { name: 'Entry Date', type: 'date', order: 3 }
    ]);
  }
}

export function downloadCSV(filename, headers, rows) {
  const escapeCell = (v) => {
    const str = v === null || v === undefined ? '' : String(v);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(','))
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}_${getTodayISO()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportFullJSONBackup() {
  const payload = {
    brand: 'Mahadev Transport',
    exportedAt: new Date().toISOString(),
    exportDate: getTodayISO(),
    dispatches: await db.dispatches.toArray(),
    vouchers: await db.vouchers.toArray(),
    customColumns: await db.customColumns.toArray(),
    customRows: await db.customRows.toArray()
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mahadev-transport-backup_${getTodayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importFullJSONBackup(file) {
  const text = await file.text();
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid backup file');
  }
  await db.transaction('rw', db.dispatches, db.vouchers, db.customColumns, db.customRows, async () => {
    if (Array.isArray(data.dispatches)) {
      for (const item of data.dispatches) {
        const clean = { ...item, date: sanitizeDate(item.date) };
        delete clean.id;
        await db.dispatches.add(clean);
      }
    }
    if (Array.isArray(data.vouchers)) {
      for (const item of data.vouchers) {
        const clean = { ...item, date: sanitizeDate(item.date) };
        delete clean.id;
        await db.vouchers.add(clean);
      }
    }
    if (Array.isArray(data.customRows)) {
      for (const item of data.customRows) {
        const clean = { ...item, date: sanitizeDate(item.date) };
        delete clean.id;
        await db.customRows.add(clean);
      }
    }
  });
}
