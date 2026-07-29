import { useEffect, useState } from 'react';
import { Receipt, Plus, Trash2, Printer, CreditCard } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button, Field } from '../../components/ui.jsx';

const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const STATUS_STYLE = {
  paid: 'bg-green-100 text-green-700',
  partial: 'bg-amber-100 text-amber-700',
  issued: 'bg-blue-100 text-blue-700',
  draft: 'bg-slate-200 text-slate-600',
};

export default function ReceptionBilling() {
  const [invoices, setInvoices] = useState([]);
  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState('');
  const [items, setItems] = useState([{ description: '', quantity: 1, unitPrice: 0 }]);
  const [selected, setSelected] = useState(null); // { invoice, items, payments }
  const [pay, setPay] = useState({ amount: '', method: 'cash' });
  const [error, setError] = useState(null);

  const loadInvoices = () =>
    api.get('/invoices').then((r) => setInvoices(r.data.data.invoices)).catch((e) => setError(e.message));

  useEffect(() => {
    loadInvoices();
    api.get('/patients').then((r) => setPatients(r.data.data.patients)).catch(() => {});
  }, []);

  const updateItem = (i, k, v) =>
    setItems((its) => its.map((it, idx) => (idx === i ? { ...it, [k]: v } : it)));
  const addItem = () => setItems((its) => [...its, { description: '', quantity: 1, unitPrice: 0 }]);
  const removeItem = (i) => setItems((its) => its.filter((_, idx) => idx !== i));

  const subtotal = items.reduce((s, it) => s + Number(it.quantity || 0) * Number(it.unitPrice || 0), 0);

  const createInvoice = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/invoices', {
        patientId: patientId || undefined,
        items: items.map((it) => ({
          description: it.description,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unitPrice),
        })),
      });
      setItems([{ description: '', quantity: 1, unitPrice: 0 }]);
      setPatientId('');
      await loadInvoices();
    } catch (err) {
      setError(err.message);
    }
  };

  const openInvoice = async (id) => {
    try {
      const r = await api.get(`/invoices/${id}`);
      setSelected(r.data.data);
      setPay({ amount: '', method: 'cash' });
    } catch (err) {
      setError(err.message);
    }
  };

  const recordPayment = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/invoices/${selected.invoice.id}/payments`, {
        amount: Number(pay.amount),
        method: pay.method,
      });
      await openInvoice(selected.invoice.id);
      await loadInvoices();
    } catch (err) {
      setError(err.message);
    }
  };

  const printInvoice = () => {
    const { invoice, items: lines, payments } = selected;
    const w = window.open('', '_blank');
    w.document.write(`
      <html><head><title>${invoice.invoice_number}</title>
      <style>body{font-family:sans-serif;padding:40px;color:#0f172a}h1{color:#2563eb}
      table{width:100%;border-collapse:collapse;margin:16px 0}td,th{border:1px solid #e2e8f0;padding:8px;text-align:left}
      .right{text-align:right}</style></head><body>
      <h1>Invoice ${invoice.invoice_number}</h1>
      <p>Status: ${invoice.status}</p>
      <table><thead><tr><th>Description</th><th>Qty</th><th class="right">Unit</th><th class="right">Total</th></tr></thead>
      <tbody>${lines.map((l) => `<tr><td>${l.description}</td><td>${l.quantity}</td><td class="right">${money(l.unit_price)}</td><td class="right">${money(l.line_total)}</td></tr>`).join('')}</tbody></table>
      <p class="right">Subtotal: ${money(invoice.subtotal)}</p>
      <p class="right">Tax: ${money(invoice.tax)}</p>
      <p class="right"><strong>Total: ${money(invoice.total)}</strong></p>
      <h3>Payments</h3>
      <ul>${payments.map((p) => `<li>${money(p.amount)} — ${p.method}</li>`).join('') || '<li>None</li>'}</ul>
      </body></html>`);
    w.document.close();
    w.print();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold flex items-center gap-2"><Receipt size={20} /> Billing & Invoicing</h2>
      {error && <p className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Create invoice */}
        <Card>
          <h3 className="font-semibold mb-4 flex items-center gap-2"><Plus size={18} /> New Invoice</h3>
          <form onSubmit={createInvoice} className="space-y-3">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Patient</span>
              <select value={patientId} onChange={(e) => setPatientId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Walk-in / unassigned</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
              </select>
            </label>

            {items.map((it, i) => (
              <div key={i} className="flex gap-2 items-end">
                <div className="flex-1">
                  <Field label={i === 0 ? 'Description' : ''} value={it.description}
                    onChange={(e) => updateItem(i, 'description', e.target.value)} required placeholder="Service / item" />
                </div>
                <div className="w-16">
                  <Field label={i === 0 ? 'Qty' : ''} type="number" min="1" value={it.quantity}
                    onChange={(e) => updateItem(i, 'quantity', e.target.value)} />
                </div>
                <div className="w-24">
                  <Field label={i === 0 ? 'Price' : ''} type="number" min="0" step="0.01" value={it.unitPrice}
                    onChange={(e) => updateItem(i, 'unitPrice', e.target.value)} />
                </div>
                {items.length > 1 && (
                  <button type="button" onClick={() => removeItem(i)} className="text-slate-400 hover:text-red-600 pb-3">
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
            ))}
            <button type="button" onClick={addItem} className="text-sm text-brand-primary font-medium">+ Add line</button>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-sm text-slate-500">Subtotal</span>
              <span className="font-semibold">{money(subtotal)}</span>
            </div>
            <Button type="submit">Create invoice</Button>
          </form>
        </Card>

        {/* Invoice list */}
        <Card className="p-0 overflow-hidden">
          <h3 className="font-semibold p-4 pb-2">Recent Invoices</h3>
          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {invoices.map((inv) => (
              <button key={inv.id} onClick={() => openInvoice(inv.id)}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-50">
                <div>
                  <p className="font-medium text-sm">{inv.invoice_number}</p>
                  <p className="text-xs text-slate-500">{inv.patient_name || 'Walk-in'}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-sm">{money(inv.total)}</p>
                  <span className={`rounded-full px-2 py-0.5 text-xs capitalize ${STATUS_STYLE[inv.status] || 'bg-slate-100'}`}>
                    {inv.status}
                  </span>
                </div>
              </button>
            ))}
            {invoices.length === 0 && <p className="p-4 text-slate-500 text-sm">No invoices yet.</p>}
          </div>
        </Card>
      </div>

      {/* Selected invoice detail */}
      {selected && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="font-semibold">{selected.invoice.invoice_number} — {money(selected.invoice.total)}</h3>
            <Button variant="outline" onClick={printInvoice}><Printer size={16} className="inline mr-1" /> Print</Button>
          </div>
          <table className="w-full text-sm mb-4">
            <tbody>
              {selected.items.map((l) => (
                <tr key={l.id} className="border-b border-slate-100">
                  <td className="py-2">{l.description}</td>
                  <td className="py-2 text-right">{l.quantity} × {money(l.unit_price)}</td>
                  <td className="py-2 text-right font-medium">{money(l.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {selected.invoice.status !== 'paid' && (
            <form onSubmit={recordPayment} className="flex flex-wrap items-end gap-2">
              <div className="w-32">
                <Field label="Amount" type="number" step="0.01" min="0" value={pay.amount}
                  onChange={(e) => setPay((p) => ({ ...p, amount: e.target.value }))} required />
              </div>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Method</span>
                <select value={pay.method} onChange={(e) => setPay((p) => ({ ...p, method: e.target.value }))}
                  className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  {['cash', 'card', 'insurance', 'transfer', 'other'].map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
              <Button type="submit"><CreditCard size={16} className="inline mr-1" /> Record payment</Button>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
