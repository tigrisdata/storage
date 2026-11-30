---
"@tigrisdata/cli": patch
---

`credentials temporary` and `access-keys create` now name the public IAM endpoint (`https://iam.storage.dev`) in the credentials they export, instead of the CLI's internal default.
