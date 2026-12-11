ABOUTME: Spike findings for card #1700, which supersedes #1683: where `pnpm dlx`, `yarn dlx` and `bunx` put the @williacj/rigger a run
executes on WSL2, which stands for Linux on this card, its real path and kind, its `R-SCHED-122` order, and whether it
outlives the run.

# Where one-off runners put the `rigger` they run

## The answer

Measured on W, two fresh WSL2 distributions imported from one Debian image, on 2026-12-10. PW and BW ran on the first,
whose Debian 13 operating system and x86_64 architecture were measured (entry 0030). YW rests on a run on the second,
whose operating system, kernel and architecture were not captured (see "Hosts and versions"). W stands for Linux on
this card, and the card has no other host (see "Why W is the only host").

This report is card #1700's. #1700 supersedes #1683, whose pull request #1692 reached the three-round cap, and it
carries #1683's acceptance and the owner's rulings there. The links below to #1683 and #1692 are where those rulings
and the plan were posted.

| Runner | Row (c), the file Node ran as Rigger's CLI | Its kind | `R-SCHED-122` order | Outlives the run? |
|---|---|---|---|---|
| `pnpm dlx` 12.28.0 | `~/.cache/pnpm/dlx/<hash>/<stamp>/node_modules/.pnpm/@williacj+rigger@0.1.0/node_modules/@williacj/rigger/src/cli/rigger.mjs` | regular file | 7, does not hold | Yes, at all three points. `pnpm store prune` removed it once the entry had expired |
| `yarn dlx` 4.19.0 | `/tmp/xfs-<id>/dlx-<pid>/.yarn/cache/@williacj-rigger-npm-0.1.0-<hash>.zip/node_modules/@williacj/rigger/src/cli/rigger.mjs` | a file inside a zip archive | 2 by `readlink -e` outside Yarn; see "What #1671 must not assume" | No. Run 0042's zip and its temporary directory were gone at all three points |
| `bunx` 1.4.5 | `~/.bun/install/cache/.bunx-1000/@williacj/rigger@latest/node_modules/.bin/rigger`, a link to `../@williacj/rigger/src/cli/rigger.mjs` | symbolic link to a regular file | 7, does not hold | Yes, at all three points. `bun pm cache rm` removed it |

`~` is `/home/spike`. Every fact rests on `docs/spikes/one-off-runner-layouts/w-transcript.txt`, cited below as "entry
NNNN". Entries 0001 to 0032 ran on the first distribution. Entries 0033 to 0056 ran on a second distribution of the
same name and image, created for round 1 of PR #1692 under the plan's addendum,
[1683#7604516871](https://github.com/williacj/rigger/issues/1683#issuecomment-7604516871).

**Which run each cell rests on.** PW rests on entry 0012, YW on entry 0042, and BW on entry 0017. YW's two earlier
runs, entries 0013 and 0015, are exploratory. They were taken before the checks that run 0042 has, and no cell result
rests on them. A fact this report draws only from them is marked "exploratory".

`R-SCHED-122` is read at main at `8d23466e`, and is unchanged at `29b50486`. Its candidate is the nearest
directory above the real path whose last three segments are `node_modules`, `@williacj` and `rigger`.

## What #1671 should do with it

- **`pnpm dlx` and `bunx` meet row 7 as row 7's Examples say.** Their real paths have a candidate, its `package.json`
  names `"@williacj/rigger"`, and no segment is `_npx`. Both files still existed after the runner exited, after a
  restart, and after a run of another version. A documented eviction removed each.
- **`yarn dlx` run 0042 left nothing at the temporary paths it recorded.** Row (c)'s zip and its directory
  `/tmp/xfs-d70b4f2b`, and row (b)'s shim and its directory `/tmp/xfs-70d421c0`, were each absent by those recorded
  paths immediately after exit, after a restart and after a second run. No `/tmp/xfs-*` directory remained (entries
  0043, 0045 and 0046). This claim covers no other path, such as Yarn's global cache.
- **The runners' own commands meet row 8.** Row (a) for each runner, and row (b) for `pnpm dlx` and `yarn dlx`, have no
  candidate.

## What #1671 must not assume

- **Linux outside WSL2 is unmeasured.** W is the only host, so nothing here was seen on a Linux kernel other than WSL2's.
  The architecture was measured only on the first distribution, where PW and BW ran: x86_64 (entry 0030). YW's
  architecture is unmeasured (see "Hosts and versions").
- **Yarn's order depends on who resolves the path.** `readlink -e`, run by a separate shell while Rigger ran, could not
  resolve row (c), because a component of the path is a regular file, the zip (entry 0042, the `rowC` and `archive`
  fields under `during`). Inside Rigger's own process, which Yarn starts with its Plug'n'Play file-system patch loaded,
  `fs.realpathSync` returned the path unchanged, as if it resolved (entry 0042, `argv1_real_in_process`). Whether `rigger doctor`, run through `yarn dlx`, would then read the candidate's
  `package.json` through the zip, and meet row 7, was not measured.
- **`bunx`'s directory is named by the spec, not the version.** The first run's directory is
  `/home/spike/.bun/install/cache/.bunx-1000/@williacj/rigger@latest`, holding 0.1.0 (entry 0026). Bun's documentation
  says `bunx my-cli` checks for newer versions once a day. Whether that replaces the files under the same path was not
  measured.
- **pnpm's entry path holds a time stamp.** A rerun after the entry expires writes a new `<stamp>` directory and moves
  `<hash>/pkg` to it, leaving the old one until a prune (entry 0028). Node ran the module through `<stamp>`, never through
  `pkg` (entry 0012).

## Hosts and versions

One table, one row per cell run. Every run used the same image, imported as each distribution's root file system:
`debian:trixie-slim`, index digest `sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0`, linux/amd64
manifest `sha256:ab3b3c8c5159eebfca4376430132d53c4d425f869c765ecbe47177a030da575d`, single layer
`sha256:40748add9f4f6f944f334cbfc286590d6e93f60fb06f6ee7ffa1b894080ad861`. The digests are in
`docs/spikes/one-off-runner-layouts/laptop-commands.txt` item 2, and the layer's hash on W is in entries 0002 and 0034.

| Cell run | Distribution | Image | Operating system | Kernel | Architecture | Runner | Node | @williacj/rigger resolved |
|---|---|---|---|---|---|---|---|---|
| PW, entry 0012 | first | `debian:trixie-slim` at the digests above | Debian GNU/Linux 13 (trixie), 13.8, glibc 2.41 (entry 0030) | `6.18.58.1-microsoft-standard-WSL2`; WSL 3.0.5.0, Windows 10.0.26300.10251 (entries 0030, 0032) | x86_64 (entry 0030) | pnpm 12.28.0 (entry 0030) | v24.24.0 (entry 0030) | 0.1.0 (entry 0012) |
| BW, entry 0017 | first | the same | the same | the same | the same | Bun 1.4.5+a7733435c (entry 0030) | v24.24.0 (entry 0030) | 0.1.0 (entry 0017) |
| YW, entry 0042 | second | the same layer, hashed on W in entry 0034 | unmeasured: `/etc/os-release` was not read on the second distribution | unmeasured: no `uname` ran on the second distribution | unmeasured: no `uname` ran on the second distribution | Yarn 4.19.0 (entries 0040, 0042) | v24.24.0 (entries 0039, 0042) | 0.1.0 (entry 0042) |

The second distribution's operating system, kernel and architecture were not captured, for one reason: none of
its scripts (entries 0033 to 0056) printed them. It was unregistered in entry 0056 before the gap was found, and the
owner chose to fix the report with no new measurement. They are stated as unmeasured, not as equal to the first's.

The second runs, with @williacj/rigger@0.0.0-stage, are survival probes, not cell runs. Their versions are under
"Whether row (c)'s real path survives".

## W's `/etc/wsl.conf` and its effect

Each distribution was imported, this file was written, and the distribution was terminated before any capture (entries
0002 to 0004 for the first, 0034 to 0036 for the second):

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

**The second distribution, which YW 0042 rests on.** After that restart and before any other capture (entry 0038):

- **No Windows drive mounted.** No `drvfs` mount, no 9p, drvfs or virtiofs mount whose source is a drive letter, and
  `/mnt/c` is not a mount point.
- **`PATH`: no entry under `/mnt/`, and no Windows launcher found.** `PATH` is
  `/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/usr/games:/usr/local/games:<private p9>`. No entry is
  under `/mnt/`, and `command -v cmd.exe wsl.exe powershell.exe` finds none. These two controls check one mount prefix
  and three executable names; they do not decide what kind of directory the last entry is. Whether `PATH` holds no
  Windows directory is therefore unmeasured in the public record, because that last entry is p9, which the owner ruled
  private ([1683#7605337726](https://github.com/williacj/rigger/issues/1683#issuecomment-7605337726)).
- **Interop off, by a control that discriminates.** Entry 0037 copied the Windows host's cmd.exe into
  `/home/spike/interop-control/` through the standard input of wsl.exe. Its stderr discarded, `./interop-control/cmd.exe /c exit 7` gave:

  | Interop in `/etc/wsl.conf` | Exit status | Duration | Entry |
  |---|---|---|---|
  | off, before any other capture | 1 | 10 s | 0038 |
  | on, after a restart (the control) | 7 | 0 s | 0049 to 0051 |
  | off again, after a restart | 1 | 10 s | 0052 to 0054 |

  Exit 7 is the program's own, so with interop on the same file ran as a Windows process. With interop off it did not.
- **Host name.** `hostname` prints `spike-host`. The user is `spike`, with home `/home/spike`.

**The first distribution, which PW 0012 and BW 0017 rest on.** After its restart and before the first cell (entries
0005 to 0007):

- **No Windows drive mounted.** No `drvfs` mount, no 9p, drvfs or virtiofs mount whose source is a drive letter, and
  `/mnt/c` is an empty directory that is not a mount point.
- **`PATH`: no entry under `/mnt/`, and no Windows launcher found.** The same `PATH`, no entry under `/mnt/`, and
  `command -v cmd.exe wsl.exe powershell.exe` finds none (entry 0005). As on the second distribution, whether `PATH`
  holds no Windows directory is unmeasured in the public record, because its last entry is the private p9.
- **Interop: unmeasured beyond its `/etc/wsl.conf`** (entry 0003), which sets `[interop] enabled=false`. The check
  there ran a four-byte file beginning `MZ`, which fails whether or not interop is on, so it does not show the state. A
  discriminating check was not run, because the need for a real Windows program as a control was found only after
  this distribution had been unregistered in entry 0031.
- **Host name.** `hostname` prints `spike-host` (entry 0005).

## How each runner was installed and run

Each cell ran as user `spike` in `bash -s`, which first prepends `$HOME/.bun/bin` to `PATH`, because Bun's installer
writes that line to `~/.bashrc`, which a non-interactive shell does not read. Each run set
`NODE_OPTIONS=--require /home/spike/probe/argv-probe.cjs`. That probe records every Node process's `process.argv[1]`.
For the one whose `argv[1]` names `rigger`, it records `command -v rigger` in that process's own environment, for row
(b). From entry 0014 on, it also runs `/home/spike/probe/describe.sh` on rows (b) and (c) from a separate shell while the
process runs. Both scripts are quoted in full in entries 0011 and 0014, and installed again in entry 0041.

| Cell run | Install command | `command -v <runner>` in the shell that starts the run | Exact command | Exit |
|---|---|---|---|---|
| PW, 0012 | as root: `npm install -g pnpm@12` (entry 0009) | `/usr/local/bin/pnpm` | `pnpm dlx @williacj/rigger --version` | 1 |
| YW, 0042 | as root: `corepack enable yarn` (entry 0039); as `spike`: `COREPACK_ENABLE_DOWNLOAD_PROMPT=0 corepack install -g yarn@4` (entry 0040) | `/usr/local/bin/yarn` | `yarn dlx @williacj/rigger --version` | 1 |
| BW, 0017 | as `spike`: `curl -fsSL https://bun.sh/install \| bash` (entry 0010) | `/home/spike/.bun/bin/bunx` | `bunx @williacj/rigger --version` | 1 |

Each exit 1 is Rigger's own: every run printed `rigger --version: no such verb` and its usage, so each runner fetched
and ran Rigger's CLI module. The exploratory YW runs 0013 and 0015 ran the same command on the first distribution,
after the installs in entries 0009 and 0010, and each also exited 1 that way.

## Variables that move each runner's cache

The measured versions were each runner's latest published version when the documentation was read
(`docs/spikes/one-off-runner-layouts/laptop-commands.txt` item 5). This section and "Evictions the documentation names"
read only the pages #1700 lists under "Documentation pages", each at its pinned ref
(`docs/spikes/one-off-runner-layouts/laptop-commands.txt` item 6). For Yarn's two source files, only the command's
usage and option text is read.

- **pnpm.** pnpm/pnpm.io at commit `27a5c5cf`, its `docs/` directory: the 12.x line, not a page for 12.28.0 alone.
- **Yarn.** yarnpkg/berry at commit `62edcb0e`, which the tag for @yarnpkg/cli 4.19.0 points to: the settings schema,
  and the usage text of `yarn dlx` and `yarn cache clean`.
- **Bun.** oven-sh/bun at tag `bun-v1.4.5`, the revision the measured binary printed.

The last column says, for the cell run, which forms of the control its capture shows unset, and which are unmeasured
and why. A form is unmeasured for that cell where the cell's loop did not print it, because the loop's output is the
same whether such a variable is set or unset, or where the control lives only in a configuration file, because no
capture read one. No command in the transcript writes a bunfig.toml, .yarnrc.yml, .npmrc, .env, pnpm-workspace.yaml or
pnpm config.yaml file, but that does not show none existed.

**pnpm**, cell run PW 0012. The environment form comes from
<https://github.com/pnpm/pnpm.io/blob/27a5c5cf4697005459240ea80c4908f09d706c60/docs/configuring.md>: "Environment
variables whose names start with `pnpm_config_` (or `PNPM_CONFIG_`) are loaded into configuration", and "pnpm does not
read `npm_config_*` environment variables". Each setting below therefore has a variable in either case, such as
`pnpm_config_cache_dir`.

| Setting or variable, as the page names it | What it places | Page | State in the cell run |
|---|---|---|---|
| `cacheDir`: "If the **$XDG_CACHE_HOME** env variable is set, then **$XDG_CACHE_HOME/pnpm**"; "On Linux: **~/.cache/pnpm**" | "The location of the cache (package metadata, dlx cache, and some install verification results)". Row (c) lies under it | <https://github.com/pnpm/pnpm.io/blob/27a5c5cf4697005459240ea80c4908f09d706c60/docs/settings/other.md> | Shown unset in PW 0012 for `XDG_CACHE_HOME`, `PNPM_CONFIG_CACHE_DIR` and `pnpm_config_cache_dir`. Set in a config file: unmeasured for PW 0012, because no capture read a config file |
| `storeDir`: "If the **$PNPM_HOME** env variable is set, then **$PNPM_HOME/store**"; "If the **$XDG_DATA_HOME** env variable is set, then **$XDG_DATA_HOME/pnpm/store**"; "On Linux: **~/.local/share/pnpm/store**" | "The location where all the packages are saved on the disk" | <https://github.com/pnpm/pnpm.io/blob/27a5c5cf4697005459240ea80c4908f09d706c60/docs/settings/store.md> | Shown unset in PW 0012 for `PNPM_HOME`, `XDG_DATA_HOME`, `PNPM_CONFIG_STORE_DIR` and `pnpm_config_store_dir`. Set in a config file: unmeasured for PW 0012, because no capture read a config file |
| The global config.yaml: "If **$PNPM_CONFIG_HOME** is non-empty, then **$PNPM_CONFIG_HOME/config.yaml**"; "Otherwise, if the **$XDG_CONFIG_HOME** env variable is set, then **$XDG_CONFIG_HOME/pnpm/config.yaml**". Settings such as "`storeDir`, `cacheDir`" "may be set there" | Which file can set `cacheDir` and `storeDir` | <https://github.com/pnpm/pnpm.io/blob/27a5c5cf4697005459240ea80c4908f09d706c60/docs/configuring.md> | Unmeasured for PW 0012: `PNPM_CONFIG_HOME` and `XDG_CONFIG_HOME`, because the cell's loop did not print them; the file itself, because no capture read it |
| `modulesDir`, default **node_modules**, and `virtualStoreDir`, default **node_modules/.pnpm**: "The directory with links to the store" | Where a project's packages sit, so where they sit inside each dlx entry. Row (c)'s path in PW 0012 contains node_modules/.pnpm/, both defaults | <https://github.com/pnpm/pnpm.io/blob/27a5c5cf4697005459240ea80c4908f09d706c60/docs/settings/node-modules.md> | Unmeasured for PW 0012: the environment forms, in either case, because the cell's loop did not print them; a config-file setting, because no capture read one |
| `virtualStoreType`, `enableGlobalVirtualStore` and `globalVirtualStoreDir`, the global virtual store. The page says "`pnpm dlx` does not" use it: "each entry of the dlx cache keeps its own virtual store" | A store shared by every project | <https://github.com/pnpm/pnpm.io/blob/27a5c5cf4697005459240ea80c4908f09d706c60/docs/settings/node-modules.md> | Shown unset in PW 0012 for `PNPM_CONFIG_VIRTUAL_STORE_TYPE` only. Unmeasured for PW 0012: `pnpm_config_virtual_store_type` and the forms of the other two, because the cell's loop did not print them; a config-file setting, because no capture read one |

The pnpm page settings/other.md also lists `globalDir`, `globalBinDir` and `stateDir`. They place global installs and pnpm's state, not the
cache, so they are not counted. On the second distribution, which ran no pnpm cell, three commands ran with the home
directory, `/home/spike`, as the working directory: `pnpm config get cache-dir` and `pnpm config get store-dir` each
printed `undefined`, and `pnpm store path` printed `/home/spike/.local/share/pnpm/store/v11` (entry 0048). No capture
read a config file. These are the values pnpm reported for that working directory only. They are not evidence that no
config file set the paths: the config-file state, including a project's own pnpm-workspace.yaml, is unmeasured on both
distributions.

**Yarn**, cell run YW 0042. The environment form comes from the schema's opening description: "most settings can also
be defined through environment variables (at least for the simpler ones; arrays and objects aren't supported yet). To
do this, just prefix the names and write them in snake case: `YARN_CACHE_FOLDER` will set the cache folder". The same
opening says .yarnrc.yml files are found "in the parent directories". Every row's page is
<https://github.com/yarnpkg/berry/blob/62edcb0e2f62c93b7b2ec2ef6a79edeaf2e06b3c/packages/docusaurus/static/configuration/yarnrc.json>,
except the last.

| Setting or variable, as the page names it | What it places | State in the cell run |
|---|---|---|
| `cacheFolder`, default `./.yarn/cache`: "Path where the downloaded packages are stored on your system" | The local cache, relative to the project | Shown unset in YW 0042 for `YARN_CACHE_FOLDER`. Set in a .yarnrc.yml: unmeasured for YW 0042, because no capture read one |
| `enableGlobalCache`, default true: "Yarn will store the cache files into a folder located within `globalFolder` instead of respecting `cacheFolder`" | Whether the cache is the local one or the global one | Shown unset in YW 0042 for `YARN_ENABLE_GLOBAL_CACHE`. Set in a .yarnrc.yml: unmeasured for YW 0042, because no capture read one |
| `globalFolder`, no default stated: "Various files we be stored there: global cache, metadata cache, ..." | The global cache, inside it | Shown unset in YW 0042 for `YARN_GLOBAL_FOLDER`. Set in a .yarnrc.yml: unmeasured for YW 0042, because no capture read one |
| `enableMirror`, default true: "Define whether to mirror local cache entries into the global cache or not"; "This is only useful if `enableGlobalCache` is explicitly set to `false`, as otherwise the cache entries are persisted to the global cache no matter what" | Whether a project with a local cache also writes each entry into the global cache, the mirror | Unmeasured for YW 0042: `YARN_ENABLE_MIRROR`, because the cell's loop did not print it, so the output cannot tell it set from unset; a .yarnrc.yml setting, because no capture read one |
| `yarn dlx`: "This command will install a package within a temporary environment". It names no setting or location. Page: <https://github.com/yarnpkg/berry/blob/62edcb0e2f62c93b7b2ec2ef6a79edeaf2e06b3c/packages/plugin-dlx/sources/commands/dlx.ts> | The temporary project | Not a control. Run 0042 put it under `/tmp` with `TMPDIR` unset |

**Where Yarn's local cache and mirror live.** By the schema, a project's local cache is `cacheFolder`, `./.yarn/cache`
inside the project, and the global cache, the mirror, is inside `globalFolder`. With `enableGlobalCache` true a project
uses the global cache instead of a local one; with it false and `enableMirror` true, it uses its local cache and
mirrors each entry into the global one. Measured: run 0042's row (c) zip was at
`/tmp/xfs-d70b4f2b/dlx-3205/.yarn/cache/`, which is `./.yarn/cache` inside the temporary project, so the `dlx` project
used a local cache (entry 0042). Why it did was not captured: the temporary project's settings were not read. In
`/home/spike` on the second distribution, `yarn config get` printed `cacheFolder` `/home/spike/.yarn/berry/cache`,
`globalFolder` `/home/spike/.yarn/berry` and `enableGlobalCache` `true` (entry 0048), so the global cache there is
`/home/spike/.yarn/berry/cache`. Exploratory: after the first distribution's runs 0013 and 0015, that folder held a zip
of the package under another name suffix (entry 0016). That it got there as the mirror is a reading of the schema, not
a measurement. The global cache was not checked after run 0042.

**Bun**, cell run BW 0017.

| Setting or variable, as the page names it | What it places | Page | State in the cell run |
|---|---|---|---|
| `BUN_INSTALL_CACHE_DIR`: "a global cache at `~/.bun/install/cache`, or the path set by the `BUN_INSTALL_CACHE_DIR` environment variable" | The global cache, which "`bunx` stores installed packages in" (bunx.mdx). Row (c) lies under it | <https://github.com/oven-sh/bun/blob/bun-v1.4.5/docs/pm/global-cache.mdx>, <https://github.com/oven-sh/bun/blob/bun-v1.4.5/docs/pm/bunx.mdx> | Shown unset in BW 0017 |
| bunfig.toml `[install.cache]` `dir`: "the directory to use for the cache" | The global cache | <https://github.com/oven-sh/bun/blob/bun-v1.4.5/docs/pm/global-cache.mdx> | Unmeasured for BW 0017: a file setting, and no capture read a bunfig.toml |
| bunfig.toml `[install.cache]` `disable`: "when true, don't use the global cache or cached registry metadata (same as `cache = false`). Bun extracts packages to node_modules/.cache instead" | Where packages are extracted when the global cache is off | <https://github.com/oven-sh/bun/blob/bun-v1.4.5/docs/pm/global-cache.mdx> | Unmeasured for BW 0017: a file setting, and no capture read a bunfig.toml. Row (c) in BW 0017 lay under the global cache, not under a node_modules/.cache |
| `BUN_INSTALL` and `--cache-dir`: "`rm` and `prune` take the cache directory from `$BUN_INSTALL_CACHE_DIR`, `--cache-dir` or `$BUN_INSTALL`" | The cache directory `bun pm cache rm` and `prune` act on | <https://github.com/oven-sh/bun/blob/bun-v1.4.5/docs/pm/cli/pm.mdx> | Shown unset in BW 0017 for `BUN_INSTALL`. `--cache-dir` is not in BW 0017's command |
| A directory "named in bunfig.toml, .npmrc or .env", which the same sentence says `rm` and `prune` ignore. The page names no key for .npmrc or .env | A cache directory named in a project's files | <https://github.com/oven-sh/bun/blob/bun-v1.4.5/docs/pm/cli/pm.mdx> | Unmeasured for BW 0017: file settings, and no capture read a bunfig.toml, .npmrc or .env |

Each cell run's command, per runner, is the cell script's line, quoted from entries 0012, 0042 and 0017:

```
$ for v in PNPM_HOME PNPM_CONFIG_CACHE_DIR pnpm_config_cache_dir PNPM_CONFIG_STORE_DIR pnpm_config_store_dir PNPM_CONFIG_DLX_CACHE_MAX_AGE pnpm_config_dlx_cache_max_age PNPM_CONFIG_VIRTUAL_STORE_TYPE HOME XDG_CACHE_HOME XDG_DATA_HOME TMPDIR; do if [ "${!v+x}" ]; then echo "$v=${!v}"; else echo "$v unset"; fi; done
$ for v in YARN_CACHE_FOLDER YARN_GLOBAL_FOLDER YARN_ENABLE_GLOBAL_CACHE COREPACK_HOME HOME XDG_CACHE_HOME XDG_DATA_HOME TMPDIR; do if [ "${!v+x}" ]; then echo "$v=${!v}"; else echo "$v unset"; fi; done
$ for v in BUN_INSTALL_CACHE_DIR BUN_INSTALL HOME XDG_CACHE_HOME XDG_DATA_HOME TMPDIR; do if [ "${!v+x}" ]; then echo "$v=${!v}"; else echo "$v unset"; fi; done
```

Besides the relocating variables above and the four the card names, the loops print these, each named here with why it
was printed:

| Variable | Runner | Why it was printed |
|---|---|---|
| `PNPM_CONFIG_DLX_CACHE_MAX_AGE`, `pnpm_config_dlx_cache_max_age` | pnpm | The environment form of `dlxCacheMaxAge`, which sets when a dlx entry expires rather than where it lives. Printed because an expired entry is reinstalled at a new path, which changes row (c)'s path |
| `COREPACK_HOME` | Yarn | Moves Corepack's copy of Yarn, not Yarn's cache. Printed because row (a), `/usr/local/bin/yarn`, is Corepack's launcher, which runs Yarn from there |

No loop prints the whole environment.

| Cell run | Output, exactly |
|---|---|
| PW 0012, PW second run 0023 | `PNPM_HOME unset`, `PNPM_CONFIG_CACHE_DIR unset`, `pnpm_config_cache_dir unset`, `PNPM_CONFIG_STORE_DIR unset`, `pnpm_config_store_dir unset`, `PNPM_CONFIG_DLX_CACHE_MAX_AGE unset`, `pnpm_config_dlx_cache_max_age unset`, `PNPM_CONFIG_VIRTUAL_STORE_TYPE unset`, `HOME=/home/spike`, `XDG_CACHE_HOME unset`, `XDG_DATA_HOME unset`, `TMPDIR unset`, one line each |
| YW 0042 (and the exploratory 0013, 0015 and second run 0024) | `YARN_CACHE_FOLDER unset`, `YARN_GLOBAL_FOLDER unset`, `YARN_ENABLE_GLOBAL_CACHE unset`, `COREPACK_HOME unset`, `HOME=/home/spike`, `XDG_CACHE_HOME unset`, `XDG_DATA_HOME unset`, `TMPDIR unset`, one line each |
| BW 0017, BW second run 0025 | `BUN_INSTALL_CACHE_DIR unset`, `BUN_INSTALL unset`, `HOME=/home/spike`, `XDG_CACHE_HOME unset`, `XDG_DATA_HOME unset`, `TMPDIR unset`, one line each |

## The path tables

One table per cell, from the run the cell rests on. The exploratory YW runs 0013 and 0015 have none. The second runs
ran no Rigger CLI (see "Whether row (c)'s real path survives"), so rows (b) and (c) are "none" for them (entries 0023
to 0025, 0046). The order is the first row of
`R-SCHED-122` whose condition the real path meets. Where no real path resolved, the table says why and gives no order.

### PW, `pnpm dlx`, entry 0012

`<D>` is `/home/spike/.cache/pnpm/dlx/880f8e009277fd1b1322f6e7205ce19c/mxi32w18-12`. Row (a) was read in the shell
that starts the run, before the run. The paths of rows (b) and (c) were recorded by the probe inside Rigger's process
while it ran (`rowB`, `argv1` and `argv1_real`). Their real paths, kinds and candidates were read after the runner
exited, from paths that still existed. Entry 0012's probe had no in-run describer, so nothing of rows (b) and (c) was
read by a separate shell while Rigger ran.

| Row | Path | Real path | Kind | Order | Candidate; its `package.json` `name` |
|---|---|---|---|---|---|
| (a) | `/usr/local/bin/pnpm` | `/usr/local/lib/node_modules/pnpm/pnpm` | symbolic link to a regular file, an ELF executable of 62519560 bytes | 8 | none |
| (b) | `<D>/node_modules/.bin/rigger` | the same | shim script, `#!/bin/sh`, 4734 bytes | 8 | none |
| (c) | `<D>/node_modules/.pnpm/@williacj+rigger@0.1.0/node_modules/@williacj/rigger/src/cli/rigger.mjs` | the same | regular file, `#!/usr/bin/env node`, 2 links | 7 | `<D>/node_modules/.pnpm/@williacj+rigger@0.1.0/node_modules/@williacj/rigger`; parses to `"@williacj/rigger"` |

### YW, `yarn dlx`, entry 0042

Row (a) was read before the run. Rows (b) and (c), and row (c)'s zip, were read by a separate shell while Rigger ran
(the `during` fields), and again after it exited.

| Row | Path | Real path | Kind | Order | Candidate; its `package.json` `name` |
|---|---|---|---|---|---|
| (a) | `/usr/local/bin/yarn` | `/usr/local/lib/node_modules/corepack/dist/yarn.js` | symbolic link to a shim script, 186 bytes | 8 | none |
| (b) | `/tmp/xfs-70d421c0/rigger` | the same, read while Rigger ran; after exit `readlink -e` exits 1 | shim script, `#!/bin/sh`, 185 bytes | 8 | none |
| (c) | `/tmp/xfs-d70b4f2b/dlx-3205/.yarn/cache/@williacj-rigger-npm-0.1.0-5de03c91ae-2daa7710a9.zip/node_modules/@williacj/rigger/src/cli/rigger.mjs` | did not resolve: `readlink -e` exits 1 while Rigger ran; the zip component is a regular file of 1226039 bytes, beginning `PK` | a file inside a zip archive | — | — |

For entry 0042, row (c) names no resolved real path. `R-SCHED-122` row 2, "its real path cannot be
resolved", is the row such a path meets where it is resolved outside Yarn's patch.

### BW, `bunx`, entry 0017

`<B>` is `/home/spike/.bun/install/cache/.bunx-1000/@williacj/rigger@latest/node_modules`. Row (a) was read in the
shell that starts the run, before the run. Rows (b) and (c) were read by a separate shell while Rigger ran (the
`during` fields), and again after the runner exited, with the same result.

| Row | Path | Real path | Kind | Order | Candidate; its `package.json` `name` |
|---|---|---|---|---|---|
| (a) | `/home/spike/.bun/bin/bunx` | `/home/spike/.bun/bin/bun` | symbolic link to a regular file, an ELF executable of 107394952 bytes | 8 | none |
| (b) | `<B>/.bin/rigger` | `<B>/@williacj/rigger/src/cli/rigger.mjs` | symbolic link to a regular file, `#!/usr/bin/env node` | 7 | `<B>/@williacj/rigger`; parses to `"@williacj/rigger"` |
| (c) | `<B>/.bin/rigger` | `<B>/@williacj/rigger/src/cli/rigger.mjs` | symbolic link to a regular file | 7 | `<B>/@williacj/rigger`; parses to `"@williacj/rigger"` |

Bun ran the module with Node, `execPath` `/usr/local/bin/node`, as its shebang asks.

## Whether row (c)'s real path survives

**Restart.** `wsl.exe --terminate rigger-spike-1683` exits 0, and the next command starts a new distribution.

- On the first distribution, the shell's pid fell from 24 to 8 across the terminate (entries 0020 to 0022).
- On the second, a marker the spike wrote under `/run`, a tmpfs, existed before the terminate and not after (entries
  0039, 0043 and 0045).

**Second run.** The second run is the same runner with @williacj/rigger@0.0.0-stage as its package. Each runner resolved
and installed 0.0.0-stage, then refused to run it, because that version declares no `bin`. All exited 1:

| Runner | Refusal | Entries |
|---|---|---|
| pnpm | `ERR_PNPM_DLX_NO_BIN` | 0023 |
| Yarn | `Binary not found (rigger)` | 0046, after YW 0042; also 0024 on the first distribution, after the exploratory runs |
| Bun | `could not determine executable to run for package @williacj/rigger` | 0025 |

For Yarn, `test -e` is false for any path inside a zip, so row (c) is checked by its zip and its directory, each by the
path recorded during the run.

| Cell run | Immediately after exit | After the restart | After the second run (0.0.0-stage) |
|---|---|---|---|
| PW, 0012 | exists (entry 0012) | exists (entries 0019, 0022) | exists (entry 0026) |
| YW, 0042 | zip `/tmp/xfs-d70b4f2b/dlx-3205/.yarn/cache/@williacj-rigger-npm-0.1.0-5de03c91ae-2daa7710a9.zip` absent, directory `/tmp/xfs-d70b4f2b` absent, no `/tmp/xfs-*` left (entry 0043) | the same, all absent (entry 0045) | the same, all absent (entry 0046) |
| BW, 0017 | exists (entry 0017) | exists (entries 0019, 0022) | exists (entry 0026) |

Row (b)'s shim for YW 0042, `/tmp/xfs-70d421c0/rigger`, and its directory were absent at the same three points
(entries 0043, 0045 and 0046). Exploratory: after the first distribution's YW runs, Yarn's global cache held a copy
of the package, `/home/spike/.yarn/berry/cache/@williacj-rigger-npm-0.1.0-5de03c91ae-10c0.zip` (entries 0016, 0019 and
0026). The Rigger CLI those runs executed was not under it: its recorded `argv[1]` lay in each run's temporary zip under
`/tmp/xfs-*` (entries 0013 and 0015). Nothing here shows whether any other process used the global copy. That path was
not checked after run 0042.

## Evictions the documentation names

Each eviction or replacement the pages under #1700's "Documentation pages" name, for any cache entry a `dlx` or `bunx`
run can leave.

| Runner | Eviction or replacement, as the page names it | Page | Measured |
|---|---|---|---|
| pnpm | `dlxCacheMaxAge`, "Default: **1440** (1 day in minutes)": "The time in minutes after which dlx cache expires" | <https://github.com/pnpm/pnpm.io/blob/27a5c5cf4697005459240ea80c4908f09d706c60/docs/settings/node-modules.md> | Measured as a replacement with `pnpm_config_dlx_cache_max_age=0 pnpm dlx @williacj/rigger --version` (entry 0028). The rerun wrote a new `mxi3556e-9l` directory and moved `pkg` to it. The first run's row (c) still existed. The passive expiry at the default 1440 minutes is unmeasured |
| pnpm | `pnpm store prune`: "Before pruning the store, pnpm deletes the expired entries of the `pnx` cache" | <https://github.com/pnpm/pnpm.io/blob/27a5c5cf4697005459240ea80c4908f09d706c60/docs/cli/store.md> | Measured with `pnpm_config_dlx_cache_max_age=0 pnpm store prune` (entry 0028). The hash directory and the first run's row (c) were removed, leaving `~/.cache/pnpm/dlx` empty. The flag form is not accepted: `pnpm dlx --dlx-cache-max-age=0` prints `error: unexpected argument '--dlx-cache-max-age' found` and exits 2, and so does `pnpm store prune --dlx-cache-max-age=0` (entry 0047; entry 0027 is the earlier attempt whose dlx output was discarded) |
| pnpm | `pnpm cache delete`: "Deletes metadata cache for the specified packages". The page names no dlx entry | <https://github.com/pnpm/pnpm.io/blob/27a5c5cf4697005459240ea80c4908f09d706c60/docs/cli/cache-delete.md>, with `pnpm cache`, which "Manages the registry metadata cache": <https://github.com/pnpm/pnpm.io/blob/27a5c5cf4697005459240ea80c4908f09d706c60/docs/cli/cache.md> | unmeasured |
| pnpm | `pnpm cache prune`: "Deletes the registry metadata cache directories that this version of pnpm can no longer read". The page names no dlx entry | <https://github.com/pnpm/pnpm.io/blob/27a5c5cf4697005459240ea80c4908f09d706c60/docs/cli/cache-prune.md> | unmeasured |
| Yarn | `yarn dlx`: "This command will install a package within a temporary environment". The usage text names no eviction; the removal at exit is measured | <https://github.com/yarnpkg/berry/blob/62edcb0e2f62c93b7b2ec2ef6a79edeaf2e06b3c/packages/plugin-dlx/sources/commands/dlx.ts> | Measured: run 0042's zip and temporary directory were absent after exit, after a restart and after a second run (entries 0043, 0045 and 0046) |
| Yarn | `yarn cache clean`: "This command will remove all the files from the cache"; `--mirror`: "Remove the global cache files instead of the local cache files"; `--all`: "Remove both the global cache files and the local cache files of the current project". The measured binary's help says the same (entry 0055) | <https://github.com/yarnpkg/berry/blob/62edcb0e2f62c93b7b2ec2ef6a79edeaf2e06b3c/packages/plugin-essentials/sources/commands/cache/clean.ts> | Exploratory, on the first distribution: `yarn cache clean --mirror`, run in `/home/spike` outside any project, exited 0 and left the global zip (entry 0029). Without a flag, and with `--all`, unmeasured. No form was needed for run 0042's zip, which was gone at exit (entry 0043) |
| Yarn | `checksumBehavior: reset`, for "when it detects that a cache entry has a different checksum than expected": "the cache entry will be purged and fetched anew". The default is `throw` | <https://github.com/yarnpkg/berry/blob/62edcb0e2f62c93b7b2ec2ef6a79edeaf2e06b3c/packages/docusaurus/static/configuration/yarnrc.json> | unmeasured. Its condition here is a project that sets `reset` and shares the global cache holding a copy a `dlx` run left, such as `/home/spike/.yarn/berry/cache`; such a project's install could purge and refetch that copy. Run 0042's own zip, in the temporary project's local cache, was gone at exit |
| Yarn | `cacheMigrationMode`, default `always`, for "when it detects that a cache entry is outdated", where "Whether or not a cache entry is outdated depends on whether it has been built and checksumed by an earlier release of Yarn, or under a different compression settings". The pinned values are `required-only`, `match-spec` and `always`. `always`: "it'll always regenerate the cache files so they use the current cache version". `match-spec`: "it'll also rebuild the file if the compression level has changed" | <https://github.com/yarnpkg/berry/blob/62edcb0e2f62c93b7b2ec2ef6a79edeaf2e06b3c/packages/docusaurus/static/configuration/yarnrc.json> | unmeasured, all three modes. Each applies to a project that shares the global cache holding a copy a `dlx` run left, such as `/home/spike/.yarn/berry/cache`. Under `always`, its condition is a copy built by an earlier Yarn release. Under `match-spec`, it is also a copy built under another compression level |
| Yarn | `cacheMigrationMode: required-only`: "it'll keep using the file as-is, unless the version that generated it was decidedly too old" | <https://github.com/yarnpkg/berry/blob/62edcb0e2f62c93b7b2ec2ef6a79edeaf2e06b3c/packages/docusaurus/static/configuration/yarnrc.json> | unmeasured. Its condition is a project that sets `required-only`, shares that global cache, and finds there a copy a `dlx` run left whose generating Yarn version is too old for the project's Yarn; that copy is regenerated. The page does not say how old is too old |
| Bun | `bun pm cache rm`: "This deletes everything in the cache directory" | <https://github.com/oven-sh/bun/blob/bun-v1.4.5/docs/pm/cli/pm.mdx> | Measured (entry 0029). It printed `Cleared 1 cached 'bunx' packages`, and the first run's row (c) no longer existed |
| Bun | `bun pm cache prune`: "To remove only the packages that are older than 30 days"; `--max-age 7` for "older than 7 days". "The age of a package is the time since Bun downloaded it", or, "Where the file system records access times", "the time since an install last linked the package from the cache" | <https://github.com/oven-sh/bun/blob/bun-v1.4.5/docs/pm/cli/pm.mdx> | unmeasured |
| Bun | "`bunx my-cli` asks the registry for newer versions of the package and of its dependencies once a day"; "`bunx my-cli@latest` asks on every run" | <https://github.com/oven-sh/bun/blob/bun-v1.4.5/docs/pm/bunx.mdx> | unmeasured. BW 0017 ran `bunx @williacj/rigger`, with no version |

## What would reverse each answer

A reversal names a `R-SCHED-122` row the real path would meet instead, or the file's state at a survival point.

| Cell | Order of row (c)'s real path | Whether it survives |
|---|---|---|
| PW | A transcript of this cell where row (c)'s real path meets an earlier row: it does not resolve (row 2), or its candidate's `package.json` cannot be read or parsed (row 3), or parses to `null` (row 4), or the candidate's path has an `_npx` segment (row 5), or its `name` is not exactly `"@williacj/rigger"` (row 6). Or one where the real path has no candidate, which meets row 8 | A transcript showing row (c)'s real path absent immediately after exit, after a restart, or after another version's run, with no `pnpm store prune` run and no expired entry |
| YW | A transcript where row (c)'s real path resolves outside Yarn's process, through `readlink -e` or Node without Yarn's patch. Its order is then read from its candidate as for PW | A transcript showing, after `yarn dlx` exits, the zip at row (c)'s recorded path present and listing the member node_modules/@williacj/rigger/src/cli/rigger.mjs, or that file present on disk at any path the run recorded |
| BW | The same transcripts as PW, for row (c)'s real path under `.bunx-<uid>` | A transcript showing row (c)'s real path absent after exit, a restart or another version's run, with no `bun pm cache rm` |

## Why W is the only host

The card first had a second host, L, a Linux container. The search for a runtime asked each host only whether named
commands resolve (`docs/spikes/one-off-runner-layouts/laptop-commands.txt` item 1):

| Host | Commands asked about | Answer |
|---|---|---|
| the owner's laptop | `docker`, `podman`, `colima`, `limactl`, `orb`, `nerdctl`, `container`; and whether its applications folder holds Docker, OrbStack, Podman, Rancher or UTM | no to each |
| a second Mac | `docker`, `podman`, `colima`, `limactl`, `orb`, `nerdctl`, `container` | no to each |
| the Windows host | `docker`, `podman`, `wsl` | `docker` and `podman` no, `wsl` yes |

The search shows only that those names did not resolve. It does not show that no other runtime was installed. The
intended actions, this outcome among them, were posted before any action:
[1683#7601389943](https://github.com/williacj/rigger/issues/1683#issuecomment-7601389943).

L was dropped by the owner's ruling, not by the search. The owner ruled that W stands for Linux on this card and that
no runtime is to be installed, dropping L's cells, as #1700's "Where it runs" records:
[1683#7602668195](https://github.com/williacj/rigger/issues/1683#issuecomment-7602668195). The card's author revised the
acceptance to match: [1683#7602682124](https://github.com/williacj/rigger/issues/1683#issuecomment-7602682124).

## Unmeasured

Each scope edge of the card, and each case above left open:

- Linux on a kernel other than WSL2's;
- another major version of a runner: pnpm other than 12, Yarn other than 4, Bun other than 1;
- a runner installed another way than the table under "How each runner was installed and run" states;
- a runner configured to move its cache;
- another Linux distribution or C library than Debian 13 with glibc 2.41;
- another architecture than x86_64;
- on W, a runner resolving to a Windows executable under interop;
- npm's `npx`;
- a host a person has used;
- the second distribution's operating system, kernel and architecture: not printed there, and it was unregistered
  before the gap was found;
- on either distribution, whether `PATH`'s last entry is a Windows directory: that entry is p9, ruled private;
- the first distribution's interop state, beyond its `/etc/wsl.conf`: its only check was not discriminating, and it was
  unregistered before that was found;
- any cell result from the exploratory YW runs 0013 and 0015;
- Yarn's global cache after run 0042, and why run 0042's `dlx` project used a local cache;
- each relocating control above marked unmeasured for its cell, including `YARN_ENABLE_MIRROR` for YW 0042 and pnpm's config-location selectors for PW 0012, and every configuration-file state;
- the evictions marked unmeasured above.

## Privacy

The card adopts `docs/host-bootstrap.md`, "Spikes on a personal machine".

**Private items (rule 8).**

| Id | Acceptance items it supports |
|---|---|
| p1 | none |
| p2 | none |
| p3 | none |
| p4 | none |
| p5 | none |
| p6 | none |
| p7 | none |
| p8 | none |
| p9 | 10 |

**Rule 2 was breached.** Each of p1 to p9 was captured into the archive unfiltered, and replaced in the committed
transcript only afterwards. Rule 2 requires the filter to run inside the command, before anything reaches a file, the
terminal or the agent's context. p2 and p4 to p6 were also published in the pushed head `d7dfa952`. The owner ruled them
harmless as published: [1692#7604486072](https://github.com/williacj/rigger/pull/1692#issuecomment-7604486072).
p9 was also published in `d7dfa952`, in entry 0005's `PATH` line. The owner ruled that line harmless as published, and
ruled p8 and p9 private: [1683#7605337726](https://github.com/williacj/rigger/issues/1683#issuecomment-7605337726).

**Where they are.** In `docs/spikes/one-off-runner-layouts/w-transcript.txt` each is written `<private pN>`, or, for p1, as an omission marked "[private
item p1 omitted here]". p3's two values are written `<private p3>a` and `<private p3>b`, because they differ.

**Files rule 7 sets aside:** none.

**Changes to the committed transcript, beyond the private items.** In entry 0026, two Bun lock filenames are written
with `<at>` for `@`, because the push hook's address check reads the name of the `@latest` directory's lock file as an
email address. A marked note there says so. The files on disk are named with `@`.

**The archive.** `~/rigger-spike-archive/1683/`, owner-only. Captures streamed into it over SSH, and none was written on
the Windows host outside the distribution. From entry 0033 on, each bash script set `LANG=C.UTF-8` first. The recorder
dropped locale warnings, and the interop commands discarded their stderr, so neither reached the archive. Each
distribution was unregistered, and `C:\rigger-spike-1683` removed (entries 0031 and 0056).

## Evidence

- `docs/spikes/one-off-runner-layouts/w-transcript.txt`: every command run on W, entries 0001 to 0056.
- `docs/spikes/one-off-runner-layouts/laptop-commands.txt`: the runtime search, the image fetch and its digests, the
  copy to W, the published versions, and the pinned documentation refs.
