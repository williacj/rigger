ABOUTME: Requirement R-LOOP-47 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-LOOP-47 | Where the gate would not read a judge's written verdict at that head and acceptance, or its `dispatch` or `evidence` is other than the instruction's or absent, the check names why: the line, and the field or layout at fault. Its states are in `### R-LOOP-47 — Checking a verdict`. | the engine | the test suite | |

### R-LOOP-47 — Checking a verdict

Each row is a comment a judge has written, with the marker block filled as its instruction asks
except as the row says. "Readable" means the gate reads the comment as that judge's verdict at the
head and acceptance it was dispatched for.

| Row | The written comment | The check |
|---|---|---|
| V1 | block on line 2, verdict `sound` | readable |
| V2 | block on line 2, verdict `needs revision` | readable |
| V3 | block on line 2, verdict `critical` | readable |
| V4 | one blank line between the first line and the block | refused, naming that the block opens on line 3, where it must open on line 2 |
| V5 | two or more blank lines, or prose, before the block | refused, naming the line the block opens on |
| V6 | CRLF line endings throughout, block on line 2 | readable, as V1 |
| V7 | LF and CRLF mixed, block on line 2 | readable, as V1 |
| V8 | one required field absent, for each field the block requires | refused, naming the field |
| V9 | `head` other than the head the judge was dispatched for | refused, naming both heads |
| V10 | `digest` other than the acceptance's digest | refused, naming both digests |
| V11 | an item count other than the acceptance's | refused, naming both counts |
| V12 | the block never closed | refused, naming it |
| V13 | the first line opens a fence | refused, naming it |
| V14 | coverage `insufficient` with no reason line, or a verdict not sound with no line saying what would make it sound | refused, naming the missing line |
| V15 | a field value carrying trailing whitespace, in any field but the free-text `coverageReason` and `toSound` | refused, naming the field |
| V16 | a second marker block | refused, naming it |
| V17 | a line in the block that is not `key: value` | refused, naming the line |
| V18 | a field the schema does not name | refused, naming the field |
| V19 | a field given twice | refused, naming the field |
| V20 | an item out of range, given twice, or ruled other than `met` or `unmet` | refused, naming the item |
| V21 | a field not in its form, such as `verdict: Sound` | refused, naming the field |
| V22 | `card` or `pull` naming another card or pull request | refused, naming both values |
| V23 | `role` other than the dispatched judge's | refused, naming both roles |
| V24 | `provider` absent, or other than the one the gate requires of that judge | refused, naming the provider required |
| V25 | an empty comment | refused, naming it |
| V26 | `dispatch` other than the instruction's, or absent | refused, naming the field |
| V27 | `evidence` other than the instruction's, or absent | refused, naming the field |
