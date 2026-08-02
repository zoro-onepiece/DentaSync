import { useEffect, useState } from 'react';
import { Building2, GitBranch, Users, Activity } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, StatCard } from '../../components/ui.jsx';
import { ROLE_LABELS } from '../../lib/roles.js';

const uptime = (s) => {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
};

export default function SuperAdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/analytics/system')
      .then((res) => setData(res.data.data))
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return <p className="text-slate-500">Loading system metrics…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Platform Overview</h2>
        <p className="text-sm text-slate-500">System-wide operations across all clinics.</p>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Building2} label="Clinics" value={data.totalClinics} />
        <StatCard icon={GitBranch} label="Branches" value={data.totalBranches} tone="secondary" />
        <StatCard icon={Users} label="Active Users" value={data.totalUsers} tone="accent" />
        <StatCard icon={Activity} label="Active Clinics" value={data.activeClinics} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="font-semibold mb-4">Users by Role</h3>
          <div className="space-y-2">
            {data.usersByRole.map((r) => (
              <div key={r.role} className="flex items-center justify-between text-sm">
                <span className="text-slate-600">{ROLE_LABELS[r.role] || r.role}</span>
                <span className="font-semibold">{r.c}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h3 className="font-semibold mb-4">System Health</h3>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Database</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-brand-secondary">
                <span className="h-2 w-2 rounded-full bg-brand-secondary" />
                {data.systemHealth.db === 'ok' ? 'Connected' : 'Down'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">API uptime</span>
              <span className="font-medium">{uptime(data.systemHealth.uptimeSeconds)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Active clinics</span>
              <span className="font-medium">{data.systemHealth.activeClinics}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Inactive clinics</span>
              <span className="font-medium">{data.systemHealth.inactiveClinics}</span>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <h3 className="font-semibold mb-4">Clinics</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2 pr-4 font-medium">Clinic</th>
                <th className="py-2 px-4 font-medium">Slug</th>
                <th className="py-2 px-4 font-medium">Users</th>
                <th className="py-2 px-4 font-medium">Branches</th>
                <th className="py-2 pl-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.perClinic.map((c) => (
                <tr key={c.slug} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 pr-4 font-medium text-slate-700">{c.name}</td>
                  <td className="py-2 px-4 font-mono text-slate-500">{c.slug}</td>
                  <td className="py-2 px-4">{c.users}</td>
                  <td className="py-2 px-4">{c.branches}</td>
                  <td className="py-2 pl-4">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${c.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                      {c.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
