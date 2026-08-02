import { ZodError } from 'zod';
import { fail } from '../utils/http.js';
import { config } from '../config/index.js';

/** 404 handler for unmatched routes. */
export const notFound = (req, res) => fail(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);

/** "branchId: Invalid uuid" — one readable line per invalid field. */
const formatZodIssues = (err) =>
  err.issues.map((i) => ({
    field: i.path.join('.') || '(body)',
    message: i.message,
  }));

/**
 * Postgres error codes worth translating into client-actionable 4xx responses
 * instead of a generic 500.
 */
const PG_STATUS = {
  '23505': 409, // unique_violation
  '23503': 400, // foreign_key_violation — e.g. branch_id that doesn't exist
  '23502': 400, // not_null_violation
  '22P02': 400, // invalid_text_representation — e.g. malformed uuid/enum
  '23514': 400, // check_violation
};

const PG_MESSAGE = {
  '23505': 'That record already exists.',
  '23503': 'A referenced record does not exist (check the selected branch, doctor, or service).',
  '23502': 'A required field is missing.',
  '22P02': 'One of the submitted values has an invalid format.',
  '23514': 'A submitted value is outside the allowed range.',
};

/**
 * Global error handler. Keep last in the middleware chain.
 *
 * Validation failures (ZodError) and constraint violations become descriptive
 * 4xx responses — previously they fell through to a generic 500, which made
 * every bad form submission look like a server crash.
 *
 * 5xx messages are masked so internal details don't leak — except 503 and 504,
 * which are deliberate "dependency unavailable / timed out" signals whose message
 * is meant for the client.
 */
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  // Invalid request body / params.
  if (err instanceof ZodError) {
    const details = formatZodIssues(err);
    const summary = details.map((d) => `${d.field}: ${d.message}`).join('; ');
    return fail(res, 400, `Invalid request: ${summary}`, details);
  }

  // Constraint violations surfaced by pg.
  if (err?.code && PG_STATUS[err.code]) {
    const status = PG_STATUS[err.code];
    if (status >= 500) console.error('[error]', err);
    return fail(res, status, PG_MESSAGE[err.code], config.nodeEnv === 'development' ? { detail: err.detail } : undefined);
  }

  const status = err.status || 500;
  if (status >= 500) {
    console.error('[error]', err);
  }
  const masked = status >= 500 && ![503, 504].includes(status);
  const payload = {
    message: masked ? 'Internal server error.' : err.message,
    details: err.details,
  };
  if (config.nodeEnv === 'development' && masked) {
    payload.stack = err.stack;
  }
  res.status(status).json({ error: payload });
};
