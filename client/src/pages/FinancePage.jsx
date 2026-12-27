import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, IndianRupee, Plus, Receipt, X } from 'lucide-react';
import StatusCard from '../components/StatusCard';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import StatusBadge from '../components/ui/StatusBadge';
import DetailDrawer, { DetailField, DetailSection } from '../components/ui/DetailDrawer';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';
import { enrollmentApi, extractApiError, financeApi, instructorApi } from '../services/api';
import { formatCurrency, formatDate, formatEnum } from '../utils/formatters';

export default function FinancePage() {
  const { role } = useAuth();
  const toast = useToast();
  const canManage = role === 'ADMIN' || role === 'STAFF';
  const isAdmin = role === 'ADMIN';

  const [tab, setTab] = useState('payments');
  const [payments, setPayments] = useState({ items: [], summary: { schoolTotal: 0, govtFeeTotal: 0 } });
  const [balances, setBalances] = useState({ items: [], totalOutstandingInr: 0 });
  const [invoices, setInvoices] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [selected, setSelected] = useState(null);
  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const [payForm, setPayForm] = useState({
    enrollmentId: '',
    category: 'COURSE_FEE',
    method: 'UPI',
    amountInr: '',
    referenceNumber: '',
  });
  const [invForm, setInvForm] = useState({
    enrollmentId: '',
    subtotalInr: '',
    gstRatePercent: 18,
    govtFeeInr: 0,
  });
  const [prForm, setPrForm] = useState({
    instructorId: '',
    periodYear: new Date().getFullYear(),
    periodMonth: new Date().getMonth() + 1,
    baseSalary: 30000,
    bonus: 0,
    deductions: 0,
    status: 'PENDING',
  });
  const [expForm, setExpForm] = useState({
    category: 'RENT',
    description: '',
    amountInr: '',
    expenseDate: new Date().toISOString().slice(0, 10),
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [payRes, balRes, invRes, enrRes, prRes, expRes, insRes] = await Promise.all([
        financeApi.payments(),
        financeApi.balances(),
        financeApi.invoices(),
        canManage ? enrollmentApi.list({ limit: 50 }) : Promise.resolve({ items: [] }),
        isAdmin ? financeApi.payroll() : Promise.resolve([]),
        isAdmin ? financeApi.expenses() : Promise.resolve([]),
        isAdmin ? instructorApi.list() : Promise.resolve([]),
      ]);
      setPayments(payRes);
      setBalances(balRes);
      setInvoices(invRes);
      setEnrollments(enrRes.items || []);
      setPayroll(prRes);
      setExpenses(expRes);
      setInstructors(insRes);
      setPayForm((f) => ({ ...f, enrollmentId: f.enrollmentId || enrRes.items?.[0]?.id || '' }));
      setInvForm((f) => ({ ...f, enrollmentId: f.enrollmentId || enrRes.items?.[0]?.id || '' }));
      setPrForm((f) => ({ ...f, instructorId: f.instructorId || insRes?.[0]?.id || '' }));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load finance data.'));
    } finally {
      setLoading(false);
    }
  }, [canManage, isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  const findLearnerId = (enrollmentId) =>
    enrollments.find((e) => e.id === enrollmentId)?.learner?.id || '';

  const submitPayment = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await financeApi.recordPayment({
        ...payForm,
        learnerId: findLearnerId(payForm.enrollmentId),
        amountInr: Number(payForm.amountInr),
      });
      setModal(null);
      toast.success('Payment recorded.');
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to record payment.'));
    } finally {
      setSaving(false);
    }
  };

  const submitInvoice = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await financeApi.createInvoice({
        ...invForm,
        learnerId: findLearnerId(invForm.enrollmentId),
        subtotalInr: Number(invForm.subtotalInr),
        gstRatePercent: Number(invForm.gstRatePercent),
        govtFeeInr: Number(invForm.govtFeeInr || 0),
      });
      setModal(null);
      toast.success('GST invoice generated (govt fee separated & GST-exempt).');
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to generate invoice.'));
    } finally {
      setSaving(false);
    }
  };

  const submitPayroll = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await financeApi.savePayroll({
        ...prForm,
        periodYear: Number(prForm.periodYear),
        periodMonth: Number(prForm.periodMonth),
        baseSalary: Number(prForm.baseSalary),
        bonus: Number(prForm.bonus),
        deductions: Number(prForm.deductions),
      });
      setModal(null);
      toast.success('Payroll saved.');
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to save payroll.'));
    } finally {
      setSaving(false);
    }
  };

  const submitExpense = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await financeApi.recordExpense({ ...expForm, amountInr: Number(expForm.amountInr) });
      setModal(null);
      toast.success('Expense recorded.');
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to record expense.'));
    } finally {
      setSaving(false);
    }
  };

  const paymentCols = useMemo(
    () => [
      { id: 'receiptNumber', label: 'Receipt', accessor: 'receiptNumber', width: 160, mono: true, hideable: false },
      { id: 'learner', label: 'Learner', accessor: (p) => p.learner?.fullName || '', width: 180 },
      {
        id: 'category',
        label: 'Category',
        accessor: 'category',
        width: 150,
        filter: {
          type: 'select',
          options: [
            { value: 'COURSE_FEE', label: 'Course Fee' },
            { value: 'EXTRA_LESSON', label: 'Extra Lesson' },
            { value: 'GOVT_LICENCE_FEE', label: 'Govt Licence Fee' },
            { value: 'OTHER', label: 'Other' },
          ],
        },
        render: (p, v) => formatEnum(v),
      },
      {
        id: 'method',
        label: 'Method',
        accessor: 'method',
        width: 120,
        filter: {
          type: 'select',
          options: [
            { value: 'UPI', label: 'UPI' },
            { value: 'CASH', label: 'Cash' },
            { value: 'CARD', label: 'Card' },
            { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
          ],
        },
        render: (p, v) => formatEnum(v),
      },
      { id: 'paidAt', label: 'Date', accessor: 'paidAt', width: 130, render: (p, v) => formatDate(v) },
      {
        id: 'amountInr',
        label: 'Amount',
        accessor: 'amountInr',
        width: 140,
        align: 'right',
        numeric: true,
        render: (p, v) => <span className="font-semibold text-navy-900">{formatCurrency(v, { maximumFractionDigits: 2 })}</span>,
      },
    ],
    []
  );

  const balanceCols = useMemo(
    () => [
      { id: 'learnerName', label: 'Learner', accessor: 'learnerName', width: 180, hideable: false },
      { id: 'courseName', label: 'Course', accessor: 'courseName', width: 160 },
      {
        id: 'agreedFeeInr',
        label: 'Agreed Fee',
        accessor: 'agreedFeeInr',
        width: 130,
        align: 'right',
        numeric: true,
        render: (b, v) => formatCurrency(v),
      },
      {
        id: 'schoolPaidInr',
        label: 'Paid',
        accessor: 'schoolPaidInr',
        width: 130,
        align: 'right',
        numeric: true,
        render: (b, v) => <span className="text-emerald-700">{formatCurrency(v)}</span>,
      },
      {
        id: 'govtFeePaidInr',
        label: 'Govt Fee',
        accessor: 'govtFeePaidInr',
        width: 120,
        align: 'right',
        numeric: true,
        render: (b, v) => <span className="text-slate-500">{formatCurrency(v)}</span>,
      },
      {
        id: 'outstandingInr',
        label: 'Outstanding',
        accessor: 'outstandingInr',
        width: 140,
        align: 'right',
        numeric: true,
        render: (b, v) => (
          <span className={`font-semibold ${v > 0 ? 'text-amber-700' : 'text-slate-500'}`}>
            {formatCurrency(v)}
          </span>
        ),
      },
    ],
    []
  );

  const invoiceCols = useMemo(
    () => [
      { id: 'invoiceNumber', label: 'Invoice', accessor: 'invoiceNumber', width: 160, mono: true, hideable: false },
      { id: 'learnerName', label: 'Learner', accessor: 'learnerName', width: 180 },
      {
        id: 'subtotalInr',
        label: 'Taxable',
        accessor: 'subtotalInr',
        width: 120,
        align: 'right',
        numeric: true,
        render: (inv, v) => formatCurrency(v),
      },
      {
        id: 'gst',
        label: 'CGST + SGST',
        accessor: (inv) => inv.cgstInr + inv.sgstInr,
        width: 150,
        align: 'right',
        numeric: true,
        render: (inv, v) => (
          <span className="text-xs text-slate-600">
            {formatCurrency(v, { maximumFractionDigits: 2 })} ({inv.gstRatePercent}%)
          </span>
        ),
      },
      {
        id: 'govtFeeInr',
        label: 'Govt Fee',
        accessor: 'govtFeeInr',
        width: 120,
        align: 'right',
        numeric: true,
        render: (inv, v) => <span className="text-slate-500">{formatCurrency(v)}</span>,
      },
      {
        id: 'totalAmountInr',
        label: 'Total',
        accessor: 'totalAmountInr',
        width: 140,
        align: 'right',
        numeric: true,
        render: (inv, v) => <span className="font-semibold text-navy-900">{formatCurrency(v, { maximumFractionDigits: 2 })}</span>,
      },
    ],
    []
  );

  const payrollCols = useMemo(
    () => [
      { id: 'instructorName', label: 'Instructor', accessor: 'instructorName', width: 190, hideable: false },
      {
        id: 'period',
        label: 'Period',
        accessor: (r) => `${r.periodYear}-${String(r.periodMonth).padStart(2, '0')}`,
        width: 120,
        mono: true,
      },
      {
        id: 'baseSalary',
        label: 'Base',
        accessor: 'baseSalary',
        width: 120,
        align: 'right',
        numeric: true,
        render: (r, v) => formatCurrency(v),
      },
      {
        id: 'netPay',
        label: 'Net Pay',
        accessor: 'netPay',
        width: 130,
        align: 'right',
        numeric: true,
        render: (r, v) => <span className="font-semibold text-navy-900">{formatCurrency(v)}</span>,
      },
      {
        id: 'status',
        label: 'Status',
        accessor: 'status',
        width: 120,
        filter: {
          type: 'select',
          options: [
            { value: 'PENDING', label: 'Pending' },
            { value: 'PAID', label: 'Paid' },
          ],
        },
        render: (r) => <StatusBadge status={r.status} />,
      },
    ],
    []
  );

  const expenseCols = useMemo(
    () => [
      {
        id: 'expenseDate',
        label: 'Date',
        accessor: 'expenseDate',
        width: 130,
        filter: { type: 'date' },
        render: (ex, v) => formatDate(v),
      },
      {
        id: 'category',
        label: 'Category',
        accessor: 'category',
        width: 130,
        filter: {
          type: 'select',
          options: ['RENT', 'UTILITIES', 'INSURANCE', 'FUEL', 'SERVICE', 'FINE', 'SALARY', 'OTHER'].map(
            (c) => ({ value: c, label: formatEnum(c) })
          ),
        },
        render: (ex, v) => formatEnum(v),
      },
      { id: 'description', label: 'Description', accessor: 'description', width: 280 },
      {
        id: 'amountInr',
        label: 'Amount',
        accessor: 'amountInr',
        width: 140,
        align: 'right',
        numeric: true,
        render: (ex, v) => <span className="font-semibold text-rose-700">{formatCurrency(v)}</span>,
      },
    ],
    []
  );

  const tabs = [
    ['payments', 'Payments', payments.items.length],
    ['balances', 'Balances', balances.items.length],
    ['invoices', 'GST Invoices', invoices.length],
    ...(isAdmin
      ? [
          ['payroll', 'Payroll', payroll.length],
          ['expenses', 'Expenses', expenses.length],
        ]
      : []),
  ];

  const activeConfig =
    tab === 'payments'
      ? { id: 'finance-payments', cols: paymentCols, rows: payments.items, key: 'id' }
      : tab === 'balances'
        ? { id: 'finance-balances', cols: balanceCols, rows: balances.items, key: 'enrollmentId' }
        : tab === 'invoices'
          ? { id: 'finance-invoices', cols: invoiceCols, rows: invoices, key: 'id' }
          : tab === 'payroll'
            ? { id: 'finance-payroll', cols: payrollCols, rows: payroll, key: 'id' }
            : { id: 'finance-expenses', cols: expenseCols, rows: expenses, key: 'id' };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Finance & Billing"
        subtitle="Partial payments, GST invoices, separate government licence fees, payroll & expenses."
        actions={
          canManage && (
            <>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setModal('payment');
                }}
                className="inline-flex items-center gap-1 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Payment</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setModal('invoice');
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-900 hover:bg-slate-50"
              >
                <Receipt className="h-3.5 w-3.5 text-slate-500" />
                <span>GST Invoice</span>
              </button>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setModal('payroll');
                    }}
                    className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-900 hover:bg-slate-50"
                  >
                    + Payroll
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setModal('expense');
                    }}
                    className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-900 hover:bg-slate-50"
                  >
                    + Expense
                  </button>
                </>
              )}
            </>
          )
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatusCard
          title="School Revenue Collected"
          value={formatCurrency(payments.summary.schoolTotal, { maximumFractionDigits: 2 })}
          icon={IndianRupee}
          tone="success"
        />
        <StatusCard
          title="Govt Fees (Separate)"
          value={formatCurrency(payments.summary.govtFeeTotal, { maximumFractionDigits: 2 })}
          subtitle="0% GST pass-through"
          icon={Receipt}
          tone="primary"
        />
        <StatusCard
          title="Outstanding Balances"
          value={formatCurrency(balances.totalOutstandingInr, { maximumFractionDigits: 2 })}
          icon={AlertCircle}
          tone="warning"
        />
      </div>

      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setSelected(null);
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === key
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-slate-500 hover:text-navy-900'
            }`}
          >
            <span>{label}</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-semibold tabular-nums text-slate-600">
              {count}
            </span>
          </button>
        ))}
      </div>

      <DataTable
        tableId={activeConfig.id}
        columns={activeConfig.cols}
        data={activeConfig.rows}
        rowKey={activeConfig.key}
        loading={loading}
        error={error}
        onRetry={load}
        onRowClick={(row) => setSelected({ kind: tab, row })}
        searchPlaceholder={`Search ${tab}...`}
      />

      <DetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={
          selected?.row?.receiptNumber ||
          selected?.row?.invoiceNumber ||
          selected?.row?.learnerName ||
          selected?.row?.instructorName ||
          selected?.row?.description ||
          'Finance Record'
        }
        subtitle={selected ? formatEnum(selected.kind) : ''}
        status={selected?.row?.status}
      >
        {selected?.kind === 'payments' && (
          <DetailSection title="Payment Details">
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label="Receipt No." value={selected.row.receiptNumber} mono />
              <DetailField label="Learner" value={selected.row.learner?.fullName} />
              <DetailField label="Category" value={formatEnum(selected.row.category)} />
              <DetailField label="Method" value={formatEnum(selected.row.method)} />
              <DetailField
                label="Amount"
                value={formatCurrency(selected.row.amountInr, { maximumFractionDigits: 2 })}
              />
              <DetailField label="Reference / UTR" value={selected.row.referenceNumber} mono />
              <DetailField label="Paid Date" value={formatDate(selected.row.paidAt)} />
            </dl>
          </DetailSection>
        )}
        {selected?.kind === 'balances' && (
          <DetailSection title="Enrollment Balance">
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label="Learner" value={selected.row.learnerName} />
              <DetailField label="Course" value={selected.row.courseName} />
              <DetailField label="Agreed Fee" value={formatCurrency(selected.row.agreedFeeInr)} />
              <DetailField label="School Paid" value={formatCurrency(selected.row.schoolPaidInr)} />
              <DetailField label="Govt Fee Paid" value={formatCurrency(selected.row.govtFeePaidInr)} />
              <DetailField label="Outstanding" value={formatCurrency(selected.row.outstandingInr)} />
            </dl>
          </DetailSection>
        )}
        {selected?.kind === 'invoices' && (
          <DetailSection title="GST Invoice Breakdown">
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label="Invoice No." value={selected.row.invoiceNumber} mono />
              <DetailField label="Learner" value={selected.row.learnerName} />
              <DetailField label="Taxable Subtotal" value={formatCurrency(selected.row.subtotalInr)} />
              <DetailField label="GST Rate" value={`${selected.row.gstRatePercent}%`} />
              <DetailField label="CGST" value={formatCurrency(selected.row.cgstInr, { maximumFractionDigits: 2 })} />
              <DetailField label="SGST" value={formatCurrency(selected.row.sgstInr, { maximumFractionDigits: 2 })} />
              <DetailField label="Govt Fee (0% GST)" value={formatCurrency(selected.row.govtFeeInr)} />
              <DetailField
                label="Grand Total"
                value={formatCurrency(selected.row.totalAmountInr, { maximumFractionDigits: 2 })}
              />
            </dl>
          </DetailSection>
        )}
        {selected?.kind === 'payroll' && (
          <DetailSection title="Payroll Details">
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label="Instructor" value={selected.row.instructorName} />
              <DetailField
                label="Period"
                value={`${selected.row.periodYear}-${String(selected.row.periodMonth).padStart(2, '0')}`}
                mono
              />
              <DetailField label="Base Salary" value={formatCurrency(selected.row.baseSalary)} />
              <DetailField label="Bonus" value={formatCurrency(selected.row.bonus)} />
              <DetailField label="Deductions" value={formatCurrency(selected.row.deductions)} />
              <DetailField label="Net Pay" value={formatCurrency(selected.row.netPay)} />
            </dl>
          </DetailSection>
        )}
        {selected?.kind === 'expenses' && (
          <DetailSection title="Expense Details">
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label="Date" value={formatDate(selected.row.expenseDate)} />
              <DetailField label="Category" value={formatEnum(selected.row.category)} />
              <DetailField label="Amount" value={formatCurrency(selected.row.amountInr)} />
              <DetailField label="Description" value={selected.row.description} fullWidth />
            </dl>
          </DetailSection>
        )}
      </DetailDrawer>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-popover">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-semibold text-navy-900">
                {modal === 'payment'
                  ? 'Record Payment'
                  : modal === 'invoice'
                    ? 'Generate GST Invoice'
                    : modal === 'payroll'
                      ? 'Save Payroll'
                      : 'Record Expense'}
              </h4>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {formError && (
              <div className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            {modal === 'payment' && (
              <form onSubmit={submitPayment} className="mt-4 space-y-3 text-xs">
                <select
                  required
                  value={payForm.enrollmentId}
                  onChange={(e) => setPayForm((f) => ({ ...f, enrollmentId: e.target.value }))}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2"
                >
                  {enrollments.map((enr) => (
                    <option key={enr.id} value={enr.id}>
                      {enr.learner?.fullName} — {enr.course?.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={payForm.category}
                    onChange={(e) => setPayForm((f) => ({ ...f, category: e.target.value }))}
                    className="rounded-md border border-slate-200 bg-white px-2 py-2"
                  >
                    <option value="COURSE_FEE">Course Fee</option>
                    <option value="EXTRA_LESSON">Extra Lesson</option>
                    <option value="GOVT_LICENCE_FEE">Govt Licence Fee</option>
                    <option value="OTHER">Other</option>
                  </select>
                  <select
                    value={payForm.method}
                    onChange={(e) => setPayForm((f) => ({ ...f, method: e.target.value }))}
                    className="rounded-md border border-slate-200 bg-white px-2 py-2"
                  >
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                </div>
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="Amount (₹)"
                  value={payForm.amountInr}
                  onChange={(e) => setPayForm((f) => ({ ...f, amountInr: e.target.value }))}
                  className="w-full rounded-md border border-slate-200 px-3 py-2"
                />
                <input
                  placeholder="Ref / UTR (optional)"
                  value={payForm.referenceNumber}
                  onChange={(e) => setPayForm((f) => ({ ...f, referenceNumber: e.target.value }))}
                  className="w-full rounded-md border border-slate-200 px-3 py-2"
                />
                <button
                  disabled={saving}
                  type="submit"
                  className="w-full rounded-md bg-brand-600 py-2 font-medium text-white hover:bg-brand-700"
                >
                  Save Payment
                </button>
              </form>
            )}

            {modal === 'invoice' && (
              <form onSubmit={submitInvoice} className="mt-4 space-y-3 text-xs">
                <select
                  required
                  value={invForm.enrollmentId}
                  onChange={(e) => setInvForm((f) => ({ ...f, enrollmentId: e.target.value }))}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2"
                >
                  {enrollments.map((enr) => (
                    <option key={enr.id} value={enr.id}>
                      {enr.learner?.fullName} — {enr.course?.name}
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  min="0"
                  placeholder="Taxable School Fee (₹)"
                  value={invForm.subtotalInr}
                  onChange={(e) => setInvForm((f) => ({ ...f, subtotalInr: e.target.value }))}
                  className="w-full rounded-md border border-slate-200 px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    max="28"
                    value={invForm.gstRatePercent}
                    onChange={(e) => setInvForm((f) => ({ ...f, gstRatePercent: e.target.value }))}
                    placeholder="GST %"
                    className="rounded-md border border-slate-200 px-3 py-2"
                  />
                  <input
                    type="number"
                    min="0"
                    value={invForm.govtFeeInr}
                    onChange={(e) => setInvForm((f) => ({ ...f, govtFeeInr: e.target.value }))}
                    placeholder="Govt Fee (0% GST)"
                    className="rounded-md border border-slate-200 px-3 py-2"
                  />
                </div>
                <button
                  disabled={saving}
                  type="submit"
                  className="w-full rounded-md bg-brand-600 py-2 font-medium text-white hover:bg-brand-700"
                >
                  Generate GST Invoice
                </button>
              </form>
            )}

            {modal === 'payroll' && (
              <form onSubmit={submitPayroll} className="mt-4 space-y-3 text-xs">
                <select
                  required
                  value={prForm.instructorId}
                  onChange={(e) => setPrForm((f) => ({ ...f, instructorId: e.target.value }))}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2"
                >
                  {instructors.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.user?.fullName} ({i.employeeCode})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    value={prForm.periodYear}
                    onChange={(e) => setPrForm((f) => ({ ...f, periodYear: e.target.value }))}
                    className="rounded-md border border-slate-200 px-3 py-2"
                  />
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={prForm.periodMonth}
                    onChange={(e) => setPrForm((f) => ({ ...f, periodMonth: e.target.value }))}
                    className="rounded-md border border-slate-200 px-3 py-2"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    placeholder="Base"
                    value={prForm.baseSalary}
                    onChange={(e) => setPrForm((f) => ({ ...f, baseSalary: e.target.value }))}
                    className="rounded-md border border-slate-200 px-2 py-2"
                  />
                  <input
                    type="number"
                    placeholder="Bonus"
                    value={prForm.bonus}
                    onChange={(e) => setPrForm((f) => ({ ...f, bonus: e.target.value }))}
                    className="rounded-md border border-slate-200 px-2 py-2"
                  />
                  <input
                    type="number"
                    placeholder="Ded."
                    value={prForm.deductions}
                    onChange={(e) => setPrForm((f) => ({ ...f, deductions: e.target.value }))}
                    className="rounded-md border border-slate-200 px-2 py-2"
                  />
                </div>
                <select
                  value={prForm.status}
                  onChange={(e) => setPrForm((f) => ({ ...f, status: e.target.value }))}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="PAID">PAID</option>
                </select>
                <button
                  disabled={saving}
                  type="submit"
                  className="w-full rounded-md bg-brand-600 py-2 font-medium text-white hover:bg-brand-700"
                >
                  Save Payroll
                </button>
              </form>
            )}

            {modal === 'expense' && (
              <form onSubmit={submitExpense} className="mt-4 space-y-3 text-xs">
                <select
                  value={expForm.category}
                  onChange={(e) => setExpForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2"
                >
                  {['RENT', 'UTILITIES', 'INSURANCE', 'FUEL', 'SERVICE', 'FINE', 'SALARY', 'OTHER'].map(
                    (c) => (
                      <option key={c} value={c}>
                        {formatEnum(c)}
                      </option>
                    )
                  )}
                </select>
                <input
                  required
                  placeholder="Description"
                  value={expForm.description}
                  onChange={(e) => setExpForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-md border border-slate-200 px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    type="number"
                    min="1"
                    placeholder="Amount (₹)"
                    value={expForm.amountInr}
                    onChange={(e) => setExpForm((f) => ({ ...f, amountInr: e.target.value }))}
                    className="rounded-md border border-slate-200 px-3 py-2"
                  />
                  <input
                    required
                    type="date"
                    value={expForm.expenseDate}
                    onChange={(e) => setExpForm((f) => ({ ...f, expenseDate: e.target.value }))}
                    className="rounded-md border border-slate-200 px-3 py-2"
                  />
                </div>
                <button
                  disabled={saving}
                  type="submit"
                  className="w-full rounded-md bg-brand-600 py-2 font-medium text-white hover:bg-brand-700"
                >
                  Save Expense
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
