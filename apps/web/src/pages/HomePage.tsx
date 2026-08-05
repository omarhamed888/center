import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { getSystemState } from '../api/authorization';
import { PageHeader } from '../components/PageHeader';
import { LoadGate, useAsyncData } from '../hooks/useAsyncData';
import { modules, navGroups } from '../modules/catalog';

type DashboardMetrics = {
  counts: {
    admins: number;
    teachers: number;
    students: number;
    students_active?: number;
    students_with_group?: number;
    students_without_group?: number;
    groups: number;
    classrooms?: number;
  };
  funds?: number;
  expenses?: number;
  ratio?: number;
  student_ratio?: number;
};

export function HomePage() {
  const state = useAsyncData(async () => {
    const [authz, metrics] = await Promise.all([
      getSystemState(),
      apiFetch<DashboardMetrics>('/dashboard/metrics'),
    ]);
    return { authz, metrics };
  }, []);
  const groups = navGroups();

  return (
    <div>
      <PageHeader
        title="لوحة التحكم"
        subtitle={`مطابقة النظام القديم · ${modules.length} شاشة مربوطة بـ Nest`}
      />
      <LoadGate state={state}>
        {(data) => (
          <div className="cards">
            <div className="stat-card">
              <div className="stat-label">المدراء</div>
              <div className="stat-value">{data.metrics.counts.admins}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">المدرسين</div>
              <div className="stat-value">{data.metrics.counts.teachers}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">الطلاب</div>
              <div className="stat-value">{data.metrics.counts.students}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">المجموعات</div>
              <div className="stat-value">{data.metrics.counts.groups}</div>
            </div>
            {data.metrics.counts.classrooms != null && (
              <div className="stat-card">
                <div className="stat-label">القاعات</div>
                <div className="stat-value">{data.metrics.counts.classrooms}</div>
              </div>
            )}
            {data.metrics.funds != null && (
              <div className="stat-card">
                <div className="stat-label">الإيرادات (6 أشهر)</div>
                <div className="stat-value">{data.metrics.funds}</div>
              </div>
            )}
            {data.metrics.expenses != null && (
              <div className="stat-card">
                <div className="stat-label">المصروفات (6 أشهر)</div>
                <div className="stat-value">{data.metrics.expenses}</div>
              </div>
            )}
            <div className="stat-card">
              <div className="stat-label">وضع التفويض</div>
              <div className="stat-value small">{data.authz.enforcementMode}</div>
            </div>
          </div>
        )}
      </LoadGate>
      <div className="home-modules">
        {groups.map((group) => (
          <div key={group.title} className="panel mt">
            <h2>{group.title}</h2>
            <div className="link-row">
              {group.items.map((item) => (
                <Link key={item.to} to={item.to} className="module-chip">
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
