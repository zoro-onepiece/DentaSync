import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Stethoscope } from 'lucide-react';
import api from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button, Field } from '../../components/ui.jsx';
import { ROLES, ROLE_LABELS, homeFor } from '../../lib/roles.js';

// Self-service roles only. SUPER_ADMIN is seeded/DB-managed; RECEPTIONIST is
// created by a clinic admin via the staff UI.
const SIGNUP_ROLES = [ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.PATIENT];

export default function Signup() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [clinics, setClinics] = useState([]);
  const [form, setForm] = useState({
    role: ROLES.PATIENT,
    fullName: '',
    email: '',
    password: '',
    phone: '',
    clinicName: '',
    clinicSlug: '',
    specialty: '',
  });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  // Clinic picker options for doctors/patients joining an existing clinic.
  useEffect(() => {
    api.get('/clinics/public')
      .then((res) => {
        const list = res.data.data.clinics;
        setClinics(list);
        setForm((f) => ({ ...f, clinicSlug: f.clinicSlug || list[0]?.slug || '' }));
      })
      .catch(() => setClinics([]));
  }, []);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const isAdmin = form.role === ROLES.CLINIC_ADMIN;
  const isDoctor = form.role === ROLES.DOCTOR;

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payload = {
        role: form.role,
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        ...(form.phone ? { phone: form.phone } : {}),
        ...(isAdmin ? { clinicName: form.clinicName } : { clinicSlug: form.clinicSlug }),
        ...(isDoctor && form.specialty ? { specialty: form.specialty } : {}),
      };
      const user = await register(payload);
      navigate(homeFor(user.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2 text-brand-primary font-bold text-2xl mb-6">
          <Stethoscope /> DentaSync
        </div>

        <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h1 className="text-lg font-semibold">Create your account</h1>
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">
              {error}
            </p>
          )}

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-600">I am a…</span>
            <select
              value={form.role}
              onChange={update('role')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-primary focus:outline-none focus:ring-1 focus:ring-brand-primary"
            >
              {SIGNUP_ROLES.map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </select>
          </label>

          {isAdmin ? (
            <Field label="Clinic name" value={form.clinicName} onChange={update('clinicName')} placeholder="Bright Smiles Dental" required />
          ) : (
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-600">Clinic</span>
              <select
                value={form.clinicSlug}
                onChange={update('clinicSlug')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-primary focus:outline-none focus:ring-1 focus:ring-brand-primary"
                required
              >
                {clinics.length === 0 && <option value="">No clinics available</option>}
                {clinics.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </label>
          )}

          <Field label="Full name" value={form.fullName} onChange={update('fullName')} placeholder="Jane Doe" required />
          <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={update('email')} placeholder="you@clinic.com" required />
          <Field label="Password" type="password" autoComplete="new-password" value={form.password} onChange={update('password')} placeholder="At least 6 characters" required />
          <Field label="Phone (optional)" value={form.phone} onChange={update('phone')} placeholder="+1-555-0100" />
          {isDoctor && (
            <Field label="Specialty (optional)" value={form.specialty} onChange={update('specialty')} placeholder="Orthodontics" />
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Creating account…' : isAdmin ? 'Create clinic & account' : 'Create account'}
          </Button>
          <p className="text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-brand-primary hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
