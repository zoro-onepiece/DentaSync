/**
 * Small helpers for consistent HTTP responses and async error handling.
 */
export const ok = (res, data, status = 200) => res.status(status).json({ data });

export const fail = (res, status, message, details) =>
  res.status(status).json({ error: { message, details } });

/** Wrap async route handlers so thrown errors reach the global error handler. */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

/** Domain error with an attached HTTP status. */
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
