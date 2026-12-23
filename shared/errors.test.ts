import { describe, expect, it } from 'vitest';
import {
  checkSuccess,
  replyError,
  rootCause,
  TigrisHttpError,
  withCause,
} from './errors';

type WithCause = Error & { cause?: unknown };

describe('withCause', () => {
  it('attaches the cause without changing the message or listing it', () => {
    const cause = new Error('why');
    const error = withCause(new Error('what'), cause) as WithCause;

    expect(error.message).toBe('what');
    expect(error.name).toBe('Error');
    expect(error.cause).toBe(cause);
    expect(Object.keys(error)).toEqual([]);
  });
});

describe('TigrisHttpError', () => {
  it('has the shape of an AWS SDK error, plus the body', () => {
    const error = new TigrisHttpError('denied', {
      status: 403,
      body: '{"Code":"AccessDenied"}',
      code: 'AccessDenied',
    });

    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({
      name: 'AccessDenied',
      message: 'denied',
      $metadata: { httpStatusCode: 403 },
      body: '{"Code":"AccessDenied"}',
    });
  });

  it.each([undefined, ''])('is named Error when the code is %j', (code) => {
    const error = new TigrisHttpError('denied', {
      status: 403,
      body: '',
      code,
    });
    expect(error.name).toBe('Error');
  });
});

describe('rootCause', () => {
  it("returns the server's answer behind a wrapped error", () => {
    const answer = new TigrisHttpError('denied', { status: 403, body: '' });
    const wrapped = withCause(new Error('denied'), answer);

    expect(rootCause(wrapped)).toBe(answer);
    expect(rootCause(withCause(new Error('again'), rootCause(wrapped)))).toBe(
      answer
    );
  });

  it('keeps an error whose cause is not a server answer', () => {
    const error = withCause(
      new TypeError('fetch failed'),
      new Error('refused')
    );
    expect(rootCause(error)).toBe(error);
  });

  it.each([
    ['a string', 'boom'],
    ['undefined', undefined],
    ['null', null],
  ])('returns %s as is', (_label, value) => {
    expect(rootCause(value)).toBe(value);
  });
});

describe('replyError', () => {
  it("uses the reply's message and keeps the status and body", () => {
    const data = { status: 'error', message: 'not allowed' };
    const error = replyError({ status: 200, data }, 'Failed') as WithCause;

    expect(error.message).toBe('not allowed');
    expect(error.cause).toMatchObject({
      message: 'not allowed',
      $metadata: { httpStatusCode: 200 },
      body: JSON.stringify(data),
    });
  });

  it('falls back when the reply has no message', () => {
    const error = replyError(
      { status: 200, data: { status: 'error' } },
      'Failed'
    );
    expect(error.message).toBe('Failed');
  });

  it('copes with a reply that is text or missing', () => {
    const text = replyError({ status: 200, data: 'hello' as never }, 'Failed');
    const none = replyError({ status: 204 }, 'Failed');

    expect(text.message).toBe('Failed');
    expect((text as WithCause).cause).toMatchObject({ body: 'hello' });
    expect(none.message).toBe('Failed');
    expect((none as WithCause).cause).toMatchObject({ body: '{}' });
  });
});

describe('checkSuccess', () => {
  it('passes only a reply that says success', () => {
    expect(
      checkSuccess({ status: 200, data: { status: 'success' } }, 'Failed')
    ).toBeUndefined();
  });

  it.each([
    ['an error status', { status: 'error' }],
    ['another status', { status: 'pending' }],
    ['no status', {}],
    ['no reply', undefined],
  ])('fails for %s', (_label, data) => {
    expect(checkSuccess({ status: 200, data }, 'Failed')?.message).toBe(
      'Failed'
    );
  });
});
