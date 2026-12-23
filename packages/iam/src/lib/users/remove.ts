import { checkSuccess } from '@shared/index';
import { createIAMClient, IAM_ENDPOINTS } from '../http-client';
import type { TigrisIAMConfig, TigrisIAMResponse } from '../types';
import { findOwner } from './find-owner';

export type RemoveUserOptions = {
  skipOwnerCheck?: boolean;
  config?: TigrisIAMConfig;
};

type RemoveUserBody = {
  updated_user_roles: Record<string, string>;
  removed_users: string[];
};

type RemoveUserApiResponse = {
  status: 'success' | 'error';
  message?: string;
  result: Record<string, unknown>;
};

export async function removeUser(
  userIds: string[],
  options?: RemoveUserOptions
): Promise<TigrisIAMResponse<void, Error>> {
  if (!options?.skipOwnerCheck) {
    const { data: ownerId, error: ownerError } = await findOwner(
      userIds,
      options?.config
    );

    if (ownerError) {
      return { error: ownerError };
    }

    if (ownerId) {
      return {
        error: new Error(
          `Cannot remove organization owner (${ownerId}) from the organization`
        ),
      };
    }
  }

  const { data: client, error } = createIAMClient(options?.config);
  if (error) {
    return { error };
  }

  const response = await client.request<RemoveUserBody, RemoveUserApiResponse>({
    method: 'PATCH',
    path: IAM_ENDPOINTS.removeUser,
    body: {
      updated_user_roles: {},
      removed_users: userIds,
    },
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
  });

  if (response.error) {
    return { error: response.error };
  }

  const failure = checkSuccess(response, 'Failed to remove user');
  if (failure) {
    return { error: failure };
  }

  return { data: undefined };
}
