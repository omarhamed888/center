import { useEffect, useMemo, useState } from 'react';
import { ApiError, apiFetch, apiFetchBlob } from '../../api/client';
import { createResource, deleteResource, listResource, type NamedRow } from '../../api/crud';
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

type StudentLine = {
  student_id: string;
  paid: string;
  remain: string;
  payment_status_id: string;
};

function labelMatches(label: string, needles: string[]) {
  const normalized = label.toLowerCase();
  return needles.some((n) => normalized.includes(n.toLowerCase()));
}

function findStatusId(statuses: Option[], needles: string[]) {
  return statuses.find((o) => labelMatches(o.label, needles))?.value ?? '';
}

/** Heuristic status from paid/remain — mirrors Livewire paid/remain auto status. */
function resolvePaymentStatusId(
  statuses: Option[],
  paid: number,
  remain: number,
  amount: number,
): string {
  if (amount > 0 && (paid >= amount || remain <= 0)) {
    return (
      statuses.find((status) => status.value === '4')?.value ||
      findStatusId(statuses, ['مدفوع', 'paid', 'complete', 'كامل']) ||
      ''
    );
  }
  if (paid > 0 && remain > 0) {
    return (
      statuses.find((status) => status.value === '1')?.value ||
      findStatusId(statuses, ['مطالب', 'جزئي', 'partial'])
    );
  }
  return (
    statuses.find((status) => status.value === '1')?.value ||
    findStatusId(statuses, ['متبقي', 'غير مدفوع', 'unpaid', 'remain', 'معلق', 'pending']) ||
    ''
  );
}

function buildLine(
  studentId: string,
  amount: number,
  statuses: Option[],
  paid = 0,
): StudentLine {
  const remain = Math.max(0, amount - paid);
  return {
    student_id: studentId,
    paid: String(paid),
    remain: String(remain),
    payment_status_id: resolvePaymentStatusId(statuses, paid, remain, amount),
  };
}

export function GroupTransactionsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const { options } = useOptions(['groups', 'academicYears', 'students', 'paymentStatuses']);
  const [form, setForm] = useState({
    group_id: '',
    academic_year_id: '',
    billing_month: '',
    amount: '',
  });
  const [lines, setLines] = useState<StudentLine[]>([]);
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [contextLoading, setContextLoading] = useState(false);

  const state = useAsyncData(() => listResource('/financials/group-transactions', { limit: 200 }), [reloadKey]);
  const paymentStatuses = (options.paymentStatuses ?? []).filter((status) => status.value !== '5');
  const paymentStatusKey = paymentStatuses.map((o) => `${o.value}:${o.label}`).join('|');
  const amountNum = Number(form.amount) || 0;

  const studentLabel = useMemo(() => {
    const map = new Map((options.students ?? []).map((o) => [o.value, o.label]));
    return (id: string) => map.get(id) ?? id;
  }, [options.students]);

  useEffect(() => {
    let cancelled = false;
    const { group_id, academic_year_id } = form;
    if (!group_id || !academic_year_id) {
      setAvailableMonths([]);
      setLines([]);
      setForm((f) =>
        f.amount === '' && f.billing_month === ''
          ? f
          : { ...f, amount: '', billing_month: '' },
      );
      return;
    }

    setContextLoading(true);
    void (async () => {
      try {
        const [group, years, txRows, studentGroups] = await Promise.all([
          apiFetch<{ payment_student?: number }>(`/groups/groups/${group_id}`),
          listResource<{ id: string; start_date?: string; end_date?: string }>(
            '/settings/academic-years',
            { limit: 200 },
          ),
          listResource('/financials/group-transactions', { limit: 200 }),
          listResource<{ id: string; academic_year_id?: string; student_ids?: string[] }>(
            '/groups/student-groups',
            { limit: 200 },
          ),
        ]);
        if (cancelled) return;

        const amount = Number(group.payment_student ?? 0);
        const year = years.find((y) => String(y.id) === academic_year_id);
        const allMonths = year?.start_date && year?.end_date
          ? academicMonths(String(year.start_date), String(year.end_date))
          : [];
        const usedMonths = new Set(
          txRows
            .filter(
              (r) =>
                String(r.group_id ?? '') === group_id &&
                String(r.academic_year_id ?? '') === academic_year_id &&
                r.billing_month,
            )
            .map((r) => String(r.billing_month).slice(0, 7)),
        );
        const months = allMonths.filter((m) => !usedMonths.has(m));

        const enrollment = studentGroups.find(
          (row) =>
            String(row.id) === group_id &&
            (!row.academic_year_id || String(row.academic_year_id) === academic_year_id),
        );
        const studentIds = (enrollment?.student_ids ?? []).map(String);

        setForm((f) => ({
          ...f,
          amount: String(amount),
          billing_month: months.includes(f.billing_month) ? f.billing_month : (months[0] ?? ''),
        }));
        setAvailableMonths(months);
        setLines(studentIds.map((id) => buildLine(id, amount, paymentStatuses, 0)));
      } catch (error) {
        if (!cancelled) {
          setMessage(error instanceof ApiError ? error.message : 'تعذر تحميل بيانات المجموعة.');
          setIsError(true);
          setAvailableMonths([]);
          setLines([]);
        }
      } finally {
        if (!cancelled) setContextLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.group_id, form.academic_year_id, reloadKey, paymentStatusKey]);

  function updatePaid(index: number, paidRaw: string) {
    setLines((rows) =>
      rows.map((r, i) => {
        if (i !== index) return r;
        const paid = Math.max(0, Number(paidRaw) || 0);
        const remain = Math.max(0, amountNum - paid);
        return {
          ...r,
          paid: paidRaw,
          remain: String(remain),
          payment_status_id: resolvePaymentStatusId(paymentStatuses, paid, remain, amountNum),
        };
      }),
    );
  }

  function updateRemain(index: number, remainRaw: string) {
    setLines((rows) =>
      rows.map((r, i) => {
        if (i !== index) return r;
        const remain = Math.max(0, Number(remainRaw) || 0);
        const paid = Math.max(0, amountNum - remain);
        return {
          ...r,
          paid: String(paid),
          remain: remainRaw,
          payment_status_id: resolvePaymentStatusId(paymentStatuses, paid, remain, amountNum),
        };
      }),
    );
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!lines.length) {
      setMessage('لا طلاب مسجّلين في هذه المجموعة لهذا العام.');
      return;
    }
    setBusy(true);
    setMessage(null);
    setIsError(false);
    try {
      await createResource('/financials/group-transactions', {
        ...form,
        amount: Number(form.amount),
        students: lines.map((l) => ({
          student_id: l.student_id,
          paid: Number(l.paid),
          remain: Number(l.remain),
          payment_status_id: l.payment_status_id,
        })),
      });
      setMessage('تم حفظ معاملة المجموعة.');
      setReloadKey((k) => k + 1);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر الحفظ.');
      setIsError(true);
    } finally {
      setBusy(false);
    }
  }

  async function downloadPdf(id: string) {
    try {
      const { blob, filename } = await apiFetchBlob(`/financials/group-transactions/${id}/pdf`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename ?? `group-tx-${id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'تعذر PDF.');
    }
  }

  return (
    <div>
      <PageHeader title="معاملات المجموعة" subtitle="إنشاء رسوم شهرية لكل طلاب المجموعة دفعة واحدة" />
      <form className="form-grid panel" onSubmit={(e) => void onCreate(e)}>
        <label className="field">
          <span>المجموعة *</span>
          <select
            required
            value={form.group_id}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                group_id: e.target.value,
                billing_month: '',
                amount: '',
              }))
            }
          >
            <option value="">—</option>
            {(options.groups ?? []).map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>العام الدراسي *</span>
          <select
            required
            value={form.academic_year_id}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                academic_year_id: e.target.value,
                billing_month: '',
              }))
            }
          >
            <option value="">—</option>
            {(options.academicYears ?? []).map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>شهر الفاتورة *</span>
          <select
            required
            disabled={!form.group_id || !form.academic_year_id || contextLoading || availableMonths.length === 0}
            value={form.billing_month}
            onChange={(e) => setForm((f) => ({ ...f, billing_month: e.target.value }))}
          >
            <option value="">—</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>المبلغ المستحق *</span>
          <input
            type="number"
            step="any"
            required
            readOnly
            value={form.amount}
            title="من دفعة الطالب للمجموعة"
          />
        </label>
        {form.group_id && form.academic_year_id && !contextLoading && availableMonths.length === 0 ? (
          <div className="full alert info">لا أشهر متاحة لهذه المجموعة/العام — ربما سُجّلت كل الأشهر.</div>
        ) : null}
        <div className="full panel nested">
          <h3>طلاب المعاملة {contextLoading ? '(جاري التحميل…)' : `(${lines.length})`}</h3>
          {lines.length === 0 && form.group_id && form.academic_year_id && !contextLoading ? (
            <p className="muted">لا طلاب مسجّلين في هذه المجموعة لهذا العام.</p>
          ) : null}
          {lines.map((line, index) => (
            <div className="pair-row" key={line.student_id || index} style={{ gridTemplateColumns: '1.4fr 1fr 1fr 1fr' }}>
              <input readOnly value={studentLabel(line.student_id)} title={line.student_id} />
              <input
                type="number"
                step="any"
                min={0}
                value={line.paid}
                onChange={(e) => updatePaid(index, e.target.value)}
                placeholder="مدفوع"
              />
              <input
                type="number"
                step="any"
                min={0}
                value={line.remain}
                onChange={(e) => updateRemain(index, e.target.value)}
                placeholder="متبقي"
              />
              <select
                required
                value={line.payment_status_id}
                onChange={(e) =>
                  setLines((rows) =>
                    rows.map((r, i) => (i === index ? { ...r, payment_status_id: e.target.value } : r)),
                  )
                }
              >
                <option value="">حالة</option>
                {paymentStatuses.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <div className="form-actions">
          <button
            className="btn primary"
            type="submit"
            disabled={busy || contextLoading || lines.length === 0 || !form.billing_month}
          >
            حفظ
          </button>
        </div>
      </form>
      {message ? <StatusBanner tone={messageTone(message, isError)}>{message}</StatusBanner> : null}
      <LoadGate state={state}>
        {(rows) => {
          const keys = pickColumns(rows as Record<string, unknown>[], [
            'id',
            'group_name',
            'academic_year_name',
            'billing_month',
            'total_amount',
            'total_paid',
            'total_remain',
          ]);
          return (
            <DataTable<NamedRow> rows={rows} rowKey={(row, i) => rowId(row as Record<string, unknown>, i)} columns={[
              ...keys.map((key) => ({ key, header: columnLabel(key), render: (r: NamedRow) => formatCell(r[key], key) })),
              { key: 'actions', header: 'إجراء', render: (r) => (
                <div className="row-actions">
                  {r.id ? <button type="button" className="btn ghost small" onClick={() => void downloadPdf(String(r.id))}>PDF</button> : null}
                  {r.id ? <button type="button" className="btn ghost small danger" disabled={busy} onClick={async () => {
                    if (!(await confirmDelete({ title: 'حذف معاملة المجموعة', subject: `المعاملة رقم ${r.id}` }))) return;
                    void deleteResource('/financials/group-transactions', String(r.id)).then(() => { setMessage('تم الحذف'); setReloadKey((k) => k + 1); });
                  }}>حذف</button> : null}
                </div>
              ) },
            ]} />
          );
        }}
      </LoadGate>
    </div>
  );
}
