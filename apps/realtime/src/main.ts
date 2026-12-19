import { createLogger } from '@storeway/logger';

const log = createLogger('realtime');
log.info('realtime started');

process.on('SIGTERM', () => {
  log.info('realtime shutting down');
  process.exit(0);
});
