import { useEffect, useState } from 'react';
import { X, Download, Printer, Pencil, Share2, CheckCircle2, RotateCcw } from 'lucide-react';
import InvoicePreview from './InvoicePreview.jsx';
import { downloadInvoicePdf, shareOrDownloadInvoicePdf } from '../../utils/pdfGenerator.js';

export default function ViewInvoiceModal({
  invoice,
  onPrint,
  settings,
  onClose,
  onEdit,
  onTogglePaymentStatus,
  onNotify,
}) {
  const [templateOverride, setTemplateOverride] = useState(invoice?.template || 'classic');
  const [busyPdf, setBusyPdf] = useState(false);

  useEffect(() => {
    setTemplateOverride(invoice?.template || 'classic');
  }, [invoice]);

  useEffect(() => {
    if (!invoice) return;
    const prior = document.activeElement;
    const dlg = document.querySelector('[role="dialog"]');
    const controls = () =>
      [...dlg.querySelectorAll('button:enabled,input,select')].filter(
        (el) => el.getClientRects().length,
      );
    if (!dlg.contains(prior)) controls()[0]?.focus();
    const handleKey = (e) => {
      if (e.key === 'Tab') {
        const list = controls();
        const next = list.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
        e.preventDefault();
        list[(next + list.length) % list.length]?.focus();
      }
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      prior?.focus();
    };
  }, [invoice?.id]);

  if (!invoice) return null;

  const displayInvoice = { ...invoice, template: templateOverride };
  const isPaid = invoice.paymentStatus === 'Paid';
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleDownload = async () => {
    setBusyPdf(true);
    try {
      const { filename } = await downloadInvoicePdf(displayInvoice, settings);
      onNotify?.(`Downloaded ${filename}`, 'success');
    } catch (err) {
      console.error(err);
      onNotify?.('Could not generate PDF. Please try again.', 'error');
    } finally {
      setBusyPdf(false);
    }
  };

  const handleShare = async () => {
    setBusyPdf(true);
    try {
      const result = await shareOrDownloadInvoicePdf(displayInvoice, settings);
      if (result.method === 'shared') {
        onNotify?.(`Shared ${result.filename}`, 'success');
      } else if (result.method === 'downloaded') {
        onNotify?.(`Downloaded ${result.filename}`, 'success');
      }
    } catch (err) {
      console.error(err);
      onNotify?.('Could not share PDF. Try downloading instead.', 'error');
    } finally {
      setBusyPdf(false);
    }
  };

  const handlePrint = () => {
    onPrint(displayInvoice);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#18211D]/55 p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`View ${invoice.documentType || 'Invoice'} ${invoice.invoiceNumber}`}
    >
      <div className="flex-1 min-h-0 max-w-5xl w-full mx-auto bg-white rounded-xl border border-[#E2E6E3] shadow-2xl flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="no-print px-4 sm:px-5 py-3.5 border-b border-[#E2E6E3] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#183C30] truncate">
              {invoice.documentType || 'Invoice'}{' '}
              <span className="font-mono">{invoice.invoiceNumber}</span>
            </h2>
            <p className="text-xs text-[#666E6A] truncate">
              {invoice.customer?.name || 'Customer'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onTogglePaymentStatus && (
              <button
                type="button"
                onClick={() => onTogglePaymentStatus(invoice)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isPaid
                    ? 'text-[#9A5B13] bg-[#FFF8EB] border-[#E7CFA0] hover:bg-[#FDEFD4]'
                    : 'text-[#183C30] bg-[#EEF3F1] border-[#C6D5CE] hover:bg-[#E1EAE6]'
                }`}
              >
                {isPaid ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Mark Unpaid</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Paid</span>
                  </>
                )}
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(invoice)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#222222] bg-white border border-[#D5DBD7] rounded-lg hover:bg-[#F4F6F5] transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#222222] bg-white border border-[#D5DBD7] rounded-lg hover:bg-[#F4F6F5] transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            {canShare && (
              <button
                type="button"
                disabled={busyPdf}
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#183C30] bg-[#EEF3F1] border border-[#C6D5CE] rounded-lg hover:bg-[#E1EAE6] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share PDF</span>
              </button>
            )}
            <button
              type="button"
              disabled={busyPdf}
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#183C30] rounded-lg hover:bg-[#112B22] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{busyPdf ? 'Generating…' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-2 text-[#5C6360] hover:text-[#222222] hover:bg-[#F2F4F3] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Document Preview */}
        <div className="flex-1 min-h-0 p-3 sm:p-5 overflow-hidden">
          <InvoicePreview
            invoice={displayInvoice}
            settings={settings}
            onTemplateChange={setTemplateOverride}
          />
        </div>
      </div>
    </div>
  );
}
