import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiFetch, apiUploadFormData } from '../../api/client';
import { changeResourceActive, createResource, deleteResource } from '../../api/crud';
import { listAdmins, listStudents, listTeachers } from '../../api/people';
import type { PersonListItem } from '../../api/types';
import { DataTable } from '../../components/DataTable';
import { confirmDelete } from '../../components/confirmDelete';
import { DynamicForm } from '../../components/DynamicForm';
import { PageHeader } from '../../components/PageHeader';
import { StatusBanner, messageTone } from '../../components/StatusBanner';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';
import type { CreateField, OptionsKey } from '../../modules/catalog';

type Kind = 'admins' | 'teachers' | 'students';

const titles: Record<Kind, string> = {
  admins: 'المشرفون',
  teachers: 'المعلمون',
  students: 'الطلاب',
};

const listFns = {
  admins: listAdmins,
  teachers: listTeachers,
  students: listStudents,
} as const;

const roleOptionsByKind: Record<Kind, OptionsKey> = {
  admins: 'adminRoles',
  teachers: 'teacherRoles',
  students: 'studentRoles',
};

const mobileField = {
  type: 'text' as const,
  required: true,
  inputMode: 'tel' as const,
  placeholder: 'مثال: 01012345678',
  hint: '11 رقمًا يبدأ بـ 01، ويمكن كتابته بصيغة +20.',
};

const fieldsByKind: Record<Kind, CreateField[]> = {
  admins: [
    { key: 'name', label: 'الاسم', type: 'text', required: true },
    { key: 'user_name', label: 'اسم المستخدم', type: 'text', required: true },
    { key: 'phone', label: 'الهاتف (01XXXXXXXXX)', type: 'text', required: true },
    { key: 'password', label: 'كلمة المرور', type: 'password', required: true },
    { key: 'password_confirmation', label: 'تأكيد كلمة المرور', type: 'password', required: true },
    { key: 'role', label: 'مستوى الصلاحية', type: 'select', required: true, optionsKey: 'adminRoles' },
    { key: 'email', label: 'البريد', type: 'email' },
    { key: 'national_id', label: 'الرقم القومي', type: 'text' },
  ],
  teachers: [
    { key: 'name', label: 'الاسم', type: 'text', required: true },
    { key: 'user_name', label: 'اسم المستخدم', type: 'text', required: true },
    { key: 'phone', label: 'الهاتف', ...mobileField },
    { key: 'whatsapp', label: 'واتساب', ...mobileField },
    { key: 'role', label: 'صلاحية المعلم', type: 'select', required: true, optionsKey: 'teacherRoles' },
    {
      key: 'employment_type',
      label: 'نوع التوظيف',
      type: 'select',
      required: true,
      options: [
        { value: 'full_time', label: 'دوام كامل' },
        { value: 'part_time', label: 'دوام جزئي' },
      ],
    },
    { key: 'password', label: 'كلمة المرور', type: 'password', minLength: 8, hint: 'اختياري؛ 8 أحرف على الأقل.' },
    { key: 'password_confirmation', label: 'تأكيد كلمة المرور', type: 'password', minLength: 8 },
    { key: 'email', label: 'البريد', type: 'email' },
  ],
  students: [
    { key: 'name', label: 'الاسم', type: 'text', required: true },
    { key: 'phone', label: 'الهاتف', ...mobileField },
    { key: 'whatsapp', label: 'واتساب', ...mobileField },
    { key: 'type_id', label: 'النوع', type: 'select', required: true, optionsKey: 'types' },
    { key: 'role', label: 'صلاحية الطالب', type: 'select', required: true, optionsKey: 'studentRoles' },
    { key: 'group_ids', label: 'المجموعات', type: 'multiselect', required: true, optionsKey: 'groups' },
    {
      key: 'payment_status_id',
      label: 'حالة الدفع',
      type: 'select',
      required: true,
      optionsKey: 'studentPaymentStatuses',
    },
    { key: 'password', label: 'كلمة المرور', type: 'password', minLength: 8, hint: 'اختياري؛ 8 أحرف على الأقل.' },
    { key: 'password_confirmation', label: 'تأكيد كلمة المرور', type: 'password', minLength: 8 },
    { key: 'email', label: 'البريد', type: 'email' },
  ],
};

function normalizeMobile(value: string): string {
  let digits = value.trim().replace(/[^0-9+]/g, '');
  if (digits.startsWith('+20')) digits = `0${digits.slice(3)}`;
  else if (digits.startsWith('0020')) digits = `0${digits.slice(4)}`;
  else if (/^1[0125]\d{8}$/.test(digits)) digits = `0${digits}`;
  return digits;
}

function validateCreate(kind: Kind, values: Record<string, string | boolean>): string | null {
  if (kind === 'teachers' || kind === 'students') {
    if (!/^01\d{9}$/.test(normalizeMobile(String(values.phone ?? '')))) {
      return 'رقم الهاتف يجب أن يكون رقم موبايل مصريًا صحيحًا من 11 رقمًا.';
    }
    if (!/^01\d{9}$/.test(normalizeMobile(String(values.whatsapp ?? '')))) {
      return 'رقم واتساب يجب أن يكون رقم موبايل مصريًا صحيحًا من 11 رقمًا.';
    }
  }
  const password = String(values.password ?? '');
  if (password && password.length < 8) return 'كلمة المرور يجب ألا تقل عن 8 أحرف.';
  if (password && password !== String(values.password_confirmation ?? '')) {
    return 'تأكيد كلمة المرور غير متطابق.';
  }
  return null;
}

function buildBody(kind: Kind, values: Record<string, string | boolean>): Record<string, unknown> {
  const str = (key: string) => String(values[key] ?? '').trim();
  if (kind === 'admins') {
    const body: Record<string, unknown> = {
      name: str('name'),
      user_name: str('user_name'),
      phone: str('phone'),
      password: String(values.password ?? ''),
      password_confirmation: String(values.password_confirmation ?? ''),
      role: str('role'),
    };
    if (str('email')) body.email = str('email');
    if (str('national_id')) body.national_id = str('national_id');
    return body;
  }
  if (kind === 'teachers') {
    const body: Record<string, unknown> = {
      name: str('name'),
      user_name: str('user_name'),
      phone: normalizeMobile(str('phone')),
      whatsapp: normalizeMobile(str('whatsapp')),
      role: str('role'),
      employment_type: str('employment_type') || 'full_time',
    };
    if (str('password')) {
      body.password = String(values.password);
      body.password_confirmation = String(values.password_confirmation ?? '');
    }
    if (str('email')) body.email = str('email');
    return body;
  }
  const body: Record<string, unknown> = {
    name: str('name'),
    phone: normalizeMobile(str('phone')),
    whatsapp: normalizeMobile(str('whatsapp')),
    type_id: str('type_id'),
    role: str('role'),
    group_ids: str('group_ids')
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean),
    payment_status_id: str('payment_status_id') || '1',
  };
  if (str('password')) {
    body.password = String(values.password);
    body.password_confirmation = String(values.password_confirmation ?? '');
  }
  if (str('email')) body.email = str('email');
  return body;
}

export function PeoplePage({ kind }: { kind: Kind }) {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<PersonListItem | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const apiPath = `/people/${kind}`;
  const fields = useMemo(() => fieldsByKind[kind], [kind]);
  const editOptionKeys = useMemo<OptionsKey[]>(
    () => (kind === 'students' ? [roleOptionsByKind[kind], 'groups'] : [roleOptionsByKind[kind]]),
    [kind],
  );
  const { options: editOptions } = useOptions(editOptionKeys);
  const roleOptions = editOptions[roleOptionsByKind[kind]] ?? [];
  const groupOptions = editOptions.groups ?? [];
  const state = useAsyncData(() => listFns[kind]({ limit: 100 }), [reloadKey, kind]);

  const allRows = state.status === 'ready' ? state.data : [];
  const q = filter.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!q) return allRows;
    return allRows.filter((row) => {
      const hay = [row.id, row.code, row.name, row.user_name, row.phone, row.role]
        .filter((v) => v !== undefined && v !== null)
        .map(String)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allRows, q]);

  function setStatus(text: string, error = false) {
    setMessage(text);
    setIsError(error);
  }

  async function onCreate(values: Record<string, string | boolean>) {
    const validationMessage = validateCreate(kind, values);
    if (validationMessage) {
      setStatus(validationMessage, true);
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await createResource(apiPath, buildBody(kind, values));
      setStatus('تم الإنشاء بنجاح.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر الإنشاء.', true);
    } finally {
      setBusy(false);
    }
  }

  async function onToggle(row: PersonListItem) {
    setBusy(true);
    setMessage(null);
    try {
      const result = await changeResourceActive(apiPath, row.id, !row.active);
      setStatus(result.text);
      setReloadKey((k) => k + 1);
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر التحديث.', true);
    } finally {
      setBusy(false);
    }
  }

  async function startEdit(row: PersonListItem) {
    setBusy(true);
    setMessage(null);
    try {
      setEditing(await apiFetch<Record<string, unknown>>(`${apiPath}/${row.id}`));
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر تحميل السجل.', true);
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing?.id) return;
    setBusy(true);
    setMessage(null);
    try {
      const id = String(editing.id);
      const body =
        kind === 'admins'
          ? {
              name: editing.name,
              user_name: editing.user_name,
              phone: editing.phone,
              role: editing.role,
              email: editing.email ?? null,
              national_id: editing.national_id ?? null,
            }
          : kind === 'teachers'
            ? {
                name: editing.name,
                user_name: editing.user_name,
                phone: editing.phone,
                whatsapp: editing.whatsapp,
                role: editing.role,
                employment_type: editing.employment_type ?? 'full_time',
                email: editing.email ?? null,
              }
            : {
                name: editing.name,
                phone: editing.phone,
                whatsapp: editing.whatsapp,
                type_id: editing.type_id,
                role: editing.role,
                payment_status_id: editing.payment_status_id,
                group_ids: Array.isArray(editing.group_ids)
                  ? editing.group_ids
                  : String(editing.group_ids ?? '')
                      .split(/[,\s]+/)
                      .filter(Boolean),
                email: editing.email ?? null,
              };
      await apiFetch(`${apiPath}/${id}`, { method: 'PUT', body });
      setStatus('تم تحديث السجل.');
      setEditing(null);
      setReloadKey((k) => k + 1);
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر التحديث.', true);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(row: PersonListItem) {
    if (!(await confirmDelete({ title: `حذف ${titles[kind]}`, subject: row.name }))) return;
    setBusy(true);
    setMessage(null);
    try {
      await deleteResource(apiPath, row.id);
      setStatus('تم الحذف.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر الحذف.', true);
    } finally {
      setBusy(false);
    }
  }

  async function importStudents(e: React.FormEvent) {
    e.preventDefault();
    if (!importFile || kind !== 'students') return;
    setBusy(true);
    setMessage(null);
    try {
      const body = new FormData();
      body.append('excel_file', importFile);
      const result = await apiUploadFormData<{ imported: number; errors: Array<{ row: number; error: string }> }>(
        '/people/students/import',
        body,
      );
      const errCount = result.errors?.length ?? 0;
      setStatus(
        errCount > 0
          ? `تم استيراد ${result.imported} صفًا مع ${errCount} خطأ/تحذير.`
          : `تم استيراد ${result.imported} صفًا بنجاح.`,
        errCount > 0,
      );
      setImportFile(null);
      setReloadKey((k) => k + 1);
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر الاستيراد.', true);
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordTarget || kind !== 'students') return;
    if (newPassword !== confirmPassword) {
      setStatus('تأكيد كلمة المرور غير متطابق.', true);
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/people/students/${passwordTarget.id}/set-password`, {
        method: 'POST',
        body: { password: newPassword, password_confirmation: confirmPassword },
      });
      setStatus(`تم تعيين كلمة مرور للطالب #${passwordTarget.id}.`);
      setPasswordTarget(null);
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : 'تعذر تعيين كلمة المرور.', true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title={titles[kind]} subtitle={`CRUD كامل · ${apiPath}`} />
      <DynamicForm key={kind} fields={fields} busy={busy} submitLabel="إضافة" onSubmit={onCreate} />
      {kind === 'students' ? (
        <form className="inline-form panel mt" onSubmit={(ev) => void importStudents(ev)}>
          <label className="field">
            <span>استيراد Excel (طلاب)</span>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <button className="btn primary" type="submit" disabled={busy || !importFile}>
            استيراد
          </button>
        </form>
      ) : null}
      {message ? <StatusBanner tone={messageTone(message, isError)}>{message}</StatusBanner> : null}
      {passwordTarget && kind === 'students' ? (
        <form className="form-grid panel mt" onSubmit={(ev) => void savePassword(ev)}>
          <h2 className="full">تعيين كلمة مرور — #{passwordTarget.id} {passwordTarget.name}</h2>
          <label className="field">
            <span>كلمة المرور الجديدة</span>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </label>
          <label className="field">
            <span>تأكيد كلمة المرور</span>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </label>
          <div className="form-actions">
            <button className="btn primary" type="submit" disabled={busy}>
              حفظ كلمة المرور
            </button>
            <button
              className="btn ghost"
              type="button"
              onClick={() => {
                setPasswordTarget(null);
                setNewPassword('');
                setConfirmPassword('');
              }}
            >
              إلغاء
            </button>
          </div>
        </form>
      ) : null}
      {editing ? (
        <form className="form-grid panel mt" onSubmit={(ev) => void saveEdit(ev)}>
          <h2 className="full">تعديل #{String(editing.id)}</h2>
          <label className="field">
            <span>الاسم</span>
            <input
              required
              value={String(editing.name ?? '')}
              onChange={(e) => setEditing((d) => ({ ...d!, name: e.target.value }))}
            />
          </label>
          {kind !== 'students' ? (
            <label className="field">
              <span>اسم المستخدم</span>
              <input
                required
                value={String(editing.user_name ?? '')}
                onChange={(e) => setEditing((d) => ({ ...d!, user_name: e.target.value }))}
              />
            </label>
          ) : null}
          <label className="field">
            <span>الهاتف</span>
            <input
              required
              value={String(editing.phone ?? '')}
              onChange={(e) => setEditing((d) => ({ ...d!, phone: e.target.value }))}
            />
          </label>
          <label className="field">
            <span>مستوى الصلاحية</span>
            <select
              required
              value={String(editing.role ?? '')}
              onChange={(e) => setEditing((d) => ({ ...d!, role: e.target.value }))}
            >
              <option value="">— اختر —</option>
              {roleOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          {kind === 'students' ? (
            <fieldset className="field full option-fieldset">
              <legend className="field-label-row">
                <span>المجموعات</span>
                <Link className="field-manage-link" to="/student-affairs/groups">إدارة المجموعات</Link>
              </legend>
              <div className="option-check-grid">
                {groupOptions.map((option) => {
                  const selected = Array.isArray(editing.group_ids)
                    ? editing.group_ids.map(String)
                    : String(editing.group_ids ?? '').split(/[,:\s]+/).filter(Boolean);
                  return (
                    <label key={option.value} className="option-check">
                      <input
                        type="checkbox"
                        checked={selected.includes(option.value)}
                        onChange={(e) => {
                          const next = new Set(selected);
                          if (e.target.checked) next.add(option.value);
                          else next.delete(option.value);
                          setEditing((current) => ({ ...current!, group_ids: [...next] }));
                        }}
                      />
                      <span>{option.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : null}
          <div className="form-actions">
            <button className="btn primary" type="submit" disabled={busy}>
              حفظ التعديل
            </button>
            <button className="btn ghost" type="button" onClick={() => setEditing(null)}>
              إلغاء
            </button>
          </div>
        </form>
      ) : null}
      <div className="toolbar panel">
        <label className="field grow">
          <span>بحث ({titles[kind]})</span>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="الاسم / الكود / الهاتف / اسم المستخدم…"
          />
        </label>
      </div>
      <LoadGate state={state}>
        {(rows) => (
          <>
            <p className="muted list-meta">
              {filtered.length === rows.length
                ? `${rows.length} سجل`
                : `${filtered.length} من ${rows.length} سجل`}
              {rows.length >= 100 ? ' · عرض أول 100' : ''}
            </p>
            <DataTable<PersonListItem>
              rows={filtered}
              empty={q ? 'لا نتائج مطابقة للبحث.' : `لا يوجد ${titles[kind]} بعد. أضف من النموذج أعلاه.`}
              rowKey={(row) => row.id}
              columns={[
                { key: 'id', header: 'المعرّف', render: (r) => r.id },
                { key: 'code', header: 'الكود', render: (r) => r.code ?? '—' },
                { key: 'name', header: 'الاسم', render: (r) => r.name },
                { key: 'user', header: 'اسم المستخدم', render: (r) => r.user_name },
                { key: 'phone', header: 'الهاتف', render: (r) => r.phone },
                { key: 'role', header: 'الدور', render: (r) => r.role ?? '—' },
                {
                  key: 'active',
                  header: 'نشط',
                  render: (r) => (
                    <span className={r.active ? 'badge ok' : 'badge off'}>
                      {r.active ? 'نشط' : 'موقوف'}
                    </span>
                  ),
                },
                {
                  key: 'actions',
                  header: 'إجراء',
                  render: (r) => (
                    <div className="row-actions">
                      <button type="button" className="btn ghost small" disabled={busy} onClick={() => void startEdit(r)}>
                        تعديل
                      </button>
                      {kind === 'students' ? (
                        <button
                          type="button"
                          className="btn ghost small"
                          disabled={busy}
                          onClick={() => {
                            setPasswordTarget(r);
                            setNewPassword('');
                            setConfirmPassword('');
                          }}
                        >
                          كلمة المرور
                        </button>
                      ) : null}
                      <button type="button" className="btn ghost small" disabled={busy} onClick={() => void onToggle(r)}>
                        {r.active ? 'إيقاف' : 'تفعيل'}
                      </button>
                      <button type="button" className="btn ghost small danger" disabled={busy} onClick={() => void onDelete(r)}>
                        حذف
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          </>
        )}
      </LoadGate>
    </div>
  );
}
