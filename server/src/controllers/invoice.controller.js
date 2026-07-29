import { z } from 'zod';
import { query, getClient } from '../config/db.js';
import { asyncHandler, ok, HttpError } from '../utils/http.js';

const itemSchema = z.object({
  serviceId: z.string().uuid().optional(),
  description: z.string().min(1),
  quantity: z.number().int().positive().default(1),
  unitPrice: z.number().nonnegative(),
});

const invoiceSchema = z.object({
  patientId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
  appointmentId: z.string().uuid().optional(),
  taxRate: z.number().min(0).max(1).default(0),
  items: z.array(itemSchema).min(1),
});

// GET /api/invoices — tenant-scoped list
export const listInvoices = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT i.*, p.full_name AS patient_name
     FROM invoices i LEFT JOIN patients p ON p.id = i.patient_id
     WHERE i.clinic_id = $1 ORDER BY i.created_at DESC LIMIT 200`,
    [req.clinicId]
  );
  return ok(res, { invoices: rows });
});

// GET /api/invoices/:id — full invoice with line items + payments (for printable view)
export const getInvoice = asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM invoices WHERE id = $1 AND clinic_id = $2', [req.params.id, req.clinicId]);
  if (!rows[0]) throw new HttpError(404, 'Invoice not found.');
  const items = await query('SELECT * FROM invoice_items WHERE invoice_id = $1', [req.params.id]);
  const payments = await query('SELECT * FROM payments WHERE invoice_id = $1 ORDER BY paid_at', [req.params.id]);
  return ok(res, { invoice: rows[0], items: items.rows, payments: payments.rows });
});

// POST /api/invoices — create invoice with items in a transaction
export const createInvoice = asyncHandler(async (req, res) => {
  const body = invoiceSchema.parse(req.body);
  const subtotal = body.items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
  const tax = +(subtotal * body.taxRate).toFixed(2);
  const total = +(subtotal + tax).toFixed(2);
  const invoiceNumber = `INV-${Date.now()}`;

  const client = await getClient();
  try {
    await client.query('BEGIN');
    const inv = await client.query(
      `INSERT INTO invoices (clinic_id, branch_id, patient_id, appointment_id, invoice_number, status, subtotal, tax, total, issued_at)
       VALUES ($1, $2, $3, $4, $5, 'issued', $6, $7, $8, now()) RETURNING *`,
      [req.clinicId, body.branchId ?? null, body.patientId ?? null, body.appointmentId ?? null, invoiceNumber, subtotal, tax, total]
    );
    const invoice = inv.rows[0];

    for (const it of body.items) {
      await client.query(
        `INSERT INTO invoice_items (clinic_id, invoice_id, service_id, description, quantity, unit_price, line_total)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [req.clinicId, invoice.id, it.serviceId ?? null, it.description, it.quantity, it.unitPrice, it.quantity * it.unitPrice]
      );
    }
    await client.query('COMMIT');
    return ok(res, { invoice }, 201);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

const paymentSchema = z.object({
  amount: z.number().positive(),
  method: z.enum(['cash', 'card', 'insurance', 'transfer', 'other']).default('cash'),
  reference: z.string().optional(),
});

// POST /api/invoices/:id/payments — record a payment, update invoice status
export const recordPayment = asyncHandler(async (req, res) => {
  const body = paymentSchema.parse(req.body);
  const invRes = await query('SELECT * FROM invoices WHERE id = $1 AND clinic_id = $2', [req.params.id, req.clinicId]);
  const invoice = invRes.rows[0];
  if (!invoice) throw new HttpError(404, 'Invoice not found.');

  await query(
    `INSERT INTO payments (clinic_id, invoice_id, amount, method, reference, received_by)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [req.clinicId, invoice.id, body.amount, body.method, body.reference ?? null, req.user.id]
  );

  const paidRes = await query('SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE invoice_id = $1', [invoice.id]);
  const paid = Number(paidRes.rows[0].paid);
  const status = paid >= Number(invoice.total) ? 'paid' : paid > 0 ? 'partial' : invoice.status;

  const { rows } = await query('UPDATE invoices SET status = $2, updated_at = now() WHERE id = $1 RETURNING *', [invoice.id, status]);
  return ok(res, { invoice: rows[0], paid });
});
