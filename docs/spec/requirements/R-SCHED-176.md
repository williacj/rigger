ABOUTME: Requirement R-SCHED-176 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-176 | Rigger reopens admission once every closer holding it closed is a usage limit's under `R-FAIL-9`, and each of those limits has reset. The owner's `rigger pause` still keeps it closed. A trial's pull governs over `R-SCHED-3` and `R-SCHED-33`. Its states are in `### R-SCHED-176 — Admission after a usage limit`. | the engine | the test suite | |
| R-SCHED-177 | — A usage limit whose provider's CLI gave a reset time has reset once that time has passed. The status issue names that time as when Rigger admits cards again. | the engine | the test suite | |
| R-SCHED-178 | — A usage limit given no reset time has reset once a dispatch on its provider, started after Rigger closed admission for it, exits within its time without meeting a usage limit. Rigger admits one card to try one, once the wait `R-SCHED-181` gives has run. | the engine | the test suite | |
| R-SCHED-179 | — While a trial's card is admitted, Rigger admits no other card. The trial ends at its card's first dispatch on a limited provider that started and exited within its time, or when its card's claim ends before one. | the engine | the test suite | |
| R-SCHED-180 | — When Rigger reopens admission after a usage limit, it closes every open issue carrying the status label, saying the limit reset, and records the reset as what reopened admission. | the engine | the event record, by what raised each change of admission | |
| R-SCHED-181 | — The wait for a provider's trial is an hour, doubled for each trial its limit refused since it last reset or the owner last reopened admission, and never more than 24 hours. It runs from that provider's latest close with no reset time. | the engine | the test suite | |

### R-SCHED-176 — Admission after a usage limit

| What holds admission closed | What follows | Scope |
|---|---|---|
| one usage limit, with a reset time | at the first trigger after that time, Rigger removes the limit's closer, reopens admission and closes the status issue | in |
| one usage limit, with no reset time, and no trial refused yet | at the first trigger an hour or more after the limit's close, Rigger admits one trial card: the first in pull order whose answer dispatches a role; its `pull` event names it a trial | in |
| one usage limit, with no reset time, and the trial card's dispatch on that provider exits within its time without meeting a usage limit | Rigger removes the limit's closer, reopens admission and closes the status issue; the dispatch is answered as it otherwise would be | in |
| one usage limit, with no reset time, and the trial card's dispatch on that provider meets a usage limit | admission stays closed; the next wait doubles, and runs from that dispatch's close; Rigger comments on the status issue only at the first such trial after a limit | in |
| one usage limit, with no reset time, and one to four trials refused | the next trial waits 2, 4, 8 or 16 hours, by the number refused | in |
| one usage limit, with no reset time, and five or more trials refused | the next trial waits 24 hours, and every later wait stays at 24 hours | in |
| a dispatch of a card admitted before the close meets that provider's limit while admission is closed | admission stays closed; the wait runs again from that close, and does not double | in |
| a dispatch on that provider, the trial's or another's, started after the close, exits within its time without meeting a usage limit | Rigger removes that provider's closers, so its next limit with no reset time waits an hour again | in |
| a trial's dispatch that meets a usage limit with a reset time | that reset time governs it, and no provider's wait doubles for it | in |
| a trial whose card's claim ends before any dispatch answers it | the trial ends with no answer, and the next trigger admits one trial card again. Such a claim made no workspace, failed a required step, escalated, had its move refused, or ran only dispatches that answer nothing: on other providers, never started, or past their time | in |
| a trial due, and a card first in pull order whose answer is a merge | the trial admits the first card whose answer dispatches a role; the merge waits until admission reopens | in |
| a trial due, and no card a pull would admit | admission stays closed until a trigger finds a card to admit | in |
| a trial running when Rigger stops | the trial ends; the next invocation admits one trial card where a trial is due | in |
| two or more usage limits | each resets as its row has it; a trial is due once every reset time given has passed and each provider's wait has run; admission reopens once every limit has reset | in |
| a usage limit, and a hold after two failures (`R-FAIL-8`) | the limit's closer is removed at its reset; admission stays closed, and the status issue stays open, until the owner reopens it as `R-SCHED-175` has it | in |
| a usage limit, and the owner's `rigger pause` | the limit's closer is removed at its reset; admission stays closed until `rigger resume` | in |
| a usage limit, and the owner reopening admission before it resets | admission reopens then, as `R-SCHED-175` has it, and the next limit with no reset time waits an hour | in |
| a usage limit that resets while no Rigger process runs, or after a `rigger run` with no clock trigger has ended at its drain | admission reopens, or a trial is due, at the next invocation's first trigger | in |
| a usage limit that resets, and Rigger's close of the status issue refused or timed out | admission reopens; Rigger names the issue left open in its output and its event | in |
| a usage limit that resets, and the admission record unreadable | admission stays closed; Rigger names the record, and reads again at the next trigger | in |
| a usage limit's closer linked before Rigger recorded a limit's provider and reset time | admission stays closed until the owner reopens it as `R-SCHED-175` has it | in |
| a usage limit whose reset time lies days ahead | — | out: Rigger takes the time as its provider's CLI gave it |
| a change of the host's clock | — | out: Rigger reads the time as the host gives it |
