import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ArrowLeft, CalendarPlus } from 'lucide-react';
import api from '../lib/api.js';
import { PUBLIC_CLINIC_SLUG } from '../lib/config.js';
import { Card, Button, Field } from '../components/ui.jsx';

export default function GuestBooking() {
  const [params] = useSearchParams();
  const [clinic, setClinic] = useState(null);
  const [branches, setBranches] = useState([]);
  const [services, setServices] = useState([]);
  const [form, setForm] = useState({
    branchId: params.get('branch') || '',
    serviceId: '',
    scheduledAt: '',
    guestName: '',
    guestPhone: '',
    guestEmail: '',
    notes: '',
  });
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/clinics/public/${PUBLIC_CLINIC_SLUG}`)
      .then((r) => {
        setClinic(r.data.data.clinic);
        setBranches(r.data.data.branches);
        setServices(r.data.data.services);
        setForm((f) => ({ ...f, branchId: f.branchId || r.data.data.branches[0]?.id || '' }));
      })
      .catch((e) => setError(e.message));
  }, []);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.post('/appointments/guest', {
        clinicSlug: PUBLIC_CLINIC_SLUG,
        branchId: form.branchId,
        serviceId: form.serviceId || undefined,
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        guestName: form.guestName,
        guestPhone: form.guestPhone,
        guestEmail: form.guestEmail || undefined,
        notes: form.notes || undefined,
      });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-slate-600 hover:text-brand-primary">
            <ArrowLeft size={18} /> Home
          </Link>
          <Link to="/login" className="text-sm text-brand-primary font-medium">Patient login</Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-1 flex items-center gap-2">
          <CalendarPlus size={24} className="text-brand-primary" /> Book an Appointment
        </h1>
        <p className="text-slate-500 mb-6">at {clinic?.name || 'our clinic'} — no account required.</p>

        {done ? (
          <Card className="text-center py-10">
            <CheckCircle2 size={48} className="text-brand-secondary mx-auto mb-3" />
            <h2 className="text-xl font-semibold">Booking requested!</h2>
            <p className="text-slate-500 mt-1">We'll confirm your appointment shortly by phone.</p>
            <Link to="/" className="inline-block mt-4"><Button variant="outline">Back to home</Button></Link>
          </Card>
        ) : (
          <Card>
            {error && <p className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2 mb-4">{error}</p>}
            <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Branch</span>
                <select value={form.branchId} onChange={update('branchId')} required
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="">Select branch</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Service</span>
                <select value={form.serviceId} onChange={update('serviceId')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="">General consultation</option>
                  {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              <div className="sm:col-span-2">
                <Field label="Preferred date & time" type="datetime-local" value={form.scheduledAt}
                  onChange={update('scheduledAt')} required />
              </div>
              <Field label="Full name" value={form.guestName} onChange={update('guestName')} required />
              <Field label="Phone" value={form.guestPhone} onChange={update('guestPhone')} required />
              <div className="sm:col-span-2">
                <Field label="Email (optional)" type="email" value={form.guestEmail} onChange={update('guestEmail')} />
              </div>
              <label className="block sm:col-span-2">
                <span className="text-sm font-medium text-slate-700">Notes (optional)</span>
                <textarea value={form.notes} onChange={update('notes')} rows={3}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Request appointment'}</Button>
              </div>
            </form>
          </Card>
        )}
      </main>
    </div>
  );
}
