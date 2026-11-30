import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock os.homedir() to return a temp directory so tests don't touch real config
let tempHome: string;
vi.mock('os', async (importOriginal) => {
  // eslint-disable-next-line @typescript-eslint/consistent-type-imports
  const actual = await importOriginal<typeof import('os')>();
  return {
    ...actual,
    homedir: () => tempHome,
  };
});

// Mock fromIni — avoid real AWS credential resolution
vi.mock('@aws-sdk/credential-providers', () => ({
  fromIni:
    ({ profile }: { profile: string }) =>
    async () => ({
      accessKeyId: `${profile}-access-key`,
      secretAccessKey: `${profile}-secret-key`,
      // A profile holding temporary credentials, as SSO or assume-role
      // profiles do.
      ...(profile === 'temporary' && { sessionToken: 'profile-token' }),
    }),
}));

// Mock auth client — provider.ts calls getAuth0Config() at module level
vi.mock('@auth/client.js', () => ({
  getAuth0Config: () => ({
    domain: 'test.auth0.com',
    clientId: 'test-client-id',
    audience: 'test-audience',
  }),
  getAuthClient: () => ({}),
}));

function writeRawConfig(data: unknown): void {
  mkdirSync(join(tempHome, '.tigris'), { recursive: true });
  writeFileSync(
    join(tempHome, '.tigris', 'config.json'),
    JSON.stringify(data, null, 2)
  );
}

function createAwsFiles(): void {
  const awsDir = join(tempHome, '.aws');
  mkdirSync(awsDir, { recursive: true });
  writeFileSync(join(awsDir, 'credentials'), '[default]\n');
}

// Env vars that affect auth resolution
const ENV_KEYS = [
  'AWS_PROFILE',
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
  'AWS_ENDPOINT_URL_S3',
  'AWS_ENDPOINT_URL_IAM',
  'TIGRIS_IAM_ENDPOINT',
  'TIGRIS_STORAGE_ACCESS_KEY_ID',
  'TIGRIS_STORAGE_SECRET_ACCESS_KEY',
  'TIGRIS_STORAGE_ENDPOINT',
  'TIGRIS_FORCE_PATH_STYLE',
  'AWS_SESSION_TOKEN',
  'TIGRIS_STORAGE_SESSION_TOKEN',
];

describe('resolveAuthMethod', () => {
  let savedEnv: Record<string, string | undefined>;

  beforeEach(() => {
    tempHome = mkdtempSync(join(tmpdir(), 'tigris-test-'));
    vi.resetModules();
    // Save and clear env vars that interfere with auth resolution
    savedEnv = {};
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    rmSync(tempHome, { recursive: true, force: true });
    // Restore env vars
    for (const key of ENV_KEYS) {
      if (savedEnv[key] !== undefined) {
        process.env[key] = savedEnv[key];
      } else {
        delete process.env[key];
      }
    }
  });

  // -------------------------------------------------------------------------
  // Individual method detection
  // -------------------------------------------------------------------------

  it('returns none when nothing is configured', async () => {
    writeRawConfig({ version: 2 });
    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();
    expect(method.type).toBe('none');
  });

  it('returns aws-profile when AWS_PROFILE is set and .aws files exist', async () => {
    writeRawConfig({ version: 2 });
    createAwsFiles();
    process.env.AWS_PROFILE = 'my-profile';

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();

    expect(method).toEqual({
      type: 'aws-profile',
      profile: 'my-profile',
      accessKeyId: 'my-profile-access-key',
      secretAccessKey: 'my-profile-secret-key',
    });
  });

  it('returns oauth when activeMethod is oauth', async () => {
    writeRawConfig({ version: 2, activeMethod: 'oauth' });
    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();
    expect(method).toEqual({ type: 'oauth' });
  });

  it('returns credentials when activeMethod is credentials with stored creds', async () => {
    writeRawConfig({
      version: 2,
      activeMethod: 'credentials',
      credentials: {
        temporary: {
          accessKeyId: 'TEMP-AK',
          secretAccessKey: 'TEMP-SK',
          endpoint: 'https://t.com',
        },
      },
    });

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();

    expect(method).toEqual({
      type: 'credentials',
      accessKeyId: 'TEMP-AK',
      secretAccessKey: 'TEMP-SK',
    });
  });

  it('returns environment with tigris source for TIGRIS_ env vars', async () => {
    writeRawConfig({ version: 2 });
    process.env.TIGRIS_STORAGE_ACCESS_KEY_ID = 'TIG-AK';
    process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY = 'TIG-SK';

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();

    expect(method).toEqual({
      type: 'environment',
      accessKeyId: 'TIG-AK',
      secretAccessKey: 'TIG-SK',
      source: 'tigris',
    });
  });

  it('returns environment with aws source for AWS_ env vars', async () => {
    writeRawConfig({ version: 2 });
    process.env.AWS_ACCESS_KEY_ID = 'AWS-AK';
    process.env.AWS_SECRET_ACCESS_KEY = 'AWS-SK';

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();

    expect(method).toEqual({
      type: 'environment',
      accessKeyId: 'AWS-AK',
      secretAccessKey: 'AWS-SK',
      source: 'aws',
    });
  });

  it('returns configured when only saved credentials exist (no activeMethod)', async () => {
    writeRawConfig({
      version: 2,
      credentials: {
        saved: {
          accessKeyId: 'SAVED-AK',
          secretAccessKey: 'SAVED-SK',
          endpoint: 'https://s.com',
        },
      },
    });

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();

    expect(method).toEqual({
      type: 'configured',
      accessKeyId: 'SAVED-AK',
      secretAccessKey: 'SAVED-SK',
    });
  });

  // -------------------------------------------------------------------------
  // Priority ordering
  // -------------------------------------------------------------------------

  it('aws-profile takes priority over env vars', async () => {
    writeRawConfig({ version: 2 });
    createAwsFiles();
    process.env.AWS_PROFILE = 'prof';
    process.env.TIGRIS_STORAGE_ACCESS_KEY_ID = 'TIG-AK';
    process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY = 'TIG-SK';

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();
    expect(method.type).toBe('aws-profile');
  });

  it('aws-profile takes priority over oauth login', async () => {
    writeRawConfig({ version: 2, activeMethod: 'oauth' });
    createAwsFiles();
    process.env.AWS_PROFILE = 'prof';

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();
    expect(method.type).toBe('aws-profile');
  });

  it('env vars take priority over oauth login', async () => {
    writeRawConfig({ version: 2, activeMethod: 'oauth' });
    process.env.AWS_ACCESS_KEY_ID = 'AWS-AK';
    process.env.AWS_SECRET_ACCESS_KEY = 'AWS-SK';

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();
    expect(method.type).toBe('environment');
  });

  it('env vars take priority over credentials login', async () => {
    writeRawConfig({
      version: 2,
      activeMethod: 'credentials',
      credentials: {
        temporary: {
          accessKeyId: 'CRED-AK',
          secretAccessKey: 'CRED-SK',
          endpoint: 'https://c.com',
        },
      },
    });
    process.env.TIGRIS_STORAGE_ACCESS_KEY_ID = 'TIG-AK';
    process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY = 'TIG-SK';

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();
    expect(method.type).toBe('environment');
  });

  it('oauth takes priority over credentials login', async () => {
    writeRawConfig({
      version: 2,
      activeMethod: 'oauth',
      credentials: {
        temporary: {
          accessKeyId: 'CRED-AK',
          secretAccessKey: 'CRED-SK',
          endpoint: 'https://c.com',
        },
      },
    });

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();
    expect(method.type).toBe('oauth');
  });

  it('env vars take priority over configured credentials', async () => {
    writeRawConfig({
      version: 2,
      credentials: {
        saved: {
          accessKeyId: 'SAVED-AK',
          secretAccessKey: 'SAVED-SK',
          endpoint: 'https://s.com',
        },
      },
    });
    process.env.TIGRIS_STORAGE_ACCESS_KEY_ID = 'TIG-AK';
    process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY = 'TIG-SK';

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();
    expect(method.type).toBe('environment');
  });

  // -------------------------------------------------------------------------
  // Edge cases / fallthrough
  // -------------------------------------------------------------------------

  it('credentials login with no stored creds falls through to configured', async () => {
    writeRawConfig({
      version: 2,
      activeMethod: 'credentials',
      credentials: {
        // Only saved (from configure), no temporary (from login)
        saved: {
          accessKeyId: 'CFG-AK',
          secretAccessKey: 'CFG-SK',
          endpoint: 'https://cfg.com',
        },
      },
    });

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();

    // getStoredCredentials returns saved, so credentials login picks it up
    expect(method.type).toBe('credentials');
    if (method.type === 'credentials') {
      expect(method.accessKeyId).toBe('CFG-AK');
    }
  });

  it('ignores AWS_PROFILE when .aws directory has no files', async () => {
    writeRawConfig({ version: 2, activeMethod: 'oauth' });
    // Set AWS_PROFILE but don't create .aws/ files
    process.env.AWS_PROFILE = 'orphan-profile';

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();
    expect(method.type).toBe('oauth');
  });

  it('ignores incomplete TIGRIS_ env vars (missing secret)', async () => {
    writeRawConfig({ version: 2 });
    process.env.TIGRIS_STORAGE_ACCESS_KEY_ID = 'TIG-AK';
    // No TIGRIS_STORAGE_SECRET_ACCESS_KEY

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();
    expect(method.type).toBe('none');
  });

  it('ignores incomplete AWS_ env vars (missing secret)', async () => {
    writeRawConfig({ version: 2 });
    process.env.AWS_ACCESS_KEY_ID = 'AWS-AK';
    // No AWS_SECRET_ACCESS_KEY

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();
    expect(method.type).toBe('none');
  });

  it('AWS_ env vars take priority over TIGRIS_ env vars', async () => {
    writeRawConfig({ version: 2 });
    process.env.TIGRIS_STORAGE_ACCESS_KEY_ID = 'TIG-AK';
    process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY = 'TIG-SK';
    process.env.AWS_ACCESS_KEY_ID = 'AWS-AK';
    process.env.AWS_SECRET_ACCESS_KEY = 'AWS-SK';

    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const method = await resolveAuthMethod();

    expect(method).toEqual({
      type: 'environment',
      accessKeyId: 'AWS-AK',
      secretAccessKey: 'AWS-SK',
      source: 'aws',
    });
  });
});

describe('getEnvForcePathStyle', () => {
  let saved: string | undefined;

  beforeEach(() => {
    saved = process.env.TIGRIS_FORCE_PATH_STYLE;
    vi.resetModules();
  });

  afterEach(() => {
    if (saved !== undefined) {
      process.env.TIGRIS_FORCE_PATH_STYLE = saved;
    } else {
      delete process.env.TIGRIS_FORCE_PATH_STYLE;
    }
  });

  it.each(['1', 'true', 'TRUE', 'yes', 'on', '  On  '])(
    'is true for %j',
    async (value) => {
      process.env.TIGRIS_FORCE_PATH_STYLE = value;
      const { getEnvForcePathStyle } = await import(
        '../../src/auth/provider.js'
      );
      expect(getEnvForcePathStyle()).toBe(true);
    }
  );

  it.each(['0', 'false', 'no', 'off', '', 'nope'])(
    'is false for %j',
    async (value) => {
      process.env.TIGRIS_FORCE_PATH_STYLE = value;
      const { getEnvForcePathStyle } = await import(
        '../../src/auth/provider.js'
      );
      expect(getEnvForcePathStyle()).toBe(false);
    }
  );

  it('is false when unset', async () => {
    delete process.env.TIGRIS_FORCE_PATH_STYLE;
    const { getEnvForcePathStyle } = await import('../../src/auth/provider.js');
    expect(getEnvForcePathStyle()).toBe(false);
  });
});

describe('getStorageConfig forcePathStyle overlay', () => {
  let savedEnv: Record<string, string | undefined>;

  beforeEach(() => {
    tempHome = mkdtempSync(join(tmpdir(), 'tigris-test-'));
    vi.resetModules();
    savedEnv = {};
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    rmSync(tempHome, { recursive: true, force: true });
    for (const key of ENV_KEYS) {
      if (savedEnv[key] !== undefined) {
        process.env[key] = savedEnv[key];
      } else {
        delete process.env[key];
      }
    }
  });

  it('adds forcePathStyle when TIGRIS_FORCE_PATH_STYLE is truthy', async () => {
    writeRawConfig({ version: 2 });
    process.env.TIGRIS_STORAGE_ACCESS_KEY_ID = 'TIG-AK';
    process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY = 'TIG-SK';
    process.env.TIGRIS_FORCE_PATH_STYLE = 'true';

    const { getStorageConfig } = await import('../../src/auth/provider.js');
    const config = await getStorageConfig();

    expect(config.forcePathStyle).toBe(true);
    expect(config.accessKeyId).toBe('TIG-AK');
  });

  it('enables transport retries whatever the auth method', async () => {
    writeRawConfig({ version: 2 });
    process.env.TIGRIS_STORAGE_ACCESS_KEY_ID = 'TIG-AK';
    process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY = 'TIG-SK';

    const { getStorageConfig } = await import('../../src/auth/provider.js');
    const config = await getStorageConfig();

    expect(config.retry).toBe(true);
  });

  it('omits forcePathStyle when TIGRIS_FORCE_PATH_STYLE is unset', async () => {
    writeRawConfig({ version: 2 });
    process.env.TIGRIS_STORAGE_ACCESS_KEY_ID = 'TIG-AK';
    process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY = 'TIG-SK';

    const { getStorageConfig } = await import('../../src/auth/provider.js');
    const config = await getStorageConfig();

    expect(config.forcePathStyle).toBeUndefined();
  });
});

describe('temporary credentials', () => {
  let savedEnv: Record<string, string | undefined>;

  beforeEach(() => {
    tempHome = mkdtempSync(join(tmpdir(), 'tigris-test-'));
    vi.resetModules();
    savedEnv = {};
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    writeRawConfig({ version: 2 });
  });

  afterEach(() => {
    rmSync(tempHome, { recursive: true, force: true });
    for (const key of ENV_KEYS) {
      if (savedEnv[key] !== undefined) {
        process.env[key] = savedEnv[key];
      } else {
        delete process.env[key];
      }
    }
  });

  it('passes AWS_SESSION_TOKEN to storage with its key pair', async () => {
    process.env.AWS_ACCESS_KEY_ID = 'tsid_a';
    process.env.AWS_SECRET_ACCESS_KEY = 'tssec_a';
    process.env.AWS_SESSION_TOKEN = 'tsts1-aws';

    const { getStorageConfig, resolveAuthMethod, usesTemporaryCredentials } =
      await import('../../src/auth/provider.js');

    const method = await resolveAuthMethod();
    expect(usesTemporaryCredentials(method)).toBe(true);
    expect(await getStorageConfig()).toMatchObject({
      accessKeyId: 'tsid_a',
      secretAccessKey: 'tssec_a',
      sessionToken: 'tsts1-aws',
    });
  });

  it('passes TIGRIS_STORAGE_SESSION_TOKEN with the TIGRIS_ key pair', async () => {
    process.env.TIGRIS_STORAGE_ACCESS_KEY_ID = 'tsid_t';
    process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY = 'tssec_t';
    process.env.TIGRIS_STORAGE_SESSION_TOKEN = 'tsts1-tigris';

    const { getStorageConfig, resolveAuthMethod, usesTemporaryCredentials } =
      await import('../../src/auth/provider.js');

    expect(usesTemporaryCredentials(await resolveAuthMethod())).toBe(true);
    expect((await getStorageConfig()).sessionToken).toBe('tsts1-tigris');
  });

  it("does not pair a session token with the other family's keys", async () => {
    process.env.AWS_ACCESS_KEY_ID = 'AWS-AK';
    process.env.AWS_SECRET_ACCESS_KEY = 'AWS-SK';
    process.env.TIGRIS_STORAGE_SESSION_TOKEN = 'tsts1-tigris';

    const { getStorageConfig } = await import('../../src/auth/provider.js');

    expect((await getStorageConfig()).sessionToken).toBeUndefined();
  });

  it('keeps the session token of an AWS profile', async () => {
    createAwsFiles();
    process.env.AWS_PROFILE = 'temporary';

    const { getStorageConfig, resolveAuthMethod, usesTemporaryCredentials } =
      await import('../../src/auth/provider.js');

    expect(usesTemporaryCredentials(await resolveAuthMethod())).toBe(true);
    expect((await getStorageConfig()).sessionToken).toBe('profile-token');
  });

  it('records that temporary credentials are in use, and clears it after', async () => {
    const { resolveAuthMethod } = await import('../../src/auth/provider.js');
    const { isUsingTemporaryCredentials } = await import(
      '../../src/utils/temporary-credentials.js'
    );

    process.env.AWS_ACCESS_KEY_ID = 'tsid_a';
    process.env.AWS_SECRET_ACCESS_KEY = 'tssec_a';
    process.env.AWS_SESSION_TOKEN = 'tsts1-aws';
    await resolveAuthMethod();
    expect(isUsingTemporaryCredentials()).toBe(true);

    delete process.env.AWS_SESSION_TOKEN;
    await resolveAuthMethod();
    expect(isUsingTemporaryCredentials()).toBe(false);
  });
});

describe('resolveEndpoints', () => {
  let savedEnv: Record<string, string | undefined>;

  beforeEach(() => {
    tempHome = mkdtempSync(join(tmpdir(), 'tigris-test-'));
    vi.resetModules();
    savedEnv = {};
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    writeRawConfig({ version: 2 });
    process.env.TIGRIS_STORAGE_ACCESS_KEY_ID = 'tid_env';
    process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY = 'tsec_env';
  });

  afterEach(() => {
    rmSync(tempHome, { recursive: true, force: true });
    for (const key of ENV_KEYS) {
      if (savedEnv[key] !== undefined) {
        process.env[key] = savedEnv[key];
      } else {
        delete process.env[key];
      }
    }
  });

  it('names the public IAM endpoint, not the internal default', async () => {
    const { resolveEndpoints } = await import('../../src/auth/provider.js');

    expect(await resolveEndpoints()).toEqual({
      storage: 'https://t3.storage.dev',
      iam: 'https://iam.storage.dev',
    });
  });

  it('keeps an IAM endpoint the user configured', async () => {
    process.env.TIGRIS_IAM_ENDPOINT = 'https://iam.example.dev';

    const { resolveEndpoints } = await import('../../src/auth/provider.js');

    expect((await resolveEndpoints()).iam).toBe('https://iam.example.dev');
  });

  it('keeps a configured IAM endpoint even when it is the internal default', async () => {
    process.env.AWS_ENDPOINT_URL_IAM = 'https://iam.storageapi.dev';

    const { resolveEndpoints } = await import('../../src/auth/provider.js');

    expect((await resolveEndpoints()).iam).toBe('https://iam.storageapi.dev');
  });
});
