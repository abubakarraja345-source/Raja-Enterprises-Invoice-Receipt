# Raja Enterprises — Invoice & Receipt Generator (v1.0)

A simple, offline-ready, client-side invoice and receipt generator built for **Raja Enterprises** (Glasgow, United Kingdom). All calculations, record storage, printing, and A4 PDF generation run directly in the browser—no backend server, cloud database, login, or API keys required.

## Quick Start

### 1. Install dependencies

```bash
npm install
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

## Deploying to Free Static Hosting

Because there is no backend server or secret keys, the `dist/` folder can be deployed directly to any static host:

- **Netlify**: Drag and drop the `dist/` folder or connect your repository with build command `npm run build` and publish directory `dist`.
- **Cloudflare Pages**: Set build command to `npm run build` and build output directory to `dist`.
- **GitHub Pages / Vercel**: Configure as a Vite static site with output directory `dist`.

## How to Use the Application

1. **Settings**: First enter your bank details (Account Holder, Sort Code, Account Number), phone, email, optional company/VAT numbers, logo, or signature. Sensitive bank information is intentionally blank in the source code and stored only inside your browser.
2. **Home**: View real-time totals calculated strictly from your locally saved invoices—total saved count, total invoiced, total received, and outstanding balance—along with recent records.
3. **Create Invoice**: Choose **Invoice** or **Receipt**, fill in customer details and line items, optionally add a fixed (`£`) or percentage (`%`) discount and optional VAT (disabled by default), record payment amount/method, preview live in A4 format, switch between three templates (**Classic Corporate**, **Modern Minimal**, **Elegant Business**), and save, print, share, or download a PDF (`Raja-Enterprises-RE-000001.pdf`).
4. **Saved Invoices**: Search by invoice number or customer name, filter by payment status or date range, sort newest/oldest, and view, edit, duplicate (auto-assigns a new unique number), print, download PDF, or delete records with confirmation.

## Local Storage (IndexedDB)

The application uses **IndexedDB** via Dexie.js (`RajaEnterprisesDB`) with three object stores:

- `invoices`: Saved invoices and receipts, each storing a snapshot of your business details at save time so future Settings changes do not alter older documents.
- `settings`: Your company profile, bank details, logo, signature, and invoice defaults.
- `drafts`: Automatic backup of an unfinished new invoice so accidental refreshes do not lose your work.

`localStorage` is only used for remembering the last open navigation tab.

## Backups & Cross-Device Limitations

- Data is stored **strictly in the current browser profile on the current device**.
- Invoices do **not** automatically sync between phones, laptops, or different browsers (for example, Safari vs. Chrome).
- Clearing browser site data or uninstalling the browser can permanently delete local records.
- Always use **Settings → Data Management → Export JSON Backup** periodically to save a copy you can keep safe or import on another device.
- **Export Invoices CSV** produces a spreadsheet-friendly summary compatible with Excel, Numbers, and Google Sheets.

## Offline / PWA Support

After your first visit online, the service worker caches all essential application assets so you can create, save, print, and generate PDFs offline. On supported browsers (Chrome/Edge/Android) click **Install App** in the sidebar/header; on iPhone/iPad Safari tap **Share → Add to Home Screen**.

## Stack

- React 19 + JavaScript/JSX (built with Vite, modular layout ready for future Next.js static-export migration)
- Tailwind CSS v4 + Lucide React icons
- Dexie.js + `dexie-react-hooks` (IndexedDB)
- `jsPDF` + `jspdf-autotable` (client-side A4 PDF generation)
- `vite-plugin-pwa` (Web App Manifest & Workbox service worker)
