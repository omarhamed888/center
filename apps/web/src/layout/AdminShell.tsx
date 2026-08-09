import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { MODULE_VIEW_CELLS, navGroups } from '../modules/catalog';
import { navIconForGroup, navIconForPath } from '../modules/navIcons';
import { useEffect, useMemo, useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';

export function AdminShell() {
  const { principal, canView, allowedCells, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const nav = useMemo(() => navGroups(canView), [canView, allowedCells]);
  const [open, setOpen] = useState<Record<string, boolean>>(() => ({}));
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const showDashboard = canView(MODULE_VIEW_CELLS['/'] ?? 'authorization.system');
  const DashIcon = navIconForPath('/');

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('nav-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('nav-open');
    };
  }, [mobileNavOpen]);

  async function onLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className={`shell${mobileNavOpen ? ' shell--nav-open' : ''}`}>
      {mobileNavOpen ? (
        <button
          type="button"
          className="nav-backdrop"
          aria-label="إغلاق القائمة"
          onClick={() => setMobileNavOpen(false)}
        />
      ) : null}

      <aside className="sidebar">
        <div className="brand">
          <NavLink to="/" className="brand-link" onClick={() => setMobileNavOpen(false)}>
            مجموعات التفوق
          </NavLink>
          <p className="brand-sub">لوحة الإدارة</p>
        </div>
        <nav className="nav" aria-label="القائمة الرئيسية">
          {showDashboard ? (
            <NavLink
              to="/"
              end
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              onClick={() => setMobileNavOpen(false)}
            >
              <DashIcon size={16} strokeWidth={2} aria-hidden />
              <span>لوحة التحكم</span>
            </NavLink>
          ) : null}
          {nav.map((group) => {
            if (group.items.length === 1) {
              const item = group.items[0];
              const ItemIcon = navIconForPath(item.to);
              return (
                <NavLink
                  key={group.title}
                  to={item.to}
                  className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                  onClick={() => setMobileNavOpen(false)}
                >
                  <ItemIcon size={16} strokeWidth={2} aria-hidden />
                  <span>{group.title}</span>
                </NavLink>
              );
            }
            const isOpen = open[group.title] ?? true;
            const GroupIcon = navIconForGroup(group.title);
            return (
              <div key={group.title} className="nav-group">
                <button
                  type="button"
                  className="nav-group-title btn-reset"
                  aria-expanded={isOpen}
                  onClick={() => setOpen((o) => ({ ...o, [group.title]: !isOpen }))}
                >
                  <span className="nav-group-label">
                    <GroupIcon size={14} strokeWidth={2} aria-hidden />
                    {group.title}
                  </span>
                  <span className="nav-chevron" aria-hidden>
                    {isOpen ? '▾' : '◂'}
                  </span>
                </button>
                {isOpen
                  ? group.items.map((item) => {
                      const ItemIcon = navIconForPath(item.to);
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                          onClick={() => setMobileNavOpen(false)}
                        >
                          <ItemIcon size={15} strokeWidth={2} aria-hidden />
                          <span>{item.label}</span>
                        </NavLink>
                      );
                    })
                  : null}
              </div>
            );
          })}
        </nav>
      </aside>

      <div className="shell-main">
        <header className="topbar">
          <div className="topbar-start">
            <button
              type="button"
              className="btn ghost icon-btn menu-toggle"
              aria-label={mobileNavOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((v) => !v)}
            >
              {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div className="topbar-identity">
              {principal ? (
                <>
                  <span className="topbar-role">{principalLabel(principal.type)}</span>
                  <span className="muted topbar-id">#{principal.id}</span>
                </>
              ) : null}
            </div>
          </div>
          <button type="button" className="btn ghost logout-btn" onClick={() => void onLogout()}>
            <LogOut size={16} aria-hidden />
            <span>تسجيل الخروج</span>
          </button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function principalLabel(type: string): string {
  if (type === 'admin') return 'مدير';
  if (type === 'teacher') return 'معلم';
  if (type === 'student') return 'طالب';
  return type;
}
