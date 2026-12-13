ABOUTME: Requirement R-EVIDENCE-7 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-EVIDENCE-7 | A judge's prompt is the instruction and evidence Rigger hands its provider's CLI on standard input. Rigger measures a prompt in UTF-8 bytes, against the largest prompt it holds that provider's CLI to: that provider's prompt limit. Where a judge's prompt exceeds its provider's prompt limit, Rigger gives the judge the paths the work changed in place of the lines it changed, and says that it did so. Its cases are in `### R-EVIDENCE-7 — Evidence larger than a provider accepts`. | the engine | the test suite | D9 |

### R-EVIDENCE-7 — Evidence larger than a provider accepts

| Rigger holds a prompt limit for the judge's provider | The prompt, with what `R-EVIDENCE-3` names | The prompt, with the paths changed in place of the lines | Scope |
|---|---|---|---|
| yes | within the limit, and the provider accepts it | — | out: `R-EVIDENCE-3` as written |
| yes | past the limit | within it | in: `R-EVIDENCE-7` |
| yes | past the limit | past it | in: `R-EVIDENCE-8` |
| yes | within the limit, and the provider refuses it | — | out: the judge fails under `R-LOOP-25`, and `R-LOOP-26` bounds it |
| no | — | — | out: a judge its provider refuses fails under `R-LOOP-25`, and `R-LOOP-26` bounds it |
