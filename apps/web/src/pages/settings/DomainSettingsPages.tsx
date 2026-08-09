import { useState } from 'react';
import { ApiError } from '../../api/client';
import {
  changeResourceActive,
  createResource,
  deleteResource,
  listResource,
  type NamedRow,
} from '../../api/crud';
import { DataTable } from '../../components/DataTable';
import { confirmDelete } from '../../components/confirmDelete';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';
import { columnLabel } from '../../modules/catalog';
import { exclusiveOptions } from '../../utils/exclusiveOptions';

export function SubjectsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { options } = useOptions(['departments']);
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const state = useAsyncData(() => listResource('/settings/subjects', { limit: 100 }), [reloadKey]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await createResource('/settings/subjects', {
        name: name.trim(),
        ...(departmentId ? { department_id: departmentId } : {}),
      });
      setName('');
      setDepartmentId('');
      setMessage('تم إنشاء المادة.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الإنشاء.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="إعدادات المواد الدراسية" subtitle="مطابقة PHP subjects" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field"><span>الاسم *</span><input required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field"><span>القسم</span><select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}><option value="">—</option>{(options.departments ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <div className="form-actions"><button className="btn primary" type="submit" disabled={busy}>إضافة</button></div>
      </form>
      {message ? <div className="alert info">{message}</div> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[], ['id', 'name', 'department_id', 'department_name', 'active']);
          return (
            <DataTable<NamedRow> rows={rows} rowKey={(row, i) => rowId(row as Record<string, unknown>, i)} columns={[
              ...keys.map((key) => ({ key, header: columnLabel(key), render: (r: NamedRow) => formatCell(r[key], key) })),
              { key: 'actions', header: 'إجراء', render: (r) => (
                <div className="row-actions">
                  <button type="button" className="btn ghost small" disabled={busy} onClick={() => void changeResourceActive('/settings/subjects', r.id, !Boolean(r.active)).then((res) => { setMessage(res.text); setReloadKey((k) => k + 1); })}>{r.active ? 'إيقاف' : 'تفعيل'}</button>
                  <button type="button" className="btn ghost small danger" disabled={busy} onClick={async () => { if (!(await confirmDelete({ title: 'حذف المادة', subject: String(r.name ?? `رقم ${r.id}`) }))) return; void deleteResource('/settings/subjects', r.id).then(() => { setMessage('تم الحذف'); setReloadKey((k) => k + 1); }); }}>حذف</button>
                </div>
              ) },
            ]} />
          );
        }}
      </LoadGate>
    </div>
  );
}

export function TotalGradesPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { options } = useOptions(['gradeSettings']);
  const [finalGrade, setFinalGrade] = useState('100');
  const [gradingType, setGradingType] = useState('percentage');
  const [ratings, setRatings] = useState([{ grade_settings_id: '', min_value: '90', max_value: '100' }]);
  const state = useAsyncData(() => listResource('/settings/total-grades', { limit: 100 }), [reloadKey]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await createResource('/settings/total-grades', {
        final_grade: Number(finalGrade),
        grading_type: gradingType,
        ratings: ratings.map((r) => ({
          grade_settings_id: r.grade_settings_id,
          min_value: Number(r.min_value),
          max_value: Number(r.max_value),
        })),
      });
      setMessage('تم الحفظ.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="اعدادات تقديرات المجموع الكلى" subtitle="الدرجة النهائية ونطاقات التقدير" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field"><span>الدرجة النهائية *</span><input type="number" step="any"  required value={finalGrade} onChange={(e) => setFinalGrade(e.target.value)} /></label>
        <label className="field"><span>النوع *</span><select value={gradingType} onChange={(e) => setGradingType(e.target.value)}><option value="percentage">نسبة</option><option value="absolute">مطلق</option></select></label>
        <div className="full panel nested">
          <h3>التقديرات</h3>
          {ratings.map((band, index) => {
            const gradeOptions = exclusiveOptions(
              options.gradeSettings ?? [],
              ratings.map((r) => r.grade_settings_id),
              band.grade_settings_id,
            );
            return (
              <div className="pair-row" key={index} style={{ gridTemplateColumns: '1.5fr 1fr 1fr auto' }}>
                <select required value={band.grade_settings_id} onChange={(e) => setRatings((rows) => rows.map((r, i) => i === index ? { ...r, grade_settings_id: e.target.value } : r))}><option value="">تقدير</option>{gradeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                <input type="number" step="any"  required value={band.min_value} onChange={(e) => setRatings((rows) => rows.map((r, i) => i === index ? { ...r, min_value: e.target.value } : r))} />
                <input type="number" step="any"  required value={band.max_value} onChange={(e) => setRatings((rows) => rows.map((r, i) => i === index ? { ...r, max_value: e.target.value } : r))} />
                <button type="button" className="btn ghost small" disabled={ratings.length === 1} onClick={() => setRatings((rows) => rows.filter((_, i) => i !== index))}>حذف</button>
              </div>
            );
          })}
          <button type="button" className="btn ghost" onClick={() => setRatings((rows) => [...rows, { grade_settings_id: '', min_value: '0', max_value: '50' }])}>+ تقدير</button>
        </div>
        <div className="form-actions"><button className="btn primary" type="submit" disabled={busy}>حفظ</button></div>
      </form>
      {message ? <div className="alert info">{message}</div> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[], [
            'id',
            'final_grade',
            'grading_type',
            'ratings',
          ]);
          return (
            <DataTable<NamedRow> rows={rows} rowKey={(row, i) => rowId(row as Record<string, unknown>, i)} columns={[
              ...keys.map((key) => ({ key, header: columnLabel(key), render: (r: NamedRow) => formatCell(r[key], key) })),
              { key: 'actions', header: 'إجراء', render: (r) => r.id ? (
                <button type="button" className="btn ghost small danger" disabled={busy} onClick={async () => { if (!(await confirmDelete({ title: 'حذف تقدير المجموع', subject: String(r.name ?? `رقم ${r.id}`) }))) return; void deleteResource('/settings/total-grades', String(r.id)).then(() => { setMessage('تم الحذف'); setReloadKey((k) => k + 1); }); }}>حذف</button>
              ) : null },
            ]} />
          );
        }}
      </LoadGate>
    </div>
  );
}

export function SubjectGradesPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { options } = useOptions(['subjects']);
  const [subjectId, setSubjectId] = useState('');
  const [finalGrade, setFinalGrade] = useState('100');
  const [gradingType, setGradingType] = useState('percentage');
  const [grades, setGrades] = useState([{ name: 'ممتاز', color: '#1f6f55', min_value: '90', max_value: '100' }]);
  const state = useAsyncData(() => listResource('/settings/subject-grades', { limit: 100 }), [reloadKey]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await createResource('/settings/subject-grades', {
        subject_id: subjectId,
        final_grade: Number(finalGrade),
        grading_type: gradingType,
        grades: grades.map((g) => ({
          name: g.name,
          color: g.color,
          min_value: Number(g.min_value),
          max_value: Number(g.max_value),
        })),
      });
      setMessage('تم الحفظ.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="اعدادات درجات المواد" subtitle="مطابقة PHP grade-system / subject grades" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field"><span>المادة *</span><select required value={subjectId} onChange={(e) => setSubjectId(e.target.value)}><option value="">—</option>{(options.subjects ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label className="field"><span>الدرجة النهائية *</span><input type="number" step="any"  required value={finalGrade} onChange={(e) => setFinalGrade(e.target.value)} /></label>
        <label className="field"><span>النوع *</span><select value={gradingType} onChange={(e) => setGradingType(e.target.value)}><option value="percentage">نسبة</option><option value="absolute">مطلق</option></select></label>
        <div className="full panel nested">
          <h3>نطاقات التقدير</h3>
          {grades.map((band, index) => (
            <div className="pair-row" key={index} style={{ gridTemplateColumns: '1.2fr 0.7fr 1fr 1fr auto' }}>
              <input required value={band.name} onChange={(e) => setGrades((rows) => rows.map((r, i) => i === index ? { ...r, name: e.target.value } : r))} placeholder="الاسم" />
              <input type="color" value={band.color} onChange={(e) => setGrades((rows) => rows.map((r, i) => i === index ? { ...r, color: e.target.value } : r))} />
              <input type="number" step="any"  required value={band.min_value} onChange={(e) => setGrades((rows) => rows.map((r, i) => i === index ? { ...r, min_value: e.target.value } : r))} />
              <input type="number" step="any"  required value={band.max_value} onChange={(e) => setGrades((rows) => rows.map((r, i) => i === index ? { ...r, max_value: e.target.value } : r))} />
              <button type="button" className="btn ghost small" disabled={grades.length === 1} onClick={() => setGrades((rows) => rows.filter((_, i) => i !== index))}>حذف</button>
            </div>
          ))}
          <button type="button" className="btn ghost" onClick={() => setGrades((rows) => [...rows, { name: '', color: '#888888', min_value: '0', max_value: '50' }])}>+ نطاق</button>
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
                <button type="button" className="btn ghost small danger" disabled={busy} onClick={async () => { if (!(await confirmDelete({ title: 'حذف درجة المادة', subject: String(r.name ?? `رقم ${r.id}`) }))) return; void deleteResource('/settings/subject-grades', String(r.id)).then(() => { setMessage('تم الحذف'); setReloadKey((k) => k + 1); }); }}>حذف</button>
              ) : null },
            ]} />
          );
        }}
      </LoadGate>
    </div>
  );
}
