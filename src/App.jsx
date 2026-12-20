import { createPortal } from 'react-dom';
import { clearDraft, saveDraft } from './db/operations.js';
import { validateInvoice } from './utils/validation.js';
import { useRef } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import db from './db/database.js';
import {
  getSettings,
  generateNextInvoiceNumber,
  deleteInvoiceById,
  duplicateInvoiceById,
  toggleInvoicePaymentStatus,
  getDraft,
} from './db/operations.js';
import { DEFAULT_SETTINGS, LOCAL_STORAGE_KEYS } from './constants/defaults.js';
import { createInitialInvoice, buildBusinessSnapshot } from './utils/formatters.js';
import { downloadInvoicePdf } from './utils/pdfGenerator.js';
import AppShell from './components/layout/AppShell.jsx';
import HomePage from './pages/HomePage.jsx';
import CreateInvoicePage from './pages/CreateInvoicePage.jsx';
import SavedInvoicesPage from './pages/SavedInvoicesPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import ViewInvoiceModal from './components/preview/ViewInvoiceModal.jsx';
import ToastContainer from './components/common/ToastContainer.jsx';
import OfflineIndicator from './components/pwa/OfflineIndicator.jsx';
import InvoiceDocument from './components/templates/InvoiceDocument.jsx';

export default function App() {
  const [activePage, setActivePage] = useState(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEYS.lastActivePage);
      if (['home', 'create', 'saved', 'settings'].includes(saved)) return saved;
    } catch {
      // Ignore storage access errors
    }
    return 'home';
  });

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [editorInvoice, setEditorInvoice] = useState(null);
  const [editorDirty, setEditorDirty] = useState(false);
  const [viewingInvoice, setViewingInvoice] = useState(null);
  const [printOnlyInvoice, setPrintOnlyInvoice] = useState(null);
  const [bootError, setBootError] = useState(null);
  const [toasts, setToasts] = useState([]);

  // Live reactive query for saved invoices from IndexedDB
  const invoices = useLiveQuery(async () => {
    try {
      const rows = await db.invoices.toArray();
      return rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } catch (err) {
      return { error: err.message };
    }
  }, []);

  const notify = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Initialize settings & restore draft or fresh invoice
  const bootstrapApp = useCallback(async () => {
    try {
      setBootError(null);
      await db.open();
      const loadedSettings = await getSettings();
      setSettings(loadedSettings);

      const savedDraft = await getDraft();
      if (savedDraft?.invoiceData) {
        const draft = savedDraft.invoiceData;
        setEditorInvoice(
          draft.id ? draft : { ...draft, businessSnapshot: buildBusinessSnapshot(loadedSettings) },
        );
        notify(
          'Recovered unfinished ' +
            (draft.id ? 'edit' : 'invoice') +
            '. Review the number and details before saving.',
          'info',
        );
        setEditorDirty(true);
      } else {
        const nextNum = await generateNextInvoiceNumber(
          loadedSettings.invoicePreferences.invoicePrefix,
        );
        setEditorInvoice(createInitialInvoice(nextNum, loadedSettings));
        setEditorDirty(false);
      }
    } catch (err) {
      console.error('Initialization error:', err);
      setBootError(
        err.message ||
          'Could not open local browser storage. Please ensure cookies/storage are enabled and reload the page.',
      );
    }
  }, []);

  useEffect(() => {
    bootstrapApp();
  }, [bootstrapApp]);

  // Persist last active page preference in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEYS.lastActivePage, activePage);
    } catch {
      // Ignore storage access errors
    }
  }, [activePage]);

  const [busy, setBusy] = useState(false);
  const timer = useRef();
  const flush = useCallback(() => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = null;
    return saveDraft(editorInvoice).catch(() =>
      notify('Draft could not be stored. Save before leaving.', 'error'),
    );
  }, [editorInvoice, notify]);
  useEffect(() => {
    if (!editorDirty) return;
    timer.current = setTimeout(flush, 300);
    function warn(e) {
      flush();
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    document.addEventListener('visibilitychange', flush);
    return () => {
      clearTimeout(timer.current);
      timer.current = null;
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [editorDirty, flush]);
  function guard(action) {
    return async (...args) => {
      if (busy) return;
      setBusy(true);
      try {
        await flush();
        await action(...args);
      } catch (err) {
        notify(err.message, 'error');
      } finally {
        setBusy(false);
      }
    };
  }
  async function discard() {
    if (!editorDirty) return true;
    if (!confirm('Discard the unfinished invoice or edit?')) return false;
    await clearDraft();
    return true;
  }
  const handleNavigate = (page) => {
    flush();
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleStartNewInvoice = async () => {
    const nextNum = await generateNextInvoiceNumber();
    if (!(await discard())) return;
    setEditorInvoice(createInitialInvoice(nextNum, settings));
    setEditorDirty(false);
    handleNavigate('create');
  };

  const handleEditorChange = (nextInvoice) => {
    setEditorInvoice(nextInvoice);
    setEditorDirty(true);
  };

  const handleResetEditor = (freshInvoice) => {
    setEditorInvoice(freshInvoice);
    setEditorDirty(false);
  };

  const handleInvoiceSaved = async (savedRecord, wasEditing) => {
    // Keep the saved record loaded with its ID so subsequent edits update it cleanly
    setEditorInvoice({
      ...savedRecord,
      discount: {
        type: savedRecord.discount?.type || 'fixed',
        value: savedRecord.discount?.value ?? 0,
      },
      vat: {
        enabled: Boolean(savedRecord.vat?.enabled),
        rate: savedRecord.vat?.rate ?? 20,
      },
    });
    setEditorDirty(false);
    if (!wasEditing) {
      // Offer easy viewing right away or stay on editor
      setViewingInvoice(null);
    }
  };

  const handleEditSavedInvoice = async (inv) => {
    if (!(await discard())) return;
    setViewingInvoice(null);
    setEditorInvoice({
      ...inv,
      items: (inv.items || []).map((item) => ({ ...item })),
      customer: { ...(inv.customer || {}) },
      discount: {
        type: inv.discount?.type || 'fixed',
        value: inv.discount?.value ?? 0,
      },
      vat: {
        enabled: Boolean(inv.vat?.enabled),
        rate: inv.vat?.rate ?? 20,
      },
    });
    setEditorDirty(false);
    handleNavigate('create');
  };

  const handleDuplicateInvoice = async (inv) => {
    try {
      const copy = await duplicateInvoiceById(inv.id);
      notify(`Created duplicate ${copy.invoiceNumber}.`, 'success');
    } catch (err) {
      console.error(err);
      notify(err?.message || 'Could not duplicate invoice.', 'error');
    }
  };

  const handleTogglePaymentStatus = async (inv) => {
    try {
      if (inv.total === 0 && !inv.amountReceived)
        throw Error('A £0 bill is settled automatically.');
      if (editorDirty && editorInvoice.id === inv.id)
        throw Error('Save or discard your unfinished edit first.');
      if (
        (inv.amountReceived > 0 || inv.documentType === 'Receipt') &&
        !confirm(
          inv.documentType === 'Receipt'
            ? 'Change this receipt to an unpaid invoice and clear the payment?'
            : 'Replace the recorded payment and any cash change? Edit the invoice to enter a partial payment instead.',
        )
      )
        return;
      const updated = await toggleInvoicePaymentStatus(inv.id, inv);
      if (viewingInvoice?.id === inv.id) {
        setViewingInvoice(updated);
      }
      if (editorInvoice?.id === inv.id) {
        setEditorInvoice({
          ...updated,
          items: (updated.items || []).map((item) => ({ ...item })),
          customer: { ...(updated.customer || {}) },
          discount: {
            type: updated.discount?.type || 'fixed',
            value: updated.discount?.value ?? 0,
          },
          vat: {
            enabled: Boolean(updated.vat?.enabled),
            rate: updated.vat?.rate ?? 20,
          },
        });
      }
      notify(`${updated.invoiceNumber} marked as ${updated.paymentStatus}.`, 'success');
    } catch (err) {
      console.error(err);
      notify(err?.message || 'Could not update payment status.', 'error');
    }
  };

  const handleDeleteInvoice = async (inv) => {
    try {
      if (
        editorDirty &&
        editorInvoice.id === inv.id &&
        !confirm('Also discard your unfinished edit?')
      )
        return;
      await deleteInvoiceById(inv.id);
      notify(`Deleted ${inv.invoiceNumber}.`, 'info');
      if (editorInvoice?.id === inv.id) {
        const nextNum = await generateNextInvoiceNumber();
        setEditorInvoice(createInitialInvoice(nextNum, settings));
        setEditorDirty(false);
      }
      if (viewingInvoice?.id === inv.id) {
        setViewingInvoice(null);
      }
    } catch (err) {
      console.error(err);
      notify(err?.message || 'Could not delete invoice.', 'error');
    }
  };

  const handleDownloadPdf = async (inv) => {
    try {
      const { filename } = await downloadInvoicePdf(inv, settings);
      notify(`Downloaded ${filename}`, 'success');
    } catch (err) {
      console.error(err);
      notify('Could not generate PDF. Please try again.', 'error');
    }
  };

  const handlePrintSavedInvoice = (inv) => {
    if (!inv.id || !validateInvoice(inv).isValid) {
      notify('Save a valid invoice before printing.', 'error');
      return;
    }
    setPrintOnlyInvoice(inv);
  };
  useEffect(() => {
    if (!printOnlyInvoice) return;
    let active = true;
    function done() {
      setPrintOnlyInvoice(null);
    }
    window.addEventListener('afterprint', done);
    Promise.all(
      [...document.querySelectorAll('#invoice-print-area img')].map((img) => img.decode()),
    )
      .then(() => {
        if (active) window.print();
      })
      .catch(() => {
        notify('Cannot print this image.', 'error');
        done();
      });
    return () => {
      active = false;
      window.removeEventListener('afterprint', done);
    };
  }, [printOnlyInvoice, notify]);
  const handleSettingsUpdated = (nextSettings) => {
    setSettings(nextSettings);
    // Keep unsaved new invoice synced with fresh business snapshot
    if (editorInvoice && !editorInvoice.id) {
      setEditorInvoice((prev) =>
        prev
          ? {
              ...prev,
              businessSnapshot: buildBusinessSnapshot(nextSettings),
            }
          : prev,
      );
    }
  };

  const handleDataReset = async () => {
    setViewingInvoice(null);
    await bootstrapApp();
  };

  if (bootError || invoices?.error)
    return (
      <main role="alert" className="p-6">
        Storage unavailable. {bootError || invoices.error} Check browser storage and reload.
      </main>
    );
  if (!editorInvoice || !invoices) return <p role="status">Opening local records…</p>;
  return (
    <>
      <div inert={busy} aria-busy={busy}>
        <AppShell activePage={activePage} onNavigate={handleNavigate} settings={settings}>
          {activePage === 'home' && (
            <HomePage
              invoices={invoices || []}
              settings={settings}
              onCreateInvoice={guard(handleStartNewInvoice)}
              onViewSaved={() => handleNavigate('saved')}
              onViewInvoice={setViewingInvoice}
              onTogglePaymentStatus={guard(handleTogglePaymentStatus)}
              onDownloadPdf={guard(handleDownloadPdf)}
            />
          )}

          {activePage === 'create' && (
            <CreateInvoicePage
              flush={flush}
              setBusy={setBusy}
              onPrint={handlePrintSavedInvoice}
              invoice={editorInvoice}
              settings={settings}
              isDirty={editorDirty}
              onInvoiceChange={handleEditorChange}
              onResetInvoice={handleResetEditor}
              onSaved={handleInvoiceSaved}
              onNotify={notify}
            />
          )}

          {activePage === 'saved' && (
            <SavedInvoicesPage
              invoices={invoices || []}
              loading={invoices === undefined}
              onCreateNew={guard(handleStartNewInvoice)}
              onViewInvoice={setViewingInvoice}
              onEditInvoice={guard(handleEditSavedInvoice)}
              onDuplicateInvoice={guard(handleDuplicateInvoice)}
              onTogglePaymentStatus={guard(handleTogglePaymentStatus)}
              onDownloadPdf={guard(handleDownloadPdf)}
              onPrintInvoice={handlePrintSavedInvoice}
              onDeleteInvoice={guard(handleDeleteInvoice)}
            />
          )}

          {activePage === 'settings' && (
            <SettingsPage
              guard={guard}
              settings={settings}
              onSettingsUpdated={handleSettingsUpdated}
              onDataReset={handleDataReset}
              onNotify={notify}
            />
          )}
        </AppShell>

        {/* Saved Invoice Viewer Modal */}
        <ViewInvoiceModal
          onPrint={handlePrintSavedInvoice}
          invoice={viewingInvoice}
          settings={settings}
          onClose={() => setViewingInvoice(null)}
          onEdit={guard(handleEditSavedInvoice)}
          onTogglePaymentStatus={guard(handleTogglePaymentStatus)}
          onNotify={notify}
        />
      </div>
      {printOnlyInvoice &&
        createPortal(
          <InvoiceDocument
            id="invoice-print-area"
            invoice={printOnlyInvoice}
            settings={settings}
          />,
          document.body,
        )}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <OfflineIndicator />
    </>
  );
}
