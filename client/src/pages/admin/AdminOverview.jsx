import { useEffect, useState } from 'react';
import { Users, CalendarCheck, DollarSign, Building2, Printer } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts';
import api from '../../lib/api.js';
import { Card, StatCard, Button } from '../../components/ui.jsx';
import { printClinicReport } from '../../lib/print.js';
import AiAssistant from '../../components/AiAssistant.jsx';

const money = (n) => `$${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [clinicName, setClinicName] = useState('DentaSync');
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/analytics/overview')
      .then((res) => setData(res.data.data))
      .catch((err) => setError(err.message));
    api.get('/clinics/current')
      .then((res) => setClinicName(res.data.data.clinic.name))
      .catch(() => {});
  }, []);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return <p className="text-slate-500">Loading metrics…</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Clinic Overview</h2>
        <Button variant="outline" onClick={() => printClinicReport({ clinicName, data })}>
          <Printer size={16} className="inline mr-1.5" /> Print Report
        </Button>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label="Patients" value={data.totalPatients} />
        <StatCard icon={DollarSign} label="Revenue" value={money(data.totalRevenue)} tone="secondary" />
        <StatCard
          icon={CalendarCheck}
          label="Appointments"
          value={data.appointmentsByStatus.reduce((s, r) => s + Number(r.c), 0)}
          tone="accent"
        />
        <StatCard icon={Building2} label="Branches" value={data.appointmentsByBranch.length} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="font-semibold mb-4">Appointments by Branch</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.appointmentsByBranch}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="branch" fontSize={12} />
              <YAxis allowDecimals={false} fontSize={12} />
              <Tooltip />
              <Bar dataKey="appointments" fill="var(--brand-primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <h3 className="font-semibold mb-4">Revenue by Month</h3>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={data.revenueByMonth}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip formatter={(v) => money(v)} />
              <Line type="monotone" dataKey="revenue" stroke="var(--brand-secondary)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card>
        <h3 className="font-semibold mb-3">Appointments by Status</h3>
        <div className="flex flex-wrap gap-3">
          {data.appointmentsByStatus.map((r) => (
            <span key={r.status} className="rounded-full bg-slate-100 px-3 py-1 text-sm capitalize">
              {r.status.replace('_', ' ')}: <strong>{r.c}</strong>
            </span>
          ))}
        </div>
      </Card>

      <AiAssistant title="Clinic AI Assistant" placeholder="Ask about clinic operations, scheduling, or dental care…" />
    </div>
  );
}
