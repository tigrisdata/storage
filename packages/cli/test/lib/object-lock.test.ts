import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as YAML from 'yaml';

// Keep requireInteractive real; let tests answer the prompt.
const confirmMock = vi.hoisted(() => vi.fn(async () => false));
vi.mock('../../src/utils/interactive.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/utils/interactive.js')>()),
  confirm: confirmMock,
}));

vi.mock('@auth/provider.js', () => ({
  getStorageConfig: vi.fn(async () => ({ endpoint: 'https://t3.example' })),
}));
vi.mock('@tigrisdata/storage', () => ({
  createBucket: vi.fn(async () => ({ data: {} })),
  getBucketObjectLock: vi.fn(async () => ({ data: { enabled: true } })),
  enableBucketObjectLock: vi.fn(async () => ({ data: {} })),
  setBucketDefaultRetention: vi.fn(async () => ({ data: {} })),
  setObjectRetention: vi.fn(async () => ({ data: {} })),
  setObjectLegalHold: vi.fn(async () => ({ data: {} })),
  listVersions: vi.fn(),
  remove: vi.fn(async () => ({ data: undefined })),
}));

import {
  createBucket,
  enableBucketObjectLock,
  getBucketObjectLock,
  remove,
  setBucketDefaultRetention,
  setObjectLegalHold,
  setObjectRetention,
} from '@tigrisdata/storage';
import create from '../../src/lib/buckets/create.js';
import enable from '../../src/lib/buckets/object-lock/enable.js';
import setDefault from '../../src/lib/buckets/object-lock/set.js';
import deleteObject from '../../src/lib/objects/delete.js';
import setLegalHold from '../../src/lib/objects/set-legal-hold.js';
import setRetention from '../../src/lib/objects/set-retention.js';
import type { Specs } from '../../src/types.js';
import { setSpecs } from '../../src/utils/specs.js';

setSpecs(
  YAML.parse(readFileSync(join(process.cwd(), 'src/specs.yaml'), 'utf8'), {
    schema: 'core',
  }) as Specs
);

class ExitSignal extends Error {}

let stderr: string[];
let stdout: string[];

beforeEach(() => {
  vi.clearAllMocks();
  stderr = [];
  stdout = [];
  vi.spyOn(console, 'log').mockImplementation((...args) => {
    stdout.push(args.join(' '));
  });
  vi.spyOn(console, 'error').mockImplementation((...args) => {
    stderr.push(args.join(' '));
  });
  vi.spyOn(process, 'exit').mockImplementation(() => {
    throw new ExitSignal();
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

const swallowExit = (p: Promise<unknown>) =>
  p.catch((err) => {
    if (!(err instanceof ExitSignal)) throw err;
  });

describe('buckets create --enable-object-lock', () => {
  it('passes enableObjectLock', async () => {
    await swallowExit(create({ name: 'b', 'enable-object-lock': true }));
    expect(createBucket).toHaveBeenCalledWith(
      'b',
      expect.objectContaining({ enableObjectLock: true })
    );
  });

  it('refuses a fork', async () => {
    await swallowExit(
      create({ name: 'b', 'enable-object-lock': true, 'fork-of': 'src' })
    );
    expect(createBucket).not.toHaveBeenCalled();
    expect(stderr.join('\n')).toContain('--fork-of');
  });
});

describe('buckets object-lock enable', () => {
  it('leaves an already-locked bucket alone', async () => {
    await swallowExit(enable({ name: 'b', yes: true }));
    expect(enableBucketObjectLock).not.toHaveBeenCalled();
  });

  it('enables a bucket without Object Lock', async () => {
    vi.mocked(getBucketObjectLock).mockResolvedValueOnce({
      data: { enabled: false },
    });
    await swallowExit(enable({ name: 'b', yes: true }));
    expect(enableBucketObjectLock).toHaveBeenCalledWith(
      'b',
      expect.objectContaining({ config: expect.anything() })
    );
  });
});

describe('buckets object-lock set', () => {
  it('sets a governance default in days', async () => {
    await swallowExit(
      setDefault({ name: 'b', mode: 'governance', days: '30' })
    );
    expect(setBucketDefaultRetention).toHaveBeenCalledWith(
      'b',
      { mode: 'GOVERNANCE', days: 30 },
      expect.anything()
    );
  });

  it('sets a compliance default in years with --yes', async () => {
    await swallowExit(
      setDefault({ name: 'b', mode: 'compliance', years: '7', yes: true })
    );
    expect(setBucketDefaultRetention).toHaveBeenCalledWith(
      'b',
      { mode: 'COMPLIANCE', years: 7 },
      expect.anything()
    );
  });

  it('clears the default with --mode none', async () => {
    await swallowExit(setDefault({ name: 'b', mode: 'none' }));
    expect(setBucketDefaultRetention).toHaveBeenCalledWith(
      'b',
      null,
      expect.anything()
    );
  });

  it('refuses a bucket without Object Lock instead of enabling it', async () => {
    vi.mocked(getBucketObjectLock).mockResolvedValueOnce({
      data: { enabled: false },
    });
    await swallowExit(
      setDefault({ name: 'b', mode: 'governance', days: '30', yes: true })
    );
    expect(setBucketDefaultRetention).not.toHaveBeenCalled();
    expect(enableBucketObjectLock).not.toHaveBeenCalled();
    expect(stderr.join('\n')).toContain('tigris buckets object-lock enable b');
  });

  it.each([
    [{ mode: 'governance' }, 'exactly one of --days or --years'],
    [{ mode: 'governance', days: '1', years: '1' }, 'exactly one'],
    [{ mode: 'governance', years: '101' }, 'between 1 and 100'],
    [{ mode: 'none', days: '1' }, 'cannot be used with --mode none'],
    [{ mode: 'forever', days: '1' }, '--mode must be'],
    // Bare `[value]` flags arrive as `true`.
    [{ mode: 'compliance', years: true, yes: true }, 'between 1 and 100'],
    [{ mode: 'governance', days: true }, 'between 1 and 36500'],
  ])('rejects %o', async (opts, message) => {
    await swallowExit(setDefault({ name: 'b', ...opts }));
    expect(setBucketDefaultRetention).not.toHaveBeenCalled();
    expect(stderr.join('\n')).toContain(message);
  });
});

describe('buckets object-lock set compliance prompt', () => {
  it('shows the period and stays quiet on decline with --json', async () => {
    const tty = process.stdin.isTTY;
    process.stdin.isTTY = true;
    try {
      await swallowExit(
        setDefault({ name: 'b', mode: 'compliance', years: '7', json: true })
      );
    } finally {
      process.stdin.isTTY = tty;
    }
    expect(confirmMock).toHaveBeenCalledWith(
      expect.stringContaining('locked for 7 year(s)')
    );
    expect(setBucketDefaultRetention).not.toHaveBeenCalled();
    expect(stdout).toEqual([]);
  });
});

describe('objects set-retention', () => {
  it('sets a governance retention with bypass', async () => {
    await swallowExit(
      setRetention({
        bucket: 'b',
        key: 'k',
        mode: 'governance',
        until: '2099-01-01',
        'version-id': 'v1',
        'bypass-governance': true,
      })
    );
    expect(setObjectRetention).toHaveBeenCalledWith(
      'k',
      { mode: 'GOVERNANCE', retainUntil: new Date('2099-01-01T00:00:00Z') },
      expect.objectContaining({
        versionId: 'v1',
        bypassGovernance: true,
        config: expect.objectContaining({ bucket: 'b' }),
      })
    );
  });

  it('refuses compliance without --yes in a script', async () => {
    const tty = process.stdin.isTTY;
    process.stdin.isTTY = false;
    try {
      await swallowExit(
        setRetention({ bucket: 'b', key: 'k', mode: 'compliance', days: '1' })
      );
    } finally {
      process.stdin.isTTY = tty;
    }
    expect(setObjectRetention).not.toHaveBeenCalled();
  });
});

describe('objects set-legal-hold', () => {
  it('reads the status after a t3:// path', async () => {
    await swallowExit(setLegalHold({ bucket: 't3://b/dir/k', key: 'ON' }));
    expect(setObjectLegalHold).toHaveBeenCalledWith(
      'dir/k',
      true,
      expect.objectContaining({
        config: expect.objectContaining({ bucket: 'b' }),
      })
    );
  });

  it('rejects an unknown status', async () => {
    await swallowExit(setLegalHold({ bucket: 'b', key: 'k', status: 'maybe' }));
    expect(setObjectLegalHold).not.toHaveBeenCalled();
  });
});

describe('objects delete --bypass-governance', () => {
  it('passes the bypass on a version delete', async () => {
    await swallowExit(
      deleteObject({
        bucket: 'b',
        key: 'k',
        'version-id': 'v1',
        'bypass-governance': true,
        yes: true,
      })
    );
    expect(remove).toHaveBeenCalledWith(
      'k',
      expect.objectContaining({ versionId: 'v1', bypassGovernance: true })
    );
  });

  it('requires a version target', async () => {
    await swallowExit(
      deleteObject({
        bucket: 'b',
        key: 'k',
        'bypass-governance': true,
        yes: true,
      })
    );
    expect(remove).not.toHaveBeenCalled();
  });
});
