import pg from 'pg';
import { config } from './index.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl,
  // Fail fast instead of hanging a request for the OS-default TCP timeout.
  connectionTimeoutMillis: 5000,
});

// Tracks whether we've already printed the setup banner, so a down database
// doesn't spam the same wall of text on every single request.
let warned = false;

const SETUP_HINT = `
────────────────────────────────────────────────────────────────────────
  ⚠️  DentaSync cannot reach PostgreSQL.

  The API is running, but every database-backed endpoint will return 503
  until Postgres is available. To set it up:

    1. Make sure PostgreSQL is running.
         Linux:  sudo systemctl start postgresql
         macOS:  brew services start postgresql

    2. Create the database and load schema + demo data:
         npm run seed          (from the repo root)

    3. Check server/.env — DATABASE_URL should look like:
         postgres://postgres:postgres@localhost:5432/dentasync

  Copy .env.example to server/.env if you haven't already.
────────────────────────────────────────────────────────────────────────`;

/** True for errors that mean "Postgres isn't reachable / isn't set up yet". */
const isConnectionError = (err) =>
  ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'EHOSTUNREACH'].includes(err?.code) ||
  // 3D000 = invalid_catalog_name (database does not exist)
  // 28P01 = invalid_password, 28000 = invalid_authorization_specification
  ['3D000', '28P01', '28000'].includes(err?.code) ||
  /timeout expired|Connection terminated/i.test(err?.message || '');

export const warnDatabaseUnavailable = (err) => {
  if (warned) return;
  warned = true;
  console.error(`[db] ${err.message}`);
  console.error(SETUP_HINT);
};

// An idle-client failure shouldn't take the process down with it.
pool.on('error', (err) => {
  if (isConnectionError(err)) warnDatabaseUnavailable(err);
  else console.error('[db] Unexpected error on idle client', err);
});

/**
 * Thin query helper. Always pass parameters as an array to avoid SQL injection.
 * Every tenant-scoped query MUST filter by clinic_id.
 *
 * Connection failures are re-thrown as a 503 so the error middleware returns a
 * clear "database unavailable" message instead of a raw 500 stack trace.
 */
export const query = async (text, params) => {
  try {
    return await pool.query(text, params);
  } catch (err) {
    if (isConnectionError(err)) {
      warnDatabaseUnavailable(err);
      const wrapped = new Error(
        'Database unavailable. Run `npm run seed` from the repo root and make sure PostgreSQL is running.'
      );
      wrapped.status = 503;
      wrapped.cause = err;
      throw wrapped;
    }
    throw err;
  }
};

export const getClient = () => pool.connect();

/**
 * Probe the connection at boot so the operator sees the problem immediately,
 * rather than on the first failed request. Never throws — the server keeps
 * listening either way.
 */
export const checkConnection = async () => {
  try {
    const client = await pool.connect();
    try {
      const { rows } = await client.query('SELECT current_database() AS db');
      console.log(`[db] Connected to PostgreSQL database "${rows[0].db}".`);
      return true;
    } finally {
      client.release();
    }
  } catch (err) {
    warnDatabaseUnavailable(err);
    return false;
  }
};
