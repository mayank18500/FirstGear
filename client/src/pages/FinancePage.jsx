import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, IndianRupee, Loader2, Plus, Receipt, X } from 'lucide-react';
import StatusCard from '../components/StatusCard';
import { useAuth } from '../context/AuthContext';
import { enrollmentApi, extractApiError, financeApi, instructorApi } from '../services/api';

const fmtInr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n || 0);

export default function FinancePage() {
  const { role } = useAuth();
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

  const [modal, setModal] = useState(null); // 'payment' | 'invoice' | 'payroll' | 'expense'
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

  const findLearnerId = (enrollmentId) => enrollments.find((e) => e.id === enrollmentId)?.learner?.id || '';

  const submitPayment = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const learnerId = findLearnerId(payForm.enrollmentId);
      await financeApi.recordPayment({
        ...payForm,
        learnerId,
        amountInr: Number(payForm.amountInr),
      });
      setModal(null);
      setSuccess('Payment recorded.');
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
      const learnerId = findLearnerId(invForm.enrollmentId);
      await financeApi.createInvoice({
        ...invForm,
        learnerId,
        subtotalInr: Number(invForm.subtotalInr),
        gstRatePercent: Number(invForm.gstRatePercent),
        govtFeeInr: Number(invForm.govtFeeInr || 0),
      });
      setModal(null);
      setSuccess('GST invoice generated (govt fee separated & GST-exempt).');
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
      setSuccess('Payroll saved.');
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
      setSuccess('Expense recorded.');
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to record expense.'));
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    ['payments', 'Payments'],
    ['balances', 'Balances'],
    ['invoices', 'GST Invoices'],
    ...(isAdmin
      ? [
          ['payroll', 'Payroll'],
          ['expenses', 'Expenses'],
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-navy-900">Finance &amp; Billing</h2>
          <p className="mt-1 text-sm text-slate-500">
            Partial payments (Cash/Card/UPI), GST invoices, separate government licence fees,
            payroll &amp; expenses.
          </p>
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => { setFormError(null); setModal('payment'); }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-medium text-white hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" /> Payment
            </button>
            <button
              type="button"
              onClick={() => { setFormError(null); setModal('invoice'); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900 hover:bg-slate-50"
            >
              <Receipt className="h-4 w-4" /> GST Invoice
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => { setFormError(null); setModal('payroll'); }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900 hover:bg-slate-50"
                >
                  + Payroll
                </button>
                <button
                  type="button"
                  onClick={() => { setFormError(null); setModal('expense'); }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900 hover:bg-slate-50"
                >
                  + Expense
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatusCard title="School Revenue Collected" value={fmtInr(payments.summary.schoolTotal)} icon={IndianRupee} tone="success" />
        <StatusCard title="Govt Fees (Separate)" value={fmtInr(payments.summary.govtFeeTotal)} subtitle="0% GST pass-through" icon={Receipt} />
        <StatusCard title="Outstanding Balances" value={fmtInr(balances.totalOutstandingInr)} icon={AlertCircle} tone="warning" />
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-800">
          <CheckCircle2 className="h-4 w-4 text-brand-600" /> {success}
        </div>
      )}

      <div className="flex gap-1 border-b border-slate-200">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === key ? 'border-b-2 border-brand-600 text-brand-700' : 'text-slate-500 hover:text-navy-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-brand-600" /></div>
        ) : tab === 'payments' ? (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Receipt</th><th className="px-4 py-3">Learner</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Method</th><th className="px-4 py-3 text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.items.length === 0 ? <tr><td colSpan={5} className="py-8 text-center text-slate-500">No payments yet.</td></tr> : payments.items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono text-xs">{p.receiptNumber}</td>
                  <td className="px-4 py-3">{p.learner?.fullName}</td>
                  <td className="px-4 py-3 text-xs">{p.category.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3 text-xs">{p.method}</td>
                  <td className="px-4 py-3 text-right font-semibold text-navy-900">{fmtInr(p.amountInr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : tab === 'balances' ? (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Learner</th><th className="px-4 py-3">Course</th><th className="px-4 py-3 text-right">Fee</th><th className="px-4 py-3 text-right">Paid</th><th className="px-4 py-3 text-right">Govt Fee</th><th className="px-4 py-3 text-right">Outstanding</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {balances.items.map((b) => (
                <tr key={b.enrollmentId}>
                  <td className="px-4 py-3 font-medium">{b.learnerName}</td>
                  <td className="px-4 py-3 text-xs">{b.courseName}</td>
                  <td className="px-4 py-3 text-right">{fmtInr(b.agreedFeeInr)}</td>
                  <td className="px-4 py-3 text-right text-brand-700">{fmtInr(b.schoolPaidInr)}</td>
                  <td className="px-4 py-3 text-right text-slate-500">{fmtInr(b.govtFeePaidInr)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-amber-700">{fmtInr(b.outstandingInr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : tab === 'invoices' ? (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Learner</th><th className="px-4 py-3 text-right">Taxable</th><th className="px-4 py-3 text-right">CGST+SGST</th><th className="px-4 py-3 text-right">Govt Fee</th><th className="px-4 py-3 text-right">Total</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.length === 0 ? <tr><td colSpan={6} className="py-8 text-center text-slate-500">No invoices generated yet.</td></tr> : invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="px-4 py-3 font-mono text-xs">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3">{inv.learnerName}</td>
                  <td className="px-4 py-3 text-right">{fmtInr(inv.subtotalInr)}</td>
                  <td className="px-4 py-3 text-right text-xs">{fmtInr(inv.cgstInr + inv.sgstInr)} ({inv.gstRatePercent}%)</td>
                  <td className="px-4 py-3 text-right text-slate-500">{fmtInr(inv.govtFeeInr)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-navy-900">{fmtInr(inv.totalAmountInr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : tab === 'payroll' ? (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Instructor</th><th className="px-4 py-3">Period</th><th className="px-4 py-3 text-right">Base</th><th className="px-4 py-3 text-right">Net Pay</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payroll.length === 0 ? <tr><td colSpan={5} className="py-8 text-center text-slate-500">No payroll records yet.</td></tr> : payroll.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium">{r.instructorName}</td>
                  <td className="px-4 py-3 font-mono text-xs">{r.periodYear}-{String(r.periodMonth).padStart(2, '0')}</td>
                  <td className="px-4 py-3 text-right">{fmtInr(r.baseSalary)}</td>
                  <td className="px-4 py-3 text-right font-semibold">{fmtInr(r.netPay)}</td>
                  <td className="px-4 py-3 text-xs">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Description</th><th className="px-4 py-3 text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expenses.length === 0 ? <tr><td colSpan={4} className="py-8 text-center text-slate-500">No expenses logged yet.</td></tr> : expenses.map((ex) => (
                <tr key={ex.id}>
                  <td className="px-4 py-3 font-mono text-xs">{String(ex.expenseDate).slice(0, 10)}</td>
                  <td className="px-4 py-3 text-xs">{ex.category}</td>
                  <td className="px-4 py-3">{ex.description}</td>
                  <td className="px-4 py-3 text-right font-semibold text-red-700">{fmtInr(ex.amountInr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="font-semibold capitalize text-navy-900">
                {modal === 'payment' ? 'Record Payment' : modal === 'invoice' ? 'Generate GST Invoice' : modal === 'payroll' ? 'Save Payroll' : 'Record Expense'}
              </h4>
              <button type="button" onClick={() => setModal(null)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            {formError && <div className="mt-3 rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{formError}</div>}

            {modal === 'payment' && (
              <form onSubmit={submitPayment} className="mt-4 space-y-3 text-sm">
                <select required value={payForm.enrollmentId} onChange={(e) => setPayForm((f) => ({ ...f, enrollmentId: e.target.value }))} className="w-full rounded-lg border px-3 py-2">
                  {enrollments.map((enr) => <option key={enr.id} value={enr.id}>{enr.learner?.fullName} — {enr.course?.name}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select value={payForm.category} onChange={(e) => setPayForm((f) => ({ ...f, category: e.target.value }))} className="rounded-lg border px-2 py-2">
                    <option value="COURSE_FEE">Course Fee</option>
                    <option value="EXTRA_LESSON">Extra Lesson</option>
                    <option value="GOVT_LICENCE_FEE">Govt Licence Fee</option>
                    <option value="OTHER">Other</option>
                  </select>
                  <select value={payForm.method} onChange={(e) => setPayForm((f) => ({ ...f, method: e.target.value }))} className="rounded-lg border px-2 py-2">
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                </div>
                <input required type="number" min="1" placeholder="Amount (₹)" value={payForm.amountInr} onChange={(e) => setPayForm((f) => ({ ...f, amountInr: e.target.value }))} className="w-full rounded-lg border px-3 py-2" />
                <input placeholder="Ref / UTR (optional)" value={payForm.referenceNumber} onChange={(e) => setPayForm((f) => ({ ...f, referenceNumber: e.target.value }))} className="w-full rounded-lg border px-3 py-2" />
                <button disabled={saving} type="submit" className="w-full rounded-lg bg-brand-600 py-2 font-medium text-white">Save Payment</button>
              </form>
            )}

            {modal === 'invoice' && (
              <form onSubmit={submitInvoice} className="mt-4 space-y-3 text-sm">
                <select required value={invForm.enrollmentId} onChange={(e) => setInvForm((f) => ({ ...f, enrollmentId: e.target.value }))} className="w-full rounded-lg border px-3 py-2">
                  {enrollments.map((enr) => <option key={enr.id} value={enr.id}>{enr.learner?.fullName} — {enr.course?.name}</option>)}
                </select>
                <input required type="number" min="0" placeholder="Taxable School Fee (₹)" value={invForm.subtotalInr} onChange={(e) => setInvForm((f) => ({ ...f, subtotalInr: e.target.value }))} className="w-full rounded-lg border px-3 py-2" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" min="0" max="28" value={invForm.gstRatePercent} onChange={(e) => setInvForm((f) => ({ ...f, gstRatePercent: e.target.value }))} placeholder="GST %" className="rounded-lg border px-3 py-2" />
                  <input type="number" min="0" value={invForm.govtFeeInr} onChange={(e) => setInvForm((f) => ({ ...f, govtFeeInr: e.target.value }))} placeholder="Govt Fee (0% GST)" className="rounded-lg border px-3 py-2" />
                </div>
                <button disabled={saving} type="submit" className="w-full rounded-lg bg-brand-600 py-2 font-medium text-white">Generate GST Invoice</button>
              </form>
            )}

            {modal === 'payroll' && (
              <form onSubmit={submitPayroll} className="mt-4 space-y-3 text-sm">
                <select required value={prForm.instructorId} onChange={(e) => setPrForm((f) => ({ ...f, instructorId: e.target.value }))} className="w-full rounded-lg border px-3 py-2">
                  {instructors.map((i) => <option key={i.id} value={i.id}>{i.user?.fullName} ({i.employeeCode})</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" value={prForm.periodYear} onChange={(e) => setPrForm((f) => ({ ...f, periodYear: e.target.value }))} className="rounded-lg border px-3 py-2" />
                  <input type="number" min="1" max="12" value={prForm.periodMonth} onChange={(e) => setPrForm((f) => ({ ...f, periodMonth: e.target.value }))} className="rounded-lg border px-3 py-2" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input type="number" placeholder="Base" value={prForm.baseSalary} onChange={(e) => setPrForm((f) => ({ ...f, baseSalary: e.target.value }))} className="rounded-lg border px-2 py-2" />
                  <input type="number" placeholder="Bonus" value={prForm.bonus} onChange={(e) => setPrForm((f) => ({ ...f, bonus: e.target.value }))} className="rounded-lg border px-2 py-2" />
                  <input type="number" placeholder="Ded." value={prForm.deductions} onChange={(e) => setPrForm((f) => ({ ...f, deductions: e.target.value }))} className="rounded-lg border px-2 py-2" />
                </div>
                <select value={prForm.status} onChange={(e) => setPrForm((f) => ({ ...f, status: e.target.value }))} className="w-full rounded-lg border px-3 py-2">
                  <option value="PENDING">PENDING</option>
                  <option value="PAID">PAID</option>
                </select>
                <button disabled={saving} type="submit" className="w-full rounded-lg bg-brand-600 py-2 font-medium text-white">Save Payroll</button>
              </form>
            )}

            {modal === 'expense' && (
              <form onSubmit={submitExpense} className="mt-4 space-y-3 text-sm">
                <select value={expForm.category} onChange={(e) => setExpForm((f) => ({ ...f, category: e.target.value }))} className="w-full rounded-lg border px-3 py-2">
                  {['RENT', 'UTILITIES', 'INSURANCE', 'FUEL', 'SERVICE', 'FINE', 'SALARY', 'OTHER'].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input required placeholder="Description" value={expForm.description} onChange={(e) => setExpForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-lg border px-3 py-2" />
                <div className="grid grid-cols-2 gap-2">
                  <input required type="number" min="1" placeholder="Amount (₹)" value={expForm.amountInr} onChange={(e) => setExpForm((f) => ({ ...f, amountInr: e.target.value }))} className="rounded-lg border px-3 py-2" />
                  <input required type="date" value={expForm.expenseDate} onChange={(e) => setExpForm((f) => ({ ...f, expenseDate: e.target.value }))} className="rounded-lg border px-3 py-2" />
                </div>
                <button disabled={saving} type="submit" className="w-full rounded-lg bg-brand-600 py-2 font-medium text-white">Save Expense</button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
