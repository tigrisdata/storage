import { checkSuccess, toError } from '@shared/index';
import { createIAMClient, IAM_ENDPOINTS } from '../http-client';
import type { TigrisIAMConfig, TigrisIAMResponse } from '../types';

export type RenameAccessKeyOptions = {
  config?: TigrisIAMConfig;
};

/**
 * Change an access key's name. Its ID, secret, bucket roles and policies stay
 * the same. Only the key's owner or an organization admin can rename it.
 */
export async function renameAccessKey(
  id: string,
  name: string,
  options?: RenameAccessKeyOptions
): Promise<TigrisIAMResponse<void, Error>> {
  if (!id) {
    return { error: new Error('Access key ID is required') };
  }
  if (!name) {
    return { error: new Error('Access key name is required') };
  }

  const { data: client, error } = createIAMClient(options?.config);
  if (error) {
    return { error };
  }

  const formData = new URLSearchParams();
  formData.append('AccessKeyId', id);
  formData.append('UserName', name);

  try {
    const response = await client.request<
      URLSearchParams,
      { message: string; operation: string; status: string }
    >({
      method: 'POST',
      path: IAM_ENDPOINTS.renameAccessKey,
      body: formData,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
    });

    if (response.error) {
      return { error: response.error };
    }

    const failure = checkSuccess(response, 'Failed to rename access key');
    return failure ? { error: failure } : { data: undefined };
  } catch (error) {
    return { error: toError(error) };
  }
}
