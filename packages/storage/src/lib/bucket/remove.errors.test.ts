import { beforeEach, describe, expect, it, vi } from 'vitest';
import { s3ErrorClient } from '../../test/s3-error-client';

vi.mock('../tigris-client', () => ({
  createTigrisClient: vi.fn(),
}));

import { createTigrisClient } from '../tigris-client';
import { removeBucket } from './remove';

describe('removeBucket S3 errors', () => {
  const serverMessage = "bucket 'my-bucket' is not empty. It cannot be deleted";

  beforeEach(() => {
    vi.mocked(createTigrisClient).mockReturnValue({
      data: s3ErrorClient(409, 'BucketNotEmpty', serverMessage),
    });
  });

  it('keeps the message unchanged', async () => {
    const { error } = await removeBucket('my-bucket');

    expect(error?.message).toBe(`Unable to remove bucket ${serverMessage}`);
    expect(error?.name).toBe('Error');
  });

  it("keeps the S3 error name and the server's message on the cause", async () => {
    const { error } = await removeBucket('my-bucket', { force: true });
    const cause = (error as Error & { cause?: unknown }).cause;

    expect(cause).toBeInstanceOf(Error);
    expect((cause as Error).name).toBe('BucketNotEmpty');
    expect((cause as Error).message).toBe(serverMessage);
  });
});
