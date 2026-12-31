ABOUTME: Requirement R-ESCALATE-30 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-ESCALATE-30 | Rigger reads the owner's answer to an escalation from the card's issue, and from nowhere else. The answer is each comment written there, from the escalation label's addition to its removal, by an account with write access to the repository. Its bound is in `### R-ESCALATE-30 — What an owner's answer holds`. | the engine | the test suite | D27 |

### R-ESCALATE-30 — What an owner's answer holds

Each row is a comment on the card's issue, unless it says otherwise. "Given" means given to a maker under `R-ESCALATE-31`.

| The comment | Scope |
|---|---|
| written after the escalation label was added and no later than its removal, by an account with write access to the repository | in: part of the answer |
| written before the label was added | in: no part of that answer |
| written after the label's removal, whoever wrote it | in: no part of that answer |
| written by an account without write access to the repository | in: no part of the answer |
| written by a session holding the owner's token, rather than by the owner | in: part of the answer, since Rigger cannot tell it from the owner's; `R-ESCALATE-32` keeps the gate from turning on it |
| an escalation note, or a comment Rigger posted for an escalation or for sending a card to a role | in: no part of the answer |
| edited after it was written | in: given as the forge holds it when Rigger composes the dispatch's prompt; a dispatch already made keeps what it was given |
| deleted before Rigger composes a dispatch's prompt | in: not given to that dispatch |
| one of two or more comments in one answer | in: each given, oldest first |
| none, the owner having only removed the label | in: the maker is given that the owner answered by removing the label alone |
| a verdict the owner writes on the card's pull request | in: no part of the answer (`R-ESCALATE-32`) |
| a comment on the card's pull request rather than its issue | in: no part of the answer |
| any, where Rigger cannot read the issue's comments, or when the label was added and removed | in: `R-ESCALATE-33` |
| any, where a person added the label with no escalation Rigger raised | in: part of an answer, given with no category or reason |
| any, on a card whose escalation went to a role | out: the card carries no label (`R-ESCALATE-23`), and `R-ESCALATE-18` says what the role is given |
