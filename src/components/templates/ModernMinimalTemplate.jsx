import { CompanyHeading, InvoiceFigures } from './InvoiceFigures.jsx';
import {
  formatDateDisplayUK,
  formatAddressLines,
  hasBankDetails,
} from '../../utils/formatters.js';
import { DEFAULT_MONOLITH_SVG_DATA_URI } from '../../constants/defaults.js';

function getLogoSrc(snapshot) {
  return snapshot?.logo || DEFAULT_MONOLITH_SVG_DATA_URI;
}

export default function ModernMinimalTemplate({ invoice, totals, snapshot }) {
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
    <div className="a4-paper minimal-paper flex flex-col justify-between bg-white text-[#141414] font-sans px-[18mm] py-[16mm]">
      <div>
        {/* Minimal Oversized Heading Row */}
        <div className="flex items-start justify-between gap-6 pb-8 border-b-2 border-[#141414]">
          <div>
            <h1 className="text-[42px] font-bold tracking-[-0.03em] leading-none text-[#141414]">
              {heading}
            </h1>
            <div className="mt-3 font-mono text-[12px] text-[#444444]">
              #{invoice.invoiceNumber || '—'}
            </div>
          </div>

          <div className="flex flex-col items-end text-right">
            <img
              src={getLogoSrc(snapshot)}
              alt={`${company.businessName || 'Raja Enterprises'} logo`}
              className="w-12 h-12 object-contain grayscale mb-2"
            />
            <CompanyHeading company={company} />
          </div>
        </div>

        {/* Metadata Strip */}
        <div className="grid grid-cols-12 gap-6 py-7 border-b border-[#E5E5E5] text-[10.5px]">
          <div className="col-span-4">
            <div className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#666666] mb-1.5">
              From
            </div>
            <div className="leading-[1.55] text-[#222222] space-y-0.5">
              {addressLines.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
              {company.phone && <div>{company.phone}</div>}
              {company.email && <div>{company.email}</div>}
              {company.companyNumber && <div>Reg: {company.companyNumber}</div>}
              {company.vatNumber && <div>VAT: {company.vatNumber}</div>}
            </div>
          </div>

          <div className="col-span-4">
            <div className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#666666] mb-1.5">
              {invoice.documentType === 'Receipt' ? 'Received From' : 'Billed To'}
            </div>
            <div className="font-semibold text-[12px] text-[#141414] mb-0.5">
              {customer.name || 'Customer Name'}
            </div>
            <div className="leading-[1.55] text-[#333333] space-y-0.5">
              {customerAddressLines.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
              {customer.phone && <div>{customer.phone}</div>}
              {customer.email && <div>{customer.email}</div>}
            </div>
          </div>

          <div className="col-span-4 text-right space-y-2 tabular-nums">
            <div>
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#666666]">
                Issue Date
              </div>
              <div className="font-medium text-[#141414] mt-0.5">
                {formatDateDisplayUK(invoice.issueDate) || '—'}
              </div>
            </div>
            {invoice.dueDate && (
              <div>
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#666666]">
                  Due Date
                </div>
                <div className="font-medium text-[#141414] mt-0.5">
                  {formatDateDisplayUK(invoice.dueDate)}
                </div>
              </div>
            )}
            <div>
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#666666]">
                Payment Status
              </div>
              <div className="font-semibold text-[#141414] mt-0.5">
                {totals.paymentStatus} · {invoice.paymentMethod}
              </div>
            </div>
          </div>
        </div>

        {/* Items Table */}
        <div className="mt-7">
          <InvoiceFigures totals={totals} invoice={invoice} />
        </div>
        {(invoice.notes?.trim() || invoice.paymentTerms?.trim()) && (
          <div className="mt-9 pt-5 border-t border-[#E5E5E5] space-y-3 text-[10.5px] leading-[1.55]">
            {invoice.notes?.trim() && (
              <div>
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#666666] mb-1">
                  Notes
                </div>
                <p className="text-[#333333] whitespace-pre-wrap">{invoice.notes}</p>
              </div>
            )}
            {invoice.paymentTerms?.trim() && (
              <div>
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#666666] mb-1">
                  Terms
                </div>
                <p className="text-[#333333] whitespace-pre-wrap">
                  {invoice.paymentTerms}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="invoice-closing pt-6 border-t border-[#E5E5E5]">
        <div className="flex items-end justify-between gap-8">
          <div className="text-[10.5px] text-[#333333] leading-[1.55]">
            {showBank && (
              <div>
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#666666] mb-1.5">
                  Bank Details
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 tabular-nums">
                  {bank.bankName && (
                    <span>
                      <strong className="font-semibold">Bank:</strong> {bank.bankName}
                    </span>
                  )}
                  {bank.accountHolder && (
                    <span>
                      <strong className="font-semibold">Name:</strong>{' '}
                      {bank.accountHolder}
                    </span>
                  )}
                  {bank.sortCode && (
                    <span>
                      <strong className="font-semibold">Sort:</strong>{' '}
                      <span className="font-mono">{bank.sortCode}</span>
                    </span>
                  )}
                  {bank.accountNumber && (
                    <span>
                      <strong className="font-semibold">Acc:</strong>{' '}
                      <span className="font-mono">{bank.accountNumber}</span>
                    </span>
                  )}
                  <span>
                    <strong className="font-semibold">Ref:</strong>{' '}
                    <span className="font-mono">{invoice.invoiceNumber || '—'}</span>
                  </span>
                </div>
                {bank.paymentInstructions && (
                  <div className="text-[10px] text-[#666666] mt-1">
                    {bank.paymentInstructions}
                  </div>
                )}
              </div>
            )}
          </div>

          {showSignature && (
            <div className="w-[160px] text-center shrink-0">
              {snapshot?.signature ? (
                <img
                  src={snapshot.signature}
                  alt="Authorised signature"
                  className="h-11 mx-auto object-contain mb-1 grayscale"
                />
              ) : (
                <div className="h-11" />
              )}
              <div className="border-t border-[#141414] pt-1 text-[9.5px] uppercase tracking-[0.08em] text-[#555555]">
                Authorised Signature
              </div>
            </div>
          )}
        </div>

        {snapshot?.thankYouMessage && (
          <div className="mt-5 text-[10.5px] text-[#555555] text-right break-inside-avoid">
            {snapshot.thankYouMessage}
          </div>
        )}
      </div>
    </div>
  );
}
