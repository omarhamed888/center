import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { PageHeader } from '../../components/PageHeader';

type Kind = 'teacher' | 'student';

const copy: Record<Kind, { title: string; body: string }> = {
  teacher: {
    title: 'بوابة المعلم',
    body:
      'Nest يدعم تسجيل دخول principal من نوع teacher، لكن واجهات بوابة المعلم (مجموعاتي / حصصي / درجات) لم تُرحَّل بعد كسطح React مستقل. استخدم لوحة الإدارة إن كانت صلاحياتك تسمح، أو راجع المرحلة 7.',
  },
  student: {
    title: 'بوابة الطالب',
    body:
      'Nest يدعم تسجيل دخول principal من نوع student، لكن بوابة الطالب العامة (جدول / مدفوعات / درجات) مؤجّلة — نطاق PHP كبير. لا تُبنَى هنا كهيكل نصف مكتمل.',
  },
};

export function PortalStubPage({ kind }: { kind: Kind }) {
  const { principal, logout } = useAuth();
  const text = copy[kind];

  return (
    <div className="portal-stub">
      <PageHeader
        title={text.title}
        subtitle="مرحلة 6 — مسار احتياطي موثّق (ليس بوابة كاملة)"
        actions={
          <button type="button" className="btn ghost" onClick={() => void logout()}>
            تسجيل الخروج
          </button>
        }
      />
      <div className="panel stack">
        <p>{text.body}</p>
        {principal ? (
          <p className="muted">
            الجلسة الحالية: {principal.type} #{principal.id}
          </p>
        ) : null}
        {principal?.type === 'admin' ? (
          <p>
            <Link className="module-chip" to="/">
              العودة للوحة الإدارة
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
