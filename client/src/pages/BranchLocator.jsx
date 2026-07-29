import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Clock, ArrowLeft } from 'lucide-react';
import api from '../lib/api.js';
import { PUBLIC_CLINIC_SLUG } from '../lib/config.js';
import { Card, Button } from '../components/ui.jsx';

export default function BranchLocator() {
  const [branches, setBranches] = useState([]);
  const [clinic, setClinic] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get(`/clinics/public/${PUBLIC_CLINIC_SLUG}`)
      .then((r) => {
        setClinic(r.data.data.clinic);
        setBranches(r.data.data.branches);
      })
      .catch((e) => setError(e.message));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-slate-600 hover:text-brand-primary">
            <ArrowLeft size={18} /> Home
          </Link>
          <Link to="/book"><Button>Book appointment</Button></Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-1">{clinic?.name || 'Our'} Locations</h1>
        <p className="text-slate-500 mb-6">Find the branch nearest you.</p>
        {error && <p className="text-red-600">{error}</p>}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {branches.map((b) => (
            <Card key={b.id} className="space-y-2">
              <h3 className="font-semibold text-lg">{b.name}</h3>
              <p className="flex items-start gap-2 text-sm text-slate-600">
                <MapPin size={16} className="text-brand-primary mt-0.5 shrink-0" />
                {b.address || 'Address on request'}{b.city ? `, ${b.city}` : ''}
              </p>
              {b.phone && (
                <p className="flex items-center gap-2 text-sm text-slate-600">
                  <Phone size={16} className="text-brand-primary" /> {b.phone}
                </p>
              )}
              {b.opening_hours && (
                <p className="flex items-center gap-2 text-sm text-slate-600">
                  <Clock size={16} className="text-brand-primary" />
                  {typeof b.opening_hours === 'string' ? b.opening_hours : 'See details'}
                </p>
              )}
              <Link to={`/book?branch=${b.id}`} className="inline-block pt-1">
                <Button variant="outline" className="text-sm">Book here</Button>
              </Link>
            </Card>
          ))}
          {branches.length === 0 && !error && <p className="text-slate-500">No branches available.</p>}
        </div>
      </main>
    </div>
  );
}
