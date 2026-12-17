import { Readable } from 'node:stream';
import { S3Client } from '@aws-sdk/client-s3';

/** An S3 client whose every request gets this S3 error response. */
export const s3ErrorClient = (status: number, code: string, message: string) =>
  new S3Client({
    region: 'auto',
    endpoint: 'https://t3.storage.dev',
    credentials: { accessKeyId: 'key', secretAccessKey: 'secret' },
    maxAttempts: 1,
    requestHandler: {
      handle: async () => ({
        response: {
          statusCode: status,
          headers: { 'content-type': 'application/xml' },
          body: Readable.from([
            `<?xml version="1.0" encoding="UTF-8"?><Error><Code>${code}</Code><Message>${message}</Message></Error>`,
          ]),
        },
      }),
    } as never,
  });
