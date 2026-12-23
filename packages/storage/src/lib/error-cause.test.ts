import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./tigris-client', () => ({ createTigrisClient: vi.fn() }));

import { s3ErrorClient } from '../test/s3-error-client';

// The setup file already loaded `list` and `remove` with the real client.
vi.resetModules();
const storage = await import('../server');
const { createTigrisClient } = await import('./tigris-client');

type Call = [string, () => Promise<{ error?: Error }>, string];

const config = {
  sessionToken: 'tok',
  organizationId: 'org',
  bucket: 'b',
  endpoint: 'http://127.0.0.1:1',
};
const fetchMock = vi.fn<typeof fetch>();

const causeOf = (error?: Error) => (error as Error & { cause?: unknown }).cause;

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.mocked(createTigrisClient).mockReturnValue({
    data: s3ErrorClient(403, 'AccessDenied', 'not yours'),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const httpCalls: Call[] = [
  [
    'listBuckets',
    () => storage.listBuckets({ config }),
    'Unable to list buckets not yours',
  ],
  [
    'listForks',
    () => storage.listForks('b', { config }),
    'Unable to list buckets not yours',
  ],
  ['getStats', () => storage.getStats({ config }), 'not yours'],
  ['getBucketInfo', () => storage.getBucketInfo('b', { config }), 'not yours'],
  [
    'updateBucket',
    () => storage.updateBucket('b', { access: 'public', config }),
    'not yours',
  ],
  [
    'setBucketTtl',
    () => storage.setBucketTtl('b', { ttlConfig: { days: 1 }, config }),
    'not yours',
  ],
  ['restoreBucket', () => storage.restoreBucket('b', { config }), 'not yours'],
  ['copy', () => storage.copy('a', 'c', { config }), 'not yours'],
  [
    'getPresignedUrl',
    () =>
      storage.getPresignedUrl('a', {
        operation: 'get',
        config: { ...config, accessKeyId: 'key', secretAccessKey: 'secret' },
      }),
    'not yours',
  ],
  ['bundle', () => storage.bundle(['a'], { config }), 'not yours'],
];

const s3Calls: Call[] = [
  [
    'createBucket',
    () => storage.createBucket('b', { config }),
    'Unable to create bucket not yours',
  ],
  [
    'removeBucket',
    () => storage.removeBucket('b', { config }),
    'Unable to remove bucket not yours',
  ],
  ['list', () => storage.list({ config }), 'Unable to list objects not yours'],
  [
    'listBucketSnapshots',
    () => storage.listBucketSnapshots('b', { config }),
    'Unable to list bucket snapshots not yours',
  ],
  [
    'createBucketSnapshot',
    () => storage.createBucketSnapshot('b', { config }),
    'Unable to create bucket snapshot not yours',
  ],
  [
    'deleteBucketSnapshot',
    () => storage.deleteBucketSnapshot('b', '1', { config }),
    'Unable to delete bucket snapshot not yours',
  ],
  [
    'get',
    () => storage.get('a', 'string', { config }),
    'Access denied. Please check your credentials.',
  ],
  [
    'remove',
    () => storage.remove('a', { config }),
    'Access denied. Please check your credentials.',
  ],
  [
    'remove a version',
    () => storage.remove('a', { versionId: '1', config }),
    "Access denied (not yours). Check the caller's permissions, and whether Object Lock (a retention or legal hold) protects this version.",
  ],
  [
    'listVersions',
    () => storage.listVersions({ config }),
    'Access denied. Please check your credentials.',
  ],
  [
    'getBucketObjectLock',
    () => storage.getBucketObjectLock('b', { config }),
    'Access denied. Please check your credentials.',
  ],
  [
    'initMultipartUpload',
    () => storage.initMultipartUpload('a', { config }),
    'Unable to initialize multipart upload: not yours',
  ],
  [
    'completeMultipartUpload',
    () => storage.completeMultipartUpload('a', 'u', [{ 1: 'e' }], { config }),
    'Unable to complete multipart upload',
  ],
];

describe('a refused request through the Tigris HTTP client', () => {
  it.each(httpCalls)(
    '%s keeps the answer as the cause',
    async (_name, call, message) => {
      const body =
        '<Error><Code>AccessDenied</Code><Message>not yours</Message></Error>';
      fetchMock.mockImplementation(
        async () => new Response(body, { status: 403, statusText: 'Forbidden' })
      );

      const { error } = await call();

      expect(error?.message).toBe(message);
      expect(error?.name).toBe('Error');
      expect(causeOf(error)).toMatchObject({
        name: 'AccessDenied',
        message: 'not yours',
        $metadata: { httpStatusCode: 403 },
        body,
      });
    }
  );
});

describe('a refused request through the AWS SDK', () => {
  it.each(s3Calls)(
    '%s keeps the AWS SDK error as the cause',
    async (_name, call, message) => {
      const { error } = await call();

      expect(error?.message).toBe(message);
      expect(error?.name).toBe('Error');
      expect(causeOf(error)).toMatchObject({
        name: 'AccessDenied',
        message: 'not yours',
        $metadata: { httpStatusCode: 403 },
      });
    }
  );

  it('head keeps the status, since a HEAD reply has no body', async () => {
    const { error } = await storage.head('a', { config });

    expect(error?.message).toBe(
      'An error occurred while getting metadata of the object'
    );
    expect(causeOf(error)).toMatchObject({
      $metadata: { httpStatusCode: 403 },
    });
  });

  it('a create-only write that lost keeps the 412 as the cause', async () => {
    vi.mocked(createTigrisClient).mockReturnValue({
      data: s3ErrorClient(412, 'PreconditionFailed', 'exists'),
    });
    const options = { allowOverwrite: false, config };

    const results = await Promise.all([
      storage.put('a', 'x', options),
      storage.completeMultipartUpload('a', 'u', [{ 1: 'e' }], options),
    ]);

    for (const { error } of results) {
      expect(error?.message).toBe('File already exists');
      expect(causeOf(error)).toMatchObject({
        name: 'PreconditionFailed',
        $metadata: { httpStatusCode: 412 },
      });
    }
  });

  it('enableBucketObjectLock explains the state and keeps the cause', async () => {
    vi.mocked(createTigrisClient)
      .mockReturnValueOnce({
        data: s3ErrorClient(
          404,
          'ObjectLockConfigurationNotFoundError',
          'no lock'
        ),
      })
      .mockReturnValueOnce({
        data: s3ErrorClient(409, 'InvalidBucketState', 'no snapshots'),
      });

    const { error } = await storage.enableBucketObjectLock('b', { config });

    expect(error?.message).toContain(
      'Unable to enable Object Lock (no snapshots).'
    );
    expect(causeOf(error)).toMatchObject({ name: 'InvalidBucketState' });
  });
});
