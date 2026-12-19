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
  const [invoices, settings] = await Promise.all([getAllInvoices(), getSettings()]);
  const payload = {
    appName: 'RajaEnterprisesInvoiceGenerator',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    settings,
    invoices,
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const filename = `Raja-Enterprises-Backup-${getBackupDateStamp()}.json`;
  triggerDownload(blob, filename);
  return { count: invoices.length, filename };
}

export async function importJSONBackup(file) {
  if (!file) {
    throw new Error('Please choose a JSON backup file to import.');
  }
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

  const sanitizedInvoices = parsed.invoices.map((inv) => {
    const copy = { ...inv };
    delete copy.id;
    return copy;
  });

  await db.transaction('rw', db.invoices, db.settings, async () => {
    await db.invoices.clear();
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

function escapeCSV(value) {
  const str = String(value ?? '');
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
