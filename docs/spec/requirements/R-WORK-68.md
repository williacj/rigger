ABOUTME: Requirement R-WORK-68 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-68 | Each repository Rigger works has a Temporal Namespace of its own, which its configuration names. Two engines never share one Namespace, whether or not they work the same board. Rigger starts and reads each claim's run in that Namespace, and in no other. It keeps each clock trigger's Temporal Schedule, `trigger-<name>`, and each run a Schedule starts, in that Namespace too. | the consumer's configuration, and the engine | the test suite | D40 |
