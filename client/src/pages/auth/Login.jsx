import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Stethoscope } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Field } from '../../components/ui.jsx';
import { ROLES, ROLE_LABELS, homeFor } from '../../lib/roles.js';

// Seeded dummy accounts — see server/src/db/seed.js (npm run seed).
const TEST_PASSWORD = 'password123';
const TEST_ACCOUNTS = [
  { role: ROLES.CLINIC_ADMIN, email: 'admin@dentasync.com' },
  { role: ROLES.DOCTOR, email: 'doctor@dentasync.com' },
  { role: ROLES.RECEPTIONIST, email: 'reception@dentasync.com' },
  { role: ROLES.PATIENT, email: 'patient@dentasync.com' },
  { role: ROLES.SUPER_ADMIN, email: 'superadmin@dentasync.com' },
];

export default function Login() {
  const { login, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Send the user to wherever they were headed, else their role's home.
  const go = (role) => navigate(location.state?.from?.pathname || homeFor(role), { replace: true });

  const signIn = async (email, password) => {
    setError(null);
    try {
      const user = await login(email, password);
      go(user.role);
    } catch (err) {
      setError(err.message);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    signIn(form.email, form.password);
  };

  const useAccount = (email) => {
    setForm({ email, password: TEST_PASSWORD });
    signIn(email, TEST_PASSWORD);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2 text-brand-primary font-bold text-2xl mb-6">
          <Stethoscope /> DentaSync
        </div>

        <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h1 className="text-lg font-semibold">Sign in</h1>
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">
              {error}
            </p>
          )}
          <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={update('email')} placeholder="you@clinic.com" />
          <Field label="Password" type="password" autoComplete="current-password" value={form.password} onChange={update('password')} />
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>
          <p className="text-center text-sm text-slate-500">
            New to DentaSync?{' '}
            <Link to="/signup" className="font-medium text-brand-primary hover:underline">
              Create an account
            </Link>
          </p>
        </form>

        {/* Local-dev convenience: one click per seeded role. */}
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
          <p className="text-xs font-semibold text-slate-600">Test credentials</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Password for all accounts: <code className="font-mono">{TEST_PASSWORD}</code>
          </p>
          <ul className="mt-3 space-y-1.5">
            {TEST_ACCOUNTS.map(({ role, email }) => (
              <li key={email}>
                <button
                  type="button"
                  onClick={() => useAccount(email)}
                  disabled={loading}
                  className="w-full flex items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-3 py-2 text-left text-xs hover:border-brand-primary hover:bg-brand-primary/5 disabled:opacity-50 transition"
                >
                  <span className="font-medium text-slate-700">{ROLE_LABELS[role]}</span>
                  <span className="font-mono text-slate-500 truncate">{email}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-400">
            No accounts? Run <code className="font-mono">npm run seed</code> from the repo root.
          </p>
        </div>
      </div>
    </div>
  );
}
