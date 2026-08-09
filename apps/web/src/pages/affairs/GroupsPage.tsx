import { useState } from 'react';
import { Link } from 'react-router-dom';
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
import { OptionSelect } from '../../components/OptionSelect';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';
import { columnLabel } from '../../modules/catalog';
import { exclusiveOptions } from '../../utils/exclusiveOptions';

export function GroupsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { options } = useOptions(['academicYears', 'studyClasses', 'classrooms', 'subjects', 'teachers']);
  const [form, setForm] = useState({
    name: '',
    academic_year_id: '',
    study_class_id: '',
    classroom_id: '',
    payment_student: '100',
    student_number: '20',
  });
  const [pairs, setPairs] = useState([{ subject_id: '', teacher_id: '' }]);

  const state = useAsyncData(
    () => listResource('/groups/groups', { limit: 100 }),
    [reloadKey],
  );

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const subject_ids = pairs.map((p) => p.subject_id).filter(Boolean);
      const teacher_ids = pairs.map((p) => p.teacher_id).filter(Boolean);
      if (!subject_ids.length || subject_ids.length !== teacher_ids.length) {
        throw new Error('أضف مادة ومعلمًا لكل صف على الأقل.');
      }
      const uniqueSubjects = new Set(subject_ids);
      if (uniqueSubjects.size !== subject_ids.length) {
        throw new Error('لا يمكن اختيار نفس المادة أكثر من مرة.');
      }
      await createResource('/groups/groups', {
        ...form,
        payment_student: Number(form.payment_student),
        student_number: Number(form.student_number),
        subject_ids,
        teacher_ids,
      });
      setMessage('تم إنشاء المجموعة.');
      setForm({
        name: '',
        academic_year_id: '',
        study_class_id: '',
        classroom_id: '',
        payment_student: '100',
        student_number: '20',
      });
      setPairs([{ subject_id: '', teacher_id: '' }]);
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError || error instanceof Error ? error.message : 'تعذر الإنشاء.');
    } finally {
      setBusy(false);
    }
  }

  const selectedSubjectIds = pairs.map((p) => p.subject_id);

  return (
    <div>
      <PageHeader title="المجموعات" subtitle="مطابقة شاشة PHP: مجموعات شئون الطلاب" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field">
          <span>اسم المجموعة *</span>
          <input
            required
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
        </label>
        <OptionSelect
          label="العام الدراسي *"
          required
          value={form.academic_year_id}
          onChange={(v) => setForm((f) => ({ ...f, academic_year_id: v }))}
          options={options.academicYears ?? []}
          manageTo="/settings/academic-years"
        />
        <OptionSelect
          label="المرحلة الدراسية *"
          required
          value={form.study_class_id}
          onChange={(v) => setForm((f) => ({ ...f, study_class_id: v }))}
          options={options.studyClasses ?? []}
          manageTo="/settings/study-classes"
        />
        <OptionSelect
          label="القاعة *"
          required
          value={form.classroom_id}
          onChange={(v) => setForm((f) => ({ ...f, classroom_id: v }))}
          options={options.classrooms ?? []}
          manageTo="/settings/classrooms"
        />
        <label className="field">
          <span>عدد الطلاب *</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            required
            value={form.student_number}
            onChange={(e) => setForm((f) => ({ ...f, student_number: e.target.value }))}
          />
        </label>
        <label className="field">
          <span>دفعة الطالب *</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            required
            value={form.payment_student}
            onChange={(e) => setForm((f) => ({ ...f, payment_student: e.target.value }))}
          />
        </label>
        <div className="full panel nested">
          <div className="field-label-row" style={{ marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>المواد والمعلمون</h3>
            <span className="field-manage-links">
              <Link to="/settings/subjects" className="field-manage-link">
                إدارة المواد
              </Link>
              <Link to="/users/teachers" className="field-manage-link">
                إدارة المعلمين
              </Link>
            </span>
          </div>
          {pairs.map((pair, index) => {
            const subjectOptions = exclusiveOptions(
              options.subjects ?? [],
              selectedSubjectIds,
              pair.subject_id,
            );
            return (
              <div className="pair-row" key={index}>
                <select
                  required
                  value={pair.subject_id}
                  onChange={(e) =>
                    setPairs((rows) =>
                      rows.map((r, i) => (i === index ? { ...r, subject_id: e.target.value } : r)),
                    )
                  }
                >
                  <option value="">المادة</option>
                  {subjectOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <select
                  required
                  value={pair.teacher_id}
                  onChange={(e) =>
                    setPairs((rows) =>
                      rows.map((r, i) => (i === index ? { ...r, teacher_id: e.target.value } : r)),
                    )
                  }
                >
                  <option value="">المعلم</option>
                  {(options.teachers ?? []).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn ghost small"
                  disabled={pairs.length === 1}
                  onClick={() => setPairs((rows) => rows.filter((_, i) => i !== index))}
                >
                  حذف
                </button>
              </div>
            );
          })}
          <button
            type="button"
            className="btn ghost"
            onClick={() => setPairs((rows) => [...rows, { subject_id: '', teacher_id: '' }])}
          >
            + صف مادة/معلم
          </button>
        </div>
        <div className="form-actions">
          <button className="btn primary" type="submit" disabled={busy}>
            حفظ المجموعة
          </button>
        </div>
      </form>
      {message ? <div className="alert info">{message}</div> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[], [
            'id',
            'name',
            'study_class_name',
            'payment_student',
            'student_number',
            'remain',
            'active',
          ]);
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
                  render: (r) => (
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn ghost small"
                        disabled={busy}
                        onClick={() =>
                          void changeResourceActive('/groups/groups', r.id, !Boolean(r.active)).then(
                            (res) => {
                              setMessage(res.text);
                              setReloadKey((k) => k + 1);
                            },
                          )
                        }
                      >
                        {r.active ? 'إيقاف' : 'تفعيل'}
                      </button>
                      <button
                        type="button"
                        className="btn ghost small danger"
                        disabled={busy}
                        onClick={async () => {
                          if (!(await confirmDelete({ title: 'حذف المجموعة', subject: String(r.name ?? `رقم ${r.id}`) }))) return;
                          void deleteResource('/groups/groups', r.id).then(() => {
                            setMessage('تم الحذف');
                            setReloadKey((k) => k + 1);
                          });
                        }}
                      >
                        حذف
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          );
        }}
      </LoadGate>
      <p className="muted mt">
        بعد الإنشاء: اربط الطلاب من{' '}
        <Link to="/student-affairs/student-groups">مجموعات الطلاب</Link> والجداول من{' '}
        <Link to="/student-affairs/group-schedules">مواعيد المجموعات</Link>.
      </p>
    </div>
  );
}
