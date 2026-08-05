import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { studentSummary, teacherSummary, type StudentSummary, type TeacherSummary } from '../../api/portal';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';

type Kind = 'teacher' | 'student';

export function PortalHomePage({ kind }: { kind: Kind }) {
  const { principal, logout } = useAuth();
  const wrongPrincipal = principal && principal.type !== kind && principal.type !== 'admin';
  const state = useAsyncData<TeacherSummary | StudentSummary>(
    () => (kind === 'teacher' ? teacherSummary() : studentSummary()),
    [kind, principal?.id, principal?.type],
  );

  return (
    <div className="portal-stub">
      <PageHeader
        title={kind === 'teacher' ? 'بوابة المعلم' : 'بوابة الطالب'}
        subtitle="ملخص ذاتي من Nest (جلسة فقط — بدون خلايا صلاحية جديدة)"
        actions={
          <button type="button" className="btn ghost" onClick={() => void logout()}>
            تسجيل الخروج
          </button>
        }
      />

      {principal ? (
        <p className="muted">
          الجلسة: {principal.type} #{principal.id}
        </p>
      ) : null}

      {wrongPrincipal ? (
        <div className="alert error">
          هذه البوابة مخصصة لـ {kind}. جلستك الحالية من نوع {principal?.type}.
        </div>
      ) : null}

      {principal?.type === 'admin' ? (
        <p>
          <Link className="module-chip" to="/">
            العودة للوحة الإدارة
          </Link>
        </p>
      ) : null}

      {!wrongPrincipal ? (
        <LoadGate state={state}>
          {(data) => (
            <div className="stack">
              <div className="panel">
                <h2>الملف الشخصي</h2>
                {data.profile ? (
                  <dl className="kv">
                    <div><dt>الاسم</dt><dd>{data.profile.name}</dd></div>
                    <div><dt>الكود</dt><dd>{data.profile.code}</dd></div>
                    <div><dt>اسم المستخدم</dt><dd>{data.profile.user_name ?? '—'}</dd></div>
                    <div><dt>الهاتف</dt><dd>{data.profile.phone ?? '—'}</dd></div>
                    <div><dt>البريد</dt><dd>{data.profile.email ?? '—'}</dd></div>
                    <div>
                      <dt>الحالة</dt>
                      <dd>
                        <span className={data.profile.active ? 'badge ok' : 'badge off'}>
                          {data.profile.active ? 'نشط' : 'موقوف'}
                        </span>
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="muted">لا يتوفر ملف شخصي لهذا النوع من الجلسة.</p>
                )}
              </div>

              <div className="panel">
                <h2>{kind === 'teacher' ? 'مجموعاتي / المواد' : 'مجموعاتي'}</h2>
                {kind === 'teacher' ? (
                  <TeacherGroupsTable data={data as TeacherSummary} />
                ) : null}
                {kind === 'student' && 'groups' in data ? (
                  <DataTable
                    rows={data.groups}
                    empty="لست مسجلاً في أي مجموعة حالياً."
                    rowKey={(row) => row.group_id}
                    columns={[
                      { key: 'group', header: 'المجموعة', render: (r) => r.group_name },
                      { key: 'year', header: 'العام', render: (r) => r.academic_year_id ?? '—' },
                    ]}
                  />
                ) : null}
              </div>

              {kind === 'student' ? (
                <StudentNotificationsBlock data={data as StudentSummary} />
              ) : null}

              <p className="muted hint">
                بوابة مصغّرة فقط (ملف + قائمة مفيدة). جداول الحضور/الدرجات/المدفوعات الكاملة مؤجّلة لمرحلة لاحقة.
              </p>
            </div>
          )}
        </LoadGate>
      ) : null}
    </div>
  );
}

function TeacherGroupsTable({ data }: { data: TeacherSummary }) {
  return (
    <DataTable
      rows={data.groups}
      empty="لا توجد مجموعات مرتبطة بهذا المعلم."
      rowKey={(row, i) => `${row.group_id}:${row.subject_id ?? i}`}
      columns={[
        { key: 'group', header: 'المجموعة', render: (r) => r.group_name },
        { key: 'subject', header: 'المادة', render: (r) => r.subject_name ?? '—' },
        { key: 'year', header: 'العام', render: (r) => r.academic_year_id ?? '—' },
      ]}
    />
  );
}

function StudentNotificationsBlock({ data }: { data: StudentSummary }) {
  const notifications = data.notifications;
  return (
    <div className="panel">
      <h2>الإشعارات ({notifications.unread_count} غير مقروء)</h2>
      <DataTable
        rows={notifications.recent}
        empty="لا إشعارات."
        rowKey={(row) => row.id}
        columns={[
          {
            key: 'seen',
            header: 'الحالة',
            render: (r) => (
              <span className={r.seen ? 'badge off' : 'badge ok'}>
                {r.seen ? 'مقروء' : 'جديد'}
              </span>
            ),
          },
          { key: 'msg', header: 'الرسالة', render: (r) => r.message },
          { key: 'at', header: 'التاريخ', render: (r) => r.created_at ?? '—' },
        ]}
      />
    </div>
  );
}
