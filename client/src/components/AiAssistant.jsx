import { useState } from 'react';
import { Sparkles, Send } from 'lucide-react';
import api from '../lib/api.js';
import { Card, Button } from './ui.jsx';
import { useFeature } from '../lib/useFeature.js';

/**
 * Feature-flagged AI chat widget. Renders nothing unless the clinic's
 * `ai_assistant` module is enabled. Posts the prompt to `endpoint` and shows
 * the text field named `responseKey` from the response.
 */
export default function AiAssistant({
  endpoint = '/ai/patient-chat',
  responseKey = 'reply',
  title = 'AI Assistant',
  placeholder = 'Ask a question…',
  buildBody = (text) => ({ message: text }),
}) {
  const enabled = useFeature('ai_assistant');
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (!enabled) return null;

  const ask = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.post(endpoint, buildBody(text.trim()));
      setAnswer(r.data.data[responseKey]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <h3 className="font-semibold flex items-center gap-2 mb-3">
        <Sparkles size={18} className="text-brand-primary" /> {title}
      </h3>
      <form onSubmit={ask} className="space-y-2">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder={placeholder}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-primary focus:outline-none" />
        <Button type="submit" disabled={busy}>
          <Send size={14} className="inline mr-1" /> {busy ? 'Thinking…' : 'Ask'}
        </Button>
      </form>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {answer && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{answer}</p>}
    </Card>
  );
}
