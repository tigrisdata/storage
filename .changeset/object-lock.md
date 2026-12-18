---
"@tigrisdata/storage": minor
"@tigrisdata/cli": minor
---

Add Object Lock support.

- `@tigrisdata/storage`: `createBucket` takes `enableObjectLock`; new `getBucketObjectLock` reads a bucket's Object Lock configuration, `enableBucketObjectLock` enables it on an existing snapshot bucket (irreversibly), and `setBucketDefaultRetention` sets or removes the default retention without ever enabling the lock; new `getObjectRetention`, `setObjectRetention`, `getObjectLegalHold` and `setObjectLegalHold` manage a version's lock. `put` and `copy` take `retention` and `legalHold`, `remove` takes `bypassGovernance`, and `head` and `put` return `versionId` plus, from `head`, the version's `retention` and `legalHold`.
- `@tigrisdata/cli`: `buckets create --enable-object-lock`, new `buckets object-lock get|enable|set`, new `objects set-retention` and `objects set-legal-hold`, lock flags on `objects put` (`--retention-mode`, `--retain-until`, `--retain-days`, `--legal-hold`), `--bypass-governance` on `objects delete`, and the lock state in `objects info`.
