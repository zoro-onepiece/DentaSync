import { useEffect, useState } from 'react';
import { HeartPulse, AlertTriangle, CalendarClock } from 'lucide-react';
import api from '../../lib/api.js';
import { Card } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { StatusBadge, fmtDateTime } from '../../lib/appointments.jsx';

export default function PortalHome() {
  const { user } = useAuth();
  const [patient, setPatient] = useState(null);
  const [next, setNext] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/portal/me').then((r) => setPatient(r.data.data.patient)).catch((e) => setError(e.message));
    api.get('/portal/appointments')
      .then((r) => {
        const upcoming = r.data.data.appointments
          .filter((a) => new Date(a.scheduled_at) >= new Date() && !['cancelled', 'no_show'].includes(a.status))
          .sort((x, y) => new Date(x.scheduled_at) - new Date(y.scheduled_at));
        setNext(upcoming[0] || null);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Welcome back, {user?.fullName?.split(' ')[0]} 👋</h2>
      {error && <p className="text-red-600">{error}</p>}

      <Card className="flex items-start gap-4">
        <div className="rounded-lg bg-brand-primary/10 text-brand-primary p-3"><CalendarClock size={22} /></div>
        <div>
          <p className="text-sm text-slate-500">Next appointment</p>
          {next ? (
            <>
              <p className="font-semibold">{fmtDateTime(next.scheduled_at)}</p>
              <p className="text-sm text-slate-500">{next.service_name || 'General'} · {next.branch_name} · {next.doctor_name || 'TBD'}</p>
              <div className="mt-1"><StatusBadge status={next.status} /></div>
            </>
          ) : (
            <p className="font-medium text-slate-600">No upcoming appointments.</p>
          )}
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <h3 className="font-semibold flex items-center gap-2 mb-2"><HeartPulse size={18} className="text-brand-secondary" /> Medical History</h3>
          <p className="text-sm text-slate-600 whitespace-pre-wrap">{patient?.medical_history || 'No medical history on file.'}</p>
        </Card>
        <Card>
          <h3 className="font-semibold flex items-center gap-2 mb-2"><AlertTriangle size={18} className="text-brand-accent" /> Allergies</h3>
          <p className="text-sm text-slate-600 whitespace-pre-wrap">{patient?.allergies || 'None recorded.'}</p>
        </Card>
      </div>
    </div>
  );
}
