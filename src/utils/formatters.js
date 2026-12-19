import {
  DEFAULT_COMPANY_INFO,
  DEFAULT_BANK_INFO,
  DEFAULT_INVOICE_PREFERENCES,
} from '../constants/defaults.js';

const gbpFormatter = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatGBP(value) {
  const num = Number(value);
  return gbpFormatter.format(Number.isFinite(num) ? num : 0);
}

export function formatAmountPlain(value) {
  const num = Number(value);
  return numberFormatter.format(Number.isFinite(num) ? num : 0);
}

export function formatQuantity(qty) {
  const num = Number(qty);
  if (!Number.isFinite(num)) return '0';
  return Number.isInteger(num) ? String(num) : String(parseFloat(num.toFixed(4)));
}

/**
 * Format an ISO date string (YYYY-MM-DD or full ISO timestamp) as UK date: DD/MM/YYYY
 */
export function formatDateUK(dateValue) {
  if (!dateValue) return '';
  const str = String(dateValue);
  // Handle YYYY-MM-DD cleanly without timezone shifting
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Format an ISO date string nicely for invoice display: e.g. 19 Dec 2026
 */
export function formatDateDisplayUK(dateValue) {
  if (!dateValue) return '';
  const str = String(dateValue);
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dateObj = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(dateValue);
  if (Number.isNaN(dateObj.getTime())) return str;
  return dateObj.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptyItem() {
  return {
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    description: '',
    quantity: 1,
    unitPrice: '',
  };
}

export function buildBusinessSnapshot(settings) {
  const company = {
    ...DEFAULT_COMPANY_INFO,
    ...(settings?.companyInformation || {}),
  };
  const bank = {
    ...DEFAULT_BANK_INFO,
    ...(settings?.bankInformation || {}),
  };
  const prefs = {
    ...DEFAULT_INVOICE_PREFERENCES,
    ...(settings?.invoicePreferences || {}),
  };
  return {
    companyInformation: company,
    bankInformation: bank,
    logo: settings?.logo || null,
    signature: settings?.signature || null,
    currency: settings?.currency || 'GBP',
    thankYouMessage: prefs.defaultThankYou || '',
  };
}

export function createInitialInvoice(invoiceNumber, settings) {
  const prefs = {
    ...DEFAULT_INVOICE_PREFERENCES,
    ...(settings?.invoicePreferences || {}),
  };
  return {
    id: null,
    invoiceNumber: invoiceNumber || `${prefs.invoicePrefix || 'RE-'}000001`,
    documentType: 'Invoice',
    issueDate: getTodayISO(),
    dueDate: '',
    customer: {
      name: '',
      address: '',
      phone: '',
      email: '',
    },
    items: [createEmptyItem()],
    discount: {
      type: 'fixed',
      value: 0,
    },
    vat: {
      enabled: false,
      rate: 20,
    },
    paymentMethod: 'Bank Transfer',
    amountReceived: 0,
    notes: '',
    paymentTerms: prefs.defaultPaymentTerms || '',
    showBankDetails: prefs.showBankDetailsByDefault !== false,
    includeSignature: false,
    template: prefs.defaultTemplate || 'classic',
    businessSnapshot: buildBusinessSnapshot(settings),
  };
}

export function sanitizeFilename(name) {
  return String(name || 'document')
    .trim()
    .replace(/[^a-zA-Z0-9\-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function getInvoicePdfFilename(invoiceNumber) {
  const safeNum = sanitizeFilename(invoiceNumber || 'draft');
  return `Raja-Enterprises-${safeNum}.pdf`;
}

export function formatAddressLines(company) {
  if (!company) return [];
  const cityPost = [company.city, company.postcode].filter(Boolean).join(', ');
  return [company.address, cityPost, company.country].filter((line) => line && line.trim());
}

export function hasBankDetails(bank) {
  return Boolean(
    bank?.bankName?.trim() &&
    bank.accountHolder?.trim() &&
    /^\d{8}$/.test(bank.accountNumber?.replace(/ /g, '')) &&
    /^\d{6}$/.test(bank.sortCode?.replace(/[ -]/g, '')),
  );
}
