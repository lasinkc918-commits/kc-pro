import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Spreadsheet, WorkspaceDocument } from '../types/workspace';
import { cellKey, colIndexToLetter, evaluateCellValue } from './formulaEngine';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilename(title: string, ext: string): string {
  const cleaned = title.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim().replace(/\s+/g, '_') || 'dayflow_export';
  return `${cleaned}.${ext}`;
}

export function exportDocumentToPdf(docItem: WorkspaceDocument) {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: docItem.pageSize === 'a4' ? 'a4' : 'letter',
  });

  const margin = docItem.margins === 'narrow' ? 36 : docItem.margins === 'wide' ? 90 : 60;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const maxWidth = pageWidth - margin * 2;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(20);
  pdf.text(docItem.title || 'Untitled Document', margin, margin + 12);

  const container = document.createElement('div');
  container.innerHTML = docItem.content;

  let cursorY = margin + 42;
  const pageHeight = pdf.internal.pageSize.getHeight();

  const ensureSpace = (needed: number) => {
    if (cursorY + needed > pageHeight - margin) {
      pdf.addPage();
      cursorY = margin;
    }
  };

  const blocks = Array.from(container.children);
  if (blocks.length === 0) {
    const plain = container.textContent?.trim() || '';
    if (plain) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11);
      const lines = pdf.splitTextToSize(plain, maxWidth);
      pdf.text(lines, margin, cursorY);
    }
  } else {
    for (const el of blocks) {
      const tag = el.tagName.toLowerCase();
      const text = (el.textContent || '').trim();
      if (!text && tag !== 'table') continue;

      if (tag === 'h1') {
        ensureSpace(28);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(17);
        const lines = pdf.splitTextToSize(text, maxWidth);
        pdf.text(lines, margin, cursorY);
        cursorY += lines.length * 22 + 8;
      } else if (tag === 'h2') {
        ensureSpace(24);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(14);
        const lines = pdf.splitTextToSize(text, maxWidth);
        pdf.text(lines, margin, cursorY);
        cursorY += lines.length * 18 + 6;
      } else if (tag === 'h3') {
        ensureSpace(20);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        const lines = pdf.splitTextToSize(text, maxWidth);
        pdf.text(lines, margin, cursorY);
        cursorY += lines.length * 16 + 5;
      } else if (tag === 'ul' || tag === 'ol') {
        const items = Array.from(el.querySelectorAll('li'));
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(11);
        items.forEach((li, idx) => {
          const prefix = tag === 'ol' ? `${idx + 1}. ` : '• ';
          const lines = pdf.splitTextToSize(prefix + (li.textContent || '').trim(), maxWidth - 16);
          ensureSpace(lines.length * 15 + 4);
          pdf.text(lines, margin + 12, cursorY);
          cursorY += lines.length * 15 + 4;
        });
        cursorY += 4;
      } else if (tag === 'table') {
        const rows = Array.from(el.querySelectorAll('tr')).map((tr) =>
          Array.from(tr.querySelectorAll('th,td')).map((td) => (td.textContent || '').trim())
        );
        if (rows.length > 0) {
          autoTable(pdf, {
            startY: cursorY,
            head: [rows[0]],
            body: rows.slice(1),
            margin: { left: margin, right: margin },
            styles: { fontSize: 10 },
          });
          const lastAutoTable = (pdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
          cursorY = (lastAutoTable?.finalY ?? cursorY + 40) + 14;
        }
      } else {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(11);
        const lines = pdf.splitTextToSize(text, maxWidth);
        ensureSpace(lines.length * 15 + 6);
        pdf.text(lines, margin, cursorY);
        cursorY += lines.length * 15 + 8;
      }
    }
  }

  pdf.save(safeFilename(docItem.title, 'pdf'));
}

export async function exportDocumentToDocx(docItem: WorkspaceDocument) {
  const container = document.createElement('div');
  container.innerHTML = docItem.content;

  const paragraphs: Paragraph[] = [
    new Paragraph({
      text: docItem.title || 'Untitled Document',
      heading: HeadingLevel.TITLE,
    }),
  ];

  const blocks = Array.from(container.children);
  if (blocks.length === 0) {
    const plain = container.textContent?.trim() || '';
    if (plain) {
      paragraphs.push(new Paragraph({ children: [new TextRun(plain)] }));
    }
  } else {
    for (const el of blocks) {
      const tag = el.tagName.toLowerCase();
      const text = (el.textContent || '').trim();
      if (!text) continue;
      if (tag === 'h1') {
        paragraphs.push(new Paragraph({ text, heading: HeadingLevel.HEADING_1 }));
      } else if (tag === 'h2') {
        paragraphs.push(new Paragraph({ text, heading: HeadingLevel.HEADING_2 }));
      } else if (tag === 'h3') {
        paragraphs.push(new Paragraph({ text, heading: HeadingLevel.HEADING_3 }));
      } else if (tag === 'ul' || tag === 'ol') {
        const items = Array.from(el.querySelectorAll('li'));
        items.forEach((li, idx) => {
          const itemText = (li.textContent || '').trim();
          paragraphs.push(
            new Paragraph({
              children: [new TextRun(tag === 'ol' ? `${idx + 1}. ${itemText}` : `• ${itemText}`)],
            })
          );
        });
      } else {
        paragraphs.push(new Paragraph({ children: [new TextRun(text)] }));
      }
    }
  }

  const wordDoc = new Document({
    sections: [{ children: paragraphs }],
  });

  const blob = await Packer.toBlob(wordDoc);
  triggerDownload(blob, safeFilename(docItem.title, 'docx'));
}

export function buildSpreadsheetMatrix(sheet: Spreadsheet): string[][] {
  let maxUsedRow = 0;
  let maxUsedCol = 0;
  for (let r = 0; r < sheet.rowCount; r++) {
    for (let c = 0; c < sheet.colCount; c++) {
      const val = sheet.cells[cellKey(r, c)]?.value ?? '';
      if (val.trim() !== '') {
        maxUsedRow = Math.max(maxUsedRow, r);
        maxUsedCol = Math.max(maxUsedCol, c);
      }
    }
  }
  const rows = Math.max(1, maxUsedRow + 1);
  const cols = Math.max(1, maxUsedCol + 1);
  const matrix: string[][] = [];
  for (let r = 0; r < rows; r++) {
    const rowArr: string[] = [];
    for (let c = 0; c < cols; c++) {
      rowArr.push(evaluateCellValue(cellKey(r, c), sheet.cells));
    }
    matrix.push(rowArr);
  }
  return matrix;
}

export function exportSpreadsheetToCsv(sheet: Spreadsheet) {
  const matrix = buildSpreadsheetMatrix(sheet);
  const csv = matrix
    .map((row) =>
      row
        .map((cell) => {
          const escaped = cell.replace(/"/g, '""');
          return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
        })
        .join(',')
    )
    .join('\n');
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), safeFilename(sheet.title, 'csv'));
}

export function exportSpreadsheetToXlsx(sheet: Spreadsheet) {
  const matrix = buildSpreadsheetMatrix(sheet);
  const ws = XLSX.utils.aoa_to_sheet(matrix);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, (sheet.title || 'Sheet1').slice(0, 31));
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  triggerDownload(
    new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    safeFilename(sheet.title, 'xlsx')
  );
}

export function exportSpreadsheetToPdf(sheet: Spreadsheet) {
  const matrix = buildSpreadsheetMatrix(sheet);
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'letter' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.text(sheet.title || 'Untitled Spreadsheet', 40, 42);

  const colCount = matrix[0]?.length || 1;
  const headers = Array.from({ length: colCount }, (_, i) => colIndexToLetter(i));

  autoTable(pdf, {
    startY: 58,
    head: [headers],
    body: matrix,
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
    margin: { left: 40, right: 40 },
  });

  pdf.save(safeFilename(sheet.title, 'pdf'));
}

export function downloadJsonBackup(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  triggerDownload(blob, filename);
}
