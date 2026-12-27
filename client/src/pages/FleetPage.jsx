import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Fuel, RefreshCw, Wrench, X } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import StatusBadge from '../components/ui/StatusBadge';
import DetailDrawer, { DetailField, DetailSection } from '../components/ui/DetailDrawer';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';
import { extractApiError, fleetApi, vehicleApi } from '../services/api';
import { formatCurrency, formatDate, formatEnum, formatNumber } from '../utils/formatters';

export default function FleetPage() {
  const { role } = useAuth();
  const toast = useToast();
  const canManage = role === 'ADMIN' || role === 'STAFF';

  const [tab, setTab] = useState('breakdowns');
  const [data, setData] = useState({
    services: [],
    fuelLogs: [],
    fines: [],
    drivingLogs: [],
    breakdowns: [],
    alerts: [],
  });
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [selected, setSelected] = useState(null);
  const [modal, setModal] = useState(null);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const [serviceForm, setServiceForm] = useState({
    vehicleId: '',
    serviceDate: today,
    serviceType: 'Periodic Service',
    odometerKm: 10000,
    costInr: 2500,
  });
  const [fuelForm, setFuelForm] = useState({
    vehicleId: '',
    fillDate: today,
    litres: 20,
    costInr: 2100,
    odometerKm: 10000,
  });
  const [fineForm, setFineForm] = useState({
    vehicleId: '',
    fineDate: today,
    violation: '',
    amountInr: 500,
    status: 'UNPAID',
  });
  const [bdForm, setBdForm] = useState({
    vehicleId: '',
    location: '',
    description: '',
    severity: 'HIGH',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, vehRes] = await Promise.all([fleetApi.overview(), vehicleApi.list()]);
      setData(ov);
      setVehicles(vehRes.items || []);
      const firstId = vehRes.items?.[0]?.id || '';
      setServiceForm((f) => ({ ...f, vehicleId: f.vehicleId || firstId }));
      setFuelForm((f) => ({ ...f, vehicleId: f.vehicleId || firstId }));
      setFineForm((f) => ({ ...f, vehicleId: f.vehicleId || firstId }));
      setBdForm((f) => ({ ...f, vehicleId: f.vehicleId || firstId }));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load fleet operations.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = useCallback(
    async (fn, msg) => {
      setError(null);
      setSuccess(null);
      try {
        const res = await fn();
        toast.success(msg || res?.message || 'Updated.');
        setSelected(null);
        await load();
      } catch (err) {
        toast.error(extractApiError(err, 'Action failed.'));
      }
    },
    [load, toast]
  );

  const handleSubmit = async (e, kind) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      if (kind === 'service') {
        await fleetApi.addService({
          ...serviceForm,
          odometerKm: Number(serviceForm.odometerKm),
          costInr: Number(serviceForm.costInr),
        });
      } else if (kind === 'fuel') {
        await fleetApi.addFuel({
          ...fuelForm,
          litres: Number(fuelForm.litres),
          costInr: Number(fuelForm.costInr),
          odometerKm: Number(fuelForm.odometerKm),
        });
      } else if (kind === 'fine') {
        await fleetApi.addFine({ ...fineForm, amountInr: Number(fineForm.amountInr) });
      } else if (kind === 'breakdown') {
        await fleetApi.reportBreakdown(bdForm);
      }
      setModal(null);
      toast.success(`${formatEnum(kind)} recorded.`);
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Save failed.'));
    } finally {
      setSaving(false);
    }
  };

  const breakdownCols = useMemo(
    () => [
      {
        id: 'vehicle',
        label: 'Vehicle',
        accessor: (b) => b.vehicle?.vehicleCode || '',
        width: 140,
        mono: true,
        hideable: false,
      },
      {
        id: 'description',
        label: 'Issue',
        accessor: 'description',
        width: 280,
      },
      {
        id: 'location',
        label: 'Location',
        accessor: 'location',
        width: 150,
        render: (b, v) => v || '—',
      },
      {
        id: 'severity',
        label: 'Severity',
        accessor: 'severity',
        width: 110,
        filter: {
          type: 'select',
          options: [
            { value: 'LOW', label: 'Low' },
            { value: 'MEDIUM', label: 'Medium' },
            { value: 'HIGH', label: 'High' },
            { value: 'CRITICAL', label: 'Critical' },
          ],
        },
        render: (b) => <StatusBadge status={b.severity} />,
      },
      {
        id: 'status',
        label: 'Status',
        accessor: 'status',
        width: 130,
        filter: {
          type: 'select',
          options: [
            { value: 'OPEN', label: 'Open' },
            { value: 'RESOLVED', label: 'Resolved' },
          ],
        },
        render: (b) => <StatusBadge status={b.status} />,
      },
      {
        id: 'reassignedCount',
        label: 'Reassigned',
        accessor: 'reassignedCount',
        width: 110,
        align: 'right',
        numeric: true,
      },
      ...(canManage
        ? [
            {
              id: 'actions',
              label: 'Actions',
              sortable: false,
              searchable: false,
              align: 'right',
              width: 180,
              render: (b) =>
                b.status !== 'RESOLVED' ? (
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => handleAction(() => fleetApi.reassignBreakdown(b.id))}
                      className="inline-flex items-center gap-1 rounded-md border border-brand-200 bg-brand-50 px-2 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-100"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Reassign
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleAction(
                          () => fleetApi.resolveBreakdown(b.id, { status: 'RESOLVED' }),
                          'Breakdown resolved & vehicle set AVAILABLE.'
                        )
                      }
                      className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                    >
                      Resolve
                    </button>
                  </div>
                ) : null,
            },
          ]
        : []),
    ],
    [canManage, handleAction]
  );

  const serviceCols = useMemo(
    () => [
      {
        id: 'serviceDate',
        label: 'Date',
        accessor: 'serviceDate',
        width: 130,
        filter: { type: 'date' },
        render: (s, v) => formatDate(v),
      },
      {
        id: 'vehicle',
        label: 'Vehicle',
        accessor: (s) => s.vehicle?.vehicleCode || '',
        width: 140,
        mono: true,
      },
      { id: 'serviceType', label: 'Service Type', accessor: 'serviceType', width: 200 },
      {
        id: 'odometerKm',
        label: 'Odometer',
        accessor: 'odometerKm',
        width: 130,
        align: 'right',
        numeric: true,
        render: (s, v) => `${formatNumber(v)} km`,
      },
      {
        id: 'costInr',
        label: 'Cost',
        accessor: 'costInr',
        width: 130,
        align: 'right',
        numeric: true,
        render: (s, v) => <span className="font-medium text-navy-900">{formatCurrency(v)}</span>,
      },
    ],
    []
  );

  const fuelCols = useMemo(
    () => [
      {
        id: 'fillDate',
        label: 'Date',
        accessor: 'fillDate',
        width: 130,
        filter: { type: 'date' },
        render: (f, v) => formatDate(v),
      },
      {
        id: 'vehicle',
        label: 'Vehicle',
        accessor: (f) => f.vehicle?.vehicleCode || '',
        width: 140,
        mono: true,
      },
      {
        id: 'litres',
        label: 'Litres',
        accessor: 'litres',
        width: 110,
        align: 'right',
        numeric: true,
        render: (f, v) => `${v} L`,
      },
      {
        id: 'odometerKm',
        label: 'Odometer',
        accessor: 'odometerKm',
        width: 130,
        align: 'right',
        numeric: true,
        render: (f, v) => `${formatNumber(v)} km`,
      },
      {
        id: 'costInr',
        label: 'Cost',
        accessor: 'costInr',
        width: 130,
        align: 'right',
        numeric: true,
        render: (f, v) => <span className="font-medium text-navy-900">{formatCurrency(v)}</span>,
      },
    ],
    []
  );

  const fineCols = useMemo(
    () => [
      {
        id: 'fineDate',
        label: 'Date',
        accessor: 'fineDate',
        width: 130,
        filter: { type: 'date' },
        render: (f, v) => formatDate(v),
      },
      {
        id: 'vehicle',
        label: 'Vehicle',
        accessor: (f) => f.vehicle?.vehicleCode || '',
        width: 140,
        mono: true,
      },
      { id: 'violation', label: 'Violation', accessor: 'violation', width: 240 },
      {
        id: 'amountInr',
        label: 'Amount',
        accessor: 'amountInr',
        width: 130,
        align: 'right',
        numeric: true,
        render: (f, v) => <span className="font-medium text-navy-900">{formatCurrency(v)}</span>,
      },
      {
        id: 'status',
        label: 'Status',
        accessor: 'status',
        width: 130,
        filter: {
          type: 'select',
          options: [
            { value: 'UNPAID', label: 'Unpaid' },
            { value: 'PAID', label: 'Paid' },
          ],
        },
        render: (f) => <StatusBadge status={f.status} />,
      },
      ...(canManage
        ? [
            {
              id: 'action',
              label: 'Action',
              sortable: false,
              searchable: false,
              align: 'right',
              width: 120,
              render: (f) =>
                f.status !== 'PAID' ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleAction(
                        () => fleetApi.updateFineStatus(f.id, 'PAID'),
                        'Fine marked PAID & logged as expense.'
                      )
                    }
                    className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                  >
                    Mark Paid
                  </button>
                ) : null,
            },
          ]
        : []),
    ],
    [canManage, handleAction]
  );

  const tabs = [
    ['breakdowns', 'Breakdowns', data.breakdowns.length],
    ['services', 'Service Logs', data.services.length],
    ['fuel', 'Fuel Logs', data.fuelLogs.length],
    ['fines', 'Traffic Fines', data.fines.length],
  ];

  const activeConfig =
    tab === 'breakdowns'
      ? { id: 'fleet-breakdowns', cols: breakdownCols, rows: data.breakdowns }
      : tab === 'services'
        ? { id: 'fleet-services', cols: serviceCols, rows: data.services }
        : tab === 'fuel'
          ? { id: 'fleet-fuel', cols: fuelCols, rows: data.fuelLogs }
          : { id: 'fleet-fines', cols: fineCols, rows: data.fines };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Fleet Operations"
        subtitle="Service logs, fuel tracking, traffic fines, breakdown reports & lesson reassignment."
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setModal('breakdown');
              }}
              className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
            >
              Report Breakdown
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setModal('fuel');
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-900 hover:bg-slate-50"
            >
              <Fuel className="h-3.5 w-3.5 text-slate-500" />
              <span>Fuel</span>
            </button>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setModal('service');
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-900 hover:bg-slate-50"
                >
                  <Wrench className="h-3.5 w-3.5 text-slate-500" />
                  <span>Service</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setModal('fine');
                  }}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-900 hover:bg-slate-50"
                >
                  + Fine
                </button>
              </>
            )}
          </>
        }
      />

      {data.alerts.length > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>{data.alerts.length} upcoming/overdue insurance or service alert(s).</span>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map(([k, label, count]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setTab(k);
              setSelected(null);
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2 text-xs font-medium transition-colors ${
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

      <DataTable
        tableId={activeConfig.id}
        columns={activeConfig.cols}
        data={activeConfig.rows}
        loading={loading}
        error={error}
        onRetry={load}
        onRowClick={(row) => setSelected({ kind: tab, row })}
        searchPlaceholder={`Search ${tab}...`}
      />

      <DetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.row?.vehicle?.vehicleCode || 'Fleet Record'}
        subtitle={selected ? formatEnum(selected.kind) : ''}
        status={selected?.row?.status || selected?.row?.severity}
      >
        {selected?.kind === 'breakdowns' && (
          <DetailSection title="Breakdown Details">
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label="Vehicle" value={selected.row.vehicle?.vehicleCode} mono />
              <DetailField label="Severity" value={<StatusBadge status={selected.row.severity} />} />
              <DetailField label="Location" value={selected.row.location} />
              <DetailField label="Reassigned Lessons" value={selected.row.reassignedCount} />
              <DetailField label="Description" value={selected.row.description} fullWidth />
            </dl>
          </DetailSection>
        )}
        {selected?.kind === 'services' && (
          <DetailSection title="Service Record">
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label="Vehicle" value={selected.row.vehicle?.vehicleCode} mono />
              <DetailField label="Date" value={formatDate(selected.row.serviceDate)} />
              <DetailField label="Type" value={selected.row.serviceType} />
              <DetailField label="Odometer" value={`${formatNumber(selected.row.odometerKm)} km`} />
              <DetailField label="Cost" value={formatCurrency(selected.row.costInr)} />
            </dl>
          </DetailSection>
        )}
        {selected?.kind === 'fuel' && (
          <DetailSection title="Fuel Log">
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label="Vehicle" value={selected.row.vehicle?.vehicleCode} mono />
              <DetailField label="Date" value={formatDate(selected.row.fillDate)} />
              <DetailField label="Litres" value={`${selected.row.litres} L`} />
              <DetailField label="Odometer" value={`${formatNumber(selected.row.odometerKm)} km`} />
              <DetailField label="Cost" value={formatCurrency(selected.row.costInr)} />
            </dl>
          </DetailSection>
        )}
        {selected?.kind === 'fines' && (
          <DetailSection title="Traffic Fine">
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label="Vehicle" value={selected.row.vehicle?.vehicleCode} mono />
              <DetailField label="Date" value={formatDate(selected.row.fineDate)} />
              <DetailField label="Violation" value={selected.row.violation} fullWidth />
              <DetailField label="Amount" value={formatCurrency(selected.row.amountInr)} />
              <DetailField label="Status" value={<StatusBadge status={selected.row.status} />} />
            </dl>
          </DetailSection>
        )}
      </DetailDrawer>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-popover">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-semibold capitalize text-navy-900">{modal}</h4>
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
            <form onSubmit={(e) => handleSubmit(e, modal)} className="mt-4 space-y-3 text-xs">
              <select
                required
                value={
                  modal === 'service'
                    ? serviceForm.vehicleId
                    : modal === 'fuel'
                      ? fuelForm.vehicleId
                      : modal === 'fine'
                        ? fineForm.vehicleId
                        : bdForm.vehicleId
                }
                onChange={(e) => {
                  const v = e.target.value;
                  if (modal === 'service') setServiceForm((f) => ({ ...f, vehicleId: v }));
                  if (modal === 'fuel') setFuelForm((f) => ({ ...f, vehicleId: v }));
                  if (modal === 'fine') setFineForm((f) => ({ ...f, vehicleId: v }));
                  if (modal === 'breakdown') setBdForm((f) => ({ ...f, vehicleId: v }));
                }}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vehicleCode} — {v.make} {v.model}
                  </option>
                ))}
              </select>

              {modal === 'service' && (
                <>
                  <input
                    required
                    placeholder="Service type"
                    value={serviceForm.serviceType}
                    onChange={(e) => setServiceForm((f) => ({ ...f, serviceType: e.target.value }))}
                    className="w-full rounded-md border border-slate-200 px-3 py-2"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      type="number"
                      placeholder="Odometer"
                      value={serviceForm.odometerKm}
                      onChange={(e) => setServiceForm((f) => ({ ...f, odometerKm: e.target.value }))}
                      className="rounded-md border border-slate-200 px-3 py-2"
                    />
                    <input
                      required
                      type="number"
                      placeholder="Cost (₹)"
                      value={serviceForm.costInr}
                      onChange={(e) => setServiceForm((f) => ({ ...f, costInr: e.target.value }))}
                      className="rounded-md border border-slate-200 px-3 py-2"
                    />
                  </div>
                </>
              )}
              {modal === 'fuel' && (
                <div className="grid grid-cols-3 gap-2">
                  <input
                    required
                    type="number"
                    placeholder="Litres"
                    value={fuelForm.litres}
                    onChange={(e) => setFuelForm((f) => ({ ...f, litres: e.target.value }))}
                    className="rounded-md border border-slate-200 px-2 py-2"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Cost (₹)"
                    value={fuelForm.costInr}
                    onChange={(e) => setFuelForm((f) => ({ ...f, costInr: e.target.value }))}
                    className="rounded-md border border-slate-200 px-2 py-2"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Km"
                    value={fuelForm.odometerKm}
                    onChange={(e) => setFuelForm((f) => ({ ...f, odometerKm: e.target.value }))}
                    className="rounded-md border border-slate-200 px-2 py-2"
                  />
                </div>
              )}
              {modal === 'fine' && (
                <>
                  <input
                    required
                    placeholder="Violation"
                    value={fineForm.violation}
                    onChange={(e) => setFineForm((f) => ({ ...f, violation: e.target.value }))}
                    className="w-full rounded-md border border-slate-200 px-3 py-2"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Amount (₹)"
                    value={fineForm.amountInr}
                    onChange={(e) => setFineForm((f) => ({ ...f, amountInr: e.target.value }))}
                    className="w-full rounded-md border border-slate-200 px-3 py-2"
                  />
                </>
              )}
              {modal === 'breakdown' && (
                <>
                  <input
                    placeholder="Location"
                    value={bdForm.location}
                    onChange={(e) => setBdForm((f) => ({ ...f, location: e.target.value }))}
                    className="w-full rounded-md border border-slate-200 px-3 py-2"
                  />
                  <textarea
                    required
                    rows={2}
                    placeholder="Describe breakdown..."
                    value={bdForm.description}
                    onChange={(e) => setBdForm((f) => ({ ...f, description: e.target.value }))}
                    className="w-full rounded-md border border-slate-200 px-3 py-2"
                  />
                  <select
                    value={bdForm.severity}
                    onChange={(e) => setBdForm((f) => ({ ...f, severity: e.target.value }))}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </>
              )}
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="rounded-md border border-slate-200 px-3.5 py-1.5 font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  disabled={saving}
                  type="submit"
                  className="rounded-md bg-brand-600 px-3.5 py-1.5 font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
