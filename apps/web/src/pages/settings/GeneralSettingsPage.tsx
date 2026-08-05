import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { PageHeader } from '../../components/PageHeader';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';

type GeneralSettings = {
  locale?: string;
  site_name?: string;
  site_description?: string;
  site_keywords?: string;
  site_logo?: string | null;
  site_icon?: string | null;
  site_background_image?: string | null;
  smtp?: Record<string, string>;
  firebase?: Record<string, string>;
  [key: string]: unknown;
};

export function GeneralSettingsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    locale: 'ar',
    site_name: '',
    site_description: '',
    site_keywords: '',
  });
  const state = useAsyncData(async () => {
    const data = await apiFetch<GeneralSettings>('/settings/general', { query: { locale: 'ar' } });
    setForm({
      locale: data.locale ?? 'ar',
      site_name: data.site_name ?? '',
      site_description: data.site_description ?? '',
      site_keywords: data.site_keywords ?? '',
    });
    return data;
  }, [reloadKey]);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch('/settings/general', { method: 'PUT', body: form });
      setMessage('تم حفظ الإعدادات العامة.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="الإعدادات العامة" subtitle="GET/PUT /settings/general" />
      <LoadGate state={state}>
        {(data) => (
          <div>
            <form className="form-grid panel" onSubmit={(e) => void onSave(e)}>
              <label className="field">
                <span>اللغة</span>
                <select
                  value={form.locale}
                  onChange={(e) => setForm((f) => ({ ...f, locale: e.target.value }))}
                >
                  <option value="ar">ar</option>
                  <option value="en">en</option>
                  <option value="de">de</option>
                </select>
              </label>
              <label className="field">
                <span>اسم الموقع</span>
                <input
                  value={form.site_name}
                  required
                  onChange={(e) => setForm((f) => ({ ...f, site_name: e.target.value }))}
                />
              </label>
              <label className="field full">
                <span>الوصف</span>
                <textarea
                  rows={3}
                  value={form.site_description}
                  required
                  onChange={(e) => setForm((f) => ({ ...f, site_description: e.target.value }))}
                />
              </label>
              <label className="field full">
                <span>الكلمات المفتاحية</span>
                <input
                  value={form.site_keywords}
                  required
                  onChange={(e) => setForm((f) => ({ ...f, site_keywords: e.target.value }))}
                />
              </label>
              <div className="form-actions">
                <button className="btn primary" type="submit" disabled={busy}>
                  حفظ
                </button>
              </div>
            </form>
            {message ? <div className="alert info">{message}</div> : null}
            <div className="panel mt">
              <h2>الاستجابة الحالية</h2>
              <pre className="json-block">{JSON.stringify(data, null, 2)}</pre>
            </div>
          </div>
        )}
      </LoadGate>
    </div>
  );
}
