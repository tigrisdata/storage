import { randomUUID } from 'node:crypto';
import { keyvTestSuite, storageTestSuite } from '@keyv/test-suite';
import { head, put, remove } from '@tigrisdata/storage';
import Keyv from 'keyv';
import { describe, expect, it } from 'vitest';
import KeyvTigris from '../index';

const store = () => new KeyvTigris();

describe('through Keyv', () => {
  keyvTestSuite(it, Keyv, store);
});

describe('adapter directly', () => {
  storageTestSuite(it, store, {
    // The getter/setter test expects no namespace on a fresh adapter; this one
    // defaults to `keyv` so a bare clear() stays out of unrelated objects.
    namespace: false,
    // Expiry is enforced by Keyv core from the envelope it stores, not by the
    // adapter, so the adapter-level ttl tests do not apply.
    ttl: false,
  });
});

describe('namespacing', () => {
  it.each([
    ['the default namespace', undefined, 'keyv'],
    ['a named namespace', 'users', 'users'],
  ])('reads an object Keyv 5 wrote under %s', async (_, namespace, prefix) => {
    const key = randomUUID();
    const objectKey = `${prefix}:${key}`;
    // Keyv 5 stored `<namespace>:<key>` holding its JSON `{ value }` envelope.
    await put(objectKey, JSON.stringify({ value: 'from keyv 5' }), {
      contentType: 'application/json',
    });

    try {
      const keyv = new Keyv({ store: store(), namespace });
      expect(await keyv.get(key)).toBe('from keyv 5');
    } finally {
      await remove(objectKey);
    }
  });

  it('clear() leaves objects outside the namespace', async () => {
    const outside = `keyv-tigris-test-${randomUUID()}`;
    await put(outside, 'not a keyv value');

    try {
      const keyv = new Keyv({
        store: store(),
        namespace: `ns-${randomUUID()}`,
      });
      await keyv.set('inside', 'value');
      await keyv.clear();

      expect(await keyv.get('inside')).toBeUndefined();
      const { data } = await head(outside);
      expect(data).toBeDefined();
    } finally {
      await remove(outside);
    }
  });
});
