import { describe, expect, it } from 'vitest';
import {
  parseIsoDate,
  parseLockMode,
  parsePositiveInt,
  parseRetention,
} from '../../src/utils/object-lock.js';

const flags = { mode: '--mode', until: '--until', days: '--days' };
const now = new Date('2026-01-01T00:00:00Z');

describe('parseLockMode', () => {
  it.each([
    ['governance', 'GOVERNANCE'],
    ['COMPLIANCE', 'COMPLIANCE'],
    [' Compliance ', 'COMPLIANCE'],
  ])('parses %s', (input, expected) => {
    expect(parseLockMode(input)).toBe(expected);
  });

  it('rejects anything else', () => {
    expect(parseLockMode('none')).toBeUndefined();
  });
});

describe('parsePositiveInt', () => {
  it.each(['0', '-1', '1.5', 'abc', '101', '', '1e2', ' '])(
    'rejects %j',
    (value) => {
      expect(parsePositiveInt(value, 100)).toBeUndefined();
    }
  );

  // A bare `--days` / `--years` flag arrives as `true`; Number(true) is 1.
  it.each([true, false, null, undefined])('rejects %s', (value) => {
    expect(parsePositiveInt(value, 100)).toBeUndefined();
  });

  it('accepts the bounds', () => {
    expect(parsePositiveInt('1', 100)).toBe(1);
    expect(parsePositiveInt(100, 100)).toBe(100);
  });
});

describe('parseIsoDate', () => {
  it.each([
    ['2027-01-31', '2027-01-31T00:00:00.000Z'],
    ['2028-02-29', '2028-02-29T00:00:00.000Z'],
    ['2027-01-31T12:30:00Z', '2027-01-31T12:30:00.000Z'],
    ['2027-01-31T12:30Z', '2027-01-31T12:30:00.000Z'],
    ['2027-01-31T12:30:00.250Z', '2027-01-31T12:30:00.250Z'],
    ['2027-01-31T12:30:00+02:00', '2027-01-31T10:30:00.000Z'],
  ])('parses %s', (input, iso) => {
    expect(parseIsoDate(input)?.toISOString()).toBe(iso);
  });

  it.each([
    '2027-02-30',
    '2027-02-29',
    '2027-13-01',
    '2027-04-31',
    '01/02/2030',
    '2030-1-5',
    'March 3 2030',
    '2027-01-31T12:00:00',
    '2027-01-31T24:00:00Z',
    '2027-01-31T12:60:00Z',
    '',
  ])('rejects %j', (input) => {
    expect(parseIsoDate(input)).toBeUndefined();
  });
});

describe('parseRetention', () => {
  it('builds a date from days', () => {
    const result = parseRetention({
      mode: 'governance',
      until: undefined,
      days: '30',
      flags,
      now,
    });
    expect(result).toEqual({
      retention: {
        mode: 'GOVERNANCE',
        retainUntil: new Date('2026-01-31T00:00:00Z'),
      },
    });
  });

  it('parses an ISO date', () => {
    const result = parseRetention({
      mode: 'compliance',
      until: '2027-06-01',
      days: undefined,
      flags,
      now,
    });
    expect(result).toEqual({
      retention: {
        mode: 'COMPLIANCE',
        retainUntil: new Date('2027-06-01T00:00:00Z'),
      },
    });
  });

  it.each([
    [{ mode: undefined, until: '2027-01-01' }, '--mode is required'],
    [{ mode: 'legal', until: '2027-01-01' }, '--mode must be'],
    [{ mode: 'governance' }, 'exactly one of --until or --days'],
    [
      { mode: 'governance', until: '2027-01-01', days: '1' },
      'exactly one of --until or --days',
    ],
    [{ mode: 'governance', until: 'tomorrow' }, 'ISO 8601'],
    [{ mode: 'governance', until: '2030-02-30' }, 'ISO 8601'],
    [{ mode: 'governance', until: true }, 'ISO 8601'],
    [{ mode: 'governance', days: true }, 'whole number'],
    [{ mode: 'governance', until: '2025-01-01' }, 'in the future'],
    [{ mode: 'governance', days: '0' }, 'whole number'],
  ])('rejects %o', (input, message) => {
    const result = parseRetention({
      until: undefined,
      days: undefined,
      ...input,
      flags,
      now,
    });
    expect('error' in result && result.error).toContain(message);
  });
});
