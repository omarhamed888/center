import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { CreateField, OptionsKey } from '../modules/catalog';
import { useOptions } from '../hooks/useOptions';

type Props = {
  fields: CreateField[];
  submitLabel?: string;
  busy?: boolean;
  onSubmit: (values: Record<string, string | boolean>) => Promise<void> | void;
  children?: ReactNode;
  initialValues?: Record<string, string | boolean>;
};

const OPTIONS_MANAGE: Partial<Record<OptionsKey, { to: string; label: string }>> = {
  departments: { to: '/settings/departments', label: 'إدارة الشعب' },
  academicYears: { to: '/settings/academic-years', label: 'إدارة الأعوام' },
  studyClasses: { to: '/settings/study-classes', label: 'إدارة المراحل' },
  classrooms: { to: '/settings/classrooms', label: 'إدارة القاعات' },
  subjects: { to: '/settings/subjects', label: 'إدارة المواد' },
  teachers: { to: '/users/teachers', label: 'إدارة المعلمين' },
  students: { to: '/users/students', label: 'إدارة الطلاب' },
  groups: { to: '/student-affairs/groups', label: 'إدارة المجموعات' },
  types: { to: '/settings/types', label: 'إدارة الأنواع' },
  paymentStatuses: { to: '/settings/payment-status', label: 'إدارة حالات الدفع' },
  studentPaymentStatuses: { to: '/settings/payment-status', label: 'إدارة حالات الدفع' },
  expenseTypes: { to: '/settings/expenses-types', label: 'إدارة أنواع المصروفات' },
  gradeSettings: { to: '/settings/grade-settings', label: 'إدارة الدرجات' },
  homeworkStatuses: { to: '/settings/homework-status', label: 'إدارة حالات الواجب' },
  behaviors: { to: '/settings/student-behaviors', label: 'إدارة السلوكيات' },
  dailyStudies: { to: '/settings/daily-studies', label: 'إدارة المذاكرة' },
  adminRoles: { to: '/users/roles', label: 'إدارة الصلاحيات' },
  teacherRoles: { to: '/users/roles', label: 'إدارة الصلاحيات' },
  studentRoles: { to: '/users/roles', label: 'إدارة الصلاحيات' },
};

function collectOptionKeys(fields: CreateField[]): OptionsKey[] {
  const keys: OptionsKey[] = [];
  for (const field of fields) {
    if ((field.type === 'select' || field.type === 'multiselect') && 'optionsKey' in field && field.optionsKey) {
      keys.push(field.optionsKey);
    }
  }
  return [...new Set(keys)];
}

function isFullWidthField(field: CreateField): boolean {
  if (field.type === 'textarea' || field.type === 'multiselect') return true;
  if (field.key.includes('group_ids') || field.key.includes('note') || field.key.includes('message')) {
    return true;
  }
  return field.label.length >= 28;
}

export function DynamicForm({
  fields,
  submitLabel = 'حفظ',
  busy,
  onSubmit,
  children,
  initialValues,
}: Props) {
  const optionKeys = useMemo(() => collectOptionKeys(fields), [fields]);
  const { options, loading } = useOptions(optionKeys);
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);

  const [values, setValues] = useState<Record<string, string | boolean>>(() => {
    const initial: Record<string, string | boolean> = { ...initialValues };
    for (const field of fields) {
      if (initial[field.key] !== undefined) continue;
      if (field.type === 'checkbox') initial[field.key] = false;
      else if (field.type === 'select' && 'options' in field && field.options?.[0]) {
        initial[field.key] = field.options[0].value;
      } else if (field.type === 'color') initial[field.key] = '#1f6f55';
      else initial[field.key] = '';
    }
    return initial;
  });

  useEffect(() => {
    if (!initialValues) return;
    setValues((prev) => ({ ...prev, ...initialValues }));
  }, [initialValues]);

  useEffect(() => {
    if (loading) return;
    setValues((previous) => {
      let next = previous;
      for (const field of fields) {
        if (
          field.type !== 'select'
          || !('optionsKey' in field)
          || !field.optionsKey
          || !field.required
          || String(previous[field.key] ?? '')
        ) {
          continue;
        }
        const available = options[field.optionsKey] ?? [];
        if (available.length === 1) {
          next = { ...next, [field.key]: available[0].value };
        }
      }
      return next;
    });
  }, [fields, loading, options]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setAttemptedSubmit(true);
    const missingRequiredSelection = fields.some(
      (field) => field.type === 'multiselect'
        && field.required
        && String(values[field.key] ?? '').split(',').filter(Boolean).length === 0,
    );
    if (missingRequiredSelection) return;
    await onSubmit(values);
  }

  return (
    <form className="form-grid panel" onSubmit={(e) => void handleSubmit(e)}>
      {fields.map((field) => {
        if (field.type === 'checkbox') {
          return (
            <label key={field.key} className="check">
              <input
                type="checkbox"
                checked={Boolean(values[field.key])}
                onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.checked }))}
              />
              <span>{field.label}</span>
            </label>
          );
        }
        if (field.type === 'multiselect') {
          const opts = options[field.optionsKey] ?? [];
          const manage = OPTIONS_MANAGE[field.optionsKey];
          const selected = new Set(
            String(values[field.key] ?? '')
              .split(',')
              .map((value) => value.trim())
              .filter(Boolean),
          );
          const missing = attemptedSubmit && field.required && selected.size === 0;
          return (
            <fieldset key={field.key} className={`field full option-fieldset${missing ? ' invalid' : ''}`}>
              <legend className="field-label-row">
                <span>{field.label}</span>
                {manage ? (
                  <Link to={manage.to} className="field-manage-link">
                    {manage.label}
                  </Link>
                ) : null}
              </legend>
              {opts.length > 0 ? (
                <div className="option-check-grid" aria-required={field.required}>
                  {opts.map((opt) => (
                    <label key={opt.value} className="option-check">
                      <input
                        type="checkbox"
                        checked={selected.has(opt.value)}
                        disabled={loading}
                        onChange={(e) => {
                          const next = new Set(selected);
                          if (e.target.checked) next.add(opt.value);
                          else next.delete(opt.value);
                          setValues((current) => ({ ...current, [field.key]: [...next].join(',') }));
                        }}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <span className="field-empty-hint">
                  لا توجد خيارات متاحة. {manage ? <Link to={manage.to}>{manage.label}</Link> : null}
                </span>
              )}
              {missing ? <span className="field-error">اختر مجموعة واحدة على الأقل.</span> : null}
            </fieldset>
          );
        }
        if (field.type === 'select') {
          const opts =
            'optionsKey' in field && field.optionsKey
              ? (options[field.optionsKey] ?? [])
              : (field.options ?? []);
          const manage =
            'optionsKey' in field && field.optionsKey ? OPTIONS_MANAGE[field.optionsKey] : undefined;
          return (
            <label key={field.key} className={`field${isFullWidthField(field) ? ' full' : ''}`}>
              <span className="field-label-row">
                <span>{field.label}</span>
                {manage ? (
                  <Link to={manage.to} className="field-manage-link">
                    {manage.label}
                  </Link>
                ) : null}
              </span>
              <select
                value={String(values[field.key] ?? '')}
                required={field.required}
                disabled={loading && 'optionsKey' in field}
                onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
              >
                <option value="">— اختر —</option>
                {opts.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {manage && opts.length === 0 ? (
                <span className="field-empty-hint">
                  {field.required ? 'لا توجد خيارات متاحة بعد. ' : 'اختياري — لا خيارات بعد. '}
                  يمكنك{' '}
                  <Link to={manage.to} className="field-manage-link">
                    {manage.label}
                  </Link>
                  .
                </span>
              ) : null}
            </label>
          );
        }
        if (field.type === 'textarea') {
          return (
            <label key={field.key} className="field full">
              <span>{field.label}</span>
              <textarea
                value={String(values[field.key] ?? '')}
                required={field.required}
                rows={4}
                onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
              />
            </label>
          );
        }
        return (
          <label key={field.key} className={`field${isFullWidthField(field) ? ' full' : ''}`}>
            <span>{field.label}</span>
            <input
              type={field.type}
              value={String(values[field.key] ?? '')}
              required={field.required}
              placeholder={field.placeholder}
              pattern={field.pattern}
              minLength={field.minLength}
              maxLength={field.maxLength}
              step={field.type === 'number' ? 'any' : undefined}
              inputMode={field.inputMode ?? (field.type === 'number' ? 'decimal' : undefined)}
              onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
            />
            {field.hint ? <span className="field-empty-hint">{field.hint}</span> : null}
          </label>
        );
      })}
      {children}
      <div className="form-actions">
        <button className="btn primary" type="submit" disabled={busy || loading}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
