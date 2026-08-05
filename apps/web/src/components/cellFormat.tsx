import type { ReactNode } from 'react';

export function formatCell(value: unknown): ReactNode {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') {
    return (
      <span className={value ? 'badge ok' : 'badge off'}>{value ? 'نعم' : 'لا'}</span>
    );
  }
  if (typeof value === 'object') {
    try {
      return <code className="cell-code">{JSON.stringify(value)}</code>;
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export function pickColumns(rows: Record<string, unknown>[], preferred?: string[]): string[] {
  if (preferred?.length) {
    const available = new Set(rows.flatMap((row) => Object.keys(row)));
    const fromPreferred = preferred.filter((key) => available.has(key) || rows.length === 0);
    if (fromPreferred.length) return fromPreferred;
  }
  const keys = new Set<string>();
  for (const row of rows.slice(0, 20)) {
    for (const key of Object.keys(row)) keys.add(key);
  }
  const ordered = [...keys];
  const priority = ['id', 'name', 'code', 'active', 'locale'];
  ordered.sort((a, b) => {
    const ai = priority.indexOf(a);
    const bi = priority.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
  return ordered.slice(0, 10);
}

export function rowId(row: Record<string, unknown>, fallbackIndex: number): string {
  const id = row.id ?? row.testId ?? row.test_id;
  if (id !== undefined && id !== null) return String(id);
  const compound = [row.group_id, row.student_id, row.subject_id, row.academic_year_id]
    .filter((v) => v !== undefined && v !== null)
    .map(String);
  if (compound.length >= 2) return compound.join(':');
  return `row-${fallbackIndex}`;
}
