import { Link } from 'react-router-dom';
import { Stethoscope, MapPin, CalendarCheck, ShieldCheck, Smartphone } from 'lucide-react';
import { Button } from '../components/ui.jsx';

// Public landing page. Mobile-first: single column that expands at md+.
export default function Landing() {
  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between px-5 py-4 max-w-6xl mx-auto">
        <span className="flex items-center gap-2 font-bold text-xl text-brand-primary">
          <Stethoscope /> DentaSync
        </span>
        <Link to="/login">
          <Button variant="outline">Staff Login</Button>
        </Link>
      </header>

      <section className="px-5 py-12 md:py-20 max-w-6xl mx-auto text-center">
        <h1 className="text-3xl md:text-5xl font-bold leading-tight">
          Modern dental care, <span className="text-brand-primary">beautifully managed</span>
        </h1>
        <p className="mt-4 text-slate-600 max-w-xl mx-auto">
          Book appointments online, manage multiple branches, and give every patient a first-class experience.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/book">
            <Button className="w-full sm:w-auto">Book an appointment</Button>
          </Link>
          <Link to="/branches">
            <Button variant="outline" className="w-full sm:w-auto">Find a branch</Button>
          </Link>
        </div>
      </section>

      <section className="px-5 pb-16 max-w-6xl mx-auto grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: CalendarCheck, title: 'Online Booking', desc: 'Reserve a slot in under a minute.' },
          { icon: MapPin, title: 'Multi-Branch', desc: 'Locate the nearest clinic to you.' },
          { icon: ShieldCheck, title: 'Secure Records', desc: 'Your medical history, protected.' },
          { icon: Smartphone, title: 'Mobile-First', desc: 'Designed for your phone.' },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="rounded-lg bg-brand-primary/10 text-brand-primary p-3 w-fit">
              <Icon size={22} />
            </div>
            <h3 className="mt-3 font-semibold">{title}</h3>
            <p className="text-sm text-slate-600 mt-1">{desc}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500">
        © 2026 DentaSync — Multi-tenant Dental SaaS
      </footer>
    </div>
  );
}
