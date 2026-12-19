import { ForbiddenException } from '@nestjs/common';
import { getInternalKey, keysMatch } from './internal';

/** Guards the internal routes used by the storefront, the edge server and the scheduler. */
export function assertInternalKey(given: string | undefined): void {
  if (!keysMatch(given, getInternalKey())) throw new ForbiddenException();
}
