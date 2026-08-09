import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';

type Props = {
  label: string;
  value: string | number;
  hint?: string;
  to?: string;
  icon?: LucideIcon;
  tone?: 'default' | 'ok' | 'warn' | 'danger' | 'brand';
};

export function KpiCard({ label, value, hint, to, icon: Icon, tone = 'default' }: Props) {
  const inner = (
    <>
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {Icon ? (
          <span className={`kpi-icon kpi-icon--${tone}`} aria-hidden>
            <Icon size={18} strokeWidth={2} />
          </span>
        ) : null}
      </div>
      <div className="kpi-value">{formatValue(value)}</div>
      {hint ? <div className="kpi-hint">{hint}</div> : null}
      {to ? <div className="kpi-link">عرض التفاصيل ←</div> : null}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={`kpi-card kpi-card--${tone} kpi-card--link`}>
        {inner}
      </Link>
    );
  }

  return <div className={`kpi-card kpi-card--${tone}`}>{inner}</div>;
}

function formatValue(value: string | number): string {
  if (typeof value === 'number') {
    return new Intl.NumberFormat('ar-EG').format(value);
  }
  return value;
}
