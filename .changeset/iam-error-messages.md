---
"@tigrisdata/storage": patch
"@tigrisdata/iam": patch
"@tigrisdata/cli": patch
---

Failed IAM requests now report the server's reason in the error message instead of the HTTP status text, for example `Rate exceeded` instead of `Bad Request`.

- `@tigrisdata/cli`: throttled requests exit with code 4, and any request refused with HTTP 403 exits with code 2.
