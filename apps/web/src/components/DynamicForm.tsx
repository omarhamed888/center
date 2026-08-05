import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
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

function collectOptionKeys(fields: CreateField[]): OptionsKey[] {
  const keys: OptionsKey[] = [];
  for (const field of fields) {
    if (field.type === 'select' && 'optionsKey' in field && field.optionsKey) {
      keys.push(field.optionsKey);
    }
  }
  return [...new Set(keys)];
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

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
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
        if (field.type === 'select') {
          const opts =
            'optionsKey' in field && field.optionsKey
              ? (options[field.optionsKey] ?? [])
              : (field.options ?? []);
          return (
            <label key={field.key} className="field">
              <span>{field.label}</span>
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
          <label key={field.key} className="field">
            <span>{field.label}</span>
            <input
              type={field.type}
              value={String(values[field.key] ?? '')}
              required={field.required}
              onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
            />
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
