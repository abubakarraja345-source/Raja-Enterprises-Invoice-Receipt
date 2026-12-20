import { Plus, Trash2, RefreshCw } from 'lucide-react';
import { DOCUMENT_TYPES, PAYMENT_METHODS, INVOICE_TEMPLATES } from '../../constants/defaults.js';
import { formatGBP } from '../../utils/formatters.js';
import { createEmptyItem } from '../../utils/formatters.js';
import StatusText from '../common/StatusText.jsx';

export default function InvoiceEditor({
  invoice,
  totals,
  errors,
  onChange,
  onAutoNumber,
  hasBankConfigured,
}) {
  const updateField = (field, value) => {
    onChange({ ...invoice, [field]: value });
  };

  const updateCustomer = (field, value) => {
    onChange({
      ...invoice,
      customer: {
        ...(invoice.customer || {}),
        [field]: value,
      },
    });
  };

  const updateItem = (index, field, value) => {
    const nextItems = (invoice.items || []).map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item,
    );
    onChange({ ...invoice, items: nextItems });
  };

  const addItem = () => {
    onChange({
      ...invoice,
      items: [...(invoice.items || []), createEmptyItem()],
    });
  };

  const removeItem = (index) => {
    const current = invoice.items || [];
    if (current.length <= 1) {
      onChange({ ...invoice, items: [createEmptyItem()] });
      return;
    }
    onChange({
      ...invoice,
      items: current.filter((_, idx) => idx !== index),
    });
  };

  const updateDiscount = (patch) => {
    onChange({
      ...invoice,
      discount: {
        type: 'fixed',
        value: 0,
        ...(invoice.discount || {}),
        ...patch,
      },
    });
  };

  const updateVat = (patch) => {
    onChange({
      ...invoice,
      vat: {
        enabled: false,
        rate: 20,
        ...(invoice.vat || {}),
        ...patch,
      },
    });
  };

  const handleMarkPaid = () => {
    if (
      totals.amountReceived > 0 &&
      totals.amountReceived !== totals.total &&
      !confirm('Replace the existing payment and any change?')
    )
      return;
    onChange({ ...invoice, payInFull: true, amountReceived: totals.total.toFixed(2) });
  };
  const handleMarkUnpaid = () => {
    const receipt = invoice.documentType === 'Receipt';
    if (receipt && !confirm('Change this receipt to an unpaid invoice and clear the payment?'))
      return;
    if (
      !receipt &&
      totals.amountReceived > 0 &&
      (invoice.id || !invoice.payInFull) &&
      !confirm('Clear the payment and any cash change?')
    )
      return;
    onChange({ ...invoice, documentType: 'Invoice', payInFull: false, amountReceived: '0.00' });
  };

  return (
    <div className="bg-white border border-[#E2E6E3] rounded-xl divide-y divide-[#ECEFEA]">
      {/* 1. Invoice Information */}
      <section className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-[#183C30]">Document Details</h2>
          <div
            className="flex items-center gap-1 p-1 bg-[#F0F2F0] rounded-lg"
            role="group"
            aria-label="Document type"
          >
            {DOCUMENT_TYPES.map((type) => {
              const active = (invoice.documentType || 'Invoice') === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => updateField('documentType', type)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#183C30] shadow-sm'
                      : 'text-[#565E5A] hover:text-[#222222]'
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="invoice-number" className="re-label">
              {invoice.documentType === 'Receipt' ? 'Receipt Number' : 'Invoice Number'}
            </label>
            <div className="flex gap-2">
              <input
                id="invoice-number"
                aria-invalid={Boolean(errors.invoiceNumber)}
                aria-describedby="invoice-errors"
                type="text"
                className="re-input font-mono"
                value={invoice.invoiceNumber || ''}
                onChange={(e) => updateField('invoiceNumber', e.target.value)}
                placeholder="RE-000001"
                autoComplete="off"
              />
              {!invoice.id && onAutoNumber && (
                <button
                  type="button"
                  onClick={onAutoNumber}
                  title="Generate next unique number"
                  className="px-3 py-2 text-xs font-medium text-[#183C30] bg-[#EEF3F1] border border-[#CBD8D2] rounded-lg hover:bg-[#E1EAE6] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Auto</span>
                </button>
              )}
            </div>
            {errors?.invoiceNumber && (
              <p className="mt-1 text-xs text-[#B42318]">{errors.invoiceNumber}</p>
            )}
          </div>

          <div>
            <label htmlFor="issue-date" className="re-label">
              Issue Date
            </label>
            <input
              id="issue-date"
              aria-invalid={Boolean(errors.issueDate)}
              aria-describedby="invoice-errors"
              type="date"
              className="re-input tabular-nums"
              value={invoice.issueDate || ''}
              onChange={(e) => updateField('issueDate', e.target.value)}
            />
            {errors?.issueDate && <p className="mt-1 text-xs text-[#B42318]">{errors.issueDate}</p>}
          </div>

          <div>
            <label htmlFor="due-date" className="re-label">
              Due Date <span className="text-[#78807C] font-normal">(optional)</span>
            </label>
            <input
              id="due-date"
              aria-invalid={Boolean(errors.dueDate)}
              aria-describedby="invoice-errors"
              type="date"
              className="re-input tabular-nums"
              value={invoice.dueDate || ''}
              onChange={(e) => updateField('dueDate', e.target.value)}
            />
            {errors?.dueDate && <p className="mt-1 text-xs text-[#B42318]">{errors.dueDate}</p>}
          </div>
        </div>
      </section>

      {/* 2. Customer Information */}
      <section className="p-5 sm:p-6 space-y-4">
        <h2 className="text-[15px] font-semibold text-[#183C30]">Customer Details</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="customer-name" className="re-label">
              Customer or Business Name
            </label>
            <input
              id="customer-name"
              aria-invalid={Boolean(errors.customerName)}
              aria-describedby="invoice-errors"
              type="text"
              className="re-input"
              value={invoice.customer?.name || ''}
              onChange={(e) => updateCustomer('name', e.target.value)}
              placeholder="e.g. Strathclyde Property Services Ltd"
            />
            {errors?.customerName && (
              <p className="mt-1 text-xs text-[#B42318]">{errors.customerName}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="customer-address" className="re-label">
              Customer Address
            </label>
            <textarea
              id="customer-address"
              rows={2}
              className="re-input resize-y"
              value={invoice.customer?.address || ''}
              onChange={(e) => updateCustomer('address', e.target.value)}
              placeholder={'Street address\nCity, Postcode'}
            />
          </div>

          <div>
            <label htmlFor="customer-phone" className="re-label">
              Phone Number <span className="text-[#78807C] font-normal">(optional)</span>
            </label>
            <input
              id="customer-phone"
              type="tel"
              className="re-input"
              value={invoice.customer?.phone || ''}
              onChange={(e) => updateCustomer('phone', e.target.value)}
              placeholder="07700 900000"
            />
          </div>

          <div>
            <label htmlFor="customer-email" className="re-label">
              Email Address <span className="text-[#78807C] font-normal">(optional)</span>
            </label>
            <input
              id="customer-email"
              aria-invalid={Boolean(errors.customerEmail)}
              aria-describedby="invoice-errors"
              type="email"
              className="re-input"
              value={invoice.customer?.email || ''}
              onChange={(e) => updateCustomer('email', e.target.value)}
              placeholder="accounts@customer.co.uk"
            />
            {errors?.customerEmail && (
              <p className="mt-1 text-xs text-[#B42318]">{errors.customerEmail}</p>
            )}
          </div>
        </div>
      </section>

      {/* 3. Items & Services */}
      <section className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-[#183C30]">Items and Services</h2>
          <span className="text-xs text-[#666E6A] tabular-nums">
            {(invoice.items || []).length} {(invoice.items || []).length === 1 ? 'item' : 'items'}
          </span>
        </div>

        <div className="space-y-3">
          {(invoice.items || []).map((item, idx) => {
            const calc = totals.items[idx];
            const rowErr = errors?.itemErrors?.[idx];
            return (
              <div
                key={item.id || idx}
                className="pb-3.5 border-b border-[#ECEFEA] last:border-b-0 last:pb-0 space-y-2.5"
              >
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <label
                      htmlFor={`item-desc-${idx}`}
                      className="text-xs font-medium text-[#545C58] mb-1 block"
                    >
                      Description
                    </label>
                    <input
                      id={`item-desc-${idx}`}
                      type="text"
                      className="re-input"
                      aria-invalid={Boolean(errors.itemErrors?.[idx])}
                      aria-describedby="invoice-errors"
                      value={item.description}
                      onChange={(e) => updateItem(idx, 'description', e.target.value)}
                      placeholder="Describe item or service"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    aria-label={`Remove item ${idx + 1}`}
                    className="mt-6 p-2.5 text-[#6E7672] hover:text-[#B42318] hover:bg-[#FDF2F2] rounded-lg transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-12 gap-2.5 items-end">
                  <div className="col-span-4 sm:col-span-3">
                    <label
                      htmlFor={`item-qty-${idx}`}
                      className="text-xs font-medium text-[#545C58] mb-1 block"
                    >
                      Qty
                    </label>
                    <input
                      id={`item-qty-${idx}`}
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      className="re-input tabular-nums"
                      aria-invalid={Boolean(errors.itemErrors?.[idx])}
                      aria-describedby="invoice-errors"
                      value={item.quantity}
                      onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                      placeholder="1"
                    />
                  </div>

                  <div className="col-span-4 sm:col-span-5">
                    <label
                      htmlFor={`item-price-${idx}`}
                      className="text-xs font-medium text-[#545C58] mb-1 block"
                    >
                      Unit Price (£)
                    </label>
                    <input
                      id={`item-price-${idx}`}
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      className="re-input tabular-nums"
                      aria-invalid={Boolean(errors.itemErrors?.[idx])}
                      aria-describedby="invoice-errors"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                      placeholder="0.00"
                    />
                  </div>

                  <div className="col-span-4 text-right pb-2">
                    <div className="text-[11px] text-[#666E6A]">Line Total</div>
                    <div className="text-sm font-semibold text-[#222222] tabular-nums">
                      {formatGBP(calc?.lineTotal || 0)}
                    </div>
                  </div>
                </div>

                {rowErr && <p className="text-xs text-[#B42318]">{rowErr}</p>}
              </div>
            );
          })}
        </div>

        {errors?.items && !errors?.itemErrors && (
          <p className="text-xs text-[#B42318]">{errors.items}</p>
        )}

        <button
          type="button"
          onClick={addItem}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#183C30] bg-[#EEF3F1] border border-[#C6D5CE] rounded-lg hover:bg-[#E1EAE6] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Item</span>
        </button>
      </section>

      {/* 4. Discount & VAT */}
      <section className="p-5 sm:p-6 space-y-4">
        <h2 className="text-[15px] font-semibold text-[#183C30]">Discount and VAT</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Discount */}
          <div className="space-y-2">
            <label htmlFor="discount-value" className="re-label">
              Discount <span className="text-[#78807C] font-normal">(optional)</span>
            </label>
            <div className="flex gap-2">
              <div
                className="flex items-center gap-0.5 p-1 bg-[#F0F2F0] rounded-lg shrink-0"
                role="group"
                aria-label="Discount type"
              >
                <button
                  type="button"
                  onClick={() => updateDiscount({ type: 'fixed' })}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    (invoice.discount?.type || 'fixed') === 'fixed'
                      ? 'bg-white text-[#183C30] shadow-sm'
                      : 'text-[#565E5A] hover:text-[#222222]'
                  }`}
                >
                  £
                </button>
                <button
                  type="button"
                  onClick={() => updateDiscount({ type: 'percentage' })}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    invoice.discount?.type === 'percentage'
                      ? 'bg-white text-[#183C30] shadow-sm'
                      : 'text-[#565E5A] hover:text-[#222222]'
                  }`}
                >
                  %
                </button>
              </div>
              <input
                id="discount-value"
                aria-invalid={Boolean(errors.discount)}
                aria-describedby="invoice-errors"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                className="re-input tabular-nums"
                value={invoice.discount?.value ?? 0}
                onChange={(e) => updateDiscount({ value: e.target.value })}
                placeholder="0.00"
              />
            </div>
            {(errors?.discount || totals.discountExceeded) && (
              <p className="text-xs text-[#B42318]">
                {errors?.discount ||
                  (invoice.discount?.type === 'percentage'
                    ? 'Discount cannot exceed 100%.'
                    : 'Discount cannot exceed subtotal.')}
              </p>
            )}
          </div>

          {/* VAT */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="vat-toggle" className="re-label !mb-0">
                Apply VAT
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#4A524E] cursor-pointer select-none">
                <input
                  id="vat-toggle"
                  type="checkbox"
                  checked={Boolean(invoice.vat?.enabled)}
                  onChange={(e) => updateVat({ enabled: e.target.checked })}
                  className="w-4 h-4 rounded border-[#C2CAC5] accent-[#183C30] cursor-pointer"
                />
                <span>{invoice.vat?.enabled ? 'Enabled' : 'Disabled'}</span>
              </label>
            </div>
            <div className="relative">
              <input
                id="vat-rate"
                type="number"
                min="0"
                max="100"
                step="0.5"
                inputMode="decimal"
                disabled={!invoice.vat?.enabled}
                className="re-input tabular-nums pr-8"
                value={invoice.vat?.rate ?? 20}
                onChange={(e) => updateVat({ rate: e.target.value })}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6E7672]">
                %
              </span>
            </div>
            {errors?.vatRate && <p className="text-xs text-[#B42318]">{errors.vatRate}</p>}
          </div>
        </div>

        {/* Summary breakdown */}
        <div className="mt-2 pt-4 border-t border-[#ECEFEA] space-y-1.5 text-sm">
          <div className="flex justify-between text-[#545C58]">
            <span>Subtotal</span>
            <span className="tabular-nums font-medium text-[#222222]">
              {formatGBP(totals.subtotal)}
            </span>
          </div>
          {totals.discountPence > 0 && (
            <div className="flex justify-between text-[#545C58]">
              <span>
                Discount
                {totals.discountType === 'percentage' ? ` (${totals.discountValue}%)` : ''}
              </span>
              <span className="tabular-nums font-medium text-[#222222]">
                -{formatGBP(totals.discountAmount)}
              </span>
            </div>
          )}
          {totals.vatEnabled && (
            <div className="flex justify-between text-[#545C58]">
              <span>VAT ({totals.vatRate}%)</span>
              <span className="tabular-nums font-medium text-[#222222]">
                {formatGBP(totals.vatAmount)}
              </span>
            </div>
          )}
          <div className="flex justify-between items-baseline pt-2 border-t border-[#E2E6E3]">
            <span className="font-semibold text-[#183C30]">Grand Total</span>
            <span className="text-lg font-bold text-[#183C30] tabular-nums">
              {formatGBP(totals.total)}
            </span>
          </div>
        </div>
      </section>

      {/* 5. Payment Information */}
      <section className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-[#183C30]">Payment Information</h2>
          <div className="flex items-center gap-3">
            <div className="text-xs text-[#5C6360]">
              Status: <StatusText status={totals.paymentStatus} />
            </div>
            <div
              className="flex items-center gap-0.5 p-0.5 bg-[#F0F2F0] rounded-lg"
              role="group"
              aria-label="Quick payment status toggle"
            >
              <button
                type="button"
                aria-pressed={totals.paymentStatus === 'Unpaid'}
                onClick={handleMarkUnpaid}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  totals.paymentStatus === 'Unpaid'
                    ? 'bg-white text-[#A12A22] shadow-sm'
                    : 'text-[#565E5A] hover:text-[#222222]'
                }`}
              >
                Unpaid
              </button>
              <button
                type="button"
                aria-pressed={totals.paymentStatus === 'Paid'}
                onClick={handleMarkPaid}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  totals.paymentStatus === 'Paid'
                    ? 'bg-white text-[#183C30] shadow-sm'
                    : 'text-[#565E5A] hover:text-[#222222]'
                }`}
              >
                Paid
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="payment-method" className="re-label">
              Payment Method
            </label>
            <select
              id="payment-method"
              className="re-input cursor-pointer"
              value={invoice.paymentMethod || 'Bank Transfer'}
              onChange={(e) => updateField('paymentMethod', e.target.value)}
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="amount-received" className="re-label !mb-0">
                Amount Received (£)
              </label>
              {totals.paymentStatus === 'Paid' && totals.totalPence > 0 ? (
                <button
                  type="button"
                  onClick={handleMarkUnpaid}
                  className="text-xs font-medium text-[#A12A22] hover:underline cursor-pointer"
                >
                  Mark Unpaid
                </button>
              ) : (
                totals.totalPence > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkPaid}
                    className="text-xs font-medium text-[#183C30] hover:underline cursor-pointer"
                  >
                    Mark Paid
                  </button>
                )
              )}
            </div>
            <input
              id="amount-received"
              aria-invalid={Boolean(errors.amountReceived)}
              aria-describedby="invoice-errors"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              className="re-input tabular-nums"
              value={invoice.amountReceived ?? 0}
              onChange={(e) =>
                onChange({ ...invoice, payInFull: false, amountReceived: e.target.value })
              }
              placeholder="0.00"
            />
            {invoice.payInFull && (
              <p className="text-xs text-[#5C6360]">
                Amount received follows the bill total. Enter a different amount to stop.
              </p>
            )}
            {totals.totalPence === 0 && invoice.items.every((i) => i.unitPrice !== '') && (
              <p className="text-xs text-[#5C6360]">A £0 bill is settled automatically.</p>
            )}
            {errors?.amountReceived && (
              <p className="mt-1 text-xs text-[#B42318]">{errors.amountReceived}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 text-sm">
          <div className="bg-[#F6F8F6] rounded-lg px-3.5 py-2.5">
            <div className="text-xs text-[#666E6A]">Outstanding Balance</div>
            <div className="text-base font-semibold text-[#222222] tabular-nums mt-0.5">
              {formatGBP(totals.balanceDue)}
            </div>
          </div>

          <div className="bg-[#F6F8F6] rounded-lg px-3.5 py-2.5">
            <div className="text-xs text-[#666E6A]">
              {invoice.paymentMethod === 'Cash' ? 'Cash Change' : 'Payment Status'}
            </div>
            <div className="text-base font-semibold text-[#183C30] tabular-nums mt-0.5">
              {invoice.paymentMethod === 'Cash' ? (
                formatGBP(totals.change)
              ) : (
                <StatusText status={totals.paymentStatus} />
              )}
            </div>
          </div>
        </div>

        <p className="text-xs text-[#707874]">
          Payment details are recorded manually for your invoice and receipt records.
        </p>
      </section>

      {/* 6. Additional Information */}
      <section className="p-5 sm:p-6 space-y-4">
        <h2 className="text-[15px] font-semibold text-[#183C30]">Additional Information</h2>

        <div>
          <label htmlFor="invoice-template" className="re-label">
            Invoice Template
          </label>
          <select
            id="invoice-template"
            className="re-input cursor-pointer"
            value={invoice.template || 'classic'}
            onChange={(e) => updateField('template', e.target.value)}
          >
            {INVOICE_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name} — {tpl.description}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="invoice-notes" className="re-label">
            Notes <span className="text-[#78807C] font-normal">(optional)</span>
          </label>
          <textarea
            id="invoice-notes"
            rows={2}
            className="re-input resize-y"
            value={invoice.notes || ''}
            onChange={(e) => updateField('notes', e.target.value)}
            placeholder="Any extra details or job reference for the customer"
          />
        </div>

        <div>
          <label htmlFor="payment-terms" className="re-label">
            Payment Terms <span className="text-[#78807C] font-normal">(optional)</span>
          </label>
          <textarea
            id="payment-terms"
            rows={2}
            className="re-input resize-y"
            value={invoice.paymentTerms || ''}
            onChange={(e) => updateField('paymentTerms', e.target.value)}
            placeholder="Payment due within 14 days of issue date."
          />
        </div>

        <div className="space-y-2.5 pt-1">
          <label className="flex items-start gap-2.5 text-sm text-[#363C39] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={invoice.showBankDetails !== false}
              onChange={(e) => updateField('showBankDetails', e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded accent-[#183C30] cursor-pointer"
            />
            <span>
              Show bank details on document
              {!hasBankConfigured && (
                <span className="block text-xs text-[#7A7E7B]">
                  Bank details are hidden until the bank name, holder, account number and sort code
                  are complete in the business snapshot.
                </span>
              )}
            </span>
          </label>

          <label className="flex items-start gap-2.5 text-sm text-[#363C39] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(invoice.includeSignature)}
              onChange={(e) => updateField('includeSignature', e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded accent-[#183C30] cursor-pointer"
            />
            <span>Include authorised signature section</span>
          </label>
        </div>
      </section>
    </div>
  );
}
