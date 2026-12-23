import {
  GetObjectLegalHoldCommand,
  GetObjectRetentionCommand,
  PutObjectLegalHoldCommand,
  PutObjectRetentionCommand,
} from '@aws-sdk/client-s3';
import { handleError, withCause } from '@shared/index';
import { getConfig } from '../config';
import { createTigrisClient } from '../tigris-client';
import type { TigrisStorageConfig, TigrisStorageResponse } from '../types';

/**
 * How a version's retention can be lifted before its date.
 *
 * - `GOVERNANCE`: callers with `s3:BypassGovernanceRetention` can delete the
 *   version or shorten the retention early.
 * - `COMPLIANCE`: nobody can — not the bucket owner, not an admin, not Tigris
 *   support. The retention can only be extended.
 */
export type ObjectLockMode = 'GOVERNANCE' | 'COMPLIANCE';

/** Keeps one object version until `retainUntil`. */
export type ObjectRetention = {
  mode: ObjectLockMode;
  retainUntil: Date;
};

const LOCK_MODES: readonly string[] = ['GOVERNANCE', 'COMPLIANCE'];

/**
 * Check a retention before sending it. Returns the error message, or
 * `undefined` when the retention is valid.
 */
export function validateRetention(
  retention: ObjectRetention,
  now: Date = new Date()
): string | undefined {
  if (!LOCK_MODES.includes(retention.mode)) {
    return `retention.mode must be one of ${LOCK_MODES.join(', ')}`;
  }

  if (
    !(retention.retainUntil instanceof Date) ||
    Number.isNaN(retention.retainUntil.getTime())
  ) {
    return 'retention.retainUntil must be a valid Date';
  }

  if (retention.retainUntil.getTime() <= now.getTime()) {
    return 'retention.retainUntil must be in the future';
  }

  return undefined;
}

/**
 * Like `handleError`, but keeps the gateway's reason on `AccessDenied`: on an
 * Object Lock bucket that code usually means the version is protected, not
 * that the credentials are wrong.
 */
export function handleLockError(error: unknown) {
  const code =
    (error as { Code?: string })?.Code ?? (error as { name?: string })?.name;
  if (code === 'AccessDenied') {
    const reason = (error as Error)?.message;
    return {
      error: withCause(
        new Error(
          `Access denied${reason ? ` (${reason})` : ''}. Check the caller's permissions, and whether Object Lock (a retention or legal hold) protects this version.`
        ),
        error
      ),
    };
  }
  return handleError(error as Error);
}

/** S3 reports a missing lock with one of these error codes. */
function isNoLockConfiguration(error: unknown): boolean {
  const name = (error as { name?: string; Code?: string })?.name;
  const code = (error as { Code?: string })?.Code;
  return [name, code].some(
    (value) =>
      value === 'NoSuchObjectLockConfiguration' ||
      value === 'ObjectLockConfigurationNotFoundError'
  );
}

export type GetObjectRetentionOptions = {
  /** Read a specific version instead of the current one. */
  versionId?: string;
  config?: TigrisStorageConfig;
};

/**
 * Read a version's retention. Resolves to `undefined` when the version has
 * none. Without `versionId` it reads the current version.
 */
export async function getObjectRetention(
  path: string,
  options?: GetObjectRetentionOptions
): Promise<TigrisStorageResponse<ObjectRetention | undefined, Error>> {
  if (!path) {
    return { error: new Error('Object path is required') };
  }

  const config = getConfig();
  const { data: tigrisClient, error } = createTigrisClient(options?.config);

  if (error) {
    return { error };
  }

  const command = new GetObjectRetentionCommand({
    Bucket: options?.config?.bucket ?? config.bucket,
    Key: path,
    VersionId: options?.versionId,
  });

  try {
    return await tigrisClient.send(command).then(
      (res) => {
        const mode = res.Retention?.Mode;
        const retainUntil = res.Retention?.RetainUntilDate;
        if (!mode || !retainUntil) {
          return { data: undefined };
        }
        return {
          data: {
            mode: mode as ObjectLockMode,
            retainUntil: new Date(retainUntil),
          },
        };
      },
      (err) => {
        if (isNoLockConfiguration(err)) {
          return { data: undefined };
        }
        return handleLockError(err);
      }
    );
  } catch (err) {
    return handleLockError(err);
  }
}

export type SetObjectRetentionOptions = {
  /** Set the retention of a specific version instead of the current one. */
  versionId?: string;
  /**
   * Send `x-amz-bypass-governance-retention: true`, which is needed to
   * shorten a `GOVERNANCE` retention or change its mode. Requires
   * `s3:BypassGovernanceRetention`; a caller without it is refused. Has no
   * effect on `COMPLIANCE` retention.
   */
  bypassGovernance?: boolean;
  config?: TigrisStorageConfig;
};

export type SetObjectRetentionResponse = {
  path: string;
  versionId?: string;
  retention: ObjectRetention;
};

/**
 * Set or extend a version's retention. Without `versionId` it acts on the
 * current version.
 *
 * Extending a retention in its own mode needs only `s3:PutObjectRetention`.
 * Shortening a `GOVERNANCE` retention, or switching it to `COMPLIANCE`, needs
 * `bypassGovernance`. A `COMPLIANCE` retention can only be extended — it
 * cannot be shortened, removed, or changed by anyone, so check the date before
 * setting one.
 */
export async function setObjectRetention(
  path: string,
  retention: ObjectRetention,
  options?: SetObjectRetentionOptions
): Promise<TigrisStorageResponse<SetObjectRetentionResponse, Error>> {
  if (!path) {
    return { error: new Error('Object path is required') };
  }

  const invalid = validateRetention(retention);
  if (invalid) {
    return { error: new Error(invalid) };
  }

  const config = getConfig();
  const { data: tigrisClient, error } = createTigrisClient(options?.config);

  if (error) {
    return { error };
  }

  const command = new PutObjectRetentionCommand({
    Bucket: options?.config?.bucket ?? config.bucket,
    Key: path,
    VersionId: options?.versionId,
    Retention: {
      Mode: retention.mode,
      RetainUntilDate: retention.retainUntil,
    },
    BypassGovernanceRetention: options?.bypassGovernance ? true : undefined,
  });

  try {
    return await tigrisClient.send(command).then(
      () => ({
        data: {
          path,
          ...(options?.versionId ? { versionId: options.versionId } : {}),
          retention,
        },
      }),
      (err) => handleLockError(err)
    );
  } catch (err) {
    return handleLockError(err);
  }
}

export type GetObjectLegalHoldOptions = {
  /** Read a specific version instead of the current one. */
  versionId?: string;
  config?: TigrisStorageConfig;
};

/**
 * Whether a version has a legal hold. Without `versionId` it reads the current
 * version. A version that never had a hold reads as `false`.
 */
export async function getObjectLegalHold(
  path: string,
  options?: GetObjectLegalHoldOptions
): Promise<TigrisStorageResponse<boolean, Error>> {
  if (!path) {
    return { error: new Error('Object path is required') };
  }

  const config = getConfig();
  const { data: tigrisClient, error } = createTigrisClient(options?.config);

  if (error) {
    return { error };
  }

  const command = new GetObjectLegalHoldCommand({
    Bucket: options?.config?.bucket ?? config.bucket,
    Key: path,
    VersionId: options?.versionId,
  });

  try {
    return await tigrisClient.send(command).then(
      (res) => ({ data: res.LegalHold?.Status === 'ON' }),
      (err) => {
        // Tigris answers OFF for a version without a hold, where S3 returns
        // NoSuchObjectLockConfiguration. Treat both the same.
        if (isNoLockConfiguration(err)) {
          return { data: false };
        }
        return handleLockError(err);
      }
    );
  } catch (err) {
    return handleLockError(err);
  }
}

export type SetObjectLegalHoldOptions = {
  /** Set the hold on a specific version instead of the current one. */
  versionId?: string;
  config?: TigrisStorageConfig;
};

export type SetObjectLegalHoldResponse = {
  path: string;
  versionId?: string;
  legalHold: boolean;
};

/**
 * Turn a version's legal hold on or off. Without `versionId` it acts on the
 * current version.
 *
 * A held version cannot be deleted until the hold is turned off. There is no
 * bypass, and the hold has no end date.
 */
export async function setObjectLegalHold(
  path: string,
  legalHold: boolean,
  options?: SetObjectLegalHoldOptions
): Promise<TigrisStorageResponse<SetObjectLegalHoldResponse, Error>> {
  if (!path) {
    return { error: new Error('Object path is required') };
  }

  if (typeof legalHold !== 'boolean') {
    return { error: new Error('legalHold must be true or false') };
  }

  const config = getConfig();
  const { data: tigrisClient, error } = createTigrisClient(options?.config);

  if (error) {
    return { error };
  }

  const command = new PutObjectLegalHoldCommand({
    Bucket: options?.config?.bucket ?? config.bucket,
    Key: path,
    VersionId: options?.versionId,
    LegalHold: { Status: legalHold ? 'ON' : 'OFF' },
  });

  try {
    return await tigrisClient.send(command).then(
      () => ({
        data: {
          path,
          ...(options?.versionId ? { versionId: options.versionId } : {}),
          legalHold,
        },
      }),
      (err) => handleLockError(err)
    );
  } catch (err) {
    return handleLockError(err);
  }
}
