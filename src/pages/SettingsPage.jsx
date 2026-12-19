import { useEffect, useRef, useState } from 'react';
import { Save, Download, Upload, FileSpreadsheet, Trash2, AlertTriangle } from 'lucide-react';
import { INVOICE_TEMPLATES, DEFAULT_MONOLITH_SVG_DATA_URI } from '../constants/defaults.js';
import { validateSettings } from '../utils/validation.js';
import {
  exportJSONBackup,
  importJSONBackup,
  inspectBackup,
  exportInvoicesCSV,
} from '../utils/backup.js';
import { clearAllLocalData, saveSettings } from '../db/operations.js';
import ImageUploadField from '../components/settings/ImageUploadField.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';

export default function SettingsPage({
  settings,
  guard,
  onSettingsUpdated,
  onDataReset,
  onNotify,
}) {
  const [form, setForm] = useState(settings);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [pendingBackupFile, setPendingBackupFile] = useState(null);
  const importInputRef = useRef(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const updateCompany = (field, value) => {
    setForm((prev) => ({
      ...prev,
      companyInformation: { ...(prev.companyInformation || {}), [field]: value },
    }));
  };

  const updateBank = (field, value) => {
    setForm((prev) => ({
      ...prev,
      bankInformation: { ...(prev.bankInformation || {}), [field]: value },
    }));
  };

  const updatePrefs = (field, value) => {
    setForm((prev) => ({
      ...prev,
      invoicePreferences: { ...(prev.invoicePreferences || {}), [field]: value },
    }));
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    const validation = validateSettings(form);
    setErrors(validation.errors);
    if (!validation.isValid) {
      onNotify?.('Please check settings, image format and highlighted fields.', 'error');
      return;
    }

    setSaving(true);
    try {
      const saved = await saveSettings(form);
      onSettingsUpdated?.(saved);
      onNotify?.('Business settings saved locally.', 'success');
    } catch (err) {
      console.error(err);
      onNotify?.(err?.message || 'Could not save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportJSON = async () => {
    try {
      const { count, filename, restorable } = await exportJSONBackup();
      if (!restorable) {
        onNotify(
          'Archive downloaded, but it exceeds 50 MB or contains incompatible records. Keep your original data. This archive cannot be restored here.',
          'error',
        );
        return;
      }
      onNotify?.(
        `Exported backup (${count} ${count === 1 ? 'invoice' : 'invoices'}) to ${filename}.`,
        'success',
      );
    } catch (err) {
      console.error(err);
      onNotify?.(err.message || 'Failed to export JSON backup.', 'error');
    }
  };

  const handleExportCSV = async () => {
    try {
      const { count, filename } = await exportInvoicesCSV();
      onNotify?.(
        `Exported ${count} ${count === 1 ? 'record' : 'records'} to ${filename}.`,
        'success',
      );
    } catch (err) {
      console.error(err);
      onNotify?.('Failed to export CSV file.', 'error');
    }
  };

  const handleSelectBackupFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await inspectBackup(file);
      setPendingBackupFile({ file, count: data.invoices.length });
    } catch (err) {
      onNotify(err.message, 'error');
    }
  };

  const handleConfirmImport = async () => {
    const file = pendingBackupFile?.file;
    setPendingBackupFile(null);
    if (!file) return;

    try {
      const result = await importJSONBackup(file);
      onNotify?.(
        `Restored ${result.invoiceCount} ${
          result.invoiceCount === 1 ? 'invoice' : 'invoices'
        } from backup.`,
        'success',
      );
      await onDataReset?.();
    } catch (err) {
      console.error(err);
      onNotify?.(err?.message || 'Failed to import backup file.', 'error');
    }
  };

  const handleConfirmClearAll = async () => {
    setConfirmClearOpen(false);
    try {
      await clearAllLocalData();
      onNotify?.('All local invoices, drafts, and settings have been cleared.', 'info');
      await onDataReset?.();
    } catch (err) {
      console.error(err);
      onNotify?.(err?.message || 'Could not clear local data.', 'error');
    }
  };

  const company = form?.companyInformation || {};
  const bank = form?.bankInformation || {};
  const prefs = form?.invoicePreferences || {};

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#183C30]">Settings</h1>
          <p className="mt-1 text-sm text-[#666E6A]">
            Manage your business profile, banking details, invoice defaults, and local backups.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#183C30] rounded-lg hover:bg-[#112B22] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving…' : 'Save Settings'}</span>
        </button>
      </div>

      <div id="settings-errors" role="alert">
        {Object.values(errors).join(' ')}
      </div>
      {/* Local storage notice */}
      <div className="rounded-xl border border-[#E5D3B3] bg-[#FFFBF2] px-4 py-3.5 flex items-start gap-3 text-sm text-[#6B4A14]">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#9A6512]" />
        <p className="leading-relaxed">
          Your business details, banking information, and saved invoices are stored{' '}
          <strong>locally in this browser only</strong>. They do not automatically sync across
          website addresses, devices or browser profiles, and clearing browser data may erase them.
          Backups exclude drafts and contain sensitive plaintext. Store privately. Confirm the bank
          name and enter all account details before printing them. Export a JSON backup regularly.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* 1. Business Profile */}
        <section className="bg-white border border-[#E2E6E3] rounded-xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#183C30]">Business Profile</h2>
            <p className="text-xs text-[#666E6A] mt-0.5">
              Used for all new invoices. Changes do not alter previously saved invoices.
            </p>
          </div>

          <ImageUploadField
            label="Company Logo"
            helperText="PNG, JPG, WebP under 2 MB. Defaults to the RE monogram."
            value={form?.logo}
            fallbackSrc={DEFAULT_MONOLITH_SVG_DATA_URI}
            onChange={(val) => setForm((prev) => ({ ...prev, logo: val }))}
            onError={(msg) => onNotify?.(msg, 'error')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#ECEFEA]">
            <div>
              <label htmlFor="biz-name" className="re-label">
                Company Name
              </label>
              <input
                id="biz-name"
                aria-invalid={Boolean(errors.businessName)}
                aria-describedby="settings-errors"
                type="text"
                className="re-input"
                value={company.businessName || ''}
                onChange={(e) => updateCompany('businessName', e.target.value)}
              />
              {errors.businessName && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.businessName}</p>
              )}
            </div>

            <div>
              <label htmlFor="biz-proprietor" className="re-label">
                Proprietor Name
              </label>
              <input
                id="biz-proprietor"
                type="text"
                className="re-input"
                value={company.proprietorName || ''}
                onChange={(e) => updateCompany('proprietorName', e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="biz-address" className="re-label">
                Street Address
              </label>
              <input
                id="biz-address"
                type="text"
                className="re-input"
                value={company.address || ''}
                onChange={(e) => updateCompany('address', e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="biz-city" className="re-label">
                City
              </label>
              <input
                id="biz-city"
                type="text"
                className="re-input"
                value={company.city || ''}
                onChange={(e) => updateCompany('city', e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="biz-postcode" className="re-label">
                Postcode
              </label>
              <input
                id="biz-postcode"
                type="text"
                className="re-input uppercase"
                value={company.postcode || ''}
                onChange={(e) => updateCompany('postcode', e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="biz-country" className="re-label">
                Country
              </label>
              <input
                id="biz-country"
                type="text"
                className="re-input"
                value={company.country || ''}
                onChange={(e) => updateCompany('country', e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="biz-phone" className="re-label">
                Phone Number <span className="text-[#78807C] font-normal">(optional)</span>
              </label>
              <input
                id="biz-phone"
                type="tel"
                className="re-input"
                value={company.phone || ''}
                onChange={(e) => updateCompany('phone', e.target.value)}
                placeholder="0141 000 0000"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="biz-email" className="re-label">
                Email Address <span className="text-[#78807C] font-normal">(optional)</span>
              </label>
              <input
                id="biz-email"
                aria-invalid={Boolean(errors.email)}
                aria-describedby="settings-errors"
                type="email"
                className="re-input"
                value={company.email || ''}
                onChange={(e) => updateCompany('email', e.target.value)}
                placeholder="info@rajaenterprises.co.uk"
              />
              {errors.email && <p className="mt-1 text-xs text-[#B42318]">{errors.email}</p>}
            </div>

            <div>
              <label htmlFor="biz-reg" className="re-label">
                Company Reg. No. <span className="text-[#78807C] font-normal">(optional)</span>
              </label>
              <input
                id="biz-reg"
                type="text"
                className="re-input font-mono"
                value={company.companyNumber || ''}
                onChange={(e) => updateCompany('companyNumber', e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="biz-vat" className="re-label">
                VAT Reg. No. <span className="text-[#78807C] font-normal">(optional)</span>
              </label>
              <input
                id="biz-vat"
                type="text"
                className="re-input font-mono"
                value={company.vatNumber || ''}
                onChange={(e) => updateCompany('vatNumber', e.target.value)}
                placeholder="Leave blank if not VAT registered"
              />
            </div>
          </div>
        </section>

        {/* 2. Bank Information */}
        <section className="bg-white border border-[#E2E6E3] rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#183C30]">Bank Information</h2>
            <p className="text-xs text-[#666E6A] mt-0.5">
              Stored privately in your local browser only—never included in the source code.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="bank-name" className="re-label">
                Bank Name
              </label>
              <input
                id="bank-name"
                type="text"
                className="re-input"
                value={bank.bankName || ''}
                onChange={(e) => updateBank('bankName', e.target.value)}
                placeholder="Bank of Scotland"
              />
            </div>

            <div>
              <label htmlFor="bank-holder" className="re-label">
                Account Holder Name
              </label>
              <input
                id="bank-holder"
                type="text"
                className="re-input"
                value={bank.accountHolder || ''}
                onChange={(e) => updateBank('accountHolder', e.target.value)}
                placeholder="Enter account holder name"
              />
            </div>

            <div>
              <label htmlFor="bank-sort" className="re-label">
                Sort Code
              </label>
              <input
                id="bank-sort"
                aria-invalid={Boolean(errors.sortCode)}
                aria-describedby="settings-errors"
                type="text"
                className="re-input font-mono"
                value={bank.sortCode || ''}
                onChange={(e) => updateBank('sortCode', e.target.value)}
                placeholder="00-00-00"
              />
              {errors.sortCode && <p className="mt-1 text-xs text-[#B42318]">{errors.sortCode}</p>}
            </div>

            <div>
              <label htmlFor="bank-account" className="re-label">
                Account Number
              </label>
              <input
                id="bank-account"
                aria-invalid={Boolean(errors.accountNumber)}
                aria-describedby="settings-errors"
                type="text"
                className="re-input font-mono"
                value={bank.accountNumber || ''}
                onChange={(e) => updateBank('accountNumber', e.target.value)}
                placeholder="00000000"
              />
              {errors.accountNumber && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.accountNumber}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="bank-instructions" className="re-label">
                Default Payment Instructions
              </label>
              <textarea
                id="bank-instructions"
                rows={2}
                className="re-input resize-y"
                value={bank.paymentInstructions || ''}
                onChange={(e) => updateBank('paymentInstructions', e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* 3. Invoice Preferences */}
        <section className="bg-white border border-[#E2E6E3] rounded-xl p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-semibold text-[#183C30]">Invoice Preferences</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pref-currency" className="re-label">
                Default Currency
              </label>
              <input
                id="pref-currency"
                type="text"
                className="re-input"
                value="GBP (£) — British Pound"
                disabled
              />
            </div>

            <div>
              <label htmlFor="pref-prefix" className="re-label">
                Invoice Number Prefix
              </label>
              <input
                id="pref-prefix"
                aria-invalid={Boolean(errors.invoicePrefix)}
                aria-describedby="settings-errors"
                type="text"
                className="re-input font-mono"
                value={prefs.invoicePrefix || ''}
                onChange={(e) => updatePrefs('invoicePrefix', e.target.value)}
                placeholder="RE-"
              />
              {errors.invoicePrefix && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.invoicePrefix}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="pref-template" className="re-label">
                Default Invoice Template
              </label>
              <select
                id="pref-template"
                className="re-input cursor-pointer"
                value={prefs.defaultTemplate || 'classic'}
                onChange={(e) => updatePrefs('defaultTemplate', e.target.value)}
              >
                {INVOICE_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} — {tpl.description}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="pref-terms" className="re-label">
                Default Payment Terms
              </label>
              <textarea
                id="pref-terms"
                rows={2}
                className="re-input resize-y"
                value={prefs.defaultPaymentTerms || ''}
                onChange={(e) => updatePrefs('defaultPaymentTerms', e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="pref-thanks" className="re-label">
                Default Thank-You Message
              </label>
              <input
                id="pref-thanks"
                type="text"
                className="re-input"
                value={prefs.defaultThankYou || ''}
                onChange={(e) => updatePrefs('defaultThankYou', e.target.value)}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#ECEFEA]">
            <ImageUploadField
              label="Authorised Signature (optional)"
              helperText="Upload a transparent PNG or JPG signature to appear when enabled on an invoice."
              value={form?.signature}
              fallbackSrc={null}
              onChange={(val) => setForm((prev) => ({ ...prev, signature: val }))}
              onError={(msg) => onNotify?.(msg, 'error')}
              previewClass="w-36 h-16"
            />
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#183C30] rounded-lg hover:bg-[#112B22] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving…' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* 4. Data Management */}
      <section className="bg-white border border-[#E2E6E3] rounded-xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#183C30]">Data Management</h2>
          <p className="text-xs text-[#666E6A] mt-0.5">
            Export backups to transfer your records to another device or keep a safe copy.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#183C30] bg-[#EEF3F1] border border-[#C6D5CE] rounded-lg hover:bg-[#E1EAE6] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#222222] bg-white border border-[#D5DBD7] rounded-lg hover:bg-[#F4F6F5] transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Import JSON Backup</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleSelectBackupFile}
          />

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#222222] bg-white border border-[#D5DBD7] rounded-lg hover:bg-[#F4F6F5] transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Invoices CSV</span>
          </button>
        </div>

        <div className="pt-4 mt-2 border-t border-[#ECEFEA] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-[#222222]">Clear all local data</div>
            <p className="text-xs text-[#666E6A]">
              Permanently deletes all saved invoices, drafts, and settings in this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-[#B42318] bg-white border border-[#E7C4C0] rounded-lg hover:bg-[#FDF2F2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear All Data</span>
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(pendingBackupFile)}
        title="Restore backup file?"
        message={`"${pendingBackupFile?.file.name}" contains ${pendingBackupFile?.count} records and will discard drafts and replace your currently saved invoices and settings in this browser. Consider exporting a current backup first.`}
        confirmLabel="Restore Backup"
        cancelLabel="Cancel"
        onConfirm={guard(handleConfirmImport)}
        onCancel={() => setPendingBackupFile(null)}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear all local data?"
        message="This will permanently erase every saved invoice, draft, logo, signature, banking detail, and preference stored in this browser. This action cannot be undone."
        confirmLabel="Yes, Clear Everything"
        cancelLabel="Cancel"
        destructive
        onConfirm={guard(handleConfirmClearAll)}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
