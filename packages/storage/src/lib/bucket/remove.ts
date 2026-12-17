import { DeleteBucketCommand } from '@aws-sdk/client-s3';
import type { HttpRequest } from '@aws-sdk/types';
import { createTigrisClient } from '../tigris-client';
import type { TigrisStorageConfig, TigrisStorageResponse } from '../types';
import { toS3OperationError } from '../utils';

export type RemoveBucketOptions = {
  force?: boolean;
  config?: TigrisStorageConfig;
};

export async function removeBucket(
  bucketName: string,
  options?: RemoveBucketOptions
): Promise<TigrisStorageResponse<void, Error>> {
  const { data: tigrisClient, error } = createTigrisClient(
    options?.config,
    true
  );

  if (error) {
    return { error };
  }

  const command = new DeleteBucketCommand({
    Bucket: bucketName,
  });

  if (options?.force) {
    command.middlewareStack.add(
      (next) => async (args) => {
        const req = args.request as HttpRequest;
        req.headers['Tigris-Force-Delete'] = 'true';
        const result = await next(args);
        return result;
      },
      {
        name: 'Tigris-Force-Delete-Middleware',
        step: 'build',
        override: true,
      }
    );
  }

  try {
    return tigrisClient
      .send(command)
      .then(() => {
        return { data: undefined };
      })
      .catch((error) => {
        return { error: toS3OperationError('Unable to remove bucket', error) };
      });
  } catch {
    return { error: new Error('Unable to remove bucket') };
  }
}
