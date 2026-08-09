import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { createResource, listResource } from '../../api/crud';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { columnLabel } from '../../modules/catalog';

type Language = {
  id: string;
  code: string;
  name: string;
  default: boolean;
  rtl: boolean;
  active: boolean;
  [key: string]: unknown;
};

export function LanguagesPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: 'ar',
    name: '',
    default: false,
    rtl: true,
  });
  const state = useAsyncData(() => listResource<Language>('/settings/languages', { limit: 50 }), [
    reloadKey,
  ]);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await createResource('/settings/languages', form);
      setForm({ code: 'ar', name: '', default: false, rtl: true });
      setMessage('تم إنشاء اللغة.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الإنشاء.');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(path: 'change-active' | 'change-rtl', row: Language, value: boolean) {
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiFetch<{ type: string; text: string }>(`/settings/languages/${path}`, {
        method: 'POST',
        body: { id: row.id, value: value ? 'true' : 'false' },
      });
      setMessage(result.text);
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر التحديث.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="اللغة" subtitle="إدارة اللغات المتاحة واتجاه الكتابة داخل النظام." />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field">
          <span>الكود</span>
          <select
            value={form.code}
            onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
          >
            <option value="ar">ar</option>
            <option value="en">en</option>
            <option value="de">de</option>
          </select>
        </label>
        <label className="field">
          <span>الاسم</span>
          <input
            value={form.name}
            required
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={form.default}
            onChange={(e) => setForm((f) => ({ ...f, default: e.target.checked }))}
          />
          افتراضية
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={form.rtl}
            onChange={(e) => setForm((f) => ({ ...f, rtl: e.target.checked }))}
          />
          RTL
        </label>
        <div className="form-actions">
          <button className="btn primary" type="submit" disabled={busy}>
            إضافة
          </button>
        </div>
      </form>
      {message ? <div className="alert info">{message}</div> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[], [
            'id',
            'code',
            'name',
            'default',
            'rtl',
            'active',
          ]);
          return (
            <DataTable<Language>
              rows={rows}
              rowKey={(row, i) => rowId(row as Record<string, unknown>, i)}
              columns={[
                ...keys.map((key) => ({
                  key,
                  header: columnLabel(key),
                  render: (r: Language) => formatCell(r[key], key),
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
                        onClick={() => void toggle('change-active', r, !r.active)}
                      >
                        {r.active ? 'إيقاف' : 'تفعيل'}
                      </button>
                      <button
                        type="button"
                        className="btn ghost small"
                        disabled={busy}
                        onClick={() => void toggle('change-rtl', r, !r.rtl)}
                      >
                        تبديل RTL
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          );
        }}
      </LoadGate>
    </div>
  );
}
