import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createBucket } from '../lib/bucket/create';
import {
  enableBucketObjectLock,
  getBucketObjectLock,
  setBucketDefaultRetention,
} from '../lib/bucket/object-lock';
import { removeBucket } from '../lib/bucket/remove';
import { getConfig } from '../lib/config';
import { copy } from '../lib/object/copy';
import { head } from '../lib/object/head';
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

describe.skipIf(skipTests)('Object Lock Integration Tests', () => {
  const suffix = Date.now();
  const lockedBucket = `test-object-lock-${suffix}`;
  const snapshotBucket = `test-object-lock-snap-${suffix}`;
  const lockedConfig = { ...config, bucket: lockedBucket };

  // Locked copies, which afterAll must release before deleting.
  const lockedVersions: { key: string; versionId: string }[] = [];
  // Unlocked sources. A bucket with Object Lock can only be removed once every
  // version is gone, and removeBucket({ force }) does not delete versions.
  const sourceVersions: { key: string; versionId: string }[] = [];

  beforeAll(async () => {
    const locked = await createBucket(lockedBucket, {
      enableObjectLock: true,
      config,
    });
    expect(
      locked.error,
      `locked bucket create failed: ${locked.error?.message}`
    ).toBeUndefined();

    const snap = await createBucket(snapshotBucket, {
      enableSnapshot: true,
      config,
    });
    expect(
      snap.error,
      `snapshot bucket create failed: ${snap.error?.message}`
    ).toBeUndefined();
  });

  afterAll(async () => {
    // GOVERNANCE only, so a bypass delete releases everything. A legal hold
    // has no bypass and must be turned off first.
    for (const { key, versionId } of lockedVersions) {
      await setObjectLegalHold(key, false, { versionId, config: lockedConfig });
      await remove(key, {
        versionId,
        bypassGovernance: true,
        config: lockedConfig,
      });
    }
    for (const { key, versionId } of sourceVersions) {
      await remove(key, { versionId, config: lockedConfig });
    }
    await removeBucket(lockedBucket, { force: true, config });
    await removeBucket(snapshotBucket, { force: true, config });
  });

  it.each(KEYS)('copy locks the destination of %j', async (key) => {
    const put1 = await put(key, 'object lock copy test', {
      config: lockedConfig,
    });
    expect(put1.error, `put failed: ${put1.error?.message}`).toBeUndefined();
    expect(put1.data?.versionId).toBeTruthy();
    sourceVersions.push({ key, versionId: put1.data?.versionId as string });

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
    const destVersion = destHead.data?.versionId;
    expect(destVersion).toBeTruthy();
    lockedVersions.push({ key: dest, versionId: destVersion as string });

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
    const target = lockedVersions[0];
    expect(target, 'needs the copy test to have run').toBeDefined();

    const refused = await remove(target.key, {
      versionId: target.versionId,
      config: lockedConfig,
    });
    expect(refused.error?.message).toContain('Object Lock');
  });

  it('refuses a default retention on a bucket without Object Lock', async () => {
    const before = await getBucketObjectLock(snapshotBucket, { config });
    expect(before.data).toEqual({ enabled: false });

    const refused = await setBucketDefaultRetention(
      snapshotBucket,
      { mode: 'GOVERNANCE', days: 1 },
      { config }
    );
    expect(refused.error?.message).toContain('not enabled');

    const after = await getBucketObjectLock(snapshotBucket, { config });
    expect(after.data).toEqual({ enabled: false });
  });

  it('enables Object Lock on an existing snapshot bucket and manages its default', async () => {
    const enabled = await enableBucketObjectLock(snapshotBucket, { config });
    expect(
      enabled.error,
      `enable failed: ${enabled.error?.message}`
    ).toBeUndefined();
    expect(enabled.data?.alreadyEnabled).toBe(false);

    const set = await setBucketDefaultRetention(
      snapshotBucket,
      { mode: 'GOVERNANCE', days: 1 },
      { config }
    );
    expect(set.error, `set failed: ${set.error?.message}`).toBeUndefined();

    // Enabling again must keep the default it just set.
    const again = await enableBucketObjectLock(snapshotBucket, { config });
    expect(again.data?.alreadyEnabled).toBe(true);

    await sleep(1000);
    const withDefault = await getBucketObjectLock(snapshotBucket, { config });
    expect(withDefault.data).toEqual({
      enabled: true,
      defaultRetention: { mode: 'GOVERNANCE', days: 1 },
    });

    const cleared = await setBucketDefaultRetention(snapshotBucket, null, {
      config,
    });
    expect(cleared.error).toBeUndefined();

    await sleep(1000);
    const withoutDefault = await getBucketObjectLock(snapshotBucket, {
      config,
    });
    expect(withoutDefault.data).toEqual({ enabled: true });
  });
});
