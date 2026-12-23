ABOUTME: Requirement R-LOOP-48 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-LOOP-48 | Rigger escalates a card under `R-LOOP-26` naming each comment on the pull request, written by an account with write access, whose text holds the id of one of the failed dispatches. Rigger edits and deletes none of those comments. Its states are in `### R-LOOP-48 — Naming an unreadable verdict`. | the engine | the test suite | |

### R-LOOP-48 — Naming an unreadable verdict

| Row | What the failed dispatches left on the pull request | The `R-LOOP-26` escalation |
|---|---|---|
| N1 | a comment holding a failed dispatch's id, for each dispatch | names each comment |
| N2 | at least one comment on the pull request, whoever wrote it, and none holding that failed dispatch's id | names no comment for that dispatch, and says no comment names it |
| N3 | a comment holding a failed dispatch's id, edited after posting | names the comment as it stands |
| N4 | a comment holding a failed dispatch's id, deleted before the escalation, with another comment still on the pull request | names no comment for that dispatch, and says no comment names it |
| N5 | no comment on the pull request at the escalation, whether none was posted or each was deleted | names no comment, and adds nothing to what `R-LOOP-26` has the escalation name |
| N6 | a comment holding a failed dispatch's id, by an account without write access | names no comment for that dispatch, and says no comment by an account with write access names it |
