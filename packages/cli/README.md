# @tigrisdata/cli

Command line interface for Tigris object storage.

## Installation

Requires Node.js 20.19 or later.

```bash
npm install -g @tigrisdata/cli
```

You can also install CLI using brew

```sh
brew install tigrisdata/tap/tigris
```

To try it without installing anything, run it through the unscoped
[`tigris`](https://www.npmjs.com/package/tigris) alias:

```bash
npx tigris init
```

## Usage

```
tigris <command> [flags]
```

Run `tigris help` to see all available commands, or `tigris <command> help` for details on a specific command.

### Commands

| Command                       | Description                                                                                                                                                    |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tigris init` (start)         | Connect Tigris to your AI coding agent — MCP server config and agent skills                                                                                    |
| `tigris configure` (c)        | Save access-key credentials to ~/.tigris/config.json for persistent use across all commands                                                                    |
| `tigris login` (l)            | Start a session via OAuth (default) or temporary credentials. Session state is cleared on logout                                                               |
| `tigris whoami` (w)           | Print the currently authenticated user, organization, and auth method                                                                                          |
| `tigris usage`                | Show the active organization's usage and charges for a billing month, as on the console's Usage page. Requires OAuth login                                     |
| `tigris update`               | Update the CLI to the latest version                                                                                                                           |
| `tigris logout`               | End the current session and clear login state. Credentials saved via 'configure' are kept                                                                      |
| `tigris credentials` (creds)  | Test whether your current credentials can reach Tigris, and issue temporary credentials limited to one bucket                                                  |
| `tigris telemetry`            | Show or change whether the CLI sends usage analytics and error reports                                                                                         |
| `tigris ls` (list)            | List all buckets (no arguments) or objects under a bucket/prefix path. Accepts bare names or t3:// URIs                                                        |
| `tigris mk` (create)          | Create a bucket (bare name) or a folder inside a bucket (bucket/folder/ with trailing slash)                                                                   |
| `tigris touch`                | Create an empty (zero-byte) object at the given bucket/key path                                                                                                |
| `tigris stat`                 | Show storage stats (no args), bucket info, or object metadata                                                                                                  |
| `tigris presign`              | Generate a presigned URL for temporary access to an object without credentials                                                                                 |
| `tigris cp` (copy)            | Copy files between local filesystem and Tigris, or between paths within Tigris. At least one side must be a remote t3:// path                                  |
| `tigris mv` (move)            | Move (rename) objects within Tigris. Both source and destination must be remote t3:// paths                                                                    |
| `tigris rm` (remove)          | Remove a bucket, folder, or object from Tigris. A bare bucket name deletes the bucket itself                                                                   |
| `tigris bundle`               | Download multiple objects as a streaming tar archive in a single request. Designed for batch workloads that need many objects without per-object HTTP overhead |
| `tigris organizations` (orgs) | List, create, and switch between organizations. An organization is a workspace that contains your resources like buckets and access keys                       |
| `tigris buckets` (b)          | Create, inspect, update, and delete buckets. Buckets are top-level containers that hold objects                                                                |
| `tigris snapshots` (s)        | List, take, and delete snapshots. A snapshot is a point-in-time, read-only copy of a bucket's state                                                            |
| `tigris objects` (o)          | Low-level object operations for listing, downloading, uploading, and deleting individual objects in a bucket                                                   |
| `tigris access-keys` (keys)   | Create, list, inspect, delete, and assign roles to access keys. Access keys are credentials used for programmatic API access                                   |
| `tigris iam`                  | Identity and Access Management - manage policies, users, and permissions                                                                                       |

---

### `tigris init` (start)

Connect Tigris to your AI coding agent — MCP server config and agent skills

```
tigris init [flags]
```

| Flag      | Description                                                                                     |
| --------- | ----------------------------------------------------------------------------------------------- |
| `--agent` | Print a setup recipe for an AI coding agent to follow instead of running the interactive wizard |

**Examples:**

```bash
tigris init
npx tigris init
tigris init --agent
```

### `tigris configure` (c)

Save access-key credentials to ~/.tigris/config.json for persistent use across all commands

```
tigris configure [flags]
```

| Flag                       | Description                                           |
| -------------------------- | ----------------------------------------------------- |
| `-key, --access-key`       | Your Tigris access key ID                             |
| `-secret, --access-secret` | Your Tigris secret access key                         |
| `-e, --endpoint`           | Tigris API endpoint (default: https://t3.storage.dev) |

**Examples:**

```bash
tigris configure --access-key tid_AaBb --access-secret tsec_XxYy
tigris configure --endpoint https://custom.endpoint.dev
```

### `tigris login` (l)

Start a session via OAuth (default) or temporary credentials. Session state is cleared on logout

| Command                        | Description                                                                                |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| `tigris login select`          | Choose how to login - OAuth (browser) or credentials (access key)                          |
| `tigris login oauth` (o)       | Login via browser using OAuth2 device flow. Best for interactive use                       |
| `tigris login credentials` (c) | Login with an access key and secret. Creates a temporary session that is cleared on logout |

#### `tigris login select`

Choose how to login - OAuth (browser) or credentials (access key)

```
tigris login select
```

#### `tigris login oauth` (o)

Login via browser using OAuth2 device flow. Best for interactive use

```
tigris login oauth
```

**Examples:**

```bash
tigris login oauth
```

#### `tigris login credentials` (c)

Login with an access key and secret. Creates a temporary session that is cleared on logout

```
tigris login credentials [flags]
```

| Flag                       | Description                                          |
| -------------------------- | ---------------------------------------------------- |
| `-key, --access-key`       | Your access key ID (will prompt if not provided)     |
| `-secret, --access-secret` | Your secret access key (will prompt if not provided) |

**Examples:**

```bash
tigris login credentials --access-key tid_AaBb --access-secret tsec_XxYy
tigris login credentials
```

### `tigris whoami` (w)

Print the currently authenticated user, organization, and auth method

```
tigris whoami
```

**Examples:**

```bash
tigris whoami
```

### `tigris usage`

Show the active organization's usage and charges for a billing month, as on the console's Usage page. Requires OAuth login

```
tigris usage [flags]
```

| Flag       | Description                                             |
| ---------- | ------------------------------------------------------- |
| `--month`  | Billing month as YYYY-MM (default is the current month) |
| `--all`    | Show every line item, even those with zero usage        |
| `--format` | Output format (default: table)                          |

**Examples:**

```bash
tigris usage
tigris usage --month 2026-09
tigris usage --all
tigris usage --format json
```

### `tigris update`

Update the CLI to the latest version

```
tigris update
```

**Examples:**

```bash
tigris update
```

### `tigris logout`

End the current session and clear login state. Credentials saved via 'configure' are kept

```
tigris logout
```

**Examples:**

```bash
tigris logout
```

### `tigris credentials` (creds)

Test whether your current credentials can reach Tigris, and issue temporary credentials limited to one bucket

| Command                               | Description                                                                                                                                                                                                                                                                         |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tigris credentials test` (t)         | Verify that current credentials are valid. Optionally checks access to a specific bucket                                                                                                                                                                                            |
| `tigris credentials temporary` (temp) | Issue temporary credentials (an access key ID, secret and session token) limited to one bucket and the actions you choose. They expire on their own and cannot be revoked one by one. They are issued with your access key; logged in with OAuth, you can create one for the bucket |

#### `tigris credentials test` (t)

Verify that current credentials are valid. Optionally checks access to a specific bucket

```
tigris credentials test [flags]
```

| Flag           | Description                                   |
| -------------- | --------------------------------------------- |
| `-b, --bucket` | Bucket name to test access against (optional) |

**Examples:**

```bash
tigris credentials test
tigris credentials test --bucket my-bucket
```

#### `tigris credentials temporary` (temp)

Issue temporary credentials (an access key ID, secret and session token) limited to one bucket and the actions you choose. They expire on their own and cannot be revoked one by one. They are issued with your access key; logged in with OAuth, you can create one for the bucket

```
tigris credentials temporary [bucket] [flags]
```

| Flag             | Description                                                                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `-n, --name`     | A name for the credentials, shown in their federated user ARN. 2 to 32 characters from letters, digits and _+=,.@- **(required)**             |
| `-a, --access`   | Grant the read actions, the write actions, or both                                                                                            |
| `--actions`      | Comma-separated actions to grant, such as s3:GetObject,s3:ListBucket. Combines with --access                                                  |
| `--policy`       | Path to a JSON policy to use instead of a bucket with --access or --actions                                                                   |
| `-d, --duration` | How long the credentials last, from 15m to 36h, e.g. 30m, 1h or 3600 (seconds) (default: 1h)                                                  |
| `--export`       | Print the credentials as shell "export" lines and nothing else on stdout, for eval "$(tigris credentials temporary ... --export)"             |
| `--for`          | Which SDK the --export variables are for. tigris writes TIGRIS_STORAGE_*; aws writes AWS_* plus Tigris endpoints and region (default: tigris) |

**Examples:**

```bash
tigris credentials temporary my-bucket --name ci-upload --access write
tigris credentials temporary my-bucket --name reader --actions s3:GetObject,s3:ListBucket --duration 30m
tigris credentials temporary --name custom --policy ./policy.json
eval "$(tigris credentials temporary my-bucket --name ci --access readwrite --export --for aws)"
```

### `tigris telemetry`

Show or change whether the CLI sends usage analytics and error reports

| Command                    | Description                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------ |
| `tigris telemetry status`  | Show whether telemetry is enabled, what is collected, and which setting is in effect |
| `tigris telemetry disable` | Turn off usage analytics and error reports on this machine                           |
| `tigris telemetry enable`  | Turn usage analytics and error reports back on for this machine                      |

#### `tigris telemetry status`

Show whether telemetry is enabled, what is collected, and which setting is in effect

```
tigris telemetry status
```

**Examples:**

```bash
tigris telemetry status
```

#### `tigris telemetry disable`

Turn off usage analytics and error reports on this machine

```
tigris telemetry disable
```

**Examples:**

```bash
tigris telemetry disable
```

#### `tigris telemetry enable`

Turn usage analytics and error reports back on for this machine

```
tigris telemetry enable
```

**Examples:**

```bash
tigris telemetry enable
```

### `tigris ls` (list)

List all buckets (no arguments) or objects under a bucket/prefix path. Accepts bare names or t3:// URIs

```
tigris ls [path] [flags]
```

| Flag                            | Description                                                                                                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `-snapshot, --snapshot-version` | Read from a specific bucket snapshot. Accepts a snapshot version string or any UNIX nanosecond-precision timestamp (e.g. 1765889000501544464) |
| `--format`                      | Output format (default: table)                                                                                                                |
| `--limit`                       | Maximum number of items to return per page                                                                                                    |
| `-pt, --page-token`             | Pagination token from a previous request to fetch the next page                                                                               |
| `--source`                      | List objects from a specific storage source on buckets with shadow migration enabled                                                          |

**Examples:**

```bash
tigris ls
tigris ls my-bucket
tigris ls my-bucket/images/
tigris ls t3://my-bucket/prefix/
```

### `tigris mk` (create)

Create a bucket (bare name) or a folder inside a bucket (bucket/folder/ with trailing slash)

```
tigris mk <path> [flags]
```

| Flag                              | Description                                                                                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-a, --access`                    | Access level (only applies when creating a bucket) (default: private)                                                                                                           |
| `--public`                        | Shorthand for --access public (only applies when creating a bucket)                                                                                                             |
| `-s, --enable-snapshots`          | Enable snapshots for the bucket (only applies when creating a bucket) (default: false)                                                                                          |
| `--allow-object-acl`              | Allow per-object ACLs on the bucket (only applies when creating a bucket) (default: false)                                                                                      |
| `--enable-directory-listing`      | Enable directory listing, relevant for public buckets (only applies when creating a bucket) (default: false)                                                                    |
| `--global-user-metadata`          | Replicate object user metadata to every region so metadata listings work from anywhere. Cannot be changed after creation (only applies when creating a bucket) (default: false) |
| `-t, --default-tier`              | Default storage tier (only applies when creating a bucket) (default: STANDARD)                                                                                                  |
| `-l, --locations`                 | Location for the bucket (only applies when creating a bucket) (default: global)                                                                                                 |
| `-fork, --fork-of`                | Create this bucket as a fork (copy-on-write clone) of the named source bucket                                                                                                   |
| `-source-snap, --source-snapshot` | Fork from a specific snapshot of the source bucket. Accepts a snapshot version string or any UNIX nanosecond-precision timestamp (e.g. 1765889000501544464). Requires --fork-of |

**Examples:**

```bash
tigris mk my-bucket
tigris mk my-bucket --access public --region iad
tigris mk my-bucket --allow-object-acl
tigris mk my-bucket --public --enable-directory-listing
tigris mk my-bucket/images/
tigris mk t3://my-bucket
tigris mk my-fork --fork-of my-bucket
tigris mk my-fork --fork-of my-bucket --source-snapshot 1765889000501544464
```

### `tigris touch`

Create an empty (zero-byte) object at the given bucket/key path

```
tigris touch <path>
```

**Examples:**

```bash
tigris touch my-bucket/placeholder.txt
tigris touch t3://my-bucket/logs/
```

### `tigris stat`

Show storage stats (no args), bucket info, or object metadata

```
tigris stat [path] [flags]
```

| Flag                            | Description                                                                                                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `--format`                      | Output format (default: table)                                                                                                                |
| `-snapshot, --snapshot-version` | Read from a specific bucket snapshot. Accepts a snapshot version string or any UNIX nanosecond-precision timestamp (e.g. 1765889000501544464) |
| `--version-id`                  | Object version id to stat (requires bucket versioning). Omit to stat the latest version                                                       |

**Examples:**

```bash
tigris stat
tigris stat t3://my-bucket
tigris stat t3://my-bucket/my-object.json
```

### `tigris presign`

Generate a presigned URL for temporary access to an object without credentials

```
tigris presign <path> [flags]
```

| Flag                            | Description                                                                                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-m, --method`                  | HTTP method for the presigned URL (default: get)                                                                                                                                |
| `-e, --expires-in`              | URL expiry time in seconds (default: 3600)                                                                                                                                      |
| `--access-key`                  | Access key ID to use for signing. If not provided, resolved from credentials or auto-selected                                                                                   |
| `--select`                      | Interactively select an access key (OAuth only)                                                                                                                                 |
| `--format`                      | Output format (default: url)                                                                                                                                                    |
| `-snapshot, --snapshot-version` | Read from a specific bucket snapshot. Accepts a snapshot version string or any UNIX nanosecond-precision timestamp (e.g. 1765889000501544464). Only supported for GET requests. |

**Examples:**

```bash
tigris presign my-bucket/file.txt
tigris presign t3://my-bucket/report.pdf --method put --expires-in 7200
tigris presign my-bucket/image.png --format json
tigris presign my-bucket/data.csv --access-key tid_AaBb
```

### `tigris cp` (copy)

Copy files between local filesystem and Tigris, or between paths within Tigris. At least one side must be a remote t3:// path

```
tigris cp <src> <dest> [flags]
```

| Flag              | Description                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `-r, --recursive` | Copy directories recursively                                                                                                                                 |
| `-a, --access`    | Access level for uploaded objects (only applies to local-to-remote uploads)                                                                                  |
| `--cache-control` | Cache-Control header stored with uploaded objects (only applies to local-to-remote uploads)                                                                  |
| `--no-overwrite`  | Never replace existing objects. A single upload fails if the key exists; -r and wildcard copies skip existing keys (only applies to local-to-remote uploads) |

**Examples:**

```bash
tigris cp ./file.txt t3://my-bucket/file.txt
tigris cp ./logo.png t3://my-bucket/logo.png --access public
tigris cp ./dist/ t3://my-bucket/assets/ -r --cache-control 'public, max-age=31536000, immutable'
tigris cp t3://my-bucket/file.txt ./local-copy.txt
tigris cp t3://my-bucket/src/ t3://my-bucket/dest/ -r
tigris cp ./images/ t3://my-bucket/images/ -r
tigris cp ./images/ t3://my-bucket/images/ -r --no-overwrite
```

### `tigris mv` (move)

Move (rename) objects within Tigris. Both source and destination must be remote t3:// paths

```
tigris mv <src> <dest> [flags]
```

| Flag              | Description                                 |
| ----------------- | ------------------------------------------- |
| `-y, --yes`       | Skip confirmation prompts                   |
| `-r, --recursive` | Move directories recursively                |
| `-f, --force`     | Skip confirmation prompts (alias for --yes) |

**Examples:**

```bash
tigris mv t3://my-bucket/old.txt t3://my-bucket/new.txt -f
tigris mv t3://my-bucket/old-dir/ t3://my-bucket/new-dir/ -rf
tigris mv my-bucket/a.txt my-bucket/b.txt -f
```

### `tigris rm` (remove)

Remove a bucket, folder, or object from Tigris. A bare bucket name deletes the bucket itself

```
tigris rm <path> [flags]
```

| Flag              | Description                                 |
| ----------------- | ------------------------------------------- |
| `-y, --yes`       | Skip confirmation prompts                   |
| `-r, --recursive` | Remove directories recursively              |
| `-f, --force`     | Skip confirmation prompts (alias for --yes) |

**Examples:**

```bash
tigris rm t3://my-bucket/file.txt -f
tigris rm t3://my-bucket/folder/ -rf
tigris rm t3://my-bucket -f
tigris rm "t3://my-bucket/logs/*.tmp" -f
```

### `tigris bundle`

Download multiple objects as a streaming tar archive in a single request. Designed for batch workloads that need many objects without per-object HTTP overhead

```
tigris bundle <bucket> [flags]
```

| Flag            | Description                                                                                                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-k, --keys`    | Comma-separated object keys, or path to a file with one key per line. If a local file matching the value exists, it is read as a keys file. If omitted, reads keys from stdin |
| `-o, --output`  | Output file path. Defaults to stdout (for piping)                                                                                                                             |
| `--compression` | Compression algorithm for the archive. Auto-detected from output file extension when not specified                                                                            |
| `--on-error`    | How to handle missing objects. 'skip' omits them, 'fail' aborts the request (default: skip)                                                                                   |

**Examples:**

```bash
tigris bundle my-bucket --keys key1.jpg,key2.jpg --output archive.tar
tigris bundle my-bucket --keys keys.txt --output archive.tar
tigris bundle t3://my-bucket --keys keys.txt --compression gzip -o archive.tar.gz
cat keys.txt | tigris bundle my-bucket > archive.tar
```

### `tigris organizations` (orgs)

List, create, and switch between organizations. An organization is a workspace that contains your resources like buckets and access keys

| Command                           | Description                                                                                                                                                                                                                                                                                                               |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tigris organizations list` (l)   | List all organizations you belong to and interactively select one as active                                                                                                                                                                                                                                               |
| `tigris organizations create` (c) | Create a new organization with the given name                                                                                                                                                                                                                                                                             |
| `tigris organizations select` (s) | Set the named organization as your active org for all subsequent commands                                                                                                                                                                                                                                                 |
| `tigris organizations delete` (d) | Delete an organization you own, picked from a list or given by ID. It must be empty first (no buckets, access keys, policies, teams, or other members); only its shares and invitations are removed with it. Your last organization cannot be deleted. Requires OAuth login and is not available for Fly.io organizations |

#### `tigris organizations list` (l)

List all organizations you belong to and interactively select one as active

```
tigris organizations list [flags]
```

| Flag           | Description                     |
| -------------- | ------------------------------- |
| `--format`     | Output format (default: select) |
| `-i, --select` | Interactive selection mode      |

**Examples:**

```bash
tigris orgs list
tigris orgs list --format json
```

#### `tigris organizations create` (c)

Create a new organization with the given name

```
tigris organizations create <name>
```

**Examples:**

```bash
tigris orgs create my-org
```

#### `tigris organizations select` (s)

Set the named organization as your active org for all subsequent commands

```
tigris organizations select <name>
```

**Examples:**

```bash
tigris orgs select my-org
```

#### `tigris organizations delete` (d)

Delete an organization you own, picked from a list or given by ID. It must be empty first (no buckets, access keys, policies, teams, or other members); only its shares and invitations are removed with it. Your last organization cannot be deleted. Requires OAuth login and is not available for Fly.io organizations

```
tigris organizations delete [id] [flags]
```

| Flag        | Description               |
| ----------- | ------------------------- |
| `-y, --yes` | Skip confirmation prompts |

**Examples:**

```bash
tigris orgs delete
tigris orgs delete <org-id> --yes
```

### `tigris buckets` (b)

Create, inspect, update, and delete buckets. Buckets are top-level containers that hold objects

| Command                            | Description                                                                                                                                                                                                                      |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tigris buckets list` (l)          | List all buckets in the current organization                                                                                                                                                                                     |
| `tigris buckets create` (c)        | Create a new bucket with optional access, tier, and location settings                                                                                                                                                            |
| `tigris buckets rebase`            | Update a fork with the latest changes from its source bucket                                                                                                                                                                     |
| `tigris buckets merge`             | Merge a fork's changes back into its source bucket                                                                                                                                                                               |
| `tigris buckets get` (g)           | Show details for a bucket including access level, region, tier, and custom domain                                                                                                                                                |
| `tigris buckets delete` (d)        | Delete one or more buckets by name. The bucket must be empty or delete-protection must be off                                                                                                                                    |
| `tigris buckets restore`           | Restore a soft-deleted bucket within its retention window. List recoverable buckets with "tigris buckets list --deleted"                                                                                                         |
| `tigris buckets purge` (pg)        | Permanently destroy one or more soft-deleted buckets before their retention period expires. This cannot be undone — they can no longer be restored with "tigris buckets restore". List them with "tigris buckets list --deleted" |
| `tigris buckets set` (s)           | Update settings on an existing bucket such as access level, default tier, location, caching, or custom domain                                                                                                                    |
| `tigris buckets enable-snapshots`  | Enable snapshots on an existing bucket, converting it to a snapshot bucket                                                                                                                                                       |
| `tigris buckets disable-snapshots` | Disable snapshots on an existing bucket, converting it back to a regular bucket. Rejected while the bucket has dependent forks                                                                                                   |
| `tigris buckets set-locations`     | Set the data locations for a bucket                                                                                                                                                                                              |
| `tigris buckets set-migration`     | Configure data migration from an external S3-compatible source bucket. Tigris will pull objects on demand from the source                                                                                                        |
| `tigris buckets migrate`           | Actively migrate all objects from a shadow bucket to Tigris by scheduling server-side migration for unmigrated objects                                                                                                           |
| `tigris buckets lifecycle` (lc)    | Manage bucket lifecycle rules. Each rule combines an optional storage-class transition and/or expiration (TTL), scoped to an optional key prefix                                                                                 |
| `tigris buckets object-lock` (ol)  | Manage Object Lock on a bucket. Object Lock protects object versions from deletion with a retention date or a legal hold. Once enabled it cannot be disabled                                                                     |
| `tigris buckets set-notifications` | Configure object event notifications on a bucket. Sends webhook requests to a URL when objects are created, updated, or deleted                                                                                                  |
| `tigris buckets set-cors`          | Configure CORS rules on a bucket. Each invocation adds a rule unless --override or --reset is used                                                                                                                               |
| `tigris buckets share`             | Share a bucket with your whole organization, specific teams, or specific users. Existing shares are kept unless --override or --reset is used                                                                                    |

#### `tigris buckets list` (l)

List all buckets in the current organization

```
tigris buckets list [flags]
```

| Flag                | Description                                                          |
| ------------------- | -------------------------------------------------------------------- |
| `--format`          | Output format (default: table)                                       |
| `--forks-of`        | Only list buckets that are forks of the named source bucket          |
| `--deleted`         | Only list soft-deleted buckets                                       |
| `--forks-only`      | Only list buckets that are forks of another bucket                   |
| `--owner`           | Only list buckets owned by this user, by username (an email address) |
| `--limit`           | Maximum number of items to return per page                           |
| `-pt, --page-token` | Pagination token from a previous request to fetch the next page      |

**Examples:**

```bash
tigris buckets list
tigris buckets list --format json
tigris buckets list --forks-of my-bucket
tigris buckets list --forks-only
tigris buckets list --owner alice@example.com
tigris buckets list --deleted
```

#### `tigris buckets create` (c)

Create a new bucket with optional access, tier, and location settings

```
tigris buckets create [name] [flags]
```

| Flag                              | Description                                                                                                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `-a, --access`                    | Access level (default: private)                                                                                                                                                                                                                  |
| `--public`                        | Shorthand for --access public                                                                                                                                                                                                                    |
| `-s, --enable-snapshots`          | Enable snapshots for the bucket (default: false)                                                                                                                                                                                                 |
| `--allow-object-acl`              | Allow per-object ACLs on the bucket (default: false)                                                                                                                                                                                             |
| `--enable-directory-listing`      | Enable directory listing, relevant for public buckets (default: false)                                                                                                                                                                           |
| `--global-user-metadata`          | Replicate object user metadata to every region so metadata listings work from anywhere. Cannot be changed after creation (default: false)                                                                                                        |
| `--soft-delete`                   | Enable soft delete so deleted objects can be recovered within the retention window. Requires --retention-days. Change it later with "tigris buckets set --soft-delete" (default: false)                                                          |
| `--retention-days`                | Number of days (7-90) to retain soft-deleted objects. Requires --soft-delete                                                                                                                                                                     |
| `--enable-object-lock`            | Enable Object Lock so object versions can be protected by a retention or legal hold. Also enables snapshots. Cannot be disabled later or combined with --fork-of. Set a default retention with "tigris buckets object-lock set" (default: false) |
| `-t, --default-tier`              | Choose the default tier for the bucket (default: STANDARD)                                                                                                                                                                                       |
| `-l, --locations`                 | Location for the bucket (default: global)                                                                                                                                                                                                        |
| `-fork, --fork-of`                | Create this bucket as a fork (copy-on-write clone) of the named source bucket                                                                                                                                                                    |
| `-source-snap, --source-snapshot` | Fork from a specific snapshot of the source bucket. Accepts a snapshot version string or any UNIX nanosecond-precision timestamp (e.g. 1765889000501544464). Requires --fork-of                                                                  |

**Examples:**

```bash
tigris buckets create my-bucket
tigris buckets create my-bucket --access public --locations iad
tigris buckets create my-bucket --enable-snapshots --default-tier STANDARD_IA
tigris buckets create my-bucket --allow-object-acl
tigris buckets create my-bucket --public --enable-directory-listing
tigris buckets create my-bucket --global-user-metadata
tigris buckets create my-bucket --soft-delete --retention-days 30
tigris buckets create my-bucket --enable-object-lock
tigris buckets create my-fork --fork-of my-bucket
tigris buckets create my-fork --fork-of my-bucket --source-snapshot 1765889000501544464
```

#### `tigris buckets rebase`

Update a fork with the latest changes from its source bucket

```
tigris buckets rebase <fork> [flags]
```

| Flag        | Description               |
| ----------- | ------------------------- |
| `-y, --yes` | Skip confirmation prompts |

**Examples:**

```bash
tigris buckets rebase my-fork
tigris buckets rebase my-fork --yes
```

#### `tigris buckets merge`

Merge a fork's changes back into its source bucket

```
tigris buckets merge <fork> [flags]
```

| Flag                          | Description                                                                                                                                                                       |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-y, --yes`                   | Skip confirmation prompts                                                                                                                                                         |
| `-source, --into`             | Source bucket to merge into. Defaults to the fork's parent source bucket                                                                                                          |
| `-from-snap, --from-snapshot` | Merge from a specific snapshot of the fork rather than its current state. Accepts a snapshot version string or any UNIX nanosecond-precision timestamp (e.g. 1765889000501544464) |

**Examples:**

```bash
tigris buckets merge my-fork
tigris buckets merge my-fork --into my-bucket
tigris buckets merge my-fork --from-snapshot 1765889000501544464
tigris buckets merge my-fork --yes
```

#### `tigris buckets get` (g)

Show details for a bucket including access level, region, tier, and custom domain

```
tigris buckets get <name> [flags]
```

| Flag       | Description                    |
| ---------- | ------------------------------ |
| `--format` | Output format (default: table) |

**Examples:**

```bash
tigris buckets get my-bucket
```

#### `tigris buckets delete` (d)

Delete one or more buckets by name. The bucket must be empty or delete-protection must be off

```
tigris buckets delete <name> [flags]
```

| Flag        | Description                                 |
| ----------- | ------------------------------------------- |
| `-y, --yes` | Skip confirmation prompts                   |
| `--force`   | Skip confirmation prompts (alias for --yes) |

**Examples:**

```bash
tigris buckets delete my-bucket --yes
tigris buckets delete bucket-a,bucket-b --yes
```

#### `tigris buckets restore`

Restore a soft-deleted bucket within its retention window. List recoverable buckets with "tigris buckets list --deleted"

```
tigris buckets restore <name>
```

**Examples:**

```bash
tigris buckets restore my-bucket
```

#### `tigris buckets purge` (pg)

Permanently destroy one or more soft-deleted buckets before their retention period expires. This cannot be undone — they can no longer be restored with "tigris buckets restore". List them with "tigris buckets list --deleted"

```
tigris buckets purge <name> [flags]
```

| Flag        | Description                                 |
| ----------- | ------------------------------------------- |
| `-y, --yes` | Skip confirmation prompts                   |
| `--force`   | Skip confirmation prompts (alias for --yes) |

**Examples:**

```bash
tigris buckets purge my-bucket --yes
tigris buckets purge bucket-a,bucket-b --yes
```

#### `tigris buckets set` (s)

Update settings on an existing bucket such as access level, default tier, location, caching, or custom domain

```
tigris buckets set <name> [flags]
```

| Flag                          | Description                                                                                  |
| ----------------------------- | -------------------------------------------------------------------------------------------- |
| `--access`                    | Bucket access level                                                                          |
| `--default-tier`              | Change the default storage tier for objects uploaded to the bucket                           |
| `--locations`                 | Bucket location (see https://www.tigrisdata.com/docs/buckets/locations/ for more details)    |
| `--allow-object-acl`          | Enable object-level ACL                                                                      |
| `--disable-directory-listing` | Disable directory listing                                                                    |
| `--cache-control`             | Default cache-control header value                                                           |
| `--custom-domain`             | Custom domain for the bucket                                                                 |
| `--enable-delete-protection`  | Enable delete protection                                                                     |
| `--soft-delete`               | Enable or disable soft delete (recoverable deletes). Requires --retention-days when enabling |
| `--retention-days`            | Number of days to retain soft-deleted objects (required when enabling --soft-delete)         |
| `--enable-additional-headers` | Enable additional HTTP headers (X-Content-Type-Options nosniff)                              |

**Examples:**

```bash
tigris buckets set my-bucket --access public
tigris buckets set my-bucket --default-tier GLACIER
tigris buckets set my-bucket --locations iad,fra --cache-control 'max-age=3600'
tigris buckets set my-bucket --custom-domain assets.example.com
tigris buckets set my-bucket --soft-delete enable --retention-days 30
tigris buckets set my-bucket --soft-delete disable
```

#### `tigris buckets enable-snapshots`

Enable snapshots on an existing bucket, converting it to a snapshot bucket

```
tigris buckets enable-snapshots <name>
```

**Examples:**

```bash
tigris buckets enable-snapshots my-bucket
```

#### `tigris buckets disable-snapshots`

Disable snapshots on an existing bucket, converting it back to a regular bucket. Rejected while the bucket has dependent forks

```
tigris buckets disable-snapshots <name>
```

**Examples:**

```bash
tigris buckets disable-snapshots my-bucket
```

#### `tigris buckets set-locations`

Set the data locations for a bucket

```
tigris buckets set-locations <name> [flags]
```

| Flag              | Description     |
| ----------------- | --------------- |
| `-l, --locations` | Bucket location |

**Examples:**

```bash
tigris buckets set-locations my-bucket --locations iad
tigris buckets set-locations my-bucket --locations iad,fra
tigris buckets set-locations my-bucket --locations global
```

#### `tigris buckets set-migration`

Configure data migration from an external S3-compatible source bucket. Tigris will pull objects on demand from the source

```
tigris buckets set-migration <name> [flags]
```

| Flag                    | Description                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-b, --bucket`          | Name of the source bucket to migrate from                                                                                                                                                                                                                                                                                                                       |
| `-e, --endpoint`        | Endpoint URL of the source S3-compatible service                                                                                                                                                                                                                                                                                                                |
| `-r, --region`          | Region of the source bucket                                                                                                                                                                                                                                                                                                                                     |
| `-key, --access-key`    | Access key for the source bucket                                                                                                                                                                                                                                                                                                                                |
| `-secret, --secret-key` | Secret key for the source bucket                                                                                                                                                                                                                                                                                                                                |
| `--write-through`       | Enable write-through mode (writes go to both source and Tigris)                                                                                                                                                                                                                                                                                                 |
| `--skip-patterns`       | Object keys never copied into Tigris, on write or on a read miss (comma-separated). Writes still go to the source bucket. Each pattern matches the whole key, and `*` matches any characters including `/`, e.g. `tmp/*`, `*.tmp`, `manifest.json`. Up to 32 patterns of 512 bytes. Settings are replaced as a whole, so omitting this clears existing patterns |
| `--disable`             | Disable migration and clear all migration settings                                                                                                                                                                                                                                                                                                              |

**Examples:**

```bash
tigris buckets set-migration my-bucket --bucket source-bucket --endpoint https://s3.amazonaws.com --region us-east-1 --access-key AKIA... --secret-key wJal...
tigris buckets set-migration my-bucket --bucket source-bucket --endpoint https://s3.amazonaws.com --region us-east-1 --access-key AKIA... --secret-key wJal... --write-through
tigris buckets set-migration my-bucket --bucket source-bucket --endpoint https://s3.amazonaws.com --region us-east-1 --access-key AKIA... --secret-key wJal... --write-through --skip-patterns 'tmp/*,*.tmp'
tigris buckets set-migration my-bucket --disable
```

#### `tigris buckets migrate`

Actively migrate all objects from a shadow bucket to Tigris by scheduling server-side migration for unmigrated objects

```
tigris buckets migrate <path> [flags]
```

| Flag                 | Description                                                                                                |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| `--max-in-flight-gb` | Max total gigabytes of scheduled-but-unconfirmed migrations to keep in flight. Accepts 1-100 (default: 50) |

**Examples:**

```bash
tigris buckets migrate my-bucket
tigris buckets migrate my-bucket/images/
tigris buckets migrate t3://my-bucket/prefix/
tigris buckets migrate my-bucket --max-in-flight-gb 100
```

#### `tigris buckets lifecycle` (lc)

Manage bucket lifecycle rules. Each rule combines an optional storage-class transition and/or expiration (TTL), scoped to an optional key prefix

| Command                               | Description                                                                                                                                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tigris buckets lifecycle list` (l)   | List lifecycle rules on a bucket                                                                                                                                                                       |
| `tigris buckets lifecycle create` (c) | Create a new lifecycle rule. A rule must include a transition (--storage-class with --days or --date) and/or an expiration (--expire-days or --expire-date), and may optionally be scoped via --prefix |
| `tigris buckets lifecycle edit` (e)   | Edit an existing lifecycle rule by its id. Only specified fields are changed                                                                                                                           |

##### `tigris buckets lifecycle list` (l)

List lifecycle rules on a bucket

```
tigris buckets lifecycle list <name> [flags]
```

| Flag       | Description                    |
| ---------- | ------------------------------ |
| `--format` | Output format (default: table) |

**Examples:**

```bash
tigris buckets lifecycle list my-bucket
tigris buckets lifecycle list my-bucket --json
```

##### `tigris buckets lifecycle create` (c)

Create a new lifecycle rule. A rule must include a transition (--storage-class with --days or --date) and/or an expiration (--expire-days or --expire-date), and may optionally be scoped via --prefix

```
tigris buckets lifecycle create <name> [flags]
```

| Flag                  | Description                                                                             |
| --------------------- | --------------------------------------------------------------------------------------- |
| `-p, --prefix`        | Key prefix to scope the rule to. Omit for a bucket-wide rule                            |
| `-s, --storage-class` | Target storage class for the transition                                                 |
| `-d, --days`          | Transition objects after this many days (used with --storage-class)                     |
| `--date`              | Transition objects on this date (ISO-8601, e.g. 2026-06-01) (used with --storage-class) |
| `--expire-days`       | Expire (delete) objects after this many days                                            |
| `--expire-date`       | Expire (delete) objects on this date (ISO-8601, e.g. 2026-06-01)                        |
| `--disable`           | Create the rule in a disabled state                                                     |

**Examples:**

```bash
tigris buckets lifecycle create my-bucket --storage-class STANDARD_IA --days 30
tigris buckets lifecycle create my-bucket --prefix logs/ --storage-class GLACIER --days 90
tigris buckets lifecycle create my-bucket --prefix tmp/ --expire-days 7
tigris buckets lifecycle create my-bucket --prefix archive/ --storage-class GLACIER --days 30 --expire-days 365
```

##### `tigris buckets lifecycle edit` (e)

Edit an existing lifecycle rule by its id. Only specified fields are changed

```
tigris buckets lifecycle edit <name> <id> [flags]
```

| Flag                  | Description                                   |
| --------------------- | --------------------------------------------- |
| `-p, --prefix`        | Replace the rule's key prefix                 |
| `-s, --storage-class` | Replace the rule's transition target          |
| `-d, --days`          | Replace the rule's transition days            |
| `--date`              | Replace the rule's transition date (ISO-8601) |
| `--expire-days`       | Replace the rule's expiration days            |
| `--expire-date`       | Replace the rule's expiration date (ISO-8601) |
| `--enable`            | Enable the rule                               |
| `--disable`           | Disable the rule (does not remove it)         |

**Examples:**

```bash
tigris buckets lifecycle edit my-bucket abc123 --days 60
tigris buckets lifecycle edit my-bucket abc123 --expire-days 90
tigris buckets lifecycle edit my-bucket abc123 --enable
```

#### `tigris buckets object-lock` (ol)

Manage Object Lock on a bucket. Object Lock protects object versions from deletion with a retention date or a legal hold. Once enabled it cannot be disabled

| Command                                 | Description                                                                                                                                                                                                                                                                                                                              |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tigris buckets object-lock get` (g)    | Show whether Object Lock is enabled on a bucket and its default retention                                                                                                                                                                                                                                                                |
| `tigris buckets object-lock enable` (e) | Enable Object Lock on an existing bucket. The bucket must have snapshots enabled first ("tigris buckets enable-snapshots"), and cannot be a fork, have merge sources, or use data migration. Object Lock cannot be disabled afterwards. Does nothing if it is already enabled                                                            |
| `tigris buckets object-lock set` (s)    | Set or remove the default retention applied to every new object version. Versions written before keep their retention. The bucket must already have Object Lock ("tigris buckets object-lock enable"). A change takes a few seconds to apply. COMPLIANCE retention cannot be shortened or removed by anyone, so it asks for confirmation |

##### `tigris buckets object-lock get` (g)

Show whether Object Lock is enabled on a bucket and its default retention

```
tigris buckets object-lock get <name> [flags]
```

| Flag       | Description                    |
| ---------- | ------------------------------ |
| `--format` | Output format (default: table) |

**Examples:**

```bash
tigris buckets object-lock get my-bucket
tigris buckets object-lock get my-bucket --json
```

##### `tigris buckets object-lock enable` (e)

Enable Object Lock on an existing bucket. The bucket must have snapshots enabled first ("tigris buckets enable-snapshots"), and cannot be a fork, have merge sources, or use data migration. Object Lock cannot be disabled afterwards. Does nothing if it is already enabled

```
tigris buckets object-lock enable <name> [flags]
```

| Flag        | Description                    |
| ----------- | ------------------------------ |
| `-y, --yes` | Skip confirmation prompts      |
| `--format`  | Output format (default: table) |

**Examples:**

```bash
tigris buckets object-lock enable my-bucket
tigris buckets object-lock enable my-bucket --yes
```

##### `tigris buckets object-lock set` (s)

Set or remove the default retention applied to every new object version. Versions written before keep their retention. The bucket must already have Object Lock ("tigris buckets object-lock enable"). A change takes a few seconds to apply. COMPLIANCE retention cannot be shortened or removed by anyone, so it asks for confirmation

```
tigris buckets object-lock set <name> [flags]
```

| Flag         | Description                                                                                                                                                                                                       |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-y, --yes`  | Skip confirmation prompts                                                                                                                                                                                         |
| `-m, --mode` | Retention mode for new versions. "governance" can be lifted early by callers with the s3:BypassGovernanceRetention permission; "compliance" cannot be lifted by anyone; "none" removes the default **(required)** |
| `-d, --days` | Retain each new version for this many days (1-36500). Mutually exclusive with --years                                                                                                                             |
| `--years`    | Retain each new version for this many years (1-100). Mutually exclusive with --days                                                                                                                               |
| `--format`   | Output format (default: table)                                                                                                                                                                                    |

**Examples:**

```bash
tigris buckets object-lock set my-bucket --mode governance --days 30
tigris buckets object-lock set my-bucket --mode compliance --years 7 --yes
tigris buckets object-lock set my-bucket --mode none
```

#### `tigris buckets set-notifications`

Configure object event notifications on a bucket. Sends webhook requests to a URL when objects are created, updated, or deleted

```
tigris buckets set-notifications <name> [flags]
```

| Flag           | Description                                                                  |
| -------------- | ---------------------------------------------------------------------------- |
| `-u, --url`    | Webhook URL to send notifications to (must be http or https)                 |
| `-f, --filter` | SQL WHERE clause to filter events by key (e.g. WHERE `key` REGEXP "^images") |
| `-t, --token`  | Token for webhook authentication                                             |
| `--username`   | Username for basic webhook authentication                                    |
| `--password`   | Password for basic webhook authentication                                    |
| `--enable`     | Enable notifications on the bucket (uses existing config)                    |
| `--disable`    | Disable notifications on the bucket (preserves existing config)              |
| `--reset`      | Clear all notification settings on the bucket                                |

**Examples:**

```bash
tigris buckets set-notifications my-bucket --url https://example.com/webhook
tigris buckets set-notifications my-bucket --url https://example.com/webhook --token secret123
tigris buckets set-notifications my-bucket --url https://example.com/webhook --username admin --password secret
tigris buckets set-notifications my-bucket --url https://example.com/webhook --filter "WHERE `key` REGEXP \"^images\""
tigris buckets set-notifications my-bucket --enable
tigris buckets set-notifications my-bucket --disable
tigris buckets set-notifications my-bucket --reset
```

#### `tigris buckets set-cors`

Configure CORS rules on a bucket. Each invocation adds a rule unless --override or --reset is used

```
tigris buckets set-cors <name> [flags]
```

| Flag               | Description                                               |
| ------------------ | --------------------------------------------------------- |
| `-o, --origins`    | Allowed origins (comma-separated, or '*' for all)         |
| `-m, --methods`    | Allowed HTTP methods (comma-separated, e.g. GET,POST,PUT) |
| `--headers`        | Allowed request headers (comma-separated, or '*' for all) |
| `--expose-headers` | Response headers to expose (comma-separated)              |
| `--max-age`        | Preflight cache duration in seconds (default: 3600)       |
| `--override`       | Replace all existing CORS rules instead of appending      |
| `--reset`          | Clear all CORS rules on the bucket                        |

**Examples:**

```bash
tigris buckets set-cors my-bucket --origins '*' --methods GET,HEAD
tigris buckets set-cors my-bucket --origins https://example.com --methods GET,POST --headers Content-Type,Authorization --max-age 3600
tigris buckets set-cors my-bucket --origins https://example.com --override
tigris buckets set-cors my-bucket --reset
```

#### `tigris buckets share`

Share a bucket with your whole organization, specific teams, or specific users. Existing shares are kept unless --override or --reset is used

```
tigris buckets share <name> [flags]
```

| Flag                   | Description                                                                                                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-org, --organization` | Give access to everyone in your organization. Takes exactly one --role and cannot be combined with --team or --user                                                   |
| `-t, --team`           | Team ID to share with (can specify multiple, comma-separated). Each team is paired positionally with a --role value                                                   |
| `-u, --user`           | User ID to share with (can specify multiple, comma-separated). Each user is paired positionally with a --role value                                                   |
| `-r, --role`           | Role to grant (can specify multiple, comma-separated). A single role applies to every target; otherwise each role pairs with the corresponding --team or --user value |
| `--override`           | Replace all existing shares instead of merging with them                                                                                                              |
| `--reset`              | Remove all shares from the bucket                                                                                                                                     |

**Examples:**

```bash
tigris buckets share my-bucket --organization --role ReadOnly
tigris buckets share my-bucket --team tmid_MQQUhV --role Editor
tigris buckets share my-bucket --user uid_MQQUhV --role ReadOnly
tigris buckets share my-bucket --team tmid_A,tmid_B --role Editor,ReadOnly
tigris buckets share my-bucket --team tmid_MQQUhV --role Editor --override
tigris buckets share my-bucket --reset
```

### `tigris snapshots` (s)

List, take, and delete snapshots. A snapshot is a point-in-time, read-only copy of a bucket's state

| Command                       | Description                                                                                                                      |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `tigris snapshots list` (l)   | List all snapshots for the given bucket, ordered by creation time                                                                |
| `tigris snapshots take` (t)   | Take a new snapshot of the bucket's current state. Optionally provide a name for the snapshot                                    |
| `tigris snapshots delete` (d) | Delete one or more snapshots of a bucket by version. Deletion is permanent; forks already created from a snapshot are unaffected |

#### `tigris snapshots list` (l)

List all snapshots for the given bucket, ordered by creation time

```
tigris snapshots list <name> [flags]
```

| Flag                | Description                                                     |
| ------------------- | --------------------------------------------------------------- |
| `--format`          | Output format (default: table)                                  |
| `--limit`           | Maximum number of items to return per page                      |
| `-pt, --page-token` | Pagination token from a previous request to fetch the next page |

**Examples:**

```bash
tigris snapshots list my-bucket
tigris snapshots list my-bucket --format json
```

#### `tigris snapshots take` (t)

Take a new snapshot of the bucket's current state. Optionally provide a name for the snapshot

```
tigris snapshots take <name> [snapshot-name]
```

**Examples:**

```bash
tigris snapshots take my-bucket
tigris snapshots take my-bucket my-snapshot
```

#### `tigris snapshots delete` (d)

Delete one or more snapshots of a bucket by version. Deletion is permanent; forks already created from a snapshot are unaffected

```
tigris snapshots delete <name> <version> [flags]
```

| Flag        | Description                                 |
| ----------- | ------------------------------------------- |
| `-y, --yes` | Skip confirmation prompts                   |
| `--force`   | Skip confirmation prompts (alias for --yes) |

**Examples:**

```bash
tigris snapshots delete my-bucket 1765889000501544464 --yes
tigris snapshots delete my-bucket 1765889000501544464,1765889000501544465 --yes
```

### `tigris objects` (o)

Low-level object operations for listing, downloading, uploading, and deleting individual objects in a bucket

| Command                               | Description                                                                                                                                                                                                                                                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tigris objects list` (l)             | List objects in a bucket, optionally filtered by a key prefix                                                                                                                                                                                                                                                        |
| `tigris objects list-versions` (lv)   | List object versions and delete markers in a bucket (requires bucket versioning), or with --deleted the recoverable versions of soft-deleted objects. Returns both arrays separately to match the S3 ListObjectVersions response                                                                                     |
| `tigris objects get` (g)              | Download an object by key. Prints to stdout by default, or saves to a file with --output                                                                                                                                                                                                                             |
| `tigris objects put` (p)              | Upload a local file — or data piped via stdin — as an object. Content-type is auto-detected from the file extension unless overridden                                                                                                                                                                                |
| `tigris objects delete` (d)           | Delete one or more objects by key from the given bucket. On a versioned bucket, the default creates a delete marker; use --version-id or --all-versions to hard-delete versions                                                                                                                                      |
| `tigris objects set` (s)              | (Deprecated) Update settings on an existing object such as access level. Use `tigris objects set-access` for ACL changes and `tigris mv` to rename                                                                                                                                                                   |
| `tigris objects set-access` (sa)      | Set the access level (public or private) on an existing object                                                                                                                                                                                                                                                       |
| `tigris objects info` (i)             | Show metadata for an object (content type, size, modified date, and on Object Lock buckets its retention and legal hold)                                                                                                                                                                                             |
| `tigris objects set-retention` (sr)   | Set or extend the retention of an object version on an Object Lock bucket. Without --version-id it acts on the current version. Shortening a GOVERNANCE retention or changing its mode needs --bypass-governance. COMPLIANCE retention can only be extended, never shortened or removed, so it asks for confirmation |
| `tigris objects set-legal-hold` (lh)  | Turn the legal hold on an object version on or off. A held version cannot be deleted until the hold is off, regardless of its retention. Without --version-id it acts on the current version                                                                                                                         |
| `tigris objects restore` (rs)         | Restore an archived object (e.g. one in the GLACIER tier) into an actively-readable copy for a number of days                                                                                                                                                                                                        |
| `tigris objects restore-info` (ri)    | Show the restore state of an archived object (archived, in-progress, or restored)                                                                                                                                                                                                                                    |
| `tigris objects restore-deleted` (rd) | Restore a soft-deleted object within its retention window. List recoverable objects with "tigris objects list --deleted", then pick a version with "tigris objects list-versions --deleted"                                                                                                                          |
| `tigris objects purge` (pg)           | Permanently destroy a soft-deleted object version before its retention period expires. This cannot be undone — the version can no longer be restored with "tigris objects restore-deleted"                                                                                                                           |

#### `tigris objects list` (l)

List objects in a bucket, optionally filtered by a key prefix

```
tigris objects list <bucket> [flags]
```

| Flag                            | Description                                                                                                                                                                                              |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-p, --prefix`                  | Filter objects by key prefix (e.g. "images/" to list only images)                                                                                                                                        |
| `--format`                      | Output format (default: table)                                                                                                                                                                           |
| `-snapshot, --snapshot-version` | Read from a specific bucket snapshot. Accepts a snapshot version string or any UNIX nanosecond-precision timestamp (e.g. 1765889000501544464)                                                            |
| `--limit`                       | Maximum number of items to return per page                                                                                                                                                               |
| `-pt, --page-token`             | Pagination token from a previous request to fetch the next page                                                                                                                                          |
| `--source`                      | List objects from a specific storage source on buckets with shadow migration enabled                                                                                                                     |
| `--deleted`                     | List soft-deleted objects instead of live ones. Requires soft delete on the bucket. On a snapshot bucket a plain delete records a delete marker instead, so use "tigris objects list-versions" for those |

**Examples:**

```bash
tigris objects list my-bucket
tigris objects list t3://my-bucket
tigris objects list t3://my-bucket/images/
tigris objects list my-bucket --prefix images/
tigris objects list my-bucket --format json
tigris objects list my-bucket --deleted
```

#### `tigris objects list-versions` (lv)

List object versions and delete markers in a bucket (requires bucket versioning), or with --deleted the recoverable versions of soft-deleted objects. Returns both arrays separately to match the S3 ListObjectVersions response

```
tigris objects list-versions <bucket> [flags]
```

| Flag                  | Description                                                                                                                               |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `-p, --prefix`        | Filter by key prefix                                                                                                                      |
| `-d, --delimiter`     | Group keys sharing a common prefix up to the delimiter (e.g. "/" for folder-style grouping)                                               |
| `--format`            | Output format (default: table)                                                                                                            |
| `--limit`             | Maximum number of items to return per page                                                                                                |
| `--key-marker`        | Pagination marker — the key to start listing from (from a prior nextKeyMarker)                                                            |
| `--version-id-marker` | Pagination marker — the version id to start listing from (from a prior nextVersionIdMarker)                                               |
| `--deleted`           | List the recoverable versions of soft-deleted objects. Use the version id with "tigris objects restore-deleted" or "tigris objects purge" |

**Examples:**

```bash
tigris objects list-versions my-bucket
tigris objects list-versions t3://my-bucket/logs/
tigris objects list-versions my-bucket --prefix images/
tigris objects list-versions my-bucket --format json
tigris objects list-versions my-bucket --prefix report.pdf --deleted
```

#### `tigris objects get` (g)

Download an object by key. Prints to stdout by default, or saves to a file with --output

```
tigris objects get <bucket> [key] [flags]
```

| Flag                            | Description                                                                                                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `-o, --output`                  | Output file path (if not specified, prints to stdout)                                                                                         |
| `-m, --mode`                    | Response mode: "string" loads into memory, "stream" writes in chunks (auto-detected from extension if not specified)                          |
| `-snapshot, --snapshot-version` | Read from a specific bucket snapshot. Accepts a snapshot version string or any UNIX nanosecond-precision timestamp (e.g. 1765889000501544464) |
| `--version-id`                  | Object version id to download (requires bucket versioning). Omit to download the latest version                                               |

**Examples:**

```bash
tigris objects get my-bucket config.json
tigris objects get t3://my-bucket/config.json
tigris objects get my-bucket archive.zip --output ./archive.zip --mode stream
```

#### `tigris objects put` (p)

Upload a local file — or data piped via stdin — as an object. Content-type is auto-detected from the file extension unless overridden

```
tigris objects put <bucket> [key] [file] [flags]
```

| Flag                 | Description                                                                                                                                                                                                                            |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-a, --access`       | Access level (default: private)                                                                                                                                                                                                        |
| `-t, --content-type` | Content type (auto-detected from extension if omitted)                                                                                                                                                                                 |
| `--cache-control`    | Cache-Control header stored with the object and returned on every read (e.g. "public, max-age=31536000, immutable")                                                                                                                    |
| `--no-overwrite`     | Fail instead of replacing the object if the key already exists, including when another upload creates it first                                                                                                                         |
| `--retention-mode`   | Lock the new version with this retention mode, overriding the bucket default. Requires Object Lock on the bucket and --retain-until or --retain-days. COMPLIANCE cannot be shortened or removed by anyone, so it asks for confirmation |
| `--retain-until`     | Keep the new version until this date (ISO 8601, e.g. 2027-01-31 or 2027-01-31T12:00:00Z). Requires --retention-mode                                                                                                                    |
| `--retain-days`      | Keep the new version for this many days from now. Requires --retention-mode                                                                                                                                                            |
| `--legal-hold`       | Place a legal hold on the new version. It stays until turned off with "tigris objects set-legal-hold". Requires Object Lock on the bucket                                                                                              |
| `-y, --yes`          | Skip confirmation prompts                                                                                                                                                                                                              |
| `--format`           | Output format (default: table)                                                                                                                                                                                                         |

**Examples:**

```bash
tigris objects put my-bucket report.pdf ./report.pdf
tigris objects put t3://my-bucket/report.pdf ./report.pdf
tigris objects put my-bucket logo.png ./logo.png --access public --content-type image/png
tigris objects put my-bucket app.js ./app.js --cache-control 'public, max-age=31536000, immutable'
echo 'hello' | tigris objects put t3://my-bucket/hello.txt
tigris objects put my-bucket report.pdf ./report.pdf --no-overwrite
tigris objects put my-bucket report.pdf ./report.pdf --retention-mode governance --retain-days 30
tigris objects put my-bucket evidence.zip ./evidence.zip --legal-hold
cat report.pdf | tigris objects put my-bucket report.pdf --content-type application/pdf
```

#### `tigris objects delete` (d)

Delete one or more objects by key from the given bucket. On a versioned bucket, the default creates a delete marker; use --version-id or --all-versions to hard-delete versions

```
tigris objects delete <bucket> [key] [flags]
```

| Flag                  | Description                                                                                                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `-y, --yes`           | Skip confirmation prompts                                                                                                                                                                                                                        |
| `--version-id`        | Hard-delete a specific object version (requires bucket versioning). Targets a single key. To destroy a soft-deleted version, use "tigris objects purge"                                                                                          |
| `--all-versions`      | Hard-delete every version and delete marker for the given key(s). Mutually exclusive with --version-id                                                                                                                                           |
| `--bypass-governance` | Delete versions under GOVERNANCE retention before their date. Needs the s3:BypassGovernanceRetention permission; without it the delete is refused. Has no effect on legal holds or COMPLIANCE retention. Requires --version-id or --all-versions |
| `--force`             | Skip confirmation prompts (alias for --yes)                                                                                                                                                                                                      |

**Examples:**

```bash
tigris objects delete my-bucket old-file.txt --yes
tigris objects delete t3://my-bucket/old-file.txt --yes
tigris objects delete my-bucket file-a.txt,file-b.txt --yes
tigris objects delete my-bucket old-file.txt --version-id abc123 --yes
tigris objects delete my-bucket old-file.txt --all-versions --yes
tigris objects delete my-bucket old-file.txt --version-id abc123 --bypass-governance --yes
```

#### `tigris objects set` (s)

(Deprecated) Update settings on an existing object such as access level. Use `tigris objects set-access` for ACL changes and `tigris mv` to rename

```
tigris objects set <bucket> [key] [flags]
```

| Flag            | Description                    |
| --------------- | ------------------------------ |
| `-a, --access`  | Access level **(required)**    |
| `-n, --new-key` | Rename the object to a new key |

**Examples:**

```bash
tigris objects set my-bucket my-file.txt --access public
tigris objects set t3://my-bucket/my-file.txt --access public
tigris objects set my-bucket my-file.txt --access private
```

#### `tigris objects set-access` (sa)

Set the access level (public or private) on an existing object

```
tigris objects set-access <bucket> [key] [access] [flags]
```

| Flag       | Description                    |
| ---------- | ------------------------------ |
| `--format` | Output format (default: table) |

**Examples:**

```bash
tigris objects set-access my-bucket my-file.txt public
tigris objects set-access t3://my-bucket/my-file.txt private
```

#### `tigris objects info` (i)

Show metadata for an object (content type, size, modified date, and on Object Lock buckets its retention and legal hold)

```
tigris objects info <bucket> [key] [flags]
```

| Flag                            | Description                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------- |
| `--format`                      | Output format (default: table)                                                  |
| `-snapshot, --snapshot-version` | Read from a specific bucket snapshot                                            |
| `--version-id`                  | Object version id (requires bucket versioning). Omit to read the latest version |

**Examples:**

```bash
tigris objects info my-bucket report.pdf
tigris objects info t3://my-bucket/report.pdf
tigris objects info my-bucket report.pdf --format json
tigris objects info my-bucket report.pdf --version-id abc123
```

#### `tigris objects set-retention` (sr)

Set or extend the retention of an object version on an Object Lock bucket. Without --version-id it acts on the current version. Shortening a GOVERNANCE retention or changing its mode needs --bypass-governance. COMPLIANCE retention can only be extended, never shortened or removed, so it asks for confirmation

```
tigris objects set-retention <bucket> [key] [flags]
```

| Flag                  | Description                                                                                                                                                          |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-y, --yes`           | Skip confirmation prompts                                                                                                                                            |
| `-m, --mode`          | Retention mode. "governance" can be lifted early by callers with the s3:BypassGovernanceRetention permission; "compliance" cannot be lifted by anyone **(required)** |
| `-u, --until`         | Keep the version until this date (ISO 8601, e.g. 2027-01-31 or 2027-01-31T12:00:00Z). Mutually exclusive with --days                                                 |
| `-d, --days`          | Keep the version for this many days from now. Mutually exclusive with --until                                                                                        |
| `--version-id`        | Object version to lock. Omit to lock the current version                                                                                                             |
| `--bypass-governance` | Allow shortening a GOVERNANCE retention or changing its mode. Needs the s3:BypassGovernanceRetention permission                                                      |
| `--format`            | Output format (default: table)                                                                                                                                       |

**Examples:**

```bash
tigris objects set-retention my-bucket report.pdf --mode governance --days 30
tigris objects set-retention t3://my-bucket/report.pdf --mode governance --until 2027-01-31
tigris objects set-retention my-bucket report.pdf --version-id abc123 --mode compliance --until 2030-01-01 --yes
tigris objects set-retention my-bucket report.pdf --mode governance --days 1 --bypass-governance
```

#### `tigris objects set-legal-hold` (lh)

Turn the legal hold on an object version on or off. A held version cannot be deleted until the hold is off, regardless of its retention. Without --version-id it acts on the current version

```
tigris objects set-legal-hold <bucket> [key] [status] [flags]
```

| Flag           | Description                                                  |
| -------------- | ------------------------------------------------------------ |
| `--version-id` | Object version to update. Omit to update the current version |
| `--format`     | Output format (default: table)                               |

**Examples:**

```bash
tigris objects set-legal-hold my-bucket report.pdf on
tigris objects set-legal-hold t3://my-bucket/report.pdf off
tigris objects set-legal-hold my-bucket report.pdf on --version-id abc123
```

#### `tigris objects restore` (rs)

Restore an archived object (e.g. one in the GLACIER tier) into an actively-readable copy for a number of days

```
tigris objects restore <bucket> [key] [flags]
```

| Flag                            | Description                                                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `-d, --days`                    | How many days the restored copy stays available before reverting to its archived tier (default: 1)                                                           |
| `--version-id`                  | Restore a specific object version (requires bucket versioning). Omit to restore the current version                                                          |
| `-snapshot, --snapshot-version` | Restore the object as of a specific bucket snapshot. Accepts a snapshot version string or any UNIX nanosecond-precision timestamp (e.g. 1765889000501544464) |
| `--format`                      | Output format (default: table)                                                                                                                               |

**Examples:**

```bash
tigris objects restore my-bucket archived.bin
tigris objects restore my-bucket archived.bin --days 3
tigris objects restore t3://my-bucket/archived.bin --days 7
tigris objects restore my-bucket archived.bin --snapshot-version 1765889000501544464
```

#### `tigris objects restore-info` (ri)

Show the restore state of an archived object (archived, in-progress, or restored)

```
tigris objects restore-info <bucket> [key] [flags]
```

| Flag                            | Description                                                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--version-id`                  | Inspect a specific object version (requires bucket versioning). Omit to read the current version                                                             |
| `-snapshot, --snapshot-version` | Inspect the object as of a specific bucket snapshot. Accepts a snapshot version string or any UNIX nanosecond-precision timestamp (e.g. 1765889000501544464) |
| `--format`                      | Output format (default: table)                                                                                                                               |

**Examples:**

```bash
tigris objects restore-info my-bucket archived.bin
tigris objects restore-info t3://my-bucket/archived.bin --format json
tigris objects restore-info my-bucket archived.bin --snapshot-version 1765889000501544464
```

#### `tigris objects restore-deleted` (rd)

Restore a soft-deleted object within its retention window. List recoverable objects with "tigris objects list --deleted", then pick a version with "tigris objects list-versions --deleted"

```
tigris objects restore-deleted <bucket> [key] [flags]
```

| Flag           | Description                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------------- |
| `--version-id` | The soft-deleted version to bring back, from "tigris objects list-versions --deleted" **(required)** |
| `--format`     | Output format (default: table)                                                                       |

**Examples:**

```bash
tigris objects restore-deleted my-bucket report.pdf --version-id 1787749774802410496
tigris objects restore-deleted t3://my-bucket/report.pdf --version-id 1787749774802410496
```

#### `tigris objects purge` (pg)

Permanently destroy a soft-deleted object version before its retention period expires. This cannot be undone — the version can no longer be restored with "tigris objects restore-deleted"

```
tigris objects purge <bucket> [key] [flags]
```

| Flag           | Description                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------- |
| `-y, --yes`    | Skip confirmation prompts                                                                         |
| `--version-id` | The soft-deleted version to destroy, from "tigris objects list-versions --deleted" **(required)** |
| `--force`      | Skip confirmation prompts (alias for --yes)                                                       |
| `--format`     | Output format (default: table)                                                                    |

**Examples:**

```bash
tigris objects purge my-bucket report.pdf --version-id 1787749774802410496 --yes
tigris objects purge t3://my-bucket/report.pdf --version-id 1787749774802410496 --yes
```

### `tigris access-keys` (keys)

Create, list, inspect, delete, and assign roles to access keys. Access keys are credentials used for programmatic API access

| Command                                 | Description                                                                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tigris access-keys list` (l)           | List all access keys in the current organization                                                                                                                    |
| `tigris access-keys create` (c)         | Create a new access key, optionally scoped to buckets, and export its credentials to a dotenv file or your shell. Returns the key ID and secret (shown only once)   |
| `tigris access-keys delete` (d)         | Permanently delete one or more access keys by ID. This revokes all access immediately                                                                               |
| `tigris access-keys get` (g)            | Show details for an access key including its name, creation date, default permissions, and assigned bucket roles                                                    |
| `tigris access-keys assign` (a)         | Assign per-bucket roles to an access key. Pair each --bucket with a --role (Editor, ReadWrite, or ReadOnly), or use --admin for org-wide access                     |
| `tigris access-keys set` (s)            | Update settings on an existing access key — currently its default permissions, the console's "Enable default permissions" toggle. Bucket roles are left as they are |
| `tigris access-keys rotate` (r)         | Rotate an access key's secret. The current secret is immediately invalidated and a new one is returned (shown only once)                                            |
| `tigris access-keys attach-policy` (ap) | Attach an IAM policy to an access key. If no policy ARN is provided, shows interactive selection of available policies                                              |
| `tigris access-keys detach-policy` (dp) | Detach an IAM policy from an access key. If no policy ARN is provided, shows interactive selection of attached policies                                             |
| `tigris access-keys list-policies` (lp) | List all IAM policies attached to an access key                                                                                                                     |

#### `tigris access-keys list` (l)

List all access keys in the current organization

```
tigris access-keys list [flags]
```

| Flag                | Description                                                     |
| ------------------- | --------------------------------------------------------------- |
| `--format`          | Output format (default: table)                                  |
| `--limit`           | Maximum number of items to return per page                      |
| `-pt, --page-token` | Pagination token from a previous request to fetch the next page |

**Examples:**

```bash
tigris access-keys list
```

#### `tigris access-keys create` (c)

Create a new access key, optionally scoped to buckets, and export its credentials to a dotenv file or your shell. Returns the key ID and secret (shown only once)

```
tigris access-keys create <name> [flags]
```

| Flag                    | Description                                                                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-b, --bucket`          | Bucket name (can specify multiple, comma-separated). Each bucket is paired positionally with a --role value                                                                                                   |
| `-r, --role`            | Role to assign (can specify multiple, comma-separated). Each role pairs with the corresponding --bucket value                                                                                                 |
| `--admin`               | Grant admin access to all buckets in the organization                                                                                                                                                         |
| `--default-permissions` | Whether the key also gets the default-allowed operations (such as creating and listing buckets) on top of its roles and policies — the console's "Enable default permissions" toggle. Enabled unless disabled |
| `--env`                 | Write the credentials to a dotenv file, merging into it when it already exists. Defaults to ./.env. The secret is then not printed                                                                            |
| `--export`              | Print the credentials as shell "export" lines and nothing else on stdout, for eval "$(tigris access-keys create <name> --export)"                                                                             |
| `--for`                 | Which SDK the credentials are for. --env and --export then use that SDK's variable names. tigris writes TIGRIS_STORAGE_*; aws writes AWS_* plus Tigris endpoints and region (default: tigris)                 |

**Examples:**

```bash
tigris access-keys create my-ci-key
tigris access-keys create my-app --bucket my-app-bucket --role Editor --env
tigris access-keys create ci --bucket my-app-bucket --role ReadOnly --default-permissions disable
eval "$(tigris access-keys create dev --bucket my-app-bucket --role Editor --export)"
```

#### `tigris access-keys delete` (d)

Permanently delete one or more access keys by ID. This revokes all access immediately

```
tigris access-keys delete <id> [flags]
```

| Flag        | Description                                 |
| ----------- | ------------------------------------------- |
| `-y, --yes` | Skip confirmation prompts                   |
| `--force`   | Skip confirmation prompts (alias for --yes) |

**Examples:**

```bash
tigris access-keys delete tid_AaBbCcDdEeFf --yes
tigris access-keys delete tid_AaBb,tid_CcDd --yes
```

#### `tigris access-keys get` (g)

Show details for an access key including its name, creation date, default permissions, and assigned bucket roles

```
tigris access-keys get <id>
```

**Examples:**

```bash
tigris access-keys get tid_AaBbCcDdEeFf
```

#### `tigris access-keys assign` (a)

Assign per-bucket roles to an access key. Pair each --bucket with a --role (Editor, ReadWrite, or ReadOnly), or use --admin for org-wide access

```
tigris access-keys assign <id> [flags]
```

| Flag             | Description                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------- |
| `-b, --bucket`   | Bucket name (can specify multiple, comma-separated). Each bucket is paired positionally with a --role value   |
| `-r, --role`     | Role to assign (can specify multiple, comma-separated). Each role pairs with the corresponding --bucket value |
| `--admin`        | Grant admin access to all buckets in the organization                                                         |
| `--revoke-roles` | Revoke all bucket roles from the access key                                                                   |

**Examples:**

```bash
tigris access-keys assign tid_AaBb --bucket my-bucket --role Editor
tigris access-keys assign tid_AaBb --bucket a,b --role Editor,ReadOnly
tigris access-keys assign tid_AaBb --admin
tigris access-keys assign tid_AaBb --revoke-roles
```

#### `tigris access-keys set` (s)

Update settings on an existing access key — currently its default permissions, the console's "Enable default permissions" toggle. Bucket roles are left as they are

```
tigris access-keys set <id> [flags]
```

| Flag                    | Description                                                                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--default-permissions` | Whether the key also gets the default-allowed operations (such as creating and listing buckets) on top of its roles and policies — the console's "Enable default permissions" toggle. Enabled unless disabled |

**Examples:**

```bash
tigris access-keys set tid_AaBb --default-permissions disable
tigris access-keys set tid_AaBb --default-permissions enable
```

#### `tigris access-keys rotate` (r)

Rotate an access key's secret. The current secret is immediately invalidated and a new one is returned (shown only once)

```
tigris access-keys rotate <id> [flags]
```

| Flag        | Description                                 |
| ----------- | ------------------------------------------- |
| `-y, --yes` | Skip confirmation prompts                   |
| `--force`   | Skip confirmation prompts (alias for --yes) |

**Examples:**

```bash
tigris access-keys rotate tid_AaBbCcDdEeFf --yes
```

#### `tigris access-keys attach-policy` (ap)

Attach an IAM policy to an access key. If no policy ARN is provided, shows interactive selection of available policies

```
tigris access-keys attach-policy <id> [flags]
```

| Flag           | Description                 |
| -------------- | --------------------------- |
| `--policy-arn` | ARN of the policy to attach |

**Examples:**

```bash
tigris access-keys attach-policy tid_AaBb --policy-arn arn:aws:iam::org_id:policy/my-policy
tigris access-keys attach-policy tid_AaBb
```

#### `tigris access-keys detach-policy` (dp)

Detach an IAM policy from an access key. If no policy ARN is provided, shows interactive selection of attached policies

```
tigris access-keys detach-policy <id> [flags]
```

| Flag           | Description                                 |
| -------------- | ------------------------------------------- |
| `-y, --yes`    | Skip confirmation prompts                   |
| `--policy-arn` | ARN of the policy to detach                 |
| `--force`      | Skip confirmation prompts (alias for --yes) |

**Examples:**

```bash
tigris access-keys detach-policy tid_AaBb --policy-arn arn:aws:iam::org_id:policy/my-policy --yes
tigris access-keys detach-policy tid_AaBb
```

#### `tigris access-keys list-policies` (lp)

List all IAM policies attached to an access key

```
tigris access-keys list-policies <id> [flags]
```

| Flag                | Description                                                     |
| ------------------- | --------------------------------------------------------------- |
| `--format`          | Output format (default: table)                                  |
| `--limit`           | Maximum number of items to return per page                      |
| `-pt, --page-token` | Pagination token from a previous request to fetch the next page |

**Examples:**

```bash
tigris access-keys list-policies tid_AaBbCcDdEeFf
```

### `tigris iam`

Identity and Access Management - manage policies, users, and permissions

| Command                   | Description                                                      |
| ------------------------- | ---------------------------------------------------------------- |
| `tigris iam policies` (p) | Manage IAM policies. Policies define permissions for access keys |
| `tigris iam users` (u)    | Manage organization users and invitations                        |
| `tigris iam teams` (t)    | Manage organization teams                                        |

#### `tigris iam policies` (p)

Manage IAM policies. Policies define permissions for access keys

| Command                                 | Description                                                                                                                                                                |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tigris iam policies list` (l)          | List all policies in the current organization                                                                                                                              |
| `tigris iam policies get` (g)           | Show details for a policy including its document and attached users. If no ARN provided, shows interactive selection                                                       |
| `tigris iam policies create` (c)        | Create a new policy with the given name and policy document. Document can be provided via file, inline JSON, or stdin                                                      |
| `tigris iam policies edit` (e)          | Update an existing policy's document. Document can be provided via file, inline JSON, or stdin. If no ARN provided, shows interactive selection                            |
| `tigris iam policies delete` (d)        | Delete a policy. If no ARN provided, shows interactive selection                                                                                                           |
| `tigris iam policies link-key` (lnk)    | Link an access key to a policy. If no policy ARN is provided, shows interactive selection. If no access key ID is provided, shows interactive selection of unlinked keys   |
| `tigris iam policies unlink-key` (ulnk) | Unlink an access key from a policy. If no policy ARN is provided, shows interactive selection. If no access key ID is provided, shows interactive selection of linked keys |
| `tigris iam policies list-keys` (lk)    | List all access keys attached to a policy. If no policy ARN is provided, shows interactive selection                                                                       |

##### `tigris iam policies list` (l)

List all policies in the current organization

```
tigris iam policies list [flags]
```

| Flag                | Description                                                     |
| ------------------- | --------------------------------------------------------------- |
| `--format`          | Output format (default: table)                                  |
| `--limit`           | Maximum number of items to return per page                      |
| `-pt, --page-token` | Pagination token from a previous request to fetch the next page |

**Examples:**

```bash
tigris iam policies list
```

##### `tigris iam policies get` (g)

Show details for a policy including its document and attached users. If no ARN provided, shows interactive selection

```
tigris iam policies get [resource] [flags]
```

| Flag       | Description                    |
| ---------- | ------------------------------ |
| `--format` | Output format (default: table) |

**Examples:**

```bash
tigris iam policies get
tigris iam policies get arn:aws:iam::org_id:policy/my-policy
```

##### `tigris iam policies create` (c)

Create a new policy with the given name and policy document. Document can be provided via file, inline JSON, or stdin

```
tigris iam policies create <name> [flags]
```

| Flag             | Description                                                                   |
| ---------------- | ----------------------------------------------------------------------------- |
| `-d, --document` | Policy document (JSON file path or inline JSON). If omitted, reads from stdin |
| `--description`  | Policy description                                                            |

**Examples:**

```bash
tigris iam policies create my-policy --document policy.json
tigris iam policies create my-policy --document '{"Version":"2012-10-17","Statement":[...]}'
cat policy.json | tigris iam policies create my-policy
```

##### `tigris iam policies edit` (e)

Update an existing policy's document. Document can be provided via file, inline JSON, or stdin. If no ARN provided, shows interactive selection

```
tigris iam policies edit [resource] [flags]
```

| Flag             | Description                                                                       |
| ---------------- | --------------------------------------------------------------------------------- |
| `-d, --document` | New policy document (JSON file path or inline JSON). If omitted, reads from stdin |
| `--description`  | Update policy description                                                         |

**Examples:**

```bash
tigris iam policies edit --document policy.json
tigris iam policies edit arn:aws:iam::org_id:policy/my-policy --document policy.json
cat policy.json | tigris iam policies edit arn:aws:iam::org_id:policy/my-policy
```

##### `tigris iam policies delete` (d)

Delete a policy. If no ARN provided, shows interactive selection

```
tigris iam policies delete [resource] [flags]
```

| Flag        | Description                                 |
| ----------- | ------------------------------------------- |
| `-y, --yes` | Skip confirmation prompts                   |
| `--force`   | Skip confirmation prompts (alias for --yes) |

**Examples:**

```bash
tigris iam policies delete
tigris iam policies delete arn:aws:iam::org_id:policy/my-policy --yes
```

##### `tigris iam policies link-key` (lnk)

Link an access key to a policy. If no policy ARN is provided, shows interactive selection. If no access key ID is provided, shows interactive selection of unlinked keys

```
tigris iam policies link-key [resource] [flags]
```

| Flag   | Description             |
| ------ | ----------------------- |
| `--id` | Access key ID to attach |

**Examples:**

```bash
tigris iam policies link-key arn:aws:iam::org_id:policy/my-policy --id tid_AaBb
tigris iam policies link-key
```

##### `tigris iam policies unlink-key` (ulnk)

Unlink an access key from a policy. If no policy ARN is provided, shows interactive selection. If no access key ID is provided, shows interactive selection of linked keys

```
tigris iam policies unlink-key [resource] [flags]
```

| Flag        | Description                                 |
| ----------- | ------------------------------------------- |
| `-y, --yes` | Skip confirmation prompts                   |
| `--id`      | Access key ID to detach                     |
| `--force`   | Skip confirmation prompts (alias for --yes) |

**Examples:**

```bash
tigris iam policies unlink-key arn:aws:iam::org_id:policy/my-policy --id tid_AaBb --yes
tigris iam policies unlink-key
```

##### `tigris iam policies list-keys` (lk)

List all access keys attached to a policy. If no policy ARN is provided, shows interactive selection

```
tigris iam policies list-keys [resource] [flags]
```

| Flag       | Description                    |
| ---------- | ------------------------------ |
| `--format` | Output format (default: table) |

**Examples:**

```bash
tigris iam policies list-keys arn:aws:iam::org_id:policy/my-policy
tigris iam policies list-keys
```

#### `tigris iam users` (u)

Manage organization users and invitations

| Command                                   | Description                                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| `tigris iam users list` (l)               | List all users and pending invitations in the organization                                 |
| `tigris iam users invite` (i)             | Invite users to the organization by email                                                  |
| `tigris iam users revoke-invitation` (ri) | Revoke pending invitations. If no invitation ID provided, shows interactive selection      |
| `tigris iam users update-role` (ur)       | Update user roles in the organization. If no user ID provided, shows interactive selection |
| `tigris iam users remove` (rm)            | Remove users from the organization. If no user ID provided, shows interactive selection    |

##### `tigris iam users list` (l)

List all users and pending invitations in the organization

```
tigris iam users list [flags]
```

| Flag       | Description                    |
| ---------- | ------------------------------ |
| `--format` | Output format (default: table) |

**Examples:**

```bash
tigris iam users list
tigris iam users list --format json
```

##### `tigris iam users invite` (i)

Invite users to the organization by email

```
tigris iam users invite <email> [flags]
```

| Flag         | Description                                             |
| ------------ | ------------------------------------------------------- |
| `-r, --role` | Role to assign to the invited user(s) (default: member) |

**Examples:**

```bash
tigris iam users invite user@example.com
tigris iam users invite user@example.com --role admin
tigris iam users invite user1@example.com,user2@example.com
```

##### `tigris iam users revoke-invitation` (ri)

Revoke pending invitations. If no invitation ID provided, shows interactive selection

```
tigris iam users revoke-invitation [resource] [flags]
```

| Flag        | Description                                 |
| ----------- | ------------------------------------------- |
| `-y, --yes` | Skip confirmation prompts                   |
| `--force`   | Skip confirmation prompts (alias for --yes) |

**Examples:**

```bash
tigris iam users revoke-invitation
tigris iam users revoke-invitation invitation_id --yes
tigris iam users revoke-invitation id1,id2,id3 --yes
```

##### `tigris iam users update-role` (ur)

Update user roles in the organization. If no user ID provided, shows interactive selection

```
tigris iam users update-role [resource] [flags]
```

| Flag         | Description                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-r, --role` | Role(s) to assign (comma-separated). Each role pairs with the corresponding user ID. If one role is given, it applies to all users **(required)** |

**Examples:**

```bash
tigris iam users update-role --role admin
tigris iam users update-role user_id --role member
tigris iam users update-role id1,id2 --role admin
tigris iam users update-role id1,id2 --role admin,member
```

##### `tigris iam users remove` (rm)

Remove users from the organization. If no user ID provided, shows interactive selection

```
tigris iam users remove [resource] [flags]
```

| Flag        | Description                                 |
| ----------- | ------------------------------------------- |
| `-y, --yes` | Skip confirmation prompts                   |
| `--force`   | Skip confirmation prompts (alias for --yes) |

**Examples:**

```bash
tigris iam users remove
tigris iam users remove user@example.com --yes
tigris iam users remove user@example.com,user@example.net --yes
```

#### `tigris iam teams` (t)

Manage organization teams

| Command                       | Description                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------ |
| `tigris iam teams list` (l)   | List all teams in the organization                                                         |
| `tigris iam teams create` (c) | Create a new team in the organization                                                      |
| `tigris iam teams edit` (e)   | Update a team's name, description, or members. Members are replaced with the provided list |

##### `tigris iam teams list` (l)

List all teams in the organization

```
tigris iam teams list [flags]
```

| Flag       | Description                    |
| ---------- | ------------------------------ |
| `--format` | Output format (default: table) |

**Examples:**

```bash
tigris iam teams list
tigris iam teams list --format json
```

##### `tigris iam teams create` (c)

Create a new team in the organization

```
tigris iam teams create <name> [flags]
```

| Flag                | Description                                                    |
| ------------------- | -------------------------------------------------------------- |
| `-d, --description` | Description for the team                                       |
| `-m, --members`     | Member email address(es) to add (comma-separated for multiple) |

**Examples:**

```bash
tigris iam teams create engineering
tigris iam teams create engineering --description 'Engineering team'
tigris iam teams create engineering --members a@example.com,b@example.com
```

##### `tigris iam teams edit` (e)

Update a team's name, description, or members. Members are replaced with the provided list

```
tigris iam teams edit <id> [flags]
```

| Flag                | Description                                                                            |
| ------------------- | -------------------------------------------------------------------------------------- |
| `-n, --name`        | New name for the team                                                                  |
| `-d, --description` | New description for the team                                                           |
| `-m, --members`     | Replace the team's members with these email address(es) (comma-separated for multiple) |

**Examples:**

```bash
tigris iam teams edit team_id --name platform
tigris iam teams edit team_id --description 'Platform team'
tigris iam teams edit team_id --members a@example.com,b@example.com
```

## Telemetry

The CLI reports usage analytics and error reports to improve quality.
Credentials are never collected. You can opt out at any time:

```bash
tigris telemetry disable   # persists to ~/.tigris/telemetry.json
tigris telemetry status    # current setting, and exactly what is collected
tigris telemetry enable
```

`TIGRIS_NO_TELEMETRY=1` or `DO_NOT_TRACK=1` also disable it and take precedence
over the stored setting. Telemetry is off in development builds and test runs.

Usage analytics send one `cli_command` event per command, when it finishes.
Besides the command, its scrubbed arguments, flag names, CLI and OS versions,
install method and auth method, each event records the outcome:

| Property         | Meaning                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `success`        | `true` when the command exited 0                                                                                                                             |
| `exit_code`      | The process exit code (`130` for Ctrl-C)                                                                                                                     |
| `duration_ms`    | Time from dispatch to exit                                                                                                                                   |
| `error_category` | On failure: `auth`, `permission`, `not_found`, `rate_limit`, `network`, `general`, `usage` (rejected before any work, e.g. an unknown flag) or `interrupted` |
| `error_code`     | On failure, when the error carries one: a short machine code such as an S3 error name or `commander.unknownOption`. Never the error message                  |

The first event or login from a machine also records, once per person,
`first_interface: cli`, `first_cli_install_method` and `first_cli_version`.

Commands never wait on telemetry: events and error reports are written to a
private temp file and sent by a short-lived background copy of the CLI after
the command exits (`tigris __telemetry-send` is that internal step, not a
command to run yourself).

## License

MIT
