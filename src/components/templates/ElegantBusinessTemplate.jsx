import {
  formatGBP,
  formatQuantity,
  formatDateDisplayUK,
  formatAddressLines,
  hasBankDetails,
} from '../../utils/formatters.js';
import { DEFAULT_MONOLITH_SVG_DATA_URI } from '../../constants/defaults.js';

function getLogoSrc(snapshot) {
  return snapshot?.logo || DEFAULT_MONOLITH_SVG_DATA_URI;
}

export default function ElegantBusinessTemplate({ invoice, totals, snapshot }) {
  const company = snapshot?.companyInformation || {};
  const bank = snapshot?.bankInformation || {};
  const addressLines = formatAddressLines(company);
  const heading = (invoice.documentType || 'Invoice').toUpperCase();
  const showBank = invoice.showBankDetails !== false && hasBankDetails(bank);
  const showSignature = Boolean(invoice.includeSignature);
  const customer = invoice.customer || {};
  const customerAddressLines = (customer.address || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="a4-paper bg-white text-[#222222] font-sans p-[9mm] flex">
      <div className="flex-1 flex flex-col justify-between border border-[#183C30]/35 rounded-sm overflow-hidden">
        <div>
          {/* Soft green header band */}
          <div className="bg-[#EEF3F1] border-b border-[#183C30]/20 px-[11mm] py-[10mm] flex items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <img
                src={getLogoSrc(snapshot)}
                alt={`${company.businessName || 'Raja Enterprises'} logo`}
                className="w-14 h-14 object-contain rounded shrink-0"
              />
              <div>
                <h1 className="text-[20px] font-bold tracking-tight text-[#183C30]">
                  {company.businessName || 'Raja Enterprises'}
                </h1>
                {company.proprietorName && (
                  <p className="text-[11px] text-[#3F4D47] mt-0.5">
                    {company.proprietorName}
                  </p>
                )}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[24px] font-bold tracking-[0.08em] text-[#183C30]">
                {heading}
              </div>
              <div className="font-mono text-[11.5px] font-medium text-[#2F3B36] mt-1">
                {invoice.invoiceNumber || '—'}
              </div>
            </div>
          </div>

          <div className="px-[11mm] pt-6 pb-4">
            {/* Organized Billing Sections */}
            <div className="grid grid-cols-3 gap-4 pb-6 border-b border-[#E1E6E3] text-[10.5px]">
              <div>
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.09em] text-[#183C30] mb-1.5">
                  Business Address
                </div>
                <div className="leading-[1.55] text-[#454D49] space-y-0.5">
                  {addressLines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                  {company.phone && <div>Tel: {company.phone}</div>}
                  {company.email && <div>{company.email}</div>}
                  {company.companyNumber && <div>Reg: {company.companyNumber}</div>}
                  {company.vatNumber && <div>VAT: {company.vatNumber}</div>}
                </div>
              </div>

              <div>
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.09em] text-[#183C30] mb-1.5">
                  {invoice.documentType === 'Receipt' ? 'Received From' : 'Billed To'}
                </div>
                <div className="font-semibold text-[11.5px] text-[#222222] mb-0.5">
                  {customer.name || 'Customer Name'}
                </div>
                <div className="leading-[1.55] text-[#454D49] space-y-0.5">
                  {customerAddressLines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                  {customer.phone && <div>Tel: {customer.phone}</div>}
                  {customer.email && <div>{customer.email}</div>}
                </div>
              </div>

              <div className="bg-[#FAFBFA] border border-[#E3E7E4] rounded p-3 space-y-1.5 tabular-nums">
                <div className="flex justify-between gap-2">
                  <span className="text-[#666E6A]">Issue Date</span>
                  <span className="font-medium text-[#222222]">
                    {formatDateDisplayUK(invoice.issueDate) || '—'}
                  </span>
                </div>
                {invoice.dueDate && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#666E6A]">Due Date</span>
                    <span className="font-medium text-[#222222]">
                      {formatDateDisplayUK(invoice.dueDate)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-[#666E6A]">Method</span>
                  <span className="font-medium text-[#222222]">
                    {invoice.paymentMethod}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pt-1 border-t border-[#E3E7E4]">
                  <span className="text-[#666E6A]">Status</span>
                  <span className="font-semibold text-[#183C30]">
                    {totals.paymentStatus}
                  </span>
                </div>
              </div>
            </div>

            {/* Line Items */}
            <div className="mt-6">
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="border-y-2 border-[#183C30] text-[#183C30]">
                    <th className="py-2.5 px-2.5 text-left font-semibold w-[52%]">
                      Description
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold w-[13%]">
                      Qty
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold w-[17%]">
                      Unit Price
                    </th>
                    <th className="py-2.5 px-2.5 text-right font-semibold w-[18%]">
                      Line Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {totals.items.length === 0 ? (
                    <tr className="border-b border-[#E5E9E6]">
                      <td colSpan={4} className="py-6 text-center text-[#777E7A]">
                        No items added yet.
                      </td>
                    </tr>
                  ) : (
                    totals.items.map((item, idx) => (
                      <tr key={item.id || idx} className="border-b border-[#E5E9E6]">
                        <td className="py-2.5 px-2.5 text-[#222222] whitespace-pre-wrap break-words align-top">
                          {item.description || '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-[#454D49] align-top">
                          {formatQuantity(item.quantity)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-[#454D49] align-top">
                          {formatGBP(item.unitPrice)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums font-medium text-[#222222] align-top">
                          {formatGBP(item.lineTotal)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Totals Panel */}
            <div className="flex justify-end mt-6">
              <div className="w-[50%] bg-[#F8FAF9] border border-[#DCE3DF] rounded p-4 space-y-2 text-[11px]">
                <div className="flex justify-between text-[#4A524E]">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-medium text-[#222222]">
                    {formatGBP(totals.subtotal)}
                  </span>
                </div>

                {totals.discountPence > 0 && (
                  <div className="flex justify-between text-[#4A524E]">
                    <span>
                      Discount
                      {totals.discountType === 'percentage'
                        ? ` (${totals.discountValue}%)`
                        : ''}
                    </span>
                    <span className="tabular-nums font-medium text-[#222222]">
                      -{formatGBP(totals.discountAmount)}
                    </span>
                  </div>
                )}

                {totals.vatEnabled && (
                  <div className="flex justify-between text-[#4A524E]">
                    <span>VAT ({totals.vatRate}%)</span>
                    <span className="tabular-nums font-medium text-[#222222]">
                      {formatGBP(totals.vatAmount)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between items-center border-t border-[#183C30]/30 pt-2.5 mt-1">
                  <span className="text-[12.5px] font-bold text-[#183C30]">
                    Grand Total
                  </span>
                  <span className="text-[17px] font-bold text-[#183C30] tabular-nums">
                    {formatGBP(totals.total)}
                  </span>
                </div>

                <div className="flex justify-between text-[10.5px] text-[#4A524E] pt-1">
                  <span>Amount Received</span>
                  <span className="tabular-nums font-medium text-[#222222]">
                    {formatGBP(totals.amountReceived)}
                  </span>
                </div>

                {totals.balanceDuePence > 0 && (
                  <div className="flex justify-between text-[10.5px] font-semibold text-[#222222]">
                    <span>Balance Due</span>
                    <span className="tabular-nums">{formatGBP(totals.balanceDue)}</span>
                  </div>
                )}

                {totals.changePence > 0 && (
                  <div className="flex justify-between text-[10.5px] font-semibold text-[#183C30]">
                    <span>Cash Change</span>
                    <span className="tabular-nums">{formatGBP(totals.change)}</span>
                  </div>
                )}
              </div>
            </div>

            {(invoice.notes?.trim() || invoice.paymentTerms?.trim()) && (
              <div className="mt-7 grid grid-cols-1 gap-3 text-[10.5px] leading-[1.55]">
                {invoice.notes?.trim() && (
                  <div>
                    <div className="font-semibold text-[#183C30] mb-0.5">Notes</div>
                    <p className="text-[#4A524E] whitespace-pre-wrap">{invoice.notes}</p>
                  </div>
                )}
                {invoice.paymentTerms?.trim() && (
                  <div>
                    <div className="font-semibold text-[#183C30] mb-0.5">
                      Payment Terms
                    </div>
                    <p className="text-[#4A524E] whitespace-pre-wrap">
                      {invoice.paymentTerms}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-[11mm] pb-[10mm] pt-4">
          <div className="border-t border-[#183C30]/20 pt-4 flex items-end justify-between gap-6">
            <div className="text-[10px] leading-[1.55] text-[#454D49]">
              {showBank && (
                <div>
                  <div className="text-[9.5px] font-semibold uppercase tracking-[0.09em] text-[#183C30] mb-1">
                    Bank Transfer Details
                  </div>
                  <div className="grid grid-cols-2 gap-x-5 gap-y-0.5 max-w-[300px] tabular-nums">
                    {bank.bankName && (
                      <>
                        <span className="text-[#6B736F]">Bank</span>
                        <span className="font-medium text-[#222222]">
                          {bank.bankName}
                        </span>
                      </>
                    )}
                    {bank.accountHolder && (
                      <>
                        <span className="text-[#6B736F]">Account Holder</span>
                        <span className="font-medium text-[#222222]">
                          {bank.accountHolder}
                        </span>
                      </>
                    )}
                    {bank.sortCode && (
                      <>
                        <span className="text-[#6B736F]">Sort Code</span>
                        <span className="font-mono font-medium text-[#222222]">
                          {bank.sortCode}
                        </span>
                      </>
                    )}
                    {bank.accountNumber && (
                      <>
                        <span className="text-[#6B736F]">Account No.</span>
                        <span className="font-mono font-medium text-[#222222]">
                          {bank.accountNumber}
                        </span>
                      </>
                    )}
                    <span className="text-[#6B736F]">Payment Ref.</span>
                    <span className="font-mono font-medium text-[#222222]">
                      {invoice.invoiceNumber || '—'}
                    </span>
                  </div>
                  {bank.paymentInstructions && (
                    <div className="text-[9.5px] text-[#6B736F] mt-1">
                      {bank.paymentInstructions}
                    </div>
                  )}
                </div>
              )}
            </div>

            {showSignature && (
              <div className="w-[165px] text-center shrink-0">
                {snapshot?.signature ? (
                  <img
                    src={snapshot.signature}
                    alt="Authorised signature"
                    className="h-11 mx-auto object-contain mb-1"
                  />
                ) : (
                  <div className="h-11" />
                )}
                <div className="border-t border-[#183C30]/50 pt-1 text-[10px] text-[#4A524E]">
                  Authorised Signature
                </div>
                {company.proprietorName && (
                  <div className="text-[9px] text-[#6B736F]">
                    {company.proprietorName}
                  </div>
                )}
              </div>
            )}
          </div>

          {snapshot?.thankYouMessage && (
            <div className="mt-5 pt-3 border-t border-[#EEF2F0] text-center text-[10.5px] text-[#183C30]">
              {snapshot.thankYouMessage}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
