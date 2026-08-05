import { buildStudentsXlsxFixture, parseStudentsXlsx } from './students-xlsx';

describe('students-xlsx', () => {
  it('parses a StudentImport-shaped workbook', async () => {
    const buffer = await buildStudentsXlsxFixture([
      {
        code: 'STU001',
        name: 'Test Student',
        type_id: '1',
        phone: '01012345678',
        whatsapp: '01012345678',
        payment_status_id: '1',
        role_id: '4',
        group_ids: ['10', '11'],
        email: 'student@example.com',
      },
    ]);
    const parsed = await parseStudentsXlsx(buffer);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]).toMatchObject({
      code: 'STU001',
      name: 'Test Student',
      type_id: '1',
      phone: '01012345678',
      role_id: '4',
      group_ids: ['10', '11'],
      email: 'student@example.com',
    });
  });

  it('rejects missing required headers', async () => {
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Bad');
    sheet.addRow(['name', 'phone']);
    sheet.addRow(['A', '01012345678']);
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const parsed = await parseStudentsXlsx(buffer);
    expect(parsed.rows).toEqual([]);
    expect(parsed.errors[0]?.error).toMatch(/Missing required column/);
  });
});
