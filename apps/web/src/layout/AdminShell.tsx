import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const nav = [
  {
    title: 'التفويض',
    items: [
      { to: '/authorization/job-titles', label: 'المسميات الوظيفية' },
      { to: '/authorization/roles', label: 'الأدوار' },
      { to: '/authorization/principals', label: 'المسؤولون' },
      { to: '/authorization/audit', label: 'سجل التدقيق' },
    ],
  },
  {
    title: 'الأشخاص',
    items: [
      { to: '/people/admins', label: 'المشرفون' },
      { to: '/people/teachers', label: 'المعلمون' },
      { to: '/people/students', label: 'الطلاب' },
    ],
  },
  {
    title: 'الإعدادات',
    items: [{ to: '/settings/departments', label: 'الأقسام' }],
  },
];

export function AdminShell() {
  const { principal, logout } = useAuth();
  const navigate = useNavigate();

  async function onLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <NavLink to="/" className="brand-link">
            مجموعات التفوق
          </NavLink>
          <p className="brand-sub">لوحة الإدارة · Nest</p>
        </div>
        <nav className="nav">
          {nav.map((group) => (
            <div key={group.title} className="nav-group">
              <div className="nav-group-title">{group.title}</div>
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="shell-main">
        <header className="topbar">
          <div>
            {principal ? (
              <span className="muted">
                {principal.type} #{principal.id}
              </span>
            ) : null}
          </div>
          <button type="button" className="btn ghost" onClick={() => void onLogout()}>
            تسجيل الخروج
          </button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
