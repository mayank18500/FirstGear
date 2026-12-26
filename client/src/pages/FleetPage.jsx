import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Fuel, Loader2, RefreshCw, Wrench, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractApiError, fleetApi, vehicleApi } from '../services/api';

const fmtInr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const fmtDate = (d) => (d ? String(d).slice(0, 10) : '—');

export default function FleetPage() {
  const { role } = useAuth();
  const canManage = role === 'ADMIN' || role === 'STAFF';

  const [tab, setTab] = useState('breakdowns');
  const [data, setData] = useState({ services: [], fuelLogs: [], fines: [], drivingLogs: [], breakdowns: [], alerts: [] });
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [modal, setModal] = useState(null); // 'service' | 'fuel' | 'fine' | 'breakdown'
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const [serviceForm, setServiceForm] = useState({ vehicleId: '', serviceDate: today, serviceType: 'Periodic Service', odometerKm: 10000, costInr: 2500 });
  const [fuelForm, setFuelForm] = useState({ vehicleId: '', fillDate: today, litres: 20, costInr: 2100, odometerKm: 10000 });
  const [fineForm, setFineForm] = useState({ vehicleId: '', fineDate: today, violation: '', amountInr: 500, status: 'UNPAID' });
  const [bdForm, setBdForm] = useState({ vehicleId: '', location: '', description: '', severity: 'HIGH' });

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

  const handleAction = async (fn, msg) => {
    setError(null);
    setSuccess(null);
    try {
      const res = await fn();
      setSuccess(msg || res?.message || 'Updated.');
      await load();
    } catch (err) {
      setError(extractApiError(err, 'Action failed.'));
    }
  };

  const handleSubmit = async (e, kind) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      if (kind === 'service') await fleetApi.addService({ ...serviceForm, odometerKm: Number(serviceForm.odometerKm), costInr: Number(serviceForm.costInr) });
      else if (kind === 'fuel') await fleetApi.addFuel({ ...fuelForm, litres: Number(fuelForm.litres), costInr: Number(fuelForm.costInr), odometerKm: Number(fuelForm.odometerKm) });
      else if (kind === 'fine') await fleetApi.addFine({ ...fineForm, amountInr: Number(fineForm.amountInr) });
      else if (kind === 'breakdown') await fleetApi.reportBreakdown(bdForm);
      setModal(null);
      setSuccess(`${kind} recorded.`);
      await load();
    } catch (err) {
      setFormError(extractApiError(err, 'Save failed.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-navy-900">Fleet Operations</h2>
          <p className="mt-1 text-sm text-slate-500">
            Service logs, fuel expenses, traffic fines, breakdown reports &amp; one-click lesson
            reassignment.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setFormError(null); setModal('breakdown'); }} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-700">
            Report Breakdown
          </button>
          <button type="button" onClick={() => { setFormError(null); setModal('fuel'); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900">
            <Fuel className="h-3.5 w-3.5" /> + Fuel
          </button>
          {canManage && (
            <>
              <button type="button" onClick={() => { setFormError(null); setModal('service'); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900">
                <Wrench className="h-3.5 w-3.5" /> + Service
              </button>
              <button type="button" onClick={() => { setFormError(null); setModal('fine'); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900">
                + Fine
              </button>
            </>
          )}
        </div>
      </div>

      {data.alerts.length > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{data.alerts.length} upcoming/overdue insurance or service alert(s).</span>
        </div>
      )}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {success && <div className="flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-800"><CheckCircle2 className="h-4 w-4" />{success}</div>}

      <div className="flex gap-1 border-b border-slate-200">
        {[['breakdowns', 'Breakdowns'], ['services', 'Service Logs'], ['fuel', 'Fuel'], ['fines', 'Traffic Fines']].map(([k, label]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`px-4 py-2.5 text-sm font-medium ${tab === k ? 'border-b-2 border-brand-600 text-brand-700' : 'text-slate-500'}`}>
            {label}
          </button>
        ))}
      </div>

      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-brand-600" /></div>
        ) : tab === 'breakdowns' ? (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Vehicle</th><th className="px-4 py-3">Issue</th><th className="px-4 py-3">Severity</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.breakdowns.length === 0 ? <tr><td colSpan={5} className="py-8 text-center text-slate-500">No breakdowns reported.</td></tr> : data.breakdowns.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-mono text-xs">{b.vehicle?.vehicleCode}</td>
                  <td className="px-4 py-3 text-xs">{b.description}</td>
                  <td className="px-4 py-3 text-xs">{b.severity}</td>
                  <td className="px-4 py-3 text-xs">{b.status} ({b.reassignedCount} reassigned)</td>
                  <td className="px-4 py-3 text-right">
                    {canManage && b.status !== 'RESOLVED' && (
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => handleAction(() => fleetApi.reassignBreakdown(b.id))} className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2 py-1 text-xs text-sky-700">
                          <RefreshCw className="h-3 w-3" /> Reassign
                        </button>
                        <button type="button" onClick={() => handleAction(() => fleetApi.resolveBreakdown(b.id, { status: 'RESOLVED' }), 'Breakdown resolved & vehicle set AVAILABLE.')} className="rounded border border-brand-200 bg-brand-50 px-2 py-1 text-xs text-brand-700">
                          Resolve
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : tab === 'services' ? (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Vehicle</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Odometer</th><th className="px-4 py-3 text-right">Cost</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.services.length === 0 ? <tr><td colSpan={5} className="py-8 text-center text-slate-500">No service logs.</td></tr> : data.services.map((s) => (
                <tr key={s.id}><td className="px-4 py-3 font-mono text-xs">{fmtDate(s.serviceDate)}</td><td className="px-4 py-3 font-mono text-xs">{s.vehicle?.vehicleCode}</td><td className="px-4 py-3 text-xs">{s.serviceType}</td><td className="px-4 py-3 text-xs">{s.odometerKm} km</td><td className="px-4 py-3 text-right font-semibold">{fmtInr(s.costInr)}</td></tr>
              ))}
            </tbody>
          </table>
        ) : tab === 'fuel' ? (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Vehicle</th><th className="px-4 py-3">Litres</th><th className="px-4 py-3">Odometer</th><th className="px-4 py-3 text-right">Cost</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.fuelLogs.length === 0 ? <tr><td colSpan={5} className="py-8 text-center text-slate-500">No fuel logs.</td></tr> : data.fuelLogs.map((f) => (
                <tr key={f.id}><td className="px-4 py-3 font-mono text-xs">{fmtDate(f.fillDate)}</td><td className="px-4 py-3 font-mono text-xs">{f.vehicle?.vehicleCode}</td><td className="px-4 py-3 text-xs">{f.litres} L</td><td className="px-4 py-3 text-xs">{f.odometerKm} km</td><td className="px-4 py-3 text-right font-semibold">{fmtInr(f.costInr)}</td></tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Vehicle</th><th className="px-4 py-3">Violation</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3 text-right">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.fines.length === 0 ? <tr><td colSpan={5} className="py-8 text-center text-slate-500">No traffic fines.</td></tr> : data.fines.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3 font-mono text-xs">{fmtDate(f.fineDate)}</td>
                  <td className="px-4 py-3 font-mono text-xs">{f.vehicle?.vehicleCode}</td>
                  <td className="px-4 py-3 text-xs">{f.violation}</td>
                  <td className="px-4 py-3 text-right font-semibold">{fmtInr(f.amountInr)}</td>
                  <td className="px-4 py-3 text-right">
                    {canManage && f.status !== 'PAID' ? (
                      <button type="button" onClick={() => handleAction(() => fleetApi.updateFineStatus(f.id, 'PAID'), 'Fine marked PAID & logged as expense.')} className="rounded border border-brand-200 bg-brand-50 px-2 py-0.5 text-xs text-brand-700">Mark Paid</button>
                    ) : <span className="text-xs text-slate-600">{f.status}</span>}
                  </td>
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
              <h4 className="font-semibold capitalize text-navy-900">{modal}</h4>
              <button type="button" onClick={() => setModal(null)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            {formError && <div className="mt-3 rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{formError}</div>}
            <form onSubmit={(e) => handleSubmit(e, modal)} className="mt-4 space-y-3 text-sm">
              <select required value={modal === 'service' ? serviceForm.vehicleId : modal === 'fuel' ? fuelForm.vehicleId : modal === 'fine' ? fineForm.vehicleId : bdForm.vehicleId} onChange={(e) => {
                const v = e.target.value;
                if (modal === 'service') setServiceForm((f) => ({ ...f, vehicleId: v }));
                if (modal === 'fuel') setFuelForm((f) => ({ ...f, vehicleId: v }));
                if (modal === 'fine') setFineForm((f) => ({ ...f, vehicleId: v }));
                if (modal === 'breakdown') setBdForm((f) => ({ ...f, vehicleId: v }));
              }} className="w-full rounded-lg border px-3 py-2">
                {vehicles.map((v) => <option key={v.id} value={v.id}>{v.vehicleCode} — {v.make} {v.model}</option>)}
              </select>

              {modal === 'service' && (
                <>
                  <input required placeholder="Service type" value={serviceForm.serviceType} onChange={(e) => setServiceForm((f) => ({ ...f, serviceType: e.target.value }))} className="w-full rounded-lg border px-3 py-2" />
                  <div className="grid grid-cols-2 gap-2">
                    <input required type="number" placeholder="Odometer" value={serviceForm.odometerKm} onChange={(e) => setServiceForm((f) => ({ ...f, odometerKm: e.target.value }))} className="rounded-lg border px-3 py-2" />
                    <input required type="number" placeholder="Cost (₹)" value={serviceForm.costInr} onChange={(e) => setServiceForm((f) => ({ ...f, costInr: e.target.value }))} className="rounded-lg border px-3 py-2" />
                  </div>
                </>
              )}
              {modal === 'fuel' && (
                <div className="grid grid-cols-3 gap-2">
                  <input required type="number" placeholder="Litres" value={fuelForm.litres} onChange={(e) => setFuelForm((f) => ({ ...f, litres: e.target.value }))} className="rounded-lg border px-2 py-2" />
                  <input required type="number" placeholder="Cost (₹)" value={fuelForm.costInr} onChange={(e) => setFuelForm((f) => ({ ...f, costInr: e.target.value }))} className="rounded-lg border px-2 py-2" />
                  <input required type="number" placeholder="Km" value={fuelForm.odometerKm} onChange={(e) => setFuelForm((f) => ({ ...f, odometerKm: e.target.value }))} className="rounded-lg border px-2 py-2" />
                </div>
              )}
              {modal === 'fine' && (
                <>
                  <input required placeholder="Violation" value={fineForm.violation} onChange={(e) => setFineForm((f) => ({ ...f, violation: e.target.value }))} className="w-full rounded-lg border px-3 py-2" />
                  <input required type="number" placeholder="Amount (₹)" value={fineForm.amountInr} onChange={(e) => setFineForm((f) => ({ ...f, amountInr: e.target.value }))} className="w-full rounded-lg border px-3 py-2" />
                </>
              )}
              {modal === 'breakdown' && (
                <>
                  <input placeholder="Location" value={bdForm.location} onChange={(e) => setBdForm((f) => ({ ...f, location: e.target.value }))} className="w-full rounded-lg border px-3 py-2" />
                  <textarea required rows={2} placeholder="Describe breakdown..." value={bdForm.description} onChange={(e) => setBdForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-lg border px-3 py-2" />
                  <select value={bdForm.severity} onChange={(e) => setBdForm((f) => ({ ...f, severity: e.target.value }))} className="w-full rounded-lg border px-3 py-2">
                    <option value="LOW">LOW</option><option value="MEDIUM">MEDIUM</option><option value="HIGH">HIGH</option><option value="CRITICAL">CRITICAL</option>
                  </select>
                </>
              )}
              <button disabled={saving} type="submit" className="w-full rounded-lg bg-brand-600 py-2 font-medium text-white">Save</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
