import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { restoreBucket } from './bucket/restore';
import { getStats } from './stats';

const config = { sessionToken: 'tok', organizationId: 'org' };
const fetchMock = vi.fn<typeof fetch>();

const sentRequest = () => {
  const [url, init] = fetchMock.mock.calls[0];
  return { url: new URL(String(url)), headers: init?.headers };
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockImplementation(async () =>
    Response.json({
      Stats: {
        ActiveBuckets: 1,
        TotalObjects: 2,
        TotalStorageBytes: 3,
        TotalUniqueObjects: 2,
      },
      Buckets: {
        Bucket: [
          {
            Name: 'b',
            CreationDate: '2026-01-01T00:00:00Z',
            Regions: 'fra',
            Type: 'Regular',
            Visibility: { IsPublic: false },
          },
        ],
      },
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getStats include', () => {
  it('asks for every detail by default', async () => {
    const { data } = await getStats({ config });

    expect(Object.fromEntries(sentRequest().url.searchParams)).toEqual({
      IncludeVisibility: 'true',
      IncludeOwnerInfo: 'true',
      IncludeRegionsInfo: 'true',
      IncludeTypeInfo: 'true',
      IncludeForkInfo: 'true',
      IncludeStats: 'true',
    });
    expect(data?.buckets[0]).toMatchObject({
      regions: ['fra'],
      type: 'Regular',
      visibility: 'private',
    });
  });

  it('asks for the totals only when include is empty', async () => {
    const { data } = await getStats({ include: {}, config });

    expect(Object.fromEntries(sentRequest().url.searchParams)).toEqual({
      IncludeStats: 'true',
    });
    expect(data?.stats).toEqual({
      activeBuckets: 1,
      totalObjects: 2,
      totalStorageBytes: 3,
      totalUniqueObjects: 2,
    });
    expect(data?.buckets).toEqual([
      { name: 'b', creationDate: new Date('2026-01-01T00:00:00Z') },
    ]);
  });

  it.each([
    ['visibility', 'IncludeVisibility'],
    ['regions', 'IncludeRegionsInfo'],
    ['type', 'IncludeTypeInfo'],
    ['forkInfo', 'IncludeForkInfo'],
  ])('asks for %s alone with %s', async (detail, param) => {
    await getStats({ include: { [detail]: true }, config });

    expect(Object.fromEntries(sentRequest().url.searchParams)).toEqual({
      [param]: 'true',
      IncludeStats: 'true',
    });
  });
});

describe('restoreBucket', () => {
  it('asks for JSON and accepts an empty 200 reply', async () => {
    fetchMock.mockImplementation(
      async () =>
        new Response('', { headers: { 'content-type': 'application/json' } })
    );

    const { data } = await restoreBucket('b', { config });

    expect(data).toEqual({ bucket: 'b', restored: true });
    expect(sentRequest().headers).toMatchObject({ Accept: 'application/json' });
  });
});
