import { columnWidths, insetMm } from './invoiceLayout.js';
import { validateInvoice } from './validation.js';
import { safeImage } from './images.js';

import { calculateInvoiceTotals } from './calculations.js';
import {
  formatGBP,
  formatQuantity,
  formatDateDisplayUK,
  formatAddressLines,
  buildBusinessSnapshot,
  getInvoicePdfFilename,
  hasBankDetails,
} from './formatters.js';

const BRAND_GREEN = [24, 60, 48];

const INK = [34, 34, 34];
const MUTED = [92, 99, 96];

const MONO_DARK = [20, 20, 20];
const MONO_LIGHT_BG = [242, 242, 242];

/**
 * Render the default RE monogram onto an offscreen canvas and export PNG data URL
 * so jsPDF embeds a crisp vector-like logo without SVG plugin dependencies.
 */
function renderDefaultMonogramPng(grayscale = false) {
  const size = 240;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const r = 34;
  ctx.fillStyle = grayscale ? '#1A1A1A' : '#183C30';
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(size - r, 0);
  ctx.quadraticCurveTo(size, 0, size, r);
  ctx.lineTo(size, size - r);
  ctx.quadraticCurveTo(size, size, size - r, size);
  ctx.lineTo(r, size);
  ctx.quadraticCurveTo(0, size, 0, size - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 98px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RE', size / 2, size / 2 - 4);

  ctx.strokeStyle = 'rgba(255,255,255,0.68)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(68, 174);
  ctx.lineTo(size - 68, 174);
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

async function prepareImageForPdf(doc, src) {
  const dataUrl = await safeImage(src);
  const { width: w, height: h } = doc.getImageProperties(dataUrl);
  return { dataUrl, w, h, format: 'PNG' };
}
function drawFittedImage(doc, imgObj, x, y, maxW, maxH) {
  if (!imgObj) return;
  const ratio = Math.min(maxW / imgObj.w, maxH / imgObj.h);
  const drawW = imgObj.w * ratio;
  const drawH = imgObj.h * ratio;
  doc.addImage(imgObj.dataUrl, imgObj.format, x, y, drawW, drawH);
}

function ensureSpace(doc, currentY, neededHeight, marginBottom = 22, onNewPage = null) {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + neededHeight > pageHeight - marginBottom) {
    doc.addPage();
    if (onNewPage) onNewPage();
    return 18;
  }
  return currentY;
}

/**
 * Generate a complete, multi-page A4 jsPDF document matching the selected template.
 */
export async function generateInvoicePdfDocument(invoice, settings = null) {
  if (!validateInvoice(invoice).isValid)
    throw Error('Check the invoice before exporting.');
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const totals = calculateInvoiceTotals(invoice);
  const snapshot = invoice?.businessSnapshot?.companyInformation
    ? invoice.businessSnapshot
    : buildBusinessSnapshot(settings);

  const company = snapshot.companyInformation || {};
  const bank = snapshot.bankInformation || {};
  const template = invoice?.template || 'classic';
  const heading = (invoice?.documentType || 'Invoice').toUpperCase();
  const addressLines = formatAddressLines(company);
  const customer = invoice?.customer || {};
  const customerAddressLines = (customer.address || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const pageWidth = doc.internal.pageSize.getWidth(); // 210
  const pageHeight = doc.internal.pageSize.getHeight(); // 297
  const marginX = template === 'elegant' ? 18 : 16;
  const contentWidth = pageWidth - marginX * 2;
  const accent = template === 'minimal' ? MONO_DARK : BRAND_GREEN;

  // Prepare logo & optional signature images
  const logoRaw = snapshot.logo || renderDefaultMonogramPng(template === 'minimal');
  const logoImg = await prepareImageForPdf(doc, logoRaw);
  const sigImg =
    invoice.includeSignature && snapshot.signature
      ? await prepareImageForPdf(doc, snapshot.signature)
      : null;

  const drawElegantBorder = () => {
    doc.setDrawColor(24, 60, 48);
    doc.setLineWidth(0.35);
    doc.rect(9, 9, pageWidth - 18, pageHeight - 18);
  };

  onPage();
  function onPage() {
    if (template === 'elegant') drawElegantBorder();
    if (template === 'classic') {
      doc.setFillColor(...accent);
      doc.rect(0, 0, pageWidth, 4, 'F');
    }
  }
  drawFittedImage(doc, logoImg, marginX, 17, 17, 17);
  doc.setTextColor(...accent);
  doc.setFont(template === 'elegant' ? 'times' : 'helvetica', 'bold');
  doc.setFontSize(23);
  doc.text(heading, pageWidth - marginX, 25, { align: 'right' });
  doc.setFontSize(10);
  doc.text(
    totals.paymentStatus + '  /  ' + invoice.paymentMethod,
    pageWidth - marginX,
    32,
    {
      align: 'right',
    },
  );
  let cursorY = 41;
  function paragraph(text, bold = false, size = 9) {
    if (!text) return;
    doc.setFont(template === 'elegant' ? 'times' : 'helvetica', bold ? 'bold' : 'normal');
    doc.setTextColor(...(bold ? accent : INK));
    doc.setFontSize(size);
    const height = size * 0.46;
    for (const line of doc.splitTextToSize(text, contentWidth - 2)) {
      cursorY = ensureSpace(doc, cursorY, bold ? height + 6 : height, 17, onPage);
      doc.text(line, marginX, cursorY);
      cursorY += height;
    }
  }
  paragraph(company.businessName, true, template === 'minimal' ? 14 : 16);
  if (company.proprietorName)
    paragraph('Proprietor: ' + company.proprietorName, false, 10);
  paragraph(
    [
      ...addressLines,
      company.phone,
      company.email,
      company.companyNumber && 'Company No. ' + company.companyNumber,
      company.vatNumber && 'VAT No. ' + company.vatNumber,
    ]
      .filter(Boolean)
      .join('  |  '),
  );
  cursorY += 3;
  paragraph('No. ' + invoice.invoiceNumber, true, 11);
  paragraph(
    'Issued ' +
      formatDateDisplayUK(invoice.issueDate) +
      (invoice.dueDate ? '     Due ' + formatDateDisplayUK(invoice.dueDate) : ''),
  );
  cursorY += 3;
  paragraph(
    (invoice.documentType === 'Receipt' ? 'Received from: ' : 'Bill to: ') +
      customer.name,
    true,
    10,
  );
  paragraph(
    [...customerAddressLines, customer.phone, customer.email]
      .filter(Boolean)
      .join('  |  '),
  );
  cursorY = ensureSpace(doc, cursorY + 3, 25, 18, onPage);
  // ========== LINE ITEMS TABLE (with multi-page support & repeated header) ==========
  const tableRows = totals.items.map((item) => [
    item.description || '—',
    formatQuantity(item.quantity),
    formatGBP(item.unitPrice),
    formatGBP(item.lineTotal),
  ]);

  if (tableRows.length === 0) {
    tableRows.push(['No items added', '—', '—', formatGBP(0)]);
  }

  const tableHeadStyles =
    template === 'minimal'
      ? {
          fillColor: MONO_LIGHT_BG,
          textColor: MONO_DARK,
          fontStyle: 'bold',
          lineColor: [210, 210, 210],
          lineWidth: 0.25,
        }
      : template === 'elegant'
        ? {
            fillColor: [255, 255, 255],
            textColor: BRAND_GREEN,
            fontStyle: 'bold',
            lineColor: BRAND_GREEN,
            lineWidth: { top: 0.6, bottom: 0.6, left: 0, right: 0 },
          }
        : {
            fillColor: BRAND_GREEN,
            textColor: [255, 255, 255],
            fontStyle: 'bold',
          };

  const cellPadding = { top: 2.8, bottom: 2.8, left: insetMm, right: insetMm };
  const amountRightX = pageWidth - marginX - insetMm;
  autoTable(doc, {
    styles: { cellPadding },
    startY: cursorY,
    margin: {
      left: marginX,
      right: marginX,
      top: template === 'elegant' ? 16 : 14,
      bottom: template === 'elegant' ? 18 : 16,
    },
    head: [['Description', 'Qty', 'Unit Price', 'Amount']],
    body: tableRows,
    theme: 'plain',
    showHead: 'everyPage',
    headStyles: {
      ...tableHeadStyles,
      fontSize: 8.8,
    },
    bodyStyles: {
      fontSize: 8.8,
      textColor: INK,
      lineColor: [230, 234, 231],
      lineWidth: { bottom: 0.2 },
    },
    alternateRowStyles:
      template === 'classic' ? { fillColor: [250, 251, 250] } : undefined,
    columnStyles: columnWidths.map((width) => ({
      cellWidth: (contentWidth * width) / 100,
    })),
    didParseCell({ cell, column }) {
      cell.styles.halign = column.index ? 'right' : 'left';
      if (column.index === 3) cell.styles.fontStyle = 'bold';
    },
    didDrawPage: (data) => {
      if (template === 'elegant' && data.pageNumber > 1) {
        drawElegantBorder();
      }
      if (template === 'classic' && data.pageNumber > 1) {
        doc.setFillColor(...BRAND_GREEN);
        doc.rect(0, 0, pageWidth, 4, 'F');
      }
    },
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY + 20) + 8;

  // ========== TOTALS BLOCK ==========
  const onNewPage = () => {
    if (template === 'elegant') drawElegantBorder();
    if (template === 'classic') {
      doc.setFillColor(...BRAND_GREEN);
      doc.rect(0, 0, pageWidth, 4, 'F');
    }
  };

  cursorY = ensureSpace(doc, cursorY, 53, 24, onNewPage);

  const totalsW = contentWidth * 0.56;
  const totalsX = pageWidth - marginX - totalsW;

  if (template === 'elegant') {
    const extraLines =
      (totals.discountPence > 0 ? 1 : 0) +
      (totals.vatEnabled ? 1 : 0) +
      (totals.balanceDuePence > 0 ? 1 : 0) +
      (totals.changePence > 0 ? 1 : 0);
    const panelH = 26 + extraLines * 5.2;
    doc.setFillColor(248, 250, 249);
    doc.setDrawColor(220, 227, 223);
    doc.roundedRect(totalsX - 3, cursorY - 3, totalsW + 3, panelH, 1.5, 1.5, 'FD');
  }

  let tY = cursorY + 1;
  const drawTotalRow = (label, value, opts = {}) => {
    doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
    doc.setFontSize(opts.size || 9);
    doc.setTextColor(...(opts.color || MUTED));
    doc.text(label, totalsX, tY);
    doc.setTextColor(...(opts.valColor || INK));
    doc.text(value, amountRightX, tY, {
      align: 'right',
    });
    tY += opts.step || 5.2;
  };

  drawTotalRow('Subtotal', formatGBP(totals.subtotal));
  if (totals.discountPence > 0) {
    const discLabel =
      totals.discountType === 'percentage'
        ? `Discount (${totals.discountValue}%)`
        : 'Discount';
    drawTotalRow(discLabel, `-${formatGBP(totals.discountAmount)}`);
  }
  if (totals.vatEnabled) {
    drawTotalRow(`VAT (${totals.vatRate}%)`, formatGBP(totals.vatAmount));
  }

  if (template === 'classic') {
    tY += 1;
    doc.setFillColor(...BRAND_GREEN);
    doc.roundedRect(totalsX - 2, tY - 4.5, totalsW + 2, 9.5, 1.2, 1.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(255, 255, 255);
    doc.text('Grand Total', totalsX, tY + 1.7);
    doc.setFontSize(12);
    doc.text(formatGBP(totals.total), amountRightX, tY + 1.7, {
      align: 'right',
    });
    tY += 9.5;
  } else if (template === 'minimal') {
    doc.setDrawColor(...MONO_DARK);
    doc.setLineWidth(0.5);
    doc.line(totalsX, tY - 2, pageWidth - marginX, tY - 2);
    tY += 3;
    drawTotalRow('TOTAL', formatGBP(totals.total), {
      bold: true,
      size: 12,
      color: MONO_DARK,
      valColor: MONO_DARK,
      step: 5,
    });
    doc.line(totalsX, tY - 2, pageWidth - marginX, tY - 2);
    tY += 3.5;
  } else {
    doc.setDrawColor(24, 60, 48);
    doc.setLineWidth(0.3);
    doc.line(totalsX, tY - 2, pageWidth - marginX - 2, tY - 2);
    tY += 3;
    drawTotalRow('Grand Total', formatGBP(totals.total), {
      bold: true,
      size: 12,
      color: BRAND_GREEN,
      valColor: BRAND_GREEN,
      step: 6.5,
    });
  }

  drawTotalRow(
    `Amount Received (${invoice.paymentMethod})`,
    formatGBP(totals.amountReceived),
    {
      size: 8.5,
      step: 4.8,
    },
  );
  if (totals.balanceDuePence > 0) {
    drawTotalRow('Outstanding Balance', formatGBP(totals.balanceDue), {
      bold: true,
      size: 8.8,
      color: INK,
      valColor: INK,
      step: 4.8,
    });
  }
  if (totals.changePence > 0) {
    drawTotalRow('Cash Change Due', formatGBP(totals.change), {
      bold: true,
      size: 8.8,
      color: accent,
      valColor: accent,
      step: 4.8,
    });
  }

  cursorY = tY + 6;

  for (const [label, value] of [
    ['Notes', invoice.notes],
    ['Payment terms', invoice.paymentTerms],
  ]) {
    if (value) {
      paragraph(label, true);
      paragraph(value);
      cursorY += 3;
    }
  }
  if (invoice.showBankDetails && hasBankDetails(bank)) {
    paragraph('Bank details', true);
    paragraph(
      [
        bank.bankName,
        'Account holder: ' + bank.accountHolder,
        'Account number: ' + bank.accountNumber,
        'Sort code: ' + bank.sortCode,
        bank.paymentInstructions,
      ]
        .filter(Boolean)
        .join('\n'),
    );
    cursorY += 3;
  }
  if (invoice.includeSignature) {
    cursorY = ensureSpace(doc, cursorY, snapshot.thankYouMessage ? 38 : 28, 18, onPage);
    drawFittedImage(doc, sigImg, marginX, cursorY, 45, 15);
    cursorY += 18;
    paragraph('Authorised Signature', true);
    cursorY += 3;
  }
  // Keep the configurable closing message clear of the page counter.
  if (snapshot.thankYouMessage) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    const lines = doc.splitTextToSize(snapshot.thankYouMessage, contentWidth);
    const bottom = pageHeight - 20;
    const step = 4;
    const start = bottom - (lines.length - 1) * step;
    if (cursorY > start) {
      doc.addPage();
      onPage();
      cursorY = 18;
    }
    cursorY = Math.max(cursorY, start);
    for (const line of lines) {
      cursorY = ensureSpace(doc, cursorY, 0, 20, onPage);
      doc.text(line, pageWidth - marginX, cursorY, { align: 'right' });
      cursorY += step;
    }
  }
  const pages = doc.getNumberOfPages();
  for (let n = 1; n <= pages; n++) {
    doc.setPage(n);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(n + ' / ' + pages, pageWidth - marginX, pageHeight - 12, {
      align: 'right',
    });
  }
  return doc;
}

export async function downloadInvoicePdf(invoice, settings = null) {
  const doc = await generateInvoicePdfDocument(invoice, settings);
  const filename = getInvoicePdfFilename(invoice.invoiceNumber);
  doc.save(filename);
  return { filename };
}

export async function shareOrDownloadInvoicePdf(invoice, settings = null) {
  const doc = await generateInvoicePdfDocument(invoice, settings);
  const filename = getInvoicePdfFilename(invoice.invoiceNumber);
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  if (
    typeof navigator !== 'undefined' &&
    (!navigator.userActivation || navigator.userActivation.isActive) &&
    typeof navigator.canShare === 'function' &&
    supportsFile(file) &&
    typeof navigator.share === 'function'
  ) {
    try {
      await navigator.share({
        title:
          `${invoice.documentType || 'Invoice'} ${invoice.invoiceNumber || ''}`.trim(),
        text: `${invoice.documentType || 'Invoice'} from ${
          invoice.businessSnapshot?.companyInformation?.businessName || 'Raja Enterprises'
        }`,
        files: [file],
      });
      return { method: 'shared', filename };
    } catch (err) {
      // User cancelled share sheet — do not force fallback download on AbortError
      if (err?.name === 'AbortError') {
        return { method: 'cancelled', filename };
      }
    }
  }

  doc.save(filename);
  return { method: 'downloaded', filename };
}

function supportsFile(file) {
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}
