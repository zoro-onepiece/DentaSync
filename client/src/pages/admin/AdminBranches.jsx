import { useEffect, useState } from 'react';
import { Building2, Trash2, Plus } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button, Field } from '../../components/ui.jsx';

const BLANK = { name: '', address: '', city: '', phone: '' };

export default function AdminBranches() {
  const [branches, setBranches] = useState([]);
  const [form, setForm] = useState(BLANK);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    api.get('/branches').then((res) => setBranches(res.data.data.branches)).catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const create = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.post('/branches', form);
      setForm(BLANK);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!confirm('Delete this branch?')) return;
    try {
      await api.delete(`/branches/${id}`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Branch Management</h2>
      {error && <p className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {branches.map((b) => (
          <Card key={b.id} className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 font-semibold">
                <Building2 size={18} className="text-brand-primary" /> {b.name}
              </div>
              <p className="text-sm text-slate-500 mt-1">{b.address || '—'}{b.city ? `, ${b.city}` : ''}</p>
              {b.phone && <p className="text-sm text-slate-500">{b.phone}</p>}
            </div>
            <button onClick={() => remove(b.id)} className="text-slate-400 hover:text-red-600" aria-label="Delete">
              <Trash2 size={18} />
            </button>
          </Card>
        ))}
        {branches.length === 0 && <p className="text-slate-500">No branches yet.</p>}
      </div>

      <Card>
        <h3 className="font-semibold mb-4 flex items-center gap-2"><Plus size={18} /> Add Branch</h3>
        <form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" value={form.name} onChange={update('name')} required />
          <Field label="Phone" value={form.phone} onChange={update('phone')} />
          <Field label="Address" value={form.address} onChange={update('address')} />
          <Field label="City" value={form.city} onChange={update('city')} />
          <div className="sm:col-span-2">
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Create branch'}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
