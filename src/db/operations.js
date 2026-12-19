import { normalize, remember } from './database.js';
import { getTodayISO } from '../utils/formatters.js';
import { validateInvoice, validateSettings } from '../utils/validation.js';
const transaction = (fn) => db.transaction('rw', db.tables, fn);
function check(result) {
  if (!result.isValid) throw Error(Object.values(result.errors).find((x) => typeof x === 'string'));
}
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
  check(validateSettings(nextSettings));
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

  const n = ((await db.counters.get(normalize(prefix)))?.value || 0) + 1;
  if (!Number.isSafeInteger(n)) throw Error('Choose a new invoice prefix.');
  return prefix.trim() + String(n).padStart(6, '0');
}
export function saveInvoiceRecord(rawInvoice, settingsOverride = null, clear = false) {
  return transaction(async () => {
    const saved = await persist(rawInvoice, settingsOverride);
    if (clear) await clearDraft();
    return saved;
  });
}
async function persist(rawInvoice, override) {
  try {
    check(validateInvoice(rawInvoice));
    const settings = (await db.settings.get('default')) || override || DEFAULT_SETTINGS;
    check(validateSettings(settings));
    const totals = calculateInvoiceTotals(rawInvoice);
    const now = new Date().toISOString();
    const invoiceNumber = String(rawInvoice.invoiceNumber || '').trim();

    // Prevent duplicate invoice numbers
    const duplicate = await db.invoices
      .where('normalized')
      .equals(normalize(invoiceNumber))
      .first();

    if (duplicate && duplicate.id !== rawInvoice.id) {
      throw new Error(
        `Invoice number "${invoiceNumber}" already exists. Please use a unique number.`,
      );
    }

    const isEditing = rawInvoice.id !== null && rawInvoice.id !== undefined;
    const existingRecord = isEditing ? await db.invoices.get(rawInvoice.id) : null;

    if (
      isEditing &&
      (!existingRecord ||
        rawInvoice.updatedAt !== existingRecord.updatedAt ||
        rawInvoice.revision !== existingRecord.revision)
    )
      throw Error('Record changed or deleted. Reopen the latest saved invoice before editing.');
    await remember(invoiceNumber);
    // Keep original business snapshot on edit unless none exists
    const businessSnapshot =
      isEditing && existingRecord?.businessSnapshot
        ? existingRecord.businessSnapshot
        : buildBusinessSnapshot(settings);

    const record = {
      invoiceNumber,
      normalized: normalize(invoiceNumber),
      revision: (existingRecord?.revision || 0) + 1,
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
        rate: Number(rawInvoice.vat.rate),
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
      throw new Error(
        'This invoice number is already saved. Please enter a unique invoice number.',
      );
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
    await transaction(async () => {
      await db.invoices.delete(id);
      if ((await getDraft())?.invoiceData.id === id) await clearDraft();
    });
  } catch (err) {
    console.error('Failed to delete invoice:', err);
    throw new Error('Could not delete this invoice from local storage.');
  }
}

export async function duplicateInvoiceById(id) {
  return transaction(async () => {
    const original = await db.invoices.get(id);
    if (!original) {
      throw new Error('Original invoice could not be found.');
    }
    const newNumber = await generateNextInvoiceNumber();
    const settings = await getSettings();
    const now = new Date().toISOString();
    const today = getTodayISO();

    const copy = {
      ...original,
      documentType:
        original.documentType === 'Receipt' && original.total > 0
          ? 'Invoice'
          : original.documentType,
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
    copy.id = null;

    return persist(copy);
  });
}
export function toggleInvoicePaymentStatus(id, expected) {
  return transaction(async () => {
    const inv = await db.invoices.get(id);
    if (!inv || (expected && expected.revision !== inv.revision))
      throw Error('Invoice changed or deleted. Reopen it first.');
    if (inv.documentType === 'Receipt' && inv.total > 0)
      throw Error('Edit this receipt and change it to Invoice before marking unpaid.');
    return persist({ ...inv, amountReceived: inv.paymentStatus === 'Paid' ? 0 : inv.total });
  });
}
export function saveDraft(invoiceData) {
  return db.drafts.put({ id: 'current', invoiceData, updatedAt: new Date().toISOString() });
}
export function getDraft() {
  return db.drafts.get('current');
}
export function clearDraft() {
  return db.drafts.delete('current');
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
    await db.transaction('rw', db.invoices, db.settings, db.drafts, db.counters, async () => {
      await db.invoices.clear();
      await db.settings.clear();
      await db.counters.clear();
      await db.drafts.clear();
    });
  } catch (err) {
    console.error('Failed to clear IndexedDB:', err);
    throw new Error('Could not clear local browser data.');
  }
}
