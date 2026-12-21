import { keyvTestSuite, storageTestSuite } from '@keyv/test-suite';
import Keyv from 'keyv';
import { describe, it } from 'vitest';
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
