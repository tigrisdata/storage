---
"@tigrisdata/cli": patch
---

Report handled errors again with `@sentry/node` 11.28 or later. Its `Modules` integration now reads package versions asynchronously, so a handled error reported right before the CLI exits was lost. The CLI no longer enables that integration.
