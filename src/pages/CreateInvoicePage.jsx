import { useMemo, useState } from 'react';
import { Save, Download, Printer, RotateCcw, Eye, Pencil, Share2 } from 'lucide-react';
import InvoiceEditor from '../components/editor/InvoiceEditor.jsx';
import InvoicePreview from '../components/preview/InvoicePreview.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';
import { calculateInvoiceTotals } from '../utils/calculations.js';
import { validateInvoice } from '../utils/validation.js';
import {
  saveInvoiceRecord,
  getAllInvoiceNumbers,
  generateNextInvoiceNumber,
  clearDraft,
} from '../db/operations.js';
import { createInitialInvoice, hasBankDetails } from '../utils/formatters.js';
import { downloadInvoicePdf, shareOrDownloadInvoicePdf } from '../utils/pdfGenerator.js';

export default function CreateInvoicePage({
  invoice,
  flush,
  setBusy,
  onPrint,
  settings,
  isDirty,
  onInvoiceChange,
  onResetInvoice,
  onSaved,
  onNotify,
}) {
  const [mobileMode, setMobileMode] = useState('edit'); // 'edit' | 'preview'
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [busyPdf, setBusyPdf] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const totals = useMemo(() => calculateInvoiceTotals(invoice || {}), [invoice]);
  const isEditing = invoice?.id !== null && invoice?.id !== undefined;
  const hasBankConfigured = hasBankDetails(
    invoice?.businessSnapshot?.bankInformation || settings?.bankInformation,
  );
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  function ready() {
    if (!isEditing || isDirty || !validateInvoice(invoice).isValid) {
      onNotify('Save a valid invoice before downloading, sharing or printing.', 'error');
      return false;
    }
    return true;
  }
  const handleFieldChange = (next) => {
    onInvoiceChange(
      next.payInFull
        ? { ...next, amountReceived: calculateInvoiceTotals(next).total.toFixed(2) }
        : next,
    );
    if (Object.keys(errors).length > 0) {
      setErrors({});
    }
  };

  const handleAutoNumber = async () => {
    try {
      const nextNum = await generateNextInvoiceNumber();
      handleFieldChange({ ...invoice, invoiceNumber: nextNum });
      onNotify?.(`Generated invoice number ${nextNum}`, 'info');
    } catch {
      onNotify?.('Could not generate the next invoice number.', 'error');
    }
  };

  const runValidation = async () => {
    const existingNumbers = await getAllInvoiceNumbers();
    const result = validateInvoice(invoice, {
      existingNumbers,
      editingInvoiceId: isEditing ? invoice.id : null,
    });
    setErrors(result.errors);
    if (!result.isValid) {
      onNotify?.('Please fix the highlighted fields before continuing.', 'error');
      setMobileMode('edit');
    }
    return result.isValid;
  };

  const handleSave = async () => {
    if (saving) return;
    setBusy(true);
    setSaving(true);
    try {
      const ok = await runValidation();
      if (!ok) return;

      await flush();
      const saved = await saveInvoiceRecord(invoice, null, true);
      onSaved?.(saved, isEditing);
      onNotify?.(
        isEditing
          ? `Updated ${saved.invoiceNumber} successfully.`
          : `Saved ${saved.invoiceNumber} successfully.`,
        'success',
      );
    } catch (err) {
      console.error(err);
      onNotify?.(err?.message || 'Could not save invoice.', 'error');
    } finally {
      setSaving(false);
      setBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (busyPdf || !ready()) return;
    setBusyPdf(true);
    try {
      const { filename } = await downloadInvoicePdf(invoice, settings);
      onNotify?.(`Downloaded ${filename}`, 'success');
    } catch (err) {
      console.error(err);
      onNotify?.('Failed to generate PDF. Please check your invoice fields.', 'error');
    } finally {
      setBusyPdf(false);
    }
  };

  const handleSharePdf = async () => {
    if (busyPdf || !ready()) return;
    setBusyPdf(true);
    try {
      const result = await shareOrDownloadInvoicePdf(invoice, settings);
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
    if (ready()) onPrint(invoice);
  };

  const handleRequestClear = () => {
    if (!isDirty) {
      handleConfirmClear();
      return;
    }
    setConfirmClearOpen(true);
  };

  const handleConfirmClear = async () => {
    setConfirmClearOpen(false);
    setErrors({});
    setBusy(true);
    try {
      await flush();
      const nextNum = await generateNextInvoiceNumber();
      await clearDraft();
      const fresh = createInitialInvoice(nextNum, settings);
      onResetInvoice?.(fresh);
      setMobileMode('edit');
      onNotify?.('Form cleared for a new invoice.', 'info');
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!invoice) {
    return <div className="p-8 text-sm text-[#5C6360]">Loading invoice editor…</div>;
  }

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-5 sm:py-6">
      {Object.keys(errors).length > 0 && (
        <p role="alert" id="invoice-errors" className="text-red-800">
          {Object.values(errors)
            .filter((x) => typeof x === 'string')
            .join(' ')}
        </p>
      )}
      {/* Page Header & Actions */}
      <div className="no-print flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 pb-5 mb-5 border-b border-[#E2E6E3]">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#183C30]">
            {isEditing
              ? `Edit ${invoice.documentType || 'Invoice'} ${invoice.invoiceNumber}`
              : `Create ${invoice.documentType || 'Invoice'}`}
          </h1>
          <p className="text-xs sm:text-sm text-[#666E6A] mt-0.5">
            {isEditing
              ? 'Saving updates the existing record without creating a duplicate.'
              : isDirty
                ? 'Draft autosaves locally. Save before exporting.'
                : 'Fill in the details on the left to preview your A4 document live.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mobile Editor / Preview Switch */}
          <div className="lg:hidden flex items-center gap-1 p-1 bg-[#ECEFEA] rounded-lg mr-auto sm:mr-2">
            <button
              type="button"
              onClick={() => setMobileMode('edit')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mobileMode === 'edit' ? 'bg-white text-[#183C30] shadow-sm' : 'text-[#545C58]'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMode('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mobileMode === 'preview' ? 'bg-white text-[#183C30] shadow-sm' : 'text-[#545C58]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleRequestClear}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-[#4A524E] bg-white border border-[#D5DBD7] rounded-lg hover:bg-[#F4F6F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isEditing ? 'New Invoice' : 'Clear Form'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-[#222222] bg-white border border-[#D5DBD7] rounded-lg hover:bg-[#F4F6F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>

          {canShare && (
            <button
              type="button"
              disabled={busyPdf}
              onClick={handleSharePdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-[#183C30] bg-[#EEF3F1] border border-[#C6D5CE] rounded-lg hover:bg-[#E1EAE6] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>
          )}

          <button
            type="button"
            disabled={busyPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#183C30] bg-[#EEF3F1] border border-[#C6D5CE] rounded-lg hover:bg-[#E1EAE6] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{busyPdf ? 'Generating…' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#183C30] rounded-lg hover:bg-[#112B22] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving…' : isEditing ? 'Update Invoice' : 'Save Invoice'}</span>
          </button>
        </div>
      </div>

      {/* Split-Screen Desktop Layout / Switchable Mobile Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className={`no-print lg:col-span-6 xl:col-span-5 ${
            mobileMode === 'edit' ? 'block' : 'hidden lg:block'
          }`}
        >
          <InvoiceEditor
            invoice={invoice}
            totals={totals}
            errors={errors}
            onChange={handleFieldChange}
            onAutoNumber={handleAutoNumber}
            hasBankConfigured={hasBankConfigured}
          />
        </div>

        {/* Live A4 Preview: scaled for mobile and desktop */}
        <div
          className={`lg:col-span-6 xl:col-span-7 lg:sticky lg:top-6 ${
            mobileMode === 'preview' ? 'block' : 'hidden lg:block print:block'
          }`}
        >
          <div className="bg-white border border-[#E2E6E3] rounded-xl p-4 sm:p-5 lg:h-[calc(100vh-11rem)] min-h-[520px] flex flex-col">
            <InvoicePreview
              invoice={invoice}
              settings={settings}
              onTemplateChange={(tpl) => handleFieldChange({ ...invoice, template: tpl })}
            />
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title={isEditing ? 'Discard changes and start new?' : 'Clear this invoice form?'}
        message={
          isEditing
            ? 'You are currently editing a saved invoice. Clearing the form will discard any unsaved edits and open a blank invoice.'
            : 'This will remove all details currently entered in the form and start a fresh invoice.'
        }
        confirmLabel="Clear Form"
        cancelLabel="Keep Editing"
        destructive
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
