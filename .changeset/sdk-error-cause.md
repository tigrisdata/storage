---
"@tigrisdata/storage": minor
"@tigrisdata/iam": minor
---

Errors now carry the server's answer as `cause`: its error code as `name`, its message, the HTTP status in `$metadata.httpStatusCode`, and, for calls that do not go through the AWS SDK, the full reply in `body`. Error messages and names are unchanged.

- `@tigrisdata/iam`: `updateUserRole` and `removeUser` take `skipOwnerCheck` to skip the request that looks up the organization owner; the check stays on by default. `inviteUser`, `updateUserRole`, `removeUser`, `deleteOrganization` and `listTeams` succeed only when the server answers `status: "success"`.
- `@tigrisdata/iam`: `listTeams`, `deleteOrganization` and `getUsage` ask for JSON, so a refused request reports the server's reason.
- `@tigrisdata/storage`: `getStats` takes `include` to choose which bucket details to load; the default is still all of them. `restoreBucket` asks for JSON.
