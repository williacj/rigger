ABOUTME: Requirement R-STATE-58 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-STATE-58 | A process group, a dispatch's directory, or a dispatch, recorded in place of processes Rigger could not read, is a sign under `R-STATE-57` from when Rigger records it. It stays one until a later read of it shows none of its processes alive, or shows it is not the one recorded. A failed read of the whole process table leaves such a record only where `### R-STATE-58 — A failed read of the whole process table` has it. | the engine | the test suite | |

### R-STATE-58 — A failed read of the whole process table

Each row is one running dispatch that a failed read of the whole process table served, and the reads of that table after it. At a dispatch's ending Rigger waits for one read of the table that began after that ending did, and for one more where that read fails, except in its own exit. A read that lists no process at all settles nothing.

| The later reads | Scope |
|---|---|
| one succeeds while the dispatch's command still runs, whichever dispatch Rigger made it for | out: settled, so no sign |
| the first to succeed ends once the command has returned, and the dispatch's ending leaves no other sign | out: settled as that ending is over, so no sign |
| the same, and the dispatch's ending leaves another sign | in: the dispatch is a sign beside the other |
| none succeeds before the dispatch's ending is over | in: the dispatch is a sign |
| Rigger's own exit begins before the failure is settled, whether or not one has succeeded since the command returned | in: the dispatch is a sign, whatever a read during that exit shows |
| one settles the failure, and a read after it fails | a new failure, which goes as in these rows |
