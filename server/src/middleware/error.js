import { fail } from '../utils/http.js';
import { config } from '../config/index.js';

/** 404 handler for unmatched routes. */
export const notFound = (req, res) => fail(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);

/**
 * Global error handler. Keep last in the middleware chain.
 *
 * 5xx messages are masked so internal details don't leak — except 503, which is
 * a deliberate "dependency unavailable" signal whose message is the setup hint
 * the developer needs to see.
 */
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[error]', err);
  }
  const masked = status >= 500 && status !== 503;
  const payload = {
    message: masked ? 'Internal server error.' : err.message,
    details: err.details,
  };
  if (config.nodeEnv === 'development' && masked) {
    payload.stack = err.stack;
  }
  res.status(status).json({ error: payload });
};
