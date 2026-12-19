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
  mergeWithDefaultSettings,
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
    const rows = await db.invoices.toArray();
    return rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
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
      const loadedSettings = await getSettings();
      setSettings(loadedSettings);

      const savedDraft = await getDraft();
      if (savedDraft?.invoiceData) {
        setEditorInvoice(savedDraft.invoiceData);
        setEditorDirty(true);
      } else {
        const nextNum = await generateNextInvoiceNumber(
          loadedSettings.invoicePreferences.invoicePrefix
        );
        setEditorInvoice(createInitialInvoice(nextNum, loadedSettings));
        setEditorDirty(false);
      }
    } catch (err) {
      console.error('Initialization error:', err);
      setBootError(
        'Could not open local browser storage. Please ensure cookies/storage are enabled and reload the page.'
      );
      setSettings(mergeWithDefaultSettings(null));
      setEditorInvoice(createInitialInvoice('RE-000001', DEFAULT_SETTINGS));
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

  const handleNavigate = (page) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleStartNewInvoice = async () => {
    const nextNum = await generateNextInvoiceNumber();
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

  const handleEditSavedInvoice = (inv) => {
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
      const updated = await toggleInvoicePaymentStatus(inv.id);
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
      notify(
        `${updated.invoiceNumber} marked as ${updated.paymentStatus}.`,
        'success'
      );
    } catch (err) {
      console.error(err);
      notify(err?.message || 'Could not update payment status.', 'error');
    }
  };

  const handleDeleteInvoice = async (inv) => {
    try {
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
    setPrintOnlyInvoice(inv);
    setTimeout(() => {
      window.print();
      setTimeout(() => setPrintOnlyInvoice(null), 500);
    }, 100);
  };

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
          : prev
      );
    }
  };

  const handleDataReset = async () => {
    setViewingInvoice(null);
    await bootstrapApp();
  };

  return (
    <>
      <AppShell activePage={activePage} onNavigate={handleNavigate} settings={settings}>
        {bootError && (
          <div className="no-print m-4 rounded-lg border border-[#E7C4C0] bg-[#FDF2F2] px-4 py-3 text-sm text-[#7A271A]">
            {bootError}
          </div>
        )}

        {activePage === 'home' && (
          <HomePage
            invoices={invoices || []}
            settings={settings}
            onCreateInvoice={handleStartNewInvoice}
            onViewSaved={() => handleNavigate('saved')}
            onViewInvoice={setViewingInvoice}
            onTogglePaymentStatus={handleTogglePaymentStatus}
            onDownloadPdf={handleDownloadPdf}
          />
        )}

        {activePage === 'create' && (
          <CreateInvoicePage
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
            onCreateNew={handleStartNewInvoice}
            onViewInvoice={setViewingInvoice}
            onEditInvoice={handleEditSavedInvoice}
            onDuplicateInvoice={handleDuplicateInvoice}
            onTogglePaymentStatus={handleTogglePaymentStatus}
            onDownloadPdf={handleDownloadPdf}
            onPrintInvoice={handlePrintSavedInvoice}
            onDeleteInvoice={handleDeleteInvoice}
          />
        )}

        {activePage === 'settings' && (
          <SettingsPage
            settings={settings}
            onSettingsUpdated={handleSettingsUpdated}
            onDataReset={handleDataReset}
            onNotify={notify}
          />
        )}
      </AppShell>

      {/* Saved Invoice Viewer Modal */}
      <ViewInvoiceModal
        invoice={viewingInvoice}
        settings={settings}
        onClose={() => setViewingInvoice(null)}
        onEdit={handleEditSavedInvoice}
        onTogglePaymentStatus={handleTogglePaymentStatus}
        onNotify={notify}
      />

      {/* Off-screen print target when printing directly from Saved Invoices */}
      {printOnlyInvoice && !viewingInvoice && activePage !== 'create' && (
        <div className="fixed -left-[9999px] top-0 print:static print:left-0">
          <InvoiceDocument invoice={printOnlyInvoice} settings={settings} />
        </div>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <OfflineIndicator />
    </>
  );
}
