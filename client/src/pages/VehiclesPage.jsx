import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Car, CheckCircle2, Loader2, Plus, Search, Wrench, X } from 'lucide-react';
import StatusCard from '../components/StatusCard';
import { useAuth } from '../context/AuthContext';
import { extractApiError, vehicleApi } from '../services/api';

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

const statusBadge = {
  AVAILABLE: 'bg-brand-50 text-brand-700',
  MAINTENANCE: 'bg-amber-50 text-amber-700',
  BREAKDOWN: 'bg-red-50 text-red-700',
  RETIRED: 'bg-slate-200 text-slate-600',
};

export default function VehiclesPage() {
  const { role } = useAuth();
  const isAdmin = role === 'ADMIN';

  const [data, setData] = useState({
    items: [],
    summary: { totalCars: 0, totalScooters: 0, availableCars: 0, availableScooters: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_VEHICLE);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await vehicleApi.list({
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(typeFilter ? { vehicleType: typeFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setData(res);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load fleet vehicles.'));
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter]);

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
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to add vehicle.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await vehicleApi.update(id, { status });
      await load();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update vehicle status.'));
    }
  };

  const s = data.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-navy-900">Fleet &amp; Vehicles</h2>
          <p className="mt-1 text-sm text-slate-500">
            Track dual-control cars, scooters, availability status, and maintenance readiness.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowCreate(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add Vehicle</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatusCard title="Total Cars" value={s.totalCars ?? 0} icon={Car} />
        <StatusCard title="Available Cars" value={s.availableCars ?? 0} icon={CheckCircle2} tone="success" />
        <StatusCard title="Total Scooters" value={s.totalScooters ?? 0} icon={Wrench} />
        <StatusCard
          title="Available Scooters"
          value={s.availableScooters ?? 0}
          icon={CheckCircle2}
          tone="success"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, registration, make, or model..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All types</option>
            <option value="CAR">Cars</option>
            <option value="SCOOTER">Scooters</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="BREAKDOWN">Breakdown</option>
            <option value="RETIRED">Retired</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Vehicle</th>
                <th className="px-5 py-3 font-medium">Registration</th>
                <th className="px-5 py-3 font-medium">Type</th>
                <th className="px-5 py-3 font-medium">Specs</th>
                <th className="px-5 py-3 font-medium">Lessons</th>
                <th className="px-5 py-3 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-brand-600" />
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    No vehicles found.
                  </td>
                </tr>
              ) : (
                data.items.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-medium text-navy-900">
                        {v.make} {v.model}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">{v.vehicleCode}</p>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-700">
                      {v.registrationNumber}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">{v.vehicleType}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {v.transmission} · {v.fuelType}
                      {v.hasDualControl ? ' · Dual Control' : ''}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">{v.lessonCount}</td>
                    <td className="px-5 py-3 text-right">
                      <select
                        value={v.status}
                        onChange={(e) => handleStatusChange(v.id, e.target.value)}
                        className={`rounded-full border-0 px-2.5 py-1 text-xs font-medium ${
                          statusBadge[v.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <option value="AVAILABLE">AVAILABLE</option>
                        <option value="MAINTENANCE">MAINTENANCE</option>
                        <option value="BREAKDOWN">BREAKDOWN</option>
                        <option value="RETIRED">RETIRED</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-semibold text-navy-900">Add Vehicle</h4>
              <button type="button" onClick={() => setShowCreate(false)} className="rounded p-1 hover:bg-slate-100">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            {formError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {formError}
              </div>
            )}
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Code (e.g. CAR-13)"
                  value={form.vehicleCode}
                  onChange={(e) => setForm((f) => ({ ...f, vehicleCode: e.target.value.toUpperCase() }))}
                  className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
                <input
                  required
                  placeholder="Reg No (e.g. KA01FG1013)"
                  value={form.registrationNumber}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, registrationNumber: e.target.value.toUpperCase() }))
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Make (e.g. Hyundai)"
                  value={form.make}
                  onChange={(e) => setForm((f) => ({ ...f, make: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  placeholder="Model (e.g. i10 Nios)"
                  value={form.model}
                  onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <select
                  value={form.vehicleType}
                  onChange={(e) => setForm((f) => ({ ...f, vehicleType: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-2"
                >
                  <option value="CAR">Car</option>
                  <option value="SCOOTER">Scooter</option>
                </select>
                <select
                  value={form.transmission}
                  onChange={(e) => setForm((f) => ({ ...f, transmission: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-2"
                >
                  <option value="MANUAL">Manual</option>
                  <option value="AUTOMATIC">Automatic</option>
                </select>
                <input
                  type="number"
                  value={form.year}
                  onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-2 py-2"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={form.hasDualControl}
                  onChange={(e) => setForm((f) => ({ ...f, hasDualControl: e.target.checked }))}
                />
                <span>Dual-control fitted</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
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
