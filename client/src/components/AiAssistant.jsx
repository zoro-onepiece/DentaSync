import { useState } from 'react';
import { Sparkles, Send } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import api from '../lib/api.js';
import { Card, Button } from './ui.jsx';
import { useFeature } from '../lib/useFeature.js';

/**
 * Tailwind styling for the model's markdown. The typography plugin isn't
 * installed, so each element is styled explicitly to match the app's design.
 */
const MD_COMPONENTS = {
  p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  ul: ({ children }) => <ul className="mb-2 last:mb-0 list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="mb-2 last:mb-0 list-decimal space-y-1 pl-5">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  h1: ({ children }) => <h4 className="mb-2 mt-3 first:mt-0 font-semibold text-slate-900">{children}</h4>,
  h2: ({ children }) => <h4 className="mb-2 mt-3 first:mt-0 font-semibold text-slate-900">{children}</h4>,
  h3: ({ children }) => <h4 className="mb-2 mt-3 first:mt-0 font-semibold text-slate-900">{children}</h4>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer" className="text-brand-primary underline">{children}</a>
  ),
  code: ({ children }) => (
    <code className="rounded bg-slate-200 px-1 py-0.5 font-mono text-xs">{children}</code>
  ),
  pre: ({ children }) => (
    <pre className="mb-2 overflow-x-auto rounded-lg bg-slate-100 p-3 text-xs">{children}</pre>
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-slate-300 pl-3 italic text-slate-600">{children}</blockquote>
  ),
  hr: () => <hr className="my-3 border-slate-200" />,
};

/** "Thinking" with dots that animate so the user never feels stuck. */
function ThinkingDots() {
  return (
    <span className="inline-flex items-center">
      Thinking
      <span className="ml-0.5 inline-flex">
        {[0, 150, 300].map((delay) => (
          <span key={delay} className="animate-bounce" style={{ animationDelay: `${delay}ms` }}>.</span>
        ))}
      </span>
    </span>
  );
}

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
          <Send size={14} className="inline mr-1" /> {busy ? <ThinkingDots /> : 'Ask'}
        </Button>
      </form>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {answer && (
        <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
          <ReactMarkdown components={MD_COMPONENTS}>{answer}</ReactMarkdown>
        </div>
      )}
    </Card>
  );
}
