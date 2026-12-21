---
"@tigrisdata/keyv-tigris": major
---

Support Keyv 6. `keyv` is now a peer dependency at `^6.2.0`; Keyv 5 is no longer supported, so upgrade `keyv` alongside this package. Keyv 6 needs Node.js 22.19.0 or newer, and so does this package now.

Existing data stays readable. Keyv 6 leaves namespacing to the adapter, so the adapter now adds the `<namespace>:<key>` prefix that Keyv 5 used to add, and defaults to the `keyv` namespace as Keyv 5 did. Without that default, Keyv 6 would read and write keys without a prefix, and `clear()` would delete every object in the bucket.

The adapter also follows the Keyv 6 storage adapter contract: `set` resolves to a boolean, `setMany` and `deleteMany` resolve to one boolean per key, and the class extends `Hookified`. The unused `@keyv/serialize` and `dotenv` dependencies are removed.
