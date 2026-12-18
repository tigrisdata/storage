import { TigrisHeaders } from '@shared/headers';
import { encodeObjectKey, handleError } from '@shared/utils';
import { getConfig, missingConfigError } from '../config';
import { createStorageClient } from '../http-client';
import type { TigrisStorageConfig, TigrisStorageResponse } from '../types';
import { type ObjectRetention, validateRetention } from './lock';

export type CopyOptions = {
  config?: TigrisStorageConfig;
  /** Source bucket. Defaults to `config.bucket`. */
  srcBucket?: string;
  /** Destination bucket. Defaults to `srcBucket` (same-bucket copy). */
  destBucket?: string;
  /**
   * Lock the copy until `retention.retainUntil`. A copy never inherits the
   * source's lock: without this it gets the destination bucket's default
   * retention, if any.
   */
  retention?: ObjectRetention;
  /** Place a legal hold on the copy. */
  legalHold?: boolean;
};

export type CopyResponse = {
  src: string;
  dest: string;
};

export async function copy(
  src: string,
  dest: string,
  options?: CopyOptions
): Promise<TigrisStorageResponse<CopyResponse, Error>> {
  return copyOrMove(src, dest, false, options);
}

export async function copyOrMove(
  src: string,
  dest: string,
  rename: boolean,
  options?: CopyOptions
): Promise<TigrisStorageResponse<CopyResponse, Error>> {
  const config = getConfig();
  if (!src || !dest) {
    return { error: new Error('src and dest are required') };
  }

  const srcBucket =
    options?.srcBucket ?? options?.config?.bucket ?? config.bucket;

  if (!srcBucket) {
    return missingConfigError('bucket');
  }

  const destBucket = options?.destBucket ?? srcBucket;

  if (srcBucket === destBucket && src === dest) {
    return { error: new Error('src and dest must differ') };
  }

  const { data: storageHttpClient, error: storageHttpClientError } =
    createStorageClient(options?.config);

  if (storageHttpClientError) {
    return { error: storageHttpClientError };
  }

  const headers: Record<string, string> = {
    [TigrisHeaders.COPY_SOURCE]: `${srcBucket}/${encodeObjectKey(src)}`,
  };

  if (rename) {
    headers[TigrisHeaders.RENAME] = 'true';
  }

  if (options?.retention) {
    const invalid = validateRetention(options.retention);
    if (invalid) {
      return { error: new Error(invalid) };
    }
    headers[TigrisHeaders.OBJECT_LOCK_MODE] = options.retention.mode;
    headers[TigrisHeaders.OBJECT_LOCK_RETAIN_UNTIL_DATE] =
      options.retention.retainUntil.toISOString();
  }

  if (options?.legalHold !== undefined) {
    headers[TigrisHeaders.OBJECT_LOCK_LEGAL_HOLD] = options.legalHold
      ? 'ON'
      : 'OFF';
  }

  try {
    const response = await storageHttpClient.request({
      method: 'PUT',
      path: `/${destBucket}/${encodeObjectKey(dest)}?x-id=CopyObject`,
      headers,
    });

    if (response.error) {
      return { error: response.error };
    }
  } catch (error) {
    return handleError(error as Error);
  }

  return {
    data: {
      src: `${srcBucket}/${src}`,
      dest: `${destBucket}/${dest}`,
    },
  };
}
