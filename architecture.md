# Architecture — Raja Enterprises Invoice & Receipt Generator

## Overview

The application is a 100% client-side, static-exportable React Single Page Application written in plain JavaScript/JSX (no TypeScript, no server runtime, no external database, no API keys). It uses Vite with modular feature directories so it can be migrated to Next.js App Router (`output: "export"`) with minimal refactoring.

## Directory Structure

```text
public/
  icon.svg                     # Vector RE monogram favicon
  apple-touch-icon.png         # 180×180 iOS Safari home screen icon
  pwa-192x192.png              # 192×192 Android/desktop install icon
  pwa-512x512.png              # 512×512 Android/desktop splash icon
  pwa-maskable-512x512.png     # 512×512 maskable icon (16% safe zone)

src/
  constants/
    defaults.js                # Default company profile, blank bank info, preferences, templates
  db/
    database.js                # Dexie.js database instance (RajaEnterprisesDB)
    operations.js              # CRUD, auto-numbering, snapshots, drafts, stats, clear-all
  hooks/
    useOnlineStatus.js         # Live navigator.onLine listener
    usePWAInstall.js           # beforeinstallprompt + iOS standalone detection
  utils/
    calculations.js            # Integer-pence currency arithmetic engine
    formatters.js              # UK GBP/date formatting, filename & snapshot helpers
    validation.js              # Invoice, settings, and backup JSON validation
    backup.js                  # JSON backup export/import & RFC 4180 CSV export
    pdfGenerator.js            # Multi-page jsPDF + jspdf-autotable exporter & Web Share
  components/
    common/                    # ConfirmDialog, ToastContainer, StatusText
    layout/                    # AppShell (desktop sidebar + mobile header/bottom nav)
    editor/                    # InvoiceEditor (all editable form sections)
    preview/                   # InvoicePreview (scaled A4) + ViewInvoiceModal
    templates/                 # ClassicCorporate, ModernMinimal, ElegantBusiness, InvoiceDocument
    settings/                  # ImageUploadField (local base64 data URL uploader)
    pwa/                       # PWAInstallButton, OfflineIndicator
  pages/
    HomePage.jsx               # Summary stats from real records + recent invoices
    CreateInvoicePage.jsx      # Split-screen editor/preview + draft auto-save + actions
    SavedInvoicesPage.jsx      # Search, status/date filter, sort, table/cards, CRUD
    SettingsPage.jsx           # Business profile, banking, preferences, backups
  App.jsx                      # Root state coordinator, live Dexie query, routing
  main.jsx                     # React mount + service worker registration
  index.css                    # Tailwind v4 tokens, form styles, @media print rules
```

## Precision Arithmetic

All calculations in `src/utils/calculations.js` convert pounds into integer pence (`Math.round((value + Number.EPSILON) * 100)`) before adding, subtracting, discounting, applying optional VAT, or computing balance due and cash change. This prevents JavaScript floating-point errors (e.g. `0.1 + 0.2 = 0.30000000000000004`).

## Data Integrity & Snapshots

- Unique index (`&invoiceNumber`) in IndexedDB prevents duplicate invoice numbers at the storage layer in addition to form-level validation.
- Each saved invoice embeds a `businessSnapshot` capturing company info, bank info, logo, signature, and thank-you message at the time of creation so future settings changes never retroactively mutate issued documents.
- Editing an existing invoice updates it in place via `id`; duplicating creates a new record with a freshly generated unique invoice number and resets payment status to unpaid (unless total is £0.00).

## Print & PDF Pipeline

- **Print (`window.print()`)**: `@media print` rules in `src/index.css` hide all application chrome and render only `#invoice-print-area` at exact `210mm × 297mm` A4 portrait dimensions.
- **PDF Export (`src/utils/pdfGenerator.js`)**: Renders selectable vector text via `jsPDF`, uses `jspdf-autotable` for multi-page item lists with repeated headers on every page, embeds logos/signatures (rasterizing the default RE monogram onto an offscreen canvas), guards page breaks for totals/bank/signature sections, and supports native mobile sharing via the Web Share API with download fallback.
