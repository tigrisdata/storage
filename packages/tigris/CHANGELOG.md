# tigris

## 3.21.2

### Patch Changes

- Updated dependencies [[`2da9eaf`](https://github.com/tigrisdata/storage/commit/2da9eaf7fae6a464da06cfeb29a784c28399cd81)]:
  - @tigrisdata/cli@3.21.2

## 3.21.1

### Patch Changes

- Updated dependencies [[`309eb3b`](https://github.com/tigrisdata/storage/commit/309eb3b48dfaf1b6d6344a5aee9df6ff4238109f)]:
  - @tigrisdata/cli@3.21.1

## 3.21.0

### Patch Changes

- Updated dependencies [[`0231081`](https://github.com/tigrisdata/storage/commit/0231081c076bee1f8561fae859bcb443a8dc00a8), [`0231081`](https://github.com/tigrisdata/storage/commit/0231081c076bee1f8561fae859bcb443a8dc00a8), [`0231081`](https://github.com/tigrisdata/storage/commit/0231081c076bee1f8561fae859bcb443a8dc00a8)]:
  - @tigrisdata/cli@3.21.0

## 3.20.1

### Patch Changes

- Updated dependencies [[`2b7318d`](https://github.com/tigrisdata/storage/commit/2b7318d98d59adc2f74ee778c45531e0ebb4fac4)]:
  - @tigrisdata/cli@3.20.1

## 3.20.0

### Patch Changes

- Updated dependencies [[`b7f4809`](https://github.com/tigrisdata/storage/commit/b7f48099842e0e14a15c324b841728718bbffc06)]:
  - @tigrisdata/cli@3.20.0

## 3.19.0

### Patch Changes

- Updated dependencies [[`61852fd`](https://github.com/tigrisdata/storage/commit/61852fd4e08390c1a39f7da000de2b71f2b1b8e7), [`00ed2d3`](https://github.com/tigrisdata/storage/commit/00ed2d3e6b46ebcd2e7fa6443786870963173ddb)]:
  - @tigrisdata/cli@3.19.0

## 3.18.0

### Patch Changes

- Updated dependencies [[`80b47c7`](https://github.com/tigrisdata/storage/commit/80b47c71615ac7f537fca5935b50c064e3276017), [`91e7bda`](https://github.com/tigrisdata/storage/commit/91e7bda4830024d34554163484c17e72097642f9), [`3810090`](https://github.com/tigrisdata/storage/commit/3810090d23dce33d7089be46c0c7c8e91fafd403)]:
  - @tigrisdata/cli@3.18.0

## 3.17.2

### Patch Changes

- [#372](https://github.com/tigrisdata/storage/pull/372) [`f7600ff`](https://github.com/tigrisdata/storage/commit/f7600ffb32ef98bb46ff4a9ee5bf32a4200ee59b) Thanks [@katieschilling](https://github.com/katieschilling)! - Usage analytics now record each command's outcome (success, exit code, duration, error category) and the first-touch surface on the person. Telemetry is sent by a background process after the command exits, so commands no longer wait on the network when they finish (previously up to ~300ms with error reporting on).
- Updated dependencies [[`f7600ff`](https://github.com/tigrisdata/storage/commit/f7600ffb32ef98bb46ff4a9ee5bf32a4200ee59b)]:
  - @tigrisdata/cli@3.17.2

## 3.17.1

### Patch Changes

- Updated dependencies [[`0baa6a6`](https://github.com/tigrisdata/storage/commit/0baa6a62dca246835d0d459ed496aac6b1e45bd6)]:
  - @tigrisdata/cli@3.17.1

## 3.17.0

### Patch Changes

- Updated dependencies [[`d9c5e75`](https://github.com/tigrisdata/storage/commit/d9c5e753ec7c31a88f543de338b9352ca9a03c99)]:
  - @tigrisdata/cli@3.17.0

## 3.16.0

### Patch Changes

- Updated dependencies [[`198eaad`](https://github.com/tigrisdata/storage/commit/198eaadbb5ee006fe904d890bc5db13a8a7bf771)]:
  - @tigrisdata/cli@3.16.0

## 3.15.0

### Patch Changes

- Updated dependencies [[`2cffc3b`](https://github.com/tigrisdata/storage/commit/2cffc3b863da017fbbdfccc3e56ba3a5aa4821fd), [`2cffc3b`](https://github.com/tigrisdata/storage/commit/2cffc3b863da017fbbdfccc3e56ba3a5aa4821fd), [`2cffc3b`](https://github.com/tigrisdata/storage/commit/2cffc3b863da017fbbdfccc3e56ba3a5aa4821fd), [`ef397c4`](https://github.com/tigrisdata/storage/commit/ef397c48bac56359535c48228158044f7585ffce)]:
  - @tigrisdata/cli@3.15.0

## 3.14.0

### Patch Changes

- Updated dependencies [[`a075099`](https://github.com/tigrisdata/storage/commit/a07509989bcc21c1a3d9450e4f7aaad4e6073508), [`4389df5`](https://github.com/tigrisdata/storage/commit/4389df5e7bf86170ca0e2bdd6677109464a3bc33)]:
  - @tigrisdata/cli@3.14.0

## 3.13.0

### Patch Changes

- Updated dependencies [[`8fb552e`](https://github.com/tigrisdata/storage/commit/8fb552e8b379796edc02237011ddca99400a9aa4), [`46ea309`](https://github.com/tigrisdata/storage/commit/46ea30932ec73d3af58f091641c6feb5c9c57eef), [`4016e5e`](https://github.com/tigrisdata/storage/commit/4016e5ec9c7e6efacc0a8c328fcd3d10879e6dcd)]:
  - @tigrisdata/cli@3.13.0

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
- Updated dependencies [[`a9876ab`](https://github.com/tigrisdata/storage/commit/a9876ab253f03a69ca1d3da08d914fc9ac3f227f), [`5fb9f14`](https://github.com/tigrisdata/storage/commit/5fb9f14fdb6e16dce3a150aab883dce49abc5ca2)]:
  - @tigrisdata/cli@3.12.2

## 3.12.1

### Patch Changes

- Updated dependencies [[`60baf07`](https://github.com/tigrisdata/storage/commit/60baf07fbc0b3b0996da8da584c5fcd62c1bc242)]:
  - @tigrisdata/cli@3.12.1

## 3.12.0

### Patch Changes

- Updated dependencies [[`73d4a3e`](https://github.com/tigrisdata/storage/commit/73d4a3e679845ea1f0f690a0753c4c00400dcbf9)]:
  - @tigrisdata/cli@3.12.0

## 3.11.0

### Patch Changes

- Updated dependencies [[`91e32ed`](https://github.com/tigrisdata/storage/commit/91e32ede0843fd30f13f3d42e37735ddff3e11f6), [`adf604a`](https://github.com/tigrisdata/storage/commit/adf604a15d82b4575aa6fb88c4ddf27a337d083f), [`abf2574`](https://github.com/tigrisdata/storage/commit/abf2574d38a9a29096bbd2c96275fbccfe9c34d1), [`5940199`](https://github.com/tigrisdata/storage/commit/594019979fd6efeede4399f7b69741179ef5d9c6), [`eb46ca8`](https://github.com/tigrisdata/storage/commit/eb46ca8431d52d58a3bbe91d46e75510d3711780)]:
  - @tigrisdata/cli@3.11.0

## 3.10.0

### Patch Changes

- Updated dependencies [[`ce88477`](https://github.com/tigrisdata/storage/commit/ce88477ee61d073710f6cf1e3726799946ca29e8), [`ce88477`](https://github.com/tigrisdata/storage/commit/ce88477ee61d073710f6cf1e3726799946ca29e8)]:
  - @tigrisdata/cli@3.10.0

## 3.9.1

### Patch Changes

- Updated dependencies [[`45e8661`](https://github.com/tigrisdata/storage/commit/45e866102b64e7fc6ae61475c39b49af6f662f1e)]:
  - @tigrisdata/cli@3.9.1

## 3.9.0

### Patch Changes

- Updated dependencies [[`7702103`](https://github.com/tigrisdata/storage/commit/77021031b805b9632e3ba7a2877e71453db107cc), [`91ee258`](https://github.com/tigrisdata/storage/commit/91ee258ed4c362cf6a01d20ee69d0f00231ecc4e)]:
  - @tigrisdata/cli@3.9.0

## 3.8.0

### Patch Changes

- Updated dependencies [[`f3f2135`](https://github.com/tigrisdata/storage/commit/f3f21351f44c5d2d58eb00b281b04554792fc5f9)]:
  - @tigrisdata/cli@3.8.0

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

### Patch Changes

- Updated dependencies [[`931178a`](https://github.com/tigrisdata/storage/commit/931178a4be74ac31054be0b90a97481caec8f671), [`8c25b57`](https://github.com/tigrisdata/storage/commit/8c25b5778b1079da3afd81063354aa248a73e135)]:
  - @tigrisdata/cli@3.7.0
