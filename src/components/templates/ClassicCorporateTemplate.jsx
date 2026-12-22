import { CompanyHeading, InvoiceFigures } from './InvoiceFigures.jsx';
import {
  formatGBP,
  formatDateDisplayUK,
  formatAddressLines,
  hasBankDetails,
} from '../../utils/formatters.js';
import { DEFAULT_MONOLITH_SVG_DATA_URI } from '../../constants/defaults.js';

function getLogoSrc(snapshot) {
  return snapshot?.logo || DEFAULT_MONOLITH_SVG_DATA_URI;
}

export default function ClassicCorporateTemplate({ invoice, totals, snapshot }) {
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
    <div className="a4-paper classic-paper flex flex-col justify-between bg-white text-[#222222] font-sans">
      <div>
        {/* Deep forest green top bar */}
        <div className="h-3 w-full bg-[#183C30]" />

        <div className="px-[16mm] pt-[12mm] pb-[8mm]">
          {/* Header */}
          <div className="flex items-start justify-between gap-8 pb-7 border-b border-[#DCE1DE]">
            <div className="flex items-start gap-4 max-w-[58%]">
              <img
                src={getLogoSrc(snapshot)}
                alt={`${company.businessName || 'Raja Enterprises'} logo`}
                className="w-16 h-16 object-contain rounded shrink-0"
              />
              <div className="min-w-0">
                <CompanyHeading company={company} />
                <div className="text-[10.5px] leading-[1.5] text-[#555C58] mt-1.5 space-y-0.5">
                  {addressLines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                  {company.phone && <div>Tel: {company.phone}</div>}
                  {company.email && <div>{company.email}</div>}
                  {company.companyNumber && (
                    <div>Company Reg: {company.companyNumber}</div>
                  )}
                  {company.vatNumber && <div>VAT Reg: {company.vatNumber}</div>}
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-[28px] font-bold tracking-[0.06em] text-[#183C30] leading-none">
                {heading}
              </div>
              <div className="mt-3 space-y-1 text-[11px] tabular-nums">
                <div className="flex items-center justify-end gap-4">
                  <span className="text-[#666E6A]">Reference No.</span>
                  <span className="font-mono font-semibold text-[#222222] min-w-[96px]">
                    {invoice.invoiceNumber || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-4">
                  <span className="text-[#666E6A]">Issue Date</span>
                  <span className="font-medium text-[#222222] min-w-[96px]">
                    {formatDateDisplayUK(invoice.issueDate) || '—'}
                  </span>
                </div>
                {invoice.dueDate && (
                  <div className="flex items-center justify-end gap-4">
                    <span className="text-[#666E6A]">Due Date</span>
                    <span className="font-medium text-[#222222] min-w-[96px]">
                      {formatDateDisplayUK(invoice.dueDate)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-end gap-4 pt-1">
                  <span className="text-[#666E6A]">Status</span>
                  <span className="font-semibold text-[#183C30] min-w-[96px]">
                    {totals.paymentStatus}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Bill To & Payment Meta */}
          <div className="grid grid-cols-12 gap-6 py-6">
            <div className="col-span-7">
              <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#183C30] mb-2">
                {invoice.documentType === 'Receipt' ? 'Received From' : 'Bill To'}
              </div>
              <div className="text-[14px] font-semibold text-[#222222]">
                {customer.name || 'Customer Name'}
              </div>
              <div className="text-[11px] leading-[1.55] text-[#4E5551] mt-1 space-y-0.5">
                {customerAddressLines.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
                {customer.phone && <div>Tel: {customer.phone}</div>}
                {customer.email && <div>{customer.email}</div>}
              </div>
            </div>

            <div className="col-span-5 text-right flex flex-col justify-between">
              <div className="bg-[#F4F6F5] border border-[#E1E6E3] rounded px-4 py-3 text-left">
                <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#5C6460]">
                  {totals.paymentStatus === 'Paid' ? 'Total Paid' : 'Balance Due'}
                </div>
                <div className="text-[20px] font-bold text-[#183C30] tabular-nums mt-0.5">
                  {totals.paymentStatus === 'Paid'
                    ? formatGBP(totals.total)
                    : formatGBP(totals.balanceDue)}
                </div>
                <div className="text-[10.5px] text-[#5C6460] mt-1">
                  Method:{' '}
                  <span className="font-medium text-[#222222]">
                    {invoice.paymentMethod}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="mt-2">
            <InvoiceFigures totals={totals} invoice={invoice} />
          </div>
          {(invoice.notes?.trim() || invoice.paymentTerms?.trim()) && (
            <div className="mt-8 pt-5 border-t border-[#E2E6E3] grid grid-cols-1 gap-4 text-[10.5px] leading-[1.55]">
              {invoice.notes?.trim() && (
                <div>
                  <div className="font-semibold text-[#183C30] mb-1">Notes</div>
                  <p className="text-[#4E5551] whitespace-pre-wrap">{invoice.notes}</p>
                </div>
              )}
              {invoice.paymentTerms?.trim() && (
                <div>
                  <div className="font-semibold text-[#183C30] mb-1">Payment Terms</div>
                  <p className="text-[#4E5551] whitespace-pre-wrap">
                    {invoice.paymentTerms}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer: Bank Details + Signature + Thank You */}
      <div className="invoice-closing px-[16mm] pb-[14mm] pt-4">
        <div className="border-t border-[#DCE1DE] pt-5 flex items-end justify-between gap-8">
          <div className="text-[10.5px] leading-[1.55] text-[#4E5551] flex-1">
            {showBank && (
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#183C30] mb-1.5">
                  Bank Payment Details
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-0.5 max-w-[340px] tabular-nums">
                  {bank.bankName && (
                    <>
                      <span className="text-[#6B736F]">Bank</span>
                      <span className="font-medium text-[#222222]">{bank.bankName}</span>
                    </>
                  )}
                  {bank.accountHolder && (
                    <>
                      <span className="text-[#6B736F]">Account Name</span>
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
                  <span className="text-[#6B736F]">Reference</span>
                  <span className="font-mono font-medium text-[#222222]">
                    {invoice.invoiceNumber || '—'}
                  </span>
                </div>
                {bank.paymentInstructions && (
                  <div className="text-[10px] text-[#6B736F] mt-1.5">
                    {bank.paymentInstructions}
                  </div>
                )}
              </div>
            )}
          </div>

          {showSignature && (
            <div className="w-[170px] text-center shrink-0">
              {snapshot?.signature ? (
                <img
                  src={snapshot.signature}
                  alt="Authorised signature"
                  className="h-12 mx-auto object-contain mb-1"
                />
              ) : (
                <div className="h-12" />
              )}
              <div className="border-t border-[#8B938F] pt-1 text-[10px] text-[#5C6460]">
                Authorised Signature
              </div>
              {company.proprietorName && (
                <div className="text-[9.5px] text-[#777E7A] mt-0.5">
                  {company.proprietorName}
                </div>
              )}
            </div>
          )}
        </div>

        {snapshot?.thankYouMessage && (
          <div className="mt-6 pt-3 border-t border-[#EEF1EF] text-right break-inside-avoid text-[10.5px] text-[#5C6460]">
            {snapshot.thankYouMessage}
          </div>
        )}
      </div>
    </div>
  );
}
