import { useEffect, useState } from 'react';
import { X, CalendarPlus, CheckCircle2 } from 'lucide-react';
import api from '../lib/api.js';
import { Button } from './ui.jsx';
import { fmtTime, todayISO } from '../lib/appointments.jsx';

// Patient-facing "Book Appointment" modal.
// Flow: pick branch + doctor (+ service) + date → fetch real open slots → submit
// a PENDING request for reception to approve.
export default function BookAppointment({ onClose, onBooked }) {
  const [opts, setOpts] = useState({ branches: [], doctors: [], services: [] });
  const [form, setForm] = useState({ branchId: '', doctorId: '', serviceId: '', date: todayISO() });
  const [slots, setSlots] = useState([]);
  const [slot, setSlot] = useState('');
  const [notes, setNotes] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    api.get('/portal/booking-options')
      .then((r) => setOpts(r.data.data))
      .catch((e) => setError(e.message));
  }, []);

  // Doctors filtered to the chosen branch (fall back to all if none match).
  const doctorsForBranch = form.branchId
    ? opts.doctors.filter((d) => !d.branch_id || d.branch_id === form.branchId)
    : opts.doctors;

  // Fetch real open slots whenever branch + doctor + date are all set.
  useEffect(() => {
    setSlot('');
    setSlots([]);
    if (!form.branchId || !form.doctorId || !form.date) return;
    setLoadingSlots(true);
    api.get('/availability/slots', { params: { doctorId: form.doctorId, branchId: form.branchId, date: form.date } })
      .then((r) => setSlots(r.data.data.slots))
      .catch((e) => setError(e.message))
      .finally(() => setLoadingSlots(false));
  }, [form.branchId, form.doctorId, form.date]);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    if (!slot) return;
    setBusy(true);
    setError(null);
    try {
      await api.post('/portal/appointments', {
        branchId: form.branchId,
        doctorId: form.doctorId,
        serviceId: form.serviceId || undefined,
        scheduledAt: slot,
        notes: notes || undefined,
      });
      setDone(true);
      onBooked?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="font-semibold flex items-center gap-2">
            <CalendarPlus size={18} className="text-brand-primary" /> Book an Appointment
          </h3>
          <button onClick={onClose} aria-label="Close"><X size={20} className="text-slate-400 hover:text-slate-600" /></button>
        </div>

        {done ? (
          <div className="px-5 py-10 text-center">
            <CheckCircle2 size={44} className="text-brand-secondary mx-auto mb-3" />
            <p className="font-semibold">Request submitted!</p>
            <p className="text-sm text-slate-500 mt-1">The front desk will confirm your appointment shortly.</p>
            <Button className="mt-4" onClick={onClose}>Done</Button>
          </div>
        ) : (
          <div className="px-5 py-4 space-y-3">
            {error && <p className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</p>}

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Branch</span>
              <select value={form.branchId} onChange={update('branchId')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Select branch</option>
                {opts.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Doctor</span>
              <select value={form.doctorId} onChange={update('doctorId')} disabled={!form.branchId}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50">
                <option value="">Select doctor</option>
                {doctorsForBranch.map((d) => (
                  <option key={d.id} value={d.id}>{d.full_name}{d.specialty ? ` — ${d.specialty}` : ''}</option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Service</span>
                <select value={form.serviceId} onChange={update('serviceId')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="">General</option>
                  {opts.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Date</span>
                <input type="date" value={form.date} min={todayISO()} onChange={update('date')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </label>
            </div>

            <div>
              <span className="text-sm font-medium text-slate-700">Available times</span>
              {!form.doctorId ? (
                <p className="mt-1 text-sm text-slate-400">Pick a branch and doctor to see open times.</p>
              ) : loadingSlots ? (
                <p className="mt-1 text-sm text-slate-400">Loading slots…</p>
              ) : slots.length === 0 ? (
                <p className="mt-1 text-sm text-slate-400">No open slots on this day. Try another date.</p>
              ) : (
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {slots.map((s) => (
                    <button key={s} type="button" onClick={() => setSlot(s)}
                      className={`rounded-lg border px-2 py-1.5 text-sm transition ${
                        slot === s ? 'border-brand-primary bg-brand-primary text-white' : 'border-slate-300 hover:bg-slate-50'
                      }`}>
                      {fmtTime(s)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Notes (optional)</span>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={submit} disabled={!slot || busy}>{busy ? 'Submitting…' : 'Request appointment'}</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
