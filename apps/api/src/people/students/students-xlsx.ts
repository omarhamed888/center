import * as ExcelJS from 'exceljs';

export type StudentImportRow = {
  row: number;
  code: string | null;
  name: string;
  type_id: string;
  email: string | null;
  phone: string;
  whatsapp: string;
  national_id: string | null;
  image: string | null;
  address: string | null;
  notes: string | null;
  payment_status_id: string;
  role_id: string;
  group_ids: string[];
};

export type StudentImportParseError = {
  row: number;
  error: string;
};

const REQUIRED_HEADERS = [
  'name',
  'phone',
  'whatsapp',
  'type_id',
  'role_id',
  'payment_status_id',
] as const;

const egyptianMobile = /^01\d{9}$/;

/**
 * Parse StudentImport-shaped xlsx (Maatwebsite WithHeadingRow).
 * Columns mirror PHP App\Imports\StudentImport.
 */
export async function parseStudentsXlsx(buffer: Buffer): Promise<{
  rows: StudentImportRow[];
  errors: StudentImportParseError[];
}> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as never);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return { rows: [], errors: [{ row: 1, error: 'Worksheet is missing.' }] };
  }

  const headerRow = sheet.getRow(1);
  const headerMap = new Map<string, number>();
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const key = normalizeHeader(cellValueToString(cell.value));
    if (key) headerMap.set(key, colNumber);
  });

  for (const required of REQUIRED_HEADERS) {
    if (!headerMap.has(required)) {
      return {
        rows: [],
        errors: [{ row: 1, error: `Missing required column: ${required}.` }],
      };
    }
  }

  const rows: StudentImportRow[] = [];
  const errors: StudentImportParseError[] = [];

  sheet.eachRow({ includeEmpty: false }, (excelRow, rowNumber) => {
    if (rowNumber === 1) return;

    const name = cellValueToString(excelRow.getCell(headerMap.get('name')!).value).trim();
    const phone = cellValueToString(excelRow.getCell(headerMap.get('phone')!).value).trim();
    const whatsapp = cellValueToString(excelRow.getCell(headerMap.get('whatsapp')!).value).trim();
    const typeId = cellValueToString(excelRow.getCell(headerMap.get('type_id')!).value).trim();
    const roleId = cellValueToString(excelRow.getCell(headerMap.get('role_id')!).value).trim();
    const paymentStatusId = cellValueToString(
      excelRow.getCell(headerMap.get('payment_status_id')!).value,
    ).trim();

    const codeRaw = headerMap.has('code')
      ? cellValueToString(excelRow.getCell(headerMap.get('code')!).value).trim()
      : '';
    const emailRaw = headerMap.has('email')
      ? cellValueToString(excelRow.getCell(headerMap.get('email')!).value).trim()
      : '';
    const nationalIdRaw = headerMap.has('national_id')
      ? cellValueToString(excelRow.getCell(headerMap.get('national_id')!).value).trim()
      : '';
    const imageRaw = headerMap.has('image')
      ? cellValueToString(excelRow.getCell(headerMap.get('image')!).value).trim()
      : '';
    const addressRaw = headerMap.has('address')
      ? cellValueToString(excelRow.getCell(headerMap.get('address')!).value).trim()
      : '';
    const notesRaw = headerMap.has('notes')
      ? cellValueToString(excelRow.getCell(headerMap.get('notes')!).value).trim()
      : '';
    const groupIdRaw = headerMap.has('group_id')
      ? cellValueToString(excelRow.getCell(headerMap.get('group_id')!).value).trim()
      : '';

    if (!name) {
      errors.push({ row: rowNumber, error: 'name is required.' });
      return;
    }
    if (!egyptianMobile.test(phone)) {
      errors.push({ row: rowNumber, error: 'phone is invalid.' });
      return;
    }
    if (!egyptianMobile.test(whatsapp)) {
      errors.push({ row: rowNumber, error: 'whatsapp is invalid.' });
      return;
    }
    if (!/^[1-9][0-9]*$/.test(typeId)) {
      errors.push({ row: rowNumber, error: 'type_id is invalid.' });
      return;
    }
    if (!/^[1-9][0-9]*$/.test(roleId)) {
      errors.push({ row: rowNumber, error: 'role_id is invalid.' });
      return;
    }
    if (!['1', '2', '3'].includes(paymentStatusId)) {
      errors.push({ row: rowNumber, error: 'payment_status_id is invalid.' });
      return;
    }
    if (nationalIdRaw && !/^\d{14}$/.test(nationalIdRaw)) {
      errors.push({ row: rowNumber, error: 'national_id is invalid.' });
      return;
    }
    if (emailRaw && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
      errors.push({ row: rowNumber, error: 'email is invalid.' });
      return;
    }

    let groupIds: string[] = [];
    if (groupIdRaw) {
      const cleaned = groupIdRaw.replace(/\s+/g, '');
      if (!/^(\d+,)*\d+$/.test(cleaned)) {
        errors.push({ row: rowNumber, error: 'group_id is invalid.' });
        return;
      }
      groupIds = [...new Set(cleaned.split(',').filter(Boolean))];
    }

    rows.push({
      row: rowNumber,
      code: codeRaw || null,
      name,
      type_id: typeId,
      email: emailRaw || null,
      phone,
      whatsapp,
      national_id: nationalIdRaw || null,
      image: imageRaw || null,
      address: addressRaw || null,
      notes: notesRaw || null,
      payment_status_id: paymentStatusId,
      role_id: roleId,
      group_ids: groupIds,
    });
  });

  return { rows, errors };
}

/** Minimal fixture workbook for unit/smoke tests. */
export async function buildStudentsXlsxFixture(
  rows: Array<Partial<StudentImportRow> & { name: string; phone: string; whatsapp: string }>,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Students');
  sheet.addRow([
    'code',
    'name',
    'type_id',
    'email',
    'phone',
    'whatsapp',
    'national_id',
    'image',
    'address',
    'notes',
    'payment_status_id',
    'role_id',
    'group_id',
  ]);
  for (const row of rows) {
    sheet.addRow([
      row.code ?? '',
      row.name,
      row.type_id ?? '1',
      row.email ?? '',
      row.phone,
      row.whatsapp,
      row.national_id ?? '',
      row.image ?? '',
      row.address ?? '',
      row.notes ?? '',
      row.payment_status_id ?? '1',
      row.role_id ?? '4',
      (row.group_ids ?? []).join(','),
    ]);
  }
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '_');
}

function cellValueToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (typeof value === 'object' && 'text' in value && typeof value.text === 'string') {
    return value.text;
  }
  if (typeof value === 'object' && 'result' in value) {
    const result = value.result;
    if (result === null || result === undefined) return '';
    return String(result);
  }
  return String(value);
}
