import {
  Injectable,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { existsSync } from 'fs';
import { resolve } from 'path';

// pdfkit exposes a CommonJS constructor; the package is pinned in package.json/lock.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const PDFDocument = require('pdfkit');
type PdfDocument = InstanceType<typeof PDFDocument>;

export const MAX_PDF_EXPORT_ROWS = 5_000;

export type PdfColumn = {
  key: string;
  label: string;
  weight?: number;
  align?: 'left' | 'center' | 'right';
};

export type PdfSection = {
  title?: string;
  columns: PdfColumn[];
  rows: Array<Record<string, unknown>>;
  totals?: Record<string, unknown>;
};

export type PdfDocumentInput = {
  title: string;
  subtitle?: string;
  metadata?: Record<string, unknown>;
  sections: PdfSection[];
  generatedAt?: Date;
};

const DEFAULT_FONT = '../../vendor/mpdf/mpdf/ttfonts/DejaVuSans.ttf';
const DEFAULT_BOLD_FONT = '../../vendor/mpdf/mpdf/ttfonts/DejaVuSans-Bold.ttf';
const PAGE_MARGIN = 34;
const FOOTER_HEIGHT = 24;
const CELL_PADDING = 4;
const HEADER_FILL = '#17365d';
const HEADER_TEXT = '#ffffff';
const ALT_ROW_FILL = '#f3f6fa';
const GRID_COLOR = '#cbd5e1';

@Injectable()
export class PdfDocumentService {
  async create(input: PdfDocumentInput): Promise<Buffer> {
    const totalRows = input.sections.reduce((sum, section) => sum + section.rows.length, 0);
    this.assertRowCount(totalRows);

    const regularFont = this.resolveFont('NEST_PDF_FONT_PATH', DEFAULT_FONT);
    const boldFont = this.resolveFont('NEST_PDF_BOLD_FONT_PATH', DEFAULT_BOLD_FONT);

    return new Promise<Buffer>((resolveBuffer, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        layout: 'landscape',
        margins: {
          top: PAGE_MARGIN,
          right: PAGE_MARGIN,
          bottom: PAGE_MARGIN + FOOTER_HEIGHT,
          left: PAGE_MARGIN,
        },
        bufferPages: true,
        autoFirstPage: true,
        info: {
          Title: this.clean(input.title, 200),
          Creator: 'Courses NestJS API',
          Producer: 'Courses NestJS API',
          CreationDate: input.generatedAt ?? new Date(),
        },
      });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
      doc.on('error', reject);
      doc.on('end', () => resolveBuffer(Buffer.concat(chunks)));

      doc.registerFont('Report', regularFont);
      doc.registerFont('ReportBold', boldFont);
      doc.font('ReportBold').fontSize(18).fillColor('#111827')
        .text(this.clean(input.title, 200), { align: 'center' });

      if (input.subtitle) {
        doc.moveDown(0.25).font('Report').fontSize(9).fillColor('#475569')
          .text(this.clean(input.subtitle, 300), { align: 'center' });
      }
      if (input.metadata && Object.keys(input.metadata).length > 0) {
        const metadata = Object.entries(input.metadata)
          .map(([key, value]) => `${this.clean(key, 60)}: ${this.clean(value, 120)}`)
          .join('   |   ');
        doc.moveDown(0.4).font('Report').fontSize(8).fillColor('#475569')
          .text(metadata, { align: 'center' });
      }
      doc.moveDown(0.8);

      for (const [index, section] of input.sections.entries()) {
        if (index > 0) doc.moveDown(0.8);
        this.drawSection(doc, section);
      }

      const generatedAt = input.generatedAt ?? new Date();
      const range = doc.bufferedPageRange();
      for (let index = range.start; index < range.start + range.count; index += 1) {
        doc.switchToPage(index);
        const footerY = this.contentBottom(doc) + 7;
        doc.font('Report').fontSize(7).fillColor('#64748b')
          .text(
            `Generated ${generatedAt.toISOString()}   |   Page ${index - range.start + 1} / ${range.count}`,
            PAGE_MARGIN,
            footerY,
            { width: doc.page.width - (PAGE_MARGIN * 2), align: 'center', lineBreak: false },
          );
      }
      doc.end();
    });
  }

  assertRowCount(totalRows: number): void {
    if (!Number.isSafeInteger(totalRows) || totalRows < 0 || totalRows > MAX_PDF_EXPORT_ROWS) {
      throw new PayloadTooLargeException(
        `PDF export is limited to ${MAX_PDF_EXPORT_ROWS} rows. Narrow the filters and retry.`,
      );
    }
  }

  private drawSection(doc: PdfDocument, section: PdfSection): void {
    if (section.columns.length === 0) return;
    if (section.title) {
      this.ensureSpace(doc, 28);
      doc.font('ReportBold').fontSize(12).fillColor('#111827')
        .text(this.clean(section.title, 160), { align: 'left' });
      doc.moveDown(0.35);
    }

    const tableX = doc.page.margins.left;
    const tableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const weights = section.columns.map((column) => Math.max(0.25, column.weight ?? 1));
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    const widths = weights.map((weight) => (tableWidth * weight) / totalWeight);

    const drawHeader = () => {
      const height = 25;
      this.ensureSpace(doc, height);
      const headerY = doc.y;
      let x = tableX;
      for (let index = 0; index < section.columns.length; index += 1) {
        const column = section.columns[index];
        const width = widths[index];
        doc.save().rect(x, headerY, width, height).fillAndStroke(HEADER_FILL, HEADER_FILL).restore();
        doc.font('ReportBold').fontSize(7.5).fillColor(HEADER_TEXT)
          .text(this.clean(column.label, 80), x + CELL_PADDING, headerY + 7, {
            width: width - (CELL_PADDING * 2),
            height: height - 10,
            align: column.align ?? 'center',
            ellipsis: true,
            lineBreak: false,
          });
        x += width;
      }
      doc.y = headerY + height;
    };

    drawHeader();
    if (section.rows.length === 0) {
      this.drawEmptyRow(doc, tableX, tableWidth);
    } else {
      for (const [rowIndex, row] of section.rows.entries()) {
        const values = section.columns.map((column) => this.clean(row[column.key], 500));
        const rowHeight = Math.min(58, Math.max(
          22,
          ...values.map((value, index) => doc.font('Report').fontSize(7.5).heightOfString(value, {
            width: widths[index] - (CELL_PADDING * 2),
            align: section.columns[index].align ?? this.textAlign(value),
          }) + (CELL_PADDING * 2)),
        ));
        if (doc.y + rowHeight > this.contentBottom(doc)) {
          doc.addPage();
          drawHeader();
        }

        const rowY = doc.y;
        let x = tableX;
        for (let index = 0; index < section.columns.length; index += 1) {
          const width = widths[index];
          if (rowIndex % 2 === 1) {
            doc.save().rect(x, rowY, width, rowHeight).fill(ALT_ROW_FILL).restore();
          }
          doc.save().rect(x, rowY, width, rowHeight).strokeColor(GRID_COLOR).lineWidth(0.45).stroke().restore();
          doc.font('Report').fontSize(7.5).fillColor('#111827')
            .text(values[index], x + CELL_PADDING, rowY + CELL_PADDING, {
              width: width - (CELL_PADDING * 2),
              height: rowHeight - (CELL_PADDING * 2),
              align: section.columns[index].align ?? this.textAlign(values[index]),
              ellipsis: true,
            });
          x += width;
        }
        doc.y = rowY + rowHeight;
      }
    }

    if (section.totals && Object.keys(section.totals).length > 0) {
      this.ensureSpace(doc, 24);
      const totals = Object.entries(section.totals)
        .map(([key, value]) => `${this.clean(key, 60)}: ${this.clean(value, 80)}`)
        .join('   |   ');
      doc.moveDown(0.35).font('ReportBold').fontSize(8).fillColor('#17365d')
        .text(totals, tableX, doc.y, { width: tableWidth, align: 'right' });
    }
  }

  private drawEmptyRow(doc: PdfDocument, x: number, width: number): void {
    const height = 25;
    const rowY = doc.y;
    doc.save().rect(x, rowY, width, height).strokeColor(GRID_COLOR).stroke().restore();
    doc.font('Report').fontSize(8).fillColor('#64748b')
      .text('No records found', x + CELL_PADDING, rowY + 7, {
        width: width - (CELL_PADDING * 2), align: 'center', lineBreak: false,
      });
    doc.y = rowY + height;
  }

  private ensureSpace(doc: PdfDocument, height: number): void {
    if (doc.y + height > this.contentBottom(doc)) doc.addPage();
  }

  private contentBottom(doc: PdfDocument): number {
    return doc.page.height - doc.page.margins.bottom - FOOTER_HEIGHT;
  }

  private textAlign(value: string): 'left' | 'right' {
    return /[\u0590-\u08ff]/u.test(value) ? 'right' : 'left';
  }

  private clean(value: unknown, maxLength: number): string {
    if (value === null || value === undefined || value === '') return '-';
    let text: string;
    if (typeof value === 'object') {
      try { text = JSON.stringify(value); } catch { text = String(value); }
    } else {
      text = String(value);
    }
    return text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu, '')
      .replace(/\s+/gu, ' ')
      .trim()
      .slice(0, maxLength) || '-';
  }

  private resolveFont(envKey: string, fallback: string): string {
    const configured = process.env[envKey]?.trim();
    const path = resolve(process.cwd(), configured || fallback);
    if (!existsSync(path)) {
      throw new ServiceUnavailableException(
        `PDF font unavailable. Configure ${envKey} with an absolute or apps/api-relative TTF path.`,
      );
    }
    return path;
  }
}
