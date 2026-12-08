import { Readable } from 'node:stream';
import { S3Client } from '@aws-sdk/client-s3';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../tigris-client', () => ({
  createTigrisClient: vi.fn(),
}));

import { createTigrisClient } from '../tigris-client';
import { createBucket } from './create';

/** Every request gets this S3 error response. */
const respondWithS3Error = (status: number, code: string, message: string) => {
  const client = new S3Client({
    region: 'auto',
    endpoint: 'https://t3.storage.dev',
    credentials: { accessKeyId: 'key', secretAccessKey: 'secret' },
    maxAttempts: 1,
    requestHandler: {
      handle: async () => ({
        response: {
          statusCode: status,
          headers: { 'content-type': 'application/xml' },
          body: Readable.from([
            `<?xml version="1.0" encoding="UTF-8"?><Error><Code>${code}</Code><Message>${message}</Message></Error>`,
          ]),
        },
      }),
    } as never,
  });

  vi.mocked(createTigrisClient).mockReturnValue({ data: client });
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
