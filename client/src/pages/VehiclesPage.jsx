import { useCallback, useEffect, useMemo, useState } from 'react';
import { Car, CheckCircle2, Loader2, Plus, Wrench, X } from 'lucide-react';
import StatusCard from '../components/StatusCard';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import DetailDrawer, {
  ActivityTimeline,
  DetailField,
  DetailSection,
} from '../components/ui/DetailDrawer';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';
import { extractApiError, vehicleApi } from '../services/api';
import { formatDate, formatEnum, formatNumber } from '../utils/formatters';

const EMPTY_VEHICLE = {
  vehicleCode: '',
  registrationNumber: '',
  vehicleType: 'CAR',
  make: '',
  model: '',
  year: 2025,
  transmission: 'MANUAL',
  hasDualControl: true,
  fuelType: 'Petrol',
};

export default function VehiclesPage() {
  const { role } = useAuth();
  const toast = useToast();
  const isAdmin = role === 'ADMIN';

  const [data, setData] = useState({
    items: [],
    summary: { totalCars: 0, totalScooters: 0, availableCars: 0, availableScooters: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selected, setSelected] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_VEHICLE);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await vehicleApi.list();
      setData(res);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load fleet vehicles.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await vehicleApi.create({ ...form, year: Number(form.year) });
      setForm(EMPTY_VEHICLE);
      setShowCreate(false);
      toast.success('Vehicle added to fleet.');
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to add vehicle.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = useCallback(
    async (id, status) => {
      try {
        await vehicleApi.update(id, { status });
        setSelected((prev) => (prev?.id === id ? { ...prev, status } : prev));
        toast.success(`Vehicle status updated to ${formatEnum(status)}.`);
        await load();
      } catch (err) {
        toast.error(extractApiError(err, 'Unable to update vehicle status.'));
      }
    },
    [load, toast]
  );

  const columns = useMemo(
    () => [
      {
        id: 'vehicle',
        label: 'Vehicle',
        accessor: (v) => `${v.make} ${v.model}`,
        width: 210,
        hideable: false,
        render: (v) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-navy-900">
              {v.make} {v.model}
            </p>
            <p className="truncate font-mono text-[11px] text-slate-400">{v.vehicleCode}</p>
          </div>
        ),
      },
      {
        id: 'registrationNumber',
        label: 'Registration',
        accessor: 'registrationNumber',
        width: 150,
        mono: true,
      },
      {
        id: 'vehicleType',
        label: 'Type',
        accessor: 'vehicleType',
        width: 110,
        filter: {
          type: 'select',
          options: [
            { value: 'CAR', label: 'Car' },
            { value: 'SCOOTER', label: 'Scooter' },
          ],
        },
        render: (v, val) => formatEnum(val),
      },
      {
        id: 'transmission',
        label: 'Transmission',
        accessor: 'transmission',
        width: 120,
        render: (v, val) => formatEnum(val),
      },
      {
        id: 'fuelType',
        label: 'Fuel',
        accessor: 'fuelType',
        width: 100,
      },
      {
        id: 'hasDualControl',
        label: 'Dual Control',
        accessor: (v) => (v.hasDualControl ? 'Yes' : 'No'),
        width: 110,
        defaultHidden: true,
      },
      {
        id: 'lessonCount',
        label: 'Lessons',
        accessor: 'lessonCount',
        width: 100,
        align: 'right',
        numeric: true,
      },
      {
        id: 'status',
        label: 'Status',
        accessor: 'status',
        width: 150,
        filter: {
          type: 'select',
          options: [
            { value: 'AVAILABLE', label: 'Available' },
            { value: 'MAINTENANCE', label: 'Maintenance' },
            { value: 'BREAKDOWN', label: 'Breakdown' },
            { value: 'RETIRED', label: 'Retired' },
          ],
        },
        render: (v) => (
          <select
            value={v.status}
            onChange={(e) => handleStatusChange(v.id, e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
          >
            <option value="AVAILABLE">Available</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="BREAKDOWN">Breakdown</option>
            <option value="RETIRED">Retired</option>
          </select>
        ),
      },
    ],
    [handleStatusChange]
  );

  const s = data.summary || {};

  return (
    <div className="space-y-4">
      <PageHeader
        title="Fleet & Vehicles"
        subtitle="Track dual-control cars, scooters, availability status, and maintenance readiness."
        actions={
          isAdmin && (
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setShowCreate(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Vehicle</span>
            </button>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatusCard title="Total Cars" value={s.totalCars ?? 0} icon={Car} tone="primary" />
        <StatusCard
          title="Available Cars"
          value={s.availableCars ?? 0}
          icon={CheckCircle2}
          tone="success"
        />
        <StatusCard title="Total Scooters" value={s.totalScooters ?? 0} icon={Wrench} />
        <StatusCard
          title="Available Scooters"
          value={s.availableScooters ?? 0}
          icon={CheckCircle2}
          tone="success"
        />
      </div>

      <DataTable
        tableId="vehicles"
        columns={columns}
        data={data.items}
        loading={loading}
        error={error}
        onRetry={load}
        onRowClick={(row) => setSelected(row)}
        searchPlaceholder="Search code, registration, make, or model..."
      />

      <DetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.make} ${selected.model}` : ''}
        subtitle={selected ? `${selected.vehicleCode} · ${selected.registrationNumber}` : ''}
        status={selected?.status}
      >
        {selected && (
          <>
            <DetailSection title="Specifications">
              <dl className="grid grid-cols-2 gap-3">
                <DetailField label="Type" value={formatEnum(selected.vehicleType)} />
                <DetailField label="Year" value={selected.year} />
                <DetailField label="Transmission" value={formatEnum(selected.transmission)} />
                <DetailField label="Fuel Type" value={selected.fuelType} />
                <DetailField
                  label="Dual Control"
                  value={selected.hasDualControl ? 'Fitted' : 'No'}
                />
                <DetailField
                  label="Odometer"
                  value={selected.odometerKm != null ? `${formatNumber(selected.odometerKm)} km` : '—'}
                />
                <DetailField label="Lessons Completed" value={selected.lessonCount} />
                <DetailField
                  label="Next Service Due"
                  value={formatDate(selected.nextServiceDue)}
                />
                <DetailField
                  label="Insurance Expiry"
                  value={formatDate(selected.insuranceExpiry)}
                />
              </dl>
            </DetailSection>
            <DetailSection title="Update Status">
              <select
                value={selected.status}
                onChange={(e) => handleStatusChange(selected.id, e.target.value)}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900"
              >
                <option value="AVAILABLE">Available</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="BREAKDOWN">Breakdown</option>
                <option value="RETIRED">Retired</option>
              </select>
            </DetailSection>
            <DetailSection title="Activity">
              <ActivityTimeline
                items={[
                  selected.lastServiceDate && {
                    label: 'Last service recorded',
                    timestamp: selected.lastServiceDate,
                  },
                  {
                    label: `Current status: ${formatEnum(selected.status)}`,
                    timestamp: selected.updatedAt || selected.createdAt,
                  },
                ].filter(Boolean)}
              />
            </DetailSection>
          </>
        )}
      </DetailDrawer>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-popover">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-semibold text-navy-900">Add Vehicle</h4>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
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
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Code (e.g. CAR-13)"
                  value={form.vehicleCode}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, vehicleCode: e.target.value.toUpperCase() }))
                  }
                  className="rounded-md border border-slate-200 px-3 py-2 font-mono"
                />
                <input
                  required
                  placeholder="Reg No (e.g. KA01FG1013)"
                  value={form.registrationNumber}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, registrationNumber: e.target.value.toUpperCase() }))
                  }
                  className="rounded-md border border-slate-200 px-3 py-2 font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Make (e.g. Hyundai)"
                  value={form.make}
                  onChange={(e) => setForm((f) => ({ ...f, make: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
                <input
                  required
                  placeholder="Model (e.g. i10 Nios)"
                  value={form.model}
                  onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <select
                  value={form.vehicleType}
                  onChange={(e) => setForm((f) => ({ ...f, vehicleType: e.target.value }))}
                  className="rounded-md border border-slate-200 bg-white px-2 py-2"
                >
                  <option value="CAR">Car</option>
                  <option value="SCOOTER">Scooter</option>
                </select>
                <select
                  value={form.transmission}
                  onChange={(e) => setForm((f) => ({ ...f, transmission: e.target.value }))}
                  className="rounded-md border border-slate-200 bg-white px-2 py-2"
                >
                  <option value="MANUAL">Manual</option>
                  <option value="AUTOMATIC">Automatic</option>
                </select>
                <input
                  type="number"
                  value={form.year}
                  onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
                  className="rounded-md border border-slate-200 px-2 py-2"
                />
              </div>
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={form.hasDualControl}
                  onChange={(e) => setForm((f) => ({ ...f, hasDualControl: e.target.checked }))}
                />
                <span>Dual-control fitted</span>
              </label>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-md border border-slate-200 px-3.5 py-1.5 font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-1.5 font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Add Vehicle</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
