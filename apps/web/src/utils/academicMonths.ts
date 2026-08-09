/** Inclusive list of calendar months (YYYY-MM) between two YYYY-MM-DD dates. */
export function academicMonths(startDate: string, endDate: string): string[] {
  const start = parseYearMonth(startDate);
  const end = parseYearMonth(endDate);
  if (!start || !end) return [];
  if (start.y > end.y || (start.y === end.y && start.m > end.m)) return [];

  const months: string[] = [];
  let y = start.y;
  let m = start.m;
  while (y < end.y || (y === end.y && m <= end.m)) {
    months.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return months;
}

function parseYearMonth(date: string): { y: number; m: number } | null {
  const match = /^(\d{4})-(\d{2})/.exec(String(date).trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return null;
  return { y, m };
}
