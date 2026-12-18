ABOUTME: Requirement R-CARD-42 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CARD-42 | Work found during a card and outside its acceptance becomes its own card, and never grows that card's acceptance. The one exception is a test fault that `R-CARD-43` to `R-CARD-48` make the card's own, and the card fixes it: | the role prompt | the event record, by an acceptance that grew after admission, for the first sentence only; a judge, under R-VERDICT-14, for the exception | D2, D33 |
| R-CARD-43 | — the fault lies in a test file, meaning a file that nothing but tests runs or loads; | the role prompt | a judge, under R-VERDICT-14 | D33 |
| R-CARD-44 | — a fault class is one sentence stating a defect, with a search a reader can rerun to find its instances where one exists; | the role prompt | a judge, under R-VERDICT-14 | D33 |
| R-CARD-45 | — the fault's class is one the card's acceptance names, or one a judge's blocking finding on the card names; | the role prompt | a judge, under R-VERDICT-14 | D33 |
| R-CARD-46 | — the fault lies in a test file holding an instance that acceptance or finding names, or the class's search returns it at the judged head; | the role prompt | a judge, under R-VERDICT-14 | D33 |
| R-CARD-47 | — fixing the fault changes no file but test files; | the role prompt | a judge, under R-VERDICT-14 | D33 |
| R-CARD-48 | — the file is not one the repository bars a maker from being dispatched to change, even on a card run by hand. | the role prompt | a judge, under R-VERDICT-14 | D33 |
