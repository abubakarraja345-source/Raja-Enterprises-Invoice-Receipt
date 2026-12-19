import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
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
const BRAND_TINT = [238, 243, 241];
const INK = [34, 34, 34];
const MUTED = [92, 99, 96];
const BORDER = [220, 225, 222];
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

function getImageFormat(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return 'PNG';
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return 'JPEG';
  }
  return 'PNG';
}

function loadImageDimensions(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
    img.onerror = () => resolve({ w: 1, h: 1 });
    img.src = dataUrl;
  });
}

async function prepareImageForPdf(dataUrl) {
  if (!dataUrl) return null;
  if (dataUrl.startsWith('data:image/png') || dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    const dims = await loadImageDimensions(dataUrl);
    return { dataUrl, format: getImageFormat(dataUrl), ...dims };
  }
  // Rasterize SVG or WebP data URLs to PNG via canvas
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 240;
      const h = img.naturalHeight || 240;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve({ dataUrl: canvas.toDataURL('image/png'), format: 'PNG', w, h });
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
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
  const logoImg = await prepareImageForPdf(logoRaw);
  const sigImg =
    invoice.includeSignature && snapshot.signature
      ? await prepareImageForPdf(snapshot.signature)
      : null;

  const drawElegantBorder = () => {
    doc.setDrawColor(24, 60, 48);
    doc.setLineWidth(0.35);
    doc.rect(9, 9, pageWidth - 18, pageHeight - 18);
  };

  let cursorY = 14;

  // ========== TEMPLATE HEADER ==========
  if (template === 'classic') {
    doc.setFillColor(...BRAND_GREEN);
    doc.rect(0, 0, pageWidth, 4, 'F');
    cursorY = 14;

    if (logoImg) {
      drawFittedImage(doc, logoImg, marginX, cursorY, 17, 17);
    }
    const textX = marginX + 21;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...BRAND_GREEN);
    doc.text(company.businessName || 'Raja Enterprises', textX, cursorY + 5);

    let leftY = cursorY + 9.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    if (company.proprietorName) {
      doc.text(`Proprietor: ${company.proprietorName}`, textX, leftY);
      leftY += 4;
    }
    addressLines.forEach((line) => {
      doc.text(line, textX, leftY);
      leftY += 3.8;
    });
    if (company.phone) {
      doc.text(`Tel: ${company.phone}`, textX, leftY);
      leftY += 3.8;
    }
    if (company.email) {
      doc.text(company.email, textX, leftY);
      leftY += 3.8;
    }
    if (company.companyNumber) {
      doc.text(`Company Reg: ${company.companyNumber}`, textX, leftY);
      leftY += 3.8;
    }
    if (company.vatNumber) {
      doc.text(`VAT Reg: ${company.vatNumber}`, textX, leftY);
      leftY += 3.8;
    }

    // Right side heading & meta
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(...BRAND_GREEN);
    doc.text(heading, pageWidth - marginX, cursorY + 7, { align: 'right' });

    let rightY = cursorY + 14;
    const metaRows = [
      ['Reference No.', invoice.invoiceNumber || '—'],
      ['Issue Date', formatDateDisplayUK(invoice.issueDate) || '—'],
    ];
    if (invoice.dueDate) metaRows.push(['Due Date', formatDateDisplayUK(invoice.dueDate)]);
    metaRows.push(['Status', totals.paymentStatus]);

    metaRows.forEach(([label, value], i) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...MUTED);
      doc.text(label, pageWidth - marginX - 30, rightY, { align: 'right' });
      doc.setFont('helvetica', i === 0 || i === metaRows.length - 1 ? 'bold' : 'normal');
      doc.setTextColor(...(i === metaRows.length - 1 ? BRAND_GREEN : INK));
      doc.text(String(value), pageWidth - marginX, rightY, { align: 'right' });
      rightY += 4.5;
    });

    cursorY = Math.max(leftY, rightY) + 4;
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.35);
    doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
    cursorY += 7;

    // Bill To + Balance Box
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...BRAND_GREEN);
    doc.text(
      invoice.documentType === 'Receipt' ? 'RECEIVED FROM' : 'BILL TO',
      marginX,
      cursorY
    );
    let billY = cursorY + 5;
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    doc.text(customer.name || 'Customer Name', marginX, billY);
    billY += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    customerAddressLines.forEach((line) => {
      doc.text(line, marginX, billY);
      billY += 4;
    });
    if (customer.phone) {
      doc.text(`Tel: ${customer.phone}`, marginX, billY);
      billY += 4;
    }
    if (customer.email) {
      doc.text(customer.email, marginX, billY);
      billY += 4;
    }

    // Summary box on right
    const boxW = 64;
    const boxX = pageWidth - marginX - boxW;
    doc.setFillColor(244, 246, 245);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(boxX, cursorY - 2, boxW, 20, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(totals.paymentStatus === 'Paid' ? 'TOTAL PAID' : 'BALANCE DUE', boxX + 4, cursorY + 3.5);
    doc.setFontSize(14);
    doc.setTextColor(...BRAND_GREEN);
    doc.text(
      totals.paymentStatus === 'Paid' ? formatGBP(totals.total) : formatGBP(totals.balanceDue),
      boxX + 4,
      cursorY + 10.5
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(`Method: ${invoice.paymentMethod}`, boxX + 4, cursorY + 15.2);

    cursorY = Math.max(billY, cursorY + 23) + 4;
  } else if (template === 'minimal') {
    cursorY = 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(28);
    doc.setTextColor(...MONO_DARK);
    doc.text(heading, marginX, cursorY + 9);

    doc.setFont('courier', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(70, 70, 70);
    doc.text(`#${invoice.invoiceNumber || '—'}`, marginX, cursorY + 15);

    if (logoImg) {
      drawFittedImage(doc, logoImg, pageWidth - marginX - 13, cursorY - 1, 13, 13);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...MONO_DARK);
    doc.text(company.businessName || 'Raja Enterprises', pageWidth - marginX, cursorY + 16, {
      align: 'right',
    });
    if (company.proprietorName) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(90, 90, 90);
      doc.text(company.proprietorName, pageWidth - marginX, cursorY + 20, { align: 'right' });
    }

    cursorY += 25;
    doc.setDrawColor(...MONO_DARK);
    doc.setLineWidth(0.7);
    doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
    cursorY += 7;

    // 3-column metadata strip
    const colW = contentWidth / 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(102, 102, 102);
    doc.text('FROM', marginX, cursorY);
    doc.text(
      invoice.documentType === 'Receipt' ? 'RECEIVED FROM' : 'BILLED TO',
      marginX + colW,
      cursorY
    );
    doc.text('ISSUE DATE', pageWidth - marginX, cursorY, { align: 'right' });

    let c1Y = cursorY + 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(...INK);
    addressLines.forEach((line) => {
      doc.text(line, marginX, c1Y);
      c1Y += 3.8;
    });
    if (company.phone) {
      doc.text(company.phone, marginX, c1Y);
      c1Y += 3.8;
    }
    if (company.email) {
      doc.text(company.email, marginX, c1Y);
      c1Y += 3.8;
    }
    if (company.companyNumber) {
      doc.text(`Reg: ${company.companyNumber}`, marginX, c1Y);
      c1Y += 3.8;
    }
    if (company.vatNumber) {
      doc.text(`VAT: ${company.vatNumber}`, marginX, c1Y);
      c1Y += 3.8;
    }

    let c2Y = cursorY + 4.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(customer.name || 'Customer Name', marginX + colW, c2Y);
    c2Y += 4.3;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(60, 60, 60);
    customerAddressLines.forEach((line) => {
      doc.text(line, marginX + colW, c2Y);
      c2Y += 3.8;
    });
    if (customer.phone) {
      doc.text(customer.phone, marginX + colW, c2Y);
      c2Y += 3.8;
    }
    if (customer.email) {
      doc.text(customer.email, marginX + colW, c2Y);
      c2Y += 3.8;
    }

    let c3Y = cursorY + 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...MONO_DARK);
    doc.text(formatDateDisplayUK(invoice.issueDate) || '—', pageWidth - marginX, c3Y, {
      align: 'right',
    });
    c3Y += 6;
    if (invoice.dueDate) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(102, 102, 102);
      doc.text('DUE DATE', pageWidth - marginX, c3Y, { align: 'right' });
      c3Y += 4.2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...MONO_DARK);
      doc.text(formatDateDisplayUK(invoice.dueDate), pageWidth - marginX, c3Y, {
        align: 'right',
      });
      c3Y += 6;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(102, 102, 102);
    doc.text('PAYMENT STATUS', pageWidth - marginX, c3Y, { align: 'right' });
    c3Y += 4.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...MONO_DARK);
    doc.text(`${totals.paymentStatus} · ${invoice.paymentMethod}`, pageWidth - marginX, c3Y, {
      align: 'right',
    });
    c3Y += 4;

    cursorY = Math.max(c1Y, c2Y, c3Y) + 4;
    doc.setDrawColor(225, 225, 225);
    doc.setLineWidth(0.3);
    doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
    cursorY += 7;
  } else {
    // Elegant Business
    drawElegantBorder();
    doc.setFillColor(...BRAND_TINT);
    doc.rect(9.2, 9.2, pageWidth - 18.4, 30, 'F');
    doc.setDrawColor(24, 60, 48);
    doc.setLineWidth(0.25);
    doc.line(9.2, 39.2, pageWidth - 9.2, 39.2);

    if (logoImg) {
      drawFittedImage(doc, logoImg, marginX, 16, 15.5, 15.5);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...BRAND_GREEN);
    doc.text(company.businessName || 'Raja Enterprises', marginX + 19, 23);
    if (company.proprietorName) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(63, 77, 71);
      doc.text(company.proprietorName, marginX + 19, 28);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(19);
    doc.setTextColor(...BRAND_GREEN);
    doc.text(heading, pageWidth - marginX, 23, { align: 'right' });
    doc.setFont('courier', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(47, 59, 54);
    doc.text(invoice.invoiceNumber || '—', pageWidth - marginX, 28.5, { align: 'right' });

    cursorY = 47;

    const colW = contentWidth / 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...BRAND_GREEN);
    doc.text('BUSINESS ADDRESS', marginX, cursorY);
    doc.text(
      invoice.documentType === 'Receipt' ? 'RECEIVED FROM' : 'BILLED TO',
      marginX + colW,
      cursorY
    );

    let b1Y = cursorY + 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(69, 77, 73);
    addressLines.forEach((line) => {
      doc.text(line, marginX, b1Y);
      b1Y += 3.8;
    });
    if (company.phone) {
      doc.text(`Tel: ${company.phone}`, marginX, b1Y);
      b1Y += 3.8;
    }
    if (company.email) {
      doc.text(company.email, marginX, b1Y);
      b1Y += 3.8;
    }
    if (company.companyNumber) {
      doc.text(`Reg: ${company.companyNumber}`, marginX, b1Y);
      b1Y += 3.8;
    }
    if (company.vatNumber) {
      doc.text(`VAT: ${company.vatNumber}`, marginX, b1Y);
      b1Y += 3.8;
    }

    let b2Y = cursorY + 4.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...INK);
    doc.text(customer.name || 'Customer Name', marginX + colW, b2Y);
    b2Y += 4.3;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(69, 77, 73);
    customerAddressLines.forEach((line) => {
      doc.text(line, marginX + colW, b2Y);
      b2Y += 3.8;
    });
    if (customer.phone) {
      doc.text(`Tel: ${customer.phone}`, marginX + colW, b2Y);
      b2Y += 3.8;
    }
    if (customer.email) {
      doc.text(customer.email, marginX + colW, b2Y);
      b2Y += 3.8;
    }

    // Meta card right
    const metaX = marginX + colW * 2 + 2;
    const metaW = colW - 2;
    const metaBoxH = invoice.dueDate ? 24 : 20;
    doc.setFillColor(250, 251, 250);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(metaX, cursorY - 2.5, metaW, metaBoxH, 1.2, 1.2, 'FD');

    let mY = cursorY + 2.5;
    const metaPairs = [['Issue Date', formatDateDisplayUK(invoice.issueDate) || '—']];
    if (invoice.dueDate) metaPairs.push(['Due Date', formatDateDisplayUK(invoice.dueDate)]);
    metaPairs.push(['Method', invoice.paymentMethod || '—']);
    metaPairs.push(['Status', totals.paymentStatus]);

    metaPairs.forEach(([k, v], idx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(...MUTED);
      doc.text(k, metaX + 3, mY);
      doc.setFont('helvetica', idx === metaPairs.length - 1 ? 'bold' : 'normal');
      doc.setTextColor(...(idx === metaPairs.length - 1 ? BRAND_GREEN : INK));
      doc.text(String(v), metaX + metaW - 3, mY, { align: 'right' });
      mY += 4.5;
    });

    cursorY = Math.max(b1Y, b2Y, cursorY + metaBoxH) + 5;
  }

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

  autoTable(doc, {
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
      cellPadding: { top: 2.8, bottom: 2.8, left: 3, right: 3 },
    },
    bodyStyles: {
      fontSize: 8.8,
      textColor: INK,
      cellPadding: { top: 2.8, bottom: 2.8, left: 3, right: 3 },
      lineColor: [230, 234, 231],
      lineWidth: { bottom: 0.2 },
    },
    alternateRowStyles:
      template === 'classic' ? { fillColor: [250, 251, 250] } : undefined,
    columnStyles: {
      0: { cellWidth: contentWidth * 0.52, halign: 'left' },
      1: { cellWidth: contentWidth * 0.13, halign: 'right' },
      2: { cellWidth: contentWidth * 0.175, halign: 'right' },
      3: { cellWidth: contentWidth * 0.175, halign: 'right', fontStyle: 'bold' },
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

  cursorY = ensureSpace(doc, cursorY, 44, 24, onNewPage);

  const totalsW = contentWidth * 0.46;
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
    doc.text(value, pageWidth - marginX - (template === 'elegant' ? 2 : 0), tY, {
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
    doc.text('Grand Total', totalsX + 1.5, tY + 1.5);
    doc.setFontSize(12);
    doc.text(formatGBP(totals.total), pageWidth - marginX - 2.5, tY + 1.7, {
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

  drawTotalRow(`Amount Received (${invoice.paymentMethod})`, formatGBP(totals.amountReceived), {
    size: 8.5,
    step: 4.8,
  });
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

  // ========== NOTES & PAYMENT TERMS ==========
  if (invoice.notes?.trim()) {
    const noteLines = doc.splitTextToSize(invoice.notes.trim(), contentWidth);
    cursorY = ensureSpace(doc, cursorY, noteLines.length * 4 + 12, 22, onNewPage);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
    cursorY += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...accent);
    doc.text('Notes', marginX, cursorY);
    cursorY += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...MUTED);
    doc.text(noteLines, marginX, cursorY);
    cursorY += noteLines.length * 3.8 + 4;
  }

  if (invoice.paymentTerms?.trim()) {
    const termLines = doc.splitTextToSize(invoice.paymentTerms.trim(), contentWidth);
    cursorY = ensureSpace(doc, cursorY, termLines.length * 4 + 12, 22, onNewPage);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...accent);
    doc.text('Payment Terms', marginX, cursorY);
    cursorY += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...MUTED);
    doc.text(termLines, marginX, cursorY);
    cursorY += termLines.length * 3.8 + 5;
  }

  // ========== BANK DETAILS & SIGNATURE FOOTER ==========
  const showBank = invoice.showBankDetails !== false && hasBankDetails(bank);
  const showSignature = Boolean(invoice.includeSignature);
  const footerNeeded = (showBank || showSignature ? 34 : 0) + (snapshot.thankYouMessage ? 12 : 0);

  if (footerNeeded > 0) {
    // Place near bottom if on page with comfortable space, else break cleanly
    const targetFooterY = pageHeight - (template === 'elegant' ? 48 : 44);
    if (cursorY < targetFooterY) {
      cursorY = targetFooterY;
    } else {
      cursorY = ensureSpace(doc, cursorY, footerNeeded, 16, onNewPage);
    }

    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
    cursorY += 5.5;

    if (showBank) {
      let bankY = cursorY;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...accent);
      doc.text('BANK PAYMENT DETAILS', marginX, bankY);
      bankY += 4.2;

      const bankEntries = [];
      if (bank.bankName) bankEntries.push(['Bank', bank.bankName]);
      if (bank.accountHolder) bankEntries.push(['Account Name', bank.accountHolder]);
      if (bank.sortCode) bankEntries.push(['Sort Code', bank.sortCode]);
      if (bank.accountNumber) bankEntries.push(['Account No.', bank.accountNumber]);
      bankEntries.push(['Reference', invoice.invoiceNumber || '—']);

      doc.setFontSize(8.1);
      bankEntries.forEach(([k, v]) => {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...MUTED);
        doc.text(k, marginX, bankY);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...INK);
        doc.text(String(v), marginX + 28, bankY);
        bankY += 3.8;
      });
      if (bank.paymentInstructions) {
        const instrLines = doc.splitTextToSize(bank.paymentInstructions, contentWidth * 0.62);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(...MUTED);
        doc.text(instrLines, marginX, bankY + 0.8);
      }
    }

    if (showSignature) {
      const sigW = 46;
      const sigX = pageWidth - marginX - sigW;
      if (sigImg) {
        drawFittedImage(doc, sigImg, sigX + 4, cursorY + 1, sigW - 8, 13);
      }
      doc.setDrawColor(...MUTED);
      doc.setLineWidth(0.3);
      doc.line(sigX, cursorY + 16, pageWidth - marginX, cursorY + 16);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(...MUTED);
      doc.text('Authorised Signature', sigX + sigW / 2, cursorY + 20, { align: 'center' });
      if (company.proprietorName) {
        doc.setFontSize(7.2);
        doc.text(company.proprietorName, sigX + sigW / 2, cursorY + 23.5, {
          align: 'center',
        });
      }
    }

    if (snapshot.thankYouMessage) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...(template === 'elegant' ? BRAND_GREEN : MUTED));
      doc.text(
        snapshot.thankYouMessage,
        pageWidth / 2,
        pageHeight - (template === 'elegant' ? 14 : 11),
        { align: 'center' }
      );
    }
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
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] }) &&
    typeof navigator.share === 'function'
  ) {
    try {
      await navigator.share({
        title: `${invoice.documentType || 'Invoice'} ${invoice.invoiceNumber || ''}`.trim(),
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
