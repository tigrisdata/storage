import { replyError } from '@shared/index';
import { createIAMClient, IAM_ENDPOINTS } from '../http-client';
import type { TigrisIAMConfig, TigrisIAMResponse } from '../types';

export interface Organization {
  id: string;
  name: string;
  slug: string;
}

export type ListOrganizationsResponse = {
  organizations: Organization[];
};

export type ListOrganizationsOptions = {
  config?: TigrisIAMConfig;
};

type IAMNamespacesResponse = {
  status: 'success' | 'error';
  message?: string;
  result: {
    orgs: Organization[];
  };
};

export async function listOrganizations(
  options?: ListOrganizationsOptions
): Promise<TigrisIAMResponse<ListOrganizationsResponse, Error>> {
  const { data: client, error } = createIAMClient(options?.config);

  if (error || !client) {
    return { error };
  }

  const response = await client.request<unknown, IAMNamespacesResponse>({
    method: 'GET',
    path: IAM_ENDPOINTS.listOrganizations,
  });

  if (response.error) {
    return { error: response.error };
  }

  if (response.data.status === 'error') {
    return {
      error: replyError(response, 'Failed to list organizations'),
    };
  }

  return {
    data: { organizations: response.data.result?.orgs ?? [] },
  };
}
