import { fetchBucketListing } from './bucket/listing';
import type { Bucket, BucketsStats } from './bucket/types';
import type { TigrisStorageConfig, TigrisStorageResponse } from './types';

export type GetStatsOptions = {
  paginationToken?: string;
  include?: StatsInclude;
  config?: TigrisStorageConfig;
};

export type StatsInclude = Partial<
  Record<'visibility' | 'regions' | 'type' | 'forkInfo', boolean>
>;

const ALL_DETAILS: StatsInclude = {
  visibility: true,
  regions: true,
  type: true,
  forkInfo: true,
};

export type StatsResponse = {
  paginationToken?: string;
  stats: BucketsStats;
  buckets: Bucket[];
};

export async function getStats(
  options?: GetStatsOptions
): Promise<TigrisStorageResponse<StatsResponse, Error>> {
  const include = options?.include ?? ALL_DETAILS;

  const { data, error } = await fetchBucketListing({
    flags: {
      includeVisibility: include.visibility,
      includeOwnerInfo: !options?.include,
      includeRegionsInfo: include.regions,
      includeTypeInfo: include.type,
      includeForkInfo: include.forkInfo,
      includeStats: true,
    },
    paginationToken: options?.paginationToken,
    config: options?.config,
  });

  if (error) {
    return { error };
  }

  if (!data.stats) {
    return { error: new Error('Stats missing from listing response') };
  }

  return {
    data: {
      paginationToken: data.paginationToken,
      stats: data.stats,
      buckets: data.buckets,
    },
  };
}
