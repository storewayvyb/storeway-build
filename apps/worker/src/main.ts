import { createLogger } from '@storeway/logger';

const log = createLogger('worker');
log.info('worker started');

process.on('SIGTERM', () => {
  log.info('worker shutting down');
  process.exit(0);
});
