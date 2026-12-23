import {
  GetObjectLockConfigurationCommand,
  PutObjectLockConfigurationCommand,
} from '@aws-sdk/client-s3';
import { handleError, withCause } from '@shared/index';
import type { ObjectLockMode } from '../object/lock';
import { createTigrisClient } from '../tigris-client';
import type { TigrisStorageConfig, TigrisStorageResponse } from '../types';

/**
 * Retention applied to every new version written to the bucket, unless the
 * write names its own. Exactly one of `days` or `years`.
 */
export type BucketObjectLockDefaultRetention =
  | { mode: ObjectLockMode; days: number; years?: never }
  | { mode: ObjectLockMode; years: number; days?: never };

export type BucketObjectLock = {
  enabled: boolean;
  defaultRetention?: BucketObjectLockDefaultRetention;
};

const MAX_DEFAULT_RETENTION_DAYS = 36_500;
const MAX_DEFAULT_RETENTION_YEARS = 100;

function validateDefaultRetention(
  retention: BucketObjectLockDefaultRetention
): string | undefined {
  if (retention.mode !== 'GOVERNANCE' && retention.mode !== 'COMPLIANCE') {
    return 'defaultRetention.mode must be GOVERNANCE or COMPLIANCE';
  }

  const hasDays = retention.days !== undefined;
  const hasYears = retention.years !== undefined;

  if (hasDays === hasYears) {
    return 'defaultRetention needs exactly one of days or years';
  }

  const [value, max, unit] = hasDays
    ? [retention.days, MAX_DEFAULT_RETENTION_DAYS, 'days']
    : [retention.years, MAX_DEFAULT_RETENTION_YEARS, 'years'];

  if (
    !Number.isInteger(value) ||
    (value as number) < 1 ||
    (value as number) > max
  ) {
    return `defaultRetention.${unit} must be a whole number between 1 and ${max}`;
  }

  return undefined;
}

function handleEnableError(error: unknown) {
  const code =
    (error as { Code?: string })?.Code ?? (error as { name?: string })?.name;
  if (code === 'InvalidBucketState') {
    const reason = (error as Error)?.message;
    return {
      error: withCause(
        new Error(
          `Unable to enable Object Lock${reason ? ` (${reason})` : ''}. The bucket needs snapshots enabled first, and cannot be a fork, have merge sources, or be a shadow bucket.`
        ),
        error
      ),
    };
  }
  return handleError(error as Error);
}

export type GetBucketObjectLockOptions = {
  config?: Omit<TigrisStorageConfig, 'bucket'>;
};

/**
 * Read a bucket's Object Lock configuration. A bucket without Object Lock
 * resolves to `{ enabled: false }`.
 */
export async function getBucketObjectLock(
  bucketName: string,
  options?: GetBucketObjectLockOptions
): Promise<TigrisStorageResponse<BucketObjectLock, Error>> {
  if (!bucketName) {
    return { error: new Error('Bucket name is required') };
  }

  const { data: tigrisClient, error } = createTigrisClient(
    options?.config,
    true
  );

  if (error) {
    return { error };
  }

  const command = new GetObjectLockConfigurationCommand({
    Bucket: bucketName,
  });

  try {
    return await tigrisClient.send(command).then(
      (res) => {
        const lock = res.ObjectLockConfiguration;
        const retention = lock?.Rule?.DefaultRetention;
        const mode = retention?.Mode as ObjectLockMode | undefined;

        let defaultRetention: BucketObjectLockDefaultRetention | undefined;
        if (mode && retention?.Days !== undefined) {
          defaultRetention = { mode, days: retention.Days };
        } else if (mode && retention?.Years !== undefined) {
          defaultRetention = { mode, years: retention.Years };
        }

        return {
          data: {
            enabled: lock?.ObjectLockEnabled === 'Enabled',
            ...(defaultRetention ? { defaultRetention } : {}),
          },
        };
      },
      (err) => {
        const name = (err as { name?: string })?.name;
        const code = (err as { Code?: string })?.Code;
        if (
          name === 'ObjectLockConfigurationNotFoundError' ||
          code === 'ObjectLockConfigurationNotFoundError'
        ) {
          return { data: { enabled: false } };
        }
        return handleError(err as Error);
      }
    );
  } catch (err) {
    return handleError(err as Error);
  }
}

/** Write the whole Object Lock configuration, with or without a default. */
async function putObjectLockConfiguration(
  bucketName: string,
  defaultRetention: BucketObjectLockDefaultRetention | undefined,
  config: Omit<TigrisStorageConfig, 'bucket'> | undefined
): Promise<TigrisStorageResponse<void, unknown>> {
  const { data: tigrisClient, error } = createTigrisClient(config, true);

  if (error) {
    return { error };
  }

  const command = new PutObjectLockConfigurationCommand({
    Bucket: bucketName,
    ObjectLockConfiguration: {
      ObjectLockEnabled: 'Enabled',
      ...(defaultRetention
        ? {
            Rule: {
              DefaultRetention: {
                Mode: defaultRetention.mode,
                ...(defaultRetention.days !== undefined
                  ? { Days: defaultRetention.days }
                  : { Years: defaultRetention.years }),
              },
            },
          }
        : {}),
    },
  });

  try {
    await tigrisClient.send(command);
    return { data: undefined };
  } catch (err) {
    return { error: err };
  }
}

export type EnableBucketObjectLockOptions = {
  config?: Omit<TigrisStorageConfig, 'bucket'>;
};

export type EnableBucketObjectLockResponse = {
  bucket: string;
  /** `true` when the bucket already had Object Lock and nothing was sent. */
  alreadyEnabled: boolean;
};

/**
 * Enable Object Lock on an existing bucket. **This cannot be undone.**
 *
 * - The bucket must have snapshots enabled first; otherwise the gateway
 *   answers `409 InvalidBucketState`. To start fresh, use
 *   `createBucket(name, { enableObjectLock: true })`, which turns snapshots on
 *   too.
 * - Object Lock cannot be enabled on a fork, a bucket with merge sources, or
 *   a shadow (migration) bucket.
 * - A bucket that already has Object Lock is left alone, so its default
 *   retention is kept. Set the default with `setBucketDefaultRetention`.
 * - The check and the write are separate requests, and S3's
 *   PutObjectLockConfiguration has no conditional form. If another caller
 *   enables the lock and sets a default in between, this write removes that
 *   default. Don't run it at the same time as `setBucketDefaultRetention` on
 *   the same bucket.
 * - Reads of the configuration can be stale for a few seconds after a change.
 *   Calling this again in that window can see the lock as off and remove a
 *   default set since. After enabling, wait until `getBucketObjectLock`
 *   reports `enabled: true` before calling it again.
 */
export async function enableBucketObjectLock(
  bucketName: string,
  options?: EnableBucketObjectLockOptions
): Promise<TigrisStorageResponse<EnableBucketObjectLockResponse, Error>> {
  if (!bucketName) {
    return { error: new Error('Bucket name is required') };
  }

  // Writing the configuration replaces it, which would drop an existing
  // default retention, so only write when the lock is not on yet.
  const current = await getBucketObjectLock(bucketName, options);

  if (current.error) {
    return { error: current.error };
  }

  if (current.data.enabled) {
    return { data: { bucket: bucketName, alreadyEnabled: true } };
  }

  const { error } = await putObjectLockConfiguration(
    bucketName,
    undefined,
    options?.config
  );

  if (error) {
    return handleEnableError(error);
  }

  return { data: { bucket: bucketName, alreadyEnabled: false } };
}

export type SetBucketDefaultRetentionOptions = {
  config?: Omit<TigrisStorageConfig, 'bucket'>;
};

export type SetBucketDefaultRetentionResponse = {
  bucket: string;
  /** The default now in effect, or `undefined` once removed. */
  defaultRetention?: BucketObjectLockDefaultRetention;
};

/**
 * Set the retention applied to each new version written to the bucket, or
 * pass `null` to remove it. Versions already written keep whatever retention
 * they have.
 *
 * The bucket must already have Object Lock — this never enables it. Use
 * `enableBucketObjectLock`, or `createBucket(name, { enableObjectLock: true })`.
 *
 * A new or changed default takes a few seconds to apply; writes in that window
 * get the previous default or none. A `COMPLIANCE` default locks every new
 * version so that nobody can shorten or remove its retention.
 */
export async function setBucketDefaultRetention(
  bucketName: string,
  defaultRetention: BucketObjectLockDefaultRetention | null,
  options?: SetBucketDefaultRetentionOptions
): Promise<TigrisStorageResponse<SetBucketDefaultRetentionResponse, Error>> {
  if (!bucketName) {
    return { error: new Error('Bucket name is required') };
  }

  if (defaultRetention === undefined) {
    return {
      error: new Error(
        'defaultRetention is required; pass null to remove the default'
      ),
    };
  }

  if (defaultRetention !== null) {
    const invalid = validateDefaultRetention(defaultRetention);
    if (invalid) {
      return { error: new Error(invalid) };
    }
  }

  // Writing the configuration with a rule would also enable Object Lock,
  // which cannot be undone. Refuse instead of doing that as a side effect.
  const current = await getBucketObjectLock(bucketName, options);

  if (current.error) {
    return { error: current.error };
  }

  if (!current.data.enabled) {
    return {
      error: new Error(
        `Object Lock is not enabled on bucket '${bucketName}'. Enable it first with enableBucketObjectLock.`
      ),
    };
  }

  const { error } = await putObjectLockConfiguration(
    bucketName,
    defaultRetention ?? undefined,
    options?.config
  );

  if (error) {
    return handleError(error as Error);
  }

  return {
    data: {
      bucket: bucketName,
      ...(defaultRetention ? { defaultRetention } : {}),
    },
  };
}
