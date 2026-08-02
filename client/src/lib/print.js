/**
 * Printing via an isolated, sandboxed iframe.
 *
 * The previous approach — `window.open('', '_blank')` then `document.write()` —
 * created an `about:blank` document in the top-level window. Browser extensions
 * (Grammarly, password managers, translators) inject their content scripts into
 * such windows and then throw against the half-written DOM, which surfaced as
 * console errors and could hang the print dialog.
 *
 * A same-document iframe with `srcdoc` avoids this: the frame is never a
 * top-level navigable, `sandbox` keeps extensions and scripts out, and
 * `data-gramm="false"` / `data-gramm_editor="false"` explicitly opt out of
 * Grammarly for the belt-and-braces case.
 */

/** Escape untrusted text before interpolating it into the print HTML. */
export const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const money = (n) => `$${Number(n || 0).toFixed(2)}`;

/** Shared print stylesheet: on-screen preview + real @media print rules. */
const BASE_CSS = `
  * { box-sizing: border-box; }
  body {
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    color: #0f172a; margin: 0; padding: 32px;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  h1 { color: #2563eb; font-size: 22px; margin: 0 0 4px; }
  h3 { font-size: 14px; margin: 20px 0 6px; text-transform: uppercase; letter-spacing: .04em; color: #64748b; }
  .muted { color: #64748b; font-size: 12px; }
  .row { margin: 6px 0; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13px; }
  th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: left; }
  th { background: #f8fafc; }
  .right { text-align: right; }
  .total { font-size: 15px; font-weight: 700; }
  pre { white-space: pre-wrap; font-family: inherit; font-size: 13px;
        border: 1px solid #e2e8f0; padding: 12px; border-radius: 8px; margin: 0; }
  hr { border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0; }

  @page { margin: 16mm; }
  @media print {
    body { padding: 0; }
    .no-print { display: none !important; }
    table { page-break-inside: avoid; }
    h1, h3 { page-break-after: avoid; }
  }
`;

/**
 * Render `bodyHtml` in a hidden iframe and open the print dialog.
 * The iframe is removed once printing finishes (or after a short fallback).
 */
export function printHtml(title, bodyHtml) {
  const frame = document.createElement('iframe');
  // Keep it in the layout but invisible — display:none suppresses printing in
  // some engines.
  frame.setAttribute('aria-hidden', 'true');
  frame.setAttribute('title', title);
  // allow-modals is required for print(); scripts stay blocked.
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';

  frame.srcdoc = `<!doctype html>
<html lang="en" data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false" translate="no">
<head>
  <meta charset="utf-8">
  <meta name="google" content="notranslate">
  <title>${esc(title)}</title>
  <style>${BASE_CSS}</style>
</head>
<body data-gramm="false" data-gramm_editor="false" spellcheck="false" contenteditable="false">
${bodyHtml}
</body>
</html>`;

  let done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    // Defer so the print dialog has taken its snapshot.
    setTimeout(() => frame.remove(), 500);
  };

  frame.onload = () => {
    const win = frame.contentWindow;
    try {
      win.focus();
      win.onafterprint = cleanup;
      win.print();
      // Safari/Firefox don't always fire onafterprint.
      setTimeout(cleanup, 60000);
    } catch {
      cleanup();
    }
  };

  document.body.appendChild(frame);
}

/** Invoice document shared by the billing and patient-portal print buttons. */
export function printInvoice({ invoice, items = [], payments = [], clinicName = 'DentaSync' }) {
  const lines = items
    .map(
      (l) => `<tr>
        <td>${esc(l.description)}</td>
        <td>${esc(l.quantity)}</td>
        <td class="right">${money(l.unit_price)}</td>
        <td class="right">${money(l.line_total)}</td>
      </tr>`
    )
    .join('');

  const paid = payments
    .map((p) => `<li>${money(p.amount)} — ${esc(p.method)}</li>`)
    .join('');

  printHtml(
    `Invoice ${invoice.invoice_number}`,
    `<h1>Invoice ${esc(invoice.invoice_number)}</h1>
     <p class="muted">${esc(clinicName)} · ${new Date().toLocaleDateString()}</p>
     <div class="row"><strong>Status:</strong> ${esc(invoice.status)}</div>
     ${invoice.patient_name ? `<div class="row"><strong>Patient:</strong> ${esc(invoice.patient_name)}</div>` : ''}
     ${
       lines
         ? `<table>
              <thead><tr><th>Description</th><th>Qty</th><th class="right">Unit</th><th class="right">Total</th></tr></thead>
              <tbody>${lines}</tbody>
            </table>`
         : ''
     }
     <hr>
     <p class="right">Subtotal: ${money(invoice.subtotal)}</p>
     <p class="right">Tax: ${money(invoice.tax)}</p>
     <p class="right total">Total: ${money(invoice.total)}</p>
     <h3>Payments</h3>
     <ul>${paid || '<li>None recorded</li>'}</ul>`
  );
}

/** Clinic analytics summary for the admin overview "Print Report" button. */
export function printClinicReport({ clinicName = 'DentaSync', data }) {
  const totalAppts = data.appointmentsByStatus.reduce((s, r) => s + Number(r.c), 0);

  const byBranch = data.appointmentsByBranch
    .map((b) => `<tr><td>${esc(b.branch)}</td><td class="right">${esc(b.appointments)}</td></tr>`)
    .join('');

  const byStatus = data.appointmentsByStatus
    .map((r) => `<tr><td>${esc(String(r.status).replace(/_/g, ' '))}</td><td class="right">${esc(r.c)}</td></tr>`)
    .join('');

  printHtml(
    `${clinicName} — Clinic Report`,
    `<h1>${esc(clinicName)} — Clinic Report</h1>
     <p class="muted">Generated ${new Date().toLocaleString()}</p>
     <h3>Summary</h3>
     <div class="row"><strong>Total patients:</strong> ${esc(data.totalPatients)}</div>
     <div class="row"><strong>Total appointments:</strong> ${esc(totalAppts)}</div>
     <div class="row"><strong>Total revenue:</strong> ${money(data.totalRevenue)}</div>
     <div class="row"><strong>Branches:</strong> ${esc(data.appointmentsByBranch.length)}</div>
     <h3>Appointments by Branch</h3>
     <table>
       <thead><tr><th>Branch</th><th class="right">Appointments</th></tr></thead>
       <tbody>${byBranch || '<tr><td colspan="2">No data</td></tr>'}</tbody>
     </table>
     <h3>Appointments by Status</h3>
     <table>
       <thead><tr><th>Status</th><th class="right">Count</th></tr></thead>
       <tbody>${byStatus || '<tr><td colspan="2">No data</td></tr>'}</tbody>
     </table>`
  );
}

/** Prescription document for the doctor's consultation panel. */
export function printPrescription({ patientName, doctorName, notes, medication }) {  printHtml(
    'Prescription',
    `<h1>℞ Prescription</h1>
     <div class="row"><strong>Patient:</strong> ${esc(patientName)}</div>
     <div class="row"><strong>Doctor:</strong> ${esc(doctorName)}</div>
     <div class="row"><strong>Date:</strong> ${new Date().toLocaleDateString()}</div>
     <h3>Consultation notes</h3><pre>${esc(notes) || '—'}</pre>
     <h3>Medication</h3><pre>${esc(medication) || '—'}</pre>`
  );
}
