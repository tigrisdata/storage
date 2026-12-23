import { checkSuccess } from '@shared/index';
import { createIAMClient, IAM_ENDPOINTS } from '../http-client';
import type { TigrisIAMConfig, TigrisIAMResponse } from '../types';
import { findOwner } from './find-owner';

export type UpdateUserRoleOptions = {
  skipOwnerCheck?: boolean;
  config?: TigrisIAMConfig;
};

type UpdateUserRoleBody = {
  updated_user_roles: Record<string, string>;
  removed_users: string[];
};

type UpdateUserRoleApiResponse = {
  status: 'success' | 'error';
  message?: string;
  result: Record<string, unknown>;
};

export async function updateUserRole(
  roles: Array<{ userId: string; role: 'member' | 'admin' }>,
  options?: UpdateUserRoleOptions
): Promise<TigrisIAMResponse<void, Error>> {
  const demotedIds = roles
    .filter(({ role }) => role === 'member')
    .map(({ userId }) => userId);

  if (demotedIds.length > 0 && !options?.skipOwnerCheck) {
    const { data: ownerId, error: ownerError } = await findOwner(
      demotedIds,
      options?.config
    );

    if (ownerError) {
      return { error: ownerError };
    }

    if (ownerId) {
      return {
        error: new Error(
          `Cannot demote organization owner (${ownerId}) from admin`
        ),
      };
    }
  }

  const { data: client, error } = createIAMClient(options?.config);
  if (error) {
    return { error };
  }

  const updatedRoles: Record<string, string> = {};
  for (const { userId, role } of roles) {
    updatedRoles[userId] = role;
  }

  const response = await client.request<
    UpdateUserRoleBody,
    UpdateUserRoleApiResponse
  >({
    method: 'PATCH',
    path: IAM_ENDPOINTS.updateUserRole,
    body: {
      updated_user_roles: updatedRoles,
      removed_users: [],
    },
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
  });

  if (response.error) {
    return { error: response.error };
  }

  const failure = checkSuccess(response, 'Failed to update user roles');
  if (failure) {
    return { error: failure };
  }

  return { data: undefined };
}
