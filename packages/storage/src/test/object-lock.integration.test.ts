import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createBucket } from '../lib/bucket/create';
import {
  type BucketObjectLock,
  enableBucketObjectLock,
  getBucketObjectLock,
  setBucketDefaultRetention,
} from '../lib/bucket/object-lock';
import { removeBucket } from '../lib/bucket/remove';
import { getConfig } from '../lib/config';
import { copy } from '../lib/object/copy';
import { head } from '../lib/object/head';
import { listVersions } from '../lib/object/list-versions';
import { type ObjectRetention, setObjectLegalHold } from '../lib/object/lock';
import { put } from '../lib/object/put';
import { remove } from '../lib/object/remove';
import { shouldSkipIntegrationTests } from './setup';

const skipTests = shouldSkipIntegrationTests();

const config = getConfig();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Compare to the second; the gateway may drop milliseconds. */
const seconds = (date: Date | undefined) =>
  date ? Math.floor(date.getTime() / 1000) : undefined;

// `copy` goes through the custom HTTP client, so cover the two key shapes
// AGENTS.md calls out: one with `/`, one that needs percent-encoding.
const KEYS = ['folder/file.txt', 'dir/a b?x=1&y.txt'];

/**
 * Reads of a bucket's Object Lock configuration are eventually consistent: for
 * a moment after a change, a read can still return the old state. Poll until
 * the change shows up before relying on it.
 */
async function waitForLock(
  bucket: string,
  done: (lock: BucketObjectLock) => boolean,
  attempts = 30,
  delayMs = 500
): Promise<BucketObjectLock | undefined> {
  let last: BucketObjectLock | undefined;
  for (let i = 0; i < attempts; i++) {
    const { data } = await getBucketObjectLock(bucket, { config });
    last = data;
    if (data && done(data)) return data;
    await sleep(delayMs);
  }
  return last;
}

/**
 * Delete every version and delete marker in a bucket. A bucket with Object
 * Lock can only be removed once it holds no versions, and
 * removeBucket({ force }) does not delete versions. Listing the bucket rather
 * than tracking what each test wrote also catches versions a failed or retried
 * test left behind. GOVERNANCE is used throughout, so a bypass delete releases
 * any retention; a legal hold has no bypass and is turned off first.
 */
async function emptyBucket(bucket: string) {
  const bucketConfig = { ...config, bucket };
  let keyMarker: string | undefined;
  let versionIdMarker: string | undefined;

  do {
    const { data, error } = await listVersions({
      keyMarker,
      versionIdMarker,
      config: bucketConfig,
    });
    if (error || !data) return;

    for (const version of data.versions) {
      await setObjectLegalHold(version.name, false, {
        versionId: version.versionId,
        config: bucketConfig,
      });
      await remove(version.name, {
        versionId: version.versionId,
        bypassGovernance: true,
        config: bucketConfig,
      });
    }
    for (const marker of data.deleteMarkers) {
      await remove(marker.name, {
        versionId: marker.versionId,
        config: bucketConfig,
      });
    }

    keyMarker = data.nextKeyMarker;
    versionIdMarker = data.nextVersionIdMarker;
    if (!data.hasMore) break;
  } while (keyMarker);
}

/**
 * Remove a bucket, retrying for a while. Right after its last version is
 * deleted, a bucket with Object Lock is still refused for about two seconds.
 */
async function removeBucketWithRetry(bucket: string) {
  let message: string | undefined;
  for (let i = 0; i < 20; i++) {
    const { error } = await removeBucket(bucket, { force: true, config });
    if (!error) return;
    message = error.message;
    await sleep(500);
  }
  console.warn(`Could not remove test bucket ${bucket}: ${message}`);
}

describe.skipIf(skipTests)('Object Lock Integration Tests', () => {
  const suffix = Date.now();
  const lockedBucket = `test-object-lock-${suffix}`;
  const lockedConfig = { ...config, bucket: lockedBucket };

  // Every bucket created here, so afterAll can empty and remove it.
  const buckets: string[] = [];
  let snapshotBuckets = 0;

  /**
   * A fresh snapshot bucket for each test run. Object Lock cannot be turned
   * off, so a retried test must not reuse a bucket an earlier attempt locked.
   */
  async function newSnapshotBucket(): Promise<string> {
    const bucket = `test-object-lock-snap-${suffix}-${++snapshotBuckets}`;
    const created = await createBucket(bucket, {
      enableSnapshot: true,
      config,
    });
    expect(
      created.error,
      `snapshot bucket create failed: ${created.error?.message}`
    ).toBeUndefined();
    buckets.push(bucket);
    return bucket;
  }

  beforeAll(async () => {
    const locked = await createBucket(lockedBucket, {
      enableObjectLock: true,
      config,
    });
    expect(
      locked.error,
      `locked bucket create failed: ${locked.error?.message}`
    ).toBeUndefined();
    buckets.push(lockedBucket);
  });

  afterAll(async () => {
    for (const bucket of buckets) {
      await emptyBucket(bucket);
      await removeBucketWithRetry(bucket);
    }
  });

  it.each(KEYS)('copy locks the destination of %j', async (key) => {
    const put1 = await put(key, 'object lock copy test', {
      config: lockedConfig,
    });
    expect(put1.error, `put failed: ${put1.error?.message}`).toBeUndefined();

    const retention: ObjectRetention = {
      mode: 'GOVERNANCE',
      retainUntil: new Date(Date.now() + 60 * 60 * 1000),
    };
    const dest = `copy/${key}`;

    const copied = await copy(key, dest, {
      retention,
      legalHold: true,
      config: lockedConfig,
    });
    expect(
      copied.error,
      `copy failed: ${copied.error?.message}`
    ).toBeUndefined();

    const destHead = await head(dest, { config: lockedConfig });
    expect(destHead.error).toBeUndefined();
    expect(destHead.data?.versionId).toBeTruthy();
    expect(destHead.data?.retention?.mode).toBe('GOVERNANCE');
    expect(seconds(destHead.data?.retention?.retainUntil)).toBe(
      seconds(retention.retainUntil)
    );
    expect(destHead.data?.legalHold).toBe(true);

    // The lock applies to the copy only.
    const srcHead = await head(key, { config: lockedConfig });
    expect(srcHead.error).toBeUndefined();
    expect(srcHead.data?.retention).toBeUndefined();
    expect(srcHead.data?.legalHold).toBe(false);
  });

  it('protects a locked copy from a plain version delete', async () => {
    const dest = `copy/${KEYS[0]}`;
    const destHead = await head(dest, { config: lockedConfig });
    const versionId = destHead.data?.versionId;
    expect(versionId, 'needs the copy test to have run').toBeTruthy();

    const refused = await remove(dest, { versionId, config: lockedConfig });
    expect(refused.error?.message).toContain('Object Lock');
  });

  it('refuses a default retention on a bucket without Object Lock', async () => {
    const bucket = await newSnapshotBucket();

    const before = await getBucketObjectLock(bucket, { config });
    expect(before.data).toEqual({ enabled: false });

    const refused = await setBucketDefaultRetention(
      bucket,
      { mode: 'GOVERNANCE', days: 1 },
      { config }
    );
    expect(refused.error?.message).toContain('not enabled');

    const after = await getBucketObjectLock(bucket, { config });
    expect(after.data).toEqual({ enabled: false });
  });

  it('enables Object Lock on an existing snapshot bucket and manages its default', async () => {
    const bucket = await newSnapshotBucket();

    const enabled = await enableBucketObjectLock(bucket, { config });
    expect(
      enabled.error,
      `enable failed: ${enabled.error?.message}`
    ).toBeUndefined();
    expect(enabled.data?.alreadyEnabled).toBe(false);
    expect(await waitForLock(bucket, (l) => l.enabled)).toEqual({
      enabled: true,
    });

    const defaultRetention = { mode: 'GOVERNANCE', days: 1 } as const;
    const set = await setBucketDefaultRetention(bucket, defaultRetention, {
      config,
    });
    expect(set.error, `set failed: ${set.error?.message}`).toBeUndefined();
    expect(
      await waitForLock(bucket, (l) => l.defaultRetention !== undefined)
    ).toEqual({ enabled: true, defaultRetention });

    // Enabling again, once the lock reads as enabled, leaves the default alone.
    const again = await enableBucketObjectLock(bucket, { config });
    expect(again.error).toBeUndefined();
    expect(again.data?.alreadyEnabled).toBe(true);
    const kept = await getBucketObjectLock(bucket, { config });
    expect(kept.data).toEqual({ enabled: true, defaultRetention });

    const cleared = await setBucketDefaultRetention(bucket, null, { config });
    expect(cleared.error).toBeUndefined();
    expect(
      await waitForLock(bucket, (l) => l.defaultRetention === undefined)
    ).toEqual({ enabled: true });
  });
});
