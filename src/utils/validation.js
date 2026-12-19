import { calculateInvoiceTotals } from './calculations.js';

export function validateInvoice(invoice, { existingNumbers = [], editingInvoiceId = null } = {}) {
  const errors = {};

  const invoiceNumber = String(invoice?.invoiceNumber || '').trim();
  if (!invoiceNumber) {
    errors.invoiceNumber = 'Invoice number is required.';
  } else {
    const normalized = invoiceNumber.toLowerCase();
    const conflict = existingNumbers.find(
      (entry) =>
        entry.invoiceNumber.toLowerCase() === normalized &&
        entry.id !== editingInvoiceId
    );
    if (conflict) {
      errors.invoiceNumber = `Invoice number "${invoiceNumber}" is already used. Choose a unique number.`;
    }
  }

  if (!invoice?.issueDate) {
    errors.issueDate = 'Issue date is required.';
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
      } else if (qtyRaw === '' || !Number.isFinite(qty) || qty <= 0) {
        itemErrors[idx] = 'Quantity must be greater than zero.';
      } else if (priceRaw === '' || !Number.isFinite(price) || price < 0) {
        itemErrors[idx] = 'Unit price cannot be negative.';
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
  if (sortCode && !/^[\d\s-]{6,10}$/.test(sortCode)) {
    errors.sortCode = 'Enter a valid UK sort code (e.g. 80-00-00).';
  }
  const accountNumber = String(settings?.bankInformation?.accountNumber || '').trim();
  if (accountNumber && !/^[\d\s]{6,12}$/.test(accountNumber)) {
    errors.accountNumber = 'Enter a valid account number (typically 8 digits).';
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateBackupData(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'The selected file is not a valid JSON backup object.' };
  }

  if (parsed.appName && parsed.appName !== 'RajaEnterprisesInvoiceGenerator') {
    return {
      valid: false,
      error: 'This backup file does not belong to Raja Enterprises Invoice Generator.',
    };
  }

  if (!Array.isArray(parsed.invoices)) {
    return {
      valid: false,
      error: 'Backup file is missing a valid "invoices" array.',
    };
  }

  const seenNumbers = new Set();
  for (let i = 0; i < parsed.invoices.length; i++) {
    const inv = parsed.invoices[i];
    if (!inv || typeof inv !== 'object') {
      return { valid: false, error: `Invoice record at index ${i} is malformed.` };
    }
    if (!inv.invoiceNumber || typeof inv.invoiceNumber !== 'string') {
      return { valid: false, error: `Invoice record at index ${i} is missing an invoice number.` };
    }
    const key = inv.invoiceNumber.trim().toLowerCase();
    if (seenNumbers.has(key)) {
      return {
        valid: false,
        error: `Backup contains duplicate invoice number "${inv.invoiceNumber}".`,
      };
    }
    seenNumbers.add(key);
    if (!Array.isArray(inv.items)) {
      return { valid: false, error: `Invoice "${inv.invoiceNumber}" has an invalid items list.` };
    }
  }

  if (parsed.settings !== undefined && parsed.settings !== null && typeof parsed.settings !== 'object') {
    return { valid: false, error: 'Backup settings object is malformed.' };
  }

  return { valid: true, error: null };
}
