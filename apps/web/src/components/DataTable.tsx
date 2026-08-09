import type { ReactNode } from 'react';

type Column<T> = {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
};

type Props<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  empty?: string;
};

export function DataTable<T>({ columns, rows, rowKey, empty = 'لا توجد بيانات.' }: Props<T>) {
  if (rows.length === 0) {
    return <div className="empty">{empty}</div>;
  }

  return (
    <div className="data-table">
      <p className="table-scroll-hint">مرّر أفقياً لعرض كل الأعمدة</p>
      <div className="table-wrap" role="region" aria-label="جدول بيانات" tabIndex={0}>
        <table className="table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key} scope="col">
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={rowKey(row, index)}>
                {columns.map((col) => (
                  <td key={col.key}>{col.render(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
