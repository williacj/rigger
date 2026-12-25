ABOUTME: Requirement R-GATE-4 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-4 | The gate admits an attempt only on positive evidence. All of these hold, or it refuses: | the gate | the test suite | |
| R-GATE-5 | — every configured judge has returned a verdict; | the gate | the test suite | |
| R-GATE-6 | — every one of those verdicts is sound; | the gate | the test suite | |
| R-GATE-7 | — every one of those verdicts ruled on the work now being merged, and against the card's current acceptance; | the gate | the test suite | D2 |
| R-GATE-8 | — the consumer's own checks have passed; | the gate | the test suite | |
| R-GATE-9 | — every configured agent judge's verdict names the provider the configuration requires of that judge for the card, and the owner's verdict names none. | the gate | the test suite | D24 |
| R-GATE-134 | — where the card's kind names no owner judge, the owner's verdict on that work and that acceptance is absent, or is one the gate can read that is sound, with every item met and the coverage covered. | the gate | the test suite | |
