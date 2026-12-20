import {
  DEFAULT_SETTINGS,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  DOCUMENT_TYPES,
  INVOICE_TEMPLATES,
} from '../constants/defaults.js';
import { decimal } from './calculations.js';
import { buildBusinessSnapshot, createInitialInvoice } from './formatters.js';
import { imageSource } from './images.js';
const date = (v) =>
  typeof v === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  !v.startsWith('0000') &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().startsWith(v);
const stamp = (v) =>
  typeof v === 'string' && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;
const template = (v) => INVOICE_TEMPLATES.some((t) => t.id === v);
const string = (v) => typeof v === 'string' && v.length <= 10000;
function shape(obj, model, extra = []) {
  return (
    obj &&
    typeof obj === 'object' &&
    !Array.isArray(obj) &&
    Object.keys(obj).every((k) => Object.hasOwn(model, k) || extra.includes(k)) &&
    Object.entries(model).every(([k, v]) =>
      typeof v === 'string'
        ? string(obj[k])
        : typeof v === 'boolean'
          ? typeof obj[k] === 'boolean'
          : Object.hasOwn(obj, k),
    )
  );
}
import { calculateInvoiceTotals } from './calculations.js';

const invoiceShape = createInitialInvoice();
export function validateInvoice(invoice, { existingNumbers = [], editingInvoiceId = null } = {}) {
  const errors = {};
  const model = invoiceShape;
  if (!invoice || !Array.isArray(invoice.items) || !invoice.discount || !invoice.vat)
    return { isValid: false, errors: { items: 'Missing invoice fields.' } };
  if (
    ('payInFull' in invoice && typeof invoice.payInFull !== 'boolean') ||
    !string(invoice.invoiceNumber) ||
    !shape(invoice, model, [
      'normalized',
      'revision',
      'payInFull',
      'createdAt',
      'updatedAt',
      'subtotal',
      'total',
      'balanceDue',
      'change',
      'paymentStatus',
    ]) ||
    !shape(invoice.customer, model.customer) ||
    !shape(invoice.discount, model.discount, ['amount']) ||
    !shape(invoice.vat, model.vat, ['amount']) ||
    invoice.items.length > 1000 ||
    invoice.items.some(
      (i) => !shape(i, { id: '', description: '', quantity: 1, unitPrice: 1 }, ['lineTotal']),
    ) ||
    new Set(invoice.items.map((i) => i?.id)).size !== invoice.items.length ||
    invoice.invoiceNumber.length > 100 ||
    !template(invoice.template) ||
    !DOCUMENT_TYPES.includes(invoice.documentType) ||
    !PAYMENT_METHODS.includes(invoice.paymentMethod) ||
    !['fixed', 'percentage'].includes(invoice.discount.type)
  )
    errors.fields = 'Check invoice fields, lengths and choices.';
  if (invoice.dueDate && !date(invoice.dueDate)) errors.dueDate = 'Enter a valid due date.';
  if (
    !decimal(invoice.discount.value) ||
    !decimal(invoice.vat.rate) ||
    invoice.vat.rate > 100 ||
    !decimal(invoice.amountReceived)
  )
    errors.amounts =
      'Use positive amounts or zero with up to two decimal places and VAT up to 100%.';
  const result = calculateInvoiceTotals(invoice);
  if (result.subtotalPence > 999999999999 || result.totalPence > 999999999999)
    errors.total = 'Invoice exceeds the supported amount.';
  if (invoice.paymentMethod !== 'Cash' && result.amountReceivedPence > result.totalPence)
    errors.amountReceived = 'Only cash payments can exceed the total.';
  if (invoice.documentType === 'Receipt' && result.paymentStatus !== 'Paid')
    errors.amountReceived = 'Use Invoice until fully paid.';

  const invoiceNumber = String(invoice?.invoiceNumber || '').trim();
  if (!invoiceNumber) {
    errors.invoiceNumber = 'Invoice number is required.';
  } else {
    const normalized = invoiceNumber.toLowerCase();
    const conflict = existingNumbers.find(
      (entry) =>
        entry.invoiceNumber.trim().toLowerCase() === normalized && entry.id !== editingInvoiceId,
    );
    if (conflict) {
      errors.invoiceNumber = `Invoice number "${invoiceNumber}" is already used. Choose a unique number.`;
    }
  }

  if (!date(invoice?.issueDate)) {
    errors.issueDate = 'Enter a valid issue date.';
  }

  if (invoice?.dueDate && invoice?.issueDate && invoice.dueDate < invoice.issueDate) {
    errors.dueDate = 'Due date cannot be earlier than the issue date.';
  }

  if (!String(invoice?.customer?.name || '').trim()) {
    errors.customerName = 'Customer or business name is required.';
  }

  const email = String(invoice?.customer?.email || '').trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.customerEmail = 'Please enter a valid email address.';
  }

  const items = Array.isArray(invoice?.items) ? invoice.items : [];
  if (items.length === 0) {
    errors.items = 'Add at least one item or service.';
  } else {
    const itemErrors = {};
    let hasValidRow = false;
    items.forEach((item, idx) => {
      const desc = String(item?.description || '').trim();
      const qtyRaw = item?.quantity;
      const priceRaw = item?.unitPrice;
      const qty = Number(qtyRaw);
      const price = Number(priceRaw);

      if (!desc) {
        itemErrors[idx] = 'Enter a description.';
      } else if (!decimal(qtyRaw, 4) || !Number.isFinite(qty) || qty <= 0) {
        itemErrors[idx] = 'Enter a positive quantity with up to four decimal places.';
      } else if (!decimal(priceRaw) || !Number.isFinite(price) || price < 0) {
        itemErrors[idx] = 'Enter a non-negative price with up to two decimal places.';
      } else {
        hasValidRow = true;
      }
    });
    if (Object.keys(itemErrors).length > 0) {
      errors.itemErrors = itemErrors;
      errors.items = 'Please check the highlighted item rows.';
    } else if (!hasValidRow) {
      errors.items = 'Add at least one complete item or service.';
    }
  }

  const discountVal = Number(invoice?.discount?.value ?? 0);
  if (!Number.isFinite(discountVal) || discountVal < 0) {
    errors.discount = 'Discount cannot be negative.';
  } else {
    const totals = calculateInvoiceTotals(invoice || {});
    if (totals.discountExceeded) {
      errors.discount =
        invoice?.discount?.type === 'percentage'
          ? 'Percentage discount cannot exceed 100%.'
          : 'Fixed discount cannot exceed the subtotal.';
    }
  }

  if (invoice?.vat?.enabled) {
    const vatRate = Number(invoice.vat.rate);
    if (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) {
      errors.vatRate = 'VAT rate must be between 0% and 100%.';
    }
  }

  const amountReceived = Number(invoice?.amountReceived ?? 0);
  if (!Number.isFinite(amountReceived) || amountReceived < 0) {
    errors.amountReceived = 'Amount received cannot be negative.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateSettings(settings) {
  const errors = {};
  if (
    !shape(settings, DEFAULT_SETTINGS) ||
    !shape(settings.companyInformation, DEFAULT_SETTINGS.companyInformation) ||
    !shape(settings.bankInformation, DEFAULT_SETTINGS.bankInformation) ||
    !shape(settings.invoicePreferences, DEFAULT_SETTINGS.invoicePreferences) ||
    settings.currency !== 'GBP' ||
    settings.id !== 'default' ||
    settings.invoicePreferences.defaultCurrency !== 'GBP' ||
    !template(settings.invoicePreferences.defaultTemplate) ||
    settings.invoicePreferences.invoicePrefix.length > 40 ||
    ![settings.logo, settings.signature].every(imageSource)
  )
    errors.settings = 'Invalid business settings or unsupported image.';
  if (!String(settings?.companyInformation?.businessName || '').trim()) {
    errors.businessName = 'Business name is required.';
  }
  const email = String(settings?.companyInformation?.email || '').trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid business email address.';
  }
  const prefix = String(settings?.invoicePreferences?.invoicePrefix || '').trim();
  if (!prefix) {
    errors.invoicePrefix = 'Invoice prefix is required (e.g. RE-).';
  }
  const sortCode = String(settings?.bankInformation?.sortCode || '').trim();
  if (sortCode && !/^\d{6}$/.test(sortCode.replace(/[ -]/g, ''))) {
    errors.sortCode = 'Enter a valid UK sort code (e.g. 80-00-00).';
  }
  const accountNumber = String(settings?.bankInformation?.accountNumber || '').trim();
  if (accountNumber && !/^\d{8}$/.test(accountNumber.replace(/ /g, ''))) {
    errors.accountNumber = 'Enter a valid account number (typically 8 digits).';
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateBackupData(p) {
  try {
    if (
      !Object.keys(p).every((k) =>
        ['invoices', 'settings', 'appName', 'exportedAt', 'schemaVersion', 'counters'].includes(k),
      )
    )
      throw Error();
    if (
      p.appName !== 'RajaEnterprisesInvoiceGenerator' ||
      ![1, 2].includes(p.schemaVersion) ||
      !stamp(p.exportedAt) ||
      !Array.isArray(p.invoices) ||
      !validateSettings(p.settings).isValid ||
      !stamp(p.settings.updatedAt)
    )
      throw Error();
    if (
      p.schemaVersion === 2 &&
      (!Array.isArray(p.counters) ||
        p.counters.some(
          (c) =>
            !string(c.id) ||
            !c.id ||
            Object.keys(c).length !== 2 ||
            !Number.isSafeInteger(c.value) ||
            c.value < 0,
        ))
    )
      throw Error();
    if (new Set(p.invoices.map((i) => i.id)).size !== p.invoices.length) throw Error();
    const seen = new Set();
    for (const i of p.invoices) {
      const key = i.invoiceNumber.trim().toLowerCase();
      if (seen.has(key)) throw Error();
      seen.add(key);
      const b = i.businessSnapshot;
      if (
        'payInFull' in i ||
        !shape(b, buildBusinessSnapshot()) ||
        !validateSettings({
          ...DEFAULT_SETTINGS,
          companyInformation: b.companyInformation,
          bankInformation: b.bankInformation,
          logo: b.logo,
          signature: b.signature,
          currency: b.currency,
        }).isValid ||
        !stamp(i.createdAt) ||
        !stamp(i.updatedAt) ||
        !Number.isSafeInteger(i.id) ||
        i.id <= 0 ||
        !PAYMENT_STATUSES.includes(i.paymentStatus) ||
        !validateInvoice(i).isValid
      )
        throw Error();
      const t = calculateInvoiceTotals(i);
      if (
        ['subtotal', 'total', 'amountReceived', 'balanceDue', 'change'].some(
          (k) => i[k] !== t[k],
        ) ||
        i.items.some((r, j) => r.lineTotal !== t.items[j].lineTotal) ||
        i.discount.amount !== t.discountAmount ||
        i.vat.amount !== t.vatAmount ||
        (i.paymentStatus !== t.paymentStatus &&
          !(p.schemaVersion === 1 && i.total === 0 && i.paymentStatus === 'Unpaid'))
      )
        throw Error();
    }
    return { valid: true };
  } catch {
    return {
      valid: false,
      error:
        'Invalid or incompatible backup. Check settings, images, duplicate numbers, dates and totals. No data changed.',
    };
  }
}
