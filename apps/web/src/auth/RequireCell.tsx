import { useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { MODULE_VIEW_CELLS } from '../modules/catalog';
import type { ReactNode } from 'react';

function resourceKeyForPath(pathname: string): string | null {
  const path = pathname === '/' ? '/' : pathname.replace(/\/$/, '') || '/';
  if (MODULE_VIEW_CELLS[path]) return MODULE_VIEW_CELLS[path];
  // Nested detail routes inherit the parent module cell.
  if (path.startsWith('/student-affairs/group-sessions/')) {
    return MODULE_VIEW_CELLS['/student-affairs/group-sessions'] ?? null;
  }
  return null;
}

/** Soft-gate a route by its catalog view cell (API still enforces). */
export function RequireCell({ children }: { children: ReactNode }) {
  const { allowedCells, canView, loading } = useAuth();
  const location = useLocation();
  const resourceKey = resourceKeyForPath(location.pathname);

  if (loading || allowedCells === null) {
    return (
      <div className="panel loading-panel" role="status">
        <span className="spinner" aria-hidden />
        <span>جاري التحقق من الصلاحيات…</span>
      </div>
    );
  }

  // Fail closed: admin routes without a MODULE_VIEW_CELLS entry are denied.
  if (!resourceKey || !canView(resourceKey)) {
    return (
      <div className="panel empty" role="alert">
        <h1 style={{ marginTop: 0 }}>غير مصرح</h1>
        <p className="muted">
          {!resourceKey
            ? 'هذه الصفحة غير مربوطة بخلية صلاحية في الكتالوج.'
            : `ليس لديك صلاحية عرض هذه الصفحة (${resourceKey}:view).`}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
