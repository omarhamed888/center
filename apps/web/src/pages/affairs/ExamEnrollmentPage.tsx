import { useState } from 'react';
import { ApiError, apiFetch, apiFetchBlob, apiUploadFormData } from '../../api/client';
import { createResource, deleteResource, listResource, type NamedRow } from '../../api/crud';
import { DataTable } from '../../components/DataTable';
import { confirmDelete } from '../../components/confirmDelete';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';
import { columnLabel } from '../../modules/catalog';
import { exclusiveOptions } from '../../utils/exclusiveOptions';

export function ExamEnrollmentPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { options } = useOptions(['groups', 'subjects', 'gradeSettings']);
  const [form, setForm] = useState({
    name: '',
    test_date: new Date().toISOString().slice(0, 10),
    group_id: '',
    subject_id: '',
    final_grade: '100',
    grading_type: 'percentage',
  });
  const [bands, setBands] = useState([{ grade_settings_id: '', min_value: '0', max_value: '100' }]);
  const state = useAsyncData(() => listResource('/exams/exam-enrollments', { limit: 100 }), [reloadKey]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await createResource('/exams/exam-enrollments', {
        ...form,
        final_grade: Number(form.final_grade),
        grades: bands.map((b) => ({
          grade_settings_id: b.grade_settings_id,
          min_value: Number(b.min_value),
          max_value: Number(b.max_value),
        })),
      });
      setMessage('تم تسجيل الامتحان.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  async function uploadFile(id: string, file: File) {
    setBusy(true);
    setMessage(null);
    try {
      const body = new FormData();
      body.append('file', file);
      await apiUploadFormData(`/exams/exam-enrollments/${id}/file`, body);
      setMessage('تم رفع ملف الامتحان.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الرفع.');
    } finally {
      setBusy(false);
    }
  }

  async function downloadFile(id: string) {
    setBusy(true);
    try {
      const { blob, filename } = await apiFetchBlob(`/exams/exam-enrollments/${id}/file`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename ?? `exam-${id}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر التنزيل.');
    } finally {
      setBusy(false);
    }
  }

  async function removeFile(id: string) {
    if (!(await confirmDelete({ title: 'حذف ملف الامتحان', message: 'سيتم حذف الملف المرفق فقط من هذا الامتحان.' }))) return;
    setBusy(true);
    try {
      await apiFetch(`/exams/exam-enrollments/${id}/file`, { method: 'DELETE' });
      setMessage('تم حذف الملف.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر حذف الملف.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="تسجيل الامتحانات" subtitle="مطابقة PHP + رفع ملف الامتحان" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field"><span>اسم الامتحان *</span><input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></label>
        <label className="field"><span>التاريخ</span><input type="date" value={form.test_date} onChange={(e) => setForm((f) => ({ ...f, test_date: e.target.value }))} /></label>
        <label className="field"><span>المجموعة *</span><select required value={form.group_id} onChange={(e) => setForm((f) => ({ ...f, group_id: e.target.value }))}><option value="">—</option>{(options.groups ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label className="field"><span>المادة *</span><select required value={form.subject_id} onChange={(e) => setForm((f) => ({ ...f, subject_id: e.target.value }))}><option value="">—</option>{(options.subjects ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label className="field"><span>الدرجة النهائية *</span><input type="number" step="any"  required value={form.final_grade} onChange={(e) => setForm((f) => ({ ...f, final_grade: e.target.value }))} /></label>
        <label className="field"><span>نوع التقدير *</span><select value={form.grading_type} onChange={(e) => setForm((f) => ({ ...f, grading_type: e.target.value }))}><option value="percentage">نسبة</option><option value="absolute">مطلق</option></select></label>
        <div className="full panel nested">
          <h3>نطاقات الدرجات</h3>
          {bands.map((band, index) => {
            const gradeOptions = exclusiveOptions(
              options.gradeSettings ?? [],
              bands.map((b) => b.grade_settings_id),
              band.grade_settings_id,
            );
            return (
              <div className="pair-row" key={index} style={{ gridTemplateColumns: '1.5fr 1fr 1fr auto' }}>
                <select required value={band.grade_settings_id} onChange={(e) => setBands((rows) => rows.map((r, i) => i === index ? { ...r, grade_settings_id: e.target.value } : r))}><option value="">التقدير</option>{gradeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                <input type="number" step="any"  required value={band.min_value} onChange={(e) => setBands((rows) => rows.map((r, i) => i === index ? { ...r, min_value: e.target.value } : r))} />
                <input type="number" step="any"  required value={band.max_value} onChange={(e) => setBands((rows) => rows.map((r, i) => i === index ? { ...r, max_value: e.target.value } : r))} />
                <button type="button" className="btn ghost small" disabled={bands.length === 1} onClick={() => setBands((rows) => rows.filter((_, i) => i !== index))}>حذف</button>
              </div>
            );
          })}
          <button type="button" className="btn ghost" onClick={() => setBands((rows) => [...rows, { grade_settings_id: '', min_value: '0', max_value: '50' }])}>+ نطاق</button>
        </div>
        <div className="form-actions"><button className="btn primary" type="submit" disabled={busy}>حفظ</button></div>
      </form>
      {message ? <div className="alert info">{message}</div> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[]);
          return (
            <DataTable<NamedRow> rows={rows} rowKey={(row, i) => rowId(row as Record<string, unknown>, i)} columns={[
              ...keys.map((key) => ({ key, header: columnLabel(key), render: (r: NamedRow) => formatCell(r[key], key) })),
              { key: 'actions', header: 'إجراء', render: (r) => r.id ? (
                <div className="row-actions">
                  <label className="btn ghost small">
                    رفع ملف
                    <input type="file" hidden disabled={busy} onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadFile(String(r.id), f);
                      e.target.value = '';
                    }} />
                  </label>
                  <button type="button" className="btn ghost small" disabled={busy} onClick={() => void downloadFile(String(r.id))}>تنزيل</button>
                  <button type="button" className="btn ghost small" disabled={busy} onClick={() => void removeFile(String(r.id))}>حذف ملف</button>
                  <button type="button" className="btn ghost small danger" disabled={busy} onClick={async () => {
                    if (!(await confirmDelete({ title: 'حذف الامتحان', subject: String(r.name ?? `رقم ${r.id}`) }))) return;
                    void deleteResource('/exams/exam-enrollments', String(r.id)).then(() => { setMessage('تم الحذف'); setReloadKey((k) => k + 1); });
                  }}>حذف</button>
                </div>
              ) : null },
            ]} />
          );
        }}
      </LoadGate>
    </div>
  );
}
