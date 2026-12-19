import { normalize, remember } from '../db/database.js';
import { safeImage } from './images.js';
import { calculateInvoiceTotals } from './calculations.js';
import db from '../db/database.js';
import { getAllInvoices, getSettings, mergeWithDefaultSettings } from '../db/operations.js';
import { validateBackupData } from './validation.js';
import { formatDateUK } from './formatters.js';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getBackupDateStamp() {
  return new Date().toISOString().slice(0, 10);
}

export async function exportJSONBackup() {
  const [invoices, settings, counters] = await db.transaction('r', db.tables, () =>
    Promise.all([getAllInvoices(), getSettings(), db.counters.toArray()]),
  );
  const payload = {
    appName: 'RajaEnterprisesInvoiceGenerator',
    schemaVersion: 2,
    counters,
    exportedAt: new Date().toISOString(),
    settings,
    invoices,
  };
  const compatible = validateBackupData(payload).valid;
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const filename = `Raja-Enterprises-Backup-${getBackupDateStamp()}.json`;
  triggerDownload(blob, filename);
  return { count: invoices.length, filename, restorable: compatible && blob.size <= 52428800 };
}

export async function inspectBackup(file) {
  if (!file) {
    throw new Error('Please choose a JSON backup file to import.');
  }
  if (file.size > 52428800) throw Error('Maximum backup size is 50 MB.');
  const text = await file.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  const validation = validateBackupData(parsed);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const images = new Map();
  for (const obj of [parsed.settings, ...parsed.invoices.map((i) => i.businessSnapshot)]) {
    for (const k of ['logo', 'signature'])
      if (obj[k]) {
        if (!images.has(obj[k])) images.set(obj[k], await safeImage(obj[k]));
        obj[k] = images.get(obj[k]);
      }
  }
  return parsed;
}
export async function importJSONBackup(file) {
  const parsed = await inspectBackup(file);
  const sanitizedInvoices = parsed.invoices.map(({ id, ...i }) => ({
    ...i,
    revision: 1,
    normalized: normalize(i.invoiceNumber),
    paymentStatus: calculateInvoiceTotals(i).paymentStatus,
  }));
  await db.transaction('rw', db.tables, async () => {
    await db.invoices.clear();
    await db.drafts.clear();
    if (parsed.schemaVersion === 2)
      for (const { id, value } of parsed.counters) {
        if (value > ((await db.counters.get(id))?.value || 0)) await db.counters.put({ id, value });
      }
    for (const i of sanitizedInvoices) await remember(i.invoiceNumber);
    if (sanitizedInvoices.length > 0) {
      await db.invoices.bulkAdd(sanitizedInvoices);
    }
    if (parsed.settings) {
      await db.settings.put(mergeWithDefaultSettings(parsed.settings));
    }
  });

  return {
    invoiceCount: sanitizedInvoices.length,
    settingsRestored: Boolean(parsed.settings),
  };
}

export function escapeCSV(value) {
  let str = String(value ?? '');
  if (/^\s*[=+\-@\t\r\n]/.test(str)) str = "'" + str;
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportInvoicesCSV() {
  const invoices = await getAllInvoices();
  const headers = [
    'Invoice Number',
    'Document Type',
    'Issue Date',
    'Due Date',
    'Customer Name',
    'Customer Email',
    'Customer Phone',
    'Subtotal (GBP)',
    'Discount (GBP)',
    'VAT (GBP)',
    'Grand Total (GBP)',
    'Amount Received (GBP)',
    'Balance Due (GBP)',
    'Cash Change (GBP)',
    'Payment Method',
    'Payment Status',
    'Template',
  ];

  const rows = invoices.map((inv) => [
    inv.invoiceNumber,
    inv.documentType || 'Invoice',
    formatDateUK(inv.issueDate),
    inv.dueDate ? formatDateUK(inv.dueDate) : '',
    inv.customer?.name || '',
    inv.customer?.email || '',
    inv.customer?.phone || '',
    Number(inv.subtotal || 0).toFixed(2),
    Number(inv.discount?.amount || 0).toFixed(2),
    Number(inv.vat?.amount || 0).toFixed(2),
    Number(inv.total || 0).toFixed(2),
    Number(inv.amountReceived || 0).toFixed(2),
    Number(inv.balanceDue || 0).toFixed(2),
    Number(inv.change || 0).toFixed(2),
    inv.paymentMethod || '',
    inv.paymentStatus || '',
    inv.template || 'classic',
  ]);

  const csvLines = [headers, ...rows].map((row) => row.map(escapeCSV).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csvLines}`], { type: 'text/csv;charset=utf-8' });
  const filename = `Raja-Enterprises-Invoices-${getBackupDateStamp()}.csv`;
  triggerDownload(blob, filename);
  return { count: invoices.length, filename };
}
