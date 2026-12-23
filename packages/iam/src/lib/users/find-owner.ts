import type { TigrisIAMConfig, TigrisIAMResponse } from '../types';
import { listUsers } from './list';

export async function findOwner(
  userIds: string[],
  config?: TigrisIAMConfig
): Promise<TigrisIAMResponse<string | undefined, Error>> {
  const { data, error } = await listUsers({ config });

  if (error) {
    return { error };
  }

  const ownerIds = new Set(
    data.users.filter((user) => user.isOrgOwner).map((user) => user.userId)
  );

  return { data: userIds.find((id) => ownerIds.has(id)) };
}
