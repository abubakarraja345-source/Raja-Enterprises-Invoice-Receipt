import db from './database.js';
import {
  DEFAULT_SETTINGS,
  DEFAULT_COMPANY_INFO,
  DEFAULT_BANK_INFO,
  DEFAULT_INVOICE_PREFERENCES,
} from '../constants/defaults.js';
import { calculateInvoiceTotals, toPence, fromPence } from '../utils/calculations.js';
import { buildBusinessSnapshot } from '../utils/formatters.js';

export function mergeWithDefaultSettings(saved) {
  if (!saved) {
    return {
      ...DEFAULT_SETTINGS,
      companyInformation: { ...DEFAULT_COMPANY_INFO },
      bankInformation: { ...DEFAULT_BANK_INFO },
      invoicePreferences: { ...DEFAULT_INVOICE_PREFERENCES },
    };
  }
  return {
    id: 'default',
    companyInformation: {
      ...DEFAULT_COMPANY_INFO,
      ...(saved.companyInformation || {}),
    },
    bankInformation: {
      ...DEFAULT_BANK_INFO,
      ...(saved.bankInformation || {}),
    },
    logo: saved.logo || null,
    signature: saved.signature || null,
    currency: saved.currency || 'GBP',
    invoicePreferences: {
      ...DEFAULT_INVOICE_PREFERENCES,
      ...(saved.invoicePreferences || {}),
    },
    updatedAt: saved.updatedAt || new Date().toISOString(),
  };
}

export async function getSettings() {
  try {
    const saved = await db.settings.get('default');
    return mergeWithDefaultSettings(saved);
  } catch (err) {
    console.error('Failed to read settings from IndexedDB:', err);
    throw new Error('Could not load business settings from local browser storage.');
  }
}

export async function saveSettings(nextSettings) {
  try {
    const record = mergeWithDefaultSettings({
      ...nextSettings,
      id: 'default',
      updatedAt: new Date().toISOString(),
    });
    await db.settings.put(record);
    return record;
  } catch (err) {
    console.error('Failed to save settings to IndexedDB:', err);
    throw new Error('Could not save settings. Your browser storage may be full or restricted.');
  }
}

export async function getAllInvoiceNumbers() {
  const rows = await db.invoices.toArray();
  return rows.map((row) => ({ id: row.id, invoiceNumber: row.invoiceNumber }));
}

export async function generateNextInvoiceNumber(prefixOverride) {
  const settings = await getSettings();
  const prefix =
    typeof prefixOverride === 'string' && prefixOverride.trim()
      ? prefixOverride
      : settings.invoicePreferences.invoicePrefix || 'RE-';

  const existing = await db.invoices.toArray();
  const existingSet = new Set(existing.map((i) => String(i.invoiceNumber || '').toLowerCase()));

  let maxNum = 0;
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matcher = new RegExp(`^${escapedPrefix}(\\d+)$`, 'i');

  for (const inv of existing) {
    const str = String(inv.invoiceNumber || '').trim();
    const match = str.match(matcher);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  let next = maxNum + 1;
  let candidate = `${prefix}${String(next).padStart(6, '0')}`;
  while (existingSet.has(candidate.toLowerCase())) {
    next += 1;
    candidate = `${prefix}${String(next).padStart(6, '0')}`;
  }
  return candidate;
}

export async function saveInvoiceRecord(rawInvoice, settingsOverride = null) {
  try {
    const settings = settingsOverride || (await getSettings());
    const totals = calculateInvoiceTotals(rawInvoice);
    const now = new Date().toISOString();
    const invoiceNumber = String(rawInvoice.invoiceNumber || '').trim();

    // Prevent duplicate invoice numbers
    const duplicate = await db.invoices
      .where('invoiceNumber')
      .equalsIgnoreCase(invoiceNumber)
      .first();

    if (duplicate && duplicate.id !== rawInvoice.id) {
      throw new Error(`Invoice number "${invoiceNumber}" already exists. Please use a unique number.`);
    }

    const isEditing = rawInvoice.id !== null && rawInvoice.id !== undefined;
    const existingRecord = isEditing ? await db.invoices.get(rawInvoice.id) : null;

    // Keep original business snapshot on edit unless none exists
    const businessSnapshot =
      isEditing && existingRecord?.businessSnapshot
        ? existingRecord.businessSnapshot
        : buildBusinessSnapshot(settings);

    const record = {
      invoiceNumber,
      documentType: rawInvoice.documentType || 'Invoice',
      customer: {
        name: String(rawInvoice.customer?.name || '').trim(),
        address: String(rawInvoice.customer?.address || '').trim(),
        phone: String(rawInvoice.customer?.phone || '').trim(),
        email: String(rawInvoice.customer?.email || '').trim(),
      },
      items: totals.items.map((item) => ({
        id: item.id,
        description: String(item.description || '').trim(),
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
      })),
      subtotal: totals.subtotal,
      discount: {
        type: totals.discountType,
        value: totals.discountValue,
        amount: totals.discountAmount,
      },
      vat: {
        enabled: totals.vatEnabled,
        rate: totals.vatRate,
        amount: totals.vatAmount,
      },
      total: totals.total,
      amountReceived: totals.amountReceived,
      balanceDue: totals.balanceDue,
      change: totals.change,
      paymentMethod: rawInvoice.paymentMethod || 'Bank Transfer',
      paymentStatus: totals.paymentStatus,
      issueDate: rawInvoice.issueDate,
      dueDate: rawInvoice.dueDate || '',
      notes: String(rawInvoice.notes || '').trim(),
      paymentTerms: String(rawInvoice.paymentTerms || '').trim(),
      showBankDetails: rawInvoice.showBankDetails !== false,
      includeSignature: Boolean(rawInvoice.includeSignature),
      template: rawInvoice.template || 'classic',
      businessSnapshot,
      createdAt: existingRecord?.createdAt || now,
      updatedAt: now,
    };

    if (isEditing && existingRecord) {
      await db.invoices.put({ ...record, id: existingRecord.id });
      return { ...record, id: existingRecord.id };
    }

    const newId = await db.invoices.add(record);
    return { ...record, id: newId };
  } catch (err) {
    if (err?.name === 'ConstraintError') {
      throw new Error('This invoice number is already saved. Please enter a unique invoice number.');
    }
    throw err;
  }
}

export async function getInvoiceById(id) {
  return db.invoices.get(id);
}

export async function getAllInvoices() {
  const rows = await db.invoices.toArray();
  return rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function deleteInvoiceById(id) {
  try {
    await db.invoices.delete(id);
  } catch (err) {
    console.error('Failed to delete invoice:', err);
    throw new Error('Could not delete this invoice from local storage.');
  }
}

export async function duplicateInvoiceById(id) {
  const original = await db.invoices.get(id);
  if (!original) {
    throw new Error('Original invoice could not be found.');
  }
  const newNumber = await generateNextInvoiceNumber();
  const settings = await getSettings();
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  const copy = {
    ...original,
    id: undefined,
    invoiceNumber: newNumber,
    issueDate: today,
    dueDate: '',
    amountReceived: 0,
    balanceDue: original.total,
    change: 0,
    paymentStatus: original.total <= 0 ? 'Paid' : 'Unpaid',
    businessSnapshot: buildBusinessSnapshot(settings),
    createdAt: now,
    updatedAt: now,
  };
  delete copy.id;

  const newId = await db.invoices.add(copy);
  return { ...copy, id: newId };
}

export async function toggleInvoicePaymentStatus(id) {
  const existing = await db.invoices.get(id);
  if (!existing) {
    throw new Error('Invoice record could not be found.');
  }

  const totalPence = toPence(existing.total || 0);
  const markAsUnpaid = existing.paymentStatus === 'Paid';
  const nextAmountReceivedPence = markAsUnpaid ? 0 : totalPence;
  const nextBalanceDuePence = Math.max(0, totalPence - nextAmountReceivedPence);
  const nextStatus = markAsUnpaid
    ? totalPence <= 0
      ? 'Paid'
      : 'Unpaid'
    : 'Paid';

  const updated = {
    ...existing,
    amountReceived: fromPence(nextAmountReceivedPence),
    balanceDue: fromPence(nextBalanceDuePence),
    change: 0,
    paymentStatus: nextStatus,
    updatedAt: new Date().toISOString(),
  };

  await db.invoices.put(updated);
  return updated;
}

export async function saveDraft(invoiceData) {
  try {
    await db.drafts.put({
      id: 'current',
      invoiceData,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Draft auto-save failed:', err);
  }
}

export async function getDraft() {
  try {
    return await db.drafts.get('current');
  } catch (err) {
    console.error('Failed to load draft:', err);
    return null;
  }
}

export async function clearDraft() {
  try {
    await db.drafts.delete('current');
  } catch (err) {
    console.error('Failed to clear draft:', err);
  }
}

export function computeDashboardStats(invoices = []) {
  let totalInvoicedPence = 0;
  let totalReceivedPence = 0;
  let totalOutstandingPence = 0;

  for (const inv of invoices) {
    totalInvoicedPence += toPence(inv.total || 0);
    // Cap received at invoice total for net collected revenue stats (excludes cash change given back)
    const invTotalPence = toPence(inv.total || 0);
    const invReceivedPence = toPence(inv.amountReceived || 0);
    totalReceivedPence += Math.min(invReceivedPence, invTotalPence);
    totalOutstandingPence += toPence(inv.balanceDue || 0);
  }

  return {
    totalCount: invoices.length,
    totalInvoiced: fromPence(totalInvoicedPence),
    totalReceived: fromPence(totalReceivedPence),
    totalOutstanding: fromPence(totalOutstandingPence),
  };
}

export async function clearAllLocalData() {
  try {
    await db.transaction('rw', db.invoices, db.settings, db.drafts, async () => {
      await db.invoices.clear();
      await db.settings.clear();
      await db.drafts.clear();
    });
  } catch (err) {
    console.error('Failed to clear IndexedDB:', err);
    throw new Error('Could not clear local browser data.');
  }
}
