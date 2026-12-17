---
"@tigrisdata/cli": patch
---

`tigris objects put` no longer writes upload progress to stdout when the output is `--json` or piped, so the result parses as JSON.
