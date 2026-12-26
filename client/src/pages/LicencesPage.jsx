import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { enrollmentApi, extractApiError, learnerApi, licenceApi } from '../services/api';

const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const alertBadge = {
  VALID: 'bg-brand-50 text-brand-700',
  EXPIRING_SOON: 'bg-amber-50 text-amber-700',
  EXPIRED: 'bg-red-50 text-red-700',
};

const resultBadge = {
  SCHEDULED: 'bg-sky-50 text-sky-700',
  PASSED: 'bg-brand-50 text-brand-700',
  FAILED: 'bg-red-50 text-red-700',
  ABSENT: 'bg-amber-50 text-amber-700',
  CANCELLED: 'bg-slate-200 text-slate-600',
};

export default function LicencesPage() {
  const { role } = useAuth();
  const canManage = role === 'ADMIN' || role === 'STAFF';

  const [licences, setLicences] = useState([]);
  const [alertsCount, setAlertsCount] = useState(0);
  const [tests, setTests] = useState([]);
  const [learners, setLearners] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [showLlModal, setShowLlModal] = useState(false);
  const [llForm, setLlForm] = useState({
    learnerId: '',
    licenceNumber: '',
    vehicleCategory: 'FOUR_WHEELER',
    rtoOffice: 'KA-01 Koramangala',
    issueDate: '',
    notes: '',
  });

  const [showTestModal, setShowTestModal] = useState(false);
  const [testForm, setTestForm] = useState({
    enrollmentId: '',
    learnerLicenceId: '',
    date: '',
    time: '10:00',
    rtoOffice: '',
    previousTestId: '',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [llRes, testList, lrnRes, enrRes] = await Promise.all([
        licenceApi.list(),
        licenceApi.listTests(),
        canManage ? learnerApi.list({ limit: 50 }) : Promise.resolve({ items: [] }),
        canManage ? enrollmentApi.list({ status: 'ACTIVE', limit: 50 }) : Promise.resolve({ items: [] }),
      ]);
      setLicences(llRes.items);
      setAlertsCount(llRes.alertsCount);
      setTests(testList);
      setLearners(lrnRes.items || []);
      setEnrollments(enrRes.items || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load licence & RTO data.'));
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveLl = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await licenceApi.save(llForm);
      setShowLlModal(false);
      setSuccess("Learner's licence saved (6-month expiry applied automatically).");
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to save learner licence.'));
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyLl = async (id, verificationStatus) => {
    setError(null);
    setSuccess(null);
    try {
      await licenceApi.verify(id, { verificationStatus });
      setSuccess(`Licence marked ${verificationStatus}.`);
      await load();
    } catch (err) {
      setError(extractApiError(err, 'Verification update failed.'));
    }
  };

  const handleScheduleTest = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const testDate = `${testForm.date}T${testForm.time}:00+05:30`;
      await licenceApi.scheduleTest({
        enrollmentId: testForm.enrollmentId,
        learnerLicenceId: testForm.learnerLicenceId,
        testDate,
        ...(testForm.rtoOffice ? { rtoOffice: testForm.rtoOffice } : {}),
        ...(testForm.previousTestId ? { previousTestId: testForm.previousTestId } : {}),
      });
      setShowTestModal(false);
      setSuccess('RTO driving test scheduled with practice vehicle allocated.');
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to schedule RTO test.'));
    } finally {
      setSaving(false);
    }
  };

  const handleRecordResult = async (testId, result) => {
    setError(null);
    setSuccess(null);
    try {
      await licenceApi.recordResult(testId, { result });
      setSuccess(`RTO test marked ${result}.`);
      await load();
    } catch (err) {
      setError(extractApiError(err, 'Unable to record result.'));
    }
  };

  const openRetest = (test) => {
    setFormError(null);
    setTestForm({
      enrollmentId: test.enrollment?.id || '',
      learnerLicenceId: test.learnerLicence?.id || '',
      date: '',
      time: '10:00',
      rtoOffice: test.rtoOffice || '',
      previousTestId: test.id,
    });
    setShowTestModal(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-navy-900">Licences &amp; RTO Tests</h2>
          <p className="mt-1 text-sm text-slate-500">
            30-day LL waiting rule, 6-month automatic expiry tracking, practice vehicle allocation,
            and retest management.
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setLlForm((f) => ({ ...f, learnerId: f.learnerId || learners[0]?.id || '' }));
                setShowLlModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-navy-900 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" />
              <span>Add Licence</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setTestForm({
                  enrollmentId: enrollments[0]?.id || '',
                  learnerLicenceId: licences[0]?.id || '',
                  date: '',
                  time: '10:00',
                  rtoOffice: '',
                  previousTestId: '',
                });
                setShowTestModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" />
              <span>Schedule RTO Test</span>
            </button>
          </div>
        )}
      </div>

      {alertsCount > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <span>
            <strong>{alertsCount}</strong> Learner&apos;s Licence(s) are expired or expiring within
            30 days.
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50 p-3.5 text-sm text-brand-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <span>{success}</span>
        </div>
      )}

      {/* Learner Licences Table */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-semibold text-navy-900">Learner&apos;s Licences</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Learner</th>
                <th className="px-5 py-3 font-medium">LL Number / Class</th>
                <th className="px-5 py-3 font-medium">Issue → Expiry</th>
                <th className="px-5 py-3 font-medium">30-Day Rule</th>
                <th className="px-5 py-3 font-medium">Status</th>
                {canManage && <th className="px-5 py-3 text-right font-medium">Verify</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-brand-600" />
                  </td>
                </tr>
              ) : licences.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    No learner licences recorded yet.
                  </td>
                </tr>
              ) : (
                licences.map((ll) => (
                  <tr key={ll.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-navy-900">
                      {ll.learner?.fullName}
                      <span className="block font-mono text-[11px] text-slate-400">
                        {ll.learner?.learnerCode}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      <span className="font-mono font-medium text-navy-900">{ll.licenceNumber}</span>
                      <span className="block text-slate-500">
                        {ll.vehicleCategory} · {ll.rtoOffice}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">
                      {fmtDate(ll.issueDate)} → {fmtDate(ll.expiryDate)}
                      <span
                        className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          alertBadge[ll.expiryState]
                        }`}
                      >
                        {ll.expiryState === 'EXPIRED'
                          ? 'EXPIRED'
                          : ll.expiryState === 'EXPIRING_SOON'
                            ? `Expires in ${ll.daysRemaining}d`
                            : `${ll.daysRemaining}d left`}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs">
                      {ll.eligibleByWaitRule ? (
                        <span className="font-medium text-brand-700">Eligible</span>
                      ) : (
                        <span className="text-amber-700">{ll.waitDaysRemaining}d wait left</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {ll.verificationStatus}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-5 py-3 text-right">
                        {ll.verificationStatus !== 'VERIFIED' && (
                          <button
                            type="button"
                            onClick={() => handleVerifyLl(ll.id, 'VERIFIED')}
                            className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
                          >
                            Verify
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* RTO Driving Tests Table */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-semibold text-navy-900">RTO Driving Tests</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Test / Attempt</th>
                <th className="px-5 py-3 font-medium">Learner</th>
                <th className="px-5 py-3 font-medium">Date / RTO</th>
                <th className="px-5 py-3 font-medium">Vehicle</th>
                <th className="px-5 py-3 font-medium">Result</th>
                {canManage && <th className="px-5 py-3 text-right font-medium">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    No RTO driving tests scheduled yet.
                  </td>
                </tr>
              ) : (
                tests.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 text-xs">
                      <span className="font-mono font-medium text-navy-900">{t.testCode}</span>
                      <span className="block text-slate-500">Attempt #{t.attemptNumber}</span>
                    </td>
                    <td className="px-5 py-3 text-xs font-medium text-navy-900">
                      {t.learner?.fullName}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {new Date(t.testDate).toLocaleString('en-IN')}
                      <span className="block text-slate-400">{t.rtoOffice}</span>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-600">
                      {t.allocatedVehicle?.vehicleCode || '—'}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          resultBadge[t.result]
                        }`}
                      >
                        {t.result}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-5 py-3 text-right">
                        {t.result === 'SCHEDULED' ? (
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRecordResult(t.id, 'PASSED')}
                              className="rounded border border-brand-200 bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700"
                            >
                              Pass
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRecordResult(t.id, 'FAILED')}
                              className="rounded border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700"
                            >
                              Fail
                            </button>
                          </div>
                        ) : t.result === 'FAILED' ? (
                          <button
                            type="button"
                            onClick={() => openRetest(t)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium text-navy-900 hover:bg-slate-50"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Retest</span>
                          </button>
                        ) : null}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add Learner Licence Modal */}
      {showLlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-semibold text-navy-900">Record Learner&apos;s Licence</h4>
              <button type="button" onClick={() => setShowLlModal(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            {formError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {formError}
              </div>
            )}
            <form onSubmit={handleSaveLl} className="mt-4 space-y-3 text-sm">
              <select
                required
                value={llForm.learnerId}
                onChange={(e) => setLlForm((f) => ({ ...f, learnerId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">Select learner...</option>
                {learners.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.user?.fullName} ({l.learnerCode})
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="LL Number (e.g. KA01-2026-0001234)"
                value={llForm.licenceNumber}
                onChange={(e) => setLlForm((f) => ({ ...f, licenceNumber: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={llForm.vehicleCategory}
                  onChange={(e) => setLlForm((f) => ({ ...f, vehicleCategory: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  <option value="FOUR_WHEELER">Four-Wheeler</option>
                  <option value="TWO_WHEELER">Two-Wheeler</option>
                  <option value="BOTH">Both</option>
                </select>
                <input
                  required
                  type="date"
                  value={llForm.issueDate}
                  onChange={(e) => setLlForm((f) => ({ ...f, issueDate: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <input
                required
                placeholder="RTO Office (e.g. KA-01 Koramangala)"
                value={llForm.rtoOffice}
                onChange={(e) => setLlForm((f) => ({ ...f, rtoOffice: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
              <p className="text-xs text-slate-500">
                Expiry date is set automatically to <strong>6 months</strong> after the issue date.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLlModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Save Licence</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule RTO Test Modal */}
      {showTestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-semibold text-navy-900">
                {testForm.previousTestId ? 'Schedule RTO Retest' : 'Schedule RTO Driving Test'}
              </h4>
              <button type="button" onClick={() => setShowTestModal(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            {formError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {formError}
              </div>
            )}
            <form onSubmit={handleScheduleTest} className="mt-4 space-y-3 text-sm">
              <select
                required
                value={testForm.enrollmentId}
                onChange={(e) => setTestForm((f) => ({ ...f, enrollmentId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">Select enrollment...</option>
                {enrollments.map((enr) => (
                  <option key={enr.id} value={enr.id}>
                    {enr.learner?.fullName} — {enr.course?.name}
                  </option>
                ))}
              </select>
              <select
                required
                value={testForm.learnerLicenceId}
                onChange={(e) => setTestForm((f) => ({ ...f, learnerLicenceId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">Select verified licence...</option>
                {licences.map((ll) => (
                  <option key={ll.id} value={ll.id}>
                    {ll.licenceNumber} — {ll.learner?.fullName} ({ll.verificationStatus})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="date"
                  value={testForm.date}
                  onChange={(e) => setTestForm((f) => ({ ...f, date: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  type="time"
                  value={testForm.time}
                  onChange={(e) => setTestForm((f) => ({ ...f, time: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <p className="text-xs text-slate-500">
                Requires verified LL, ≥30 days since issue, and auto-allocates the learner&apos;s
                practice vehicle where available.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTestModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Schedule Test</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
