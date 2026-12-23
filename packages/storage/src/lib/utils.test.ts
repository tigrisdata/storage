import { describe, expect, it } from 'vitest';
import { toOperationError } from './utils';

describe('toOperationError', () => {
  it('prefixes the original message and keeps the original as the cause', () => {
    const original = new Error('Source bucket does not exist.');

    const error = toOperationError('Unable to create bucket', original);

    expect(error.message).toBe(
      'Unable to create bucket Source bucket does not exist.'
    );
    expect(error.name).toBe('Error');
    expect((error as Error & { cause?: unknown }).cause).toBe(original);
  });

  it('uses only the context when the message is empty', () => {
    expect(
      toOperationError('Unable to create bucket', new Error('')).message
    ).toBe('Unable to create bucket');
  });

  it.each([
    ['a string', 'boom'],
    ['undefined', undefined],
    ['an object', { message: 'not an Error' }],
  ])('uses only the context when the thrown value is %s', (_label, value) => {
    const error = toOperationError('Unable to create bucket', value);

    expect(error.message).toBe('Unable to create bucket');
    expect((error as Error & { cause?: unknown }).cause).toBe(value);
  });
});
