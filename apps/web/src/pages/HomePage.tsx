import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Users,
  UserRound,
  UserCog,
  UsersRound,
  DoorOpen,
  Wallet,
  CircleDollarSign,
  UserX,
  CalendarDays,
  TrendingUp,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { PageHeader } from '../components/PageHeader';
import { KpiCard } from '../components/KpiCard';
import { QuickActions } from '../components/QuickActions';
import { LoadGate, useAsyncData } from '../hooks/useAsyncData';

type MonthBuckets = {
  paid: number[];
  discounted: number[];
  exempt?: number[];
  bonus?: number[];
};

type DashboardMetrics = {
  academic_year_id?: string | null;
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
  student_chart?: MonthBuckets;
  teacher_chart?: MonthBuckets;
  funds?: number;
  expenses?: number;
  ratio?: number;
  student_ratio?: number;
  payment_ratio?: number;
  active_students_payments?: number;
  not_active_students_payments?: number;
  window?: { start_date: string; end_date: string };
};

type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  group_id?: string;
};

const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const PIE_COLORS = ['#0f4c3a', '#c45c26', '#5b7c99'];

function formatMoney(n: number | undefined): string {
  if (n == null || Number.isNaN(n)) return '—';
  return new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 }).format(n);
}

function monthSeries(chart: MonthBuckets | undefined, keys: Array<'paid' | 'discounted' | 'exempt' | 'bonus'>) {
  if (!chart) return [];
  return MONTHS_AR.map((name, i) => {
    const month = i + 1;
    const row: Record<string, string | number> = { name, month };
    for (const key of keys) {
      const arr = chart[key];
      row[key] = Array.isArray(arr) ? Number(arr[month] ?? 0) : 0;
    }
    return row;
  });
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function formatEventWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('ar-EG', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function HomePage() {
  const range = useMemo(() => {
    const start = new Date();
    const end = new Date();
    end.setDate(end.getDate() + 14);
    return { start: isoDate(start), end: isoDate(end) };
  }, []);

  const state = useAsyncData(async () => {
    const [metrics, calendar] = await Promise.all([
      apiFetch<DashboardMetrics>('/dashboard/metrics'),
      apiFetch<{ data?: CalendarEvent[] }>('/dashboard/calendar-events', {
        query: { start: range.start, end: range.end },
      }),
    ]);
    return {
      metrics,
      events: Array.isArray(calendar?.data) ? calendar.data : [],
    };
  }, [range.start, range.end]);

  return (
    <div className="dashboard">
      <PageHeader
        title="لوحة التحكم"
        subtitle="مركز التشغيل اليومي — مؤشرات حقيقية مع انتقال مباشر للتقارير"
      />

      <QuickActions />

      <LoadGate state={state}>
        {(data) => {
          const m = data.metrics;
          const c = m.counts;
          const studentBars = monthSeries(m.student_chart, ['paid', 'discounted', 'exempt']);
          const teacherBars = monthSeries(m.teacher_chart, ['paid', 'discounted', 'bonus']);
          const fundsExpense = [
            { name: 'إيرادات', value: Number(m.funds ?? 0) },
            { name: 'مصروفات', value: Number(m.expenses ?? 0) },
          ];
          const enrollment = [
            { name: 'بمجموعة', value: Number(c.students_with_group ?? 0) },
            { name: 'بدون مجموعة', value: Number(c.students_without_group ?? 0) },
          ];
          const upcoming = [...data.events]
            .sort((a, b) => String(a.start).localeCompare(String(b.start)))
            .slice(0, 8);

          return (
            <div className="dashboard-stack">
              <section className="dash-section">
                <div className="dash-section-head">
                  <h2>مؤشرات سريعة</h2>
                  <p className="muted">اضغط أي بطاقة للانتقال للتقرير أو الصفحة المرتبطة</p>
                </div>
                <div className="kpi-grid">
                  <KpiCard
                    label="الطلاب"
                    value={c.students}
                    hint={c.students_active != null ? `${c.students_active} نشط` : undefined}
                    to="/reports/students"
                    icon={Users}
                    tone="brand"
                  />
                  <KpiCard label="المعلمون" value={c.teachers} to="/reports/teachers" icon={UserRound} />
                  <KpiCard label="المدراء" value={c.admins} to="/users/admins" icon={UserCog} />
                  <KpiCard label="المجموعات" value={c.groups} to="/student-affairs/groups" icon={UsersRound} tone="ok" />
                  <KpiCard
                    label="القاعات"
                    value={c.classrooms ?? 0}
                    to="/settings/classrooms"
                    icon={DoorOpen}
                  />
                  <KpiCard
                    label="إيرادات (6 أشهر)"
                    value={formatMoney(m.funds)}
                    hint={m.window ? `${m.window.start_date} → ${m.window.end_date}` : undefined}
                    to="/reports/students-payments"
                    icon={Wallet}
                    tone="ok"
                  />
                  <KpiCard
                    label="مصروفات (6 أشهر)"
                    value={formatMoney(m.expenses)}
                    to="/reports/center-expenses"
                    icon={CircleDollarSign}
                    tone="warn"
                  />
                  <KpiCard
                    label="طلاب بدون مجموعة"
                    value={c.students_without_group ?? 0}
                    hint={m.student_ratio != null ? `نسبة الالتحاق ${m.student_ratio}%` : undefined}
                    to="/reports/students-without-groups"
                    icon={UserX}
                    tone="danger"
                  />
                  <KpiCard
                    label="ربح / مصروف"
                    value={m.ratio != null ? `${m.ratio}%` : '—'}
                    hint="نسبة الإيرادات إلى المصروفات"
                    to="/reports/track-financials"
                    icon={TrendingUp}
                  />
                </div>
              </section>

              <section className="dash-charts">
                <article className="panel chart-panel">
                  <div className="dash-section-head">
                    <h2>إيرادات الطلاب خلال السنة</h2>
                    <Link className="text-link" to="/reports/students-payments">
                      تقرير المدفوعات
                    </Link>
                  </div>
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart data={studentBars} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e6ebe8" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-25} textAnchor="end" height={50} />
                        <YAxis tick={{ fontSize: 11 }} width={48} />
                        <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                        <Legend />
                        <Bar dataKey="paid" name="مدفوع" fill="#0f4c3a" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="discounted" name="خصم" fill="#5b7c99" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="exempt" name="إعفاء" fill="#c4b5a0" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </article>

                <article className="panel chart-panel">
                  <div className="dash-section-head">
                    <h2>مدفوعات المعلمين خلال السنة</h2>
                    <Link className="text-link" to="/reports/teachers-payments">
                      تقرير المعلمين
                    </Link>
                  </div>
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart data={teacherBars} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e6ebe8" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-25} textAnchor="end" height={50} />
                        <YAxis tick={{ fontSize: 11 }} width={48} />
                        <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                        <Legend />
                        <Bar dataKey="paid" name="مدفوع" fill="#1f6f55" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="discounted" name="خصم" fill="#8aa4b8" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="bonus" name="مكافأة" fill="#d4a017" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </article>

                <article className="panel chart-panel">
                  <div className="dash-section-head">
                    <h2>إيرادات مقابل مصروفات</h2>
                    <Link className="text-link" to="/reports/track-financials">
                      التتبع المالي
                    </Link>
                  </div>
                  <div className="chart-box chart-box--pie">
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie data={fundsExpense} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={3}>
                          {fundsExpense.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </article>

                <article className="panel chart-panel">
                  <div className="dash-section-head">
                    <h2>توزيع التحاق الطلاب</h2>
                    <Link className="text-link" to="/reports/students-with-groups">
                      تقرير المجموعات
                    </Link>
                  </div>
                  <div className="chart-box chart-box--pie">
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie data={enrollment} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={3}>
                          {enrollment.map((_, i) => (
                            <Cell key={i} fill={i === 0 ? '#0f4c3a' : '#c45c26'} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </article>
              </section>

              <section className="dash-split">
                <article className="panel">
                  <div className="dash-section-head">
                    <h2>
                      <CalendarDays size={18} className="inline-icon" /> الحصص القادمة
                    </h2>
                    <Link className="text-link" to="/reports/schedules">
                      تقرير الجداول
                    </Link>
                  </div>
                  {upcoming.length === 0 ? (
                    <div className="empty soft">لا توجد حصص مجدولة خلال الأسبوعين القادمين.</div>
                  ) : (
                    <ul className="event-list">
                      {upcoming.map((ev) => (
                        <li key={ev.id}>
                          <div>
                            <strong>{ev.title}</strong>
                            <div className="muted small">{formatEventWhen(ev.start)}</div>
                          </div>
                          {ev.group_id ? (
                            <Link className="btn ghost small" to="/student-affairs/group-sessions">
                              الحصص
                            </Link>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>

                <article className="panel">
                  <div className="dash-section-head">
                    <h2>اختصارات التقارير</h2>
                  </div>
                  <div className="report-shortcuts">
                    {[
                      { to: '/reports/attendance-absence', label: 'الحضور والغياب' },
                      { to: '/reports/daily-follow-up', label: 'المتابعة اليومية' },
                      { to: '/reports/students-grades', label: 'درجات الطلاب' },
                      { to: '/reports/exam-grades', label: 'درجات الامتحانات' },
                      { to: '/reports/statistics', label: 'الإحصائيات' },
                      { to: '/reports/full-report', label: 'التقرير الشامل' },
                      { to: '/sheets/late-dues', label: 'الاستحقاقات المتأخرة' },
                      { to: '/financial/student-transactions', label: 'معاملات الطلاب' },
                    ].map((item) => (
                      <Link key={item.to} to={item.to} className="report-chip">
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </article>
              </section>
            </div>
          );
        }}
      </LoadGate>
    </div>
  );
}
