import { useState } from 'react';
import { ApiError, apiFetch, apiFetchBlob, apiUploadFormData } from '../../api/client';
import { deleteResource, listResource, type NamedRow } from '../../api/crud';
import { DataTable } from '../../components/DataTable';
import { confirmDelete } from '../../components/confirmDelete';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { columnLabel } from '../../modules/catalog';

type ScoreRow = { student_id: string; grade: string; attend: boolean; name?: string };

export function ExamGradesPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const state = useAsyncData(() => listResource('/exams/exam-grades', { limit: 100 }), [reloadKey]);

  async function openDetail(testId: string) {
    setBusy(true);
    setMessage(null);
    try {
      const data = await apiFetch<Record<string, unknown>>(`/exams/exam-grades/${testId}`);
      setSelectedId(testId);
      const rawScores = (data.scores ?? data.students ?? data.grades ?? []) as Array<Record<string, unknown>>;
      if (Array.isArray(rawScores) && rawScores.length) {
        setScores(
          rawScores.map((row) => ({
            student_id: String(row.student_id ?? row.id ?? ''),
            name: row.student_name ? String(row.student_name) : undefined,
            grade: row.grade == null ? '' : String(row.grade),
            attend: row.attend === undefined ? true : Boolean(row.attend),
          })),
        );
      } else {
        setScores([]);
        setMessage('لا توجد درجات محفوظة بعد — أضف صفوفًا أو استورد Excel.');
      }
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر التحميل.');
    } finally {
      setBusy(false);
    }
  }

  async function saveScores() {
    if (!selectedId) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/exams/exam-grades/${selectedId}`, {
        method: 'PUT',
        body: {
          scores: scores
            .filter((s) => s.student_id)
            .map((s) => ({
              student_id: s.student_id,
              grade: s.grade === '' ? null : Number(s.grade),
              attend: s.attend,
            })),
        },
      });
      setMessage('تم حفظ الدرجات.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  async function importExcel(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      const body = new FormData();
      body.append('excel_file', file);
      await apiUploadFormData('/exams/exam-grades/import', body);
      setMessage('تم استيراد ملف Excel.');
      setFile(null);
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الاستيراد.');
    } finally {
      setBusy(false);
    }
  }

  async function downloadExcel(testId: string) {
    setBusy(true);
    try {
      const { blob, filename } = await apiFetchBlob(`/exams/exam-grades/${testId}/download`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename ?? `exam-${testId}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر التنزيل.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="درجات الامتحانات" subtitle="قائمة + استيراد Excel + تعديل درجات (Nest)" />
      <form className="inline-form panel" onSubmit={(e) => void importExcel(e)}>
        <label className="field grow">
          <span>استيراد Excel (xls/xlsx)</span>
          <input
            type="file"
            accept=".xls,.xlsx"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
        <button className="btn primary" type="submit" disabled={busy || !file}>
          استيراد
        </button>
      </form>
      {message ? <div className="alert info">{message}</div> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[]);
          return (
            <DataTable<NamedRow>
              rows={rows}
              rowKey={(row, i) => rowId(row as Record<string, unknown>, i)}
              columns={[
                ...keys.map((key) => ({
                  key,
                  header: columnLabel(key),
                  render: (r: NamedRow) => formatCell(r[key], key),
                })),
                {
                  key: 'actions',
                  header: 'إجراء',
                  render: (r) => {
                    const testId = String(r.id ?? r.test_id ?? '');
                    return (
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn ghost small"
                          disabled={busy || !testId}
                          onClick={() => void openDetail(testId)}
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          className="btn ghost small"
                          disabled={busy || !testId}
                          onClick={() => void downloadExcel(testId)}
                        >
                          تنزيل Excel
                        </button>
                        <button
                          type="button"
                          className="btn ghost small danger"
                          disabled={busy || !testId}
                          onClick={async () => {
                            if (!(await confirmDelete({ title: 'حذف درجات الامتحان', subject: `الامتحان رقم ${testId}` }))) return;
                            void deleteResource('/exams/exam-grades', testId).then(() => {
                              setMessage('تم الحذف');
                              setReloadKey((k) => k + 1);
                            });
                          }}
                        >
                          حذف
                        </button>
                      </div>
                    );
                  },
                },
              ]}
            />
          );
        }}
      </LoadGate>

      {selectedId ? (
        <div className="panel mt">
          <h2>درجات الامتحان #{selectedId}</h2>
          <div className="stack">
            {scores.map((row, index) => (
              <div
                key={`${row.student_id}-${index}`}
                className="pair-row"
                style={{ gridTemplateColumns: '1.2fr 1fr 0.6fr auto' }}
              >
                <input
                  value={row.student_id}
                  placeholder="student_id"
                  onChange={(e) =>
                    setScores((rows) =>
                      rows.map((r, i) => (i === index ? { ...r, student_id: e.target.value } : r)),
                    )
                  }
                />
                <input type="number" step="any"
                  min={0}
                  value={row.grade}
                  placeholder="الدرجة"
                  onChange={(e) =>
                    setScores((rows) =>
                      rows.map((r, i) => (i === index ? { ...r, grade: e.target.value } : r)),
                    )
                  }
                />
                <label className="check">
                  <input
                    type="checkbox"
                    checked={row.attend}
                    onChange={(e) =>
                      setScores((rows) =>
                        rows.map((r, i) => (i === index ? { ...r, attend: e.target.checked } : r)),
                      )
                    }
                  />
                  حضور
                </label>
                <button
                  type="button"
                  className="btn ghost small"
                  onClick={() => setScores((rows) => rows.filter((_, i) => i !== index))}
                >
                  حذف
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn ghost"
              onClick={() =>
                setScores((rows) => [...rows, { student_id: '', grade: '', attend: true }])
              }
            >
              + طالب
            </button>
            <div className="form-actions">
              <button type="button" className="btn primary" disabled={busy} onClick={() => void saveScores()}>
                حفظ الدرجات
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
