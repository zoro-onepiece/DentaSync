import { fail } from '../utils/http.js';
import { config } from '../config/index.js';

/** 404 handler for unmatched routes. */
export const notFound = (req, res) => fail(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);

/** Global error handler. Keep last in the middleware chain. */
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[error]', err);
  }
  const payload = {
    message: status >= 500 ? 'Internal server error.' : err.message,
    details: err.details,
  };
  if (config.nodeEnv === 'development' && status >= 500) {
    payload.stack = err.stack;
  }
  res.status(status).json({ error: payload });
};
