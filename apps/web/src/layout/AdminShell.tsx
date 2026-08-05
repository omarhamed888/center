import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { MODULE_VIEW_CELLS, navGroups } from '../modules/catalog';
import { useMemo, useState } from 'react';

export function AdminShell() {
  const { principal, canView, allowedCells, logout } = useAuth();
  const navigate = useNavigate();
  const nav = useMemo(() => navGroups(canView), [canView, allowedCells]);
  const [open, setOpen] = useState<Record<string, boolean>>(() => ({}));

  const showDashboard = canView(MODULE_VIEW_CELLS['/'] ?? 'authorization.system');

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
          <p className="brand-sub">لوحة الإدارة · مطابقة النظام القديم</p>
        </div>
        <nav className="nav">
          {showDashboard ? (
            <NavLink to="/" end className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              لوحة التحكم
            </NavLink>
          ) : null}
          {nav.map((group) => {
            const isOpen = open[group.title] ?? true;
            return (
              <div key={group.title} className="nav-group">
                <button
                  type="button"
                  className="nav-group-title btn-reset"
                  onClick={() => setOpen((o) => ({ ...o, [group.title]: !isOpen }))}
                >
                  {group.title}
                  <span>{isOpen ? '▾' : '▸'}</span>
                </button>
                {isOpen
                  ? group.items.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                      >
                        {item.label}
                      </NavLink>
                    ))
                  : null}
              </div>
            );
          })}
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
