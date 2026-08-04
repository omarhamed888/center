import { Link } from 'react-router-dom';
import { getSystemState } from '../api/authorization';
import { PageHeader } from '../components/PageHeader';
import { LoadGate, useAsyncData } from '../hooks/useAsyncData';

export function HomePage() {
  const state = useAsyncData(() => getSystemState(), []);

  return (
    <div>
      <PageHeader
        title="لوحة التحكم"
        subtitle="واجهة React MVP متصلة بـ Nest API على المنفذ 3001"
      />
      <LoadGate state={state}>
        {(data) => (
          <div className="cards">
            <div className="stat-card">
              <div className="stat-label">وضع التنفيذ</div>
              <div className="stat-value">{data.enforcementMode}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">إصدار النظام</div>
              <div className="stat-value">{data.globalVersion}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">إصدار الكتالوج</div>
              <div className="stat-value">{data.catalogVersion}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">آخر تحديث</div>
              <div className="stat-value small">{new Date(data.updatedAt).toLocaleString('ar')}</div>
            </div>
          </div>
        )}
      </LoadGate>
      <div className="panel mt">
        <h2>اختصارات</h2>
        <div className="link-row">
          <Link to="/authorization/job-titles">المسميات الوظيفية</Link>
          <Link to="/people/admins">المشرفون</Link>
          <Link to="/settings/departments">الأقسام</Link>
        </div>
      </div>
    </div>
  );
}
