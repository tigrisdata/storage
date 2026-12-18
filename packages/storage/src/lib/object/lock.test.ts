import { Readable } from 'node:stream';
import { S3Client } from '@aws-sdk/client-s3';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type SentRequest = {
  method: string;
  path: string;
  query: Record<string, unknown>;
  headers: Record<string, string>;
  body?: string;
};

let sent: SentRequest[];
let respond: (req: SentRequest) => {
  statusCode: number;
  headers?: Record<string, string>;
  body?: string;
};

// A real S3Client with an in-memory transport, so the tests see what the SDK
// actually serializes.
const client = new S3Client({
  region: 'auto',
  endpoint: 'https://t3.example',
  forcePathStyle: true,
  credentials: { accessKeyId: 'AKIA', secretAccessKey: 'secret' },
  maxAttempts: 1,
  requestHandler: {
    handle: async (request: SentRequest & { body?: unknown }) => {
      const req: SentRequest = {
        method: request.method,
        path: request.path,
        query: request.query,
        headers: request.headers,
        body: typeof request.body === 'string' ? request.body : undefined,
      };
      sent.push(req);
      const { statusCode, headers = {}, body = '' } = respond(req);
      return {
        response: { statusCode, headers, body: Readable.from([body]) },
      };
    },
  } as never,
});

vi.mock('../tigris-client', () => ({
  createTigrisClient: () => ({ data: client }),
}));

const storageRequest = vi.fn();
vi.mock('../http-client', () => ({
  createStorageClient: () => ({ data: { request: storageRequest } }),
}));

// The integration setup file imports `remove` (and through it `./lock`) with
// the real client before these mocks exist, so load everything fresh.
vi.resetModules();
const { createBucket } = await import('../bucket/create');
const {
  enableBucketObjectLock,
  getBucketObjectLock,
  setBucketDefaultRetention,
} = await import('../bucket/object-lock');
const { copy } = await import('./copy');
const { head } = await import('./head');
const {
  getObjectLegalHold,
  getObjectRetention,
  setObjectLegalHold,
  setObjectRetention,
  validateRetention,
} = await import('./lock');
const { put } = await import('./put');
const { remove } = await import('./remove');

const config = { bucket: 'my-bucket' };
const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
const ok = () => ({ statusCode: 200 });

const errorBody = (code: string, message = code) => ({
  statusCode: code === 'AccessDenied' ? 403 : 404,
  body: `<Error><Code>${code}</Code><Message>${message}</Message></Error>`,
});

const hasChecksum = (headers: Record<string, string>) =>
  Object.keys(headers).some(
    (h) => h === 'content-md5' || h.startsWith('x-amz-checksum-')
  );

beforeEach(() => {
  sent = [];
  respond = ok;
  storageRequest.mockReset();
  storageRequest.mockResolvedValue({ data: {} });
});

describe('validateRetention', () => {
  it('accepts a future date in a known mode', () => {
    expect(
      validateRetention({ mode: 'GOVERNANCE', retainUntil: future })
    ).toBeUndefined();
  });

  it('rejects a past date', () => {
    expect(
      validateRetention({ mode: 'COMPLIANCE', retainUntil: new Date(0) })
    ).toMatch(/future/);
  });

  it('rejects an unknown mode', () => {
    expect(
      validateRetention({ mode: 'LEGAL' as never, retainUntil: future })
    ).toMatch(/mode/);
  });

  it('rejects an invalid date', () => {
    expect(
      validateRetention({ mode: 'GOVERNANCE', retainUntil: new Date('nope') })
    ).toMatch(/valid Date/);
  });
});

describe('put with a lock', () => {
  it('sends the lock headers and returns the version id', async () => {
    respond = () => ({
      statusCode: 200,
      headers: { etag: '"e"', 'x-amz-version-id': 'v1' },
    });

    const { data, error } = await put('a.txt', 'hi', {
      config,
      retention: { mode: 'GOVERNANCE', retainUntil: future },
      legalHold: true,
    });

    expect(error).toBeUndefined();
    expect(data?.versionId).toBe('v1');
    const upload = sent.find((r) => r.method === 'PUT');
    expect(upload?.headers['x-amz-object-lock-mode']).toBe('GOVERNANCE');
    expect(
      new Date(
        upload?.headers['x-amz-object-lock-retain-until-date'] ?? ''
      ).getTime()
    ).toBe(future.getTime());
    expect(upload?.headers['x-amz-object-lock-legal-hold']).toBe('ON');
  });

  it('puts the lock on CreateMultipartUpload for a multipart write', async () => {
    respond = (req) => {
      if (req.method === 'POST' && 'uploads' in req.query) {
        return {
          statusCode: 200,
          body: '<InitiateMultipartUploadResult><UploadId>up-1</UploadId></InitiateMultipartUploadResult>',
        };
      }
      if (req.method === 'POST' && 'uploadId' in req.query) {
        return {
          statusCode: 200,
          body: '<CompleteMultipartUploadResult><ETag>"done"</ETag></CompleteMultipartUploadResult>',
        };
      }
      return { statusCode: 200, headers: { etag: '"part"' } };
    };

    const { error } = await put('big.bin', Buffer.alloc(6 * 1024 * 1024), {
      config,
      multipart: true,
      retention: { mode: 'COMPLIANCE', retainUntil: future },
    });

    expect(error).toBeUndefined();
    const create = sent.find(
      (r) => r.method === 'POST' && 'uploads' in r.query
    );
    expect(create?.headers['x-amz-object-lock-mode']).toBe('COMPLIANCE');
    expect(
      create?.headers['x-amz-object-lock-retain-until-date']
    ).toBeDefined();
  });

  it('rejects a past retention before uploading', async () => {
    const { error } = await put('a.txt', 'hi', {
      config,
      retention: { mode: 'GOVERNANCE', retainUntil: new Date(0) },
    });

    expect(error?.message).toMatch(/future/);
    expect(sent).toHaveLength(0);
  });

  it('sends no lock headers by default', async () => {
    await put('a.txt', 'hi', { config });
    const upload = sent.find((r) => r.method === 'PUT');
    expect(
      Object.keys(upload?.headers ?? {}).filter((h) =>
        h.startsWith('x-amz-object-lock')
      )
    ).toEqual([]);
  });
});

describe('setObjectRetention', () => {
  it('sends the retention body with a checksum', async () => {
    const { data, error } = await setObjectRetention(
      'a.txt',
      { mode: 'GOVERNANCE', retainUntil: future },
      { config, versionId: 'v1' }
    );

    expect(error).toBeUndefined();
    expect(data).toEqual({
      path: 'a.txt',
      versionId: 'v1',
      retention: { mode: 'GOVERNANCE', retainUntil: future },
    });
    const [req] = sent;
    expect(req.method).toBe('PUT');
    expect('retention' in req.query).toBe(true);
    expect(req.query.versionId).toBe('v1');
    expect(req.body).toContain('<Mode>GOVERNANCE</Mode>');
    expect(req.body).toContain('<RetainUntilDate>');
    expect(hasChecksum(req.headers)).toBe(true);
    expect(req.headers['x-amz-bypass-governance-retention']).toBeUndefined();
  });

  it('sends the bypass header when asked', async () => {
    await setObjectRetention(
      'a.txt',
      { mode: 'GOVERNANCE', retainUntil: future },
      { config, bypassGovernance: true }
    );
    expect(sent[0].headers['x-amz-bypass-governance-retention']).toBe('true');
  });

  it('keeps the gateway reason on AccessDenied', async () => {
    respond = () => errorBody('AccessDenied', 'retention is locked');
    const { error } = await setObjectRetention(
      'a.txt',
      { mode: 'GOVERNANCE', retainUntil: future },
      { config }
    );
    expect(error?.message).toMatch(/retention is locked/);
    expect(error?.message).toMatch(/Object Lock/);
  });
});

describe('getObjectRetention', () => {
  it('parses the retention', async () => {
    respond = () => ({
      statusCode: 200,
      body: `<Retention><Mode>COMPLIANCE</Mode><RetainUntilDate>${future.toISOString()}</RetainUntilDate></Retention>`,
    });

    const { data } = await getObjectRetention('a.txt', { config });
    expect(data?.mode).toBe('COMPLIANCE');
    expect(data?.retainUntil.getTime()).toBe(future.getTime());
  });

  it('resolves to undefined when the version has none', async () => {
    respond = () => errorBody('NoSuchObjectLockConfiguration');
    const { data, error } = await getObjectRetention('a.txt', { config });
    expect(error).toBeUndefined();
    expect(data).toBeUndefined();
  });
});

describe('legal hold', () => {
  it('sets the hold', async () => {
    const { data } = await setObjectLegalHold('a.txt', true, { config });
    expect(data).toEqual({ path: 'a.txt', legalHold: true });
    const [req] = sent;
    expect('legal-hold' in req.query).toBe(true);
    expect(req.body).toContain('<Status>ON</Status>');
    expect(hasChecksum(req.headers)).toBe(true);
  });

  it('turns the hold off', async () => {
    await setObjectLegalHold('a.txt', false, { config, versionId: 'v2' });
    expect(sent[0].body).toContain('<Status>OFF</Status>');
    expect(sent[0].query.versionId).toBe('v2');
  });

  it('reads the hold', async () => {
    respond = () => ({
      statusCode: 200,
      body: '<LegalHold><Status>ON</Status></LegalHold>',
    });
    expect((await getObjectLegalHold('a.txt', { config })).data).toBe(true);
  });

  it('reads a missing hold as off', async () => {
    respond = () => errorBody('NoSuchObjectLockConfiguration');
    expect((await getObjectLegalHold('a.txt', { config })).data).toBe(false);
  });
});

describe('remove', () => {
  it('sends the bypass header', async () => {
    respond = () => ({ statusCode: 204 });
    await remove('a.txt', { config, versionId: 'v1', bypassGovernance: true });
    expect(sent[0].headers['x-amz-bypass-governance-retention']).toBe('true');
    expect(sent[0].query.versionId).toBe('v1');
  });

  it('explains a refused versioned delete', async () => {
    respond = () => errorBody('AccessDenied', 'object is locked');
    const { error } = await remove('a.txt', { config, versionId: 'v1' });
    expect(error?.message).toMatch(/object is locked/);
  });
});

describe('head', () => {
  it('returns the lock state', async () => {
    respond = () => ({
      statusCode: 200,
      headers: {
        'content-length': '2',
        'x-amz-version-id': 'v1',
        'x-amz-object-lock-mode': 'GOVERNANCE',
        'x-amz-object-lock-retain-until-date': future.toISOString(),
        'x-amz-object-lock-legal-hold': 'OFF',
      },
    });

    const { data } = await head('a.txt', { config });
    expect(data?.versionId).toBe('v1');
    expect(data?.retention?.mode).toBe('GOVERNANCE');
    expect(data?.retention?.retainUntil.getTime()).toBe(future.getTime());
    expect(data?.legalHold).toBe(false);
  });

  it('omits lock fields when the gateway sends none', async () => {
    respond = () => ({ statusCode: 200, headers: { 'content-length': '2' } });
    const { data } = await head('a.txt', { config });
    expect(data?.retention).toBeUndefined();
    expect(data?.legalHold).toBeUndefined();
  });
});

describe('copy with a lock', () => {
  it('sends the lock headers', async () => {
    await copy('a.txt', 'b.txt', {
      config,
      retention: { mode: 'GOVERNANCE', retainUntil: future },
      legalHold: false,
    });

    const { headers } = storageRequest.mock.calls[0][0];
    expect(headers['X-Amz-Object-Lock-Mode']).toBe('GOVERNANCE');
    expect(headers['X-Amz-Object-Lock-Retain-Until-Date']).toBe(
      future.toISOString()
    );
    expect(headers['X-Amz-Object-Lock-Legal-Hold']).toBe('OFF');
  });

  it('rejects a past retention', async () => {
    const { error } = await copy('a.txt', 'b.txt', {
      config,
      retention: { mode: 'GOVERNANCE', retainUntil: new Date(0) },
    });
    expect(error?.message).toMatch(/future/);
    expect(storageRequest).not.toHaveBeenCalled();
  });
});

describe('createBucket with Object Lock', () => {
  it('sends the object lock header', async () => {
    const { data, error } = await createBucket('locked', {
      enableObjectLock: true,
    });
    expect(error).toBeUndefined();
    expect(data?.isObjectLockEnabled).toBe(true);
    expect(data?.isSnapshotEnabled).toBe(true);
    expect(sent[0].headers['x-amz-bucket-object-lock-enabled']).toBe('true');
  });

  it('refuses a fork', async () => {
    const { error } = await createBucket('locked', {
      enableObjectLock: true,
      sourceBucketName: 'src',
    });
    expect(error?.message).toMatch(/fork/);
    expect(sent).toHaveLength(0);
  });
});

describe('bucket Object Lock configuration', () => {
  it('reads the default retention', async () => {
    respond = () => ({
      statusCode: 200,
      body: '<ObjectLockConfiguration><ObjectLockEnabled>Enabled</ObjectLockEnabled><Rule><DefaultRetention><Mode>GOVERNANCE</Mode><Days>30</Days></DefaultRetention></Rule></ObjectLockConfiguration>',
    });

    const { data } = await getBucketObjectLock('locked');
    expect(data).toEqual({
      enabled: true,
      defaultRetention: { mode: 'GOVERNANCE', days: 30 },
    });
  });

  it('reads a bucket without Object Lock as disabled', async () => {
    respond = () => errorBody('ObjectLockConfigurationNotFoundError');
    const { data, error } = await getBucketObjectLock('plain');
    expect(error).toBeUndefined();
    expect(data).toEqual({ enabled: false });
  });
});

const LOCKED =
  '<ObjectLockConfiguration><ObjectLockEnabled>Enabled</ObjectLockEnabled></ObjectLockConfiguration>';

/** Answer the read with `lockState`, and every write with `write`. */
const bucketLock =
  (
    lockState: 'locked' | 'unlocked',
    write: () => { statusCode: number; body?: string } = ok
  ) =>
  (req: SentRequest) => {
    if (req.method === 'GET') {
      return lockState === 'locked'
        ? { statusCode: 200, body: LOCKED }
        : errorBody('ObjectLockConfigurationNotFoundError');
    }
    return write();
  };

const writes = () => sent.filter((r) => r.method === 'PUT');

describe('enableBucketObjectLock', () => {
  it('enables a bucket without a default rule', async () => {
    respond = bucketLock('unlocked');
    const { data, error } = await enableBucketObjectLock('plain');

    expect(error).toBeUndefined();
    expect(data).toEqual({ bucket: 'plain', alreadyEnabled: false });
    const [req] = writes();
    expect('object-lock' in req.query).toBe(true);
    expect(req.body).toContain(
      '<ObjectLockEnabled>Enabled</ObjectLockEnabled>'
    );
    expect(req.body).not.toContain('<Rule>');
    expect(hasChecksum(req.headers)).toBe(true);
  });

  it('leaves an already-locked bucket alone, keeping its default', async () => {
    respond = bucketLock('locked');
    const { data } = await enableBucketObjectLock('locked');

    expect(data).toEqual({ bucket: 'locked', alreadyEnabled: true });
    expect(writes()).toHaveLength(0);
  });

  it('explains a bucket without snapshots', async () => {
    respond = bucketLock('unlocked', () => ({
      statusCode: 409,
      body: '<Error><Code>InvalidBucketState</Code><Message>snapshots required</Message></Error>',
    }));
    const { error } = await enableBucketObjectLock('plain');
    expect(error?.message).toMatch(/snapshots enabled first/);
  });
});

describe('setBucketDefaultRetention', () => {
  it('sets a default retention', async () => {
    respond = bucketLock('locked');
    const { data } = await setBucketDefaultRetention('locked', {
      mode: 'COMPLIANCE',
      years: 1,
    });

    expect(data).toEqual({
      bucket: 'locked',
      defaultRetention: { mode: 'COMPLIANCE', years: 1 },
    });
    const [req] = writes();
    expect(req.body).toContain(
      '<ObjectLockEnabled>Enabled</ObjectLockEnabled>'
    );
    expect(req.body).toContain('<Mode>COMPLIANCE</Mode>');
    expect(req.body).toContain('<Years>1</Years>');
    expect(hasChecksum(req.headers)).toBe(true);
  });

  it('removes the default with null', async () => {
    respond = bucketLock('locked');
    const { data } = await setBucketDefaultRetention('locked', null);

    expect(data).toEqual({ bucket: 'locked' });
    expect(writes()[0].body).not.toContain('<Rule>');
  });

  it('never enables Object Lock as a side effect', async () => {
    respond = bucketLock('unlocked');
    const { error } = await setBucketDefaultRetention('plain', {
      mode: 'GOVERNANCE',
      days: 30,
    });

    expect(error?.message).toMatch(/not enabled.*enableBucketObjectLock/);
    expect(writes()).toHaveLength(0);
  });

  it('requires an explicit null to remove the default', async () => {
    const { error } = await setBucketDefaultRetention(
      'locked',
      undefined as never
    );
    expect(error?.message).toMatch(/pass null/);
    expect(sent).toHaveLength(0);
  });

  it.each([
    [{ mode: 'GOVERNANCE', days: 0 }, /between 1 and 36500/],
    [{ mode: 'GOVERNANCE', days: 36_501 }, /between 1 and 36500/],
    [{ mode: 'GOVERNANCE', years: 101 }, /between 1 and 100/],
    [{ mode: 'GOVERNANCE', days: 1.5 }, /whole number/],
    [{ mode: 'GOVERNANCE', days: 1, years: 1 }, /exactly one/],
    [{ mode: 'GOVERNANCE' }, /exactly one/],
    [{ mode: 'NONE', days: 1 }, /mode/],
  ])('rejects %o', async (defaultRetention, message) => {
    const { error } = await setBucketDefaultRetention(
      'locked',
      defaultRetention as never
    );
    expect(error?.message).toMatch(message);
    expect(sent).toHaveLength(0);
  });
});
