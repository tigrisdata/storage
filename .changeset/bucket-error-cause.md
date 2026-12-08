---
"@tigrisdata/storage": minor
---

`createBucket` errors now carry the AWS SDK error as `cause`, so callers can show the server's own message. The error's message and name are unchanged.
