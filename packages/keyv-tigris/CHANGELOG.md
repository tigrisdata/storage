# @tigrisdata/keyv-tigris

## 2.0.2

First 2.x release. Versions 2.0.0 and 2.0.1 were used by an earlier release that was removed from npm, and npm never accepts a version again, so this release skips them.

### Major Changes

- [#459](https://github.com/tigrisdata/storage/pull/459) [`e4fa663`](https://github.com/tigrisdata/storage/commit/e4fa66316fb1f6304de249c312ce2c30896f22d3) Thanks [@designcode](https://github.com/designcode)! - Support Keyv 6. `keyv` is now a peer dependency at `^6.2.0`; Keyv 5 is no longer supported, so upgrade `keyv` alongside this package. Keyv 6 needs Node.js 22.19.0 or newer, and so does this package now.

  Existing data stays readable. Keyv 6 leaves namespacing to the adapter, so the adapter now adds the `<namespace>:<key>` prefix that Keyv 5 used to add, and defaults to the `keyv` namespace as Keyv 5 did. Without that default, Keyv 6 would read and write keys without a prefix, and `clear()` would delete every object in the bucket.

  The adapter also follows the Keyv 6 storage adapter contract: `set` resolves to a boolean, `setMany` and `deleteMany` resolve to one boolean per key, and the class extends `Hookified`. The unused `@keyv/serialize` and `dotenv` dependencies are removed.
