import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Plus, RotateCcw, X } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import StatusBadge from '../components/ui/StatusBadge';
import DetailDrawer, { DetailField, DetailSection } from '../components/ui/DetailDrawer';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';
import { enrollmentApi, extractApiError, learnerApi, licenceApi } from '../services/api';
import { formatDate, formatDateTime, formatEnum } from '../utils/formatters';

export default function LicencesPage() {
  const { role } = useAuth();
  const toast = useToast();
  const canManage = role === 'ADMIN' || role === 'STAFF';

  const [tab, setTab] = useState('licences');
  const [licences, setLicences] = useState([]);
  const [alertsCount, setAlertsCount] = useState(0);
  const [tests, setTests] = useState([]);
  const [learners, setLearners] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [selected, setSelected] = useState(null);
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
      toast.success("Learner's licence saved (6-month expiry applied automatically).");
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to save learner licence.'));
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyLl = useCallback(
    async (id, verificationStatus) => {
      setError(null);
      setSuccess(null);
      try {
        await licenceApi.verify(id, { verificationStatus });
        toast.success(`Licence marked ${verificationStatus}.`);
        setSelected(null);
        await load();
      } catch (err) {
        toast.error(extractApiError(err, 'Verification update failed.'));
      }
    },
    [load, toast]
  );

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
      toast.success('RTO driving test scheduled with practice vehicle allocated.');
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to schedule RTO test.'));
    } finally {
      setSaving(false);
    }
  };

  const handleRecordResult = useCallback(
    async (testId, result) => {
      setError(null);
      setSuccess(null);
      try {
        await licenceApi.recordResult(testId, { result });
        toast.success(`RTO test marked ${result}.`);
        setSelected(null);
        await load();
      } catch (err) {
        toast.error(extractApiError(err, 'Unable to record result.'));
      }
    },
    [load, toast]
  );

  const openRetest = useCallback((test) => {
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
  }, []);

  const licenceCols = useMemo(
    () => [
      {
        id: 'learner',
        label: 'Learner',
        accessor: (ll) => ll.learner?.fullName || '',
        width: 190,
        hideable: false,
        render: (ll) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-navy-900">{ll.learner?.fullName}</p>
            <p className="truncate font-mono text-[11px] text-slate-400">
              {ll.learner?.learnerCode}
            </p>
          </div>
        ),
      },
      {
        id: 'licenceNumber',
        label: 'LL Number',
        accessor: 'licenceNumber',
        width: 180,
        mono: true,
      },
      {
        id: 'vehicleCategory',
        label: 'Class',
        accessor: 'vehicleCategory',
        width: 120,
        render: (ll, v) => formatEnum(v),
      },
      { id: 'rtoOffice', label: 'RTO Office', accessor: 'rtoOffice', width: 170 },
      {
        id: 'validity',
        label: 'Issue → Expiry',
        accessor: 'expiryDate',
        width: 200,
        render: (ll) => (
          <div className="text-xs">
            <p className="text-slate-700">
              {formatDate(ll.issueDate)} → {formatDate(ll.expiryDate)}
            </p>
            <StatusBadge
              status={ll.expiryState}
              label={
                ll.expiryState === 'EXPIRED'
                  ? 'Expired'
                  : ll.expiryState === 'EXPIRING_SOON'
                    ? `Expires in ${ll.daysRemaining}d`
                    : `${ll.daysRemaining}d left`
              }
              className="mt-0.5"
            />
          </div>
        ),
      },
      {
        id: 'waitRule',
        label: '30-Day Rule',
        accessor: (ll) => (ll.eligibleByWaitRule ? 'ELIGIBLE' : `${ll.waitDaysRemaining}d`),
        width: 120,
        render: (ll) =>
          ll.eligibleByWaitRule ? (
            <StatusBadge status="ELIGIBLE" />
          ) : (
            <span className="text-xs font-medium text-amber-700">
              {ll.waitDaysRemaining}d wait
            </span>
          ),
      },
      {
        id: 'verificationStatus',
        label: 'Verification',
        accessor: 'verificationStatus',
        width: 130,
        filter: {
          type: 'select',
          options: [
            { value: 'PENDING', label: 'Pending' },
            { value: 'VERIFIED', label: 'Verified' },
            { value: 'REJECTED', label: 'Rejected' },
          ],
        },
        render: (ll) => <StatusBadge status={ll.verificationStatus} />,
      },
      ...(canManage
        ? [
            {
              id: 'verify',
              label: 'Action',
              sortable: false,
              searchable: false,
              align: 'right',
              width: 100,
              render: (ll) =>
                ll.verificationStatus !== 'VERIFIED' ? (
                  <button
                    type="button"
                    onClick={() => handleVerifyLl(ll.id, 'VERIFIED')}
                    className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                  >
                    Verify
                  </button>
                ) : null,
            },
          ]
        : []),
    ],
    [canManage, handleVerifyLl]
  );

  const testCols = useMemo(
    () => [
      {
        id: 'testCode',
        label: 'Test Code',
        accessor: 'testCode',
        width: 150,
        mono: true,
        hideable: false,
        render: (t) => (
          <div>
            <p className="font-mono text-xs font-medium text-navy-900">{t.testCode}</p>
            <p className="font-sans text-[11px] text-slate-400">Attempt #{t.attemptNumber}</p>
          </div>
        ),
      },
      { id: 'learner', label: 'Learner', accessor: (t) => t.learner?.fullName || '', width: 170 },
      {
        id: 'testDate',
        label: 'Test Date',
        accessor: 'testDate',
        width: 180,
        render: (t, v) => formatDateTime(v),
      },
      { id: 'rtoOffice', label: 'RTO Office', accessor: 'rtoOffice', width: 170 },
      {
        id: 'vehicle',
        label: 'Vehicle',
        accessor: (t) => t.allocatedVehicle?.vehicleCode || '',
        width: 110,
        mono: true,
        render: (t, v) => v || '—',
      },
      {
        id: 'result',
        label: 'Result',
        accessor: 'result',
        width: 120,
        filter: {
          type: 'select',
          options: [
            { value: 'SCHEDULED', label: 'Scheduled' },
            { value: 'PASSED', label: 'Passed' },
            { value: 'FAILED', label: 'Failed' },
          ],
        },
        render: (t) => <StatusBadge status={t.result} />,
      },
      ...(canManage
        ? [
            {
              id: 'action',
              label: 'Action',
              sortable: false,
              searchable: false,
              align: 'right',
              width: 140,
              render: (t) =>
                t.result === 'SCHEDULED' ? (
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => handleRecordResult(t.id, 'PASSED')}
                      className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700"
                    >
                      Pass
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRecordResult(t.id, 'FAILED')}
                      className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700"
                    >
                      Fail
                    </button>
                  </div>
                ) : t.result === 'FAILED' ? (
                  <button
                    type="button"
                    onClick={() => openRetest(t)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-navy-900 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Retest
                  </button>
                ) : null,
            },
          ]
        : []),
    ],
    [canManage, handleRecordResult, openRetest]
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Licences & RTO Tests"
        subtitle="30-day LL waiting rule, 6-month automatic expiry tracking, vehicle allocation, and retests."
        actions={
          canManage && (
            <>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setLlForm((f) => ({ ...f, learnerId: f.learnerId || learners[0]?.id || '' }));
                  setShowLlModal(true);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-900 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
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
                className="inline-flex items-center gap-1 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Schedule RTO Test</span>
              </button>
            </>
          )
        }
      />

      {alertsCount > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            <strong>{alertsCount}</strong> Learner&apos;s Licence(s) are expired or expiring within
            30 days.
          </span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      <div className="flex gap-1 border-b border-slate-200">
        {[
          ['licences', "Learner's Licences", licences.length],
          ['tests', 'RTO Driving Tests', tests.length],
        ].map(([k, label, count]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setTab(k);
              setSelected(null);
            }}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === k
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

      {tab === 'licences' ? (
        <DataTable
          tableId="licences-ll"
          columns={licenceCols}
          data={licences}
          loading={loading}
          error={error}
          onRetry={load}
          onRowClick={(row) => setSelected({ kind: 'll', row })}
          searchPlaceholder="Search learner, LL number, or RTO..."
        />
      ) : (
        <DataTable
          tableId="licences-rto-tests"
          columns={testCols}
          data={tests}
          loading={loading}
          error={error}
          onRetry={load}
          onRowClick={(row) => setSelected({ kind: 'test', row })}
          searchPlaceholder="Search test code, learner, or RTO..."
        />
      )}

      <DetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={
          selected?.kind === 'll'
            ? selected.row.licenceNumber
            : selected?.row?.testCode || 'Details'
        }
        subtitle={selected?.row?.learner?.fullName}
        status={
          selected?.kind === 'll' ? selected.row.verificationStatus : selected?.row?.result
        }
      >
        {selected?.kind === 'll' && (
          <DetailSection title="Learner's Licence">
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label="Learner" value={selected.row.learner?.fullName} />
              <DetailField label="Learner Code" value={selected.row.learner?.learnerCode} mono />
              <DetailField label="Class" value={formatEnum(selected.row.vehicleCategory)} />
              <DetailField label="RTO Office" value={selected.row.rtoOffice} />
              <DetailField label="Issue Date" value={formatDate(selected.row.issueDate)} />
              <DetailField label="Expiry Date" value={formatDate(selected.row.expiryDate)} />
              <DetailField
                label="Expiry Status"
                value={<StatusBadge status={selected.row.expiryState} />}
              />
              <DetailField
                label="30-Day Wait Rule"
                value={
                  selected.row.eligibleByWaitRule
                    ? 'Eligible for test'
                    : `${selected.row.waitDaysRemaining} day(s) remaining`
                }
              />
            </dl>
          </DetailSection>
        )}
        {selected?.kind === 'test' && (
          <DetailSection title="RTO Driving Test">
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label="Test Code" value={selected.row.testCode} mono />
              <DetailField label="Attempt #" value={selected.row.attemptNumber} />
              <DetailField label="Learner" value={selected.row.learner?.fullName} />
              <DetailField label="RTO Office" value={selected.row.rtoOffice} />
              <DetailField label="Date & Time" value={formatDateTime(selected.row.testDate)} fullWidth />
              <DetailField
                label="Allocated Vehicle"
                value={selected.row.allocatedVehicle?.vehicleCode}
                mono
              />
              <DetailField label="Result" value={<StatusBadge status={selected.row.result} />} />
            </dl>
          </DetailSection>
        )}
      </DetailDrawer>

      {showLlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-popover">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-semibold text-navy-900">Record Learner&apos;s Licence</h4>
              <button type="button" onClick={() => setShowLlModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            {formError && (
              <div className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}
            <form onSubmit={handleSaveLl} className="mt-4 space-y-3 text-xs">
              <select
                required
                value={llForm.learnerId}
                onChange={(e) => setLlForm((f) => ({ ...f, learnerId: e.target.value }))}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2"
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
                className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={llForm.vehicleCategory}
                  onChange={(e) => setLlForm((f) => ({ ...f, vehicleCategory: e.target.value }))}
                  className="rounded-md border border-slate-200 bg-white px-3 py-2"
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
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
              </div>
              <input
                required
                placeholder="RTO Office (e.g. KA-01 Koramangala)"
                value={llForm.rtoOffice}
                onChange={(e) => setLlForm((f) => ({ ...f, rtoOffice: e.target.value }))}
                className="w-full rounded-md border border-slate-200 px-3 py-2"
              />
              <p className="text-[11px] text-slate-500">
                Expiry date is set automatically to <strong>6 months</strong> after the issue date.
              </p>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowLlModal(false)}
                  className="rounded-md border border-slate-200 px-3.5 py-1.5 font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-1.5 font-medium text-white"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Save Licence</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showTestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-popover">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-semibold text-navy-900">
                {testForm.previousTestId ? 'Schedule RTO Retest' : 'Schedule RTO Driving Test'}
              </h4>
              <button type="button" onClick={() => setShowTestModal(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            {formError && (
              <div className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}
            <form onSubmit={handleScheduleTest} className="mt-4 space-y-3 text-xs">
              <select
                required
                value={testForm.enrollmentId}
                onChange={(e) => setTestForm((f) => ({ ...f, enrollmentId: e.target.value }))}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2"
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
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2"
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
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
                <input
                  required
                  type="time"
                  value={testForm.time}
                  onChange={(e) => setTestForm((f) => ({ ...f, time: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Requires verified LL, ≥30 days since issue, and auto-allocates the practice vehicle
                where available.
              </p>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowTestModal(false)}
                  className="rounded-md border border-slate-200 px-3.5 py-1.5 font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-1.5 font-medium text-white"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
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
