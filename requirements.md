# Requirements & Acceptance Checklist — Version 1.0

## Business & Scope

- Client: **Raja Enterprises** (Proprietor: Sohail Aurangzeb, 25 Queen Mary Avenue, Glasgow, G42 8DS, United Kingdom)
- Currency: GBP (£) with 2 decimal places; UK date format (`DD/MM/YYYY` in tables, `DD MMM YYYY` on documents)
- Default bank name: Bank of Scotland; Account Holder, Account Number, and Sort Code intentionally blank in source code and entered locally in Settings
- Default logo: Crisp RE monogram SVG with local custom logo upload support
- Strict client-side architecture: No backend, no cloud database, no login, no paid APIs, no AI features, no API keys

## Functional Requirements Checklist

1. **Four primary pages**: Home, Create Invoice, Saved Invoices, Settings
2. **Real dashboard metrics**: Total saved invoices, total invoiced, total received, and outstanding balance derived solely from IndexedDB records
3. **Invoice & Receipt creation**: Auto-generated unique number (`RE-000001` format), editable number with duplicate prevention, issue date, optional due date, Invoice/Receipt toggle
4. **Customer details**: Name (required), address, optional phone and email
5. **Line items**: Add/remove multiple rows, description, decimal quantity, decimal unit price, automatic line total
6. **Discount & VAT**: Fixed (`£`) or percentage (`%`) discount capped at subtotal; optional VAT disabled by default with editable percentage
7. **Payment tracking**: Bank Transfer, Cash, Card, or Other; manual amount received; auto-calculated balance due, cash change (Cash only), and payment status (`Paid`, `Partially Paid`, `Unpaid`)
8. **Optional extras**: Notes, payment terms, show/hide bank details, optional authorised signature block
9. **Three A4 templates**: Classic Corporate, Modern Minimal, Elegant Business — switchable without losing entered data
10. **Saved invoices**: Search, status filter, date range filter, newest/oldest sort, view, edit (in-place), duplicate (new unique number), download PDF, print, delete with confirmation
11. **Settings & backups**: Editable business profile, local banking details, preferences, logo & signature upload, validated JSON backup export/import, CSV export, clear all local data with confirmation
12. **Persistence & drafts**: IndexedDB (`RajaEnterprisesDB`) via Dexie.js with `invoices`, `settings`, `drafts` and `counters` stores, plus auto-saving/restoring unfinished new invoices and edits
13. **PDF & Print**: Client-side selectable A4 PDF generation (`jsPDF` + `jspdf-autotable`) with multi-page tables, repeated headers, native Web Share fallback, and invoice-only `@media print` styling
14. **Offline PWA**: Web App Manifest, 192/512/maskable/Apple touch PNG icons, Workbox service worker precaching, in-app install button, offline indicator
15. **Responsive design**: Desktop sidebar & split-screen editor/preview; mobile compact navigation & editor/preview toggle

Acceptance also requires validated saved output, atomic number and revision checks, confirmed destructive actions, no expiry and no external business-data requests. See docs/TEST_REPORT.md for verification boundaries.
