import { ErrorCodes, KimiError } from '../errors';

export const MANAGER_SESSION_ID = 'nori-manager';

export function assertMutableTaskSession(sessionId: string): void {
  if (sessionId === MANAGER_SESSION_ID) {
    throw new KimiError(ErrorCodes.SESSION_STATE_INVALID, 'The permanent manager conversation cannot be renamed, deleted, archived, forked or mounted.');
  }
}
