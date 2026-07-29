import { useEffect, useState } from 'react';
import { Activity, Stethoscope, Printer, ChevronRight } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { StatusBadge, fmtTime, todayISO } from '../../lib/appointments.jsx';

// Doctor's live queue for today: advance status + capture consultation notes and
// generate a printable prescription. Prescription printing is client-side.
export default function DoctorQueue() {
  const { user } = useAuth();
  const [appts, setAppts] = useState([]);
  const [error, setError] = useState(null);
  const [active, setActive] = useState(null); // appointment under consultation
  const [notes, setNotes] = useState('');
  const [rx, setRx] = useState('');

  const load = () =>
    api.get('/appointments', { params: { date: todayISO() } })
      .then((res) => setAppts(res.data.data.appointments.filter((a) => !['completed', 'cancelled', 'no_show'].includes(a.status))))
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

  const openConsult = (a) => {
    setActive(a);
    setNotes(a.notes || '');
    setRx('');
    if (a.status === 'checked_in') setStatus(a.id, 'in_progress');
  };

  const printRx = () => {
    const w = window.open('', '_blank');
    w.document.write(`
      <html><head><title>Prescription</title>
      <style>body{font-family:sans-serif;padding:40px;color:#0f172a}h1{color:#2563eb}
      .row{margin:8px 0}pre{white-space:pre-wrap;font-family:inherit;border:1px solid #e2e8f0;padding:12px;border-radius:8px}</style>
      </head><body>
      <h1>℞ Prescription</h1>
      <div class="row"><strong>Patient:</strong> ${active?.patient_name || active?.guest_name || ''}</div>
      <div class="row"><strong>Doctor:</strong> ${user?.fullName || ''}</div>
      <div class="row"><strong>Date:</strong> ${new Date().toLocaleDateString()}</div>
      <h3>Consultation notes</h3><pre>${(notes || '—').replace(/</g, '&lt;')}</pre>
      <h3>Medication</h3><pre>${(rx || '—').replace(/</g, '&lt;')}</pre>
      </body></html>`);
    w.document.close();
    w.print();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold flex items-center gap-2"><Activity size={20} /> Patient Queue</h2>
      {error && <p className="text-red-600">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          {appts.map((a) => (
            <Card key={a.id} className="flex items-center justify-between">
              <div>
                <p className="font-medium">{a.patient_name || a.guest_name || 'Unknown'}</p>
                <p className="text-sm text-slate-500">{fmtTime(a.scheduled_at)} · {a.service_name || 'General'}</p>
                <div className="mt-1"><StatusBadge status={a.status} /></div>
              </div>
              <Button variant="outline" onClick={() => openConsult(a)}>
                Consult <ChevronRight size={16} className="inline" />
              </Button>
            </Card>
          ))}
          {appts.length === 0 && <p className="text-slate-500">Queue is empty. 🎉</p>}
        </div>

        <Card>
          {active ? (
            <div className="space-y-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Stethoscope size={18} /> {active.patient_name || active.guest_name}
              </h3>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Consultation notes</span>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Prescription</span>
                <textarea value={rx} onChange={(e) => setRx(e.target.value)} rows={4}
                  placeholder="e.g. Amoxicillin 500mg — 1 tab 3×/day for 5 days"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={printRx}><Printer size={16} className="inline mr-1" /> Print Rx</Button>
                <Button onClick={() => { setStatus(active.id, 'completed'); setActive(null); }}>
                  Complete visit
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-slate-500 text-center py-8">Select a patient to begin the consultation.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
