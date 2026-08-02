export function Card({ children, className = '' }) {
  return <div className={`rounded-xl border border-slate-200 bg-white p-4 md:p-6 shadow-sm ${className}`}>{children}</div>;
}

export function StatCard({ icon: Icon, label, value, tone = 'primary' }) {
  const tones = {
    primary: 'bg-brand-primary/10 text-brand-primary',
    secondary: 'bg-brand-secondary/10 text-brand-secondary',
    accent: 'bg-brand-accent/10 text-brand-accent',
  };
  return (
    <Card className="flex items-center gap-4">
      {Icon && (
        <div className={`rounded-lg p-3 ${tones[tone]}`}>
          <Icon size={22} />
        </div>
      )}
      <div>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
      </div>
    </Card>
  );
}

export function Button({ children, variant = 'primary', className = '', ...props }) {
  const variants = {
    primary: 'bg-brand-primary text-white hover:opacity-90',
    outline: 'border border-slate-300 text-slate-700 hover:bg-slate-50',
    accent: 'bg-brand-accent text-white hover:opacity-90',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  };
  return (
    <button
      className={`rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({ label, ...props }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-600">{label}</span>
      <input
        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-primary focus:outline-none focus:ring-1 focus:ring-brand-primary"
        {...props}
      />
    </label>
  );
}

/** Title-cases a JSON key: "past_surgeries" → "Past surgeries". */
const humanize = (key) =>
  key.replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/** Flattens any JSON leaf to something React can actually render. */
const primitive = (v) => {
  if (v == null) return '';
  if (Array.isArray(v)) return v.map(primitive).filter(Boolean).join(', ');
  if (typeof v === 'object') return Object.values(v).map(primitive).filter(Boolean).join(', ');
  return String(v);
};

/**
 * Safely renders a value that may be a plain string OR a JSONB object.
 *
 * Postgres JSONB columns (patients.medical_history, branches.opening_hours,
 * prescriptions.items…) default to `{}` / `[]`, which are truthy. Rendering one
 * directly throws "Objects are not valid as a React child (found: object with
 * keys {})" and blanks the whole route — so every such value goes through here,
 * which only ever emits primitives.
 */
export function JsonText({ value, fallback = '—', className = 'text-sm text-slate-600' }) {
  if (value == null) return <p className={className}>{fallback}</p>;

  if (typeof value === 'string') {
    return <p className={`${className} whitespace-pre-wrap`}>{value.trim() || fallback}</p>;
  }

  if (typeof value !== 'object') return <p className={className}>{String(value)}</p>;

  if (Array.isArray(value)) {
    const items = value.map(primitive).filter(Boolean);
    if (!items.length) return <p className={className}>{fallback}</p>;
    return (
      <ul className={`${className} list-disc pl-5 space-y-0.5`}>
        {items.map((t, i) => <li key={i}>{t}</li>)}
      </ul>
    );
  }

  // Plain object — render as label/value rows, skipping empty leaves.
  const rows = Object.entries(value)
    .map(([k, v]) => [k, primitive(v)])
    .filter(([, v]) => v !== '');
  if (!rows.length) return <p className={className}>{fallback}</p>;
  return (
    <dl className={`${className} space-y-1`}>
      {rows.map(([k, v]) => (
        <div key={k} className="flex gap-2">
          <dt className="font-medium text-slate-500 shrink-0">{humanize(k)}:</dt>
          <dd className="min-w-0">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
