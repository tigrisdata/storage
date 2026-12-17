import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as YAML from 'yaml';

vi.mock('@auth/provider.js', () => ({
  getStorageConfig: vi.fn(async () => ({ endpoint: 'https://t3.example' })),
}));
vi.mock('@tigrisdata/storage', () => ({
  put: vi.fn(
    async (
      path: string,
      _body: unknown,
      options: {
        onUploadProgress?: (p: {
          loaded: number;
          total: number;
          percentage: number;
        }) => void;
      }
    ) => {
      options.onUploadProgress?.({ loaded: 5, total: 5, percentage: 100 });
      return { data: { path, size: 5, modified: new Date() } };
    }
  ),
}));

import putObject from '../../src/lib/objects/put.js';
import type { Specs } from '../../src/types.js';
import { setSpecs } from '../../src/utils/specs.js';

setSpecs(
  YAML.parse(readFileSync(join(process.cwd(), 'src/specs.yaml'), 'utf8'), {
    schema: 'core',
  }) as Specs
);

let written: string[];
let logged: string[];
let file: string;
const originalIsTTY = process.stdout.isTTY;

function setTTY(value: boolean) {
  Object.defineProperty(process.stdout, 'isTTY', {
    value,
    configurable: true,
  });
}

beforeEach(() => {
  written = [];
  logged = [];
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
    written.push(String(chunk));
    return true;
  });
  vi.spyOn(console, 'log').mockImplementation((...args) => {
    logged.push(args.join(' '));
  });
  const dir = mkdtempSync(join(tmpdir(), 'tigris-put-progress-'));
  file = join(dir, 'a.txt');
  writeFileSync(file, 'hello');
});

afterEach(() => {
  vi.restoreAllMocks();
  setTTY(originalIsTTY);
  globalThis.__TIGRIS_JSON_MODE = undefined;
});

describe('objects put progress', () => {
  it('shows upload progress in a terminal', async () => {
    setTTY(true);
    await putObject({ bucket: 'b', key: 'a.txt', file });
    expect(written.some((w) => w.includes('Uploading:'))).toBe(true);
  });

  it('keeps stdout to the JSON document with --json', async () => {
    setTTY(true);
    // cli-core sets this for --json before running a command.
    globalThis.__TIGRIS_JSON_MODE = true;
    await putObject({ bucket: 'b', key: 'a.txt', file, json: true });
    expect(written).toEqual([]);
    expect(() => JSON.parse(logged.join('\n'))).not.toThrow();
  });

  it('writes no progress when stdout is piped', async () => {
    setTTY(false);
    await putObject({ bucket: 'b', key: 'a.txt', file });
    expect(written).toEqual([]);
  });
});
