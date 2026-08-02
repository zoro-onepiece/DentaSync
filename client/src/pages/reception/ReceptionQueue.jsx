import { useEffect, useState } from 'react';
import { ListChecks } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button } from '../../components/ui.jsx';
import { StatusBadge, STATUS_LABEL, fmtTime, todayISO } from '../../lib/appointments.jsx';

// Next-status transitions the receptionist can trigger from the queue.
const NEXT = {
  booked: ['checked_in', 'cancelled', 'no_show'],
  checked_in: ['in_progress', 'cancelled'],
  in_progress: ['completed'],
};

export default function ReceptionQueue() {
  const [appts, setAppts] = useState([]);
  const [error, setError] = useState(null);

  const load = () =>
    api.get('/appointments', { params: { date: todayISO() } })
      .then((res) => setAppts(res.data.data.appointments.filter((a) => !['pending', 'rejected'].includes(a.status))))
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const setStatus = async (id, status) => {
    try {
      await api.patch(`/appointments/${id}/status`, { status });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold flex items-center gap-2"><ListChecks size={20} /> Today's Queue</h2>
      {error && <p className="text-red-600">{error}</p>}

      <div className="space-y-3">
        {appts.map((a) => (
          <Card key={a.id} className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <span className="font-semibold text-brand-primary w-16">{fmtTime(a.scheduled_at)}</span>
              <div>
                <p className="font-medium">{a.patient_name || a.guest_name || 'Walk-in'}</p>
                <p className="text-sm text-slate-500">{a.service_name || 'General'} · {a.doctor_name || 'Unassigned'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={a.status} />
              {(NEXT[a.status] || []).map((s) => (
                <Button key={s} variant={s === 'cancelled' || s === 'no_show' ? 'danger' : 'outline'}
                  onClick={() => setStatus(a.id, s)} className="text-xs px-2 py-1">
                  {STATUS_LABEL[s]}
                </Button>
              ))}
            </div>
          </Card>
        ))}
        {appts.length === 0 && <p className="text-slate-500">No appointments today.</p>}
      </div>
    </div>
  );
}
