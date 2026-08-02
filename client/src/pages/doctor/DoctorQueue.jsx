import { useEffect, useState } from 'react';
import { Activity, Stethoscope, Printer, ChevronRight, Sparkles } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFeature } from '../../lib/useFeature.js';
import { StatusBadge, fmtTime, todayISO } from '../../lib/appointments.jsx';
import { printPrescription } from '../../lib/print.js';

// Doctor's live queue for today: advance status + capture consultation notes and
// generate a printable prescription. Prescription printing is client-side.
export default function DoctorQueue() {
  const { user } = useAuth();
  const aiEnabled = useFeature('ai_assistant');
  const [appts, setAppts] = useState([]);
  const [error, setError] = useState(null);
  const [active, setActive] = useState(null); // appointment under consultation
  const [notes, setNotes] = useState('');
  const [rx, setRx] = useState('');
  const [summary, setSummary] = useState('');
  const [summarizing, setSummarizing] = useState(false);

  const load = () =>
    api.get('/appointments', { params: { date: todayISO() } })
      .then((res) => setAppts(res.data.data.appointments.filter((a) => !['pending', 'completed', 'cancelled', 'no_show', 'rejected'].includes(a.status))))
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
    setSummary('');
    if (a.status === 'checked_in') setStatus(a.id, 'in_progress');
  };

  const summarize = async () => {
    if (!notes.trim()) return;
    setSummarizing(true);
    setError(null);
    try {
      const r = await api.post('/ai/summarize-notes', { notes: notes.trim() });
      setSummary(r.data.data.summary);
    } catch (err) {
      setError(err.message);
    } finally {
      setSummarizing(false);
    }
  };

  const printRx = () =>
    printPrescription({
      patientName: active?.patient_name || active?.guest_name || '',
      doctorName: user?.fullName || '',
      notes,
      medication: rx,
    });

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
              {aiEnabled && (
                <div>
                  <Button variant="outline" onClick={summarize} disabled={summarizing || !notes.trim()}>
                    <Sparkles size={14} className="inline mr-1 text-brand-primary" /> {summarizing ? 'Summarizing…' : 'Summarize notes'}
                  </Button>
                  {summary && (
                    <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{summary}</p>
                  )}
                </div>
              )}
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
