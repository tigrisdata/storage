import { describe, expect, it } from 'vitest';
import { withCause } from './errors';
import { encodeObjectKey, executeWithConcurrency, handleError } from './utils';

describe('executeWithConcurrency', () => {
  it('should execute all tasks and return results in order', async () => {
    const tasks = [
      () => Promise.resolve(1),
      () => Promise.resolve(2),
      () => Promise.resolve(3),
    ];

    const results = await executeWithConcurrency(tasks, 2);

    expect(results).toEqual([1, 2, 3]);
  });

  it('should return empty array for empty tasks', async () => {
    const results = await executeWithConcurrency([], 4);

    expect(results).toEqual([]);
  });

  it('should respect concurrency limit', async () => {
    let activeCount = 0;
    let maxConcurrent = 0;

    const createTask = (value: number) => async () => {
      activeCount++;
      maxConcurrent = Math.max(maxConcurrent, activeCount);
      await new Promise((resolve) => setTimeout(resolve, 10));
      activeCount--;
      return value;
    };

    const tasks = [1, 2, 3, 4, 5, 6].map(createTask);

    const results = await executeWithConcurrency(tasks, 2);

    expect(results).toEqual([1, 2, 3, 4, 5, 6]);
    expect(maxConcurrent).toBeLessThanOrEqual(2);
  });

  it('should handle concurrency greater than task count', async () => {
    const tasks = [() => Promise.resolve('a'), () => Promise.resolve('b')];

    const results = await executeWithConcurrency(tasks, 10);

    expect(results).toEqual(['a', 'b']);
  });

  it('should default to 1 when concurrency is 0', async () => {
    let activeCount = 0;
    let maxConcurrent = 0;

    const createTask = (value: number) => async () => {
      activeCount++;
      maxConcurrent = Math.max(maxConcurrent, activeCount);
      await new Promise((resolve) => setTimeout(resolve, 5));
      activeCount--;
      return value;
    };

    const tasks = [1, 2, 3].map(createTask);

    const results = await executeWithConcurrency(tasks, 0);

    expect(results).toEqual([1, 2, 3]);
    expect(maxConcurrent).toBe(1);
  });

  it('should default to 1 when concurrency is negative', async () => {
    let activeCount = 0;
    let maxConcurrent = 0;

    const createTask = (value: number) => async () => {
      activeCount++;
      maxConcurrent = Math.max(maxConcurrent, activeCount);
      await new Promise((resolve) => setTimeout(resolve, 5));
      activeCount--;
      return value;
    };

    const tasks = [1, 2, 3].map(createTask);

    const results = await executeWithConcurrency(tasks, -5);

    expect(results).toEqual([1, 2, 3]);
    expect(maxConcurrent).toBe(1);
  });

  it('should floor decimal concurrency values', async () => {
    let activeCount = 0;
    let maxConcurrent = 0;

    const createTask = (value: number) => async () => {
      activeCount++;
      maxConcurrent = Math.max(maxConcurrent, activeCount);
      await new Promise((resolve) => setTimeout(resolve, 10));
      activeCount--;
      return value;
    };

    const tasks = [1, 2, 3, 4, 5].map(createTask);

    const results = await executeWithConcurrency(tasks, 2.9);

    expect(results).toEqual([1, 2, 3, 4, 5]);
    expect(maxConcurrent).toBeLessThanOrEqual(2);
  });

  it('should propagate task errors', async () => {
    const tasks = [
      () => Promise.resolve(1),
      () => Promise.reject(new Error('Task failed')),
      () => Promise.resolve(3),
    ];

    await expect(executeWithConcurrency(tasks, 1)).rejects.toThrow(
      'Task failed'
    );
  });

  it('should execute tasks sequentially when concurrency is 1', async () => {
    const executionOrder: number[] = [];

    const createTask = (value: number) => async () => {
      executionOrder.push(value);
      await new Promise((resolve) => setTimeout(resolve, 5));
      return value;
    };

    const tasks = [1, 2, 3].map(createTask);

    await executeWithConcurrency(tasks, 1);

    expect(executionOrder).toEqual([1, 2, 3]);
  });
});

describe('encodeObjectKey', () => {
  it('encodes a flat key with no slashes', () => {
    expect(encodeObjectKey('file.txt')).toBe('file.txt');
  });

  it('preserves slashes as path separators', () => {
    // Regression: a plain `encodeURIComponent` turns `/` into `%2F`,
    // which the SigV4 signer then double-encodes to `%252F` during
    // canonical-request construction, producing SignatureDoesNotMatch.
    expect(encodeObjectKey('folder/file.txt')).toBe('folder/file.txt');
    expect(encodeObjectKey('a/b/c/d.txt')).toBe('a/b/c/d.txt');
  });

  it('encodes special characters within segments', () => {
    expect(encodeObjectKey('folder/my file.txt')).toBe('folder/my%20file.txt');
    expect(encodeObjectKey('folder/?weird=name.txt')).toBe(
      'folder/%3Fweird%3Dname.txt'
    );
  });

  it("encodes sub-delims !'()* that encodeURIComponent leaves alone", () => {
    // Regression: AWS's SigV4 canonical URI encodes every byte outside
    // A-Za-z0-9-._~, including these sub-delims. `encodeURIComponent`
    // does not, so leaving them literal in the wire path causes the
    // server's recomputed canonical to diverge → SignatureDoesNotMatch.
    expect(encodeObjectKey('photos/holiday (2024).jpg')).toBe(
      'photos/holiday%20%282024%29.jpg'
    );
    expect(encodeObjectKey("it's a *test! file.txt")).toBe(
      'it%27s%20a%20%2Atest%21%20file.txt'
    );
  });

  it('encodes multi-byte UTF-8 sequences', () => {
    expect(encodeObjectKey('photos/holiday ☀️.jpg')).toBe(
      'photos/holiday%20%E2%98%80%EF%B8%8F.jpg'
    );
  });

  it('preserves trailing slash (folder markers)', () => {
    expect(encodeObjectKey('folder/')).toBe('folder/');
  });

  it('handles empty input', () => {
    expect(encodeObjectKey('')).toBe('');
  });
});

describe('handleError', () => {
  const awsError = (code: string, message: string) =>
    Object.assign(new Error(message), {
      name: code,
      Code: code,
      $metadata: { httpStatusCode: 403 },
    });

  it.each([
    ['AccessDenied', 'why', 'Access denied. Please check your credentials.'],
    ['NoSuchKey', 'why', 'File not found in Tigris Storage'],
    ['Other', 'why', 'why'],
    ['Other', '', 'Unexpected error while processing request'],
  ])(
    'keeps the message for %s (%j) and adds the cause',
    (code, message, expected) => {
      const original = awsError(code, message);
      const { error } = handleError(original);

      expect(error.message).toBe(expected);
      expect((error as Error & { cause?: unknown }).cause).toBe(original);
    }
  );

  it("keeps the server's answer when the error already wraps one", () => {
    const answer = awsError('AccessDenied', 'why');
    const { error } = handleError(withCause(new Error('Forbidden'), answer));

    expect(error.message).toBe('Forbidden');
    expect((error as Error & { cause?: unknown }).cause).toBe(answer);
  });
});
