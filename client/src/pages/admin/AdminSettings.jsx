import { useEffect, useState } from 'react';
import { Palette, ToggleLeft, ToggleRight } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button } from '../../components/ui.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';

const FEATURE_LABELS = {
  billing: 'Billing & Invoicing',
  ai_assistant: 'AI Assistant',
  notifications: 'Notifications',
};

export default function AdminSettings() {
  const { theme, setTheme } = useTheme();
  const [clinic, setClinic] = useState(null);
  const [features, setFeatures] = useState([]);
  const [draft, setDraft] = useState({ primary: '', secondary: '', accent: '' });
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/clinics/current')
      .then((res) => {
        setClinic(res.data.data.clinic);
        setFeatures(res.data.data.features);
        const t = res.data.data.clinic.theme || {};
        setDraft({ primary: t.primary || theme.primary, secondary: t.secondary || theme.secondary, accent: t.accent || theme.accent });
      })
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveTheme = async () => {
    setError(null);
    setMsg(null);
    try {
      await api.patch('/clinics/current', { theme: draft });
      setTheme(draft); // live-apply CSS variables
      setMsg('Theme saved.');
    } catch (err) {
      setError(err.message);
    }
  };

  const toggle = async (feature, enabled) => {
    try {
      await api.patch(`/clinics/current/features/${feature}`, { enabled: !enabled });
      setFeatures((fs) => fs.map((f) => (f.feature === feature ? { ...f, enabled: !enabled } : f)));
    } catch (err) {
      setError(err.message);
    }
  };

  if (error) return <p className="text-red-600">{error}</p>;
  if (!clinic) return <p className="text-slate-500">Loading settings…</p>;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Clinic Settings</h2>
      {msg && <p className="rounded-lg bg-green-50 text-green-700 text-sm px-3 py-2">{msg}</p>}

      <Card>
        <h3 className="font-semibold mb-4 flex items-center gap-2"><Palette size={18} /> Branding & Theme</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          {['primary', 'secondary', 'accent'].map((key) => (
            <label key={key} className="block">
              <span className="text-sm font-medium text-slate-700 capitalize">{key}</span>
              <div className="mt-1 flex items-center gap-2">
                <input type="color" value={draft[key]} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                  className="h-10 w-12 rounded border border-slate-300" />
                <input type="text" value={draft[key]} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </label>
          ))}
        </div>
        <div className="mt-4">
          <Button onClick={saveTheme}>Save theme</Button>
        </div>
      </Card>

      <Card>
        <h3 className="font-semibold mb-4">Feature Modules</h3>
        <div className="divide-y divide-slate-100">
          {features.map((f) => (
            <div key={f.feature} className="flex items-center justify-between py-3">
              <div>
                <p className="font-medium">{FEATURE_LABELS[f.feature] || f.feature}</p>
                <p className="text-sm text-slate-500">{f.enabled ? 'Enabled' : 'Disabled'} for this clinic</p>
              </div>
              <button onClick={() => toggle(f.feature, f.enabled)} aria-label={`Toggle ${f.feature}`}
                className={f.enabled ? 'text-brand-primary' : 'text-slate-300'}>
                {f.enabled ? <ToggleRight size={36} /> : <ToggleLeft size={36} />}
              </button>
            </div>
          ))}
          {features.length === 0 && <p className="py-3 text-slate-500">No feature flags configured.</p>}
        </div>
      </Card>
    </div>
  );
}
