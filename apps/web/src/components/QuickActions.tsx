import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  UserPlus,
  UserRound,
  UsersRound,
  ScrollText,
  Wallet,
  CircleDollarSign,
  FileUp,
} from 'lucide-react';

type Action = {
  to: string;
  label: string;
  icon: LucideIcon;
  tone?: 'brand' | 'ok' | 'warn';
};

const ACTIONS: Action[] = [
  { to: '/users/students', label: 'إضافة طالب', icon: UserPlus, tone: 'brand' },
  { to: '/users/teachers', label: 'إضافة معلم', icon: UserRound },
  { to: '/student-affairs/groups', label: 'إنشاء مجموعة', icon: UsersRound },
  { to: '/student-affairs/exam-enrollment', label: 'تسجيل امتحان', icon: ScrollText },
  { to: '/financial/student-transactions', label: 'تسجيل دفعة', icon: Wallet, tone: 'ok' },
  { to: '/financial/expenses', label: 'إضافة مصروف', icon: CircleDollarSign, tone: 'warn' },
  { to: '/users/students', label: 'استيراد Excel', icon: FileUp },
];

export function QuickActions() {
  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h2>إجراءات سريعة</h2>
        <p className="muted">اختصارات للعمليات اليومية الأكثر استخدامًا</p>
      </div>
      <div className="quick-actions">
        {ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={`${action.to}:${action.label}`}
              to={action.to}
              className={`quick-action quick-action--${action.tone ?? 'default'}`}
            >
              <span className="quick-action-icon" aria-hidden>
                <Icon size={20} strokeWidth={2} />
              </span>
              <span>{action.label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
