import { useMemo } from 'react';
import {
  FilePlus2,
  ArrowRight,
  Eye,
  Download,
  FileText,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { computeDashboardStats } from '../db/operations.js';
import { formatGBP, formatDateUK } from '../utils/formatters.js';
import { DEFAULT_MONOLITH_SVG_DATA_URI } from '../constants/defaults.js';
import StatusText from '../components/common/StatusText.jsx';

export default function HomePage({
  invoices = [],
  settings,
  onCreateInvoice,
  onViewSaved,
  onViewInvoice,
  onTogglePaymentStatus,
  onDownloadPdf,
}) {
  const stats = useMemo(() => computeDashboardStats(invoices), [invoices]);
  const recentInvoices = useMemo(() => invoices.slice(0, 5), [invoices]);

  const company = settings?.companyInformation || {};
  const businessName = company.businessName || 'Raja Enterprises';
  const proprietorName = company.proprietorName || '';
  const logoSrc = settings?.logo || DEFAULT_MONOLITH_SVG_DATA_URI;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header / Welcome */}
      <div className="bg-white border border-[#E2E6E3] rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
        <div className="flex items-start gap-4 min-w-0">
          <img
            src={logoSrc}
            alt={`${businessName} logo`}
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg object-contain shrink-0 hidden sm:block"
          />
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#183C30] leading-tight">
              {businessName}
            </h1>
            <p className="mt-1.5 text-sm sm:text-[15px] text-[#545C58] max-w-xl leading-relaxed">
              {proprietorName
                ? `Welcome back, ${proprietorName}. `
                : 'Welcome back. '}
              Create, preview, save, print, and export professional A4 invoices and
              receipts directly in your browser.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCreateInvoice}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#183C30] rounded-lg hover:bg-[#112B22] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>Create Invoice</span>
        </button>
      </div>

      {/* Real Locally Calculated Summary Metrics */}
      <section aria-label="Invoice summary">
        <div className="bg-white border border-[#E2E6E3] rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#ECEFEA]">
          <div className="p-5 sm:p-6">
            <div className="text-xs font-medium text-[#666E6A]">Saved Invoices</div>
            <div className="mt-2 text-2xl sm:text-[28px] font-bold text-[#222222] tabular-nums tracking-tight">
              {stats.totalCount}
            </div>
            <div className="mt-1 text-xs text-[#78807C]">Stored in this browser</div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="text-xs font-medium text-[#666E6A]">Total Invoiced</div>
            <div className="mt-2 text-2xl sm:text-[28px] font-bold text-[#222222] tabular-nums tracking-tight">
              {formatGBP(stats.totalInvoiced)}
            </div>
            <div className="mt-1 text-xs text-[#78807C]">All saved documents</div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="text-xs font-medium text-[#666E6A]">Total Received</div>
            <div className="mt-2 text-2xl sm:text-[28px] font-bold text-[#183C30] tabular-nums tracking-tight">
              {formatGBP(stats.totalReceived)}
            </div>
            <div className="mt-1 text-xs text-[#78807C]">Payments recorded</div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="text-xs font-medium text-[#666E6A]">Outstanding Balance</div>
            <div className="mt-2 text-2xl sm:text-[28px] font-bold text-[#222222] tabular-nums tracking-tight">
              {formatGBP(stats.totalOutstanding)}
            </div>
            <div className="mt-1 text-xs text-[#78807C]">Remaining to collect</div>
          </div>
        </div>
      </section>

      {/* Recent Invoices */}
      <section className="bg-white border border-[#E2E6E3] rounded-xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#ECEFEA] flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#183C30]">Recent Invoices</h2>
          {invoices.length > 0 && (
            <button
              type="button"
              onClick={onViewSaved}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#183C30] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>View all ({invoices.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {recentInvoices.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="w-11 h-11 mx-auto rounded-lg bg-[#EEF3F1] text-[#183C30] flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-[#222222]">
              No invoices saved yet
            </h3>
            <p className="mt-1.5 text-sm text-[#5C6360] max-w-md mx-auto">
              Create your first invoice or receipt to start tracking amounts invoiced,
              payments received, and outstanding balances.
            </p>
            <button
              type="button"
              onClick={onCreateInvoice}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#183C30] rounded-lg hover:bg-[#112B22] transition-colors cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Create First Invoice</span>
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F8FAF8] text-left text-xs font-medium text-[#5C6360] border-b border-[#ECEFEA]">
                    <th className="px-6 py-3">Number</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Issue Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFEA]">
                  {recentInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#F9FBF9] transition-colors">
                      <td className="px-6 py-3.5 font-mono text-[13px] font-medium text-[#183C30] whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3.5 text-[#222222] font-medium max-w-[240px] truncate">
                        {inv.customer?.name || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-[#545C58] tabular-nums whitespace-nowrap">
                        {formatDateUK(inv.issueDate)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={inv.paymentStatus} className="text-[13px]" />
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-[#222222] tabular-nums whitespace-nowrap">
                        {formatGBP(inv.total)}
                      </td>
                      <td className="px-6 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {onTogglePaymentStatus && (
                            <button
                              type="button"
                              onClick={() => onTogglePaymentStatus(inv)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                inv.paymentStatus === 'Paid'
                                  ? 'text-[#9A5B13] bg-[#FFF8EB] border-[#E7CFA0] hover:bg-[#FDEFD4]'
                                  : 'text-[#183C30] bg-[#EEF3F1] border-[#C6D5CE] hover:bg-[#E1EAE6]'
                              }`}
                            >
                              {inv.paymentStatus === 'Paid' ? (
                                <>
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Mark Unpaid</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Mark Paid</span>
                                </>
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onViewInvoice(inv)}
                            className="p-1.5 text-[#545C58] hover:text-[#183C30] hover:bg-[#EEF3F1] rounded-md transition-colors cursor-pointer"
                            title="View invoice"
                            aria-label={`View ${inv.invoiceNumber}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadPdf(inv)}
                            className="p-1.5 text-[#545C58] hover:text-[#183C30] hover:bg-[#EEF3F1] rounded-md transition-colors cursor-pointer"
                            title="Download PDF"
                            aria-label={`Download PDF for ${inv.invoiceNumber}`}
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-[#ECEFEA]">
              {recentInvoices.map((inv) => (
                <div key={inv.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-[#222222] truncate">
                        {inv.customer?.name || 'Customer'}
                      </div>
                      <div className="text-xs text-[#666E6A] tabular-nums mt-0.5">
                        <span className="font-mono text-[#183C30]">{inv.invoiceNumber}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{formatDateUK(inv.issueDate)}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-semibold text-sm text-[#222222] tabular-nums">
                        {formatGBP(inv.total)}
                      </div>
                      <StatusText status={inv.paymentStatus} className="text-xs" />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    {onTogglePaymentStatus && (
                      <button
                        type="button"
                        onClick={() => onTogglePaymentStatus(inv)}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                          inv.paymentStatus === 'Paid'
                            ? 'text-[#9A5B13] bg-[#FFF8EB] border-[#E7CFA0]'
                            : 'text-[#183C30] bg-[#EEF3F1] border-[#C6D5CE]'
                        }`}
                      >
                        {inv.paymentStatus === 'Paid' ? (
                          <>
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Unpaid</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Paid</span>
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onViewInvoice(inv)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-[#183C30] bg-[#EEF3F1] rounded-lg cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadPdf(inv)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-[#222222] bg-white border border-[#D5DBD7] rounded-lg cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Quiet local storage note */}
      <p className="text-xs text-[#737B77] leading-relaxed">
        All invoices and settings are stored locally inside this browser on your device.
        Use <strong>Settings → Data Management</strong> to export regular JSON backups.
      </p>
    </div>
  );
}
