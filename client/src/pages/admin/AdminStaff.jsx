import { useEffect, useState } from 'react';
import { UserCog, Plus } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button, Field } from '../../components/ui.jsx';
import { ROLES, ROLE_LABELS, ASSIGNABLE_STAFF_ROLES } from '../../lib/roles.js';

const BLANK = { role: ROLES.DOCTOR, fullName: '', email: '', password: '', phone: '', specialty: '', branchId: '' };
const ROLE_BADGE = {
  [ROLES.SUPER_ADMIN]: 'bg-slate-800 text-white',
  [ROLES.CLINIC_ADMIN]: 'bg-brand-primary/10 text-brand-primary',
  [ROLES.DOCTOR]: 'bg-brand-secondary/10 text-brand-secondary',
  [ROLES.RECEPTIONIST]: 'bg-brand-accent/10 text-amber-700',
  [ROLES.PATIENT]: 'bg-slate-100 text-slate-600',
};

export default function AdminStaff() {
  const [users, setUsers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [form, setForm] = useState(BLANK);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    Promise.all([api.get('/users'), api.get('/branches')])
      .then(([u, b]) => {
        setUsers(u.data.data.users);
        setBranches(b.data.data.branches);
      })
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const create = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = { ...form };
      if (!payload.branchId) delete payload.branchId;
      if (!payload.specialty) delete payload.specialty;
      if (!payload.phone) delete payload.phone;
      await api.post('/users', payload);
      setForm(BLANK);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const staff = users.filter((u) => u.role !== ROLES.PATIENT);

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Staff & Assignments</h2>
      {error && <p className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</p>}

      <Card className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 hidden sm:table-cell">Email</th>
              <th className="px-4 py-3 hidden md:table-cell">Branch</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium">{u.full_name}{u.specialty ? ` · ${u.specialty}` : ''}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs ${ROLE_BADGE[u.role] || 'bg-slate-100 text-slate-600'}`}>
                    {ROLE_LABELS[u.role] || u.role}
                  </span>
                </td>
                <td className="px-4 py-3 hidden sm:table-cell text-slate-500">{u.email}</td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-500">{u.branch_name || '—'}</td>
              </tr>
            ))}
            {staff.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">No staff yet.</td></tr>
            )}
          </tbody>
        </table>
      </Card>

      <Card>
        <h3 className="font-semibold mb-4 flex items-center gap-2"><Plus size={18} /> Add Staff Member</h3>
        <form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Role</span>
            <select value={form.role} onChange={update('role')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand-primary focus:outline-none">
              {ASSIGNABLE_STAFF_ROLES.map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Home branch</span>
            <select value={form.branchId} onChange={update('branchId')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-brand-primary focus:outline-none">
              <option value="">Unassigned</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <Field label="Full name" value={form.fullName} onChange={update('fullName')} required />
          <Field label="Specialty" value={form.specialty} onChange={update('specialty')} placeholder="e.g. Orthodontist" />
          <Field label="Email" type="email" value={form.email} onChange={update('email')} required />
          <Field label="Temp password" type="text" value={form.password} onChange={update('password')} required />
          <Field label="Phone" value={form.phone} onChange={update('phone')} />
          <div className="sm:col-span-2">
            <Button type="submit" disabled={busy}>
              <UserCog size={16} className="inline mr-1" /> {busy ? 'Saving…' : 'Create staff'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
