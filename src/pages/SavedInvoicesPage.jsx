import { useMemo, useState } from 'react';
import {
  Search,
  Eye,
  Pencil,
  Copy,
  Download,
  Printer,
  Trash2,
  FilePlus2,
  FolderOpen,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { PAYMENT_STATUSES } from '../constants/defaults.js';
import { formatGBP, formatDateUK } from '../utils/formatters.js';
import StatusText from '../components/common/StatusText.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';

export default function SavedInvoicesPage({
  invoices = [],
  loading = false,
  onCreateNew,
  onViewInvoice,
  onEditInvoice,
  onDuplicateInvoice,
  onTogglePaymentStatus,
  onDownloadPdf,
  onPrintInvoice,
  onDeleteInvoice,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [pendingDelete, setPendingDelete] = useState(null);

  const filteredInvoices = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = invoices.filter((inv) => {
      if (query) {
        const numMatch = String(inv.invoiceNumber || '').toLowerCase().includes(query);
        const custMatch = String(inv.customer?.name || '').toLowerCase().includes(query);
        if (!numMatch && !custMatch) return false;
      }
      if (statusFilter !== 'All' && inv.paymentStatus !== statusFilter) {
        return false;
      }
      if (dateFrom && inv.issueDate && inv.issueDate < dateFrom) {
        return false;
      }
      if (dateTo && inv.issueDate && inv.issueDate > dateTo) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const aDate = new Date(a.issueDate || a.createdAt).getTime();
      const bDate = new Date(b.issueDate || b.createdAt).getTime();
      if (aDate === bDate) {
        return sortOrder === 'newest'
          ? new Date(b.createdAt) - new Date(a.createdAt)
          : new Date(a.createdAt) - new Date(b.createdAt);
      }
      return sortOrder === 'newest' ? bDate - aDate : aDate - bDate;
    });

    return list;
  }, [invoices, searchQuery, statusFilter, dateFrom, dateTo, sortOrder]);

  const hasFilters = Boolean(searchQuery || statusFilter !== 'All' || dateFrom || dateTo);

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('All');
    setDateFrom('');
    setDateTo('');
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    onDeleteInvoice?.(pendingDelete);
    setPendingDelete(null);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#183C30]">
            Saved Invoices
          </h1>
          <p className="mt-1 text-sm text-[#666E6A]">
            {invoices.length} {invoices.length === 1 ? 'record' : 'records'} saved locally
            in this browser.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#183C30] rounded-lg hover:bg-[#112B22] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>Create Invoice</span>
        </button>
      </div>

      {/* Filters Bar */}
      {invoices.length > 0 && (
        <div className="bg-white border border-[#E2E6E3] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-[#78807C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by customer or invoice number"
                className="re-input pl-9"
                aria-label="Search invoices"
              />
            </div>

            <div className="md:col-span-2">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="re-input tabular-nums"
                aria-label="Filter from date"
                title="From date"
              />
            </div>

            <div className="md:col-span-2">
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="re-input tabular-nums"
                aria-label="Filter to date"
                title="To date"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="re-input cursor-pointer"
                aria-label="Sort invoices"
              >
                <option value="newest">Sort: Newest first</option>
                <option value="oldest">Sort: Oldest first</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-1 p-1 bg-[#F0F2F0] rounded-lg"
              role="group"
              aria-label="Filter by payment status"
            >
              {['All', ...PAYMENT_STATUSES].map((status) => {
                const active = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-[#183C30] shadow-sm'
                        : 'text-[#565E5A] hover:text-[#222222]'
                    }`}
                  >
                    {status}
                  </button>
                );
              })}
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-medium text-[#183C30] hover:underline cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      )}

      {/* Results Container */}
      <div className="bg-white border border-[#E2E6E3] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-11 rounded-md bg-[#F2F4F3] animate-pulse" />
            ))}
          </div>
        ) : invoices.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="w-12 h-12 mx-auto rounded-lg bg-[#EEF3F1] text-[#183C30] flex items-center justify-center">
              <FolderOpen className="w-5 h-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-[#222222]">
              No saved invoices yet
            </h2>
            <p className="mt-1.5 text-sm text-[#5C6360] max-w-md mx-auto">
              When you save an invoice or receipt, it will appear here so you can view,
              edit, duplicate, print, or download it anytime.
            </p>
            <button
              type="button"
              onClick={onCreateNew}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#183C30] rounded-lg hover:bg-[#112B22] transition-colors cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Create First Invoice</span>
            </button>
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <h2 className="text-base font-semibold text-[#222222]">
              No invoices match your filters
            </h2>
            <p className="mt-1 text-sm text-[#5C6360]">
              Try adjusting your search term, status filter, or date range.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 px-4 py-2 text-sm font-medium text-[#183C30] bg-[#EEF3F1] rounded-lg hover:bg-[#E1EAE6] transition-colors cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F8FAF8] text-left text-xs font-medium text-[#5C6360] border-b border-[#ECEFEA]">
                    <th className="px-5 py-3">Number</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFEA]">
                  {filteredInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#F9FBF9] transition-colors">
                      <td className="px-5 py-3.5 font-mono text-[13px] font-medium text-[#183C30] whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3.5 text-[#545C58] text-xs whitespace-nowrap">
                        {inv.documentType || 'Invoice'}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[#222222] max-w-[200px] truncate">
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
                      <td className="px-4 py-3.5 text-right text-[#545C58] tabular-nums whitespace-nowrap">
                        {formatGBP(inv.balanceDue)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {onTogglePaymentStatus && (
                            <button
                              type="button"
                              onClick={() => onTogglePaymentStatus(inv)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 mr-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                            title="View"
                            aria-label={`View ${inv.invoiceNumber}`}
                            className="p-1.5 text-[#545C58] hover:text-[#183C30] hover:bg-[#EEF3F1] rounded-md cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditInvoice(inv)}
                            title="Edit"
                            aria-label={`Edit ${inv.invoiceNumber}`}
                            className="p-1.5 text-[#545C58] hover:text-[#183C30] hover:bg-[#EEF3F1] rounded-md cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateInvoice(inv)}
                            title="Duplicate"
                            aria-label={`Duplicate ${inv.invoiceNumber}`}
                            className="p-1.5 text-[#545C58] hover:text-[#183C30] hover:bg-[#EEF3F1] rounded-md cursor-pointer"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadPdf(inv)}
                            title="Download PDF"
                            aria-label={`Download PDF ${inv.invoiceNumber}`}
                            className="p-1.5 text-[#545C58] hover:text-[#183C30] hover:bg-[#EEF3F1] rounded-md cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrintInvoice(inv)}
                            title="Print"
                            aria-label={`Print ${inv.invoiceNumber}`}
                            className="p-1.5 text-[#545C58] hover:text-[#183C30] hover:bg-[#EEF3F1] rounded-md cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(inv)}
                            title="Delete"
                            aria-label={`Delete ${inv.invoiceNumber}`}
                            className="p-1.5 text-[#6F7773] hover:text-[#B42318] hover:bg-[#FDF2F2] rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Compact Cards */}
            <div className="lg:hidden divide-y divide-[#ECEFEA]">
              {filteredInvoices.map((inv) => (
                <div key={inv.id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#222222] truncate">
                        {inv.customer?.name || 'Customer'}
                      </div>
                      <div className="text-xs text-[#666E6A] tabular-nums mt-0.5">
                        <span className="font-mono font-medium text-[#183C30]">
                          {inv.invoiceNumber}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{inv.documentType || 'Invoice'}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{formatDateUK(inv.issueDate)}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold text-[#222222] tabular-nums">
                        {formatGBP(inv.total)}
                      </div>
                      <StatusText status={inv.paymentStatus} className="text-xs" />
                    </div>
                  </div>

                  {inv.balanceDue > 0 && (
                    <div className="text-xs text-[#5C6360] tabular-nums">
                      Balance due:{' '}
                      <span className="font-semibold text-[#222222]">
                        {formatGBP(inv.balanceDue)}
                      </span>
                    </div>
                  )}

                  {onTogglePaymentStatus && (
                    <button
                      type="button"
                      onClick={() => onTogglePaymentStatus(inv)}
                      className={`w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                        inv.paymentStatus === 'Paid'
                          ? 'text-[#9A5B13] bg-[#FFF8EB] border-[#E7CFA0]'
                          : 'text-[#183C30] bg-[#EEF3F1] border-[#C6D5CE]'
                      }`}
                    >
                      {inv.paymentStatus === 'Paid' ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Mark as Unpaid</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mark as Paid</span>
                        </>
                      )}
                    </button>
                  )}

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onViewInvoice(inv)}
                      className="inline-flex items-center justify-center gap-1 py-2 text-xs font-medium text-[#183C30] bg-[#EEF3F1] rounded-lg cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditInvoice(inv)}
                      className="inline-flex items-center justify-center gap-1 py-2 text-xs font-medium text-[#222222] bg-white border border-[#D5DBD7] rounded-lg cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateInvoice(inv)}
                      className="inline-flex items-center justify-center gap-1 py-2 text-xs font-medium text-[#222222] bg-white border border-[#D5DBD7] rounded-lg cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadPdf(inv)}
                      className="inline-flex items-center justify-center gap-1 py-2 text-xs font-medium text-[#222222] bg-white border border-[#D5DBD7] rounded-lg cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrintInvoice(inv)}
                      className="inline-flex items-center justify-center gap-1 py-2 text-xs font-medium text-[#222222] bg-white border border-[#D5DBD7] rounded-lg cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(inv)}
                      className="inline-flex items-center justify-center gap-1 py-2 text-xs font-medium text-[#B42318] bg-white border border-[#EBC7C4] rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Delete ${pendingDelete?.invoiceNumber || 'invoice'}?`}
        message={`Are you sure you want to permanently remove this saved ${
          (pendingDelete?.documentType || 'invoice').toLowerCase()
        } for ${
          pendingDelete?.customer?.name || 'this customer'
        }? This cannot be undone unless you have exported a backup.`}
        confirmLabel="Delete Invoice"
        cancelLabel="Cancel"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
