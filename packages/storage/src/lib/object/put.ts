import { GetObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { toError, withCause } from '@shared/index';
import { getConfig } from '../config';
import { createTigrisClient } from '../tigris-client';
import type { TigrisStorageConfig, TigrisStorageResponse } from '../types';
import { addRandomSuffix } from '../utils';
import { head } from './head';
import { type ObjectRetention, validateRetention } from './lock';
import { FILE_EXISTS_ERROR_MESSAGE, isPreconditionFailed } from './overwrite';

export type PutOnUploadProgress = ({
  loaded,
  total,
  percentage,
}: {
  loaded: number;
  total: number;
  percentage: number;
}) => void;

export type PutOptions = {
  access?: 'public' | 'private';
  addRandomSuffix?: boolean;
  allowOverwrite?: boolean;
  contentType?: string;
  contentDisposition?: 'attachment' | 'inline';
  /**
   * `Cache-Control` header stored with the object and returned on every read.
   * Tigris honors it at the edge; when omitted, public buckets fall back to
   * `public, max-age=3600` for recognised static asset types.
   *
   * @example 'public, max-age=31536000, immutable'
   */
  cacheControl?: string;
  metadata?: Record<string, string>;
  /**
   * Lock the new version until `retention.retainUntil`, overriding the
   * bucket's default retention. The bucket must have Object Lock enabled and
   * the caller needs `s3:PutObjectRetention`. A `COMPLIANCE` retention cannot
   * be shortened or removed by anyone.
   */
  retention?: ObjectRetention;
  /**
   * Place a legal hold on the new version. It stays until turned off with
   * `setObjectLegalHold`. The bucket must have Object Lock enabled and the
   * caller needs `s3:PutObjectLegalHold`.
   */
  legalHold?: boolean;
  multipart?: boolean;
  partSize?: number;
  queueSize?: number;
  abortController?: AbortController;
  onUploadProgress?: PutOnUploadProgress;
  config?: TigrisStorageConfig;
};

export type PutResponse = {
  cacheControl: string | undefined;
  contentDisposition: string | undefined;
  contentType: string | undefined;
  etag: string;
  metadata: Record<string, string> | undefined;
  modified: Date;
  path: string;
  size: number;
  url: string;
  /** Version id of the new version, on a bucket that keeps versions. */
  versionId?: string;
};

export async function put(
  path: string,
  body: string | ReadableStream | Blob | Buffer,
  options?: PutOptions
): Promise<TigrisStorageResponse<PutResponse, Error>> {
  const config = getConfig();
  const { data: tigrisClient, error } = createTigrisClient(options?.config);

  if (error) {
    return { error };
  }

  if (options?.retention) {
    const invalid = validateRetention(options.retention);
    if (invalid) {
      return { error: new Error(invalid) };
    }
  }

  if (options?.addRandomSuffix) {
    path = addRandomSuffix(path);
  }

  const allowOverwrite = options?.allowOverwrite ?? true;

  if (!allowOverwrite) {
    // Fast fail before sending any bytes. This alone races with other
    // writers; the `If-None-Match` header on the upload is the real guard.
    const headResult = await head(path, { config: options?.config });
    if (headResult !== undefined && headResult.data !== undefined) {
      return {
        error: new Error(FILE_EXISTS_ERROR_MESSAGE),
      };
    }
  }

  const contentDisposition = options?.contentDisposition
    ? options.contentDisposition === 'attachment'
      ? `attachment; filename="${path}"`
      : 'inline'
    : undefined;

  const access =
    options && options.access === 'public' ? 'public-read' : 'private';

  const upload = new Upload({
    client: tigrisClient,
    params: {
      Bucket: options?.config?.bucket ?? config.bucket,
      Key: path,
      Body: body,
      ContentType: options?.contentType ?? undefined,
      ContentDisposition: contentDisposition,
      CacheControl: options?.cacheControl ?? undefined,
      Metadata: options?.metadata,
      ACL: access,
      // lib-storage copies these params into both PutObject and
      // CompleteMultipartUpload, so the condition holds at any size.
      ...(allowOverwrite ? {} : { IfNoneMatch: '*' }),
      // Also copied into CreateMultipartUpload, which is where S3 takes the
      // lock for a multipart write.
      ...(options?.retention
        ? {
            ObjectLockMode: options.retention.mode,
            ObjectLockRetainUntilDate: options.retention.retainUntil,
          }
        : {}),
      ...(options?.legalHold !== undefined
        ? { ObjectLockLegalHoldStatus: options.legalHold ? 'ON' : 'OFF' }
        : {}),
    },
    partSize: options?.partSize ?? (options?.multipart ? 1024 * 1024 * 5 : 0),
    queueSize: options?.queueSize,
    // lib-storage switches to multipart for large bodies even without these
    // options, so always abort a failed upload instead of leaving parts.
    leavePartsOnError: false,
    abortController: options?.abortController
      ? options.abortController
      : new AbortController(),
  });

  let contentSize = 0;

  // Track progress
  upload.on('httpUploadProgress', (progress) => {
    if (contentSize === 0) {
      contentSize = progress.total ?? 0;
    }

    if (progress && options?.onUploadProgress) {
      options.onUploadProgress({
        loaded: progress.loaded ?? 0,
        total: progress.total ?? 0,
        percentage: Math.round(
          ((progress.loaded ?? 0) / (progress.total ?? 0)) * 100
        ),
      });
    }
  });

  let etag = '';
  let versionId: string | undefined;
  try {
    const result = await upload.done();
    etag = result.ETag ?? '';
    versionId = result.VersionId;
  } catch (error) {
    if (!allowOverwrite && isPreconditionFailed(error)) {
      return {
        error: withCause(new Error(FILE_EXISTS_ERROR_MESSAGE), error),
      };
    }
    return { error: toError(error) };
  }

  let signedUrl: string;

  if (options?.access === 'public') {
    signedUrl = await getSignedUrl(
      tigrisClient,
      new GetObjectCommand({
        Bucket: options?.config?.bucket ?? config.bucket,
        Key: path,
      })
    ).then((url) => url.split('?X-Amz-Algorithm=')[0]);
  } else {
    signedUrl = await getSignedUrl(
      tigrisClient,
      new GetObjectCommand({
        Bucket: options?.config?.bucket ?? config.bucket,
        Key: path,
      }),
      {
        expiresIn: 3600,
      }
    );
  }

  if (contentSize === 0) {
    const fileInfo = await head(path, { config: options?.config });
    if (fileInfo.data !== undefined) {
      contentSize = fileInfo.data.size;
    }
  }

  return {
    data: {
      cacheControl: options?.cacheControl ?? undefined,
      contentDisposition: options?.contentDisposition ?? undefined,
      contentType: options?.contentType ?? undefined,
      etag,
      // S3 lowercases x-amz-meta-* header names on write; mirror that
      // here so PutResponse.metadata matches what a subsequent head()
      // will return.
      metadata: options?.metadata
        ? Object.fromEntries(
            Object.entries(options.metadata).map(([k, v]) => [
              k.toLowerCase(),
              v,
            ])
          )
        : undefined,
      modified: new Date(),
      size: contentSize,
      path,
      url: signedUrl,
      ...(versionId ? { versionId } : {}),
    },
  };
}
