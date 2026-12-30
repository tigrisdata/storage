import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../http-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../http-client')>()),
  createIAMClient: vi.fn(),
}));

import { createIAMClient } from '../http-client';
import { renameAccessKey } from './rename';

const request = vi.fn();
const config = { accessKeyId: 'k', secretAccessKey: 's' };

beforeEach(() => {
  vi.clearAllMocks();
  request.mockResolvedValue({
    data: { status: 'success', operation: 'RenameAccessKey', message: '' },
  });
  vi.mocked(createIAMClient).mockReturnValue({
    data: { request },
  } as unknown as ReturnType<typeof createIAMClient>);
});

describe('renameAccessKey', () => {
  it('sends the key id and the new name', async () => {
    const result = await renameAccessKey('tid_a', 'ci+deploy@prod', { config });

    expect(result).toEqual({ data: undefined });
    expect(createIAMClient).toHaveBeenCalledWith(config);
    const [{ method, path, body }] = request.mock.calls[0] as [
      { method: string; path: string; body: URLSearchParams },
    ];
    expect(method).toBe('POST');
    expect(path).toBe('/?Action=RenameAccessKey');
    expect(Object.fromEntries(body)).toEqual({
      AccessKeyId: 'tid_a',
      UserName: 'ci+deploy@prod',
    });
  });

  it.each([
    ['', 'new-name', 'Access key ID is required'],
    ['tid_a', '', 'Access key name is required'],
  ])(
    'refuses id "%s" and name "%s" before any request',
    async (id, name, message) => {
      const result = await renameAccessKey(id, name, { config });
      expect(result.error?.message).toBe(message);
      expect(request).not.toHaveBeenCalled();
    }
  );

  it("returns the gateway's failure message", async () => {
    request.mockResolvedValueOnce({
      data: { status: 'error', message: 'key not found' },
    });
    const result = await renameAccessKey('tid_a', 'new-name', { config });
    expect(result.error?.message).toBe('key not found');
  });

  it('returns a transport failure as { error } instead of throwing', async () => {
    request.mockRejectedValueOnce(new TypeError('fetch failed'));
    const result = await renameAccessKey('tid_a', 'new-name', { config });
    expect(result.error).toBeInstanceOf(TypeError);
    expect(result.error?.message).toBe('fetch failed');
  });
});
