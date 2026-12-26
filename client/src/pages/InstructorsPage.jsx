import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2, Plus, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractApiError, instructorApi } from '../services/api';

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: '',
  gender: 'MALE',
  vehicleCategory: 'FOUR_WHEELER',
  shiftStart: '06:00',
  shiftEnd: '14:00',
  licenceNumber: '',
  specialization: '',
};

export default function InstructorsPage() {
  const { role } = useAuth();
  const isAdmin = role === 'ADMIN';

  const [instructors, setInstructors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await instructorApi.list({
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(categoryFilter ? { vehicleCategory: categoryFilter } : {}),
      });
      setInstructors(list);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load instructors.'));
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await instructorApi.create(form);
      setForm(EMPTY_FORM);
      setShowCreate(false);
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to add instructor.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (ins) => {
    try {
      await instructorApi.update(ins.id, { isActive: !ins.isActive });
      await load();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update instructor status.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-navy-900">Instructors &amp; Shifts</h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage instructor profiles, vehicle categories, shift hours (06:00–20:00), and active
            availability.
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
            <span>Add Instructor</span>
          </button>
        )}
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
              placeholder="Search name, code, or email..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All categories</option>
            <option value="FOUR_WHEELER">Four-Wheeler</option>
            <option value="TWO_WHEELER">Two-Wheeler</option>
            <option value="BOTH">Both</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Instructor</th>
                <th className="px-5 py-3 font-medium">Gender</th>
                <th className="px-5 py-3 font-medium">Category</th>
                <th className="px-5 py-3 font-medium">Shift</th>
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
              ) : instructors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    No instructors found.
                  </td>
                </tr>
              ) : (
                instructors.map((ins) => (
                  <tr key={ins.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-medium text-navy-900">{ins.user?.fullName}</p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {ins.employeeCode} · {ins.user?.email}
                      </p>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">{ins.gender || '—'}</td>
                    <td className="px-5 py-3 text-xs text-slate-700">{ins.vehicleCategory}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-700">
                      {ins.shiftStart} – {ins.shiftEnd}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">{ins.lessonCount}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleActive(ins)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          ins.isActive
                            ? 'bg-brand-50 text-brand-700 hover:bg-brand-100'
                            : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                        }`}
                      >
                        {ins.isActive ? 'Active' : 'Inactive'}
                      </button>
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
              <h4 className="text-base font-semibold text-navy-900">Add Instructor</h4>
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
                  placeholder="First name"
                  value={form.firstName}
                  onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  placeholder="Last name"
                  value={form.lastName}
                  onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="email"
                  placeholder="Email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Phone"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <input
                required
                type="password"
                placeholder="Temp password (8+ chars, A-Z, a-z, 0-9)"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={form.gender}
                  onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
                <select
                  value={form.vehicleCategory}
                  onChange={(e) => setForm((f) => ({ ...f, vehicleCategory: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  <option value="FOUR_WHEELER">Four-Wheeler</option>
                  <option value="TWO_WHEELER">Two-Wheeler</option>
                  <option value="BOTH">Both</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-500">Shift Start</label>
                  <input
                    type="time"
                    value={form.shiftStart}
                    onChange={(e) => setForm((f) => ({ ...f, shiftStart: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500">Shift End</label>
                  <input
                    type="time"
                    value={form.shiftEnd}
                    onChange={(e) => setForm((f) => ({ ...f, shiftEnd: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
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
                  <span>Save Instructor</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
