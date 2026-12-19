import { createLogger } from '@storeway/logger';
import { JOBS, guarded } from '@storeway/queue';

const log = createLogger('scheduler');
const api = (process.env.API_INTERNAL_URL ?? 'http://localhost:4000/v1').replace(/\/+$/, '');
const key = process.env.INTERNAL_API_KEY;
if (!key || key.length < 32) throw new Error('INTERNAL_API_KEY must be set (32+ characters)');

async function call(path: string): Promise<unknown> {
  const res = await fetch(`${api}${path}`, { method: 'POST', headers: { 'x-internal-key': key! }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const timers = JOBS.map((job) => {
  const tick = guarded(job.name, () => call(job.path), { info: (m) => log.info(m), error: (m) => log.error(m) });
  void tick();
  return setInterval(() => void tick(), job.everyMs);
});

log.info(`scheduler started with ${JOBS.length} jobs`);

process.on('SIGTERM', () => {
  timers.forEach(clearInterval);
  log.info('scheduler shutting down');
  process.exit(0);
});
