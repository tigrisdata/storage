---
"@tigrisdata/storage": minor
---

`removeBucket` errors now carry the AWS SDK error as `cause`, so callers can show the S3 error name and status. The error's message and name are unchanged.
