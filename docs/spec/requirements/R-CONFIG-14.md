ABOUTME: Requirement R-CONFIG-14 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-14 | Where Rigger reads the configuration again for a live setting, it judges the configuration in effect: each live setting as read, and each setting that is not live as `R-CONFIG-15` keeps it. Where that configuration is invalid, Rigger keeps the last valid value of each live setting and keeps running. It records the refusal, naming the key, once for each distinct refusal, until a read finds the configuration valid. So a read that finds `clock` removed, while `R-CONFIG-15` keeps a declared trigger, is refused, naming `clock.poll`, and the poll keeps its last valid interval. | the engine | the test suite | D40 |
