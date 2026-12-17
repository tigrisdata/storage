import { beforeEach, describe, expect, it, vi } from 'vitest';
import { s3ErrorClient } from '../../test/s3-error-client';

vi.mock('../tigris-client', () => ({
  createTigrisClient: vi.fn(),
}));

import { createTigrisClient } from '../tigris-client';
import { createBucket } from './create';

const respondWithS3Error = (status: number, code: string, message: string) => {
  vi.mocked(createTigrisClient).mockReturnValue({
    data: s3ErrorClient(status, code, message),
  });
};

beforeEach(() => {
  vi.mocked(createTigrisClient).mockReset();
});

describe('createBucket S3 errors', () => {
  const serverMessage = 'The requested bucket name is not available.';
  const createFork = () =>
    createBucket('my-fork', { sourceBucketName: 'parent' });

  it('keeps the message unchanged', async () => {
    respondWithS3Error(409, 'BucketAlreadyExists', serverMessage);

    const { error } = await createFork();

    expect(error?.message).toBe(`Unable to create bucket ${serverMessage}`);
    expect(error?.name).toBe('Error');
  });

  it("keeps the server's message on the cause", async () => {
    respondWithS3Error(409, 'BucketAlreadyExists', serverMessage);

    const { error } = await createFork();
    const cause = (error as Error & { cause?: unknown }).cause;

    expect(cause).toBeInstanceOf(Error);
    expect((cause as Error).message).toBe(serverMessage);
  });

  it('keeps the cause out of JSON and enumeration, like a built-in one', async () => {
    respondWithS3Error(403, 'AccessDenied', 'Access Denied.');

    const { error } = await createFork();

    expect(Object.keys(error as object)).toEqual([]);
    expect(JSON.stringify(error)).toBe('{}');
  });
});
