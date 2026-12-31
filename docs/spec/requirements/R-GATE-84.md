ABOUTME: Requirement R-GATE-84 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-84 | A run of `rigger setup-gate` that stops unsure sends no further request to the forge or GitHub, and exits non-zero. It names the refused read or the unconfirmed request. It lists each write and each request to create the App it sent, with the answer it observed: confirmed, refused, answered with a status that confirms nothing, which it names, or no answer before the run stopped waiting. | the engine | the test suite | |
