import { useEffect, useMemo, useState } from 'react';
import { ApiError, apiFetch, apiFetchBlob } from '../../api/client';
import { createResource, listResource, type NamedRow } from '../../api/crud';
import type { Option } from '../../api/options';
import { DataTable } from '../../components/DataTable';
import { confirmDelete } from '../../components/confirmDelete';
import { PageHeader } from '../../components/PageHeader';
import { StatusBanner, messageTone } from '../../components/StatusBanner';
import { formatCell, pickColumns, rowId } from '../../components/cellFormat';
import { LoadGate, useAsyncData } from '../../hooks/useAsyncData';
import { useOptions } from '../../hooks/useOptions';
import { columnLabel } from '../../modules/catalog';
import { academicMonths } from '../../utils/academicMonths';

type StudentChoice = { value: string; label: string };
type ExistingPayment = {
  billing_month?: string | null;
  amount?: number;
  paid?: number;
  remain?: number;
  payment_status_id?: string | null;
};
type MonthLine = {
  billing_month: string;
  paid: string;
  remain: string;
  payment_status_id: string;
  previous_paid: number;
  previous_remain: number;
};

function statusId(statuses: Option[], preferredId: string, names: string[]): string {
  return statuses.find((status) => status.value === preferredId)?.value
    ?? statuses.find((status) => names.some((name) => status.label.includes(name)))?.value
    ?? '';
}

function makeLine(
  month: string,
  amount: number,
  statuses: Option[],
  existing?: ExistingPayment,
): MonthLine {
  const previousPaid = Number(existing?.paid ?? 0);
  const previousRemain = Number(existing?.remain ?? amount);
  return {
    billing_month: month,
    paid: '0',
    remain: String(Math.max(0, previousRemain)),
    payment_status_id: String(
      existing?.payment_status_id
      ?? statusId(statuses, previousRemain <= 0 ? '4' : '1', previousRemain <= 0 ? ['مدفوع'] : ['مطالب']),
    ),
    previous_paid: previousPaid,
    previous_remain: previousRemain,
  };
}

export function StudentTransactionsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [contextLoading, setContextLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const { options } = useOptions(['groups', 'academicYears', 'paymentStatuses']);
  const paymentStatuses = (options.paymentStatuses ?? []).filter((status) => status.value !== '5');
  const paymentStatusKey = paymentStatuses.map((status) => `${status.value}:${status.label}`).join('|');
  const [studentChoices, setStudentChoices] = useState<StudentChoice[]>([]);
  const [yearMonths, setYearMonths] = useState<string[]>([]);
  const [existingByMonth, setExistingByMonth] = useState<Record<string, ExistingPayment>>({});
  const [form, setForm] = useState({
    group_id: '',
    student_id: '',
    academic_year_id: '',
    amount: '',
  });
  const [months, setMonths] = useState<MonthLine[]>([]);
  const state = useAsyncData(
    () => listResource('/financials/student-transactions', { limit: 200 }),
    [reloadKey],
  );
  const amount = Number(form.amount) || 0;

  useEffect(() => {
    let cancelled = false;
    if (!form.group_id || !form.academic_year_id) {
      setStudentChoices([]);
      setYearMonths([]);
      setExistingByMonth({});
      setMonths([]);
      setForm((current) => ({ ...current, student_id: '', amount: '' }));
      return;
    }

    setContextLoading(true);
    setMessage(null);
    void Promise.all([
      apiFetch<{ payment_student?: number; academic_year_id?: string }>(`/groups/groups/${form.group_id}`),
      apiFetch<{
        academic_year_id?: string;
        students?: Array<{ id: string; name?: string; code?: string }>;
      }>(`/groups/student-groups/${form.group_id}`),
      listResource<{ id: string; start_date?: string; end_date?: string }>(
        '/settings/academic-years',
        { limit: 200 },
      ),
    ]).then(([group, membership, years]) => {
      if (cancelled) return;
      const sameYear = String(group.academic_year_id ?? '') === form.academic_year_id
        && String(membership.academic_year_id ?? '') === form.academic_year_id;
      const students = sameYear ? (membership.students ?? []) : [];
      const year = years.find((item) => String(item.id) === form.academic_year_id);
      const availableMonths = year?.start_date && year?.end_date
        ? academicMonths(String(year.start_date), String(year.end_date))
        : [];
      setStudentChoices(students.map((student) => ({
        value: String(student.id),
        label: `${student.name ?? `الطالب ${student.id}`}${student.code ? ` · ${student.code}` : ''}`,
      })));
      setYearMonths(availableMonths);
      setExistingByMonth({});
      setMonths([]);
      setForm((current) => ({
        ...current,
        student_id: '',
        amount: String(Number(group.payment_student ?? 0)),
      }));
    }).catch((error: unknown) => {
      if (cancelled) return;
      setStudentChoices([]);
      setYearMonths([]);
      setMonths([]);
      setMessage(error instanceof ApiError ? error.message : 'تعذر تحميل طلاب المجموعة.');
      setIsError(true);
    }).finally(() => {
      if (!cancelled) setContextLoading(false);
    });

    return () => { cancelled = true; };
  }, [form.group_id, form.academic_year_id]);

  useEffect(() => {
    let cancelled = false;
    if (!form.group_id || !form.student_id || !form.academic_year_id || yearMonths.length === 0) {
      setExistingByMonth({});
      setMonths([]);
      return;
    }

    setContextLoading(true);
    void apiFetch<{ transactions?: ExistingPayment[] }>(
      `/financials/student-transactions/${form.group_id}/${form.student_id}/${form.academic_year_id}`,
    ).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) return { transactions: [] };
      throw error;
    }).then((result) => {
      if (cancelled) return;
      const existing = Object.fromEntries(
        (result.transactions ?? [])
          .filter((line) => line.billing_month)
          .map((line) => [String(line.billing_month), line]),
      );
      setExistingByMonth(existing);
      setMonths([makeLine(yearMonths[0], amount, paymentStatuses, existing[yearMonths[0]])]);
    }).catch((error: unknown) => {
      if (cancelled) return;
      setMessage(error instanceof ApiError ? error.message : 'تعذر تحميل حساب الطالب.');
      setIsError(true);
    }).finally(() => {
      if (!cancelled) setContextLoading(false);
    });

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.group_id, form.student_id, form.academic_year_id, yearMonths.join('|'), paymentStatusKey]);

  const usedInForm = useMemo(() => new Set(months.map((month) => month.billing_month)), [months]);

  function changeMonth(index: number, billingMonth: string) {
    setMonths((rows) => rows.map((row, rowIndex) => (
      rowIndex === index
        ? makeLine(billingMonth, amount, paymentStatuses, existingByMonth[billingMonth])
        : row
    )));
  }

  function changePaid(index: number, paidRaw: string) {
    setMonths((rows) => rows.map((row, rowIndex) => {
      if (rowIndex !== index) return row;
      const paid = Math.max(0, Number(paidRaw) || 0);
      const remain = Math.max(0, row.previous_remain - paid);
      return {
        ...row,
        paid: paidRaw,
        remain: String(remain),
        payment_status_id: statusId(
          paymentStatuses,
          remain <= 0 ? '4' : '1',
          remain <= 0 ? ['مدفوع'] : ['مطالب'],
        ),
      };
    }));
  }

  async function onCreate(event: React.FormEvent) {
    event.preventDefault();
    if (months.length === 0) return;
    setBusy(true);
    setMessage(null);
    setIsError(false);
    try {
      await createResource('/financials/student-transactions', {
        ...form,
        amount,
        months: months.map((month) => ({
          billing_month: month.billing_month,
          paid: Number(month.paid),
          remain: Number(month.remain),
          payment_status_id: month.payment_status_id,
          discounted: month.payment_status_id === '2'
            ? Math.max(0, amount - (month.previous_paid + Number(month.paid)))
            : 0,
        })),
      });
      setMessage('تم حفظ دفعة الطالب بنجاح.');
      setReloadKey((key) => key + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر حفظ دفعة الطالب.');
      setIsError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="معاملات الطالب" subtitle="تسجيل دفعة لطالب داخل مجموعته وحسابه الشهري" />
      <form className="form-grid panel" onSubmit={(event) => void onCreate(event)}>
        <label className="field">
          <span>المجموعة *</span>
          <select required value={form.group_id} onChange={(event) => setForm((current) => ({ ...current, group_id: event.target.value, student_id: '' }))}>
            <option value="">— اختر —</option>
            {(options.groups ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>العام الدراسي *</span>
          <select required value={form.academic_year_id} onChange={(event) => setForm((current) => ({ ...current, academic_year_id: event.target.value, student_id: '' }))}>
            <option value="">— اختر —</option>
            {(options.academicYears ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="field full">
          <span>الطالب *</span>
          <select required disabled={!form.group_id || !form.academic_year_id || contextLoading || studentChoices.length === 0} value={form.student_id} onChange={(event) => setForm((current) => ({ ...current, student_id: event.target.value }))}>
            <option value="">— اختر طالبًا من المجموعة —</option>
            {studentChoices.map((student) => <option key={student.value} value={student.value}>{student.label}</option>)}
          </select>
          {form.group_id && form.academic_year_id && !contextLoading && studentChoices.length === 0 ? (
            <span className="field-error">لا يوجد طلاب مسجلون في هذه المجموعة خلال العام المختار.</span>
          ) : null}
        </label>
        <label className="field">
          <span>القسط الشهري</span>
          <input type="number" readOnly value={form.amount} />
        </label>

        <section className="full panel nested">
          <div className="section-title-row">
            <div>
              <h3>دفعات الأشهر</h3>
              <p className="muted">المتبقي يُحسب تلقائيًا بعد إدخال الدفعة الجديدة.</p>
            </div>
            <button
              type="button"
              className="btn ghost"
              disabled={!form.student_id || usedInForm.size >= yearMonths.length}
              onClick={() => {
                const nextMonth = yearMonths.find((month) => !usedInForm.has(month));
                if (nextMonth) setMonths((rows) => [...rows, makeLine(nextMonth, amount, paymentStatuses, existingByMonth[nextMonth])]);
              }}
            >
              + إضافة شهر
            </button>
          </div>
          {months.map((month, index) => (
            <article className="teacher-payment-line" key={`${index}:${month.billing_month}`}>
              <div className="teacher-payment-money-grid">
                <label className="field">
                  <span>شهر الفاتورة *</span>
                  <select required value={month.billing_month} onChange={(event) => changeMonth(index, event.target.value)}>
                    {yearMonths.map((availableMonth) => (
                      <option
                        key={availableMonth}
                        value={availableMonth}
                        disabled={availableMonth !== month.billing_month && usedInForm.has(availableMonth)}
                      >
                        {availableMonth}{existingByMonth[availableMonth] ? ' · له حساب سابق' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>المدفوع سابقًا</span>
                  <input type="number" readOnly value={month.previous_paid} />
                </label>
                <label className="field">
                  <span>الدفعة الجديدة *</span>
                  <input type="number" min="0" step="any" required value={month.paid} onChange={(event) => changePaid(index, event.target.value)} />
                </label>
                <label className="field">
                  <span>المتبقي بعد الدفعة</span>
                  <input type="number" readOnly value={month.remain} />
                </label>
                <label className="field">
                  <span>حالة الدفع *</span>
                  <select required value={month.payment_status_id} onChange={(event) => setMonths((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, payment_status_id: event.target.value } : row))}>
                    <option value="">— اختر —</option>
                    {paymentStatuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                  </select>
                </label>
              </div>
              <button type="button" className="btn ghost small danger" disabled={months.length === 1} onClick={() => setMonths((rows) => rows.filter((_, rowIndex) => rowIndex !== index))}>
                حذف الشهر
              </button>
            </article>
          ))}
        </section>
        <div className="form-actions">
          <button className="btn primary" type="submit" disabled={busy || contextLoading || months.length === 0}>
            {busy ? 'جاري الحفظ…' : 'حفظ الدفعة'}
          </button>
        </div>
      </form>

      {message ? <StatusBanner tone={messageTone(message, isError)}>{message}</StatusBanner> : null}

      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[], [
            'student_name',
            'group_name',
            'academic_year_name',
            'total_amount',
            'total_paid',
            'total_remain',
          ]);
          return (
            <DataTable<NamedRow>
              rows={rows}
              empty="لا توجد معاملات طلاب مسجلة بعد."
              rowKey={(row, index) => rowId(row as Record<string, unknown>, index)}
              columns={[
                ...keys.map((key) => ({ key, header: columnLabel(key), render: (row: NamedRow) => formatCell(row[key], key) })),
                {
                  key: 'actions',
                  header: 'إجراء',
                  render: (row) => {
                    const groupId = String(row.group_id ?? '');
                    const studentId = String(row.student_id ?? '');
                    const yearId = String(row.academic_year_id ?? '');
                    if (!groupId || !studentId || !yearId) return '—';
                    return (
                      <div className="row-actions">
                        <button type="button" className="btn ghost small" onClick={() => {
                          void apiFetchBlob(`/financials/student-transactions/${groupId}/${studentId}/${yearId}/pdf`).then(({ blob, filename }) => {
                            const url = URL.createObjectURL(blob);
                            const anchor = document.createElement('a');
                            anchor.href = url;
                            anchor.download = filename ?? 'student-transactions.pdf';
                            anchor.click();
                            URL.revokeObjectURL(url);
                          }).catch((error: unknown) => {
                            setMessage(error instanceof ApiError ? error.message : 'تعذر تصدير PDF.');
                            setIsError(true);
                          });
                        }}>PDF</button>
                        <button type="button" className="btn ghost small danger" disabled={busy} onClick={async () => {
                          if (!(await confirmDelete({ title: 'حذف حساب الطالب', subject: String(row.student_name ?? studentId) }))) return;
                          void apiFetch(`/financials/student-transactions/${groupId}/${studentId}/${yearId}`, { method: 'DELETE' })
                            .then(() => { setMessage('تم حذف حساب الطالب.'); setIsError(false); setReloadKey((key) => key + 1); })
                            .catch((error: unknown) => { setMessage(error instanceof ApiError ? error.message : 'تعذر الحذف.'); setIsError(true); });
                        }}>حذف</button>
                      </div>
                    );
                  },
                },
              ]}
            />
          );
        }}
      </LoadGate>
    </div>
  );
}
