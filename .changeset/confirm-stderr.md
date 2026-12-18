---
"@tigrisdata/cli": patch
---

Confirmation prompts now write to stderr instead of stdout, so a command run with `--json` in a terminal still prints only its JSON result on stdout.
