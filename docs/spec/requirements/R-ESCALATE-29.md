ABOUTME: Requirement R-ESCALATE-29 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-ESCALATE-29 | Rigger escalates a card waiting on its checks, none of them failed, as ambiguous at the first read at which its wait has reached the bound. The consumer sets the bound, two hours unless the consumer says otherwise. The wait runs from the later of the card's last sound verdict at that head and acceptance, and the latest start the forge shows for one of those checks. The escalation names each check that has not passed, and its state. | the engine | the test suite | D3 |
