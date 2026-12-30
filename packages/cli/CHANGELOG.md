# @tigrisdata/cli

## 3.21.2

### Patch Changes

- [#472](https://github.com/tigrisdata/storage/pull/472) [`2da9eaf`](https://github.com/tigrisdata/storage/commit/2da9eaf7fae6a464da06cfeb29a784c28399cd81) Thanks [@MantasMiksys](https://github.com/MantasMiksys)! - Failed IAM requests now report the server's reason in the error message instead of the HTTP status text, for example `Rate exceeded` instead of `Bad Request`.
  - `@tigrisdata/cli`: throttled requests exit with code 4, and requests refused for missing permissions, an unknown access key, a wrong signature or a wrong clock exit with code 2.
- Updated dependencies [[`2da9eaf`](https://github.com/tigrisdata/storage/commit/2da9eaf7fae6a464da06cfeb29a784c28399cd81)]:
  - @tigrisdata/storage@3.30.1
  - @tigrisdata/iam@2.10.1

## 3.21.1

### Patch Changes

- [#457](https://github.com/tigrisdata/storage/pull/457) [`309eb3b`](https://github.com/tigrisdata/storage/commit/309eb3b48dfaf1b6d6344a5aee9df6ff4238109f) Thanks [@designcode](https://github.com/designcode)! - Report handled errors again with `@sentry/node` 11.28 or later. Its `Modules` integration now reads package versions asynchronously, so a handled error reported right before the CLI exits was lost. The CLI no longer enables that integration.

## 3.21.0

### Minor Changes

- [#444](https://github.com/tigrisdata/storage/pull/444) [`0231081`](https://github.com/tigrisdata/storage/commit/0231081c076bee1f8561fae859bcb443a8dc00a8) Thanks [@designcode](https://github.com/designcode)! - Add Object Lock support.
  - `@tigrisdata/storage`: `createBucket` takes `enableObjectLock`; new `getBucketObjectLock` reads a bucket's Object Lock configuration, `enableBucketObjectLock` enables it on an existing snapshot bucket (irreversibly), and `setBucketDefaultRetention` sets or removes the default retention without ever enabling the lock; new `getObjectRetention`, `setObjectRetention`, `getObjectLegalHold` and `setObjectLegalHold` manage a version's lock. `put` and `copy` take `retention` and `legalHold`, `remove` takes `bypassGovernance`, and `head` and `put` return `versionId` plus, from `head`, the version's `retention` and `legalHold`.
  - `@tigrisdata/cli`: `buckets create --enable-object-lock`, new `buckets object-lock get|enable|set`, new `objects set-retention` and `objects set-legal-hold`, lock flags on `objects put` (`--retention-mode`, `--retain-until`, `--retain-days`, `--legal-hold`), `--bypass-governance` on `objects delete`, and the lock state in `objects info`.

### Patch Changes

- [#444](https://github.com/tigrisdata/storage/pull/444) [`0231081`](https://github.com/tigrisdata/storage/commit/0231081c076bee1f8561fae859bcb443a8dc00a8) Thanks [@designcode](https://github.com/designcode)! - Confirmation prompts now write to stderr instead of stdout, so a command run with `--json` in a terminal still prints only its JSON result on stdout.

- [#444](https://github.com/tigrisdata/storage/pull/444) [`0231081`](https://github.com/tigrisdata/storage/commit/0231081c076bee1f8561fae859bcb443a8dc00a8) Thanks [@designcode](https://github.com/designcode)! - `tigris objects put` no longer writes upload progress to stdout when the output is `--json` or piped, so the result parses as JSON.
- Updated dependencies [[`0231081`](https://github.com/tigrisdata/storage/commit/0231081c076bee1f8561fae859bcb443a8dc00a8)]:
  - @tigrisdata/storage@3.29.0

## 3.20.1

### Patch Changes

- [#438](https://github.com/tigrisdata/storage/pull/438) [`2b7318d`](https://github.com/tigrisdata/storage/commit/2b7318d98d59adc2f74ee778c45531e0ebb4fac4) Thanks [@claude](https://github.com/apps/claude)! - The default IAM endpoint is now the public `https://iam.storage.dev`, the one the Tigris docs name, instead of the internal `https://iam.storageapi.dev`. The CLI's own calls (including the browser shell), the IAM SDK, and the credentials that `credentials temporary` and `access-keys create` export now all use the same endpoint.
- Updated dependencies [[`e489d9c`](https://github.com/tigrisdata/storage/commit/e489d9ca7f8b61bcce4ce9b5f5516bf38fd213a5), [`2b7318d`](https://github.com/tigrisdata/storage/commit/2b7318d98d59adc2f74ee778c45531e0ebb4fac4)]:
  - @tigrisdata/storage@3.27.0
  - @tigrisdata/iam@2.9.1

## 3.20.0

### Minor Changes

- [#430](https://github.com/tigrisdata/storage/pull/430) [`b7f4809`](https://github.com/tigrisdata/storage/commit/b7f48099842e0e14a15c324b841728718bbffc06) Thanks [@designcode](https://github.com/designcode)! - Support temporary credentials. `tigris credentials temporary <bucket> --name <name> --access read|write|readwrite` issues credentials limited to one bucket (or use `--actions` or `--policy`), lasting `--duration` (default 1h). `--export` prints them as shell `export` lines for `eval "$(...)"`, with `--for aws` for the AWS variable names. Issuing needs an access key. Logged in with OAuth, the command offers to create one for the bucket (ReadOnly or ReadWrite, matching what is granted), or to stop so you can log in with an access key.

  The CLI now also authenticates with temporary credentials: `AWS_SESSION_TOKEN` or `TIGRIS_STORAGE_SESSION_TOKEN` alongside the matching access key variables, or an AWS profile that holds a session token. Access errors then say the credentials are temporary, and `whoami`, `credentials test` and the access-key and IAM commands explain what temporary credentials can't do instead of failing with "Access Denied".

### Patch Changes

- Updated dependencies [[`b7f4809`](https://github.com/tigrisdata/storage/commit/b7f48099842e0e14a15c324b841728718bbffc06), [`b7f4809`](https://github.com/tigrisdata/storage/commit/b7f48099842e0e14a15c324b841728718bbffc06)]:
  - @tigrisdata/iam@2.9.0
  - @tigrisdata/storage@3.26.0

## 3.19.0

### Minor Changes

- [#423](https://github.com/tigrisdata/storage/pull/423) [`61852fd`](https://github.com/tigrisdata/storage/commit/61852fd4e08390c1a39f7da000de2b71f2b1b8e7) Thanks [@designcode](https://github.com/designcode)! - Add `--no-overwrite` to `tigris objects put` and `tigris cp` (local to remote). A single upload fails if the key exists; recursive and wildcard copies skip existing keys and report how many were skipped.

### Patch Changes

- [#424](https://github.com/tigrisdata/storage/pull/424) [`00ed2d3`](https://github.com/tigrisdata/storage/commit/00ed2d3e6b46ebcd2e7fa6443786870963173ddb) Thanks [@designcode](https://github.com/designcode)! - Stop the standalone binary from printing a Sentry "No diagnostics-channel injection detected" warning on every command. Telemetry now enables only the Sentry integrations error reporting needs, instead of every default minus a denylist.
- Updated dependencies [[`61852fd`](https://github.com/tigrisdata/storage/commit/61852fd4e08390c1a39f7da000de2b71f2b1b8e7)]:
  - @tigrisdata/storage@3.25.0

## 3.18.0

### Minor Changes

- [#421](https://github.com/tigrisdata/storage/pull/421) [`80b47c7`](https://github.com/tigrisdata/storage/commit/80b47c71615ac7f537fca5935b50c064e3276017) Thanks [@designcode](https://github.com/designcode)! - Add `--soft-delete` and `--retention-days` to `tigris buckets create` to enable soft delete when creating a bucket

- [#419](https://github.com/tigrisdata/storage/pull/419) [`91e7bda`](https://github.com/tigrisdata/storage/commit/91e7bda4830024d34554163484c17e72097642f9) Thanks [@designcode](https://github.com/designcode)! - Add support for [global user metadata](https://www.tigrisdata.com/docs/objects/global-user-metadata/).
  - `@tigrisdata/storage`: `createBucket` accepts `enableGlobalUserMetadata` to replicate objects' user metadata to every region, and `list` accepts `includeMetadata` to return each object's user metadata as `metadata` on every item.
  - `@tigrisdata/cli`: `tigris buckets create` and `tigris mk` accept `--global-user-metadata`.

- [#422](https://github.com/tigrisdata/storage/pull/422) [`3810090`](https://github.com/tigrisdata/storage/commit/3810090d23dce33d7089be46c0c7c8e91fafd403) Thanks [@designcode](https://github.com/designcode)! - Add `--skip-patterns` to `tigris buckets set-migration`, and show the patterns in `tigris buckets get`

### Patch Changes

- Updated dependencies [[`80b47c7`](https://github.com/tigrisdata/storage/commit/80b47c71615ac7f537fca5935b50c064e3276017), [`91e7bda`](https://github.com/tigrisdata/storage/commit/91e7bda4830024d34554163484c17e72097642f9), [`3810090`](https://github.com/tigrisdata/storage/commit/3810090d23dce33d7089be46c0c7c8e91fafd403)]:
  - @tigrisdata/storage@3.24.0

## 3.17.2

### Patch Changes

- [#372](https://github.com/tigrisdata/storage/pull/372) [`f7600ff`](https://github.com/tigrisdata/storage/commit/f7600ffb32ef98bb46ff4a9ee5bf32a4200ee59b) Thanks [@katieschilling](https://github.com/katieschilling)! - Usage analytics now record each command's outcome (success, exit code, duration, error category) and the first-touch surface on the person. Telemetry is sent by a background process after the command exits, so commands no longer wait on the network when they finish (previously up to ~300ms with error reporting on).

## 3.17.1

### Patch Changes

- [#378](https://github.com/tigrisdata/storage/pull/378) [`0baa6a6`](https://github.com/tigrisdata/storage/commit/0baa6a62dca246835d0d459ed496aac6b1e45bd6) Thanks [@renovate](https://github.com/apps/renovate)! - Error reporting moves to Sentry 11 with data collection kept exactly as restricted as before: no user info, headers, bodies, query strings or stack-frame locals, and the same redaction of everything that is sent. The reporter is now loaded only when telemetry is on, and in the background, so an opted-out install never loads it and a runtime it does not support gets a CLI without error reporting rather than a crash on startup. The CLI now declares Node.js 20.19 or later as its minimum.

## 3.17.0

### Minor Changes

- [#368](https://github.com/tigrisdata/storage/pull/368) [`d9c5e75`](https://github.com/tigrisdata/storage/commit/d9c5e753ec7c31a88f543de338b9352ca9a03c99) Thanks [@designcode](https://github.com/designcode)! - `tigris access-keys create --default-permissions disable` creates a key without the default permissions — it can do only what its roles and policies explicitly allow — and `tigris access-keys set <id> --default-permissions enable|disable` changes the setting on an existing key, leaving its bucket roles as they are. This is the console's "Enable default permissions" toggle; JSON output carries it as the SDK's `scope` (`standard` or `no_default_allow`). `access-keys get` and `access-keys list` show the setting for every key.

### Patch Changes

- Updated dependencies [[`d9c5e75`](https://github.com/tigrisdata/storage/commit/d9c5e753ec7c31a88f543de338b9352ca9a03c99)]:
  - @tigrisdata/iam@2.8.0

## 3.16.0

### Minor Changes

- [#360](https://github.com/tigrisdata/storage/pull/360) [`198eaad`](https://github.com/tigrisdata/storage/commit/198eaadbb5ee006fe904d890bc5db13a8a7bf771) Thanks [@designcode](https://github.com/designcode)! - `tigris buckets purge` permanently destroys one or more soft-deleted buckets (comma-separated), after a confirmation that names them; `--yes` skips it. Each bucket is purged in turn, failures are reported per bucket without stopping the rest, and the exit code is non-zero if any failed. Purged buckets can no longer be restored.

### Patch Changes

- Updated dependencies [[`198eaad`](https://github.com/tigrisdata/storage/commit/198eaadbb5ee006fe904d890bc5db13a8a7bf771)]:
  - @tigrisdata/storage@3.23.0

## 3.15.0

### Minor Changes

- [#344](https://github.com/tigrisdata/storage/pull/344) [`2cffc3b`](https://github.com/tigrisdata/storage/commit/2cffc3b863da017fbbdfccc3e56ba3a5aa4821fd) Thanks [@designcode](https://github.com/designcode)! - `tigris access-keys delete` takes a comma-separated list of IDs, like `buckets delete`: one confirmation for the batch that names every key, each key deleted in turn, failures reported per key without stopping the rest, and a non-zero exit if any failed.

- [#344](https://github.com/tigrisdata/storage/pull/344) [`2cffc3b`](https://github.com/tigrisdata/storage/commit/2cffc3b863da017fbbdfccc3e56ba3a5aa4821fd) Thanks [@designcode](https://github.com/designcode)! - `tigris orgs delete [id]` deletes an organization you own, after a confirmation (`--yes` skips it). With no ID it lets you pick one from a list; organization names are not unique, so they are not accepted. The organization must be empty first; the gateway's reason is shown otherwise (IAM gateway errors now surface their message instead of the HTTP status text, for every IAM command). Your last organization cannot be deleted, and Fly.io organizations are not offered. If the deleted organization was the active one, the first remaining organization becomes active and is named, so the next command just works; JSON output always reports `activeOrganization`.

- [#356](https://github.com/tigrisdata/storage/pull/356) [`ef397c4`](https://github.com/tigrisdata/storage/commit/ef397c48bac56359535c48228158044f7585ffce) Thanks [@designcode](https://github.com/designcode)! - `tigris usage` shows the active organization's usage and charges for the current month, or any month with `--month YYYY-MM`. Line items with zero usage are hidden unless `--all` is given; `--format json` returns the full invoice. Requires OAuth login.

### Patch Changes

- [#344](https://github.com/tigrisdata/storage/pull/344) [`2cffc3b`](https://github.com/tigrisdata/storage/commit/2cffc3b863da017fbbdfccc3e56ba3a5aa4821fd) Thanks [@designcode](https://github.com/designcode)! - Requests the CLI makes through the Tigris HTTP client (bucket listing and stats, copy/move, bucket settings) are retried on transient failures — 3 attempts with backoff and full jitter on 408/429/5xx and network errors — instead of failing on the first blip. Requests that go through the AWS SDK's S3 client keep its own retry policy, as before.
- Updated dependencies [[`2cffc3b`](https://github.com/tigrisdata/storage/commit/2cffc3b863da017fbbdfccc3e56ba3a5aa4821fd), [`ef397c4`](https://github.com/tigrisdata/storage/commit/ef397c48bac56359535c48228158044f7585ffce)]:
  - @tigrisdata/iam@2.7.0

## 3.14.0

### Minor Changes

- [#342](https://github.com/tigrisdata/storage/pull/342) [`a075099`](https://github.com/tigrisdata/storage/commit/a07509989bcc21c1a3d9450e4f7aaad4e6073508) Thanks [@designcode](https://github.com/designcode)! - `tigris buckets list` takes `--forks-only` (only buckets that are forks of another bucket) and `--owner <username>` (only buckets owned by that user). Both compose with `--deleted` and pagination; like `--deleted`, they do not apply to the separate `--forks-of` listing.

### Patch Changes

- [#340](https://github.com/tigrisdata/storage/pull/340) [`4389df5`](https://github.com/tigrisdata/storage/commit/4389df5e7bf86170ca0e2bdd6677109464a3bc33) Thanks [@designcode](https://github.com/designcode)! - - Pressing Ctrl-C at a prompt prints `Operation cancelled` again. On Node 24 it printed `Error: readline was closed` and was reported as a crash.
  - Usage lines now read the way a command is typed: `tigris <command> [options]` and `tigris access-keys create <name> [options]` rather than `tigris [options] [command]`.
  - `tigris --help` opens with the CLI's name and version again (`Tigris CLI 3.13.0 — command line interface for Tigris`).
- Updated dependencies [[`a075099`](https://github.com/tigrisdata/storage/commit/a07509989bcc21c1a3d9450e4f7aaad4e6073508)]:
  - @tigrisdata/storage@3.22.0

## 3.13.0

### Minor Changes

- [#331](https://github.com/tigrisdata/storage/pull/331) [`8fb552e`](https://github.com/tigrisdata/storage/commit/8fb552e8b379796edc02237011ddca99400a9aa4) Thanks [@designcode](https://github.com/designcode)! - `tigris access-keys create` can now scope the key and hand its credentials over where they are needed:
  - `--bucket` / `--role` / `--admin` scope the key at creation, with the same pairing rules as `access-keys assign`, so a scoped key no longer needs a second command.
  - `--env [path]` writes the credentials to a dotenv file (default `./.env`). Existing assignments are replaced in place, everything else in the file is left alone (permissions included), a new file is created readable by its owner only, and the secret is no longer printed to the terminal. Warns when the file is not covered by `.gitignore`. A key scoped to one bucket also writes the bucket variable. The file is replaced atomically, so a write that fails part-way leaves it as it was; if it cannot be written at all, the credentials are printed instead and the command exits 1, so the one-time secret is never lost.
  - `--export` prints `export VAR=...` lines and nothing else on stdout, for `eval "$(tigris access-keys create my-key --bucket my-app-bucket --role Editor --export)"`.
  - `--for tigris|aws` chooses which SDK the variables are named for: `TIGRIS_STORAGE_*` for Tigris SDKs, or `AWS_*` plus Tigris endpoints and region for the AWS SDK. The endpoints are the ones the CLI itself is using (`configure --endpoint`, `TIGRIS_STORAGE_ENDPOINT`, `AWS_ENDPOINT_URL_*`, or the defaults), so a key made against a custom deployment points the SDK at that deployment.

  Access-key commands now honour an AWS profile's `endpoint_url_iam`, as storage commands already did.

  The `tigris init --agent` recipe now uses `tigris access-keys create … --env` instead of asking the agent to route the secret through a temporary file and `jq`.

- [#327](https://github.com/tigrisdata/storage/pull/327) [`4016e5e`](https://github.com/tigrisdata/storage/commit/4016e5ec9c7e6efacc0a8c328fcd3d10879e6dcd) Thanks [@designcode](https://github.com/designcode)! - Cleaner, narrower help output, modelled on cobra-based CLIs such as flyctl and auth0.
  - Commands and arguments in `specs.yaml` take a new optional `helpText`: a precise one-liner shown in help lists. The full `description` still appears on the command's own help page and in the generated docs.
  - Command lists show the bare command name instead of `cp|copy [options] <src> <dest>`; aliases move to an `Aliases:` section and the usage line no longer advertises the hidden `help` subcommand.
  - Long flags line up whether or not they have a short form, each section sizes its own column, an over-long flag sits on its own line instead of squeezing every description, and global flags are listed under `Global Options:`.
  - Long command lists are split under headings: the root list (Get started, Unix-style commands, Manage resources, CLI), `buckets` and `objects`. Specs declare them with `groups` on the parent and `group` on each command.
  - Headings, command names and flags are bold and the bracketed notes are dimmed on a colour terminal. Piped output and `NO_COLOR` stay plain.
  - `--format` and `--json` are always listed together under `Global Options:`, including on the root page. `-y, --yes` is still accepted everywhere but, apart from the root page, is only listed by the commands that ask for confirmation.
  - `--help` now shows allowed values, required flags and `Examples:`, and drops the `(default: false)` noise on plain flags.
  - `tigris help` and `tigris <command> help` print the same page as `--help`. They previously used a separate renderer that never wrapped, emitting lines over 200 characters.

### Patch Changes

- [#332](https://github.com/tigrisdata/storage/pull/332) [`46ea309`](https://github.com/tigrisdata/storage/commit/46ea30932ec73d3af58f091641c6feb5c9c57eef) Thanks [@designcode](https://github.com/designcode)! - In the browser build (`@tigrisdata/cli/browser`, used by `@tigrisdata/cli-shell`), `tigris login` now signs in with OAuth directly instead of first asking whether to use OAuth or an access key. Pass `--access-key`/`--access-secret`, or run `tigris login credentials`, to sign in with an access key.

## 3.12.2

### Patch Changes

- [#236](https://github.com/tigrisdata/storage/pull/236) [`a9876ab`](https://github.com/tigrisdata/storage/commit/a9876ab253f03a69ca1d3da08d914fc9ac3f227f) Thanks [@Xe](https://github.com/Xe)! - `tigris init --agent` prints its setup recipe in [ASD-STE100 Simplified
Technical English](https://www.asd-ste100.org/). Each step reads the same
  way to every agent that follows it.

  The goal is to make the instructions unambiguous for both humans and
  agents. A distracted operator and a less capable model read each step the
  same way.

  Each step is now one instruction per sentence in the imperative. Every
  condition is ahead of the command. All steps that carried two orders at
  once now use two sentences. An agent can no longer do half of a step
  and count it as complete.

- [#326](https://github.com/tigrisdata/storage/pull/326) [`5fb9f14`](https://github.com/tigrisdata/storage/commit/5fb9f14fdb6e16dce3a150aab883dce49abc5ca2) Thanks [@MantasMiksys](https://github.com/MantasMiksys)! - Keep `Sid` and `Condition` in IAM policy documents

  Policy documents were mapped field by field in four places, and every mapping
  listed only `Effect`, `Action` and `Resource`. Conditions were dropped when
  creating a policy, when updating one, and when reading one back, so an
  IP-restricted or time-limited policy silently became unrestricted, and a
  description-only `tigris iam policies edit` stripped the condition of a policy
  created elsewhere. `toApiDocument` and `fromApiDocument` now own the mapping and
  carry both fields.
- Updated dependencies [[`5fb9f14`](https://github.com/tigrisdata/storage/commit/5fb9f14fdb6e16dce3a150aab883dce49abc5ca2)]:
  - @tigrisdata/iam@2.6.0

## 3.12.1

### Patch Changes

- [#303](https://github.com/tigrisdata/storage/pull/303) [`60baf07`](https://github.com/tigrisdata/storage/commit/60baf07fbc0b3b0996da8da584c5fcd62c1bc242) Thanks [@claude](https://github.com/apps/claude)! - Fix `tigris --help` on narrow terminals. Commander only wraps a description when the aligned description column is at least 40 characters wide, and our widest command term is 30 characters — so below ~75 columns it stopped wrapping entirely and emitted lines up to 192 characters. Help output now stacks each description under its term and wraps to the terminal width whenever the aligned column would be too narrow to read; 80-column and wider output is unchanged.

## 3.12.0

### Minor Changes

- [#286](https://github.com/tigrisdata/storage/pull/286) [`73d4a3e`](https://github.com/tigrisdata/storage/commit/73d4a3e679845ea1f0f690a0753c4c00400dcbf9) Thanks [@designcode](https://github.com/designcode)! - Add `@tigrisdata/cli/browser`: the CLI running in a page.

  It is the same commander program, the same `src/lib` handlers and the same
  `specs.yaml` as the Node binary — a third esbuild target alongside the npm and
  bun-binary ones, reusing the seams the CLI already had (`CLIConfig.loadModule`,
  `setSpecs()`, `getStorageConfig()`). New commands reach it for free.

  ```ts
  import {
    createBrowserCli,
    setAccessKeySession,
  } from "@tigrisdata/cli/browser";

  await setAccessKeySession({ accessKeyId, secretAccessKey });
  const { stdout, exitCode } = await createBrowserCli(host).run([
    "objects",
    "list",
    "my-bucket",
  ]);
  ```

  77 of the 83 implemented commands are available. The six left out are
  machine-local or have no browser analogue: `update` and `init` spawn processes
  and write editor config, `bundle` streams a tar to stdout as binary, and the
  three `telemetry` commands are deliberately stubbed — an embedded component
  should not ship analytics on the host page's behalf.

### Patch Changes

- Updated dependencies [[`73d4a3e`](https://github.com/tigrisdata/storage/commit/73d4a3e679845ea1f0f690a0753c4c00400dcbf9)]:
  - @tigrisdata/iam@2.5.1

## 3.11.0

### Minor Changes

- [#284](https://github.com/tigrisdata/storage/pull/284) [`91e32ed`](https://github.com/tigrisdata/storage/commit/91e32ede0843fd30f13f3d42e37735ddff3e11f6) Thanks [@designcode](https://github.com/designcode)! - Serve the standalone installers from `get.t3.storage.dev`.

  Installing no longer requires a long `raw.githubusercontent.com` URL:

  ```sh
  curl -fsSL https://get.t3.storage.dev/install.sh | sh
  ```

  ```powershell
  irm https://get.t3.storage.dev/install.ps1 | iex
  ```

  Both installers now resolve artifacts from the bucket rather than the GitHub
  releases API, which removes the anonymous 60-requests/hour rate limit that could
  make installs fail from shared or CI IP addresses — a pinned `TIGRIS_VERSION`
  now needs no API call at all. Downloads are verified against a published
  `SHA256SUMS` and abort on a mismatch. If the bucket is unreachable the
  installers fall back to the GitHub release assets automatically, and
  `TIGRIS_BASE_URL` overrides the host.

- [#283](https://github.com/tigrisdata/storage/pull/283) [`adf604a`](https://github.com/tigrisdata/storage/commit/adf604a15d82b4575aa6fb88c4ddf27a337d083f) Thanks [@designcode](https://github.com/designcode)! - Add `--cache-control` to `objects put` and `cp`, and report it in `stat`.

  The value is stored with the uploaded object and returned by Tigris on every
  read:

  ```sh
  tigris objects put my-bucket app.js ./app.js \
    --cache-control 'public, max-age=31536000, immutable'

  tigris cp ./dist/ t3://my-bucket/assets/ -r \
    --cache-control 'public, max-age=31536000, immutable'
  ```

  On `cp` it applies to local-to-remote uploads only, matching `--access`.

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

- [#282](https://github.com/tigrisdata/storage/pull/282) [`5940199`](https://github.com/tigrisdata/storage/commit/594019979fd6efeede4399f7b69741179ef5d9c6) Thanks [@designcode](https://github.com/designcode)! - Add `tigris buckets share` and show shares in `tigris buckets get`.

  ```bash
  tigris buckets share my-bucket --organization --role ReadOnly
  tigris buckets share my-bucket --team tmid_MQQUhV --role Editor
  tigris buckets share my-bucket --user uid_MQQUhV --role ReadOnly
  tigris buckets share my-bucket --team tmid_A,tmid_B --role Editor,ReadOnly
  tigris buckets share my-bucket --reset
  ```

  `--organization` gives access to everyone in your organization and takes exactly
  one `--role`. `--team` and `--user` accept comma-separated IDs; a single `--role`
  applies to all of them, otherwise roles pair positionally.

  Use one of `--organization`, `--team`, or `--user` per invocation. Because
  shares merge by default, granting to more than one kind of target is just
  running the command more than once.

  Shares merge by default — a grant for a target you name is updated, and targets
  you do not name keep their access. Pass `--override` to replace the list
  outright, or `--reset` to remove every share.

  `tigris buckets get` now shows a `Shared With` row listing the organization
  grant first, then teams, then users.

### Patch Changes

- [#274](https://github.com/tigrisdata/storage/pull/274) [`eb46ca8`](https://github.com/tigrisdata/storage/commit/eb46ca8431d52d58a3bbe91d46e75510d3711780) Thanks [@designcode](https://github.com/designcode)! - Correct the snapshot-bucket caveat on soft delete.

  The docs said not to rely on soft delete at all on a snapshot bucket. What actually happens is narrower: a **plain** delete there records a delete marker rather than soft-deleting, so nothing lands in the soft-delete view — but deleting one specific version does soft-delete that version, and it shows up in `list({ deleted: true })` like any other.

- Updated dependencies [[`adf604a`](https://github.com/tigrisdata/storage/commit/adf604a15d82b4575aa6fb88c4ddf27a337d083f), [`abf2574`](https://github.com/tigrisdata/storage/commit/abf2574d38a9a29096bbd2c96275fbccfe9c34d1), [`5940199`](https://github.com/tigrisdata/storage/commit/594019979fd6efeede4399f7b69741179ef5d9c6), [`eb46ca8`](https://github.com/tigrisdata/storage/commit/eb46ca8431d52d58a3bbe91d46e75510d3711780)]:
  - @tigrisdata/storage@3.21.0
  - @tigrisdata/iam@2.5.0

## 3.10.0

### Minor Changes

- [#272](https://github.com/tigrisdata/storage/pull/272) [`ce88477`](https://github.com/tigrisdata/storage/commit/ce88477ee61d073710f6cf1e3726799946ca29e8) Thanks [@designcode](https://github.com/designcode)! - Surface soft-delete object recovery in the CLI.
  - `tigris objects list <bucket> --deleted` lists soft-deleted objects.
  - `tigris objects list-versions <bucket> --deleted` lists their recoverable versions.
  - `tigris objects restore-deleted <bucket> <key> --version-id <id>` brings one back.
  - `tigris objects purge <bucket> <key> --version-id <id>` destroys one for good.

  Also documents that soft delete should not be relied on for snapshot buckets — those keep deleted objects as versions, recoverable with `tigris objects list-versions`.

### Patch Changes

- [#272](https://github.com/tigrisdata/storage/pull/272) [`ce88477`](https://github.com/tigrisdata/storage/commit/ce88477ee61d073710f6cf1e3726799946ca29e8) Thanks [@designcode](https://github.com/designcode)! - Fix commands exiting 0 when a required argument was missing.

  A command declaring an argument as required printed the reason (e.g. `--access is required`) and then exited 0, so a rejected invocation was indistinguishable from a successful one and scripts carried on as if the command had worked. It now exits 1. Affects `tigris objects set --access` and `tigris iam users update-role --role`.

  The error also now prints the argument's description, since a required flag was previously indistinguishable from an optional one. Required flags are marked as such in the generated command reference for the same reason.

- Updated dependencies [[`ce88477`](https://github.com/tigrisdata/storage/commit/ce88477ee61d073710f6cf1e3726799946ca29e8), [`ce88477`](https://github.com/tigrisdata/storage/commit/ce88477ee61d073710f6cf1e3726799946ca29e8)]:
  - @tigrisdata/storage@3.20.0

## 3.9.1

### Patch Changes

- [#259](https://github.com/tigrisdata/storage/pull/259) [`45e8661`](https://github.com/tigrisdata/storage/commit/45e866102b64e7fc6ae61475c39b49af6f662f1e) Thanks [@designcode](https://github.com/designcode)! - Fix `tigris init` failing the whole skills step over one unsupported editor, and
  the install banner appearing twice

  Two things went wrong in a single `npx tigris@latest init` run:
  - **Skills installed for nobody.** `init` passes every selected editor to the
    upstream `skills` installer in one call, and that tool validates all of its
    `-a` names before doing any work — so one name it doesn't know fails the step
    for every editor. A user with Zed selected got
    `Invalid agents: zed` and no skills at all, in any editor. Two changes: the
    installer is now pinned to `skills@latest`, since npx otherwise reuses a
    cached release that predates the newer agent names; and when the installer
    does reject an editor, `init` warns about that editor and installs for the
    rest instead of giving up.
  - **The banner printed mid-wizard.** The package's postinstall banner is written
    straight to `/dev/tty`, so it escaped the captured stdio of the `npm install
-g` that `init` and `tigris update` run and was painted over the wizard's own
    prompts. Children the CLI spawns to install or update itself now set
    `TIGRIS_NO_BANNER`, which postinstall honours — the banner still greets a
    first-time install.

## 3.9.0

### Minor Changes

- [#256](https://github.com/tigrisdata/storage/pull/256) [`91ee258`](https://github.com/tigrisdata/storage/commit/91ee258ed4c362cf6a01d20ee69d0f00231ecc4e) Thanks [@designcode](https://github.com/designcode)! - Add `tigris snapshots delete` to remove snapshots from a bucket

  Snapshots could be taken and listed, but never deleted from the CLI — the only
  way to drop one was to call the SDK's `deleteBucketSnapshot` directly. The new
  command closes that gap:

  ```sh
  tigris snapshots delete my-bucket 1765889000501544464 --yes
  tigris snapshots delete my-bucket 1765889000501544464,1765889000501544465 --yes
  ```

  - Takes the bucket name and one or more snapshot versions, comma-separated.
    Find versions with `tigris snapshots list`.
  - Prompts for confirmation before deleting; `--yes` (or `--force`) skips the
    prompt. Like the other destructive commands, it refuses to run without
    `--yes` when stdin is not a TTY.
  - Deletes each version in turn and reports per-version success or failure, so
    one bad version in a list does not hide the outcome of the others. Exits
    non-zero if any deletion failed.
  - `--format json` emits `{ action, bucket, versions, errors }`, matching the
    shape `buckets delete` already returns.

  Deletion is permanent. Forks already created from a snapshot are unaffected.

### Patch Changes

- [#246](https://github.com/tigrisdata/storage/pull/246) [`7702103`](https://github.com/tigrisdata/storage/commit/77021031b805b9632e3ba7a2877e71453db107cc) Thanks [@designcode](https://github.com/designcode)! - Fix object counts reported by `cp`, `mv`, and `rm`

  Folder markers (the zero-byte `folder/` keys that make an empty prefix show up
  as a folder) were being counted as objects, so `mv -r` on a folder of 10 files
  asked "Are you sure you want to move 11 object(s)?" and then reported "Moved 10
  object(s)". `ls` hides those markers, so the counts now do too — the
  confirmation prompt and the final tally are derived from the same rule and
  always agree.
  - `mv` and `rm` no longer count the folder's own marker, or the markers of any
    nested subfolders, as objects. The markers are still moved and deleted as
    before; they're just not counted or printed.
  - An operation whose scope is nothing but markers reports the folders it
    handled, so an empty folder counts as `1` rather than reading as a no-op, and
    clearing three sibling empty folders reports `3` rather than `1`.
  - `cp` remote-to-remote no longer counts nested folder markers, and a run whose
    object copies all failed now reports `0` instead of `No objects to copy`.

  The `count` field in `--format json` output for these commands follows the same
  rule and may be lower than before for folders that contain markers.

  Wildcards also no longer operate on the folder they match inside. A wildcard
  names files within a folder, not the folder itself, so:
  - `mv 'folder/*.zip'` with nothing matching now reports `No objects to move`
    instead of `Moved 1 object(s)`. It previously moved the source folder's
    marker to the destination, which removed `folder/` itself.
  - `cp 'folder/*'` no longer creates a folder marker at the destination.
  - `rm 'folder/*'` empties the folder without deleting it, matching how
    `rm dir/*` behaves in a shell. Use `rm -r folder` to remove the folder too.

## 3.8.0

### Minor Changes

- [#235](https://github.com/tigrisdata/storage/pull/235) [`f3f2135`](https://github.com/tigrisdata/storage/commit/f3f21351f44c5d2d58eb00b281b04554792fc5f9) Thanks [@designcode](https://github.com/designcode)! - Add PostHog usage analytics, reporting one `cli_command` event per invocation
  with the command name, its scrubbed arguments, flag names, CLI/OS/runtime
  versions, install method, and auth method. Signed-in runs are identified by
  account email so CLI activity joins the same person record as the console; runs
  with no session use a stable anonymous id that is linked to the account on the
  next `tigris login`.

  Credentials are never collected — access keys, secrets, tokens, passwords, and
  authorization headers are stripped whether they appear as a flag value or a
  positional argument, as are other people's email addresses. The machine hostname
  and working directory are never sent. Both telemetry surfaces now share a single
  scrubber (`src/utils/redact.ts`) so the guarantee cannot drift between usage
  analytics and error reports.

  Adds `tigris telemetry status | disable | enable` for a persistent opt-out, and
  prints a one-time disclosure notice on first use. The existing
  `TIGRIS_NO_TELEMETRY` and `DO_NOT_TRACK` environment variables now gate usage
  analytics as well as error reports, and are honored for any truthy value rather
  than only the literal `1` — `DO_NOT_TRACK=true` previously had no effect.

## 3.7.0

### Minor Changes

- [#230](https://github.com/tigrisdata/storage/pull/230) [`931178a`](https://github.com/tigrisdata/storage/commit/931178a4be74ac31054be0b90a97481caec8f671) Thanks [@designcode](https://github.com/designcode)! - `tigris init` no longer offers to install a CLI you already have, and the CLI is
  now reachable unscoped as `npx tigris`.
  - The wizard installs the CLI only when `tigris` isn't on PATH; when it is, the
    "Defaults" hint drops the `CLI - Global` step and the existing install is
    brought up to date instead. Updating delegates to `tigris update`, which
    matches how the CLI was installed (npm / Homebrew / standalone binary). If
    that fails and leaves a CLI too old to serve the agent handoff (predating
    `init --agent` in 3.5.0), the handoff falls back to `npx`.
  - Run through a package runner (`npx tigris init`, `pnpm dlx`), `init` no longer
    counts the runner's own throwaway copy as an installed CLI — that copy is gone
    the moment the runner exits, so it installs a real one instead.
  - `tigris init --agent` now opens with a single CLI step chosen from what `init`
    detected — install when `tigris` is missing, update when it's present —
    instead of printing both behind `if tigris isn't on $PATH` conditions for the
    agent to evaluate.
  - New `tigris` package: an unscoped alias that hands straight over to
    `@tigrisdata/cli`, so `npx tigris init` works without the scope. Every
    command, flag and exit code behaves identically.

- [#233](https://github.com/tigrisdata/storage/pull/233) [`8c25b57`](https://github.com/tigrisdata/storage/commit/8c25b5778b1079da3afd81063354aa248a73e135) Thanks [@designcode](https://github.com/designcode)! - `tigris buckets migrate` keeps more data in flight by default, and the budget is
  now tunable per run.
  - The in-flight byte budget — the total size of migrations scheduled
    server-side but not yet confirmed — rises from 10 GB to 50 GB. A run made up
    of multi-gigabyte objects can now keep several of them in flight at once
    instead of serializing files that individually exceeded the old budget.
  - New `--max-in-flight-gb` overrides that budget, accepting 1 to 100 (default
    50). Out-of-range and non-numeric values are rejected up front — before
    discovery lists the bucket — rather than silently clamped, so the flag always
    means what it says. The separate 1,000-object in-flight cap is unchanged.

## 3.6.1

### Patch Changes

- [#216](https://github.com/tigrisdata/storage/pull/216) [`3ace326`](https://github.com/tigrisdata/storage/commit/3ace326aab41891366f11f8cf8ae1a324709e6d3) Thanks [@designcode](https://github.com/designcode)! - `buckets migrate` now shows a live list of in-flight objects (name, size, time queued) instead of file/byte percentage bars. The gateway performs the migration server-side and exposes no per-object transfer progress, so a percentage computed against total bytes made a large in-flight file look like a stalled run — the per-file queued duration reflects what the CLI actually knows.

## 3.6.0

### Minor Changes

- [#204](https://github.com/tigrisdata/storage/pull/204) [`bb29d3a`](https://github.com/tigrisdata/storage/commit/bb29d3a6141ec232a322b6982d5bcab4e31304d6) Thanks [@designcode](https://github.com/designcode)! - Add `--default-tier` to `tigris buckets set` and `--snapshot-version` (alias `--snapshot`) to `tigris objects restore` / `tigris objects restore-info`.

- [#207](https://github.com/tigrisdata/storage/pull/207) [`f252179`](https://github.com/tigrisdata/storage/commit/f252179242f620f6f329324ee07c2798e3a14921) Thanks [@designcode](https://github.com/designcode)! - Add `TIGRIS_FORCE_PATH_STYLE` env var to force S3 path-style addressing (bucket in the URL path instead of the host), applied across every auth method. Useful behind gateways or proxies that don't support virtual-hosted-style requests. Also namespace the Auth0 env overrides (`AUTH0_DOMAIN`/`AUTH0_CLIENT_ID`/`AUTH0_AUDIENCE` → `TIGRIS_AUTH0_*`) for consistency with the other `TIGRIS_*` variables.

### Patch Changes

- Updated dependencies [[`e44ef8a`](https://github.com/tigrisdata/storage/commit/e44ef8a784d32d9733196ae754b2fdd519552698), [`55a3b54`](https://github.com/tigrisdata/storage/commit/55a3b54ba9181d528c8a1c56ac52f002be296869)]:
  - @tigrisdata/iam@2.2.2
  - @tigrisdata/storage@3.18.0

## 3.5.0

### Minor Changes

- [#203](https://github.com/tigrisdata/storage/pull/203) [`fa9292c`](https://github.com/tigrisdata/storage/commit/fa9292c4518d0d2d6cabe32136bdf56105b9b089) Thanks [@designcode](https://github.com/designcode)! - Add `tigris init` to connect Tigris to AI coding agents. The interactive wizard
  detects installed editors, installs/updates the CLI, writes the Tigris remote
  MCP server config for 10 editors (Claude Code, Cursor, VS Code, Windsurf, Codex,
  Antigravity CLI, Cline, Zed, Roo Code, opencode), and installs the Tigris agent
  skills. `tigris init --agent` instead prints a plain-text setup recipe for a
  coding agent to run itself.

- [#200](https://github.com/tigrisdata/storage/pull/200) [`e64d887`](https://github.com/tigrisdata/storage/commit/e64d8871b29524530a1758e0ea94722fef039312) Thanks [@designcode](https://github.com/designcode)! - Add Sentry error telemetry to the CLI. Crashes (uncaught exceptions and
  unhandled rejections) are reported and flushed reliably; unexpected "general"
  and network errors on the handled path are captured best-effort. Events are
  enriched with the command, error category, exit code, CLI version, and platform.
  Secrets (access keys, tokens, credential flags) and the machine hostname are
  scrubbed before any event is sent. Telemetry is off in dev/test and when no DSN
  is configured, and can be disabled with `TIGRIS_NO_TELEMETRY=1` or the standard
  `DO_NOT_TRACK=1`.

### Patch Changes

- [#202](https://github.com/tigrisdata/storage/pull/202) [`af315f4`](https://github.com/tigrisdata/storage/commit/af315f4f360d9e9934b7dfb855637665b7b4eeba) Thanks [@designcode](https://github.com/designcode)! - Fix a deadlock in `tigris buckets migrate` that stalled large migrations, and
  overhaul how migrations are paced and displayed.
  - **Deadlock fix:** the drain step only polled the oldest in-flight objects, so
    a slow object at the head hid the completed objects behind it — their bytes
    were never freed, the in-flight budget stayed pinned at its cap, and the
    migration wedged (progress frozen with in-flight stuck at ~10 GB). It now
    polls a rotating window across the whole in-flight set, so completions are
    observed regardless of position.
  - **Smallest-first:** objects migrate smallest-first, so progress climbs quickly
    and large files finish at the end instead of stalling mid-run.
  - **In-flight caps:** in-flight work is bounded by both object count and total
    bytes, and the byte budget is enforced across the pending schedule batch, so a
    large file can't be scheduled alongside a full batch and blow the budget.
  - **Poll backoff:** the `isMigrated` poll backs off (5s up to 30s) after sweeps
    where nothing completed, and resets on the next completion, so an idle
    migration stops hammering the gateway with status checks.
  - **Multi-line, live progress:** progress renders as a sticky multi-line block —
    bucket and elapsed clock, file and byte percentages, and the file currently
    being pulled (name, size, and how long it has been going) plus the in-flight
    count. It redraws in place instead of duplicating lines on window resize, and
    truncates each line to the terminal width so nothing wraps. There is no
    throughput figure: confirmations are lumpy binary flips (the gateway does the
    transfer), not a byte stream, so an "obj/s · MB/s" rate would misrepresent
    progress.
  - **Responsive cancel:** Ctrl-C stops scheduling and polling and prints a
    summary of what was confirmed; objects already scheduled remain queued for
    migration server-side, so re-running resumes from there. It is felt
    immediately (the poll wait is abortable rather than blocking until it
    elapses), and a second Ctrl-C forces an immediate exit.

## 3.4.3

### Patch Changes

- [#190](https://github.com/tigrisdata/storage/pull/190) [`7d5a12c`](https://github.com/tigrisdata/storage/commit/7d5a12c3e96715e7e3353452f62b550ad703805f) Thanks [@designcode](https://github.com/designcode)! - Fix the release pipeline so the standalone binaries and Homebrew formula are actually built and published. The `build-binaries` job installed dependencies but never built the workspace packages, so the binary `tsc` could not resolve `@tigrisdata/iam` / `@tigrisdata/storage` types and failed before any assets were uploaded (3.4.2 shipped to npm but without binaries).

## 3.4.2

### Patch Changes

- [#188](https://github.com/tigrisdata/storage/pull/188) [`693bcc8`](https://github.com/tigrisdata/storage/commit/693bcc86ce9b843141baa468dec0db70eb5a4745) Thanks [@designcode](https://github.com/designcode)! - Import the Tigris CLI into the storage monorepo and align its dev tooling with the workspace: drop the redundant `@types/node` dependency so pnpm resolves a single `@types/node` version across all packages (previously it pulled a second major, which broke `@tigrisdata/keyv-tigris`'s type-check).

## 3.4.1

### Patch Changes

- [#121](https://github.com/tigrisdata/cli/pull/121) [`8a901c1`](https://github.com/tigrisdata/cli/commit/8a901c19513699e2d43169db1e5590e7b1f2af87) Thanks [@designcode](https://github.com/designcode)! - Migrate the lint/format toolchain from ESLint and Prettier to Biome. Internal change with no impact on the published CLI behavior.

## 3.4.0

### Minor Changes

- [#122](https://github.com/tigrisdata/cli/pull/122) [`b034a1a`](https://github.com/tigrisdata/cli/commit/b034a1a9c96bc6fe404b07240467256aa839da82) Thanks [@designcode](https://github.com/designcode)! - Add `buckets rebase` and `buckets merge` commands for working with bucket forks. `rebase` advances a fork onto the latest state of its source bucket; `merge` merges a fork's changes back into its source, auto-resolving the parent (with `--into` to override and `--from-snapshot` to scope the merge).

### Patch Changes

- [#122](https://github.com/tigrisdata/cli/pull/122) [`b034a1a`](https://github.com/tigrisdata/cli/commit/b034a1a9c96bc6fe404b07240467256aa839da82) Thanks [@designcode](https://github.com/designcode)! - Fix `buckets create --enable-snapshots` not enabling snapshots. The flag is delivered camelCased (`enableSnapshots`) and was not being read by the create command, so buckets were created with snapshots left off.
