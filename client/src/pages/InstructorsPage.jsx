import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Plus, X } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import StatusBadge from '../components/ui/StatusBadge';
import DetailDrawer, {
  ActivityTimeline,
  DetailField,
  DetailSection,
} from '../components/ui/DetailDrawer';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';
import { extractApiError, instructorApi } from '../services/api';
import { formatEnum } from '../utils/formatters';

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
  const toast = useToast();
  const isAdmin = role === 'ADMIN';

  const [instructors, setInstructors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selected, setSelected] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await instructorApi.list();
      setInstructors(list);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load instructors.'));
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
      await instructorApi.create(form);
      setForm(EMPTY_FORM);
      setShowCreate(false);
      toast.success('Instructor added successfully.');
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to add instructor.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = useCallback(
    async (ins) => {
      try {
        await instructorApi.update(ins.id, { isActive: !ins.isActive });
        setSelected((prev) => (prev?.id === ins.id ? { ...prev, isActive: !ins.isActive } : prev));
        toast.success(`Instructor marked ${!ins.isActive ? 'Active' : 'Inactive'}.`);
        await load();
      } catch (err) {
        toast.error(extractApiError(err, 'Unable to update instructor status.'));
      }
    },
    [load, toast]
  );

  const columns = useMemo(
    () => [
      {
        id: 'instructor',
        label: 'Instructor',
        accessor: (ins) => ins.user?.fullName || '',
        width: 220,
        hideable: false,
        render: (ins) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-navy-900">{ins.user?.fullName}</p>
            <p className="truncate font-mono text-[11px] text-slate-400">{ins.employeeCode}</p>
          </div>
        ),
      },
      {
        id: 'email',
        label: 'Email',
        accessor: (ins) => ins.user?.email || '',
        width: 210,
      },
      {
        id: 'gender',
        label: 'Gender',
        accessor: 'gender',
        width: 100,
        filter: {
          type: 'select',
          options: [
            { value: 'MALE', label: 'Male' },
            { value: 'FEMALE', label: 'Female' },
            { value: 'OTHER', label: 'Other' },
          ],
        },
        render: (ins, val) => formatEnum(val),
      },
      {
        id: 'vehicleCategory',
        label: 'Category',
        accessor: 'vehicleCategory',
        width: 140,
        filter: {
          type: 'select',
          options: [
            { value: 'FOUR_WHEELER', label: 'Four-Wheeler' },
            { value: 'TWO_WHEELER', label: 'Two-Wheeler' },
            { value: 'BOTH', label: 'Both' },
          ],
        },
        render: (ins, val) => formatEnum(val),
      },
      {
        id: 'shift',
        label: 'Shift Hours',
        accessor: (ins) => `${ins.shiftStart} – ${ins.shiftEnd}`,
        width: 140,
        mono: true,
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
        id: 'isActive',
        label: 'Status',
        accessor: (ins) => (ins.isActive ? 'ACTIVE' : 'INACTIVE'),
        width: 120,
        filter: {
          type: 'select',
          options: [
            { value: 'ACTIVE', label: 'Active' },
            { value: 'INACTIVE', label: 'Inactive' },
          ],
        },
        render: (ins) => (
          <button
            type="button"
            onClick={() => toggleActive(ins)}
            title="Click to toggle active status"
          >
            <StatusBadge status={ins.isActive ? 'ACTIVE' : 'INACTIVE'} />
          </button>
        ),
      },
    ],
    [toggleActive]
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Instructors & Shifts"
        subtitle="Manage instructor profiles, vehicle categories, shift hours (06:00–20:00), and availability."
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
              <span>Add Instructor</span>
            </button>
          )
        }
      />

      <DataTable
        tableId="instructors"
        columns={columns}
        data={instructors}
        loading={loading}
        error={error}
        onRetry={load}
        onRowClick={(row) => setSelected(row)}
        searchPlaceholder="Search name, code, or email..."
      />

      <DetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.user?.fullName}
        subtitle={selected?.employeeCode}
        status={selected?.isActive ? 'ACTIVE' : 'INACTIVE'}
        footer={
          selected && (
            <button
              type="button"
              onClick={() => toggleActive(selected)}
              className="rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-navy-900 hover:bg-slate-50"
            >
              {selected.isActive ? 'Deactivate Instructor' : 'Activate Instructor'}
            </button>
          )
        }
      >
        {selected && (
          <>
            <DetailSection title="Instructor Profile">
              <dl className="grid grid-cols-2 gap-3">
                <DetailField label="Email" value={selected.user?.email} />
                <DetailField label="Phone" value={selected.user?.phone} mono />
                <DetailField label="Gender" value={formatEnum(selected.gender)} />
                <DetailField label="Category" value={formatEnum(selected.vehicleCategory)} />
                <DetailField
                  label="Shift Window"
                  value={`${selected.shiftStart} – ${selected.shiftEnd}`}
                  mono
                />
                <DetailField label="Lessons Assigned" value={selected.lessonCount} />
                <DetailField label="Licence No." value={selected.licenceNumber} mono />
                <DetailField label="Specialization" value={selected.specialization} />
              </dl>
            </DetailSection>
            <DetailSection title="Activity">
              <ActivityTimeline
                items={[
                  {
                    label: selected.isActive ? 'Available for scheduling' : 'Marked inactive',
                    timestamp: selected.updatedAt || selected.createdAt,
                  },
                  {
                    label: 'Instructor onboarded',
                    detail: `Employee code: ${selected.employeeCode}`,
                    timestamp: selected.createdAt,
                  },
                ]}
              />
            </DetailSection>
          </>
        )}
      </DetailDrawer>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-popover">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-semibold text-navy-900">Add Instructor</h4>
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
                  placeholder="First name"
                  value={form.firstName}
                  onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
                <input
                  required
                  placeholder="Last name"
                  value={form.lastName}
                  onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="email"
                  placeholder="Email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
                <input
                  placeholder="Phone"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
              </div>
              <input
                required
                type="password"
                placeholder="Temp password (8+ chars, A-Z, a-z, 0-9)"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                className="w-full rounded-md border border-slate-200 px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={form.gender}
                  onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}
                  className="rounded-md border border-slate-200 bg-white px-3 py-2"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
                <select
                  value={form.vehicleCategory}
                  onChange={(e) => setForm((f) => ({ ...f, vehicleCategory: e.target.value }))}
                  className="rounded-md border border-slate-200 bg-white px-3 py-2"
                >
                  <option value="FOUR_WHEELER">Four-Wheeler</option>
                  <option value="TWO_WHEELER">Two-Wheeler</option>
                  <option value="BOTH">Both</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500">Shift Start</label>
                  <input
                    type="time"
                    value={form.shiftStart}
                    onChange={(e) => setForm((f) => ({ ...f, shiftStart: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500">Shift End</label>
                  <input
                    type="time"
                    value={form.shiftEnd}
                    onChange={(e) => setForm((f) => ({ ...f, shiftEnd: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>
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
