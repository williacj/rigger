ABOUTME: Requirement R-GATE-74 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-74 | However many times `rigger setup-gate` has run on a repository, the repository holds at most one ruleset and at most one Actions event policy that `rigger setup-gate` wrote. That count leaves out each ruleset and policy that, at any time after `rigger setup-gate` wrote it, held neither the name `rigger setup-gate` gave it nor, for a ruleset, a rule requiring "rigger/gate". | the engine | the test suite | |
