# Raja Enterprises — Invoice & Receipt Generator (v1.0)

A simple, offline-ready, client-side invoice and receipt generator built for **Raja Enterprises** (Glasgow, United Kingdom). All calculations, record storage, printing, and A4 PDF generation run directly in the browser—no backend server, cloud database, login, or API keys required.

## Quick Start

Use Node 24 LTS and npm. No .env or API keys are needed.

### 1. Install dependencies

```bash
npm ci
```

### 2. Run locally

```bash
npm run dev
```

Open the local URL shown in your terminal (defaults to `http://localhost:3000`).

### 3. Build for static hosting

```bash
npm run build
```

The production-ready static bundle is output to `dist/`. You can preview it locally with:

```bash
npm run preview
```

## Static hosting after approval

Keep the GitHub repository private. Connect the approved branch to Cloudflare Pages with Node 24, build command npm run build and output dist. Use HTTPS. Check the manifest, service worker and offline reload before entering records. The private repository does not restrict access to the published app.

Root hosting is the default. For a GitHub Pages repository path build with npm run build -- --base=/REPOSITORY/ and publish dist only. The manifest uses relative id, scope, start URL and icons. Verify the worker registers under /REPOSITORY/ before use. Separate paths on the same origin share IndexedDB. Use a dedicated origin.

## How to Use the Application

1. **Settings**: Confirm Bank of Scotland or change the bank name. Then enter your bank details (Account Holder, Sort Code, Account Number), phone, email, optional company/VAT numbers, logo, or signature. Sensitive bank information is intentionally blank in the source code and stored only inside your browser.
2. **Home**: View real-time totals calculated strictly from your locally saved invoices—total saved count, total invoiced, total received, and outstanding balance—along with recent records.
3. **Create Invoice**: Choose **Invoice** or **Receipt**, fill in customer details and line items, optionally add a fixed (`£`) or percentage (`%`) discount and optional VAT (disabled by default), record payment amount/method, preview live in A4 format, switch between three templates (**Classic Corporate**, **Modern Minimal**, **Elegant Business**), and save before you print, share, or download a PDF (`Raja-Enterprises-RE-000001.pdf`).
4. **Saved Invoices**: Search by invoice number or customer name, filter by payment status or date range, sort newest/oldest, and view, edit, duplicate (auto-assigns a new unique number), print, download PDF, or delete records with confirmation.

## Local Storage (IndexedDB)

The application uses **IndexedDB** via Dexie.js (`RajaEnterprisesDB`) with four object stores:

- `invoices`: Saved invoices and receipts, each storing a snapshot of your business details at save time so future Settings changes do not alter older documents.
- `settings`: Your company profile, bank details, logo, signature, and invoice defaults.
- Drafts hold one unfinished new invoice or edit per origin. Use one editor tab at a time. A sudden exit may lose recent changes. Choose Create to resume, or New Invoice to start over.
- Counters preserve the highest issued number per prefix, including after deletion. On manual numbering, check historical usage. Separate devices may issue identical numbers.

`localStorage` is only used for remembering the last open navigation tab.

## Backups & Cross-Device Limitations

- Data is stored **strictly in the current browser profile on the current device**.
- Invoices do **not** automatically sync between phones, laptops, or different browsers (for example, Safari vs. Chrome).
- Clearing browser site data or uninstalling the browser can permanently delete local records.
- Always use **Settings → Data Management → Export JSON Backup** periodically to save a copy you can keep safe or import on another device.
- **Export Invoices CSV** produces a spreadsheet-friendly summary compatible with Excel, Numbers, and Google Sheets.

## Offline / PWA Support

After the first successful production cache installation online, the service worker caches all essential application assets so you can create, save, print, and generate PDFs offline. On supported browsers (Chrome/Edge/Android) click **Install App** in the sidebar/header; on iPhone/iPad Safari tap **Share → Add to Home Screen**.

## Stack

- React 19 + JavaScript/JSX (built with Vite)
- Tailwind CSS v4 + Lucide React icons
- Dexie.js + `dexie-react-hooks` (IndexedDB)
- `jsPDF` + `jspdf-autotable` (client-side A4 PDF generation)
- `vite-plugin-pwa` (Web App Manifest & Workbox service worker)

## Operating limits

Save or update before PDF, print or share. Use Invoice for unpaid and partial payments. Receipts require settlement. Duplicating a positive receipt starts a new unpaid invoice. VAT starts disabled and is optional. Confirm registration and rates independently. Confirm bank name, holder, six sort-code digits and eight account digits locally. Older documents retain their original settings.

Export before changing browser, device or URL (including scheme, hostname or port), clearing storage or restoring. There is no expiry. Browser eviction, profiles and private sessions affect availability. Keep dated backups in secure storage. JSON and CSV are plaintext. Never paste real customer or bank details into prompts, repositories or support tickets. JSON includes settings, saved records and counters. Restore replaces records and settings and discards drafts after confirmation. Local numbering high-water marks are retained. Clear All also erases counters. Maximum restore size is 50 MiB. Use PNG, JPEG or WebP up to 2 MiB and 4096 pixels per side. Replace legacy SVGs before migration. Review incompatible historical records in the original app and retain the original export.

Run npm run lint, npm test and npm run build, then npm run test:e2e with Chrome installed and port 4173 free. The suite starts its own preview using isolated profiles. See docs/TEST_REPORT.md for scope and manual checks.
