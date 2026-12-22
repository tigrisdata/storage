---
"@tigrisdata/agent-kit": patch
---

Stop installing `dotenv` with this package. Nothing in its published code imports it; only its own tests did.
