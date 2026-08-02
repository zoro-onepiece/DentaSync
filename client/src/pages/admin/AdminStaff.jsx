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

function BranchChip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
        active
          ? 'border-brand-primary bg-brand-primary text-white'
          : 'border-slate-200 bg-white text-slate-600 hover:border-brand-primary/40'
      }`}
    >
      {children}
    </button>
  );
}

export default function AdminStaff() {
  const [users, setUsers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [form, setForm] = useState(BLANK);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [branchFilter, setBranchFilter] = useState('all');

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
  const visibleStaff = staff.filter((u) => {
    if (branchFilter === 'all') return true;
    if (branchFilter === 'none') return !u.branch_id;
    return u.branch_id === branchFilter;
  });
  const countFor = (id) => staff.filter((u) => (id === 'none' ? !u.branch_id : u.branch_id === id)).length;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Staff & Assignments</h2>
      {error && <p className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <BranchChip active={branchFilter === 'all'} onClick={() => setBranchFilter('all')}>
          All branches · {staff.length}
        </BranchChip>
        {branches.map((b) => (
          <BranchChip key={b.id} active={branchFilter === b.id} onClick={() => setBranchFilter(b.id)}>
            {b.name} · {countFor(b.id)}
          </BranchChip>
        ))}
        {countFor('none') > 0 && (
          <BranchChip active={branchFilter === 'none'} onClick={() => setBranchFilter('none')}>
            Unassigned · {countFor('none')}
          </BranchChip>
        )}
      </div>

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
            {visibleStaff.map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium">{u.full_name}{u.specialty ? ` · ${u.specialty}` : ''}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs ${ROLE_BADGE[u.role] || 'bg-slate-100 text-slate-600'}`}>
                    {ROLE_LABELS[u.role] || u.role}
                  </span>
                </td>
                <td className="px-4 py-3 hidden sm:table-cell text-slate-500">{u.email}</td>
                <td className="px-4 py-3 hidden md:table-cell">
                  {u.branch_name
                    ? <span className="rounded-full bg-brand-primary/10 text-brand-primary px-2 py-0.5 text-xs">{u.branch_name}</span>
                    : <span className="text-slate-400 text-xs">Unassigned</span>}
                </td>
              </tr>
            ))}
            {visibleStaff.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">No staff in this view.</td></tr>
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
