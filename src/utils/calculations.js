/**
 * Exact currency & invoice calculation utilities using integer pence arithmetic
 * to eliminate IEEE 754 floating-point rounding errors.
 */

export function clampNonNegative(value) {
  const num = typeof value === 'string' ? parseFloat(value) : Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return num;
}

/**
 * Convert a pound amount (e.g. 12.99) safely into integer pence (1299).
 */
export function toPence(pounds) {
  const clean = clampNonNegative(pounds);
  return Math.round((clean + Number.EPSILON) * 100);
}

/**
 * Convert integer pence (1299) into pounds (12.99).
 */
export function fromPence(pence) {
  if (!Number.isFinite(pence)) return 0;
  return Math.round(pence) / 100;
}

/**
 * Calculate line total in integer pence supporting decimal quantities and unit prices.
 * Example: qty 2.5 * £12.50 = £31.25 (3125p)
 */
export function calculateLineTotalPence(quantity, unitPrice) {
  const qty = clampNonNegative(quantity);
  const pricePence = toPence(unitPrice);
  return Math.round(qty * pricePence + Number.EPSILON);
}

/**
 * Determine automatic payment status from grand total and amount received (in pence).
 */
export function derivePaymentStatus(totalPence, amountReceivedPence) {
  if (amountReceivedPence <= 0) {
    return 'Unpaid';
  }
  if (totalPence <= 0) {
    return 'Paid';
  }
  if (amountReceivedPence >= totalPence) {
    return 'Paid';
  }
  return 'Partially Paid';
}

/**
 * Compute full invoice totals from raw invoice form state.
 * All returned monetary numbers are exact 2-decimal pound values,
 * alongside integer `*Pence` values for precision-safe storage and summing.
 */
export function calculateInvoiceTotals({
  items = [],
  discount = { type: 'fixed', value: 0 },
  vat = { enabled: false, rate: 20 },
  amountReceived = 0,
  paymentMethod = 'Bank Transfer',
}) {
  const calculatedItems = items.map((item) => {
    const quantity = clampNonNegative(item?.quantity);
    const unitPrice = clampNonNegative(item?.unitPrice);
    const lineTotalPence = calculateLineTotalPence(quantity, unitPrice);
    return {
      ...item,
      quantity,
      unitPrice,
      lineTotalPence,
      lineTotal: fromPence(lineTotalPence),
    };
  });

  const subtotalPence = calculatedItems.reduce((sum, item) => sum + item.lineTotalPence, 0);

  // Discount calculation capped at subtotal
  const discountType = discount?.type === 'percentage' ? 'percentage' : 'fixed';
  const rawDiscountValue = clampNonNegative(discount?.value);
  let discountPence = 0;

  if (discountType === 'percentage') {
    const cappedPercent = Math.min(rawDiscountValue, 100);
    discountPence = Math.round((subtotalPence * cappedPercent) / 100 + Number.EPSILON);
  } else {
    discountPence = toPence(rawDiscountValue);
  }
  const discountExceeded =
    discountType === 'percentage'
      ? rawDiscountValue > 100
      : toPence(rawDiscountValue) > subtotalPence;
  discountPence = Math.min(discountPence, subtotalPence);

  const taxableAmountPence = Math.max(0, subtotalPence - discountPence);

  // VAT calculation (disabled by default)
  const vatEnabled = Boolean(vat?.enabled);
  const vatRate = vatEnabled ? Math.min(clampNonNegative(vat?.rate ?? 20), 100) : 0;
  const vatPence = vatEnabled
    ? Math.round((taxableAmountPence * vatRate) / 100 + Number.EPSILON)
    : 0;

  const totalPence = taxableAmountPence + vatPence;

  // Payment, balance due, cash change
  const amountReceivedPence = toPence(amountReceived);
  const balanceDuePence = Math.max(0, totalPence - amountReceivedPence);
  const changePence =
    paymentMethod === 'Cash' ? Math.max(0, amountReceivedPence - totalPence) : 0;
  const paymentStatus = derivePaymentStatus(totalPence, amountReceivedPence);

  return {
    items: calculatedItems,
    subtotalPence,
    subtotal: fromPence(subtotalPence),
    discountType,
    discountValue: rawDiscountValue,
    discountPence,
    discountAmount: fromPence(discountPence),
    discountExceeded,
    taxableAmountPence,
    taxableAmount: fromPence(taxableAmountPence),
    vatEnabled,
    vatRate,
    vatPence,
    vatAmount: fromPence(vatPence),
    totalPence,
    total: fromPence(totalPence),
    amountReceivedPence,
    amountReceived: fromPence(amountReceivedPence),
    balanceDuePence,
    balanceDue: fromPence(balanceDuePence),
    changePence,
    change: fromPence(changePence),
    paymentStatus,
  };
}
