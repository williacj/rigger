ABOUTME: Requirement R-INIT-17 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-INIT-17 | Where `rigger init`'s arguments hold a starter argument, and `rigger init` is given no starter it offers, it refuses them. Every path in the repository, its git configuration among them, then holds the bytes it held before, and no path is added or removed. Its exit status is non-zero. Its output names why: a starter argument naming no starter, more than one starter argument, or a starter it does not offer. It also names each starter argument, with the argument after each `--starter` where one follows. Its cases are in `### R-INIT-17 — Starter arguments rigger init refuses`. | the engine | nothing yet | |

### R-INIT-17 — Starter arguments rigger init refuses

In each case `rigger init` writes nothing into the repository, as `R-INIT-17` states, and its exit status is non-zero. An unoffered name is a starter's name `rigger init` does not offer.

| Arguments after `init` | Writes into the repository | Why it refuses | Output also names | Exit status | Scope |
|---|---|---|---|---|---|
| `--starter` | nothing | a starter argument naming no starter | `--starter` | non-zero | in |
| `--starter --help` | nothing | a starter argument naming no starter | `--starter`, and `--help` after it | non-zero | in |
| `--starter=` | nothing | a starter argument naming no starter | `--starter=` | non-zero | in |
| `--starter --starter engineering` | nothing | more than one starter argument | each `--starter`, and `--starter` and `engineering` after them | non-zero | in |
| `--starter engineering --starter engineering` | nothing | more than one starter argument | each `--starter`, and `engineering` after each | non-zero | in |
| `--starter engineering --starter`, then an unoffered name | nothing | more than one starter argument | each `--starter`, and `engineering` and the unoffered name after them | non-zero | in |
| `--starter`, then an unoffered name | nothing | a starter it does not offer | `--starter`, and the unoffered name (`R-INIT-14`) | non-zero | in |
| `--starter=`, then an unoffered name | nothing | a starter it does not offer | that starter argument, which holds the unoffered name (`R-INIT-14`) | non-zero | in |
| `--starter engineering`, or `--starter=engineering` | — | — | — | — | out: `rigger init` is given the `engineering` starter (`R-INIT-24`) |
| no starter argument | — | — | — | — | out: `R-INIT-22` and `R-INIT-23` |
