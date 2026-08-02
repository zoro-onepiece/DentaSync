import { useEffect, useState } from 'react';
import { Calendar, CalendarPlus } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button } from '../../components/ui.jsx';
import BookAppointment from '../../components/BookAppointment.jsx';
import { StatusBadge, fmtDateTime } from '../../lib/appointments.jsx';

export default function PortalAppointments() {
  const [appts, setAppts] = useState([]);
  const [error, setError] = useState(null);
  const [booking, setBooking] = useState(false);

  const load = () =>
    api.get('/portal/appointments')
      .then((r) => setAppts(r.data.data.appointments))
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const now = new Date();
  const upcoming = appts.filter((a) => new Date(a.scheduled_at) >= now);
  const past = appts.filter((a) => new Date(a.scheduled_at) < now);

  const Row = (a) => (
    <Card key={a.id} className="flex items-center justify-between">
      <div>
        <p className="font-medium">{fmtDateTime(a.scheduled_at)}</p>
        <p className="text-sm text-slate-500">{a.service_name || 'General'} · {a.branch_name} · {a.doctor_name || 'TBD'}</p>
      </div>
      <StatusBadge status={a.status} />
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold flex items-center gap-2"><Calendar size={20} /> My Appointments</h2>
        <Button onClick={() => setBooking(true)}><CalendarPlus size={16} className="inline mr-1" /> Book appointment</Button>
      </div>
      {error && <p className="text-red-600">{error}</p>}

      <section className="space-y-3">
        <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wide">Upcoming</h3>
        {upcoming.length ? upcoming.map(Row) : <p className="text-slate-500">No upcoming appointments.</p>}
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wide">Past</h3>
        {past.length ? past.map(Row) : <p className="text-slate-500">No past visits.</p>}
      </section>

      {booking && <BookAppointment onClose={() => setBooking(false)} onBooked={load} />}
    </div>
  );
}
