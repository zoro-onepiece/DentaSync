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
