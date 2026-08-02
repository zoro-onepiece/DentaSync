import { useEffect, useState } from 'react';
import { Inbox, Check, X, CalendarClock } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button } from '../../components/ui.jsx';
import { StatusBadge, fmtDateTime } from '../../lib/appointments.jsx';

// Front-desk review of patient booking requests (status: pending).
// Approve → confirmed (booked, slot locked); Reject → rejected (with reason);
// Reschedule → propose a new time and confirm.
export default function ReceptionRequests() {
  const [appts, setAppts] = useState([]);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = () =>
    api.get('/appointments', { params: { status: 'pending' } })
      .then((res) => setAppts(res.data.data.appointments))
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const act = async (id, body) => {
    setBusyId(id);
    setError(null);
    try {
      await api.patch(`/appointments/${id}/status`, body);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const approve = (a) => act(a.id, { status: 'booked' });

  const reject = (a) => {
    const reason = window.prompt('Reason for rejecting this request (optional):', '');
    if (reason === null) return; // cancelled the prompt
    act(a.id, { status: 'rejected', reason: reason || undefined });
  };

  const reschedule = (a) => {
    const current = new Date(a.scheduled_at);
    // datetime-local wants "YYYY-MM-DDTHH:MM" in local time.
    const local = new Date(current.getTime() - current.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const next = window.prompt('Propose a new date & time (YYYY-MM-DDTHH:MM):', local);
    if (!next) return;
    const iso = new Date(next).toISOString();
    if (Number.isNaN(Date.parse(next))) { setError('Invalid date/time.'); return; }
    act(a.id, { status: 'booked', scheduledAt: iso });
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold flex items-center gap-2"><Inbox size={20} /> Appointment Requests</h2>
      {error && <p className="text-red-600">{error}</p>}

      <div className="space-y-3">
        {appts.map((a) => (
          <Card key={a.id} className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <span className="font-semibold text-brand-primary w-32">{fmtDateTime(a.scheduled_at)}</span>
              <div>
                <p className="font-medium">{a.patient_name || a.guest_name || 'Patient'}</p>
                <p className="text-sm text-slate-500">{a.service_name || 'General'} · {a.doctor_name || 'Unassigned'} · {a.branch_name}</p>
                {a.notes && <p className="text-xs text-slate-400 mt-0.5">“{a.notes}”</p>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={a.status} />
              <Button variant="outline" className="text-xs px-2 py-1" disabled={busyId === a.id} onClick={() => reschedule(a)}>
                <CalendarClock size={14} className="inline mr-1" /> Reschedule
              </Button>
              <Button variant="danger" className="text-xs px-2 py-1" disabled={busyId === a.id} onClick={() => reject(a)}>
                <X size={14} className="inline mr-1" /> Reject
              </Button>
              <Button className="text-xs px-2 py-1" disabled={busyId === a.id} onClick={() => approve(a)}>
                <Check size={14} className="inline mr-1" /> Approve
              </Button>
            </div>
          </Card>
        ))}
        {appts.length === 0 && <p className="text-slate-500">No pending requests. 🎉</p>}
      </div>
    </div>
  );
}
