import { useMemo, useState } from 'react';
import { FileDown, Plus, ReceiptText, Save, Trash2 } from 'lucide-react';
import { ApiError, apiFetchBlob } from '../../api/client';
import { createResource, deleteResource, listResource, type NamedRow } from '../../api/crud';
import { confirmDelete } from '../../components/confirmDelete';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { StatusBanner, messageTone } from '../../components/StatusBanner';
import { rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';

type PaymentLine = {
  teacher_id: string;
  group_id: string;
  subject_id: string;
  amount: string;
  paid: string;
  bonus: string;
  discounted: string;
  payment_status_id: string;
  payment_type: string;
};

type TeacherTransactionRow = NamedRow & {
  academic_year_name?: unknown;
  billing_month?: unknown;
  total_amount?: unknown;
  total_bonus?: unknown;
  total_discounted?: unknown;
  total_paid?: unknown;
  total_total?: unknown;
};

const emptyLine = (): PaymentLine => ({
  teacher_id: '',
  group_id: '',
  subject_id: '',
  amount: '0',
  paid: '0',
  bonus: '0',
  discounted: '0',
  payment_status_id: '',
  payment_type: 'salary',
});

const moneyFormatter = new Intl.NumberFormat('ar-EG', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function TeacherTransactionsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const { options } = useOptions(['academicYears', 'teachers', 'groups', 'subjects', 'paymentStatuses']);
  const [form, setForm] = useState({
    academic_year_id: '',
    billing_month: new Date().toISOString().slice(0, 7),
  });
  const [lines, setLines] = useState<PaymentLine[]>([emptyLine()]);
  const state = useAsyncData(
    () => listResource<TeacherTransactionRow>('/financials/teacher-transactions', { limit: 100 }),
    [reloadKey],
  );

  const totals = useMemo(() => {
    const sum = (key: 'amount' | 'paid' | 'bonus' | 'discounted') =>
      lines.reduce((total, line) => total + (Number(line[key]) || 0), 0);
    const amount = sum('amount');
    const bonus = sum('bonus');
    const discounted = sum('discounted');
    return {
      amount,
      bonus,
      discounted,
      paid: sum('paid'),
      net: amount - discounted + bonus,
    };
  }, [lines]);

  function updateLine(index: number, values: Partial<PaymentLine>) {
    setLines((rows) => rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...values } : row)));
  }

  async function onCreate(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setIsError(false);
    try {
      await createResource('/financials/teacher-transactions', {
        ...form,
        lines: lines.map((line) => ({
          teacher_id: line.teacher_id,
          group_id: line.group_id || null,
          subject_id: line.subject_id || null,
          amount: Number(line.amount),
          paid: Number(line.paid),
          bonus: Number(line.bonus),
          discounted: Number(line.discounted),
          payment_status_id: line.payment_status_id,
          payment_type: line.payment_type,
        })),
      });
      setMessage('تم حفظ دفعة المدرس بنجاح.');
      setReloadKey((key) => key + 1);
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof ApiError ? error.message : 'تعذر حفظ الدفعة.');
    } finally {
      setBusy(false);
    }
  }

  async function downloadPdf(id: string) {
    setMessage(null);
    setIsError(false);
    try {
      const { blob, filename } = await apiFetchBlob(`/financials/teacher-transactions/${id}/pdf`);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename ?? 'teacher-payment.pdf';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof ApiError ? error.message : 'تعذر تنزيل ملف الدفعة.');
    }
  }

  async function removeTransaction(row: TeacherTransactionRow) {
    if (!row.id) return;
    const subject = `${String(row.academic_year_name ?? 'دفعة مدرس')} — ${formatBillingMonth(row.billing_month)}`;
    if (!(await confirmDelete({ title: 'حذف دفعة المدرسين', subject }))) return;
    setBusy(true);
    setMessage(null);
    setIsError(false);
    try {
      await deleteResource('/financials/teacher-transactions', String(row.id));
      setMessage('تم حذف الدفعة.');
      setReloadKey((key) => key + 1);
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof ApiError ? error.message : 'تعذر حذف الدفعة.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="teacher-payments-page">
      <PageHeader
        title="دفعات المدرسين"
        subtitle="سجّل مستحقات المدرسين وحوافزهم وخصوماتهم لكل شهر."
      />

      <form className="teacher-payment-form" onSubmit={(event) => void onCreate(event)}>
        <section className="panel teacher-payment-period">
          <div className="section-title-row">
            <div>
              <h2>فترة الدفع</h2>
              <p className="muted">اختر العام الدراسي والشهر الخاص بهذه الدفعة.</p>
            </div>
            <ReceiptText size={22} aria-hidden />
          </div>
          <div className="teacher-payment-period-grid">
            <label className="field">
              <span>العام الدراسي *</span>
              <select
                required
                value={form.academic_year_id}
                onChange={(event) => setForm((current) => ({ ...current, academic_year_id: event.target.value }))}
              >
                <option value="">اختر العام الدراسي</option>
                {(options.academicYears ?? []).map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>شهر الدفعة *</span>
              <input
                type="month"
                required
                value={form.billing_month}
                onChange={(event) => setForm((current) => ({ ...current, billing_month: event.target.value }))}
              />
            </label>
          </div>
        </section>

        <section className="panel teacher-payment-lines">
          <div className="section-title-row">
            <div>
              <h2>بنود الدفع</h2>
              <p className="muted">أضف بندًا مستقلًا لكل مدرس أو مجموعة أو مادة.</p>
            </div>
            <button type="button" className="btn ghost" onClick={() => setLines((rows) => [...rows, emptyLine()])}>
              <Plus size={17} aria-hidden />
              إضافة بند
            </button>
          </div>

          <div className="teacher-payment-line-list">
            {lines.map((line, index) => (
              <article className="teacher-payment-line" key={index}>
                <header>
                  <strong>بند الدفع {index + 1}</strong>
                  <button
                    type="button"
                    className="btn ghost small danger"
                    disabled={lines.length === 1}
                    onClick={() => setLines((rows) => rows.filter((_, rowIndex) => rowIndex !== index))}
                  >
                    <Trash2 size={15} aria-hidden />
                    حذف البند
                  </button>
                </header>

                <div className="teacher-payment-identity-grid">
                  <label className="field">
                    <span>المدرس *</span>
                    <select required value={line.teacher_id} onChange={(event) => updateLine(index, { teacher_id: event.target.value })}>
                      <option value="">اختر المدرس</option>
                      {(options.teachers ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>المجموعة</span>
                    <select value={line.group_id} onChange={(event) => updateLine(index, { group_id: event.target.value })}>
                      <option value="">بدون مجموعة محددة</option>
                      {(options.groups ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>المادة</span>
                    <select value={line.subject_id} onChange={(event) => updateLine(index, { subject_id: event.target.value })}>
                      <option value="">بدون مادة محددة</option>
                      {(options.subjects ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </label>
                </div>

                <div className="teacher-payment-money-grid">
                  <MoneyField label="المبلغ الأساسي" value={line.amount} onChange={(value) => updateLine(index, { amount: value })} />
                  <MoneyField label="الحافز" value={line.bonus} onChange={(value) => updateLine(index, { bonus: value })} />
                  <MoneyField label="الخصم" value={line.discounted} onChange={(value) => updateLine(index, { discounted: value })} />
                  <MoneyField label="المدفوع" value={line.paid} onChange={(value) => updateLine(index, { paid: value })} />
                  <label className="field">
                    <span>حالة الدفع *</span>
                    <select required value={line.payment_status_id} onChange={(event) => updateLine(index, { payment_status_id: event.target.value })}>
                      <option value="">اختر الحالة</option>
                      {(options.paymentStatuses ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>طريقة الحساب *</span>
                    <select required value={line.payment_type} onChange={(event) => updateLine(index, { payment_type: event.target.value })}>
                      <option value="salary">راتب</option>
                      <option value="full_time">دوام كامل</option>
                      <option value="part_time">دوام جزئي</option>
                      <option value="session">بالحصة</option>
                    </select>
                  </label>
                </div>

                <div className="teacher-payment-line-net">
                  صافي البند
                  <strong>{formatMoney((Number(line.amount) || 0) - (Number(line.discounted) || 0) + (Number(line.bonus) || 0))}</strong>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="teacher-payment-summary" aria-label="ملخص الدفعة">
          <SummaryItem label="إجمالي البنود" value={totals.amount} />
          <SummaryItem label="الحوافز" value={totals.bonus} tone="ok" />
          <SummaryItem label="الخصومات" value={totals.discounted} tone="danger" />
          <SummaryItem label="المدفوع" value={totals.paid} />
          <SummaryItem label="صافي المستحق" value={totals.net} tone="brand" />
        </section>

        <div className="teacher-payment-submit">
          <button className="btn primary" type="submit" disabled={busy}>
            <Save size={17} aria-hidden />
            {busy ? 'جاري الحفظ…' : 'حفظ الدفعة'}
          </button>
        </div>
      </form>

      {message ? <StatusBanner tone={messageTone(message, isError)}>{message}</StatusBanner> : null}

      <section className="teacher-payment-history">
        <div className="section-title-row">
          <div>
            <h2>سجل الدفعات</h2>
            <p className="muted">ملخص الدفعات المسجلة حسب العام والشهر.</p>
          </div>
        </div>
        <LoadGate state={state}>
          {(rows) => (
            <DataTable<TeacherTransactionRow>
              rows={rows}
              rowKey={(row, index) => rowId(row, index)}
              empty="لا توجد دفعات مدرسين مسجلة بعد."
              columns={[
                { key: 'id', header: 'رقم الدفعة', render: (row) => String(row.id ?? '—') },
                { key: 'academic_year_name', header: 'العام الدراسي', render: (row) => String(row.academic_year_name ?? '—') },
                { key: 'billing_month', header: 'شهر الدفعة', render: (row) => formatBillingMonth(row.billing_month) },
                { key: 'total_amount', header: 'قيمة البنود', render: (row) => formatMoney(row.total_amount) },
                { key: 'total_bonus', header: 'الحوافز', render: (row) => formatMoney(row.total_bonus) },
                { key: 'total_discounted', header: 'الخصومات', render: (row) => formatMoney(row.total_discounted) },
                { key: 'total_paid', header: 'المدفوع', render: (row) => formatMoney(row.total_paid) },
                { key: 'total_total', header: 'صافي المستحق', render: (row) => <strong>{formatMoney(row.total_total)}</strong> },
                {
                  key: 'actions',
                  header: 'إجراء',
                  render: (row) => row.id ? (
                    <div className="row-actions">
                      <button type="button" className="btn ghost small" onClick={() => void downloadPdf(String(row.id))}>
                        <FileDown size={15} aria-hidden />
                        PDF
                      </button>
                      <button type="button" className="btn ghost small danger" disabled={busy} onClick={() => void removeTransaction(row)}>
                        <Trash2 size={15} aria-hidden />
                        حذف
                      </button>
                    </div>
                  ) : null,
                },
              ]}
            />
          )}
        </LoadGate>
      </section>
    </div>
  );
}

function MoneyField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <div className="money-input">
        <input type="number" min="0" step="any" value={value} onChange={(event) => onChange(event.target.value)} />
        <span>ج.م</span>
      </div>
    </label>
  );
}

function SummaryItem({ label, value, tone = '' }: { label: string; value: number; tone?: 'ok' | 'danger' | 'brand' | '' }) {
  return (
    <div className={`teacher-payment-summary-item${tone ? ` teacher-payment-summary-item--${tone}` : ''}`}>
      <span>{label}</span>
      <strong>{formatMoney(value)}</strong>
    </div>
  );
}

function formatMoney(value: unknown): string {
  const number = Number(value);
  return `${moneyFormatter.format(Number.isFinite(number) ? number : 0)} ج.م`;
}

function formatBillingMonth(value: unknown): string {
  const text = String(value ?? '');
  const match = /^(\d{4})-(\d{2})$/.exec(text);
  if (!match) return text || '—';
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}
