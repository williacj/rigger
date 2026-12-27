ABOUTME: Requirement R-WORK-84 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-84 | Where the forge holds no line of work for a card `R-WORK-57` binds, or holds it at the head of a pull request from it closed without merging, its maker starts the card's work from the beginning. Where the forge holds an earlier line of work, the line the maker pushes contains every commit the earlier one held, and its files are those of the main line and the new work alone. Otherwise the maker continues from the line of work as the forge holds it, and opens a pull request from it. | the engine | the test suite | D1 |
