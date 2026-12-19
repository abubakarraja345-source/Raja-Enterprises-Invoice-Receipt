# Architecture — Raja Enterprises Invoice & Receipt Generator

## Overview

The application is a 100% client-side, static-exportable React Single Page Application written in plain JavaScript/JSX (no TypeScript, no server runtime, no external database, no API keys). Vite builds a static application. Production service worker updates wait for open clients to close.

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

Quantities allow up to four decimals. GBP inputs, discounts and rates allow two. Values are unsigned decimal strings or numbers. Round half up to pence per line, then discount, then VAT on the discounted subtotal using BigInt products. Subtotal and total are limited to £9,999,999,999.99. Reject non-cash overpayment. Cap cash collections at total. Zero balance is paid.

## Data integrity

RajaEnterprisesDB v2 adds a unique trimmed lowercase key, revision and counters. The upgrade aborts on a legacy collision. Resolve conflicting numbers in the previous release and retry. The read-check-write transaction also updates counters, snapshots current settings on insert and retains historical snapshots on edits. React observes committed changes. App owns a 300 ms draft debounce and flushes on navigation or visibility changes. New and edit drafts differ by record ID. A successful editor save removes the draft in the same transaction.

Backups use a consistent read transaction. A v1 file has no counters. Rebuild these from the records and normalise zero-total status. Both versions require matching totals and valid fields, dates and image data. Restore validates before a single replacement transaction and allocates fresh local IDs. CSV quotes dangerous formula prefixes and includes an Excel BOM.

## Output

A root portal hosts the single print document until afterprint. HTML and jsPDF paginate independently. jsPDF uses built-in Latin fonts, wrapping text and repeating item headers. Only explicit user sharing passes a file to the system share sheet. Network fonts and development service workers are disabled.
