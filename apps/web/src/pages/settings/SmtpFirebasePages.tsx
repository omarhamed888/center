import { useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { PageHeader } from '../../components/PageHeader';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';

export function SmtpSettingsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    mail_host: '',
    mail_port: '587',
    mail_useremail: '',
    mail_encryption: 'tls',
    mail_password: '',
  });
  const state = useAsyncData(async () => {
    const data = await apiFetch<Record<string, unknown>>('/settings/general', { query: { locale: 'ar' } });
    const smtp = (data.smtp ?? {}) as Record<string, string>;
    setForm((f) => ({
      ...f,
      mail_host: smtp.mail_host ?? '',
      mail_port: smtp.mail_port ?? '587',
      mail_useremail: smtp.mail_useremail ?? '',
      mail_encryption: smtp.mail_encryption ?? 'tls',
      mail_password: '',
    }));
    return data;
  }, [reloadKey]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const smtp: Record<string, string> = {
        mail_host: form.mail_host,
        mail_port: form.mail_port,
        mail_useremail: form.mail_useremail,
        mail_encryption: form.mail_encryption,
      };
      await apiFetch('/settings/general', { method: 'PUT', body: { locale: 'ar', smtp } });
      setMessage('تم حفظ إعدادات SMTP.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="إعداد إرسال البريد" subtitle="بيانات البريد الذي يستخدمه النظام لإرسال الرسائل." />
      <LoadGate state={state}>
        {() => (
          <form className="form-grid panel" onSubmit={(e) => void onSave(e)}>
            <label className="field"><span>Host *</span><input required value={form.mail_host} onChange={(e) => setForm((f) => ({ ...f, mail_host: e.target.value }))} /></label>
            <label className="field"><span>Port *</span><input required value={form.mail_port} onChange={(e) => setForm((f) => ({ ...f, mail_port: e.target.value }))} /></label>
            <label className="field"><span>Email *</span><input type="email" required value={form.mail_useremail} onChange={(e) => setForm((f) => ({ ...f, mail_useremail: e.target.value }))} /></label>
            <label className="field"><span>Encryption *</span><select value={form.mail_encryption} onChange={(e) => setForm((f) => ({ ...f, mail_encryption: e.target.value }))}><option value="tls">tls</option><option value="ssl">ssl</option></select></label>
            <label className="field"><span>Password</span><input type="password" disabled value="" placeholder="معطّل حتى Crypt parity في Nest" /></label>
            <p className="muted full">كلمة مرور SMTP لا تُرسل حاليًا — Nest يرفضها حتى اكتمال تشفير Laravel Crypt.</p>
            <div className="form-actions"><button className="btn primary" type="submit" disabled={busy}>حفظ</button></div>
          </form>
        )}
      </LoadGate>
      {message ? <div className="alert info">{message}</div> : null}
    </div>
  );
}

export function FirebaseSettingsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    project_id: '',
    sender_id: '',
    app_id: '',
    api_key: '',
  });
  const state = useAsyncData(async () => {
    const data = await apiFetch<Record<string, unknown>>('/settings/general', { query: { locale: 'ar' } });
    const fb = (data.firebase ?? {}) as Record<string, string>;
    setForm((f) => ({
      ...f,
      project_id: fb.project_id ?? '',
      sender_id: fb.sender_id ?? '',
      app_id: fb.app_id ?? '',
      api_key: '',
    }));
    return data;
  }, [reloadKey]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const firebase: Record<string, string> = {
        project_id: form.project_id,
        sender_id: form.sender_id,
        app_id: form.app_id,
      };
      if (form.api_key.trim()) firebase.api_key = form.api_key;
      await apiFetch('/settings/general', { method: 'PUT', body: { locale: 'ar', firebase } });
      setMessage('تم حفظ إعدادات Firebase.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="إعداد إشعارات التطبيق" subtitle="بيانات ربط النظام بخدمة إرسال الإشعارات." />
      <LoadGate state={state}>
        {() => (
          <form className="form-grid panel" onSubmit={(e) => void onSave(e)}>
            <label className="field"><span>Project ID *</span><input required value={form.project_id} onChange={(e) => setForm((f) => ({ ...f, project_id: e.target.value }))} /></label>
            <label className="field"><span>Sender ID *</span><input required value={form.sender_id} onChange={(e) => setForm((f) => ({ ...f, sender_id: e.target.value }))} /></label>
            <label className="field"><span>App ID *</span><input required value={form.app_id} onChange={(e) => setForm((f) => ({ ...f, app_id: e.target.value }))} /></label>
            <label className="field"><span>API Key (اختياري للتحديث)</span><input type="password" value={form.api_key} onChange={(e) => setForm((f) => ({ ...f, api_key: e.target.value }))} /></label>
            <div className="form-actions"><button className="btn primary" type="submit" disabled={busy}>حفظ</button></div>
          </form>
        )}
      </LoadGate>
      {message ? <div className="alert info">{message}</div> : null}
    </div>
  );
}
