ABOUTME: Spike findings for card #1683: where `pnpm dlx`, `yarn dlx` and `bunx` put the @williacj/rigger a run
executes on WSL2, which stands for Linux on this card, its real path and kind, its `R-SCHED-122` order, and whether it
outlives the run.

# Where one-off runners put the `rigger` they run

## The answer

Measured on W, a fresh Debian 13 WSL2 distribution on x86_64, on 2026-12-10. W stands for Linux on this card, and the
card has no other host (see "Why W is the only host").

| Runner | Row (c), the file Node ran as Rigger's CLI | Its kind | `R-SCHED-122` order | Outlives the run? |
|---|---|---|---|---|
| `pnpm dlx` 12.28.0 | `~/.cache/pnpm/dlx/<hash>/<stamp>/node_modules/.pnpm/@williacj+rigger@0.1.0/node_modules/@williacj/rigger/src/cli/rigger.mjs` | regular file, a hard link into the store | 7, does not hold | Yes: exit, restart and a run of another version. `pnpm store prune` removes it once the entry is older than `dlxCacheMaxAge` |
| `yarn dlx` 4.19.0 | `/tmp/xfs-<id>/dlx-<pid>/.yarn/cache/@williacj-rigger-npm-0.1.0-<hash>.zip/node_modules/@williacj/rigger/src/cli/rigger.mjs` | a file inside a zip archive | 2, by the operating system's resolution; see "What #1671 must not assume" | No. The whole temporary project is gone when `yarn` exits |
| `bunx` 1.4.5 | `~/.bun/install/cache/.bunx-1000/@williacj/rigger@latest/node_modules/.bin/rigger`, a link to `../@williacj/rigger/src/cli/rigger.mjs` | symbolic link to a regular file | 7, does not hold | Yes: exit, restart and a run of another version. `bun pm cache rm` removes it |

`~` is `/home/spike`. Every row of the table rests on `docs/spikes/one-off-runner-layouts/w-transcript.txt`, cited
below as "entry NNNN".

`R-SCHED-122` is read at main at `8d23466e`, and is unchanged at `29b50486`. Its candidate is the nearest
directory above the real path whose last three segments are `node_modules`, `@williacj` and `rigger`.

## What #1671 should do with it

- **`pnpm dlx` and `bunx` meet row 7 as row 7's Examples say.** Their real paths have a candidate, its `package.json`
  names `"@williacj/rigger"`, and no segment is `_npx`. Both caches outlive the run, so a unit pointing into them keeps
  working until an eviction removes the entry.
- **`yarn dlx` leaves nothing a unit could point at.** Row (c)'s path is inside a zip in a directory removed at exit,
  and its shim, row (b), is in another such directory. A unit written from either path names a missing program by the time
  `doctor` reads it.
- **The runners' own commands meet row 8.** Row (a) for each runner, and row (b) for `pnpm dlx` and `yarn dlx`, have no
  candidate. A unit whose `ExecStart` names `pnpm`, `yarn`, `bunx` or the dlx shim meets row 8 and holds.

## What #1671 must not assume

- **Linux outside WSL2 is unmeasured.** W is the only host, so nothing here was seen on a Linux kernel other than WSL2's,
  or on any architecture but x86_64.
- **Yarn's order depends on who resolves the path.** `readlink -e`, run by a separate shell while Rigger ran, could not
  resolve row (c), because a component of the path is a regular file, the zip (entry 0015, the `rowC` field under `during`). Inside Rigger's
  own process, which Yarn starts with its Plug'n'Play file-system patch loaded, `fs.realpathSync` returned the path as if
  it resolved (entry 0015, `argv1_real_in_process`). So `rigger doctor` run through `yarn dlx` could see a zip path
  resolve. Whether it would then read the candidate's `package.json` through the zip, and meet row 7, was not measured.
- **`bunx`'s directory is named by the spec, not the version.** The first run's directory is `/home/spike/.bun/install/cache/.bunx-1000/@williacj/rigger@latest`,
  holding 0.1.0 (entry 0026). Bun's documentation says `bunx my-cli` checks for newer versions once a day. Whether that
  replaces the files under the same path was not measured.
- **pnpm's entry path holds a time stamp.** A rerun after the entry expires writes a new `<stamp>` directory and moves
  `<hash>/pkg` to it, leaving the old one until a prune (entry 0028). Node ran the module through `<stamp>`, never through
  `pkg` (entry 0012).

## Hosts and versions

| Fact | W |
|---|---|
| Base image | `debian:trixie-slim`, index digest `sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0`; its linux/amd64 manifest `sha256:ab3b3c8c5159eebfca4376430132d53c4d425f869c765ecbe47177a030da575d`, whose one layer `sha256:40748add9f4f6f944f334cbfc286590d6e93f60fb06f6ee7ffa1b894080ad861` was imported as the root file system (`docs/spikes/one-off-runner-layouts/laptop-commands.txt` item 2; entry 0002) |
| Operating system | Debian GNU/Linux 13 (trixie), `debian_version` 13.8, glibc 2.41 (entry 0030) |
| Kernel | `6.18.58.1-microsoft-standard-WSL2` (entry 0030); WSL 3.0.5.0, Windows 10.0.26300.10251 (entry 0032) |
| Architecture | x86_64 (entry 0030) |
| Node | v24.24.0, from nodejs.org's node-v24.24.0-linux-x64.tar.xz, checksum verified, into `/usr/local` (entry 0008) |

| Cell | Runner's full version | Node | @williacj/rigger resolved, first run / second run |
|---|---|---|---|
| PW | pnpm 12.28.0 (entry 0030) | v24.24.0 | 0.1.0 (entry 0012) / 0.0.0-stage (entry 0023) |
| YW | Yarn 4.19.0 (entry 0030) | v24.24.0 | 0.1.0 (entries 0013, 0015) / 0.0.0-stage (entry 0024) |
| BW | Bun 1.4.5+a7733435c (entry 0030) | v24.24.0 | 0.1.0 (entry 0017) / 0.0.0-stage (entry 0026) |

## W's `/etc/wsl.conf` and its effect

The distribution was imported, this file was written, and the distribution was terminated before any capture (entries
0002 to 0004):

```
[automount]
enabled=false
mountFsTab=false

[interop]
enabled=false
appendWindowsPath=false

[network]
hostname=spike-host

[user]
default=spike
```

After the restart, before the first cell (entries 0005 to 0007):

- **No Windows drive mounted.** No `drvfs` mount, no 9p, drvfs or virtiofs mount whose source is a drive letter, and
  `/mnt/c` is an empty directory that is not a mount point. The only mounts under `/mnt` are WSL's own: `/mnt/wsl`,
  `/mnt/wslg` and three under `/mnt/wslg`.
- **No Windows directory in `PATH`.** `PATH` is
  `/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/usr/games:/usr/local/games:/usr/lib/wsl/lib`, and
  `command -v cmd.exe wsl.exe powershell.exe` finds none.
- **Interop off.** The kernel's `WSLInterop` binfmt entry is present and enabled, because the WSL2 kernel is shared with
  the host's other distributions. Executing a file beginning `MZ` failed after 10 s with
  `WSL (52 - ) ERROR: UtilAcceptVsock:281: accept4 failed 110` and exit 1, so no Windows process was started.
- **Host name.** `hostname` prints `spike-host`. The user is `spike`, with home `/home/spike`.

## How each runner was installed and run

Each cell ran as user `spike` in `bash -s`, which first prepends `$HOME/.bun/bin` to `PATH`, because Bun's installer
writes that line to `~/.bashrc`, which a non-interactive shell does not read. Each run set
`NODE_OPTIONS=--require /home/spike/probe/argv-probe.cjs`. That probe records every Node process's `process.argv[1]`.
For the one whose `argv[1]` names `rigger`, it records `command -v rigger` in that process's own environment, for row
(b). It also runs `/home/spike/probe/describe.sh` on rows (b) and (c) from a separate shell while the process runs. Both scripts are
quoted in full in entries 0011 and 0014.

| Cell | Install command | `command -v <runner>` in the shell that starts the run | Exact command | Exit |
|---|---|---|---|---|
| PW | as root: `npm install -g pnpm@12` (entry 0009) | `/usr/local/bin/pnpm` | `pnpm dlx @williacj/rigger --version` | 1 (entry 0012) |
| YW | as root: `corepack enable yarn` (entry 0009); as `spike`: `COREPACK_ENABLE_DOWNLOAD_PROMPT=0 corepack install -g yarn@4` (entry 0010) | `/usr/local/bin/yarn` | `yarn dlx @williacj/rigger --version` | 1 (entry 0013); 1 again (entry 0015) |
| BW | as `spike`: `curl -fsSL https://bun.sh/install \| bash` (entry 0010) | `/home/spike/.bun/bin/bunx` | `bunx @williacj/rigger --version` | 1 (entry 0017) |

Each exit 1 is Rigger's own: every run printed `rigger --version: no such verb` and its usage, so each runner fetched
and ran Rigger's CLI module. YW ran twice with the same command, because the first run's probe had no view from outside
the process while Rigger ran, and that view is what shows row (c) unresolvable. Both runs are reported.

## Variables that move each runner's cache

Each documentation page was read on 2026-12-10. The sites serve one current version each and carry no version
selector. pnpm's pages mark features up to v12.25.0 and mention pnpm 13; whether every sentence holds for 12.28.0
exactly was not checked.

| Runner | Setting or variable, as its documentation names it | URL |
|---|---|---|
| pnpm | `cacheDir`: default `~/.cache/pnpm` on Linux, or `$XDG_CACHE_HOME/pnpm` | <https://pnpm.io/settings/other> |
| pnpm | `storeDir`: default `~/.local/share/pnpm/store`, or `$PNPM_HOME/store`, or `$XDG_DATA_HOME/pnpm/store` | <https://pnpm.io/settings/store> |
| pnpm | any setting as an environment variable prefixed `pnpm_config_` or `PNPM_CONFIG_`, so `pnpm_config_cache_dir` and `pnpm_config_store_dir`; `npm_config_*` is not read | <https://pnpm.io/configuring> |
| pnpm | `virtualStoreType` (`PNPM_CONFIG_VIRTUAL_STORE_TYPE`); the page says "`pnpm dlx` does not" use the global virtual store | <https://pnpm.io/settings/node-modules> |
| Yarn | `cacheFolder` (`YARN_CACHE_FOLDER`), `globalFolder` (`YARN_GLOBAL_FOLDER`, default `${HOME}/.yarn/berry`), `enableGlobalCache` (`YARN_ENABLE_GLOBAL_CACHE`, default `true`) | <https://yarnpkg.com/configuration/yarnrc> |
| Yarn | `dlx` says only that it installs "within a temporary environment" and names no variable. The run put it under `/tmp` with `TMPDIR` unset | <https://yarnpkg.com/cli/dlx> |
| Bun | `BUN_INSTALL_CACHE_DIR`, and the `[install.cache]` table's `dir` and `disable` in bunfig.toml | <https://bun.com/docs/pm/global-cache> |
| Bun | `bunx` stores packages in that global cache | <https://bun.com/docs/pm/bunx> |

Each cell printed only the variables in its row of the next table, and `HOME`, `XDG_CACHE_HOME`, `XDG_DATA_HOME` and
`TMPDIR`. In every cell run, `HOME=/home/spike` and every other variable printed `unset` (entries 0012, 0013, 0015,
0017, 0023 to 0025). No command in the transcript writes a bunfig.toml, .yarnrc.yml, .npmrc or
pnpm-workspace.yaml file.

| Cell | Variables printed besides the four |
|---|---|
| PW | `PNPM_HOME`, `PNPM_CONFIG_CACHE_DIR`, `pnpm_config_cache_dir`, `PNPM_CONFIG_STORE_DIR`, `pnpm_config_store_dir`, `PNPM_CONFIG_DLX_CACHE_MAX_AGE`, `pnpm_config_dlx_cache_max_age`, `PNPM_CONFIG_VIRTUAL_STORE_TYPE` |
| YW | `YARN_CACHE_FOLDER`, `YARN_GLOBAL_FOLDER`, `YARN_ENABLE_GLOBAL_CACHE`, and `COREPACK_HOME`, which moves Corepack's copy of Yarn and is not named in Yarn's pages |
| BW | `BUN_INSTALL_CACHE_DIR`, and `BUN_INSTALL`, which moves Bun's install and is not named in Bun's cache page |

## The path tables

The order is the first row of `R-SCHED-122` whose condition the real path meets. A row without a resolved real path
gives its order and no candidate.

### PW, `pnpm dlx` (entry 0012)

`<D>` is `/home/spike/.cache/pnpm/dlx/880f8e009277fd1b1322f6e7205ce19c/mxi32w18-12`.

| Row | Path | Real path | Kind | Order | Candidate; its `package.json` `name` |
|---|---|---|---|---|---|
| (a) | `/usr/local/bin/pnpm` | `/usr/local/lib/node_modules/pnpm/pnpm` | symbolic link to a regular file, an ELF executable of 62519560 bytes | 8 | none |
| (b) | `<D>/node_modules/.bin/rigger` | the same | shim script, `#!/bin/sh`, 4734 bytes | 8 | none |
| (c) | `<D>/node_modules/.pnpm/@williacj+rigger@0.1.0/node_modules/@williacj/rigger/src/cli/rigger.mjs` | the same | regular file, `#!/usr/bin/env node`, 2 links | 7 | `<D>/node_modules/.pnpm/@williacj+rigger@0.1.0/node_modules/@williacj/rigger`; parses to `"@williacj/rigger"` |

### YW, `yarn dlx` (entry 0015, the run with the outside view; entry 0013 agrees on every path's shape)

| Row | Path | Real path | Kind | Order | Candidate; its `package.json` `name` |
|---|---|---|---|---|---|
| (a) | `/usr/local/bin/yarn` | `/usr/local/lib/node_modules/corepack/dist/yarn.js` | symbolic link to a shim script, `#!/usr/bin/env node`, 186 bytes | 8 | none |
| (b) | `/tmp/xfs-e17b5e68/rigger` | the same, while Rigger ran; after exit it does not exist | shim script, `#!/bin/sh`, 183 bytes | 8 | none |
| (c) | `/tmp/xfs-3895ac80/dlx-45/.yarn/cache/@williacj-rigger-npm-0.1.0-5de03c91ae-2daa7710a9.zip/node_modules/@williacj/rigger/src/cli/rigger.mjs` | did not resolve: `readlink -e` exits 1 while Rigger ran, because the zip component is a regular file of 1226039 bytes | a file inside a zip archive | 2 | not reached; see "What #1671 must not assume" |

### BW, `bunx` (entry 0017)

`<B>` is `/home/spike/.bun/install/cache/.bunx-1000/@williacj/rigger@latest/node_modules`.

| Row | Path | Real path | Kind | Order | Candidate; its `package.json` `name` |
|---|---|---|---|---|---|
| (a) | `/home/spike/.bun/bin/bunx` | `/home/spike/.bun/bin/bun` | symbolic link to a regular file, an ELF executable of 107394952 bytes | 8 | none |
| (b) | `<B>/.bin/rigger` | `<B>/@williacj/rigger/src/cli/rigger.mjs` | symbolic link to a regular file, `#!/usr/bin/env node` | 7 | `<B>/@williacj/rigger`; parses to `"@williacj/rigger"` |
| (c) | `<B>/.bin/rigger` | `<B>/@williacj/rigger/src/cli/rigger.mjs` | symbolic link to a regular file | 7 | `<B>/@williacj/rigger`; parses to `"@williacj/rigger"` |

Bun ran the module with Node, `execPath` `/usr/local/bin/node`, as its shebang asks.

## Whether row (c)'s real path survives

The restart is `wsl.exe --terminate rigger-spike-1683` and a new command. Pid 1's start moved from 7397 to 8173 clock
ticks after kernel boot across it (entries 0020 to 0022). The second run is the same runner with
@williacj/rigger@0.0.0-stage as its package. Each runner resolved and installed 0.0.0-stage, then refused to run it, because that
version declares no `bin`: pnpm `ERR_PNPM_DLX_NO_BIN` (entry 0023), Yarn `Binary not found (rigger)` (entry 0024), Bun
`could not determine executable to run for package @williacj/rigger` (entry 0025). All three exited 1.

| Cell | Immediately after exit | After the restart | After the second run (0.0.0-stage) |
|---|---|---|---|
| PW | exists (entry 0012) | exists (entries 0019, 0022) | exists (entry 0026) |
| YW | no real path; the path, its zip and its directory `/tmp/xfs-3895ac80` do not exist (entry 0016) | does not exist (follows from the previous column; no command recreates it) | does not exist; no command after entry 0016 recreates it |
| BW | exists (entry 0017) | exists (entries 0019, 0022) | exists (entry 0026) |

Yarn also keeps a copy of the package in its global cache, `/home/spike/.yarn/berry/cache/@williacj-rigger-npm-0.1.0-5de03c91ae-10c0.zip`.
It survived each point (entries 0016, 0019, 0026), but no process ran from it.

## Evictions the documentation names

| Runner | Eviction | URL | Measured |
|---|---|---|---|
| pnpm | `dlxCacheMaxAge`, default 1440 minutes: "The time in minutes after which dlx cache expires" | <https://pnpm.io/settings/node-modules> | Measured with `pnpm_config_dlx_cache_max_age=0 pnpm dlx @williacj/rigger --version`. The rerun wrote a new `mxi3556e-9l` directory and moved `pkg` to it; the first run's row (c) still existed (entry 0028). The passive expiry at the default 1440 minutes is unmeasured |
| pnpm | `pnpm store prune` deletes expired dlx entries before pruning | <https://pnpm.io/cli/store> | Measured with `pnpm_config_dlx_cache_max_age=0 pnpm store prune`: the hash directory and the first run's row (c) were removed, leaving `~/.cache/pnpm/dlx` empty (entry 0028). The flag forms `--dlx-cache-max-age=0` were refused with a usage error (entry 0027) |
| pnpm | `pnpm cache delete` and the other `pnpm cache` subcommands, which the page says manage "the registry metadata cache" | <https://pnpm.io/cli/cache> | unmeasured |
| Yarn | `dlx`'s page names no eviction. The temporary project's removal at exit is measured above, not documented there | <https://yarnpkg.com/cli/dlx> | measured, entry 0016 |
| Yarn | `yarn cache clean`, with `--mirror` and `--all` | <https://yarnpkg.com/cli/cache/clean> | `yarn cache clean --mirror`, run in `/home/spike` outside any project, exited 0 and left the global zip (entry 0029). Without a flag, and with `--all`, unmeasured |
| Bun | `bun pm cache rm`: "deletes everything in the cache directory" | <https://bun.com/docs/pm/cli/pm> | Measured: it printed `Cleared 1 cached 'bunx' packages`, and the first run's row (c) no longer existed (entry 0029) |
| Bun | `bunx my-cli` "asks the registry for newer versions … once a day" | <https://bun.com/docs/pm/bunx> | unmeasured |

## What would reverse each answer

| Cell | Order of row (c)'s real path | Whether it survives |
|---|---|---|
| PW | A run whose `argv[1]` has no node_modules/@williacj/rigger directory above it, or an `_npx` segment, or a candidate `package.json` naming anything else | The first run's row (c) missing after a restart or another version's run, with no prune and no expired entry |
| YW | `readlink -e`, run outside the Yarn process, resolving a path inside the zip, or Yarn extracting the package to a real directory under `dlx` | The `/tmp/xfs-*` directory existing after `yarn dlx` exits |
| BW | A run whose `argv[1]` resolves outside `.bunx-<uid>/<spec>/node_modules/@williacj/rigger`, or that candidate's `package.json` naming anything else | The first run's row (c) missing after a restart or another version's run, with no `bun pm cache rm` |

## Why W is the only host

The card first had a second host, L, a Linux container. No container runtime is installed on the owner's laptop, a second
Mac, or the Windows host. Each was asked only whether `docker`, `podman`, `colima`, `limactl`, `orb`, `nerdctl` or
`container` resolves, and each answered no to every one (`docs/spikes/one-off-runner-layouts/laptop-commands.txt` item 1).
The intended actions, this outcome among them, were posted before any action:
[1683#7601389943](https://github.com/williacj/rigger/issues/1683#issuecomment-7601389943).

The owner then ruled that W stands for Linux and that no runtime is to be installed, dropping L's cells:
[1683#7602668195](https://github.com/williacj/rigger/issues/1683#issuecomment-7602668195). The card's author revised the
acceptance to match: [1683#7602682124](https://github.com/williacj/rigger/issues/1683#issuecomment-7602682124).

## Unmeasured

Each scope edge of the card, and each runner's other cases:

- Linux on a kernel other than WSL2's;
- another major version of a runner: pnpm other than 12, Yarn other than 4, Bun other than 1;
- a runner installed another way than the table under "How each runner was installed and run" states;
- a runner configured to move its cache;
- another Linux distribution or C library than Debian 13 with glibc 2.41;
- another architecture than x86_64;
- on W, a runner resolving to a Windows executable under interop;
- npm's `npx`;
- a host a person has used;
- the evictions marked unmeasured above.

## Privacy

The card adopts `docs/host-bootstrap.md`, "Spikes on a personal machine".

- **Private items:** none. Every capture ran inside W against what this card made, or named only `rigger-spike-1683` or
  `C:\rigger-spike-1683`. Its outputs are the card's predeclared publishable facts. The one exception is a perl locale
  warning in entry 0008 that quotes the locale the SSH session carried in, so it is omitted from the committed transcript
  and marked where it was.
- **One other change to the committed transcript.** In entry 0026, two Bun lock filenames are written with `<at>` for
  `@`, because the push hook's address check reads the name of the `@latest` directory's lock file as an email address.
  A marked note there says so. The files on disk are named with `@`, and no measurement changes.
- **Files rule 7 sets aside:** none.
- **The archive:** `~/rigger-spike-archive/1683/`, owner-only. Captures streamed into it over SSH, and none was written on
  the Windows host outside the distribution. The distribution was unregistered and `C:\rigger-spike-1683` removed (entry
  0031).

## Evidence

- `docs/spikes/one-off-runner-layouts/w-transcript.txt`: every command run on W, entries 0001 to 0032.
- `docs/spikes/one-off-runner-layouts/laptop-commands.txt`: the runtime search, the image fetch and its digests, and the
  copy to W.
