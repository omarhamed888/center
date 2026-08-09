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
const PAGE_MARGIN = 36;
const FOOTER_HEIGHT = 28;
const CELL_PADDING = 6;
const BRAND = '#176B57';
const BRAND_DARK = '#102F2A';
const ACCENT = '#D4A94F';
const HEADER_FILL = BRAND;
const HEADER_TEXT = '#ffffff';
const ALT_ROW_FILL = '#F4F8F6';
const GRID_COLOR = '#D9E4E0';
const MUTED = '#60716C';

const ARABIC_LABELS: Record<string, string> = {
  'academic year': 'العام الدراسي',
  'academic year id': 'العام الدراسي',
  academic_year_id: 'العام الدراسي',
  actor: 'المستخدم',
  active: 'الحالة',
  after: 'بعد التعديل',
  amount: 'المبلغ المستحق',
  attendance: 'الحضور',
  before: 'قبل التعديل',
  behavior: 'السلوك',
  bonus: 'الحافز',
  category: 'التصنيف',
  classroom: 'القاعة',
  code: 'الكود',
  count: 'عدد السجلات',
  date: 'التاريخ',
  discount: 'الخصم',
  event: 'العملية',
  exam: 'الامتحان',
  final: 'الدرجة النهائية',
  from: 'من',
  from_date: 'من تاريخ',
  group: 'المجموعة',
  'group id': 'المجموعة',
  group_id: 'المجموعة',
  grade: 'الدرجة',
  homework: 'الواجب',
  id: 'المعرّف',
  month: 'شهر الفاتورة',
  name: 'الاسم',
  'new status': 'الحالة الجديدة',
  note: 'ملاحظة',
  'old status': 'الحالة السابقة',
  paid: 'المدفوع',
  'paid at': 'تاريخ الدفع',
  'payment date': 'تاريخ الدفع',
  'payment type': 'نوع الدفع',
  phone: 'رقم الهاتف',
  record: 'السجل',
  rating: 'التقييم',
  remain: 'المتبقي',
  scores: 'عدد الدرجات',
  session: 'الحصة',
  status: 'الحالة',
  'status id': 'حالة الدفع',
  student: 'الطالب',
  'student id': 'الطالب',
  study: 'المذاكرة',
  subject: 'المادة',
  'subject id': 'المادة',
  teacher: 'المدرس',
  'teacher id': 'المدرس',
  to_date: 'إلى تاريخ',
  to: 'إلى',
  total: 'الإجمالي',
  transaction: 'رقم المعاملة',
  type: 'النوع',
  value: 'القيمة',
  value_sum: 'إجمالي القيمة',
  year: 'العام الدراسي',
};

const ARABIC_TITLES: Record<string, string> = {
  'attendance and absence report': 'تقرير الحضور والغياب',
  'attendance and daily follow-up': 'الحضور والمتابعة اليومية',
  'attendance sheet': 'شيت الحضور والغياب',
  'center expenses report': 'تقرير مصروفات المركز',
  'daily follow-up report': 'تقرير المتابعة اليومية',
  'exam grades': 'درجات الامتحانات',
  'exam grades report': 'تقرير درجات الامتحانات',
  'exam grades sheet': 'شيت درجات الامتحانات',
  'expenses sheet': 'شيت المصروفات',
  'financial activity report': 'تقرير تتبع المعاملات المالية',
  'full student report': 'التقرير الشامل لمتابعة الطالب',
  'group transaction receipt': 'بيان معاملات المجموعة',
  'late dues sheet': 'شيت الاستحقاقات المتأخرة',
  'monthly student report': 'تقرير الطالب الشهري',
  'schedules report': 'تقرير الجداول الدراسية',
  'statistics report': 'تقرير الإحصائيات',
  'student in all groups': 'تقرير الطالب في كل المجموعات',
  'student codes sheet': 'شيت أكواد الطلاب',
  'student transaction receipt': 'بيان حساب الطالب',
  'students grades report': 'تقرير درجات الطلاب',
  'students payments report': 'تقرير مدفوعات الطلاب',
  'students report': 'تقرير الطلاب',
  'students sheet': 'شيت بيانات الطلاب',
  'students with groups': 'تقرير الطلاب داخل مجموعات',
  'students without groups': 'تقرير الطلاب بدون مجموعة',
  'teacher transaction receipt': 'بيان مستحقات المدرس',
  'teachers payments report': 'تقرير مدفوعات المدرسين',
  'teachers report': 'تقرير المدرسين',
};

@Injectable()
export class PdfDocumentService {
  async create(input: PdfDocumentInput): Promise<Buffer> {
    const totalRows = input.sections.reduce((sum, section) => sum + section.rows.length, 0);
    this.assertRowCount(totalRows);

    const regularFont = this.resolveFont('NEST_PDF_FONT_PATH', DEFAULT_FONT);
    const boldFont = this.resolveFont('NEST_PDF_BOLD_FONT_PATH', DEFAULT_BOLD_FONT);
    const widestSection = input.sections.reduce(
      (maximum, section) => Math.max(maximum, section.columns.length),
      0,
    );
    const layout = widestSection > 5 ? 'landscape' : 'portrait';
    const reportTitle = this.localizeTitle(input.title);

    return new Promise<Buffer>((resolveBuffer, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        layout,
        margins: {
          top: PAGE_MARGIN,
          right: PAGE_MARGIN,
          bottom: PAGE_MARGIN + FOOTER_HEIGHT,
          left: PAGE_MARGIN,
        },
        bufferPages: true,
        autoFirstPage: true,
        info: {
          Title: this.clean(reportTitle, 200),
          Creator: 'مجموعات التفوق',
          Producer: 'مجموعات التفوق',
          CreationDate: input.generatedAt ?? new Date(),
        },
      });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
      doc.on('error', reject);
      doc.on('end', () => resolveBuffer(Buffer.concat(chunks)));

      doc.registerFont('Report', regularFont);
      doc.registerFont('ReportBold', boldFont);
      this.drawReportHeader(doc, reportTitle, input.subtitle, input.metadata);

      for (const [index, section] of input.sections.entries()) {
        if (index > 0) doc.moveDown(0.8);
        this.drawSection(doc, section, reportTitle);
      }

      const generatedAt = input.generatedAt ?? new Date();
      const range = doc.bufferedPageRange();
      for (let index = range.start; index < range.start + range.count; index += 1) {
        doc.switchToPage(index);
        const footerY = doc.page.height - 31;
        doc.save().moveTo(PAGE_MARGIN, footerY - 7)
          .lineTo(doc.page.width - PAGE_MARGIN, footerY - 7)
          .strokeColor(GRID_COLOR).lineWidth(0.6).stroke().restore();
        doc.font('Report').fontSize(7.5).fillColor(MUTED)
          .text(
            `مجموعات التفوق   •   صفحة ${index - range.start + 1} من ${range.count}   •   إصدار ${this.formatDateTime(generatedAt)}`,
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

  private drawReportHeader(
    doc: PdfDocument,
    title: string,
    subtitle?: string,
    metadata?: Record<string, unknown>,
  ): void {
    const x = doc.page.margins.left;
    const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    doc.save().rect(0, 0, doc.page.width, 12).fill(BRAND).restore();
    doc.font('ReportBold').fontSize(9).fillColor(BRAND)
      .text('مجموعات التفوق', x, 27, { width, align: 'right', lineBreak: false });
    doc.font('ReportBold').fontSize(20).fillColor(BRAND_DARK)
      .text(this.clean(title, 200), x, 47, { width, align: 'right' });
    const titleBottom = doc.y;
    doc.save().rect(doc.page.width - x - 56, titleBottom + 5, 56, 3).fill(ACCENT).restore();
    doc.y = titleBottom + 15;

    if (subtitle) {
      doc.font('Report').fontSize(9).fillColor(MUTED)
        .text(this.clean(subtitle, 300), x, doc.y, { width, align: 'right' });
      doc.moveDown(0.45);
    }

    const entries = Object.entries(metadata ?? {})
      .filter(([key, value]) => !['page', 'per_page'].includes(key) && value != null && value !== '')
      .map(([key, value]) => `${this.localizeLabel(key)}: ${this.clean(value, 120)}`);
    if (entries.length > 0) {
      const text = entries.join('   •   ');
      doc.font('Report').fontSize(8.5);
      const textHeight = doc.heightOfString(text, { width: width - 24, align: 'right' });
      const boxHeight = Math.max(34, textHeight + 18);
      const y = doc.y;
      doc.save().roundedRect(x, y, width, boxHeight, 8).fill('#F0F6F3').restore();
      doc.fillColor(BRAND_DARK).text(text, x + 12, y + 9, {
        width: width - 24,
        align: 'right',
      });
      doc.y = y + boxHeight + 14;
    } else {
      doc.moveDown(0.4);
    }
  }

  private drawContinuationHeader(doc: PdfDocument, reportTitle: string): void {
    const x = doc.page.margins.left;
    const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    doc.save().rect(0, 0, doc.page.width, 7).fill(BRAND).restore();
    doc.font('ReportBold').fontSize(8.5).fillColor(BRAND_DARK)
      .text(`مجموعات التفوق  •  ${this.clean(reportTitle, 140)}`, x, 24, {
        width,
        align: 'right',
        lineBreak: false,
      });
    doc.save().moveTo(x, 42).lineTo(doc.page.width - x, 42)
      .strokeColor(GRID_COLOR).lineWidth(0.7).stroke().restore();
    doc.y = 52;
  }

  private drawSection(doc: PdfDocument, section: PdfSection, reportTitle: string): void {
    if (section.columns.length === 0) return;
    if (section.title) {
      this.ensureSpace(doc, 30, reportTitle);
      doc.font('ReportBold').fontSize(12).fillColor(BRAND_DARK)
        .text(this.clean(this.localizeTitle(section.title), 160), { align: 'right' });
      doc.moveDown(0.35);
    }

    const tableX = doc.page.margins.left;
    const tableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const weights = section.columns.map((column) => Math.max(0.25, column.weight ?? 1));
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    const widths = weights.map((weight) => (tableWidth * weight) / totalWeight);

    const drawHeader = () => {
      const height = 29;
      this.ensureSpace(doc, height, reportTitle);
      const headerY = doc.y;
      let x = tableX;
      for (let index = 0; index < section.columns.length; index += 1) {
        const column = section.columns[index];
        const width = widths[index];
        doc.save().rect(x, headerY, width, height).fillAndStroke(HEADER_FILL, HEADER_FILL).restore();
        doc.font('ReportBold').fontSize(8).fillColor(HEADER_TEXT)
          .text(this.clean(this.localizeLabel(column.label), 80), x + CELL_PADDING, headerY + 8, {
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
        const values = section.columns.map((column) => this.formatCellValue(column.key, row[column.key]));
        const rowHeight = Math.min(64, Math.max(
          26,
          ...values.map((value, index) => doc.font('Report').fontSize(8).heightOfString(value, {
            width: widths[index] - (CELL_PADDING * 2),
            align: section.columns[index].align ?? this.textAlign(value),
          }) + (CELL_PADDING * 2)),
        ));
        if (doc.y + rowHeight > this.contentBottom(doc)) {
          doc.addPage();
          this.drawContinuationHeader(doc, reportTitle);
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
          doc.font('Report').fontSize(8).fillColor(BRAND_DARK)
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
      this.ensureSpace(doc, 42, reportTitle);
      const totals = Object.entries(section.totals)
        .map(([key, value]) => `${this.localizeLabel(key)}: ${this.clean(value, 80)}`)
        .join('   •   ');
      const y = doc.y + 8;
      doc.save().roundedRect(tableX, y, tableWidth, 34, 7).fill('#EEF5F2').restore();
      doc.font('ReportBold').fontSize(8.5).fillColor(BRAND)
        .text(totals, tableX + 12, y + 10, { width: tableWidth - 24, align: 'right' });
      doc.y = y + 42;
    }
  }

  private drawEmptyRow(doc: PdfDocument, x: number, width: number): void {
    const height = 25;
    const rowY = doc.y;
    doc.save().rect(x, rowY, width, height).strokeColor(GRID_COLOR).stroke().restore();
    doc.font('Report').fontSize(8.5).fillColor(MUTED)
      .text('لا توجد سجلات مطابقة للبيانات المختارة', x + CELL_PADDING, rowY + 7, {
        width: width - (CELL_PADDING * 2), align: 'center', lineBreak: false,
      });
    doc.y = rowY + height;
  }

  private ensureSpace(doc: PdfDocument, height: number, reportTitle: string): void {
    if (doc.y + height > this.contentBottom(doc)) {
      doc.addPage();
      this.drawContinuationHeader(doc, reportTitle);
    }
  }

  private contentBottom(doc: PdfDocument): number {
    return doc.page.height - doc.page.margins.bottom;
  }

  private textAlign(value: string): 'left' | 'right' {
    return /[\u0590-\u08ff]/u.test(value) ? 'right' : 'left';
  }

  private clean(value: unknown, maxLength: number): string {
    if (value === null || value === undefined || value === '') return '-';
    let text: string;
    if (Array.isArray(value)) {
      text = value.map((item) => this.clean(item, 80)).join('، ');
    } else if (typeof value === 'object') {
      try {
        text = Object.entries(value as Record<string, unknown>)
          .map(([key, item]) => {
            const label = ARABIC_LABELS[key.toLowerCase()] ?? key.replaceAll('_', ' ');
            const rendered = item != null && typeof item === 'object'
              ? JSON.stringify(item)
              : String(item ?? '-');
            return `${label}: ${rendered}`;
          })
          .join(' • ');
      } catch { text = String(value); }
    } else {
      text = String(value);
    }
    return text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu, '')
      .replace(/\s+/gu, ' ')
      .trim()
      .slice(0, maxLength) || '-';
  }

  private localizeLabel(value: string): string {
    const clean = this.clean(value, 100);
    return ARABIC_LABELS[clean.toLowerCase()] ?? clean.replaceAll('_', ' ');
  }

  private localizeTitle(value: string): string {
    const clean = this.clean(value, 200);
    return ARABIC_TITLES[clean.toLowerCase()] ?? clean;
  }

  private formatCellValue(key: string, value: unknown): string {
    const normalized = String(value ?? '').toLowerCase();
    const dictionaries: Record<string, Record<string, string>> = {
      active: { '0': 'غير نشط', '1': 'نشط', false: 'غير نشط', true: 'نشط' },
      attendance_status: { absent: 'غائب', present: 'حاضر' },
      event: { created: 'إضافة', deleted: 'حذف', restored: 'استعادة', updated: 'تعديل' },
      payment_status_id: {
        '1': 'مطالب',
        '2': 'مخفّض',
        '3': 'معفى',
        '4': 'مدفوع',
        '5': 'حافز',
      },
      payment_type: {
        full_time: 'دوام كامل',
        part_time: 'دوام جزئي',
        salary: 'راتب',
        session: 'بالحصة',
      },
    };
    return this.clean(dictionaries[key]?.[normalized] ?? value, 500);
  }

  private formatDateTime(value: Date): string {
    return new Intl.DateTimeFormat('ar-EG', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Africa/Cairo',
    }).format(value);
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
