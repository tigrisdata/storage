import type { ObjectLockMode, ObjectRetention } from '@tigrisdata/storage';
import { confirm, requireInteractive } from './interactive.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Parse a CLI lock mode (any case). Returns `undefined` for anything else. */
export function parseLockMode(value: string): ObjectLockMode | undefined {
  const upper = value.trim().toUpperCase();
  return upper === 'GOVERNANCE' || upper === 'COMPLIANCE' ? upper : undefined;
}

/**
 * Parse a whole number of at least 1 and at most `max`. Anything that is not a
 * number or a string of digits fails. A bare `[value]` flag such as `--days`
 * arrives as `true`, and `Number(true)` would otherwise read as 1.
 */
export function parsePositiveInt(
  value: unknown,
  max: number
): number | undefined {
  let n: number;
  if (typeof value === 'number') {
    n = value;
  } else if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    n = Number(value.trim());
  } else {
    return undefined;
  }
  return Number.isInteger(n) && n >= 1 && n <= max ? n : undefined;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Parse a strict ISO 8601 date (`2027-01-31`, read as midnight UTC) or a date
 * and time with `Z` or an offset (`2027-01-31T12:00:00Z`). Anything else, or a
 * day that does not exist such as `2027-02-30`, gives `undefined`. `new Date`
 * alone would accept other formats and roll impossible days into the next
 * month.
 */
export function parseIsoDate(value: string): Date | undefined {
  const input = value.trim();
  const match = ISO_DATE.exec(input) ?? ISO_DATE_TIME.exec(input);
  if (!match) return undefined;

  const [, year, month, day, hour = '0', minute = '0', second = '0'] = match;
  const y = Number(year);
  const mo = Number(month);
  const d = Number(day);

  // Date.UTC rolls an out-of-range day into the next month; reading the parts
  // back catches it.
  const calendar = new Date(Date.UTC(y, mo - 1, d));
  if (
    calendar.getUTCFullYear() !== y ||
    calendar.getUTCMonth() !== mo - 1 ||
    calendar.getUTCDate() !== d ||
    Number(hour) > 23 ||
    Number(minute) > 59 ||
    Number(second) > 59
  ) {
    return undefined;
  }

  const date = new Date(ISO_DATE.test(input) ? `${input}T00:00:00Z` : input);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * Build a retention from the CLI's mode and its date flags. Exactly one of
 * `until` (an ISO 8601 date or date-time) or `days` (from now) is needed.
 * Returns the retention, or the error to report.
 */
export function parseRetention(input: {
  mode: string | undefined;
  until: unknown;
  days: unknown;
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
    const days = parsePositiveInt(input.days, 36_500);
    if (days === undefined) {
      return {
        error: `${flags.days} must be a whole number between 1 and 36500`,
      };
    }
    retainUntil = new Date(now.getTime() + days * DAY_MS);
  } else {
    const parsed =
      typeof input.until === 'string' ? parseIsoDate(input.until) : undefined;
    if (!parsed) {
      return {
        error: `${flags.until} must be an ISO 8601 date (e.g. 2027-01-31, read as midnight UTC, or 2027-01-31T12:00:00Z)`,
      };
    }
    retainUntil = parsed;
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
