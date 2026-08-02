import { useEffect, useState } from 'react';
import { CalendarRange, Trash2, Plus } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button } from '../../components/ui.jsx';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Doctor sets recurring weekly working hours per branch. These drive the open
// slots patients see when booking.
export default function DoctorAvailability() {
  const [branches, setBranches] = useState([]);
  const [rules, setRules] = useState([]);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({ branchId: '', dayOfWeek: 1, startTime: '09:00', endTime: '17:00', slotMinutes: 30 });

  const loadRules = () =>
    api.get('/availability')
      .then((r) => setRules(r.data.data.availability))
      .catch((e) => setError(e.message));

  useEffect(() => {
    api.get('/branches')
      .then((r) => {
        setBranches(r.data.data.branches);
        setForm((f) => ({ ...f, branchId: f.branchId || r.data.data.branches[0]?.id || '' }));
      })
      .catch((e) => setError(e.message));
    loadRules();
  }, []);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const add = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/availability', {
        branchId: form.branchId,
        dayOfWeek: Number(form.dayOfWeek),
        startTime: form.startTime,
        endTime: form.endTime,
        slotMinutes: Number(form.slotMinutes),
      });
      await loadRules();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (id) => {
    setError(null);
    try {
      await api.delete(`/availability/${id}`);
      await loadRules();
    } catch (err) {
      setError(err.message);
    }
  };

  const branchName = (id) => branches.find((b) => b.id === id)?.name || '—';
  const hhmm = (t) => (t || '').slice(0, 5);

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold flex items-center gap-2"><CalendarRange size={20} /> My Availability</h2>
      {error && <p className="text-red-600">{error}</p>}

      <Card>
        <h3 className="font-semibold mb-3 flex items-center gap-2"><Plus size={16} /> Add working hours</h3>
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-5 items-end">
          <label className="block sm:col-span-1">
            <span className="text-sm font-medium text-slate-700">Branch</span>
            <select value={form.branchId} onChange={update('branchId')} required
              className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Day</span>
            <select value={form.dayOfWeek} onChange={update('dayOfWeek')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm">
              {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Start</span>
            <input type="time" value={form.startTime} onChange={update('startTime')} required
              className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">End</span>
            <input type="time" value={form.endTime} onChange={update('endTime')} required
              className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm" />
          </label>
          <div className="flex gap-2 items-end">
            <label className="block flex-1">
              <span className="text-sm font-medium text-slate-700">Slot (min)</span>
              <input type="number" min="5" step="5" value={form.slotMinutes} onChange={update('slotMinutes')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm" />
            </label>
            <Button type="submit">Add</Button>
          </div>
        </form>
      </Card>

      <div className="space-y-2">
        {DAYS.map((day, i) => {
          const dayRules = rules.filter((r) => r.day_of_week === i);
          if (!dayRules.length) return null;
          return (
            <Card key={i} className="flex flex-wrap items-center gap-3">
              <span className="font-semibold w-24">{day}</span>
              <div className="flex flex-wrap gap-2">
                {dayRules.map((r) => (
                  <span key={r.id} className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-sm">
                    {hhmm(r.start_time)}–{hhmm(r.end_time)} · {branchName(r.branch_id)} · {r.slot_minutes}m
                    <button onClick={() => remove(r.id)} aria-label="Remove" className="text-slate-400 hover:text-red-600">
                      <Trash2 size={14} />
                    </button>
                  </span>
                ))}
              </div>
            </Card>
          );
        })}
        {rules.length === 0 && <p className="text-slate-500">No working hours set yet. Add some above.</p>}
      </div>
    </div>
  );
}
