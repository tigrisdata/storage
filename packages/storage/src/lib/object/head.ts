import { HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { withCause } from '@shared/index';
import { getConfig } from '../config';
import { createTigrisClient } from '../tigris-client';
import type { TigrisStorageConfig, TigrisStorageResponse } from '../types';
import type { ObjectLockMode, ObjectRetention } from './lock';
import { addSnapshotVersionMiddleware } from './middleware';

export type HeadOptions = {
  snapshotVersion?: string;
  versionId?: string;
  config?: TigrisStorageConfig;
};

export type HeadResponse = {
  cacheControl: string;
  contentDisposition: string;
  contentType: string;
  etag: string;
  metadata: Record<string, string>;
  modified: Date;
  path: string;
  size: number;
  url: string;
  /** Version id of the version read, on a bucket that keeps versions. */
  versionId?: string;
  /**
   * The version's Object Lock retention. Only returned to callers with
   * `s3:GetObjectRetention`, and only when the version has one.
   */
  retention?: ObjectRetention;
  /**
   * Whether the version has a legal hold. Only returned to callers with
   * `s3:GetObjectLegalHold` on an Object Lock bucket.
   */
  legalHold?: boolean;
};

export async function head(
  path: string,
  options?: HeadOptions
): Promise<TigrisStorageResponse<HeadResponse | undefined, Error>> {
  const config = getConfig();
  const { data: tigrisClient, error } = createTigrisClient(options?.config);

  if (error) {
    return { error };
  }

  const head = new HeadObjectCommand({
    Bucket: options?.config?.bucket ?? config.bucket,
    Key: path,
    VersionId: options?.versionId,
  });

  if (options?.snapshotVersion) {
    addSnapshotVersionMiddleware(head.middlewareStack, options.snapshotVersion);
  }

  try {
    return tigrisClient
      .send(head)
      .then(async (res) => {
        return {
          data: {
            size: res.ContentLength ?? 0,
            modified: res.LastModified ?? new Date(),
            contentType: res.ContentType ?? '',
            contentDisposition: res.ContentDisposition ?? '',
            cacheControl: res.CacheControl ?? '',
            etag: res.ETag ?? '',
            metadata: res.Metadata ?? {},
            url: await getSignedUrl(tigrisClient, head, {
              expiresIn: 3600,
            }),
            path: path,
            ...(res.VersionId ? { versionId: res.VersionId } : {}),
            ...(res.ObjectLockMode && res.ObjectLockRetainUntilDate
              ? {
                  retention: {
                    mode: res.ObjectLockMode as ObjectLockMode,
                    retainUntil: new Date(res.ObjectLockRetainUntilDate),
                  },
                }
              : {}),
            ...(res.ObjectLockLegalHoldStatus
              ? { legalHold: res.ObjectLockLegalHoldStatus === 'ON' }
              : {}),
          },
        };
      })
      .catch((error) => {
        if (error.name === 'NotFound') {
          return {
            data: undefined,
          };
        }

        return {
          error: withCause(
            new Error('An error occurred while getting metadata of the object'),
            error
          ),
        };
      });
  } catch {
    return {
      error: new Error(
        'An error occurred while getting metadata of the object'
      ),
    };
  }
}
