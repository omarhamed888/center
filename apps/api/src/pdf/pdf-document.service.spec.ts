import { PayloadTooLargeException } from '@nestjs/common';
import { PdfDocumentService } from './pdf-document.service';

describe('PdfDocumentService', () => {
  const service = new PdfDocumentService();

  it('creates a real Unicode multi-page PDF', async () => {
    const rows = Array.from({ length: 80 }, (_, index) => ({
      student: `الطالب رقم ${index + 1}`,
      group: index % 2 === 0 ? 'المجموعة الأولى' : 'Group B',
      amount: (index + 1) * 10,
    }));
    const pdf = await service.create({
      title: 'تقرير تجريبي | Sample Report',
      metadata: { Scope: 'QA', Records: rows.length },
      generatedAt: new Date('2026-08-03T10:00:00.000Z'),
      sections: [{
        columns: [
          { key: 'student', label: 'Student | الطالب', weight: 2 },
          { key: 'group', label: 'Group | المجموعة', weight: 2 },
          { key: 'amount', label: 'Amount', align: 'right' },
        ],
        rows,
        totals: { Records: rows.length, Amount: 32400 },
      }],
    });

    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(20_000);
    expect(pdf.subarray(pdf.length - 32).toString('ascii')).toContain('%%EOF');
  });

  it('rejects exports above the bounded row limit', async () => {
    await expect(service.create({
      title: 'Too large',
      sections: [{
        columns: [{ key: 'id', label: 'ID' }],
        rows: Array.from({ length: 5_001 }, (_, id) => ({ id })),
      }],
    })).rejects.toBeInstanceOf(PayloadTooLargeException);
  });

  it('fails clearly when a configured font is unavailable', async () => {
    const original = process.env.NEST_PDF_FONT_PATH;
    process.env.NEST_PDF_FONT_PATH = 'missing-font-for-test.ttf';
    try {
      await expect(service.create({
        title: 'Missing font',
        sections: [{ columns: [{ key: 'id', label: 'ID' }], rows: [] }],
      })).rejects.toThrow('NEST_PDF_FONT_PATH');
    } finally {
      if (original === undefined) delete process.env.NEST_PDF_FONT_PATH;
      else process.env.NEST_PDF_FONT_PATH = original;
    }
  });
});
