export interface JobDef { name: string; path: string; everyMs: number }

/** Calls the API's internal job routes. All are safe to run on several instances at once. */
export const JOBS: JobDef[] = [
  { name: 'expire-orders', path: '/internal/jobs/orders-expire', everyMs: 60_000 },
  { name: 'release-stock', path: '/internal/jobs/inventory-release', everyMs: 60_000 },
  { name: 'recheck-domains', path: '/internal/jobs/domains-recheck', everyMs: 15 * 60_000 },
];

export interface Log { info(msg: string): void; error(msg: string): void }

/** Wraps a task so a slow run is never overlapped by the next tick and a failure never stops the schedule. */
export function guarded(name: string, run: () => Promise<unknown>, log: Log): () => Promise<void> {
  let running = false;
  return async () => {
    if (running) {
      log.info(`${name}: previous run still going, skipping`);
      return;
    }
    running = true;
    try {
      const result = await run();
      log.info(`${name}: ${JSON.stringify(result)}`);
    } catch (e) {
      log.error(`${name} failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      running = false;
    }
  };
}
