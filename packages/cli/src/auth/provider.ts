/**
 * Auth provider
 * Resolves auth method and provides storage config + service endpoints
 */

import { fromIni } from '@aws-sdk/credential-providers';
import type { RetryConfig } from '@tigrisdata/storage';
import { setUsingTemporaryCredentials } from '@utils/temporary-credentials.js';

import {
  DEFAULT_IAM_ENDPOINT,
  DEFAULT_MGMT_ENDPOINT,
  DEFAULT_STORAGE_ENDPOINT,
  PUBLIC_IAM_ENDPOINT,
} from '../constants.js';
import { getAuth0Config, getAuthClient } from './client.js';
import {
  type CredentialsConfig,
  getAwsProfileConfig,
  getSelectedOrganization,
  getStoredCredentials,
  getLoginMethod as getStoredLoginMethod,
  hasAwsProfile,
} from './storage.js';

export interface TigrisConfig {
  endpoint: string;
  iamEndpoint: string;
  mgmtEndpoint: string;
}

/**
 * The IAM endpoint set in the environment, picked as getTigrisConfig() picks
 * it, or undefined when getTigrisConfig() falls back to the default.
 */
function envIamEndpoint(): string | undefined {
  if (process.env.AWS_ENDPOINT_URL_S3 || process.env.AWS_ENDPOINT_URL_IAM) {
    return process.env.AWS_ENDPOINT_URL_IAM || undefined;
  }
  return process.env.TIGRIS_IAM_ENDPOINT || undefined;
}

export function getTigrisConfig(): TigrisConfig {
  // AWS_ endpoint vars take priority
  if (process.env.AWS_ENDPOINT_URL_S3 || process.env.AWS_ENDPOINT_URL_IAM) {
    return {
      endpoint: process.env.AWS_ENDPOINT_URL_S3 || DEFAULT_STORAGE_ENDPOINT,
      iamEndpoint: envIamEndpoint() || DEFAULT_IAM_ENDPOINT,
      mgmtEndpoint: process.env.AWS_ENDPOINT_URL_MGMT || DEFAULT_MGMT_ENDPOINT,
    };
  }

  // Fall back to TIGRIS_ vars
  return {
    endpoint: process.env.TIGRIS_STORAGE_ENDPOINT || DEFAULT_STORAGE_ENDPOINT,
    iamEndpoint: envIamEndpoint() || DEFAULT_IAM_ENDPOINT,
    mgmtEndpoint: process.env.TIGRIS_MGMT_ENDPOINT || DEFAULT_MGMT_ENDPOINT,
  };
}

/**
 * Whether to force S3 path-style addressing (bucket in the URL path rather
 * than the host), read from TIGRIS_FORCE_PATH_STYLE. Useful against gateways
 * or proxies that don't support virtual-hosted-style requests.
 *
 * Truthy values: `1`, `true`, `yes`, `on` (case-insensitive). Anything else
 * — including unset — is false. Read per-call so it stays overridable at
 * runtime, matching how the endpoint vars are consulted.
 */
export function getEnvForcePathStyle(): boolean {
  const raw = process.env.TIGRIS_FORCE_PATH_STYLE?.trim().toLowerCase();
  return raw === '1' || raw === 'true' || raw === 'yes' || raw === 'on';
}

// Resolved per call rather than snapshotted at module load. `getEnvForcePathStyle()`
// below already reads its variable per call for the same reason: the browser
// build supplies `process.env` from its host, which is not yet installed when
// this module is first evaluated, so a snapshot would freeze every endpoint to
// its default. In Node the value cannot change mid-process, so this is
// equivalent there.

// ---------------------------------------------------------------------------
// Environment credential helpers
// ---------------------------------------------------------------------------

type EnvCredentials = CredentialsConfig & {
  source: 'tigris' | 'aws';
  /** Set for temporary credentials. */
  sessionToken?: string;
};

/**
 * Get credentials from environment variables.
 * AWS_ vars take priority over TIGRIS_ vars.
 * Within each family, both key and secret must be present.
 * Returns the resolved credentials along with the env var family ('aws' | 'tigris').
 */
export function getEnvCredentials(): EnvCredentials | null {
  // Check AWS_ vars first
  if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
    const endpoint =
      process.env.AWS_ENDPOINT_URL_S3 || DEFAULT_STORAGE_ENDPOINT;
    return {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      sessionToken: process.env.AWS_SESSION_TOKEN || undefined,
      endpoint,
      source: 'aws',
    };
  }

  // Fall back to TIGRIS_ vars
  if (
    process.env.TIGRIS_STORAGE_ACCESS_KEY_ID &&
    process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY
  ) {
    const endpoint =
      process.env.TIGRIS_STORAGE_ENDPOINT || DEFAULT_STORAGE_ENDPOINT;
    return {
      accessKeyId: process.env.TIGRIS_STORAGE_ACCESS_KEY_ID,
      secretAccessKey: process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY,
      sessionToken: process.env.TIGRIS_STORAGE_SESSION_TOKEN || undefined,
      endpoint,
      source: 'tigris',
    };
  }

  return null;
}

/**
 * Trigger interactive login when not authenticated and stdin is a TTY.
 * Returns true if login was triggered, false if non-interactive or already attempted.
 */
let autoLoginAttempted = false;

/**
 * Clear the once-per-process auto-login latch.
 *
 * A Node CLI run is one command and then exit, so latching for the process is
 * the same as latching for the command. A browser runtime lives for the whole
 * page, where the latch would otherwise mean a cancelled login or a `logout`
 * permanently suppresses auto-login for every later command.
 */
export function resetAutoLogin(): void {
  autoLoginAttempted = false;
}

async function triggerAutoLogin(): Promise<boolean> {
  if (autoLoginAttempted || !process.stdin.isTTY) return false;
  autoLoginAttempted = true;
  console.log('Not authenticated. Starting login...\n');
  const { default: login } = await import('../lib/login/select.js');
  await login({});
  console.log();
  return true;
}

// ---------------------------------------------------------------------------
// Auth method resolution — single source of truth for auth priority
// ---------------------------------------------------------------------------

export type AuthMethod =
  | {
      type: 'aws-profile';
      profile: string;
      accessKeyId: string;
      secretAccessKey: string;
      /** Set when the profile holds temporary credentials. */
      sessionToken?: string;
    }
  | { type: 'oauth' }
  | { type: 'credentials'; accessKeyId: string; secretAccessKey: string }
  | {
      type: 'environment';
      accessKeyId: string;
      secretAccessKey: string;
      source: 'tigris' | 'aws';
      /** Set for temporary credentials. */
      sessionToken?: string;
    }
  | { type: 'configured'; accessKeyId: string; secretAccessKey: string }
  | { type: 'none' };

/**
 * Resolve which auth method is active, following the same priority as getStorageConfig().
 * 1. AWS Profile  2. Env vars (AWS_ then TIGRIS_)  3. OAuth  4. Credentials login  5. Configured
 *
 * Env vars come before login methods because setting them is an explicit
 * per-session override that should win over a previously stored login.
 */
export async function resolveAuthMethod(): Promise<AuthMethod> {
  const method = await resolveAuthMethodUnrecorded();
  setUsingTemporaryCredentials(usesTemporaryCredentials(method));
  return method;
}

/** Whether the method authenticates with temporary credentials. */
export function usesTemporaryCredentials(method: AuthMethod): boolean {
  return (
    (method.type === 'aws-profile' || method.type === 'environment') &&
    !!method.sessionToken
  );
}

async function resolveAuthMethodUnrecorded(): Promise<AuthMethod> {
  // 1. AWS profile
  if (hasAwsProfile()) {
    const profile = process.env.AWS_PROFILE || 'default';
    const resolved = await fromIni({ profile })();
    return {
      type: 'aws-profile',
      profile,
      accessKeyId: resolved.accessKeyId,
      secretAccessKey: resolved.secretAccessKey,
      ...(resolved.sessionToken && { sessionToken: resolved.sessionToken }),
    };
  }

  // 2. Env vars (explicit per-session override)
  const envCreds = getEnvCredentials();
  if (envCreds) {
    return {
      type: 'environment',
      accessKeyId: envCreds.accessKeyId,
      secretAccessKey: envCreds.secretAccessKey,
      source: envCreds.source,
      ...(envCreds.sessionToken && { sessionToken: envCreds.sessionToken }),
    };
  }

  // 3–4. Login (oauth or credentials)
  const loginMethod = getStoredLoginMethod();

  if (loginMethod === 'oauth') {
    return { type: 'oauth' };
  }

  if (loginMethod === 'credentials') {
    const stored = getStoredCredentials();
    if (stored) {
      return {
        type: 'credentials',
        accessKeyId: stored.accessKeyId,
        secretAccessKey: stored.secretAccessKey,
      };
    }
  }

  // 5. Configured credentials
  const configured = getStoredCredentials();
  if (configured) {
    return {
      type: 'configured',
      accessKeyId: configured.accessKeyId,
      secretAccessKey: configured.secretAccessKey,
    };
  }

  return { type: 'none' };
}

// ---------------------------------------------------------------------------
// Storage config
// ---------------------------------------------------------------------------

export type TigrisStorageConfig = {
  bucket?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  endpoint?: string;
  forcePathStyle?: boolean;
  retry?: RetryConfig;
  sessionToken?: string;
  organizationId?: string;
  iamEndpoint?: string;
  authDomain?: string;
  credentialProvider?: () => Promise<{
    accessKeyId: string;
    secretAccessKey: string;
    sessionToken?: string;
    expiration?: Date;
  }>;
};

export async function getStorageConfig(options?: {
  withCredentialProvider?: boolean;
}): Promise<TigrisStorageConfig> {
  const config = await resolveStorageConfig(options);
  // Transport-level settings that apply regardless of auth method. Retries
  // (3 attempts, backoff with full jitter on 408/429/5xx and network errors)
  // absorb transient gateway blips; requests that go through the AWS SDK's
  // S3 client keep its own retry policy, this covers the rest.
  return {
    ...config,
    retry: true,
    ...(getEnvForcePathStyle() ? { forcePathStyle: true } : {}),
  };
}

export interface ServiceEndpoints {
  storage: string;
  iam: string;
}

/**
 * The storage and IAM endpoints the active auth method talks to, as the user
 * should name them: no token refresh, no organization check, so it is safe to
 * call for output that merely needs to name the endpoints. The CLI's built-in
 * IAM endpoint is an internal hostname, so it is reported as the public
 * PUBLIC_IAM_ENDPOINT; an endpoint the user configured is reported as is.
 */
export async function resolveEndpoints(): Promise<ServiceEndpoints> {
  const { storage, iam } = await endpointsInUse();
  return { storage, iam: iam ?? PUBLIC_IAM_ENDPOINT };
}

/**
 * The storage and IAM endpoints the active auth method talks to, with `iam`
 * undefined when nothing configures it and the CLI uses its built-in
 * default. Each branch picks the storage endpoint exactly as the matching
 * branch of resolveStorageConfig() does and the IAM endpoint as
 * getIAMConfig() does; keep them in step.
 */
async function endpointsInUse(): Promise<{ storage: string; iam?: string }> {
  const method = await resolveAuthMethod();
  const config = getTigrisConfig();
  const iamEndpoint = envIamEndpoint();

  switch (method.type) {
    case 'aws-profile': {
      const profileConfig = await getAwsProfileConfig(method.profile);
      return {
        storage:
          profileConfig.endpoint || config.endpoint || DEFAULT_STORAGE_ENDPOINT,
        iam: profileConfig.iamEndpoint || iamEndpoint,
      };
    }
    case 'credentials':
    case 'configured':
      return {
        storage: getStoredCredentials()?.endpoint || DEFAULT_STORAGE_ENDPOINT,
        iam: iamEndpoint,
      };
    case 'environment':
      return {
        storage: getEnvCredentials()?.endpoint || DEFAULT_STORAGE_ENDPOINT,
        iam: iamEndpoint,
      };
    default:
      return { storage: config.endpoint, iam: iamEndpoint };
  }
}

// Endpoint selection per auth method is mirrored in resolveEndpoints() above.
async function resolveStorageConfig(options?: {
  withCredentialProvider?: boolean;
}): Promise<TigrisStorageConfig> {
  const method = await resolveAuthMethod();

  switch (method.type) {
    case 'aws-profile': {
      const profileConfig = await getAwsProfileConfig(method.profile);
      return {
        accessKeyId: method.accessKeyId,
        secretAccessKey: method.secretAccessKey,
        ...(method.sessionToken && { sessionToken: method.sessionToken }),
        endpoint:
          profileConfig.endpoint ||
          getTigrisConfig().endpoint ||
          DEFAULT_STORAGE_ENDPOINT,
        iamEndpoint: profileConfig.iamEndpoint || getTigrisConfig().iamEndpoint,
      };
    }

    case 'oauth': {
      const authClient = getAuthClient();
      const selectedOrg = getSelectedOrganization();

      if (!selectedOrg) {
        throw new Error(
          'No organization selected. Please run "tigris orgs select" first.'
        );
      }

      return {
        sessionToken: await authClient.getAccessToken(),
        accessKeyId: '',
        secretAccessKey: '',
        // Only include credentialProvider for long-running operations (uploads)
        // that need token refresh. Short-lived operations (ls, rm, head) use
        // the static sessionToken above and benefit from S3Client caching.
        ...(options?.withCredentialProvider && {
          credentialProvider: async () => ({
            accessKeyId: '',
            secretAccessKey: '',
            sessionToken: await authClient.getAccessToken(),
            expiration: new Date(Date.now() + 10 * 60 * 1000),
          }),
        }),
        endpoint: getTigrisConfig().endpoint,
        organizationId: selectedOrg,
        iamEndpoint: getTigrisConfig().iamEndpoint,
        authDomain: getAuth0Config().domain,
      };
    }

    case 'credentials': {
      const selectedOrg = getSelectedOrganization();
      return {
        accessKeyId: method.accessKeyId,
        secretAccessKey: method.secretAccessKey,
        endpoint: getStoredCredentials()?.endpoint || DEFAULT_STORAGE_ENDPOINT,
        organizationId: selectedOrg ?? undefined,
        iamEndpoint: getTigrisConfig().iamEndpoint,
      };
    }

    case 'environment':
      return {
        accessKeyId: method.accessKeyId,
        secretAccessKey: method.secretAccessKey,
        ...(method.sessionToken && { sessionToken: method.sessionToken }),
        endpoint: getEnvCredentials()?.endpoint || DEFAULT_STORAGE_ENDPOINT,
      };

    case 'configured': {
      const selectedOrg = getSelectedOrganization();
      return {
        accessKeyId: method.accessKeyId,
        secretAccessKey: method.secretAccessKey,
        endpoint: getStoredCredentials()?.endpoint || DEFAULT_STORAGE_ENDPOINT,
        organizationId: selectedOrg ?? undefined,
        iamEndpoint: getTigrisConfig().iamEndpoint,
      };
    }

    case 'none': {
      // No valid auth method found — try auto-login in interactive terminals
      if (await triggerAutoLogin()) {
        return resolveStorageConfig(options);
      }
      throw new Error(
        'Not authenticated. Please run "tigris login" or "tigris configure" first.'
      );
    }
  }
}

/**
 * Get storage config with organization overlay from selected org.
 */
export async function getStorageConfigWithOrg() {
  const config = await getStorageConfig();
  const selectedOrg = getSelectedOrganization();
  return {
    ...config,
    ...(selectedOrg && !config.organizationId
      ? { organizationId: selectedOrg }
      : {}),
  };
}

/**
 * Require OAuth login for organization operations.
 * Returns true if NOT authenticated via OAuth (caller should return early).
 */
export function requireOAuthLogin(operation: string): boolean {
  const loginMethod = getStoredLoginMethod();
  if (loginMethod === 'oauth') return false;

  if (getEnvCredentials() || getStoredCredentials()) {
    console.log(
      `You are using access key credentials, which belong to a single organization.\n` +
        `${operation} is only available with OAuth login.\n\n` +
        `Run "tigris login" to login with your Tigris account.`
    );
  } else {
    console.log(
      'Not authenticated. Please run "tigris login" to login with your Tigris account.'
    );
  }
  return true;
}
