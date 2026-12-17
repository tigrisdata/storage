import type { ObjectLockMode, ObjectRetention } from '@tigrisdata/storage';
import { confirm, requireInteractive } from './interactive.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Parse a CLI lock mode (any case). Returns `undefined` for anything else. */
export function parseLockMode(value: string): ObjectLockMode | undefined {
  const upper = value.trim().toUpperCase();
  return upper === 'GOVERNANCE' || upper === 'COMPLIANCE' ? upper : undefined;
}

/** Parse a whole number of at least 1 and at most `max`. */
export function parsePositiveInt(
  value: string | number,
  max: number
): number | undefined {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : undefined;
}

/**
 * Build a retention from the CLI's mode and its date flags. Exactly one of
 * `until` (an ISO 8601 date or date-time) or `days` (from now) is needed.
 * Returns the retention, or the error to report.
 */
export function parseRetention(input: {
  mode: string | undefined;
  until: string | undefined;
  days: string | number | undefined;
  flags: { mode: string; until: string; days: string };
  now?: Date;
}): { retention: ObjectRetention } | { error: string } {
  const { flags } = input;

  if (input.mode === undefined) {
    return { error: `${flags.mode} is required` };
  }

  const mode = parseLockMode(input.mode);
  if (!mode) {
    return { error: `${flags.mode} must be governance or compliance` };
  }

  const hasUntil = input.until !== undefined;
  const hasDays = input.days !== undefined;

  if (hasUntil === hasDays) {
    return {
      error: `Pass exactly one of ${flags.until} or ${flags.days} with ${flags.mode}`,
    };
  }

  const now = input.now ?? new Date();
  let retainUntil: Date;

  if (hasDays) {
    const days = parsePositiveInt(input.days as string | number, 36_500);
    if (days === undefined) {
      return {
        error: `${flags.days} must be a whole number between 1 and 36500`,
      };
    }
    retainUntil = new Date(now.getTime() + days * DAY_MS);
  } else {
    retainUntil = new Date(input.until as string);
    if (Number.isNaN(retainUntil.getTime())) {
      return {
        error: `${flags.until} must be an ISO 8601 date (e.g. 2027-01-31 or 2027-01-31T12:00:00Z)`,
      };
    }
    if (retainUntil.getTime() <= now.getTime()) {
      return { error: `${flags.until} must be in the future` };
    }
  }

  return { retention: { mode, retainUntil } };
}

/**
 * Compliance retention cannot be shortened or removed by anyone, so ask before
 * setting it unless --yes was passed. Returns false when the user declines.
 */
export async function confirmCompliance(
  what: string,
  force: boolean
): Promise<boolean> {
  if (force) return true;
  requireInteractive('Use --yes to confirm a COMPLIANCE retention');
  return confirm(
    `${what} in COMPLIANCE mode. Nobody — not the bucket owner, an admin, or Tigris support — can shorten or remove it, and the locked data is billed until it ends. Continue?`
  );
}
