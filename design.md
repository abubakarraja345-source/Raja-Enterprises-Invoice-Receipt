# Design System — Raja Enterprises Invoice & Receipt Generator

## Brand & Visual Direction

The interface is designed as calm, trustworthy UK business software tailored for non-technical business owners.

- **Primary brand colour**: Deep Forest Green (`#183C30`, hover `#112B22`, soft tint `#EEF3F1`)
- **Secondary ink colour**: Charcoal (`#222222`)
- **Canvas background**: Off-white (`#F7F8F7`)
- **Structural surfaces**: Pure white (`#FFFFFF`) with hairline borders (`#E2E6E3`)
- **Muted text**: `#545C58` / `#666E6A` (accessible contrast against white and `#F7F8F7`)

## Typography

- **Display & Headings**: `Plus Jakarta Sans` (with system sans-serif fallback for full offline operation)
- **Body & Form UI**: `DM Sans` (with system sans-serif fallback)
- **Numbers & Identifiers**: `IBM Plex Mono` for invoice numbers, sort codes, and account numbers; `font-variant-numeric: tabular-nums` on every monetary figure, quantity, date, and metric

## Layout Principles

- **Desktop**: Fixed 248px left sidebar navigation for the four primary pages (`Home`, `Create Invoice`, `Saved Invoices`, `Settings`) with a single-elevation content workspace.
- **Create Invoice Split-Screen**: Editable form on the left and live scaled A4 paper preview (`ResizeObserver`) on the right.
- **Mobile & Tablet**: Compact sticky top bar (`56px`) with RE logo and install trigger, single-column layout with an Editor/Preview switch on Create Invoice, and a fixed bottom 4-tab navigation bar (`64px`) with comfortable touch controls.
- **Restraint**: No gradients, glassmorphism, decorative pulsing dots, pill badge sandwiches, or thick left accent borders. Payment statuses use clean text color paired with explicit words (`Paid`, `Partially Paid`, `Unpaid`).

## A4 Document Templates

All three templates render the same live invoice data and remain crisp when printed in black and white:

1. **Classic Corporate**: Forest green top bar, RE monogram and business block at top left, structured INVOICE/RECEIPT reference block at top right, green table header, right-aligned totals with forest green grand total bar, bank details and signature footer.
2. **Modern Minimal**: Oversized bold monochrome heading, crisp black dividers, light grey table header, generous whitespace, high B&W print clarity.
3. **Elegant Business**: Subtle forest green perimeter border frame, soft `#EEF3F1` header band, organized 3-column billing and metadata grid, softly shaded totals panel, optional signature footer.

## Output and interaction

Use installed brand fonts when available and system fallbacks offline. Keep incomplete drafts previewable. Explain required corrections in the editor. Hide incomplete bank instructions on documents. Print uses a separate A4 flow without app navigation. PDF retains green classic headings, monochrome minimal styling or the elegant frame. Pagination and font metrics can differ.
