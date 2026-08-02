/**
 * Free the dev ports before `concurrently` starts.
 *
 * Runs automatically as npm's `predev` hook, so a crashed or orphaned server
 * from a previous session can't cause EADDRINUSE on the next `npm run dev`.
 * Also available on its own:  npm run ports:free
 *
 * Never fails the build — a port that's already free (or that we lack
 * permission to touch) is reported and skipped.
 */
import kill from 'kill-port';
import net from 'node:net';

const ports = process.argv.slice(2).map(Number).filter(Boolean);

/** Resolves true when something is currently accepting connections on `port`. */
const inUse = (port) =>
  new Promise((resolve) => {
    // Guarantee the promise settles exactly once, even if events race.
    let done = false;
    const settle = (value) => {
      if (done) return;
      done = true;
      socket.destroy();
      resolve(value);
    };
    const socket = net
      .connect({ port, host: '127.0.0.1' })
      .setTimeout(400)
      .once('connect', () => settle(true))
      .once('timeout', () => settle(false))
      .once('error', () => settle(false));
  });

(async () => {
  for (const port of ports) {
    if (!(await inUse(port))) {
      console.log(`[ports] ${port} already free.`);
      continue;
    }
    try {
      await kill(port, 'tcp');
      console.log(`[ports] Freed ${port}.`);
    } catch (err) {
      console.warn(`[ports] Could not free ${port}: ${err.message}`);
    }
  }
})().catch((err) => {
  // Never block `npm run dev` — report and exit clean.
  console.warn(`[ports] Skipped port cleanup: ${err.message}`);
});
