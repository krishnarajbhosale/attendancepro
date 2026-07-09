import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Brand tokens (match frontend)
export const BRAND = {
  navy: '#1E2A5E',
  navyDark: '#141D42',
  red: '#D9232A',
  border: '#E3E6EF',
  rowAlt: '#F8F9FC',
  muted: '#6B7280',
  text: '#1A1F36',
  white: '#FFFFFF',
};

export const COMPANY = {
  name: 'Siddhivinayak Security Services Pvt Ltd',
  address: 'Security Guard Agency · Maharashtra, India',
  contact: 'For internal use only',
};

const LOGO_PATH = path.join(__dirname, '../assets/Logo1.png');
const MM = 2.834645669; // 1mm in PDF points
export const MARGIN = 15 * MM; // 15mm

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatINR(value) {
  const num = Number(value || 0);
  return `Rs.${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function createPdfDoc() {
  return new PDFDocument({
    size: 'A4',
    margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
    bufferPages: true,
    compress: false, // keep text selectable / searchable
    info: {
      Title: 'Attendance Pro Report',
      Author: COMPANY.name,
    },
  });
}

export function bufferFromDoc(doc) {
  return new Promise((resolve, reject) => {
    const buffers = [];
    doc.on('data', (c) => buffers.push(c));
    doc.on('end', () => resolve(Buffer.concat(buffers)));
    doc.on('error', reject);
  });
}

function drawWatermark(doc) {
  if (!fs.existsSync(LOGO_PATH)) return;
  const pageW = doc.page.width;
  const pageH = doc.page.height;
  const w = 220;
  const h = 220;
  doc.save();
  doc.opacity(0.05);
  // Approximate diagonal by placing centered
  doc.image(LOGO_PATH, (pageW - w) / 2, (pageH - h) / 2, {
    fit: [w, h],
    align: 'center',
    valign: 'center',
  });
  doc.restore();
}

/**
 * Draws the standard header band. Returns Y position below the rules.
 */
export function drawHeader(doc, { companyName } = {}) {
  const left = MARGIN;
  const right = doc.page.width - MARGIN;
  let y = MARGIN;

  if (fs.existsSync(LOGO_PATH)) {
    doc.image(LOGO_PATH, left, y, { height: 64, fit: [200, 64] });
  }

  const name = companyName || COMPANY.name;
  doc
    .fillColor(BRAND.navy)
    .font('Helvetica-Bold')
    .fontSize(11)
    .text(name, left + 210, y + 8, { width: right - left - 210, align: 'right' });

  doc
    .fillColor(BRAND.muted)
    .font('Helvetica')
    .fontSize(8)
    .text(COMPANY.address, left + 210, y + 26, { width: right - left - 210, align: 'right' });

  y += 72;

  // Navy rule + thin red rule
  doc.strokeColor(BRAND.navy).lineWidth(2).moveTo(left, y).lineTo(right, y).stroke();
  doc.strokeColor(BRAND.red).lineWidth(0.75).moveTo(left, y + 3).lineTo(right, y + 3).stroke();

  return y + 12;
}

/**
 * Title + two-column meta grid. Returns Y below the block.
 */
export function drawTitleBlock(doc, y, { title, period, generatedOn, filters = [] }) {
  const left = MARGIN;
  const right = doc.page.width - MARGIN;
  const width = right - left;

  doc
    .fillColor(BRAND.navy)
    .font('Helvetica-Bold')
    .fontSize(13)
    .text(title, left, y, { width, align: 'left' });

  y = doc.y + 6;

  const colW = width / 2;
  const meta = [
    ['Period', period],
    ['Generated on', generatedOn],
    ...filters,
  ];

  doc.font('Helvetica').fontSize(9);
  meta.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = left + col * colW;
    const yy = y + row * 14;
    doc.fillColor(BRAND.muted).text(`${label}:`, x, yy, { continued: true, width: colW });
    doc.fillColor(BRAND.text).text(` ${value || '—'}`);
  });

  const rows = Math.ceil(meta.length / 2);
  return y + rows * 14 + 10;
}

/**
 * Draw a simple table. columns: [{ key, label, width, align }]
 * rows: array of objects or arrays of cell strings
 */
export function drawTable(doc, startY, columns, rows, { showTotals = false, totalsRow = null } = {}) {
  const left = MARGIN;
  const rowH = 16;
  const headerH = 18;
  const pageBottom = doc.page.height - MARGIN - 30;
  let y = startY;

  const drawHeaderRow = () => {
    doc.rect(left, y, columns.reduce((s, c) => s + c.width, 0), headerH).fill(BRAND.navy);
    let x = left;
    doc.fillColor(BRAND.white).font('Helvetica-Bold').fontSize(8);
    columns.forEach((col) => {
      doc.text(col.label, x + 3, y + 5, {
        width: col.width - 6,
        align: col.align || 'left',
        lineBreak: false,
      });
      x += col.width;
    });
    y += headerH;
  };

  const ensureSpace = (needed) => {
    if (y + needed > pageBottom) {
      doc.addPage();
      y = drawHeader(doc) + 8;
      drawHeaderRow();
    }
  };

  drawHeaderRow();

  rows.forEach((row, idx) => {
    ensureSpace(rowH);
    const bg = idx % 2 === 1 ? BRAND.rowAlt : BRAND.white;
    const totalW = columns.reduce((s, c) => s + c.width, 0);
    doc.rect(left, y, totalW, rowH).fill(bg);

    // borders
    doc.strokeColor(BRAND.border).lineWidth(0.5);
    doc.rect(left, y, totalW, rowH).stroke();

    let x = left;
    doc.fillColor(BRAND.text).font('Helvetica').fontSize(8);
    columns.forEach((col) => {
      const val = Array.isArray(row) ? row[columns.indexOf(col)] : (row[col.key] ?? '');
      doc.text(String(val), x + 3, y + 4, {
        width: col.width - 6,
        align: col.align || 'left',
        lineBreak: false,
      });
      x += col.width;
    });
    y += rowH;
  });

  if (showTotals && totalsRow) {
    ensureSpace(rowH + 2);
    const totalW = columns.reduce((s, c) => s + c.width, 0);
    doc.strokeColor(BRAND.navy).lineWidth(1).moveTo(left, y).lineTo(left + totalW, y).stroke();
    doc.rect(left, y, totalW, rowH).fill(BRAND.rowAlt);
    let x = left;
    doc.fillColor(BRAND.navy).font('Helvetica-Bold').fontSize(8);
    columns.forEach((col) => {
      const val = Array.isArray(totalsRow) ? totalsRow[columns.indexOf(col)] : (totalsRow[col.key] ?? '');
      doc.text(String(val), x + 3, y + 4, {
        width: col.width - 6,
        align: col.align || 'left',
        lineBreak: false,
      });
      x += col.width;
    });
    y += rowH;
  }

  return y + 8;
}

/**
 * Finalize all pages with footer + page numbers + watermark on each.
 */
export function finalizePages(doc) {
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);

    // Watermark (re-draw; first page already has one from drawTable/header flow)
    drawWatermark(doc);

    const left = MARGIN;
    const right = doc.page.width - MARGIN;
    const y = doc.page.height - MARGIN + 4;
    const mid = (left + right) / 2;

    doc
      .font('Helvetica')
      .fontSize(7)
      .fillColor(BRAND.muted)
      .text('Attendance Pro — Powered by Siddhivinayak Security Services', left, y, {
        width: 200,
        align: 'left',
        lineBreak: false,
      });

    doc.text('For internal use only', mid - 60, y, {
      width: 120,
      align: 'center',
      lineBreak: false,
    });

    doc.text(`Page ${i + 1} of ${range.count}`, right - 80, y, {
      width: 80,
      align: 'right',
      lineBreak: false,
    });
  }
}
