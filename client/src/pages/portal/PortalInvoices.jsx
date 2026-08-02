import { useEffect, useState } from 'react';
import { Receipt, Printer } from 'lucide-react';
import api from '../../lib/api.js';
import { Card, Button } from '../../components/ui.jsx';
import { printInvoice, money } from '../../lib/print.js';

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

  // The portal endpoint returns invoice headers only (no line items).
  const printOne = (inv) => printInvoice({ invoice: inv });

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
              <Button variant="outline" onClick={() => printOne(inv)} className="text-xs px-2 py-1">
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
