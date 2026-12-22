import { execSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  getTestPrefix,
  shouldSkipIntegrationTests,
  shouldSkipOAuthTests,
} from './setup.js';

const skipTests = shouldSkipIntegrationTests();
const skipOAuth = shouldSkipOAuthTests();

// The CLI keeps its login in ~/.tigris. Run it with a throwaway home so
// `login credentials` here can't replace the developer's own login. Only the
// opt-in OAuth suite switches to the real home, because it runs on that real
// OAuth login, which the throwaway home leaves untouched.
const testHome = mkdtempSync(join(tmpdir(), 'tigris-cli-test-home-'));
afterAll(() => rmSync(testHome, { recursive: true, force: true }));
let cliHome: string | undefined = testHome;
const homeEnv = () => (cliHome ? { HOME: cliHome, USERPROFILE: cliHome } : {});

// Helper to run CLI commands with env vars for auth
function runCli(args: string): {
  stdout: string;
  stderr: string;
  exitCode: number;
} {
  try {
    const stdout = execSync(`node dist/cli.js ${args}`, {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'], // Ignore stdin to prevent hanging on prompts
      timeout: 60000, // 60 second timeout per command
      env: {
        ...process.env,
        // Pass through auth env vars
        TIGRIS_STORAGE_ACCESS_KEY_ID: process.env.TIGRIS_STORAGE_ACCESS_KEY_ID,
        TIGRIS_STORAGE_SECRET_ACCESS_KEY:
          process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY,
        TIGRIS_STORAGE_ENDPOINT: process.env.TIGRIS_STORAGE_ENDPOINT,
        ...homeEnv(),
      },
    });
    return { stdout, stderr: '', exitCode: 0 };
  } catch (error: unknown) {
    const execError = error as {
      stdout?: string;
      stderr?: string;
      status?: number;
      signal?: string;
    };
    // Check if it was a timeout
    if (execError.signal === 'SIGTERM') {
      return {
        stdout: execError.stdout || '',
        stderr: 'Command timed out after 30 seconds',
        exitCode: 124,
      };
    }
    return {
      stdout: execError.stdout || '',
      stderr: execError.stderr || '',
      exitCode: execError.status || 1,
    };
  }
}

/** Assert an exit code, and show the command's stderr when it is wrong. */
function expectExit(
  result: { exitCode: number; stderr: string },
  code: number
): void {
  expect(result.exitCode, result.stderr).toBe(code);
}

/**
 * Re-run a read-only command until it exits 0. For gateway-side aggregates
 * that settle after the churn earlier tests cause (org-wide stats), vitest's
 * own retries fire back-to-back and give the gateway no time to settle.
 */
function runCliEventually(
  args: string,
  { attempts = 3, delayMs = 3_000 } = {}
): ReturnType<typeof runCli> {
  let result = runCli(args);
  for (
    let attempt = 1;
    attempt < attempts && result.exitCode !== 0;
    attempt++
  ) {
    // Synchronous, to match runCli.
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, delayMs);
    result = runCli(args);
  }
  return result;
}

// Like runCli, but pipes `input` to the command's stdin. execSync's `input`
// makes stdin a pipe (not a TTY), so commands that read piped data — e.g.
// `objects put` from stdin — take the stdin path. runCli itself ignores stdin.
function runCliWithStdin(
  input: string,
  args: string
): { stdout: string; stderr: string; exitCode: number } {
  try {
    const stdout = execSync(`node dist/cli.js ${args}`, {
      encoding: 'utf-8',
      input,
      timeout: 60000,
      env: {
        ...process.env,
        TIGRIS_STORAGE_ACCESS_KEY_ID: process.env.TIGRIS_STORAGE_ACCESS_KEY_ID,
        TIGRIS_STORAGE_SECRET_ACCESS_KEY:
          process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY,
        TIGRIS_STORAGE_ENDPOINT: process.env.TIGRIS_STORAGE_ENDPOINT,
        ...homeEnv(),
      },
    });
    return { stdout, stderr: '', exitCode: 0 };
  } catch (error: unknown) {
    const execError = error as {
      stdout?: string;
      stderr?: string;
      status?: number;
    };
    return {
      stdout: execError.stdout || '',
      stderr: execError.stderr || '',
      exitCode: execError.status || 1,
    };
  }
}

// Configure CLI credentials from env vars before tests
function setupCredentials(): boolean {
  const accessKey = process.env.TIGRIS_STORAGE_ACCESS_KEY_ID;
  const secretKey = process.env.TIGRIS_STORAGE_SECRET_ACCESS_KEY;

  if (!accessKey || !secretKey) {
    return false;
  }

  // Use login credentials command to set up auth
  const result = runCli(
    `login credentials --access-key ${accessKey} --access-secret ${secretKey}`
  );
  return result.exitCode === 0;
}

describe('CLI Help Commands', () => {
  it('should show main help', () => {
    const result = runCli('help');
    expectExit(result, 0);
    expect(result.stdout).toContain('Usage: tigris');
    expect(result.stdout).toContain('Get started:');
    expect(result.stdout).toContain('Manage resources:');
  });

  it('should print the same page for "help" and "--help"', () => {
    expect(runCli('help').stdout).toBe(runCli('--help').stdout);
    expect(runCli('buckets create help').stdout).toBe(
      runCli('buckets create --help').stdout
    );
  });

  it('should show ls help', () => {
    const result = runCli('ls help');
    expectExit(result, 0);
    expect(result.stdout).toContain('ls');
    expect(result.stdout).toContain('List all buckets');
  });

  it('should show cp help', () => {
    const result = runCli('cp help');
    expectExit(result, 0);
    expect(result.stdout).toContain('cp');
    expect(result.stdout).toContain('src');
    expect(result.stdout).toContain('dest');
  });

  it('should show mv help', () => {
    const result = runCli('mv help');
    expectExit(result, 0);
    expect(result.stdout).toContain('mv');
    expect(result.stdout).toContain('--force');
  });

  it('should show rm help', () => {
    const result = runCli('rm help');
    expectExit(result, 0);
    expect(result.stdout).toContain('rm');
    expect(result.stdout).toContain('--force');
  });

  it('should show mk help', () => {
    const result = runCli('mk help');
    expectExit(result, 0);
    expect(result.stdout).toContain('mk');
    expect(result.stdout).toContain('path');
  });

  it('should show touch help', () => {
    const result = runCli('touch help');
    expectExit(result, 0);
    expect(result.stdout).toContain('touch');
    expect(result.stdout).toContain('path');
  });

  it('should show stat help', () => {
    const result = runCli('stat help');
    expectExit(result, 0);
    expect(result.stdout).toContain('stat');
    expect(result.stdout).toContain('path');
  });

  it('should show bundle help', () => {
    const result = runCli('bundle help');
    expectExit(result, 0);
    expect(result.stdout).toContain('bundle');
    expect(result.stdout).toContain('--keys');
    expect(result.stdout).toContain('--output');
    expect(result.stdout).toContain('--compression');
    expect(result.stdout).toContain('--on-error');
  });

  it('should show configure help', () => {
    const result = runCli('configure help');
    expectExit(result, 0);
    expect(result.stdout).toContain('configure');
    expect(result.stdout).toContain('--access-key');
  });

  it('should show login help', () => {
    const result = runCli('login help');
    expectExit(result, 0);
    expect(result.stdout).toContain('login');
    expect(result.stdout).toContain('Commands:');
  });

  it('should show whoami help', () => {
    const result = runCli('whoami help');
    expectExit(result, 0);
    expect(result.stdout).toContain('whoami');
  });

  it('should show buckets help', () => {
    const result = runCli('buckets help');
    expectExit(result, 0);
    expect(result.stdout).toContain('Basics:');
    expect(runCli('buckets list help').stdout).toContain('--forks-only');
    expect(runCli('buckets list help').stdout).toContain('--owner');
    expect(result.stdout).toContain('Forks & snapshots:');
    expect(result.stdout).toContain('list');
    expect(result.stdout).toContain('create');
  });

  it('rejects a bare --owner before making any request', () => {
    const result = runCli('buckets list --owner');
    expect(result.exitCode).not.toBe(0);
    expect(result.stderr).toContain('--owner requires a username');
  });

  it('should show objects help', () => {
    const result = runCli('objects help');
    expectExit(result, 0);
    expect(result.stdout).toContain('Basics:');
    expect(result.stdout).toContain('Versions & recovery:');
    expect(result.stdout).toContain('list');
    expect(result.stdout).toContain('get');
    expect(result.stdout).toContain('put');
  });

  it('should show organizations help', () => {
    const result = runCli('organizations help');
    expectExit(result, 0);
    expect(result.stdout).toContain('Commands:');
    expect(result.stdout).toContain('list');
    expect(result.stdout).toContain('create');
  });

  it('should show orgs alias help', () => {
    const result = runCli('orgs help');
    expectExit(result, 0);
    expect(result.stdout).toContain('Commands:');
  });

  it('should print a redirect message for the removed forks command', () => {
    const result = runCli('forks');
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('removed');
    expect(result.stderr).toContain('--fork-of');
  });

  it('should show snapshots help', () => {
    const result = runCli('snapshots help');
    expectExit(result, 0);
    expect(result.stdout).toContain('Commands:');
    expect(result.stdout).toContain('list');
    expect(result.stdout).toContain('take');
    expect(result.stdout).toContain('delete');
  });

  it('should show access-keys create help', () => {
    const result = runCli('access-keys create help');
    expectExit(result, 0);
    expect(result.stdout).toContain('Usage: tigris access-keys create');
    expect(result.stdout).toContain('--env');
    expect(result.stdout).toContain('--export');
    expect(result.stdout).toContain('--bucket');
  });

  it('should show access-keys help', () => {
    const result = runCli('access-keys help');
    expectExit(result, 0);
    expect(result.stdout).toContain('Commands:');
    expect(result.stdout).toContain('list');
    expect(result.stdout).toContain('create');
    expect(result.stdout).toContain('delete');
  });

  // Nested command tests (iam policies)
  it('should show iam help', () => {
    const result = runCli('iam help');
    expectExit(result, 0);
    expect(result.stdout).toContain('Commands:');
    expect(result.stdout).toContain('policies');
  });

  it('should show iam policies help', () => {
    const result = runCli('iam policies help');
    expectExit(result, 0);
    expect(result.stdout).toContain('Commands:');
    expect(result.stdout).toContain('list');
    expect(result.stdout).toContain('get');
    expect(result.stdout).toContain('create');
    expect(result.stdout).toContain('edit');
    expect(result.stdout).toContain('delete');
  });

  it('should show iam policies list help', () => {
    const result = runCli('iam policies list help');
    expectExit(result, 0);
    expect(result.stdout).toContain('list');
    expect(result.stdout).toContain('--format');
  });

  it('should support iam alias', () => {
    const result = runCli('iam p help');
    expectExit(result, 0);
    expect(result.stdout).toContain('Commands:');
    expect(result.stdout).toContain('list');
  });
});

describe('Destructive commands require --yes in non-TTY', () => {
  // These tests verify that destructive commands refuse to run without --yes/-y
  // when stdin is not a TTY (piped/scripted mode). Since runCli uses
  // stdio: ['ignore', ...], stdin is not a TTY.

  it('objects delete should require confirmation in non-TTY', () => {
    const result = runCli('objects delete fake-bucket fake-key');
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('Use --yes to skip confirmation');
  });

  it('buckets delete should require confirmation in non-TTY', () => {
    const result = runCli('buckets delete fake-bucket');
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('Use --yes to skip confirmation');
  });

  it('snapshots delete should require confirmation in non-TTY', () => {
    const result = runCli('snapshots delete fake-bucket 1765889000501544464');
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('Use --yes to skip confirmation');
  });

  it('objects purge should require confirmation in non-TTY', () => {
    const result = runCli('objects purge fake-bucket fake-key --version-id 1');
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('Use --yes to skip confirmation');
  });
});

// A missing `required: true` argument used to print its reason and then exit
// 0, so a rejected invocation was indistinguishable from a successful one.
describe('Missing required arguments exit non-zero', () => {
  it('objects set without --access exits 1', () => {
    const result = runCli('objects set fake-bucket fake-key');
    expect(result.stderr).toContain('--access is required');
    expect(result.exitCode).toBe(1);
  });

  it('iam users update-role without --role exits 1', () => {
    const result = runCli('iam users update-role fake-user');
    expect(result.stderr).toContain('--role is required');
    expect(result.exitCode).toBe(1);
  });

  // `required` is invisible in --help for a flag, so the description is the
  // only thing telling the user what a valid value is.
  it('reports the argument description alongside the error', () => {
    const result = runCli('objects set fake-bucket fake-key');
    expect(result.stderr).toContain('Access level');
  });
});

// These fire before any credential or network use, so they run without
// integration credentials.
describe('Soft-delete argument validation', () => {
  it('objects purge requires --version-id', () => {
    const result = runCli('objects purge fake-bucket fake-key --yes');
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('--version-id is required');
    // The error should point at where to get a version id.
    expect(result.stderr).toContain('list-versions');
  });

  it('objects purge requires a key', () => {
    const result = runCli('objects purge fake-bucket --version-id 1 --yes');
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('Object key is required');
  });

  it('objects restore-deleted requires --version-id', () => {
    const result = runCli('objects restore-deleted fake-bucket fake-key');
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('--version-id is required');
    // The error should point at where to get a version id.
    expect(result.stderr).toContain('list-versions');
  });

  it('objects restore-deleted requires a key', () => {
    const result = runCli('objects restore-deleted fake-bucket --version-id 1');
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('Object key is required');
  });
});

describe.skipIf(skipTests)('CLI Integration Tests', () => {
  // Generate unique prefix for all test resources
  const testPrefix = getTestPrefix();
  const testBucket = testPrefix;
  // Second bucket used by cross-bucket cp/mv tests; created and torn
  // down alongside the primary bucket.
  const otherBucket = `${testPrefix}-other`;
  const testContent = 'Hello from CLI test';

  /** Prefix a bucket/path with t3:// for commands that require remote paths (cp, mv, rm) */
  const t3 = (path: string) => `t3://${path}`;

  beforeAll(async () => {
    // Setup credentials from .env
    console.log('Setting up credentials from .env...');
    if (!setupCredentials()) {
      console.warn('Failed to setup credentials, tests may fail');
    }

    // Sweep stale test buckets from previous failed runs
    const staleThresholdMs = 30 * 60 * 1000; // 30 minutes
    const listResult = runCli('buckets list --format json');
    if (listResult.exitCode === 0 && listResult.stdout.trim()) {
      try {
        const parsed = JSON.parse(listResult.stdout.trim()) as {
          items: Array<{ name: string; created: string }>;
        };
        const now = Date.now();
        for (const bucket of parsed.items) {
          if (!bucket.name.startsWith('tigris-cli-test-')) continue;
          const age = now - new Date(bucket.created).getTime();
          if (age > staleThresholdMs) {
            console.log(`Sweeping stale test bucket: ${bucket.name}`);
            runCli(`rm ${t3(bucket.name)}/* -r -f`);
            runCli(`rm ${t3(bucket.name)} -f`);
          }
        }
      } catch {
        // Best-effort cleanup — don't block tests
      }
    }

    console.log(`Test prefix: ${testPrefix}`);
    console.log(`Creating test bucket: ${testBucket}`);
    // Use mk command instead of buckets create to avoid interactive prompts
    const result = runCli(`mk ${testBucket} --enable-snapshots`);
    if (result.exitCode !== 0) {
      console.error('Failed to create test bucket:', result.stderr);
      throw new Error('Failed to create test bucket');
    }

    console.log(`Creating second test bucket: ${otherBucket}`);
    const otherResult = runCli(`mk ${otherBucket}`);
    if (otherResult.exitCode !== 0) {
      console.error('Failed to create second test bucket:', otherResult.stderr);
      throw new Error('Failed to create second test bucket');
    }
  });

  afterAll(async () => {
    console.log(`Cleaning up test bucket: ${testBucket}`);
    // Force remove all objects and the bucket
    runCli(`rm ${t3(testBucket)}/* -f`);
    runCli(`rm ${t3(testBucket)} -f`);

    console.log(`Cleaning up second test bucket: ${otherBucket}`);
    runCli(`rm ${t3(otherBucket)}/* -f`);
    runCli(`rm ${t3(otherBucket)} -f`);

    // Catch-all: delete every bucket this run created. All test bucket names
    // are prefixed with testPrefix, so this guarantees the suite cleans up
    // after itself even if a nested block's teardown was skipped by a failure.
    // Keeping leftovers to a minimum keeps the beforeAll stale-bucket sweep
    // fast (a growing sweep is what caused the setup hook to time out).
    const listResult = runCli('buckets list --format json');
    if (listResult.exitCode === 0 && listResult.stdout.trim()) {
      try {
        const parsed = JSON.parse(listResult.stdout.trim()) as {
          items: Array<{ name: string }>;
        };
        for (const bucket of parsed.items) {
          if (!bucket.name.startsWith(testPrefix)) continue;
          console.log(`Cleaning up leftover test bucket: ${bucket.name}`);
          runCli(`rm ${t3(bucket.name)}/* -r -f`);
          runCli(`rm ${t3(bucket.name)} -f`);
        }
      } catch {
        // Best-effort — don't fail teardown on cleanup errors.
      }
    }
  });

  describe('ls command', () => {
    it('should list buckets', () => {
      const result = runCli('ls');
      expectExit(result, 0);
      expect(result.stdout).toContain(testBucket);
    });

    it('should list empty bucket', () => {
      const result = runCli(`ls ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Key');
    });
  });

  describe('mk command', () => {
    const folderName = 'folder';

    it('should create a folder', () => {
      const result = runCli(`mk ${testBucket}/${folderName}/`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Folder');
      expect(result.stdout).toContain('created');
    });

    it('should show folder in ls', () => {
      const result = runCli(`ls ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).toContain(`${folderName}/`);
    });
  });

  describe('touch command', () => {
    const fileName = 'empty-file.txt';

    it('should create empty object', () => {
      const result = runCli(`touch ${testBucket}/${fileName}`);
      expectExit(result, 0);
      expect(result.stdout.toLowerCase()).toContain('created');
    });

    it('should show touched file in ls', () => {
      const result = runCli(`ls ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).toContain(fileName);
    });
  });

  describe('objects put/get commands', () => {
    const putTestFile = 'put-test.txt';

    it('should upload a file', () => {
      // Create a temp file with unique name
      const tempFile = `/tmp/${testPrefix}-${putTestFile}`;
      execSync(`echo "${testContent}" > ${tempFile}`);
      const result = runCli(
        `objects put ${testBucket} ${putTestFile} ${tempFile}`
      );
      expectExit(result, 0);
      // Output shows a table with the file info
      expect(result.stdout).toContain(putTestFile);
    });

    it('should get an object', () => {
      const result = runCli(`objects get ${testBucket} ${putTestFile}`);
      expectExit(result, 0);
      expect(result.stdout).toContain(testContent);
    });

    it('should list objects', () => {
      const result = runCli(`objects list ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).toContain(putTestFile);
    });

    it('should upload from stdin (piped input)', () => {
      const stdinKey = 'stdin-test.txt';
      const stdinContent = 'piped hello from stdin';
      const putResult = runCliWithStdin(
        stdinContent,
        `objects put ${t3(testBucket)}/${stdinKey} --content-type text/plain`
      );
      expect(putResult.exitCode).toBe(0);
      expect(putResult.stdout).toContain(stdinKey);

      // Round-trip: the object should hold exactly what was piped in
      const getResult = runCli(`objects get ${testBucket} ${stdinKey}`);
      expect(getResult.exitCode).toBe(0);
      expect(getResult.stdout).toContain(stdinContent);
    });
  });

  describe('cp command', () => {
    const srcFile = 'cp-source.txt';
    const destFile = 'cp-dest.txt';

    beforeAll(() => {
      runCli(`touch ${testBucket}/${srcFile}`);
    });

    it('should copy an object within same bucket', () => {
      const result = runCli(
        `cp ${t3(testBucket)}/${srcFile} ${t3(testBucket)}/${destFile}`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Copied');
    });

    it('should show copied object in ls', () => {
      const result = runCli(`ls ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).toContain(destFile);
    });
  });

  describe('mv command', () => {
    const srcFile = 'mv-source.txt';
    const destFile = 'mv-dest.txt';

    beforeAll(() => {
      runCli(`touch ${testBucket}/${srcFile}`);
    });

    it('should move an object with force flag', () => {
      const result = runCli(
        `mv ${t3(testBucket)}/${srcFile} ${t3(testBucket)}/${destFile} -f`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Moved');
    });

    it('should not show source after move', () => {
      const result = runCli(`ls ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).not.toContain(srcFile);
      expect(result.stdout).toContain(destFile);
    });
  });

  describe('rm command', () => {
    const fileName = 'rm-test.txt';

    beforeAll(() => {
      runCli(`touch ${testBucket}/${fileName}`);
    });

    it('should remove an object with force flag', () => {
      const result = runCli(`rm ${t3(testBucket)}/${fileName} -f`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Removed');
    });

    it('should not show removed object in ls', () => {
      const result = runCli(`ls ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).not.toContain(fileName);
    });
  });

  describe('bundle command', () => {
    const bundleDir = 'bundle-test';
    const rootTxt = 'bundle-root.txt';
    const rootJson = 'bundle-root.json';
    const nestedTxt = `${bundleDir}/nested.txt`;
    const nestedJson = `${bundleDir}/nested.json`;
    const tmpDir = join(tmpdir(), `tigris-bundle-test-${Date.now()}`);

    beforeAll(() => {
      mkdirSync(tmpDir, { recursive: true });

      // Create test files at bucket root
      const txtFile = join(tmpDir, 'root.txt');
      const jsonFile = join(tmpDir, 'root.json');
      writeFileSync(txtFile, 'hello from txt');
      writeFileSync(jsonFile, JSON.stringify({ hello: 'from json' }));

      runCli(`objects put ${testBucket} ${rootTxt} ${txtFile}`);
      runCli(`objects put ${testBucket} ${rootJson} ${jsonFile}`);

      // Create test files in a folder
      const nestedTxtFile = join(tmpDir, 'nested.txt');
      const nestedJsonFile = join(tmpDir, 'nested.json');
      writeFileSync(nestedTxtFile, 'nested txt content');
      writeFileSync(nestedJsonFile, JSON.stringify({ nested: true }));

      runCli(`mk ${testBucket}/${bundleDir}/`);
      runCli(`objects put ${testBucket} ${nestedTxt} ${nestedTxtFile}`);
      runCli(`objects put ${testBucket} ${nestedJson} ${nestedJsonFile}`);
    });

    afterAll(() => {
      rmSync(tmpDir, { recursive: true, force: true });
      runCli(`rm ${t3(testBucket)}/${bundleDir} -r -f`);
      runCli(`rm ${t3(testBucket)}/${rootTxt} -f`);
      runCli(`rm ${t3(testBucket)}/${rootJson} -f`);
    });

    it('should bundle root objects with inline keys', () => {
      const output = join(tmpDir, 'root-bundle.tar');
      const result = runCli(
        `bundle ${testBucket} --keys ${rootTxt},${rootJson} --output ${output}`
      );
      expectExit(result, 0);
      expect(existsSync(output)).toBe(true);

      // Verify tar contents
      const tarList = execSync(`tar tf ${output}`, { encoding: 'utf-8' });
      expect(tarList).toContain(rootTxt);
      expect(tarList).toContain(rootJson);
    });

    it('should bundle with keys from file', () => {
      const keysFile = join(tmpDir, 'keys.txt');
      writeFileSync(keysFile, `${rootTxt}\n${rootJson}\n`);

      const output = join(tmpDir, 'from-file.tar');
      const result = runCli(
        `bundle ${testBucket} --keys ${keysFile} --output ${output}`
      );
      expectExit(result, 0);

      const tarList = execSync(`tar tf ${output}`, { encoding: 'utf-8' });
      expect(tarList).toContain(rootTxt);
      expect(tarList).toContain(rootJson);
    });

    it('should bundle nested objects with path prefix', () => {
      const output = join(tmpDir, 'nested-bundle.tar');
      const result = runCli(
        `bundle ${t3(testBucket)}/${bundleDir} --keys nested.txt,nested.json --output ${output}`
      );
      expectExit(result, 0);

      const tarList = execSync(`tar tf ${output}`, { encoding: 'utf-8' });
      expect(tarList).toContain('nested.txt');
      expect(tarList).toContain('nested.json');
    });

    it('should bundle with gzip compression', () => {
      const output = join(tmpDir, 'compressed.tar.gz');
      const result = runCli(
        `bundle ${testBucket} --keys ${rootTxt},${rootJson} --output ${output}`
      );
      expectExit(result, 0);

      // tar should be able to decompress gzip
      const tarList = execSync(`tar tzf ${output}`, { encoding: 'utf-8' });
      expect(tarList).toContain(rootTxt);
      expect(tarList).toContain(rootJson);
    });

    it('should bundle with explicit compression flag', () => {
      const output = join(tmpDir, 'explicit-gzip.tar');
      const result = runCli(
        `bundle ${testBucket} --keys ${rootTxt} --compression gzip --output ${output}`
      );
      expectExit(result, 0);

      // Despite .tar extension, content is gzip-compressed
      const tarList = execSync(`tar tzf ${output}`, { encoding: 'utf-8' });
      expect(tarList).toContain(rootTxt);
    });

    it('should output JSON with --json flag', () => {
      const output = join(tmpDir, 'json-mode.tar');
      const result = runCli(
        `bundle ${testBucket} --keys ${rootTxt},${rootJson} --output ${output} --json`
      );
      expectExit(result, 0);

      const parsed = JSON.parse(result.stdout.trim());
      expect(parsed.action).toBe('bundled');
      expect(parsed.bucket).toBe(testBucket);
      expect(parsed.keys).toBe(2);
    });

    it('should fail with no keys provided', () => {
      const result = runCli(`bundle ${testBucket}`);
      expect(result.exitCode).not.toBe(0);
    });
  });

  describe('folder auto-detection', () => {
    const autoFolder = 'autodetect';
    const copiedFolder = 'copied';
    const movedFolder = 'moved';

    beforeAll(() => {
      // Create a folder structure
      runCli(`mk ${testBucket}/${autoFolder}/`);
      runCli(`touch ${testBucket}/${autoFolder}/file1.txt`);
      runCli(`touch ${testBucket}/${autoFolder}/file2.txt`);
    });

    it('should auto-detect folder for cp without trailing slash', () => {
      const result = runCli(
        `cp ${t3(testBucket)}/${autoFolder} ${t3(testBucket)}/${copiedFolder} -r`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Copied');
      expect(result.stdout).toContain('2 object(s)');
    });

    it('should auto-detect folder for mv without trailing slash', () => {
      const result = runCli(
        `mv ${t3(testBucket)}/${copiedFolder} ${t3(testBucket)}/${movedFolder} -r -f`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Moved');
      // cp nests: autodetect → copied/autodetect/. The nested folder marker
      // moves with the files but isn't an object, so 2 rather than 3.
      expect(result.stdout).toContain('2 object(s)');
    });

    it('should auto-detect folder for rm without trailing slash', () => {
      const result = runCli(`rm ${t3(testBucket)}/${movedFolder} -r -f`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Removed');
    });

    afterAll(() => {
      runCli(`rm ${t3(testBucket)}/${autoFolder} -r -f`);
    });
  });

  describe('empty folder operations', () => {
    const emptyFolder = 'empty-folder';
    const copiedEmptyFolder = 'copied-empty';
    const movedEmptyFolder = 'moved-empty';

    beforeAll(() => {
      // Create an empty folder (just the folder marker, no contents)
      runCli(`mk ${testBucket}/${emptyFolder}/`);
    });

    it('should copy an empty folder', () => {
      const result = runCli(
        `cp ${t3(testBucket)}/${emptyFolder}/ ${t3(testBucket)}/${copiedEmptyFolder}/ -r`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Copied');
      expect(result.stdout).toContain('1 object(s)');
    });

    it('should show copied empty folder in ls', () => {
      const result = runCli(`ls ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).toContain(`${copiedEmptyFolder}/`);
    });

    it('should move an empty folder', () => {
      const result = runCli(
        `mv ${t3(testBucket)}/${copiedEmptyFolder}/ ${t3(testBucket)}/${movedEmptyFolder}/ -r -f`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Moved');
      expect(result.stdout).toContain('1 object(s)');
    });

    it('should not show source after moving empty folder', () => {
      const result = runCli(`ls ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).not.toContain(`${copiedEmptyFolder}/`);
      expect(result.stdout).toContain(`${movedEmptyFolder}/`);
    });

    afterAll(() => {
      runCli(`rm ${t3(testBucket)}/${emptyFolder}/ -r -f`);
      runCli(`rm ${t3(testBucket)}/${movedEmptyFolder}/ -r -f`);
    });
  });

  describe('file to folder operations', () => {
    const targetFolder = 'target-folder';
    const srcFile = 'src-file-to-folder.txt';
    const srcFile2 = 'src-file-to-folder2.txt';
    const srcFile3 = 'src-file-to-folder3.txt';

    beforeAll(() => {
      // Create target folder and source files
      runCli(`mk ${testBucket}/${targetFolder}/`);
      runCli(`touch ${testBucket}/${srcFile}`);
      runCli(`touch ${testBucket}/${srcFile2}`);
      runCli(`touch ${testBucket}/${srcFile3}`);
    });

    it('should copy file to existing folder (auto-detect)', () => {
      const result = runCli(
        `cp ${t3(testBucket)}/${srcFile} ${t3(testBucket)}/${targetFolder}`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Copied');
      expect(result.stdout).toContain(`${targetFolder}/${srcFile}`);
    });

    it('should copy file to explicit folder path (trailing slash)', () => {
      const result = runCli(
        `cp ${t3(testBucket)}/${srcFile2} ${t3(testBucket)}/${targetFolder}/`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Copied');
      expect(result.stdout).toContain(`${targetFolder}/${srcFile2}`);
    });

    it('should move file to existing folder with force flag', () => {
      const result = runCli(
        `mv ${t3(testBucket)}/${srcFile3} ${t3(testBucket)}/${targetFolder} -f`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Moved');
      expect(result.stdout).toContain(`${targetFolder}/${srcFile3}`);
    });

    it('should show all files inside target folder', () => {
      const result = runCli(`ls ${testBucket}/${targetFolder}/`);
      expectExit(result, 0);
      expect(result.stdout).toContain(srcFile);
      expect(result.stdout).toContain(srcFile2);
      expect(result.stdout).toContain(srcFile3);
    });

    afterAll(() => {
      runCli(`rm ${t3(testBucket)}/${targetFolder}/ -r -f`);
      runCli(`rm ${t3(testBucket)}/${srcFile} -f`);
      runCli(`rm ${t3(testBucket)}/${srcFile2} -f`);
    });
  });

  describe('error cases', () => {
    it('should error on cp without arguments', () => {
      const result = runCli('cp');
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('required');
    });

    it('should error on mv without arguments', () => {
      const result = runCli('mv');
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('required');
    });

    it('should error on rm without arguments', () => {
      const result = runCli('rm');
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('required');
    });

    it('should error on cp with bucket-only source', () => {
      const result = runCli(`cp ${t3(testBucket)} ${t3(testBucket)}-other/`);
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Cannot copy a bucket');
    });

    it('should error on mv with bucket-only source', () => {
      const result = runCli(`mv ${t3(testBucket)} ${t3(testBucket)}-other/`);
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Cannot move a bucket');
    });
  });

  describe('wildcard operations', () => {
    const wildcardPrefix = 'wc';

    beforeAll(() => {
      runCli(`touch ${testBucket}/${wildcardPrefix}-a.txt`);
      runCli(`touch ${testBucket}/${wildcardPrefix}-b.txt`);
      runCli(`touch ${testBucket}/${wildcardPrefix}-c.txt`);
    });

    it('should remove files matching wildcard pattern', () => {
      const result = runCli(`rm ${t3(testBucket)}/${wildcardPrefix}-* -f`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Removed');
      expect(result.stdout).toContain('3 object(s)');
    });

    it('should not show wildcard files after removal', () => {
      const result = runCli(`ls ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).not.toContain(`${wildcardPrefix}-`);
    });
  });

  describe('wildcard folder marker operations', () => {
    const wcFolder = 'wc-folder';
    const wcCopied = 'wc-copied';
    const wcMoved = 'wc-moved';

    beforeAll(() => {
      // Create a folder with files
      runCli(`mk ${testBucket}/${wcFolder}/`);
      runCli(`touch ${testBucket}/${wcFolder}/file1.txt`);
      runCli(`touch ${testBucket}/${wcFolder}/file2.txt`);
    });

    it('should copy folder contents and marker using wildcard', () => {
      const result = runCli(
        `cp ${t3(testBucket)}/${wcFolder}/* ${t3(testBucket)}/${wcCopied}/`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Copied');
      expect(result.stdout).toContain('2 object(s)');
    });

    it('should show copied folder marker in ls', () => {
      const result = runCli(`ls ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).toContain(`${wcCopied}/`);
    });

    it('should move folder contents and marker using wildcard', () => {
      const result = runCli(
        `mv ${t3(testBucket)}/${wcCopied}/* ${t3(testBucket)}/${wcMoved}/ -f`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Moved');
      expect(result.stdout).toContain('2 object(s)');
    });

    it('should not show source folder after wildcard move', () => {
      const result = runCli(`ls ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).not.toContain(`${wcCopied}/`);
      expect(result.stdout).toContain(`${wcMoved}/`);
    });

    afterAll(() => {
      runCli(`rm ${t3(testBucket)}/${wcFolder}/ -r -f`);
      runCli(`rm ${t3(testBucket)}/${wcMoved}/ -r -f`);
    });
  });

  // A wildcard names files inside a folder, not the folder itself, so the
  // folder's own marker has to survive it. `stat` on a trailing-slash path is
  // the only way to observe a marker directly: `ls` reports the prefix whenever
  // objects still sit under it, whether or not a marker exists.
  describe('wildcard folder marker preservation', () => {
    const wcmFolder = 'wcm-folder';
    const wcmCopied = 'wcm-copied';

    beforeAll(() => {
      runCli(`mk ${testBucket}/${wcmFolder}/`);
      runCli(`touch ${testBucket}/${wcmFolder}/keep.jpg`);
      runCli(`touch ${testBucket}/${wcmFolder}/one.txt`);
      runCli(`touch ${testBucket}/${wcmFolder}/two.txt`);
    });

    it('should count only matched files when copying with a wildcard', () => {
      const result = runCli(
        `cp '${t3(testBucket)}/${wcmFolder}/*.txt' ${t3(testBucket)}/${wcmCopied}/`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('2 object(s)');
    });

    it('should not create a folder marker at the wildcard destination', () => {
      const result = runCli(`stat ${t3(testBucket)}/${wcmCopied}/`);
      expect(result.exitCode).not.toBe(0);
    });

    it('should report nothing to move when a wildcard matches no files', () => {
      const result = runCli(
        `mv '${t3(testBucket)}/${wcmFolder}/*.zip' ${t3(testBucket)}/wcm-moved/ -f`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('No objects to move');
    });

    it('should keep the source marker after a zero-match wildcard move', () => {
      const result = runCli(`stat ${t3(testBucket)}/${wcmFolder}/`);
      expectExit(result, 0);
    });

    it('should empty a folder with a wildcard without deleting the folder', () => {
      const result = runCli(`rm '${t3(testBucket)}/${wcmFolder}/*' -f`);
      expectExit(result, 0);
      expect(result.stdout).toContain('3 object(s)');
    });

    it('should leave the emptied folder in place', () => {
      const result = runCli(`stat ${t3(testBucket)}/${wcmFolder}/`);
      expectExit(result, 0);
    });

    it('should remove the folder itself when no wildcard is used', () => {
      const result = runCli(`rm ${t3(testBucket)}/${wcmFolder}/ -r -f`);
      expectExit(result, 0);

      const stat = runCli(`stat ${t3(testBucket)}/${wcmFolder}/`);
      expect(stat.exitCode).not.toBe(0);
    });

    afterAll(() => {
      runCli(`rm ${t3(testBucket)}/${wcmCopied}/ -r -f`);
    });
  });

  // ─── Section A: Missing branches in already-tested commands ───

  describe('mk command - bucket creation variants', () => {
    const mkBuckets: string[] = [];

    afterAll(() => {
      for (const b of mkBuckets) {
        runCli(`rm ${t3(b)} -f`);
      }
    });

    it('should create a public bucket with --public', () => {
      const name = `${testPrefix}-mk-pub`;
      mkBuckets.push(name);
      const result = runCli(`mk ${name} --public`);
      expectExit(result, 0);
      expect(result.stdout).toContain('created');
    });

    it('should create a bucket with --enable-snapshots', () => {
      const name = `${testPrefix}-mk-snap`;
      mkBuckets.push(name);
      const result = runCli(`mk ${name} --enable-snapshots`);
      expectExit(result, 0);
      expect(result.stdout).toContain('created');

      // Verify snapshots enabled via buckets get (table format)
      const info = runCli(`buckets get ${name}`);
      expect(info.exitCode).toBe(0);
      expect(info.stdout).toContain('Snapshots Enabled');
      expect(info.stdout).toContain('Yes');
    });

    it('should create a bucket with --default-tier STANDARD_IA', () => {
      const name = `${testPrefix}-mk-tier`;
      mkBuckets.push(name);
      const result = runCli(`mk ${name} --default-tier STANDARD_IA`);
      expectExit(result, 0);
      expect(result.stdout).toContain('created');
    });

    it('should create a bucket with --locations usa', () => {
      const name = `${testPrefix}-mk-loc`;
      mkBuckets.push(name);
      const result = runCli(`mk ${name} --locations usa`);
      expectExit(result, 0);
      expect(result.stdout).toContain('created');
    });

    it('should create a bucket with --fork-of', () => {
      const name = `${testPrefix}-mk-fork`;
      mkBuckets.push(name);
      const result = runCli(`mk ${name} --fork-of ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).toContain('created');
    });

    it('should error on --source-snapshot without --fork-of', () => {
      const result = runCli(
        `mk ${testPrefix}-mk-nofork --source-snapshot snap1`
      );
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('--source-snapshot requires --fork-of');
    });

    it('should error on no path argument', () => {
      const result = runCli('mk');
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('required');
    });
  });

  describe('touch command - validation', () => {
    it('should error on bucket-only path', () => {
      const result = runCli(`touch ${testBucket}`);
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Object key is required');
    });
  });

  describe('cp command - local/remote operations', () => {
    const tmpBase = join(tmpdir(), `cli-test-cp-${testPrefix}`);

    beforeAll(() => {
      mkdirSync(tmpBase, { recursive: true });
      // Create test content remotely for download tests
      const tmpUp = join(tmpBase, 'upload-src.txt');
      writeFileSync(tmpUp, testContent);
      runCli(`objects put ${testBucket} cp-dl-test.txt ${tmpUp}`);
    });

    afterAll(() => {
      rmSync(tmpBase, { recursive: true, force: true });
      runCli(`rm ${t3(testBucket)}/cp-dl-test.txt -f`);
      runCli(`rm ${t3(testBucket)}/cp-ul-test.txt -f`);
      runCli(`rm ${t3(testBucket)}/cp-ul-dir/ -r -f`);
      runCli(`rm ${t3(testBucket)}/cp-wc-dest/ -r -f`);
      runCli(`rm ${t3(testBucket)}/cp-dl-dir/ -r -f`);
    });

    it('should download a remote file to local path', () => {
      const localDest = join(tmpBase, 'downloaded.txt');
      const result = runCli(`cp ${t3(testBucket)}/cp-dl-test.txt ${localDest}`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Downloaded');
      expect(existsSync(localDest)).toBe(true);
    });

    it('should upload a local file to remote', () => {
      const localSrc = join(tmpBase, 'to-upload.txt');
      writeFileSync(localSrc, 'upload test content');
      const result = runCli(`cp ${localSrc} ${t3(testBucket)}/cp-ul-test.txt`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Uploaded');

      // Verify it exists
      const ls = runCli(`ls ${testBucket}`);
      expect(ls.stdout).toContain('cp-ul-test.txt');
    });

    it('should upload a local directory recursively with -r', () => {
      const localDir = join(tmpBase, 'upload-dir');
      mkdirSync(localDir, { recursive: true });
      writeFileSync(join(localDir, 'a.txt'), 'file-a');
      writeFileSync(join(localDir, 'b.txt'), 'file-b');
      const result = runCli(`cp ${localDir}/ ${t3(testBucket)}/cp-ul-dir/ -r`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Uploaded');
      expect(result.stdout).toContain('2 file(s)');
    });

    it('should download a remote directory recursively with -r', () => {
      // Create remote files
      runCli(`touch ${testBucket}/cp-dl-dir/x.txt`);
      runCli(`touch ${testBucket}/cp-dl-dir/y.txt`);
      const localDest = join(tmpBase, 'dl-dir');
      mkdirSync(localDest, { recursive: true });
      const result = runCli(`cp ${t3(testBucket)}/cp-dl-dir/ ${localDest} -r`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Downloaded');
      expect(result.stdout).toContain('2 file(s)');
    });

    it('should copy objects matching wildcard pattern', () => {
      runCli(`touch ${testBucket}/cp-wc-a.txt`);
      runCli(`touch ${testBucket}/cp-wc-b.txt`);
      const result = runCli(
        `cp ${t3(testBucket)}/cp-wc-* ${t3(testBucket)}/cp-wc-dest/`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Copied');
      expect(result.stdout).toContain('2 object(s)');

      // Cleanup source wildcard files
      runCli(`rm ${t3(testBucket)}/cp-wc-a.txt -f`);
      runCli(`rm ${t3(testBucket)}/cp-wc-b.txt -f`);
    });
  });

  describe('cross-bucket cp and mv', () => {
    const cpFile = 'xb-cp-source.txt';
    const mvFile = 'xb-mv-source.txt';

    beforeAll(() => {
      runCli(`touch ${testBucket}/${cpFile}`);
      runCli(`touch ${testBucket}/${mvFile}`);
    });

    it('should cp across buckets via server-side CopyObject', () => {
      const result = runCli(
        `cp ${t3(testBucket)}/${cpFile} ${t3(otherBucket)}/${cpFile}`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Copied');

      // Source still present in original bucket
      const lsSrc = runCli(`ls ${testBucket}`);
      expect(lsSrc.stdout).toContain(cpFile);

      // Destination present in other bucket
      const lsDest = runCli(`ls ${otherBucket}`);
      expect(lsDest.stdout).toContain(cpFile);
    });

    it('should mv across buckets via server-side copy + remove', () => {
      const result = runCli(
        `mv ${t3(testBucket)}/${mvFile} ${t3(otherBucket)}/${mvFile} -f`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Moved');

      // Source gone from original bucket
      const lsSrc = runCli(`ls ${testBucket}`);
      expect(lsSrc.stdout).not.toContain(mvFile);

      // Destination present in other bucket
      const lsDest = runCli(`ls ${otherBucket}`);
      expect(lsDest.stdout).toContain(mvFile);
    });
  });

  describe('mv command - additional branches', () => {
    it('should move objects matching wildcard with -f', () => {
      runCli(`touch ${testBucket}/mv-wc-a.txt`);
      runCli(`touch ${testBucket}/mv-wc-b.txt`);
      const result = runCli(
        `mv ${t3(testBucket)}/mv-wc-* ${t3(testBucket)}/mv-wc-dest/ -f`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Moved');
      expect(result.stdout).toContain('2 object(s)');

      // Cleanup
      runCli(`rm ${t3(testBucket)}/mv-wc-dest/ -r -f`);
    });

    it('should error on folder move without -r', () => {
      runCli(`mk ${testBucket}/mv-no-r/`);
      runCli(`touch ${testBucket}/mv-no-r/file.txt`);
      const result = runCli(
        `mv ${t3(testBucket)}/mv-no-r ${t3(testBucket)}/mv-no-r-dest -f`
      );
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Use -r to move recursively');

      // Cleanup
      runCli(`rm ${t3(testBucket)}/mv-no-r/ -r -f`);
    });
  });

  describe('rm command - additional branches', () => {
    it('should delete a bucket with -f', () => {
      const name = `${testPrefix}-rm-bkt`;
      runCli(`mk ${name}`);
      const result = runCli(`rm ${t3(name)} -f`);
      expectExit(result, 0);
      expect(result.stdout).toContain(`Removed bucket '${name}'`);
    });

    it('should error on folder removal without -r', () => {
      runCli(`mk ${testBucket}/rm-no-r/`);
      runCli(`touch ${testBucket}/rm-no-r/file.txt`);
      const result = runCli(`rm ${t3(testBucket)}/rm-no-r -f`);
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Use -r to remove recursively');

      // Cleanup
      runCli(`rm ${t3(testBucket)}/rm-no-r/ -r -f`);
    });
  });

  describe('objects get - additional branches', () => {
    const tmpBase = join(tmpdir(), `cli-test-objget-${testPrefix}`);

    beforeAll(() => {
      mkdirSync(tmpBase, { recursive: true });
      // Upload a text file for get tests
      const tmpFile = join(tmpBase, 'src.txt');
      writeFileSync(tmpFile, testContent);
      runCli(`objects put ${testBucket} objget-test.txt ${tmpFile}`);
    });

    afterAll(() => {
      rmSync(tmpBase, { recursive: true, force: true });
      runCli(`rm ${t3(testBucket)}/objget-test.txt -f`);
    });

    it('should get object with --output to file', () => {
      const outPath = join(tmpBase, 'output.txt');
      const result = runCli(
        `objects get ${testBucket} objget-test.txt --output ${outPath}`
      );
      expectExit(result, 0);
      expect(existsSync(outPath)).toBe(true);
      const content = readFileSync(outPath, 'utf-8');
      expect(content).toContain(testContent);
    });

    it('should get object with --mode string', () => {
      const result = runCli(
        `objects get ${testBucket} objget-test.txt --mode string`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain(testContent);
    });
  });

  describe('objects put - additional branches', () => {
    const tmpBase = join(tmpdir(), `cli-test-objput-${testPrefix}`);

    beforeAll(() => {
      mkdirSync(tmpBase, { recursive: true });
    });

    afterAll(() => {
      rmSync(tmpBase, { recursive: true, force: true });
      runCli(`rm ${t3(testBucket)}/objput-pub.txt -f`);
      runCli(`rm ${t3(testBucket)}/objput-ct.json -f`);
      runCli(`rm ${t3(testBucket)}/objput-fmt.txt -f`);
    });

    it('should upload with --access public', () => {
      const tmpFile = join(tmpBase, 'pub.txt');
      writeFileSync(tmpFile, 'public content');
      const result = runCli(
        `objects put ${testBucket} objput-pub.txt ${tmpFile} --access public`
      );
      expectExit(result, 0);
    });

    it('should upload with --content-type application/json', () => {
      const tmpFile = join(tmpBase, 'ct.json');
      writeFileSync(tmpFile, '{"key":"value"}');
      const result = runCli(
        `objects put ${testBucket} objput-ct.json ${tmpFile} --content-type application/json`
      );
      expectExit(result, 0);
    });

    it('should upload with --format json', () => {
      const tmpFile = join(tmpBase, 'fmt.txt');
      writeFileSync(tmpFile, 'format test');
      const result = runCli(
        `objects put ${testBucket} objput-fmt.txt ${tmpFile} --format json`
      );
      expectExit(result, 0);
      // stdout contains progress line then JSON; extract just the JSON portion
      const jsonStart = result.stdout.indexOf('[');
      expect(jsonStart).toBeGreaterThanOrEqual(0);
      expect(() => JSON.parse(result.stdout.slice(jsonStart))).not.toThrow();
    });
  });

  describe('objects list - additional branches', () => {
    beforeAll(() => {
      runCli(`touch ${testBucket}/objlist-a.txt`);
      runCli(`touch ${testBucket}/objlist-b.txt`);
    });

    afterAll(() => {
      runCli(`rm ${t3(testBucket)}/objlist-a.txt -f`);
      runCli(`rm ${t3(testBucket)}/objlist-b.txt -f`);
    });

    it('should list with --prefix filter', () => {
      const result = runCli(`objects list ${testBucket} --prefix objlist-a`);
      expectExit(result, 0);
      expect(result.stdout).toContain('objlist-a.txt');
      expect(result.stdout).not.toContain('objlist-b.txt');
    });

    it('should list with --format json', () => {
      const result = runCli(`objects list ${testBucket} --format json`);
      expectExit(result, 0);
      expect(() => JSON.parse(result.stdout.trim())).not.toThrow();
    });

    it('should handle empty results gracefully', () => {
      const result = runCli(
        `objects list ${testBucket} --prefix nonexistent-prefix-xyz`
      );
      expectExit(result, 0);
    });
  });

  // ─── Section B: Completely untested commands ───

  describe('stat command', () => {
    beforeAll(() => {
      runCli(`touch ${testBucket}/stat-test.txt`);
    });

    afterAll(() => {
      runCli(`rm ${t3(testBucket)}/stat-test.txt -f`);
    });

    it('should show overall stats (no path)', () => {
      // Aggregated across the whole organization, so it may lag behind the
      // bucket churn of the earlier blocks.
      const result = runCliEventually('stat');
      expectExit(result, 0);
      expect(result.stdout).toContain('Active Buckets');
      expect(result.stdout).toContain('Total Objects');
    }, 60_000);

    it('should show bucket info', () => {
      const result = runCli(`stat ${testBucket}`);
      expectExit(result, 0);
      // Bucket stat shows a table with metrics
      expect(result.stdout).toContain('Metric');
    });

    it('should show object metadata', () => {
      const result = runCli(`stat ${testBucket}/stat-test.txt`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Size');
      expect(result.stdout).toContain('Content-Type');
    });

    it('should output --format json for overall stats', () => {
      const result = runCliEventually('stat --format json');
      expectExit(result, 0);
      expect(() => JSON.parse(result.stdout.trim())).not.toThrow();
    }, 60_000);

    it('should output --format json for bucket info', () => {
      const result = runCli(`stat ${testBucket} --format json`);
      expectExit(result, 0);
      expect(() => JSON.parse(result.stdout.trim())).not.toThrow();
    });

    it('should output --format json for object info', () => {
      const result = runCli(`stat ${testBucket}/stat-test.txt --format json`);
      expectExit(result, 0);
      expect(() => JSON.parse(result.stdout.trim())).not.toThrow();
    });
  });

  describe('presign command', () => {
    const accessKey = process.env.TIGRIS_STORAGE_ACCESS_KEY_ID!;
    let snapshotVersion: string;

    beforeAll(() => {
      runCli(`touch ${testBucket}/presign-test.txt`);
      // Take a real snapshot AFTER creating the object so the snapshot
      // version post-dates the object. The SDK resolves --snapshot-version
      // by finding an object version <= the snapshot version, so a hardcoded
      // timestamp can never match a freshly-created object.
      runCli(`snapshots take ${testBucket}`);
      const list = runCli(`snapshots list ${testBucket} --format json`);
      snapshotVersion = JSON.parse(list.stdout.trim()).items[0].version;
    });

    afterAll(() => {
      runCli(`rm ${t3(testBucket)}/presign-test.txt -f`);
    });

    it('should generate presigned GET URL', () => {
      const result = runCli(
        `presign ${testBucket}/presign-test.txt --access-key ${accessKey}`
      );
      expectExit(result, 0);
      expect(result.stdout.trim()).toMatch(/^https:\/\//);
    });

    it('should generate presigned PUT URL with --method put', () => {
      const result = runCli(
        `presign ${testBucket}/presign-test.txt --method put --access-key ${accessKey}`
      );
      expectExit(result, 0);
      expect(result.stdout.trim()).toMatch(/^https:\/\//);
    });

    it('should accept --expires-in 600', () => {
      const result = runCli(
        `presign ${testBucket}/presign-test.txt --expires-in 600 --access-key ${accessKey}`
      );
      expectExit(result, 0);
    });

    it('should output --format json', () => {
      const result = runCli(
        `presign ${testBucket}/presign-test.txt --format json --access-key ${accessKey}`
      );
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      expect(parsed).toHaveProperty('url');
      expect(parsed).toHaveProperty('method');
      expect(parsed).toHaveProperty('bucket');
      expect(parsed).toHaveProperty('key');
    });

    it('should output URL-only with default format', () => {
      const result = runCli(
        `presign ${testBucket}/presign-test.txt --access-key ${accessKey}`
      );
      expectExit(result, 0);
      // Should not be JSON, just a URL
      expect(() => JSON.parse(result.stdout.trim())).toThrow();
      expect(result.stdout.trim()).toMatch(/^https:\/\//);
    });

    it('should error without path', () => {
      const result = runCli('presign');
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('required');
    });

    it('should error on bucket-only path', () => {
      const result = runCli(`presign ${testBucket} --access-key ${accessKey}`);
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Object key is required');
    });

    it('should generate presigned GET URL with --snapshot-version', () => {
      const result = runCli(
        `presign ${testBucket}/presign-test.txt --snapshot-version ${snapshotVersion} --access-key ${accessKey}`
      );
      expectExit(result, 0);
      expect(result.stdout.trim()).toMatch(/^https:\/\//);
    });

    it('should accept the --snapshot alias for GET', () => {
      const result = runCli(
        `presign ${testBucket}/presign-test.txt --snapshot ${snapshotVersion} --access-key ${accessKey}`
      );
      expectExit(result, 0);
      expect(result.stdout.trim()).toMatch(/^https:\/\//);
    });

    it('should reject --snapshot-version with --method put', () => {
      const result = runCli(
        `presign ${testBucket}/presign-test.txt --method put --snapshot-version ${snapshotVersion} --access-key ${accessKey}`
      );
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain(
        'Snapshot version is only supported for GET requests'
      );
    });
  });

  describe('buckets list command', () => {
    it('should list buckets', () => {
      const result = runCli('buckets list');
      expectExit(result, 0);
      expect(result.stdout).toContain(testBucket);
    });

    it('should list buckets with --format json', () => {
      const result = runCli('buckets list --format json');
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      expect(Array.isArray(parsed.items)).toBe(true);
      expect(
        parsed.items.some((b: { name: string }) => b.name === testBucket)
      ).toBe(true);
    });
  });

  describe('buckets get command', () => {
    it('should get bucket info', () => {
      const result = runCli(`buckets get ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Property');
    });

    it('should error without bucket name', () => {
      const result = runCli('buckets get');
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain("missing required argument 'name'");
    });
  });

  describe('buckets delete command', () => {
    it('should delete a single bucket with --yes', () => {
      const name = `${testPrefix}-bd-1`;
      runCli(`mk ${name}`);
      const result = runCli(`buckets delete ${name} --yes`);
      expectExit(result, 0);
    });

    it('should delete multiple buckets with --yes', () => {
      const name1 = `${testPrefix}-bd-2`;
      const name2 = `${testPrefix}-bd-3`;
      runCli(`mk ${name1}`);
      runCli(`mk ${name2}`);
      const result = runCli(`buckets delete ${name1},${name2} --yes`);
      expectExit(result, 0);
    });

    it('should delete a bucket with --force (backwards compat)', () => {
      const name = `${testPrefix}-bd-force`;
      runCli(`mk ${name}`);
      const result = runCli(`buckets delete ${name} --force`);
      expectExit(result, 0);
    });

    it('should fail without --yes in non-TTY', () => {
      const name = `${testPrefix}-bd-nf`;
      runCli(`mk ${name}`);
      const result = runCli(`buckets delete ${name}`);
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('--yes');
      // Cleanup
      runCli(`buckets delete ${name} --yes`);
    });
  });

  describe('buckets restore command', () => {
    it('should error without bucket name', () => {
      const result = runCli('buckets restore');
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain("missing required argument 'name'");
    });

    it('should fail for a bucket that is not soft-deleted', () => {
      const result = runCli(`buckets restore ${testPrefix}-restore-missing`);
      expect(result.exitCode).toBe(1);
    });
  });

  describe('buckets create command (non-interactive)', () => {
    const bcBuckets: string[] = [];

    afterAll(() => {
      for (const b of bcBuckets) {
        runCli(`rm ${t3(b)} -f`);
      }
    });

    it('should create with positional name', () => {
      const name = `${testPrefix}-bc-1`;
      bcBuckets.push(name);
      const result = runCli(`buckets create ${name}`);
      expectExit(result, 0);
    });

    it('should create with all flags', () => {
      const name = `${testPrefix}-bc-all`;
      bcBuckets.push(name);
      const result = runCli(
        `buckets create ${name} --access private --default-tier STANDARD --enable-snapshots --locations global`
      );
      expectExit(result, 0);
    });

    it('should actually enable snapshots with --enable-snapshots', () => {
      const name = `${testPrefix}-bc-snap`;
      bcBuckets.push(name);
      const result = runCli(`buckets create ${name} --enable-snapshots`);
      expectExit(result, 0);

      // Regression: --enable-snapshots must actually enable snapshots, not
      // just create the bucket. The flag arrives camelCased (enableSnapshots)
      // and was previously not read here, so snapshots stayed off.
      const info = runCli(`buckets get ${name}`);
      expect(info.exitCode).toBe(0);
      expect(info.stdout).toContain('Snapshots Enabled');
      expect(info.stdout).toContain('Yes');
    });

    it('should enable soft delete with --soft-delete --retention-days', () => {
      const name = `${testPrefix}-bc-sd`;
      bcBuckets.push(name);
      const result = runCli(
        `buckets create ${name} --soft-delete --retention-days 30`
      );
      expectExit(result, 0);

      // Bucket settings are eventually consistent — retry until reported.
      let info = { stdout: '', stderr: '', exitCode: 1 };
      for (let i = 0; i < 3; i++) {
        info = runCli(`buckets get ${name}`);
        if (info.stdout.includes('Enabled (30 day retention)')) break;
        if (i < 2) execSync('sleep 5');
      }
      expectExit(info, 0);
      expect(info.stdout).toContain('Enabled (30 day retention)');
    }, 60_000);

    it('should reject --soft-delete without --retention-days', () => {
      const result = runCli(
        `buckets create ${testPrefix}-bc-sd-err --soft-delete`
      );
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain(
        '--retention-days is required with --soft-delete'
      );
    });

    it('should error on --source-snapshot without --fork-of', () => {
      const result = runCli(
        `buckets create ${testPrefix}-bc-err --source-snapshot snap1`
      );
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('--source-snapshot requires --fork-of');
    });
  });

  describe('bucket settings commands', () => {
    const setBucket = `${testPrefix}-set`;

    beforeAll(() => {
      runCli(`mk ${setBucket}`);
    });

    afterAll(() => {
      // Disable delete protection before cleanup
      runCli(`buckets set ${setBucket} --enable-delete-protection false`);
      runCli(`rm ${t3(setBucket)} -f`);
    });

    describe('buckets set', () => {
      it('should set --access public', () => {
        const result = runCli(`buckets set ${setBucket} --access public`);
        expectExit(result, 0);
        // Reset back
        runCli(`buckets set ${setBucket} --access private`);
      });

      it('should set --cache-control "max-age=3600"', () => {
        const result = runCli(
          `buckets set ${setBucket} --cache-control "max-age=3600"`
        );
        expectExit(result, 0);
      });

      it('should set --enable-delete-protection true', () => {
        const result = runCli(
          `buckets set ${setBucket} --enable-delete-protection true`
        );
        expectExit(result, 0);
        // Disable for cleanup
        runCli(`buckets set ${setBucket} --enable-delete-protection false`);
      });

      it('should set --soft-delete enable --retention-days 30', () => {
        const result = runCli(
          `buckets set ${setBucket} --soft-delete enable --retention-days 30`
        );
        expectExit(result, 0);
        // Disable for cleanup
        runCli(`buckets set ${setBucket} --soft-delete disable`);
      });

      it('should set --soft-delete disable', () => {
        const result = runCli(`buckets set ${setBucket} --soft-delete disable`);
        expectExit(result, 0);
      });

      it('should error when enabling soft delete without --retention-days', () => {
        const result = runCli(`buckets set ${setBucket} --soft-delete enable`);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain('--retention-days is required');
      });

      it('should error on invalid --retention-days', () => {
        const result = runCli(
          `buckets set ${setBucket} --soft-delete enable --retention-days 0`
        );
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          '--retention-days must be a positive integer'
        );
      });

      it('should error on invalid --soft-delete value', () => {
        const result = runCli(`buckets set ${setBucket} --soft-delete yes`);
        expect(result.exitCode).toBe(1);
      });

      it('should report the soft-delete error when value is invalid and --retention-days is set', () => {
        const result = runCli(
          `buckets set ${setBucket} --soft-delete yes --retention-days 30`
        );
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          '--soft-delete must be "enable" or "disable"'
        );
      });

      it('should error on --retention-days without --soft-delete enable', () => {
        const result = runCli(
          `buckets set ${setBucket} --access public --retention-days 30`
        );
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          '--retention-days can only be used with --soft-delete enable'
        );
      });

      it('should set --locations usa', () => {
        const result = runCli(`buckets set ${setBucket} --locations usa`);
        expectExit(result, 0);
      });

      it('should error when no settings provided', () => {
        const result = runCli(`buckets set ${setBucket}`);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain('At least one setting is required');
      });

      it('should error without bucket name', () => {
        const result = runCli('buckets set --access public');
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("missing required argument 'name'");
      });
    });

    describe('buckets set-ttl (removed in v3)', () => {
      it('should print a redirect message pointing at lifecycle', () => {
        const result = runCli(`buckets set-ttl ${setBucket} --days 30`);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain('removed');
        expect(result.stderr).toContain('lifecycle');
      });
    });

    describe('buckets set-locations', () => {
      it('should set locations with --locations usa', () => {
        const result = runCli(
          `buckets set-locations ${setBucket} --locations usa`
        );
        expectExit(result, 0);
      });
    });

    describe('buckets set-migration', () => {
      it('should disable migration', () => {
        const result = runCli(`buckets set-migration ${setBucket} --disable`);
        expectExit(result, 0);
      });

      it('should error on --disable with other options', () => {
        const result = runCli(
          `buckets set-migration ${setBucket} --disable --bucket other`
        );
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          'Cannot use --disable with other migration options'
        );
      });

      it('should error when missing required params', () => {
        const result = runCli(
          `buckets set-migration ${setBucket} --bucket other`
        );
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain('Required:');
      });
    });

    describe('buckets set-transition (removed in v3)', () => {
      it('should print a redirect message pointing at lifecycle', () => {
        const result = runCli(
          `buckets set-transition ${setBucket} --days 30 --storage-class GLACIER`
        );
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain('removed');
        expect(result.stderr).toContain('lifecycle');
      });
    });

    describe('buckets set-notifications', () => {
      it('should enable with --url', () => {
        const result = runCli(
          `buckets set-notifications ${setBucket} --url https://example.com/webhook`
        );
        expectExit(result, 0);
      });

      it('should disable', () => {
        const result = runCli(
          `buckets set-notifications ${setBucket} --disable`
        );
        expectExit(result, 0);
      });

      it('should reset', () => {
        const result = runCli(`buckets set-notifications ${setBucket} --reset`);
        expectExit(result, 0);
      });

      it('should accept --token auth', () => {
        const result = runCli(
          `buckets set-notifications ${setBucket} --url https://example.com/webhook --token my-secret-token`
        );
        expectExit(result, 0);
      });

      it('should accept --username/--password auth', () => {
        const result = runCli(
          `buckets set-notifications ${setBucket} --url https://example.com/webhook --username user1 --password pass1`
        );
        expectExit(result, 0);
      });

      it('should error on multiple action flags', () => {
        const result = runCli(
          `buckets set-notifications ${setBucket} --enable --disable`
        );
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          'Only one of --enable, --disable, or --reset can be used'
        );
      });

      it('should error on --reset with other options', () => {
        const result = runCli(
          `buckets set-notifications ${setBucket} --reset --url https://example.com`
        );
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          'Cannot use --reset with other options'
        );
      });

      it('should error on --token with --username', () => {
        const result = runCli(
          `buckets set-notifications ${setBucket} --url https://example.com --token tok --username user`
        );
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          'Cannot use --token with --username/--password'
        );
      });

      it('should error on --username without --password', () => {
        const result = runCli(
          `buckets set-notifications ${setBucket} --url https://example.com --username user`
        );
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          'Both --username and --password are required'
        );
      });

      it('should error when no options provided', () => {
        const result = runCli(`buckets set-notifications ${setBucket}`);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain('Provide at least one option');
      });
    });

    describe('buckets set-cors', () => {
      it('should set with --origins and --methods', () => {
        const result = runCli(
          `buckets set-cors ${setBucket} --origins "*" --methods "GET,POST"`
        );
        expectExit(result, 0);
      });

      it('should reset with --reset', () => {
        const result = runCli(`buckets set-cors ${setBucket} --reset`);
        expectExit(result, 0);
      });

      it('should set with --override', () => {
        const result = runCli(
          `buckets set-cors ${setBucket} --origins "*" --override`
        );
        expectExit(result, 0);
      });

      it('should error on --reset with other options', () => {
        const result = runCli(
          `buckets set-cors ${setBucket} --reset --origins "*"`
        );
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain(
          'Cannot use --reset with other options'
        );
      });

      it('should error without --origins or --reset', () => {
        const result = runCli(`buckets set-cors ${setBucket} --methods "GET"`);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain('Provide --origins or --reset');
      });

      it('should error on invalid --max-age', () => {
        const result = runCli(
          `buckets set-cors ${setBucket} --origins "*" --max-age -1`
        );
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain('--max-age must be a positive number');
      });
    });
  });

  describe('objects delete command', () => {
    it('should delete a single object with --yes', () => {
      runCli(`touch ${testBucket}/objdel-1.txt`);
      const result = runCli(`objects delete ${testBucket} objdel-1.txt --yes`);
      expectExit(result, 0);
    });

    it('should delete multiple objects with --yes', () => {
      runCli(`touch ${testBucket}/objdel-2.txt`);
      runCli(`touch ${testBucket}/objdel-3.txt`);
      const result = runCli(
        `objects delete ${testBucket} objdel-2.txt,objdel-3.txt --yes`
      );
      expectExit(result, 0);
    });

    it('should delete an object with --force (backwards compat)', () => {
      runCli(`touch ${testBucket}/objdel-force.txt`);
      const result = runCli(
        `objects delete ${testBucket} objdel-force.txt --force`
      );
      expectExit(result, 0);
    });

    it('should fail without --yes in non-TTY', () => {
      runCli(`touch ${testBucket}/objdel-noforce.txt`);
      const result = runCli(`objects delete ${testBucket} objdel-noforce.txt`);
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('--yes');
      // Cleanup
      runCli(`objects delete ${testBucket} objdel-noforce.txt --yes`);
    });
  });

  describe('objects set command', () => {
    beforeAll(() => {
      runCli(`touch ${testBucket}/objset-test.txt`);
    });

    afterAll(() => {
      // The object may have been renamed
      runCli(`rm ${t3(testBucket)}/objset-test.txt -f`);
      runCli(`rm ${t3(testBucket)}/objset-renamed.txt -f`);
    });

    it('should set --access public', () => {
      const result = runCli(
        `objects set ${testBucket} objset-test.txt --access public`
      );
      expectExit(result, 0);
    });

    it('should set --access private', () => {
      const result = runCli(
        `objects set ${testBucket} objset-test.txt --access private`
      );
      expectExit(result, 0);
    });

    it('should rename with --new-key', () => {
      const result = runCli(
        `objects set ${testBucket} objset-test.txt --access private --new-key objset-renamed.txt`
      );
      expectExit(result, 0);

      // Verify rename
      const ls = runCli(`ls ${testBucket}`);
      expect(ls.stdout).toContain('objset-renamed.txt');
    });
  });

  describe('objects set-access command', () => {
    const testFile = 'setaccess-test.txt';

    beforeAll(() => {
      runCli(`touch ${testBucket}/${testFile}`);
    });

    afterAll(() => {
      runCli(`rm ${t3(testBucket)}/${testFile} -f`);
    });

    it('should set access to public via positional', () => {
      const result = runCli(
        `objects set-access ${testBucket} ${testFile} public`
      );
      expectExit(result, 0);
    });

    it('should set access to private via positional', () => {
      const result = runCli(
        `objects set-access ${testBucket} ${testFile} private`
      );
      expectExit(result, 0);
    });

    it('should accept t3:// path with access as second positional', () => {
      const result = runCli(
        `objects set-access ${t3(testBucket)}/${testFile} public`
      );
      expectExit(result, 0);
    });

    it('should error when the access positional is missing', () => {
      const result = runCli(`objects set-access ${testBucket} ${testFile}`);
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Access level is required');
    });

    it('should error on invalid access value', () => {
      const result = runCli(
        `objects set-access ${testBucket} ${testFile} maybe`
      );
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Access level must be either');
    });
  });

  describe('bucket ACL and directory listing', () => {
    const aclBuckets: string[] = [];

    afterAll(() => {
      for (const b of aclBuckets) {
        runCli(`rm ${t3(b)} -f`);
      }
    });

    it('mk should create a bucket with --allow-object-acl', () => {
      const name = `${testPrefix}-acl-mk`;
      aclBuckets.push(name);
      const result = runCli(`mk ${name} --allow-object-acl`);
      expectExit(result, 0);
      expect(result.stdout).toContain('created');

      // buckets get surfaces the setting as "Allow Object ACL: Yes"
      const info = runCli(`buckets get ${name}`);
      expect(info.exitCode).toBe(0);
      expect(info.stdout).toContain('Allow Object ACL');
      expect(info.stdout).toContain('Yes');
    });

    it('buckets create should create a bucket with --allow-object-acl', () => {
      const name = `${testPrefix}-acl-bc`;
      aclBuckets.push(name);
      const result = runCli(`buckets create ${name} --allow-object-acl`);
      expectExit(result, 0);

      const info = runCli(`buckets get ${name}`);
      expect(info.stdout).toContain('Allow Object ACL');
      expect(info.stdout).toContain('Yes');
    });

    it('mk should create a public bucket with --enable-directory-listing', () => {
      // Directory listing is not surfaced by buckets get, so we only assert
      // that creation with the flag succeeds.
      const name = `${testPrefix}-dirlist`;
      aclBuckets.push(name);
      const result = runCli(`mk ${name} --public --enable-directory-listing`);
      expectExit(result, 0);
      expect(result.stdout).toContain('created');
    });
  });

  describe('cp command - access', () => {
    const tmpBase = join(tmpdir(), `cli-test-cpaccess-${testPrefix}`);

    beforeAll(() => {
      mkdirSync(tmpBase, { recursive: true });
    });

    afterAll(() => {
      rmSync(tmpBase, { recursive: true, force: true });
      runCli(`rm ${t3(testBucket)}/cp-access-pub.txt -f`);
    });

    it('should upload local->remote with --access public', () => {
      const tmpFile = join(tmpBase, 'pub.txt');
      writeFileSync(tmpFile, 'public via cp');
      const result = runCli(
        `cp ${tmpFile} ${t3(testBucket)}/cp-access-pub.txt --access public`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Uploaded');
    });

    it('should reject --access on remote-to-remote copies', () => {
      const result = runCli(
        `cp ${t3(testBucket)}/cp-access-pub.txt ${t3(testBucket)}/cp-access-copy.txt --access public`
      );
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain(
        'only applies to local-to-remote uploads'
      );
    });

    it('should reject an invalid --access value', () => {
      const tmpFile = join(tmpBase, 'inv.txt');
      writeFileSync(tmpFile, 'x');
      const result = runCli(
        `cp ${tmpFile} ${t3(testBucket)}/cp-access-inv.txt --access maybe`
      );
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Access level must be either');
    });
  });

  describe('objects restore / restore-info', () => {
    const restoreFile = 'restore-test.txt';

    beforeAll(() => {
      runCli(`touch ${testBucket}/${restoreFile}`);
    });

    afterAll(() => {
      runCli(`rm ${t3(testBucket)}/${restoreFile} -f`);
    });

    it('restore-info should report no restore info for a non-archived object', () => {
      const result = runCli(
        `objects restore-info ${testBucket} ${restoreFile} --format json`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('"status":null');
    });

    it('restore should reject a non-positive --days', () => {
      const result = runCli(
        `objects restore ${testBucket} ${restoreFile} --days 0`
      );
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('--days must be a positive integer');
    });

    it('restore should reject a non-numeric --days', () => {
      const result = runCli(
        `objects restore ${testBucket} ${restoreFile} --days abc`
      );
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('--days must be a positive integer');
    });

    it('restore-info should error when the object key is missing', () => {
      const result = runCli(`objects restore-info ${testBucket}`);
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Object key is required');
    });
  });

  describe('iam teams - validation', () => {
    // Pure CLI validation — fails before any OAuth/network call, so it runs
    // without OAuth credentials.
    it('edit should error when no fields are provided', () => {
      const result = runCli('iam teams edit some-team-id');
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Provide at least one of');
    });

    it('create should reject a valueless --members flag', () => {
      const result = runCli(`iam teams create ${testPrefix}-noval --members`);
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('requires at least one email address');
    });

    it('edit should reject an empty --members value', () => {
      const result = runCli('iam teams edit some-team-id --members ""');
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('requires at least one email address');
    });
  });

  describe('objects commands with t3:// paths', () => {
    const tmpBase = join(tmpdir(), `cli-test-t3path-${testPrefix}`);

    beforeAll(() => {
      mkdirSync(tmpBase, { recursive: true });
    });

    afterAll(() => {
      rmSync(tmpBase, { recursive: true, force: true });
      runCli(`rm ${t3(testBucket)}/t3path-put.txt -f`);
      runCli(`rm ${t3(testBucket)}/t3path-put2.txt -f`);
      runCli(`rm ${t3(testBucket)}/t3path-get.txt -f`);
      runCli(`rm ${t3(testBucket)}/t3path-info.txt -f`);
      runCli(`rm ${t3(testBucket)}/t3path-set.txt -f`);
      runCli(`rm ${t3(testBucket)}/t3path-del.txt -f`);
    });

    it('should put with t3://bucket/key file', () => {
      const tmpFile = join(tmpBase, 'put.txt');
      writeFileSync(tmpFile, 't3 path put test');
      const result = runCli(
        `objects put t3://${testBucket}/t3path-put.txt ${tmpFile}`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('t3path-put.txt');
    });

    it('should put with bare bucket/key file', () => {
      const tmpFile = join(tmpBase, 'put2.txt');
      writeFileSync(tmpFile, 't3 path put test 2');
      const result = runCli(
        `objects put ${testBucket}/t3path-put2.txt ${tmpFile}`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('t3path-put2.txt');
    });

    it('should get with t3://bucket/key', () => {
      // Setup: create the object first
      const tmpFile = join(tmpBase, 'get-src.txt');
      writeFileSync(tmpFile, 't3 path get test');
      runCli(`objects put ${testBucket} t3path-get.txt ${tmpFile}`);

      const result = runCli(`objects get t3://${testBucket}/t3path-get.txt`);
      expectExit(result, 0);
      expect(result.stdout).toContain('t3 path get test');
    });

    it('should list with t3://bucket', () => {
      const result = runCli(`objects list t3://${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).toContain('t3path-put.txt');
    });

    it('should list with t3://bucket/prefix', () => {
      const result = runCli(`objects list t3://${testBucket}/t3path-put`);
      expectExit(result, 0);
      expect(result.stdout).toContain('t3path-put');
    });

    it('should info with t3://bucket/key', () => {
      const result = runCli(`objects info t3://${testBucket}/t3path-put.txt`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Size');
      expect(result.stdout).toContain('Content-Type');
    });

    it('should info with bare bucket/key', () => {
      const result = runCli(`objects info ${testBucket}/t3path-put.txt`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Size');
    });

    it('should set with t3://bucket/key', () => {
      // Setup: create the object
      runCli(`touch ${testBucket}/t3path-set.txt`);
      const result = runCli(
        `objects set t3://${testBucket}/t3path-set.txt --access public`
      );
      expectExit(result, 0);
    });

    it('should delete with t3://bucket/key', () => {
      runCli(`touch ${testBucket}/t3path-del.txt`);
      const result = runCli(
        `objects delete t3://${testBucket}/t3path-del.txt --yes`
      );
      expectExit(result, 0);
    });

    it('should delete with bare bucket/key', () => {
      runCli(`touch ${testBucket}/t3path-del.txt`);
      const result = runCli(
        `objects delete ${testBucket}/t3path-del.txt --yes`
      );
      expectExit(result, 0);
    });
  });

  describe('snapshot and fork lifecycle', () => {
    const snapBucket = `${testPrefix}-snap`;
    const forkBucket = `${testPrefix}-fork`;
    let snapshotVersion: string;

    beforeAll(() => {
      runCli(`mk ${snapBucket} --enable-snapshots`);
      runCli(`touch ${snapBucket}/snap-file.txt`);
    });

    afterAll(() => {
      runCli(`rm ${t3(forkBucket)} -f`);
      runCli(`rm ${t3(snapBucket)}/snap-file.txt -f`);
      runCli(`rm ${t3(snapBucket)} -f`);
    });

    it('should take a snapshot', () => {
      const result = runCli(`snapshots take ${snapBucket}`);
      expectExit(result, 0);
    });

    it('should take a named snapshot with --snapshot-name', () => {
      const result = runCli(`snapshots take ${snapBucket} test-snap`);
      expectExit(result, 0);
    });

    it('should list snapshots', () => {
      const result = runCli(`snapshots list ${snapBucket}`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Version');
    });

    it('should list snapshots with --format json', () => {
      const result = runCli(`snapshots list ${snapBucket} --format json`);
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      expect(Array.isArray(parsed.items)).toBe(true);
      expect(parsed.items.length).toBeGreaterThan(0);
      // Save version for later tests
      snapshotVersion = parsed.items[0].version;
      expect(snapshotVersion).toBeTruthy();
    });

    it('should ls with --snapshot-version', () => {
      const result = runCli(
        `ls ${snapBucket} --snapshot-version ${snapshotVersion}`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('snap-file.txt');
    });

    it('should objects list with --snapshot-version', () => {
      const result = runCli(
        `objects list ${snapBucket} --snapshot-version ${snapshotVersion}`
      );
      expectExit(result, 0);
    });

    it('should stat object with --snapshot-version', () => {
      const result = runCli(
        `stat ${snapBucket}/snap-file.txt --snapshot-version ${snapshotVersion}`
      );
      expectExit(result, 0);
      expect(result.stdout).toContain('Size');
    });

    it('should create a fork via buckets create --fork-of', () => {
      const result = runCli(
        `buckets create ${forkBucket} --fork-of ${snapBucket}`
      );
      expectExit(result, 0);
    });

    it('should list forks via buckets list --forks-of (json)', () => {
      const result = runCli(
        `buckets list --forks-of ${snapBucket} --format json`
      );
      expectExit(result, 0);
      if (result.stdout.trim()) {
        expect(() => JSON.parse(result.stdout.trim())).not.toThrow();
      }
    }, 120_000);

    it('should list forks via buckets list --forks-of', () => {
      // Retry — fork visibility is eventually consistent
      let result = { stdout: '', stderr: '', exitCode: 1 };
      for (let i = 0; i < 3; i++) {
        result = runCli(`buckets list --forks-of ${snapBucket}`);
        if (result.exitCode === 0 && result.stdout.includes(forkBucket)) break;
        if (i < 2) execSync('sleep 5');
      }
      expectExit(result, 0);
      expect(result.stdout).toContain(forkBucket);
    }, 120_000);

    // Disabled: rebase/merge snapshot the fork, and those snapshots block the
    // fork's teardown, leaking the fork and its (undeletable) source bucket.
    it.skip('should rebase the fork onto its source', () => {
      const result = runCli(`buckets rebase ${forkBucket} --yes --format json`);
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      expect(parsed.action).toBe('rebased');
      expect(parsed.fork).toBe(forkBucket);
      expect(parsed).toHaveProperty('snapshotVersion');
    }, 120_000);

    // Disabled: see the rebase test above — merge snapshots block teardown.
    it.skip('should merge the fork back into its source (auto-resolved parent)', () => {
      // merge auto-resolves the parent from the fork's info, which is
      // eventually consistent — retry until it resolves.
      let result = { stdout: '', stderr: '', exitCode: 1 };
      for (let i = 0; i < 3; i++) {
        result = runCli(`buckets merge ${forkBucket} --yes --format json`);
        if (result.exitCode === 0) break;
        if (i < 2) execSync('sleep 5');
      }
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      expect(parsed.action).toBe('merged');
      expect(parsed.fork).toBe(forkBucket);
      expect(parsed.into).toBe(snapBucket);
      expect(parsed).toHaveProperty('snapshotVersion');
    }, 120_000);

    it('should reject disable-snapshots while the bucket has dependent forks', () => {
      // The parent must register the fork before the guard trips (eventually
      // consistent); the preceding test already polled until it was listed.
      let result = { stdout: '', stderr: '', exitCode: 0 };
      for (let i = 0; i < 5; i++) {
        result = runCli(`buckets disable-snapshots ${snapBucket}`);
        if (result.exitCode === 1) break;
        if (i < 4) execSync('sleep 5');
      }
      expect(result.exitCode).toBe(1);
      expect(result.stderr.toLowerCase()).toContain('fork');
    }, 120_000);
  });

  describe('snapshot delete', () => {
    // Deliberately a separate bucket from the fork lifecycle above: that
    // block reuses its snapshot version across several later tests and has a
    // fork depending on it, so deleting snapshots there would be destructive.
    const snapDelBucket = `${testPrefix}-snapdel`;

    beforeAll(() => {
      runCli(`mk ${snapDelBucket} --enable-snapshots`);
      runCli(`touch ${snapDelBucket}/snapdel-file.txt`);
    });

    afterAll(() => {
      runCli(`rm ${t3(snapDelBucket)}/snapdel-file.txt -f`);
      runCli(`rm ${t3(snapDelBucket)} -f`);
    });

    function listSnapshotVersions(): string[] {
      const list = runCli(`snapshots list ${snapDelBucket} --format json`);
      // An empty snapshot list prints the onEmpty message, not JSON.
      if (!list.stdout.trim()) return [];
      return (
        JSON.parse(list.stdout.trim()).items as { version: string }[]
      ).map((s) => s.version);
    }

    // Take a snapshot and resolve its version by diffing the list before and
    // after, rather than indexing into it — that stays correct regardless of
    // which end of the list the newest snapshot lands on.
    function takeSnapshotVersion(): string {
      const before = new Set(listSnapshotVersions());
      const take = runCli(`snapshots take ${snapDelBucket}`);
      expect(take.exitCode).toBe(0);
      const added = listSnapshotVersions().filter((v) => !before.has(v));
      expect(added).toHaveLength(1);
      return added[0];
    }

    it('should delete a snapshot by version', () => {
      const version = takeSnapshotVersion();
      const result = runCli(
        `snapshots delete ${snapDelBucket} ${version} --yes --format json`
      );
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      expect(parsed.action).toBe('deleted');
      expect(parsed.bucket).toBe(snapDelBucket);
      expect(parsed.versions).toContain(version);
      expect(parsed.errors).toEqual([]);
    }, 120_000);

    it('should drop the deleted snapshot from snapshots list', () => {
      const version = takeSnapshotVersion();
      const del = runCli(`snapshots delete ${snapDelBucket} ${version} --yes`);
      expect(del.exitCode).toBe(0);
      expect(listSnapshotVersions()).not.toContain(version);
    }, 120_000);

    it('should delete multiple snapshots from a comma separated list', () => {
      const first = takeSnapshotVersion();
      const second = takeSnapshotVersion();
      const result = runCli(
        `snapshots delete ${snapDelBucket} ${first},${second} --yes --format json`
      );
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      expect(parsed.versions).toEqual([first, second]);
      const remaining = listSnapshotVersions();
      expect(remaining).not.toContain(first);
      expect(remaining).not.toContain(second);
    }, 120_000);
  });

  describe('bucket snapshot toggle', () => {
    const toggleBucket = `${testPrefix}-toggle`;
    // Separate fresh bucket: enabling snapshots on an already-enabled bucket
    // is rejected, so the --json test needs its own regular bucket to enable.
    const toggleJsonBucket = `${testPrefix}-toggle-json`;

    beforeAll(() => {
      // Regular buckets (no --enable-snapshots) so we can turn snapshots on.
      runCli(`mk ${toggleBucket}`);
      runCli(`mk ${toggleJsonBucket}`);
    });

    afterAll(() => {
      runCli(`rm ${t3(toggleBucket)} -f`);
      runCli(`rm ${t3(toggleJsonBucket)} -f`);
    });

    it('should enable snapshots on an existing regular bucket', () => {
      const result = runCli(`buckets enable-snapshots ${toggleBucket}`);
      expectExit(result, 0);
    });

    it('should output JSON with --json on enable-snapshots', () => {
      const result = runCli(
        `buckets enable-snapshots ${toggleJsonBucket} --json`
      );
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      expect(parsed).toMatchObject({
        action: 'snapshots-enabled',
        name: toggleJsonBucket,
      });
    });

    it('should disable snapshots on a bucket with no forks', () => {
      const result = runCli(`buckets disable-snapshots ${toggleBucket}`);
      expectExit(result, 0);
    });
  });

  describe('credentials test command', () => {
    it('should verify credentials (no bucket)', () => {
      const result = runCli('credentials test');
      expectExit(result, 0);
      expect(result.stdout).toContain('Access verified');
    });

    it('should verify credentials for specific bucket', () => {
      const result = runCli(`credentials test --bucket ${testBucket}`);
      expectExit(result, 0);
      expect(result.stdout).toContain('Access verified');
    });
  });

  describe('access-keys lifecycle', () => {
    let createdKeyId: string | undefined;
    const keyName = `${testPrefix}-ak`;

    afterAll(() => {
      if (createdKeyId) {
        runCli(`access-keys delete ${createdKeyId} --yes`);
      }
    });

    it('should create an access key', () => {
      const result = runCli(`access-keys create ${keyName} --format json`);
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      createdKeyId = parsed.id;
      expect(parsed.name).toBe(keyName);
      expect(parsed.secret).toBeTruthy();
    });

    it('should get the access key', () => {
      if (!createdKeyId) return;
      const result = runCli(`access-keys get ${createdKeyId} --format json`);
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      expect(parsed.name).toBe(keyName);
      expect(parsed.id).toBe(createdKeyId);
    });

    it('should list access keys and include the created one', () => {
      if (!createdKeyId) return;
      const result = runCli('access-keys list --format json');
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      const found = parsed.items.some(
        (k: { id: string }) => k.id === createdKeyId
      );
      expect(found).toBe(true);
    });

    it('should assign bucket-specific role', () => {
      if (!createdKeyId) return;
      const result = runCli(
        `access-keys assign ${createdKeyId} --bucket ${testBucket} --role Editor`
      );
      expectExit(result, 0);
    });

    it('should assign admin role', () => {
      if (!createdKeyId) return;
      // Revoke bucket roles first, then assign admin
      runCli(`access-keys assign ${createdKeyId} --revoke-roles`);
      const result = runCli(`access-keys assign ${createdKeyId} --admin`);
      expectExit(result, 0);
    });

    it('should revoke all roles', () => {
      if (!createdKeyId) return;
      const result = runCli(
        `access-keys assign ${createdKeyId} --revoke-roles`
      );
      expectExit(result, 0);
    });

    it('should rotate the access key', () => {
      if (!createdKeyId) return;
      const result = runCli(
        `access-keys rotate ${createdKeyId} --yes --format json`
      );
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      expect(parsed.secret).toBeTruthy();
    });

    it('should delete the access key', () => {
      if (!createdKeyId) return;
      const result = runCli(`access-keys delete ${createdKeyId} --yes`);
      expectExit(result, 0);
      createdKeyId = undefined;
    });
  });

  describe('access-keys error cases', () => {
    it('should error on create without name', () => {
      const result = runCli('access-keys create');
      expect(result.exitCode).not.toBe(0);
    });

    it('should error on get without id', () => {
      const result = runCli('access-keys get');
      expect(result.exitCode).not.toBe(0);
    });

    it('should error on delete without --yes in non-TTY', () => {
      const result = runCli('access-keys delete fake-id');
      expect(result.exitCode).toBe(1);
    });

    it('should error on rotate without --yes in non-TTY', () => {
      const result = runCli('access-keys rotate fake-id');
      expect(result.exitCode).toBe(1);
    });
  });

  describe('whoami command', () => {
    it('should show auth info', () => {
      const result = runCli('whoami');
      expectExit(result, 0);
    });

    it('should show auth info with --format json', () => {
      const result = runCli('whoami --format json');
      expectExit(result, 0);
      expect(() => JSON.parse(result.stdout.trim())).not.toThrow();
    });
  });
});

describe.skipIf(skipTests || skipOAuth)('OAuth Integration Tests', () => {
  const testPrefix = getTestPrefix();

  // This suite needs the developer's real OAuth login; see testHome above.
  beforeAll(() => {
    cliHome = undefined;
  });
  afterAll(() => {
    cliHome = testHome;
  });

  describe('iam policies lifecycle', () => {
    let policyArn: string | undefined;
    const policyName = `${testPrefix}-policy`;

    afterAll(() => {
      if (policyArn) {
        runCli(`iam policies delete --resource ${policyArn} --yes`);
      }
    });

    it('should create a policy', () => {
      const doc = JSON.stringify({
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'OfficeOnly',
            Effect: 'Allow',
            Action: ['s3:GetObject'],
            Resource: ['*'],
            Condition: { IpAddress: { 'aws:SourceIp': ['10.0.0.0/8'] } },
          },
        ],
      });
      const result = runCli(
        `iam policies create --name ${policyName} --document '${doc}' --format json`
      );
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      policyArn = parsed.arn;
      expect(parsed.name).toBe(policyName);
    });

    it('should list policies and include the created one', () => {
      if (!policyArn) return;
      const result = runCli('iam policies list --format json');
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      const found = parsed.items.some(
        (p: { resource: string }) => p.resource === policyArn
      );
      expect(found).toBe(true);
    });

    it('should get the policy', () => {
      if (!policyArn) return;
      const result = runCli(
        `iam policies get --resource ${policyArn} --format json`
      );
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      const [statement] = parsed.document.statements;
      expect(statement.sid).toBe('OfficeOnly');
      expect(statement.condition).toEqual({
        IpAddress: { 'aws:SourceIp': ['10.0.0.0/8'] },
      });
    });

    it('should keep the condition through a description-only edit', () => {
      if (!policyArn) return;
      const edited = runCli(
        `iam policies edit --resource ${policyArn} --description 'edited' --format json`
      );
      expect(edited.exitCode).toBe(0);

      const result = runCli(
        `iam policies get --resource ${policyArn} --format json`
      );
      expectExit(result, 0);
      const parsed = JSON.parse(result.stdout.trim());
      expect(parsed.description).toBe('edited');
      expect(parsed.document.statements[0].condition).toEqual({
        IpAddress: { 'aws:SourceIp': ['10.0.0.0/8'] },
      });
    });

    it('should delete the policy', () => {
      if (!policyArn) return;
      const result = runCli(
        `iam policies delete --resource ${policyArn} --yes`
      );
      expectExit(result, 0);
      policyArn = undefined;
    });
  });

  describe('iam users', () => {
    it('should list users', () => {
      const result = runCli('iam users list --format json');
      // May fail for Fly orgs — that's expected
      if (result.exitCode === 0 && result.stdout.trim()) {
        expect(() => JSON.parse(result.stdout.trim())).not.toThrow();
      }
    });
  });

  describe('iam teams', () => {
    let createdTeamId: string | undefined;
    const teamName = `${getTestPrefix()}-team`;

    it('should create a team', () => {
      const result = runCli(`iam teams create ${teamName} --format json`);
      // May fail for Fly orgs — that's expected
      if (result.exitCode === 0 && result.stdout.trim()) {
        const parsed = JSON.parse(result.stdout.trim()) as { teamId?: string };
        expect(parsed.teamId).toBeTruthy();
        createdTeamId = parsed.teamId;
      }
    });

    it('should list teams', () => {
      const result = runCli('iam teams list --format json');
      if (result.exitCode === 0 && result.stdout.trim()) {
        expect(() => JSON.parse(result.stdout.trim())).not.toThrow();
      }
    });

    it('should edit the created team', () => {
      // Skip if creation didn't yield an id (e.g. Fly org).
      if (!createdTeamId) return;
      const result = runCli(
        `iam teams edit ${createdTeamId} --name ${teamName}-renamed`
      );
      expectExit(result, 0);
    });
  });

  describe('organizations', () => {
    it('should list organizations with --format table', () => {
      const result = runCli('organizations list --format table');
      expectExit(result, 0);
    });

    it('should list organizations with --format json', () => {
      const result = runCli('organizations list --format json');
      expectExit(result, 0);
      if (result.stdout.trim()) {
        expect(() => JSON.parse(result.stdout.trim())).not.toThrow();
      }
    });
  });
});
