---
"@tigrisdata/cli": patch
"@tigrisdata/iam": patch
"@tigrisdata/cli-shell": patch
---

The default IAM endpoint is now the public `https://iam.storage.dev`, the one the Tigris docs name, instead of the internal `https://iam.storageapi.dev`. The CLI's own calls (including the browser shell), the IAM SDK, and the credentials that `credentials temporary` and `access-keys create` export now all use the same endpoint.
