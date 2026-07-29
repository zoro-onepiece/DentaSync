import { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button, Field } from '../../components/ui.jsx';
import { ROLES } from '../../lib/roles.js';

const BLANK = { fullName: '', phone: '', email: '', gender: '', dateOfBirth: '', branchId: '' };

// Walk-in registration: create the patient record, then optionally book them
// straight into today's queue.
export default function ReceptionRegister() {
  const [form, setForm] = useState(BLANK);
  const [branches, setBranches] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [doctorId, setDoctorId] = useState('');
  const [bookNow, setBookNow] = useState(true);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/branches').then((r) => setBranches(r.data.data.branches)).catch(() => {});
    api.get('/users', { params: { role: ROLES.DOCTOR } }).then((r) => setDoctors(r.data.data.users)).catch(() => {});
  }, []);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    setBusy(true);
    try {
      const payload = { fullName: form.fullName };
      ['phone', 'email', 'gender', 'dateOfBirth', 'branchId'].forEach((k) => { if (form[k]) payload[k] = form[k]; });
      const res = await api.post('/patients', payload);
      const patient = res.data.data.patient;

      if (bookNow) {
        if (!form.branchId) throw new Error('Select a branch to book a walk-in.');
        await api.post('/appointments', {
          branchId: form.branchId,
          patientId: patient.id,
          doctorId: doctorId || undefined,
          scheduledAt: new Date().toISOString(),
          notes: 'Walk-in registration',
        });
      }
      setMsg(`Registered ${patient.full_name}${bookNow ? ' and added to today\'s queue.' : '.'}`);
      setForm(BLANK);
      setDoctorId('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h2 className="text-xl font-semibold flex items-center gap-2"><UserPlus size={20} /> Walk-in Registration</h2>
      {msg && <p className="rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{msg}</p>}
      {error && <p className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</p>}

      <Card>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name" value={form.fullName} onChange={update('fullName')} required />
          <Field label="Phone" value={form.phone} onChange={update('phone')} />
          <Field label="Email" type="email" value={form.email} onChange={update('email')} />
          <Field label="Date of birth" type="date" value={form.dateOfBirth} onChange={update('dateOfBirth')} />
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Gender</span>
            <select value={form.gender} onChange={update('gender')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">—</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Branch</span>
            <select value={form.branchId} onChange={update('branchId')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select branch</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>

          <label className="sm:col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={bookNow} onChange={(e) => setBookNow(e.target.checked)} />
            Add to today's queue immediately
          </label>

          {bookNow && (
            <label className="block sm:col-span-2">
              <span className="text-sm font-medium text-slate-700">Assign doctor (optional)</span>
              <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Unassigned</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </select>
            </label>
          )}

          <div className="sm:col-span-2">
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Register patient'}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
