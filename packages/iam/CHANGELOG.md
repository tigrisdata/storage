# @tigrisdata/iam

## 2.10.1

### Patch Changes

- [#472](https://github.com/tigrisdata/storage/pull/472) [`2da9eaf`](https://github.com/tigrisdata/storage/commit/2da9eaf7fae6a464da06cfeb29a784c28399cd81) Thanks [@MantasMiksys](https://github.com/MantasMiksys)! - Failed IAM requests now report the server's reason in the error message instead of the HTTP status text, for example `Rate exceeded` instead of `Bad Request`.
  - `@tigrisdata/cli`: throttled requests exit with code 4, and requests refused for missing permissions, an unknown access key, a wrong signature or a wrong clock exit with code 2.

## 2.10.0

### Minor Changes

- [#465](https://github.com/tigrisdata/storage/pull/465) [`cf7c7de`](https://github.com/tigrisdata/storage/commit/cf7c7de53234f454753b89cbf26528339973a2fd) Thanks [@tahakhan](https://github.com/tahakhan)! - Errors now carry the server's answer as `cause`: its error code as `name`, its message, the HTTP status in `$metadata.httpStatusCode`, and, for calls that do not go through the AWS SDK, the full reply in `body`. Error messages and names are unchanged.
  - `@tigrisdata/iam`: `updateUserRole` and `removeUser` take `skipOwnerCheck` to skip the request that looks up the organization owner; the check stays on by default. `inviteUser`, `updateUserRole`, `removeUser`, `deleteOrganization` and `listTeams` succeed only when the server answers `status: "success"`.
  - `@tigrisdata/iam`: `listTeams`, `deleteOrganization` and `getUsage` ask for JSON, so a refused request reports the server's reason.
  - `@tigrisdata/storage`: `getStats` takes `include` to choose which bucket details to load; the default is still all of them. `restoreBucket` asks for JSON.

## 2.9.1

### Patch Changes

- [#438](https://github.com/tigrisdata/storage/pull/438) [`2b7318d`](https://github.com/tigrisdata/storage/commit/2b7318d98d59adc2f74ee778c45531e0ebb4fac4) Thanks [@claude](https://github.com/apps/claude)! - The default IAM endpoint is now the public `https://iam.storage.dev`, the one the Tigris docs name, instead of the internal `https://iam.storageapi.dev`. The CLI's own calls (including the browser shell), the IAM SDK, and the credentials that `credentials temporary` and `access-keys create` export now all use the same endpoint.

## 2.9.0

### Minor Changes

- [#430](https://github.com/tigrisdata/storage/pull/430) [`b7f4809`](https://github.com/tigrisdata/storage/commit/b7f48099842e0e14a15c324b841728718bbffc06) Thanks [@designcode](https://github.com/designcode)! - Add `createTemporaryCredentials(name, options)` to `@tigrisdata/iam`. It issues temporary credentials (STS `GetFederationToken`) limited to one bucket, with `access: 'read' | 'write' | 'readwrite'`, exact `actions`, or a full `policy`, and an optional `durationSeconds` (900 to 129600). The result plugs straight into `@tigrisdata/storage`. It needs an access key, as Tigris refuses OAuth sessions here. Set `stsEndpoint` or `TIGRIS_STS_ENDPOINT` to use an STS endpoint other than `https://sts.storage.dev`.

  `@tigrisdata/iam` now depends on `@smithy/signature-v4`, `@aws-crypto/sha256-js` and `@aws-sdk/xml-builder` instead of bundling its own copies, which shrinks its build from about 84 KB to 31 KB. Apps that also use `@tigrisdata/storage` share one copy of each.

  Errors with an XML body, such as S3 and STS errors, now report the gateway's message instead of just the HTTP status text.

## 2.8.0

### Minor Changes

- [#368](https://github.com/tigrisdata/storage/pull/368) [`d9c5e75`](https://github.com/tigrisdata/storage/commit/d9c5e753ec7c31a88f543de338b9352ca9a03c99) Thanks [@designcode](https://github.com/designcode)! - Access keys gain a scope. `createAccessKey(name, { scope })` sets it at creation and the new `setAccessKeyScope(id, scope)` changes it on an existing key, leaving its bucket roles as they are. `standard` (the default) grants the implicit default-allowed operations such as creating and listing buckets on top of what the key's policies and bucket roles grant; `no_default_allow` limits the key to what they explicitly allow. `getAccessKey` and `listAccessKeys` report it as `scope`, and `ACCESS_KEY_SCOPES` lists the valid values.

## 2.7.0

### Minor Changes

- [#344](https://github.com/tigrisdata/storage/pull/344) [`2cffc3b`](https://github.com/tigrisdata/storage/commit/2cffc3b863da017fbbdfccc3e56ba3a5aa4821fd) Thanks [@designcode](https://github.com/designcode)! - `deleteOrganization(organizationId)` deletes an organization you own, through `DELETE /tigris-iam/namespaces` scoped to that organization. The gateway accepts it only from an OAuth session, only for Tigris-native organizations, only from the owner, and only once the organization is empty (no buckets, access keys, policies, teams, or other members); its shares and invitations are removed with it. Gateway errors are returned as is, and so are transport failures — as `{ error }`, never a throw; `removeAccessKey` now does the same.

  Errors from the IAM gateway now carry its reason (`{ status: "error", message }`) instead of the HTTP status text, so a refused request says why rather than `Bad Request`.

- [#356](https://github.com/tigrisdata/storage/pull/356) [`ef397c4`](https://github.com/tigrisdata/storage/commit/ef397c48bac56359535c48228158044f7585ffce) Thanks [@designcode](https://github.com/designcode)! - `getUsage({ month })` fetches the organization's usage and charges for a billing month from the management API — the data behind the console's Usage page: every charge with its quantity, billed quantity, tiers and amount, plus subtotal, credits, total, plan and invoice state. Defaults to the current month; needs a session token.

## 2.6.0

### Minor Changes

- [#326](https://github.com/tigrisdata/storage/pull/326) [`5fb9f14`](https://github.com/tigrisdata/storage/commit/5fb9f14fdb6e16dce3a150aab883dce49abc5ca2) Thanks [@MantasMiksys](https://github.com/MantasMiksys)! - Keep `Sid` and `Condition` in IAM policy documents

  Policy documents were mapped field by field in four places, and every mapping
  listed only `Effect`, `Action` and `Resource`. Conditions were dropped when
  creating a policy, when updating one, and when reading one back, so an
  IP-restricted or time-limited policy silently became unrestricted, and a
  description-only `tigris iam policies edit` stripped the condition of a policy
  created elsewhere. `toApiDocument` and `fromApiDocument` now own the mapping and
  carry both fields.

## 2.5.1

### Patch Changes

- [#286](https://github.com/tigrisdata/storage/pull/286) [`73d4a3e`](https://github.com/tigrisdata/storage/commit/73d4a3e679845ea1f0f690a0753c4c00400dcbf9) Thanks [@designcode](https://github.com/designcode)! - Use the Web Crypto global instead of `node:crypto` for request UUIDs, so the
  package can be bundled for a browser. `crypto.randomUUID()` is the same source
  already used by `addPolicy` and `editPolicy`.

## 2.5.0

### Minor Changes

- [#281](https://github.com/tigrisdata/storage/pull/281) [`abf2574`](https://github.com/tigrisdata/storage/commit/abf2574d38a9a29096bbd2c96275fbccfe9c34d1) Thanks [@designcode](https://github.com/designcode)! - Add the `ReadWrite` access key role and centralize role types in `@tigrisdata/iam`.

  `ReadWrite` grants object read and write on a bucket, sitting between `ReadOnly`
  and `Editor`. It is accepted anywhere a bucket role is — `assignBucketRoles`,
  `createAccessKey`, `tigris access-keys assign --role ReadWrite`, and the
  `credentials.role` option on agent-kit's `createWorkspace` / `createForks`.

  The role union previously lived as four inline string-literal types in `iam` plus
  duplicated copies in `cli` and `agent-kit`, which had already drifted apart. It
  now lives once in `packages/iam/src/lib/access-key/types.ts` and is exported from
  the package root as `AccessKeyRole`, with `ACCESS_KEY_ROLES` for runtime
  validation and `BucketRoleAssignment` for `{ bucket, role }` pairs. The shared
  `AccessKey` and IAM list-response types moved to the same module.

  This also fixes a type fidelity bug: `createAccessKey`'s `bucketsRole` option and
  the raw IAM list response both excluded `NamespaceAdmin`, even though the API
  accepts and returns it in that field.

## 2.4.0

### Minor Changes

- [#270](https://github.com/tigrisdata/storage/pull/270) [`bf9b848`](https://github.com/tigrisdata/storage/commit/bf9b84802dfcd8e9aedaac516b7d6b6e6678689c) Thanks [@designcode](https://github.com/designcode)! - Add opt-in request retry and injectable error hooks to the HTTP client.

  `retry` can be set on any `config` option, or per request. It is opt-in —
  omitted or `false` performs a single attempt, matching existing behavior. When
  enabled it defaults to 3 attempts with exponential backoff and full jitter,
  honors `Retry-After`, and retries only `408`, `429`, and `5xx`; `400` and `403`
  are deliberately excluded because they are deterministic for this client.
  `shouldRetry` overrides the decision entirely.

  Transport failures — where the request never produced a response — are treated
  separately from status codes, because the outcome is unknown and a write may
  already have landed. They are retried only when the request method is safe to
  re-send (`GET` and `HEAD`); enabling `retry` on a `POST`, `PUT`, `PATCH`, or
  `DELETE` retries retryable statuses but not transport failures. Set
  `retryNetworkErrors: true` to opt a known-safe operation back in. Status-code
  retries are unaffected by the method.

  ```ts
  await updateBucket("my-bucket", {
    access: "public",
    config: { retry: { attempts: 5 } },
  });
  ```

  `setTigrisHttpHooks({ onError, onRetry })` registers process-wide observability
  callbacks so telemetry (Sentry, logging, metrics) can be wired in without this
  SDK taking on the dependency. Hooks are observational: a throwing or rejecting
  hook can never fail a request, and none are awaited. A single registration
  covers every Tigris SDK package in the process, so registering through
  `@tigrisdata/storage` also reports `@tigrisdata/iam` failures.

  The hook context reports `origin` and `path` separately, so a consumer can use
  the host-independent `path` as an identifier or recompose the absolute URL as
  `${origin}${path}` to match what another HTTP client would report for the same
  endpoint. The `shouldRetry` predicate receives the same pair.

  Both `retry` and the hooks cover requests made through the Tigris HTTP client —
  the bucket, fork, and IAM operations. Object data-plane calls (`put`, `get`,
  `list`, multipart) go through the AWS SDK's S3 client, which applies its own
  retry policy and is not covered by the hooks.

  Also fixes a latent crash where a 2xx response carrying a JSON content-type but
  an empty body — as `POST ?restore` returns — threw a parse error out of
  `request()` instead of resolving.

## 2.3.0

### Minor Changes

- [#257](https://github.com/tigrisdata/storage/pull/257) [`6b090d4`](https://github.com/tigrisdata/storage/commit/6b090d4a6ec16908db636ae1a5a30232a77f5fb4) Thanks [@designcode](https://github.com/designcode)! - Introduces deleteTeam method in iam package

## 2.2.2

### Patch Changes

- [#206](https://github.com/tigrisdata/storage/pull/206) [`e44ef8a`](https://github.com/tigrisdata/storage/commit/e44ef8a784d32d9733196ae754b2fdd519552698) Thanks [@designcode](https://github.com/designcode)! - Fix `listPolicies` never returning a `paginationToken`. The `IsTruncated` and `Marker` fields are nested inside `ListPoliciesResult` in the API response, but were being read from the top level, so the next-page token was always `undefined`.

## 2.2.1

### Patch Changes

- [#183](https://github.com/tigrisdata/storage/pull/183) [`a06a2bb`](https://github.com/tigrisdata/storage/commit/a06a2bb0234f6e0ddeb0c699d3e559ea94e94cb3) Thanks [@designcode](https://github.com/designcode)! - Stop mutating the global `process.env` when loading configuration. Previously, importing the server entry ran `dotenv.config()` as an import-time side effect, loading the consuming app's entire `.env` (including unrelated keys) into `process.env`.

  Configuration is now resolved on demand, per operation, directly from the environment: the SDK parses `.env` into a private object (never touching `process.env`), keeps only `TIGRIS_`-prefixed keys, and prefers explicitly-set `process.env` values. Importing the SDK no longer has side effects, and apps that manage their own environment are no longer overridden.

## 2.2.0

### Minor Changes

- [#166](https://github.com/tigrisdata/storage/pull/166) [`263e952`](https://github.com/tigrisdata/storage/commit/263e952183228ba1612e9dcfcc1f29ba2410bee3) Thanks [@designcode](https://github.com/designcode)! - Add `createTeam`, `editTeam`, and `listTeams` for managing teams within an organization.
  - `createTeam(team, options?)` creates a team from a `CreateTeamInput` (`name` required, optional `description` and `members`) and returns the new `teamId`.
  - `editTeam(teamId, team, options?)` applies a partial update (`Partial<CreateTeamInput>`); it errors with `No fields to update` when no fields are provided.
  - `listTeams(options?)` returns the organization's teams, each mapped to a `Team` (`id`, `name`, `description`, `members`, `createdAt`, `updatedAt`).

  Also exports the `CreateTeamInput`, `CreateTeamOptions`, `CreateTeamResponse`, `EditTeamOptions`, `EditTeamResponse`, `ListTeamsOptions`, `ListTeamsResponse`, and `Team` types.

  ```ts
  import { createTeam, editTeam, listTeams } from "@tigrisdata/iam";

  const { data } = await createTeam({
    name: "engineering",
    description: "Engineering team",
    members: ["user@example.com"],
  });

  await editTeam(data.teamId, { name: "engineering-renamed" });

  const { data: teams } = await listTeams();
  ```
