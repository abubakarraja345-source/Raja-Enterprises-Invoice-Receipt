# Raja Enterprises V1 implementation and verification

19 December 2026 · Windows · Node 24.16.0 · npm 11.13.0 · Vite 8.4.4

Local branch fix/v1-production-readiness. The supplied directory had no Git history. Baseline 6438ff9 contains the original source and a package manifest reconstructed from the inspected original and Bun workspace metadata after the first Git indexing attempt failed. No push, remote setup or deployment. No live business database used.

## Results

| Command | Final result |
| --- | --- |
| npm ci --no-audit --no-fund | Passed, 460 packages installed. No force or legacy peer resolution. Deprecation warnings for ESLint 9 and glob 11. No vulnerability audit performed. |
| npm run lint | Passed, no ESLint errors |
| npm test | 26 passed, 0 failed, 0 skipped |
| npm run build | Passed, 1,904 modules, dist/manifest.webmanifest, dist/sw.js and Workbox runtime, 20 precache entries totalling 1,334.59 KiB |
| npm run preview -- --host 127.0.0.1 --strictPort | Passed via Playwright webServer on port 4173 |
| npm run test:e2e -- --reporter=line | 5 passed, 0 failed in 1.4 minutes, installed Chrome with isolated contexts |
| npm run build -- --base=/raja/ --outDir=test-results/subpath | Passed. Verified HTML paths and /raja/sw.js scope. Root uses /sw.js. No hosted subpath session. |

The first simulated lifecycle run exposed a missing ID field on duplication. The corrected copy uses a null ID until insertion. The initial production bundle had a 901.65 kB main chunk. Lazy PDF imports reduced it to 473.96 kB. Generated bundles were checked for the old Gemini and environment placeholders and Google Fonts endpoints. None were found. Browser checks watched external page requests.

## Coverage and decisions

- Exact line, percentage, discount and VAT rounding, UK dates including summer midnight, GBP, all payment statuses, cash change and capped collections. Reject invalid prices, enums, dates, overflows and non-cash excess. Zero total is paid. Receipts require full settlement. Save or update before issuing a document.
- Fake IndexedDB covers case races, stale and missing edits, historical snapshots, numbering after deletion and restore, malformed backups, rollback on migration collision, draft clearing, CSV protection and clear-all. Chrome checks real persistence, dirty new and edit navigation, two tabs, item changes, discount, VAT, status filtering, search, view, edit, duplicate and confirmed deletion.
- Settings, PNG logo and signature, JSON download and confirmed restore, native-share fallback and simulated cancellation, mobile print entry points and clear confirmation. Chrome offline reload after worker readiness. Width checks at 320, 375, 390, 768, 1024, 1440 and 844 × 390 landscape tested document overflow on Create. These checks do not certify every screen or device.
- Reviewed rendered contact sheets for all pages of nine selectable PDF stress fixtures (1, 30 and 100 items across three templates) and three 100-item Chromium print captures. PDF.js checks page text, bounds, totals, item markers and final notes and bank instructions. The Elegant fixture exposed an isolated thank-you line. Reserved room with the signature and rechecked the rendered output. Browser print uses the app print action with the native prompt intercepted, then Chrome page.pdf with CSS page size. Physical printing was not tested.
- Retain the same IndexedDB name and existing stores with a new counter store. Use one editor tab at a time because the recoverable draft slot is shared. Drafts are excluded from backups. A sudden shutdown may lose recent edits. Backups and CSV are sensitive plaintext. Exports over 50 MiB or with incompatible legacy fields may be archived with a warning but cannot be restored as-is. No automatic invoice expiry or cross-device uniqueness.

## Manual checklist — NOT VERIFIED

- On iPhone and iPad Safari, add to Home Screen, cache online, relaunch offline, rotate, check safe areas and keyboard, update with a dirty draft, export and restore an example backup.
- Try native PDF sharing and cancellation on real mobile devices. Print from editor, modal and saved list in Safari and on a physical A4 printer. Inspect long fields, logos, page breaks, GBP and signatures. HTML and PDF layout differ. Built-in PDF fonts have limited Unicode coverage. Use browser print for unsupported scripts.
- Test storage denial, quota exhaustion, OS termination, screen readers and a real service worker upgrade. Confirm bank name, account details and VAT choices with the business before use. Use fictional data for QA.

## Deployment after approval

Follow README.md for a private GitHub repository connected to Cloudflare Pages with Node 24, npm run build and dist output. Preserve the same HTTPS origin and browser profile. Export before any URL change. Verify installation and offline use on the final origin. No deployment has been made.

## Changed files

A means added, M modified and D deleted relative to the baseline.

~~~text
D	.env.example
M	.gitignore
M	README.md
M	architecture.md
D	bun.lock
M	design.md
A	docs/TEST_REPORT.md
A	eslint.config.js
M	index.html
M	metadata.json
A	package-lock.json
M	package.json
A	playwright.config.js
M	requirements.md
M	src/App.jsx
M	src/components/common/ConfirmDialog.jsx
M	src/components/editor/InvoiceEditor.jsx
M	src/components/preview/InvoicePreview.jsx
M	src/components/preview/ViewInvoiceModal.jsx
M	src/components/settings/ImageUploadField.jsx
M	src/components/templates/InvoiceDocument.jsx
M	src/db/database.js
M	src/db/operations.js
M	src/index.css
M	src/main.jsx
M	src/pages/CreateInvoicePage.jsx
M	src/pages/SettingsPage.jsx
M	src/utils/backup.js
M	src/utils/calculations.js
M	src/utils/formatters.js
A	src/utils/images.js
M	src/utils/pdfGenerator.js
M	src/utils/validation.js
A	tests/browser.spec.js
A	tests/unit.js
D	tsconfig.json
A	vite.config.js
D	vite.config.ts
~~~
