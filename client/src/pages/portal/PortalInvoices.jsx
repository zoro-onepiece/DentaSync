import { useEffect, useState } from 'react';
import { Receipt, Printer } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button } from '../../components/ui.jsx';

const money = (n) => `$${Number(n || 0).toFixed(2)}`;
const STATUS_STYLE = {
  paid: 'bg-green-100 text-green-700',
  partial: 'bg-amber-100 text-amber-700',
  issued: 'bg-blue-100 text-blue-700',
  draft: 'bg-slate-200 text-slate-600',
};

export default function PortalInvoices() {
  const [invoices, setInvoices] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/portal/invoices')
      .then((r) => setInvoices(r.data.data.invoices))
      .catch((e) => setError(e.message));
  }, []);

  const printInvoice = (inv) => {
    const w = window.open('', '_blank');
    w.document.write(`
      <html><head><title>${inv.invoice_number}</title>
      <style>body{font-family:sans-serif;padding:40px;color:#0f172a}h1{color:#2563eb}
      .right{text-align:right}</style></head><body>
      <h1>Invoice ${inv.invoice_number}</h1>
      <p>Status: ${inv.status}</p>
      <p class="right">Subtotal: ${money(inv.subtotal)}</p>
      <p class="right">Tax: ${money(inv.tax)}</p>
      <p class="right"><strong>Total: ${money(inv.total)}</strong></p>
      </body></html>`);
    w.document.close();
    w.print();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold flex items-center gap-2"><Receipt size={20} /> My Invoices</h2>
      {error && <p className="text-red-600">{error}</p>}

      <div className="space-y-3">
        {invoices.map((inv) => (
          <Card key={inv.id} className="flex items-center justify-between">
            <div>
              <p className="font-medium">{inv.invoice_number}</p>
              <span className={`rounded-full px-2 py-0.5 text-xs capitalize ${STATUS_STYLE[inv.status] || 'bg-slate-100'}`}>
                {inv.status}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-semibold">{money(inv.total)}</span>
              <Button variant="outline" onClick={() => printInvoice(inv)} className="text-xs px-2 py-1">
                <Printer size={14} className="inline mr-1" /> Print
              </Button>
            </div>
          </Card>
        ))}
        {invoices.length === 0 && <p className="text-slate-500">No invoices yet.</p>}
      </div>
    </div>
  );
}
