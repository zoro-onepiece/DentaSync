import { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import api from '../../lib/api.js';
import { Card } from '../../components/ui.jsx';
import { StatusBadge, fmtTime, todayISO } from '../../lib/appointments.jsx';

export default function DoctorSchedule() {
  const [date, setDate] = useState(todayISO());
  const [appts, setAppts] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/appointments', { params: { date } })
      .then((res) => setAppts(res.data.data.appointments))
      .catch((e) => setError(e.message));
  }, [date]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold flex items-center gap-2"><CalendarDays size={20} /> My Schedule</h2>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </div>
      {error && <p className="text-red-600">{error}</p>}

      <div className="space-y-3">
        {appts.map((a) => (
          <Card key={a.id} className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <span className="text-lg font-semibold text-brand-primary w-16">{fmtTime(a.scheduled_at)}</span>
              <div>
                <p className="font-medium">{a.patient_name || a.guest_name || 'Unknown patient'}</p>
                <p className="text-sm text-slate-500">{a.service_name || 'General'} · {a.branch_name}</p>
              </div>
            </div>
            <StatusBadge status={a.status} />
          </Card>
        ))}
        {appts.length === 0 && <p className="text-slate-500">No appointments on this day.</p>}
      </div>
    </div>
  );
}
