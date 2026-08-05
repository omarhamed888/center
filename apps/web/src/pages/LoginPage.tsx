import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { PrincipalType } from '../api/types';

function homeForPrincipal(type: PrincipalType, fallback: string): string {
  if (type === 'teacher') return '/portal/teacher';
  if (type === 'student') return '/portal/student';
  return fallback || '/';
}

export function LoginPage() {
  const { token, principal, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('superadmin');
  const [password, setPassword] = useState('nest-php-laravel-fixture');
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && token && principal) {
    const from = (location.state as { from?: string } | null)?.from ?? '/';
    return <Navigate to={homeForPrincipal(principal.type, from)} replace />;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const loggedIn = await login(identifier.trim(), password, remember);
      const from = (location.state as { from?: string } | null)?.from ?? '/';
      navigate(homeForPrincipal(loggedIn.type, from), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(`${err.message} (${err.status})`);
      } else if (err instanceof Error) {
        setError(`${err.message} — تحقق من تشغيل Nest على :3001 وCORS/الوكيل.`);
      } else {
        setError('تعذر تسجيل الدخول.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={(e) => void onSubmit(e)}>
        <div className="login-brand">مجموعات التفوق</div>
        <p className="muted">تسجيل الدخول إلى واجهة Nest الإدارية</p>
        {error ? <div className="alert error">{error}</div> : null}
        <label className="field">
          <span>المعرّف</span>
          <input
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label className="field">
          <span>كلمة المرور</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
          />
          <span>تذكرني</span>
        </label>
        <button className="btn primary" type="submit" disabled={submitting}>
          {submitting ? 'جاري الدخول…' : 'دخول'}
        </button>
        <p className="hint muted">
          نسيت كلمة المرور؟ البريد العام غير مفعّل (SMTP Crypt). يمكن للمشرف تعيين كلمة مرور الطالب من
          المستخدمون → الطلاب → «كلمة المرور».
        </p>
        <p className="hint">محلي: superadmin / nest-php-laravel-fixture</p>
      </form>
    </div>
  );
}
