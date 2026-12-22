import { formatGBP, formatQuantity } from '../../utils/formatters.js';
import { columnWidths, insetMm } from '../../utils/invoiceLayout.js';

export function CompanyHeading({ company }) {
  return (
    <>
      <h1 className="company-heading font-bold tracking-tight leading-tight">
        {company.businessName || 'Raja Enterprises'}
      </h1>
      {company.proprietorName && (
        <p className="text-[12px] font-medium mt-0.5 text-[#444]">
          Proprietor: {company.proprietorName}
        </p>
      )}
    </>
  );
}

export function InvoiceFigures({ invoice, totals: t }) {
  const rows = [
    ['Subtotal', formatGBP(t.subtotal)],
    t.discountPence > 0 && [
      t.discountType === 'percentage' ? `Discount (${t.discountValue}%)` : 'Discount',
      '-' + formatGBP(t.discountAmount),
    ],
    t.vatEnabled && [`VAT (${t.vatRate}%)`, formatGBP(t.vatAmount)],
    [
      invoice.template === 'minimal' ? 'TOTAL' : 'Grand Total',
      formatGBP(t.total),
      'grand',
    ],
    [`Amount Received (${invoice.paymentMethod})`, formatGBP(t.amountReceived)],
    t.balanceDuePence > 0 && [
      'Outstanding Balance',
      formatGBP(t.balanceDue),
      'font-semibold',
    ],
    t.changePence > 0 && ['Cash Change Due', formatGBP(t.change), 'font-semibold'],
  ].filter(Boolean);
  return (
    <div
      className="invoice-figures tabular-nums text-[11px]"
      style={{ '--inset': insetMm + 'mm' }}
    >
      <table className="w-full border-collapse">
        <colgroup>
          {columnWidths.map((width, i) => (
            <col key={i} style={{ width: width + '%' }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {['Description', 'Qty', 'Unit Price', 'Amount'].map((label) => (
              <th key={label}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.items.length ? (
            t.items.map((item, i) => (
              <tr key={item.id || i} className="border-b border-[#E5E9E6]">
                <td className="whitespace-pre-wrap">{item.description || '—'}</td>
                <td>{formatQuantity(item.quantity)}</td>
                <td>{formatGBP(item.unitPrice)}</td>
                <td className="font-medium">{formatGBP(item.lineTotal)}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={4} className="text-center">
                No items added yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <div className="invoice-totals ml-auto mt-6 w-[56%] break-inside-avoid">
        {rows.map(([label, value, style = '']) => (
          <div key={label} className={'invoice-total-row ' + style}>
            <span>{label}</span>
            <span className="text-right whitespace-nowrap">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
