ABOUTME: This is the core product requirements doc for Rigger. Each requirement states a condition, names no mechanism, and records what makes it true and what would catch a violation.

# Requirements

**Every row in this file binds**, so a reader never has to check a column before trusting one — a
row proposed and not yet ratified lives in its pull request, never here. The owner ratifies a
proposed requirement by writing a sound owner marker on its pull request, and the row binds from
that pull request's merge (`D35` rule 4).

A requirement states what must be true. It is observable from outside, and it names no mechanism;
`ARCHITECTURE.md` holds the structure that implements it. A requirement survives a redesign where
that structure may not. Requirements themselves still change over time, and are added and
withdrawn as what Rigger must do changes.

A decision states what was chosen among the structures that satisfy these requirements, and what
would reverse it. `docs/spec/decisions/` holds those. Where a requirement follows from a
decision it cites it, and the decision is where the reasoning lives. A requirement citing nothing
originates here.

A row may bound its scope with a dimensions table. Put that table under the row's group, directly
after the group's row table. Give it a level-three heading beginning with the row's id, for
example `### R-TABLEEXAMPLE-1 — Example states`; the row cites its id and that heading. The
table binds as its row does.

**Scope.** These bind a Rigger deployment: the engine, the gate, the roles and configuration a
consumer supplies, and the machine they run on. Some conditions Rigger checks; others it can only
instruct a role to honour. Rules that bind work in this repository, rather than the product, are
not requirements: `docs/spec/decisions/` holds the ones about building Rigger, and `AGENTS.md`
holds the ones about working in it.

What a requirement binds and where a violation is caught are separate questions. A requirement
here binds the product; the thing that catches a violation may be Rigger's own test suite, which
no deployment contains.

**Two columns, and the difference between them matters.** `made true by` names who or what is
supposed to satisfy the requirement. `checked by` names what would catch a violation, and takes
one of five forms:

1. **A named observer**, with the observation it makes — `the gate`, `the config validator`, `the
   event record, by <the derivation>`, `the operating system`, `the engine, at admission`. Naming
   the artifact without the derivation says nothing, so the derivation is part of the entry.
   Partial coverage says so: `the gate, for omitted items only`.
2. **A judge**, named with the row that obliges it. A judge is a role reading a prompt, not a
   mechanism, and the difference between the two is what this column exists to show.
3. **`the test suite`** — caught in Rigger's own development rather than in a deployment. This one
   needs no derivation, because the row's own text is what the test asserts.
4. **`nothing yet`** — an observation exists and nothing performs it.
5. **`nothing could`**, *and the reason* — no observation exists even in principle. A
   `nothing could` carrying no reason is read as `nothing yet`, because the recoverable state is
   the safer default.

The actor in `made true by` is never the entry in `checked by`. Rigger doing a thing is not a
check that Rigger did it.

`checked by` names what *would* catch a violation. Which tests actually do is
`docs/derived/test-matrix.md`, which a tool builds from the tests themselves. `D17` states which
requirement with no test is a counted gap, and who is obliged to close it. Editing a row's
`checked by` moves no requirement into that set or out of it.

**Ids and lifespan.** Ids group by subject, and an id is never reused. A new requirement takes a
new id in its group.

One test decides whether an edit keeps an id: **does it change what must be true of Rigger, read
across the whole document?** If it does not, the id stays, however much the words moved. If it
does, the edit takes a new id and withdraws the old one. The test is deliberately about Rigger and
not about the row, so removing a sentence another row already states keeps the id. A change to
`made true by` or to `checked by` is never a change to what must be true, and never takes a new
id.

Splitting and merging follow from the same test. A row split into two withdraws and allocates a new
id for each part. Rows merged into one withdraw and allocate a single new id.

A withdrawn requirement leaves this document, and only the owner withdraws one. Its row moves to
`docs/spec/requirements-retired.md`, which binds nothing and exists so that a citation to a
withdrawn id still resolves and so that the id is never allocated again. The duplicate-id check
reads both files. A group with no requirements yet is not written until it has one.

A withdrawn row's dimensions table moves with it to `docs/spec/requirements-retired.md`. Editing
the table to move any cell in or out of scope changes what must be true, so the row takes a new id
under the test above.

## R-CARD — what a card states

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CARD-1 | A card states its acceptance — what done means — before any work on it starts. | the card's author | the engine, at admission | D2 |
| R-CARD-2 | Each acceptance item states one condition, and a judge can test it without asking the author. | the card's author | a judge, under R-LOOP-6 | D2 |
| R-CARD-41 | The card's author writes the acceptance. The author is the owner for a card the owner files, and the decomposing role for a card it produced. For a card Rigger opens from a clock trigger, the author is the one that trigger's configuration names, and the owner where it names none. Its cases are in `### R-CARD-41 — The author a clock trigger names`. | the card's author | the test suite | D2 |
| R-CARD-4 | An author writing an acceptance loads the skill the consumer supplies for it. | the role prompt | nothing yet | D2 |
| R-CARD-5 | Only the card's author changes an acceptance after admission. A maker never changes the acceptance it is judged against. | the role prompt | the event record, by who changed it | D2 |
| R-CARD-6 | Rigger records each change to a card's acceptance and who made it, so a later reader can tell that it changed, when, and by whom. | the engine | the event record | D2 |
| R-CARD-7 | A card with no acceptance is refused. Rigger names the card and the reason rather than pulling it. | the engine | the test suite | D2 |
| R-CARD-8 | A card whose acceptance only restates the card's title is refused. Those two are the whole of the check on an acceptance's form. | the engine | the test suite | D2 |
| R-CARD-9 | A spike card's acceptance states what a complete answer contains, never what the answer is. | the card's author | a judge, under R-LOOP-6 | D2 |
| R-CARD-10 | A follow-up card may only cover work outside the filing card's acceptance. An acceptance item left undone means the card is not done, and never becomes a follow-up. | the role prompt | a judge, under R-LOOP-5 | D2 |
| R-CARD-42 | Work found during a card and outside its acceptance becomes its own card, and never grows that card's acceptance. The one exception is a test fault that `R-CARD-43` to `R-CARD-48` make the card's own, and the card fixes it: | the role prompt | the event record, by an acceptance that grew after admission, for the first sentence only; a judge, under R-VERDICT-14, for the exception | D2, D33 |
| R-CARD-43 | — the fault lies in a test file, meaning a file that nothing but tests runs or loads; | the role prompt | a judge, under R-VERDICT-14 | D33 |
| R-CARD-44 | — a fault class is one sentence stating a defect, with a search a reader can rerun to find its instances where one exists; | the role prompt | a judge, under R-VERDICT-14 | D33 |
| R-CARD-45 | — the fault's class is one the card's acceptance names, or one a judge's blocking finding on the card names; | the role prompt | a judge, under R-VERDICT-14 | D33 |
| R-CARD-46 | — the fault lies in a test file holding an instance that acceptance or finding names, or the class's search returns it at the judged head; | the role prompt | a judge, under R-VERDICT-14 | D33 |
| R-CARD-47 | — fixing the fault changes no file but test files; | the role prompt | a judge, under R-VERDICT-14 | D33 |
| R-CARD-48 | — the file is not one the repository bars a maker from being dispatched to change, even on a card run by hand. | the role prompt | a judge, under R-VERDICT-14 | D33 |
| R-CARD-12 | Rigger reads a card's acceptance from the source text of the card's body, never from a rendering of it, as follows: | the engine | the test suite | D2 |
| R-CARD-13 | — the body splits into lines at each line feed, and at each carriage return directly followed by a line feed, and nowhere else; | the engine | the test suite | D2 |
| R-CARD-34 | — a space is the character U+0020, and no other character is one; | the engine | the test suite | D2 |
| R-CARD-14 | — a line's indentation is the run of space characters at its start, and what the line opens with is what follows that run; | the engine | the test suite | D2 |
| R-CARD-27 | — a whitespace character is any of U+0009 to U+000D, U+0020, U+00A0, U+1680, U+2000 to U+200A, U+2028, U+2029, U+202F, U+205F, U+3000 and U+FEFF; | the engine | the test suite | D2 |
| R-CARD-28 | — text trimmed is that text with every whitespace character at its start and at its end removed; | the engine | the test suite | D2 |
| R-CARD-35 | — a fenced code block opens at a line outside every fenced code block, indented at most three spaces, that opens with a run of three or more backticks or of three or more tildes, its opening run; | the engine | the test suite | D2 |
| R-CARD-26 | — a fenced code block closes at the next line indented at most three spaces that opens with a run of its opening run's character, at least as long as its opening run, then holds only spaces or tabs (U+0009); | the engine | the test suite | D2 |
| R-CARD-17 | — a fenced code block never closed runs to the end of the body; | the engine | the test suite | D2 |
| R-CARD-18 | — every line from a fenced code block's opening line to its closing line is inside it, and no line inside it is an item; | the engine | the test suite | D2 |
| R-CARD-19 | — an ATX heading line is a line outside every fenced code block, indented at most three spaces, that opens with one to six `#`, then a space or the line's end; | the engine | the test suite | D2 |
| R-CARD-20 | — an ATX heading line's level is its count of `#`, and its text is the rest of the line, trimmed, stripped of any closing run of `#`, and trimmed again; | the engine | the test suite | D2 |
| R-CARD-21 | — the acceptance is every item in every section that opens at an ATX heading line whose text is exactly `Acceptance`; | the engine | the test suite | D2 |
| R-CARD-22 | — a section ends at the next ATX heading line of the same level or higher, meaning one with as many `#` or fewer; | the engine | the test suite | D2 |
| R-CARD-36 | — a list marker is one of `-`, `*` or `+`; | the engine | the test suite | D2 |
| R-CARD-23 | — a list line is a line in a section, indented at most three spaces, that opens with a list marker and a space; | the engine | the test suite | D2 |
| R-CARD-24 | — a list line's text is the rest of the line after its list marker and the one space that follows it; | the engine | the test suite | D2 |
| R-CARD-37 | — a task-list line, a list line whose text opens with `[ ]`, `[x]` or `[X]`, is never an item; | the engine | the test suite | D2 |
| R-CARD-38 | — a list line whose text is empty or only whitespace characters is never an item; | the engine | the test suite | D2 |
| R-CARD-39 | — an HTML comment is text running from `<!--` to the first `-->` that starts after that `<!--` ends; | the engine | the test suite | D2 |
| R-CARD-29 | — a list line whose text, trimmed, is one or more HTML comments with only whitespace characters between them is never an item; | the engine | the test suite | D2 |
| R-CARD-30 | — a list line's text never takes in a line below it, even where that line holds the `-->` that closes a `<!--` in the list line's text; | the engine | the test suite | D2 |
| R-CARD-31 | — a list line holding nothing but spaces and three or more of one list marker is never an item; | the engine | the test suite | D2 |
| R-CARD-40 | — every other list line is an item, and an item's text is its list line's text; | the engine | the test suite | D2 |
| R-CARD-32 | — a text's compared form is that text lowercased by Unicode's full default case conversion, final sigma included, stripped of every character in Unicode's punctuation and symbol categories, then with each run of whitespace characters made one space, then trimmed; | the engine | the test suite | D2 |
| R-CARD-33 | — an acceptance only restates the card's title, as `R-CARD-8` uses the phrase, exactly when every item's text has the same compared form as the title. | the engine | the test suite | D2 |

### R-CARD-41 — The author a clock trigger names

A clock trigger whose work is a card may name, in the configuration, the author of the cards it
opens. In this table, that name is the trigger's author setting.

| The author setting on a clock trigger whose work is a card | The card's author | Scope |
|---|---|---|
| absent | the owner | in |
| `owner` | the owner | in |
| a role the configuration declares | that role | in |
| a name that is no declared role | none: Rigger refuses the configuration, under `R-SCHED-42` | in |
| a value that is not a string | none: Rigger refuses the configuration, under `R-SCHED-42` | in |
| any value not named above | none: Rigger refuses the configuration, under `R-SCHED-42` | in |
| any author setting on a trigger whose work is not a card | none from these rows | out: `R-SCHED-10` refuses it wherever the configuration offers no author on such a trigger |

## R-SCHED — what runs, and when

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SCHED-1 | Rigger pulls ready cards in priority order, so an owner changes what runs next by changing a card's priority. | the engine | the test suite | |
| R-SCHED-2 | How many cards run at once is the consumer's to set, three unless the consumer says otherwise, and Rigger never exceeds it. | the engine | the event record, by overlapping dispatch intervals | |
| R-SCHED-3 | Closing admission stops Rigger pulling new cards. Cards already running finish. | the engine | the event record, by a pull after the hold | |
| R-SCHED-4 | The owner closes admission, and Rigger closes it on a repeated infrastructure failure. Only the owner reopens it, and nothing else closes it. | the engine | the event record, by what raised each change of admission | |
| R-SCHED-5 | A trigger declares whether its work is a card. Work declared a card goes on the board and runs the same loop as any other. Nothing runs without a card unless a trigger declared it, or it is Rigger's own reporting or stale-card sweep. | the engine | the event record, by a dispatch carrying no card its trigger declared | |
| R-SCHED-6 | Rigger starts work on three occasions: a card is ready and a slot is free, nothing is in flight, or a schedule the consumer set comes due. | the engine | the test suite | |
| R-SCHED-7 | When Rigger closes admission itself, it tells the owner without being asked. A stopped engine never waits in silence. | the engine | the test suite | |
| R-SCHED-8 | A trigger missed while Rigger was down fires once when it returns, or not at all, as that trigger's own catch-up setting says. It never fires once for each occurrence missed. | the engine | the event record, by firings after a restart | |
| R-SCHED-10 | Rigger refuses a configuration naming anything it does not offer, and says what it refused. | the config validator | the test suite | |
| R-SCHED-11 | Rigger never pulls a ready card no kind of work selects, never reports it as a card it refused, and leaves it on the board. Work the consumer marked as an epic is selected by no kind, so Rigger never pulls an epic and never reports one as refused. | the engine, and the consumer's configuration for what each kind selects | the test suite | |
| R-SCHED-12 | Rigger never pulls a ready card that two or more kinds of work select. It refuses the card, and the refusal names every kind that selects it, in the order the configuration declares them. | the engine | the test suite | |
| R-SCHED-13 | A kind of work selects a card that carries any one of the labels the consumer's configuration names for that kind, and never selects a card carrying none of them. | the engine | the test suite | |
| R-SCHED-14 | Rigger refuses a configuration in which a kind of work names an empty list of labels to select by, and the refusal names that kind. | the config validator | the test suite | |
| R-SCHED-15 | Rigger never makes two merges at the same moment. Its bound is in `### R-SCHED-15 — Merges Rigger serializes`. | the engine | the event record, by overlapping merge intervals | |
| R-SCHED-16 | A card Rigger has not claimed is a new card under `R-SCHED-3`, whatever its column, under `rigger once` as under `rigger run`. | the engine | the test suite | |
| R-SCHED-17 | `rigger doctor` reports admission as open, as closed with what closed it and why, or as a record it cannot read. A closed admission leaves `doctor`'s exit status as it is, and an unreadable record fails it. | the engine | the test suite | |
| R-SCHED-18 | While admission is closed, or its record cannot be read, `rigger plan` shows no card the next run would pull, and says why. | the engine | the test suite | |
| R-SCHED-19 | Rigger refuses a configuration in which a kind of work selects by a label Rigger fixes, or names one as the epic label, in any letter case, and the refusal names both. A role's or a step's labels are outside this row, since they select nothing on a card Rigger will not work. | the config validator | the test suite | |
| R-SCHED-42 | Rigger refuses a configuration in which a clock trigger names as its card's author anything but `owner` or a role the configuration declares, and the refusal names the trigger and the name. The values it refuses are in `### R-CARD-41 — The author a clock trigger names`. | the config validator | the test suite | |
| R-SCHED-44 | A hand label is a card label the consumer's configuration declares as marking work that no maker Rigger dispatches does. Rigger never pulls or claims a card in Ready that carries a hand label. Its edges beside other rows are in `### R-SCHED-44 — A card in Ready carrying a hand label`. | the engine | the test suite | |
| R-SCHED-45 | Rigger dispatches nothing for a card in Ready that carries a hand label, for any role, provisioning steps included. The card stays in Ready. | the engine | the test suite | |
| R-SCHED-46 | Rigger refuses a card in Ready that carries a hand label, and the refusal names the card and each hand label it carries. `rigger plan` reports it as a card it refused, as it reports a card `R-SCHED-12` refuses. | the engine | the test suite | |
| R-SCHED-47 | Rigger never escalates a card for a refusal under `R-SCHED-46` or `R-SCHED-48`, in any category. It moves, labels and comments on nothing for that refusal. | the engine | the test suite | |
| R-SCHED-48 | Rigger never begins a maker's attempt at a card that carries a hand label, in any column, whether the attempt would start the card's work or continue it. Where its next action for such a card outside Ready would begin one, Rigger refuses the card as `R-SCHED-46` states, and the card stays in its column. | the engine | the test suite | |
| R-SCHED-49 | Outside Ready, Rigger answers a card that carries a hand label as it answers any other card wherever `R-SCHED-48` does not refuse it, its judges and its merge included. An attempt Rigger began before a read of the board found the label runs to its end. Its states are in `### R-SCHED-49 — A hand label over a card's life`. | the engine | the test suite | |
| R-SCHED-50 | A card carries a hand label where one of its labels equals a hand label in any letter case. | the engine | the test suite | |
| R-SCHED-51 | Under a configuration that declares no hand label, no card carries one. Rigger then pulls, refuses and reports every card as the rows that name no hand label require. | the engine | the test suite | |
| R-SCHED-52 | Rigger refuses a configuration that declares an empty list of hand labels, and the refusal names the declaration of hand labels. | the config validator | the test suite | |
| R-SCHED-53 | Rigger refuses a configuration that declares as a hand label a label Rigger fixes, or the epic label, in any letter case. The refusal names the hand label and the label it equals. | the config validator | the test suite | |
| R-SCHED-54 | Rigger refuses a configuration in which a kind of work selects by a hand label, in any letter case, and the refusal names the kind and the label. | the config validator | the test suite | |
| R-SCHED-28 | While a clock trigger is declared, `rigger run` does not end when the board drains. | the engine | the test suite | |
| R-SCHED-29 | While a declared clock trigger keeps `rigger run` up and that run holds no claim, Rigger pulls a card in Ready no later than the bound after the card's start. A card's start is the later of when it enters Ready and when `R-SCHED-63` last ended a skip of it. The bound is the poll interval the consumer declares, plus one pull's reads of the board. A poll whose reads fail claims nothing, and the bound then runs from the next poll whose reads succeed. The cards it binds are in `### R-SCHED-29 — The Ready cards a clock-held run pulls`. | the engine | the test suite | |
| R-SCHED-56 | A card waits on its checks where every configured judge has returned a sound verdict at its pull request's head, against its current acceptance, and not every one of the consumer's own checks at that head has passed. A check's states are in `### R-SCHED-56 — The state of a consumer check`. | the engine | the test suite | |
| R-SCHED-57 | A run with no clock trigger declared does not end when the board drains while a card waits on its checks and all of these hold for it. The run ends at the first drain at which no such card remains. Its states are in `### R-SCHED-57 — A no-clock run held up by a card waiting on its checks`: | the engine | the test suite | |
| R-SCHED-58 | — the card carries no escalation label; | the engine | the test suite | |
| R-SCHED-59 | — admission is open; | the engine | the test suite | |
| R-SCHED-60 | — the run has not set the card aside, or the card carried the escalation label when the run set it aside or after, and a read has since found the label gone; | the engine | the test suite | |
| R-SCHED-61 | — the card's wait, as Rigger last read it, has not reached the bound `R-ESCALATE-29` sets. | the engine | the test suite | |
| R-SCHED-62 | Where the checks of a card waiting on them all pass while `rigger run` is up, Rigger merges the card no later than the bound after they passed. The bound is the run's interval plus one pull's reads of the board. A run's interval is the poll interval the consumer declares, or 60 seconds where it declares none. Its states are in `### R-SCHED-62 — How soon a card whose checks pass merges`. | the engine | the test suite | |
| R-SCHED-30 | Rigger refuses a configuration that declares a clock trigger and no poll interval, and the refusal names the missing interval. No default interval applies. | the config validator | the test suite | |
| R-SCHED-31 | When a clock trigger whose work is a card comes due, Rigger creates its card, even while the card from the trigger's previous firing is still open. | the engine | the test suite | |
| R-SCHED-32 | Rigger creates at most one card for each occurrence of a clock trigger, across a restart that falls between the occurrence's firing and its card. A person's edit to that card before the restart is outside this row. | the engine | the test suite | |
| R-SCHED-33 | While admission is closed, Rigger still creates the card of a clock trigger whose work is a card when the trigger comes due. Rigger does not pull that card until admission reopens. | the engine | the test suite | |
| R-SCHED-34 | While admission is closed, Rigger still runs the internal job `report` when a clock trigger declaring it comes due. | the engine | the test suite | |
| R-SCHED-35 | Rigger fires clock triggers under `rigger run` only, and never under `rigger once`. | the engine | the test suite | |
| R-SCHED-36 | A clock trigger is newly declared until a start under `rigger run` reads it under its name and schedule. It first fires at its first scheduled occurrence after the first such start, and never for an occurrence before that start. | the engine | the test suite | |
| R-SCHED-37 | A clock trigger is identified by its name. A trigger whose schedule changes is newly declared under `R-SCHED-36`. A change to its card template, its internal job or its catch-up setting leaves it as it was declared. | the engine | the test suite | |
| R-SCHED-38 | A start that cannot read the record fires no clock trigger. It names the record it could not read, and says why. | the engine | the test suite | |
| R-SCHED-39 | A start that cannot read the record still pulls cards. | the engine | the test suite | |
| R-SCHED-40 | Rigger refuses a configuration in which a clock trigger's card template carries no acceptance, or an acceptance that only restates the template's title. The refusal names the trigger. | the config validator | the test suite | |
| R-SCHED-41 | Rigger refuses a configuration in which a clock trigger's card template carries labels that `### R-SCHED-41 — The template labels Rigger refuses` marks refused. The refusal names the trigger and the labels. | the config validator | the test suite | |
| R-SCHED-55 | Rigger refuses a configuration in which a clock trigger's card template carries a hand label, in any letter case. The refusal names the trigger and the label. | the config validator | the test suite | |
| R-SCHED-20 | When Rigger closes admission itself, it opens an issue titled `Rigger closed admission` in the owner's column, carrying the status label Rigger fixes. It opens none where an open issue carrying that label exists. The issue names the reason, the evidence and the card whose failures closed admission. | the engine | the test suite | |
| R-SCHED-27 | Rigger never works an item carrying the status label as a card: it never claims it, dispatches nothing for it, and never reports it as refused. An issue a person or `rigger resume` removes the label from is no longer the status issue. | the engine | the test suite | |
| R-SCHED-22 | The card whose second failure closed admission stays in its column. | the engine | the event record, by that card's transitions while admission is closed | |
| R-SCHED-23 | Admission that Rigger closed reopens when the owner runs `rigger resume` while the admission record can be read, or when the status issue is closed. Any close of the issue but `resume`'s counts as the owner's under `R-SCHED-4`, whoever or whatever made it. Closing the issue never lifts the owner's own `rigger pause`: only `rigger resume` does. Admission reopens on nothing else, except that losing Rigger's state directory leaves it open. Its states are in `### R-SCHED-23 — The status issue and admission`. | the engine | the test suite | |
| R-SCHED-24 | When `rigger resume` reopens admission, it closes every open issue carrying the status label. | the engine | the test suite | |
| R-SCHED-25 | Where an open issue carrying the status label exists when Rigger closes admission, Rigger comments on it, naming the reason and the card whose failures closed admission. | the engine | the test suite | |
| R-SCHED-26 | Before Rigger's lane gives up on a merge because the forge reads the pull request's mergeability as unknown, Rigger reads that mergeability again. It reads again 5 seconds after each read that answers unknown. It gives up only at an unknown read made 60 seconds or more after the first. Its states are in `### R-SCHED-26 — Unknown mergeability at a merge`. | the engine | the test suite | |
| R-SCHED-63 | While a declared clock trigger keeps `rigger run` up, that run skips each card it has set aside, and never claims a skipped card. A run sets a card aside when, having claimed it, it leaves it out of its later pulls. The skip ends when a read of the board that Rigger begins after setting the card aside finds the card in a column other than the one Rigger last knew it in. That column is the one Rigger read when it claimed the card, as changed by each of the run's own column changes of it that the board accepted. A read begun after setting the card aside that finds it in Ready ends the skip where the column Rigger last knew it in is another. The skip of a card the run set aside on escalating it also ends when a read begun after the owner answered that escalation finds the escalation label gone. A column change undone before Rigger next reads the board can go unseen, and the card then stays skipped. | the engine | the test suite | |
| R-SCHED-64 | While a declared clock trigger keeps `rigger run` up, Rigger acts on the owner's answer to an escalation of a card no later than `R-SCHED-29`'s bound, counted from the owner's removal of the label. Acting on it is answering the card as Rigger answers any card in its column. The bound runs only while all of these hold: | the engine | the test suite |  |
| R-SCHED-66 | — the run holds no claim on that card; | the engine | the test suite |  |
| R-SCHED-67 | — admission is open; | the engine | the test suite |  |
| R-SCHED-68 | — a slot is free. | the engine | the test suite |  |
| R-SCHED-65 | In a `rigger run` with no clock trigger declared, Rigger acts on the owner's answer to an escalation of a card, as `R-SCHED-64` defines acting on it, at the run's first pull where all of these hold. Where the run begins no such pull, the next invocation's first such pull acts on it: | the engine | the test suite |  |
| R-SCHED-69 | — the pull begins after the owner removes the label; | the engine | the test suite |  |
| R-SCHED-70 | — admission is open; | the engine | the test suite |  |
| R-SCHED-71 | — a slot is free for the pull. | the engine | the test suite |  |
| R-SCHED-72 | On Linux, WSL2 included, where `rigger.service` is loaded, `rigger doctor` prints one line for the unit, which passes where all of these hold. The passing line names the unit, its program, its stop timeout and the exit bound that `ARCHITECTURE.md`'s "Supervising `run`" names. | the engine | the test suite | D39 |
| R-SCHED-73 | — every value `doctor`'s check of the unit reads is read: the unit's program, its stop timeout, whether it is enabled, its state and result, and whether the owner's user lingers; | the engine | the test suite | D39 |
| R-SCHED-74 | — the unit is enabled; | the engine | the test suite | D39 |
| R-SCHED-75 | — lingering is on for the owner's user; | the engine | the test suite | D39 |
| R-SCHED-128 | — no other row of `doctor`'s check of the unit names a fault for it: `R-SCHED-76`, `R-SCHED-77`, `R-SCHED-79` to `R-SCHED-81`, `R-SCHED-83`, `R-SCHED-97` to `R-SCHED-99`, `R-SCHED-109`, `R-SCHED-110`, `R-SCHED-130` or `R-SCHED-141`. | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-76 | On Linux, WSL2 included, where `rigger.service` is loaded and not enabled, `rigger doctor`'s line for the unit fails and names that the unit is not enabled. | the engine | the test suite | D39 |
| R-SCHED-77 | On Linux, WSL2 included, where `rigger.service` is loaded and lingering is off for the owner's user, `rigger doctor`'s line for the unit fails and names that lingering is off. | the engine | the test suite | D39 |
| R-SCHED-97 | On Linux, WSL2 included, where the loaded `rigger.service`'s program lies inside the target, `rigger doctor`'s line for the unit fails and names that the program and the target share a tree. The target is the repository `rigger doctor` runs against. | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-98 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold, and names that the program and the target share a tree. That fault is the one `R-SCHED-97` names, and where both rows hold the line names it once. The program's path here is its real path, every symbolic link resolved. The target's path is its path resolved as far as it exists, with the rest carried across unresolved. Its cases are in `### R-SCHED-98 — A target inside the installed package that holds the unit's program`: | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-104 | — `rigger.service` is loaded; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-105 | — its program lies inside an installed Rigger package. That package is the nearest directory above the program whose last three path segments are `node_modules`, `@williacj` and `rigger`, where two things hold. Its `package.json` parses to an object whose `name` is exactly the string `"@williacj/rigger"`, and no segment of its path is `_npx`; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-106 | — the target is that package's root, or lies beneath it. | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-99 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold. The line names the program as the unit gives it, and why its real path could not be resolved: | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-107 | — `rigger.service` is loaded; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-111 | — `rigger doctor` reads its program; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-108 | — it cannot resolve the program's real path. | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-109 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold. The line names why the `package.json` could not be read or parsed: | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-112 | — `rigger.service` is loaded; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-113 | — `rigger doctor` reads its program; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-114 | — the program's real path resolves; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-120 | — a directory above that real path is the nearest one `R-SCHED-105` names; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-115 | — that directory's `package.json` cannot be read or parsed. | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-110 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold. The line names why the package's name could not be read: | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-116 | — `rigger.service` is loaded; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-117 | — `rigger doctor` reads its program; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-118 | — the program's real path resolves; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-121 | — a directory above that real path is the nearest one `R-SCHED-105` names; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-119 | — that directory's `package.json` parses to `null`. | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-141 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold, and names that the unit's program lies in no installed Rigger package. The program's path here is its real path, every symbolic link resolved. The arguments the unit's `ExecStart` passes the program do not change whether this fault holds. Its cases are in `### R-SCHED-141 — A unit's program in no installed Rigger package`: | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-123 | — `rigger.service` is loaded; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-124 | — `rigger doctor` reads its program; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-125 | — the program's real path resolves; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-126 | — where a directory above that real path is the nearest one `R-SCHED-105` names, that directory's `package.json` is read and parses to a value other than `null`; | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-127 | — the program lies inside no installed Rigger package, as `R-SCHED-105` defines one. | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-79 | On Linux, WSL2 included, where the loaded `rigger.service`'s stop timeout is below the exit bound that `ARCHITECTURE.md`'s "Supervising `run`" names, `rigger doctor`'s line for the unit fails and names both values. | the engine | the test suite | D39 |
| R-SCHED-80 | On Linux, WSL2 included, where the loaded `rigger.service` has failed at systemd's start limit, `rigger doctor`'s line for the unit fails. The line names the unit's result, and that a start after the limit's interval, or `systemctl --user reset-failed`, lets it start again. | the engine | the test suite | D39 |
| R-SCHED-81 | On Linux, WSL2 included, `rigger doctor`'s line for the unit neither passes nor fails where all of these hold. The line names each value it could not read, and why: | the engine | the test suite | D39 |
| R-SCHED-87 | — `rigger.service` is loaded; | the engine | the test suite | D39 |
| R-SCHED-88 | — one or more of the values `R-SCHED-73` lists cannot be read; | the engine | the test suite | D39 |
| R-SCHED-129 | — no value `rigger doctor` read shows a fault `R-SCHED-76`, `R-SCHED-77`, `R-SCHED-79`, `R-SCHED-80`, `R-SCHED-97` or `R-SCHED-98` name, and none of `R-SCHED-99`, `R-SCHED-109`, `R-SCHED-110` and `R-SCHED-141` names a fault. | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-130 | On Linux, WSL2 included, where `rigger.service` is loaded and two or more faults hold, `rigger doctor`'s line for the unit fails and names each of them. The faults counted are those the values `rigger doctor` read show under `R-SCHED-76`, `R-SCHED-77`, `R-SCHED-79`, `R-SCHED-80`, `R-SCHED-97` and `R-SCHED-98`, and those `R-SCHED-99`, `R-SCHED-109`, `R-SCHED-110` and `R-SCHED-141` name. | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-83 | On Linux, WSL2 included, `rigger doctor`'s line for the unit fails where all of these hold. The line names each fault the read values show, and each value it could not read and why: | the engine | the test suite | D39 |
| R-SCHED-90 | — `rigger.service` is loaded; | the engine | the test suite | D39 |
| R-SCHED-91 | — one or more of the values `R-SCHED-73` lists cannot be read; | the engine | the test suite | D39 |
| R-SCHED-131 | — the values `rigger doctor` read show one or more of the faults `R-SCHED-76`, `R-SCHED-77`, `R-SCHED-79`, `R-SCHED-80`, `R-SCHED-97` and `R-SCHED-98` name, or one of `R-SCHED-99`, `R-SCHED-109`, `R-SCHED-110` and `R-SCHED-141` names a fault. | the engine | the test suite | D39, R-SAFE-5 |
| R-SCHED-84 | On Linux, WSL2 included, where `rigger doctor` establishes that no `rigger.service` is loaded, or that no systemd user manager runs, it prints no line for the unit. | the engine | the test suite | D39 |
| R-SCHED-93 | On Linux, WSL2 included, `rigger doctor` prints one line for the unit, which neither passes nor fails and names why, where all of these hold, as where the query for the unit fails before its load state is known: | the engine | the test suite | D39 |
| R-SCHED-94 | — `rigger doctor` does not establish that `rigger.service` is loaded; | the engine | the test suite | D39 |
| R-SCHED-95 | — it does not establish that no `rigger.service` is loaded; | the engine | the test suite | D39 |
| R-SCHED-96 | — it does not establish that no systemd user manager runs. | the engine | the test suite | D39 |
| R-SCHED-85 | On every platform other than Linux and WSL2, `rigger doctor` prints no line for the unit. | the engine | the test suite | D39 |

### R-SCHED-23 — The status issue and admission

| What closed admission | The status issue | What follows | Scope |
|---|---|---|---|
| Rigger | open | admission stays closed | in |
| Rigger | closed by the owner | admission reopens, and Rigger records the issue's close as what reopened it | in |
| Rigger | closed by another account with write or triage access | admission reopens, as the owner's act | in |
| Rigger | closed by a closing keyword in a merged pull request | admission reopens, as the owner's act | in |
| Rigger | closed by a board workflow, such as "Auto-close issue" | admission reopens, as the owner's act | in |
| Rigger | deleted, transferred to another repository, or never opened | admission stays closed, and Rigger opens another | in |
| Rigger | unreadable, or its read timed out | admission stays closed; Rigger claims nothing, names the issue, and reads again at the next trigger | in |
| Rigger | its opening refused, or timed out | admission stays closed; Rigger names the failure in its output and its event, and tries again at the next trigger | in |
| Rigger | opened, and adding it to the board or setting its column refused | admission stays closed; Rigger names the failure, and places it again at the next trigger | in |
| Rigger | the status label missing from the repository | — | out: these rows hold only where the repository has the status label, however it came to lack it |
| Rigger, then the owner runs `rigger resume` | open | admission reopens, and Rigger closes the issue | in |
| Rigger, then `rigger resume`, whose close of the issue is refused | open | admission reopens; `rigger resume` exits non-zero, naming the issue left open | in |
| Rigger, then `rigger resume` while the admission record cannot be read | open | admission stays closed; `rigger resume` names the record and changes nothing, and the issue stays open | in |
| Rigger, then the owner's `rigger pause` | open | admission stays closed until `rigger resume`; closing the issue alone reopens nothing | in |
| the owner's `rigger pause`, then a card's second failure the same way | opened, naming that card | admission stays closed by the owner; closing the issue reopens nothing; `rigger resume` reopens it and closes the issue | in |
| Rigger, then a second card's hold | open | admission stays closed; Rigger comments on the open issue, naming the second card | in |
| Rigger, and Rigger's state directory then lost | open | admission is open; the issue is stale, and a later hold comments on it, naming the new card | in |
| any, and an issue reopened by a person while admission is open | open | a reopened issue changes nothing while admission is open | in |
| any, and the status label copied onto another issue by a person | open | that issue is never worked, and `rigger resume` closes it too | in |
| the owner's `rigger pause` | none is opened | admission stays closed until `rigger resume` | in |
| any, and a board workflow setting the issue's column after Rigger set Owner | — | — | out: the consumer's board setting |
| any, and a notification beside the issue | — | — | out: optional, M6-11d |

### R-SCHED-15 — Merges Rigger serializes

| Merge | Scope |
|---|---|
| two merges the engine's lane makes | in |
| a person's merge while the lane merges | out: P5. The forge serializes ref updates, and Rigger cannot |
| merges by two engines on one repository | out: `D11`, `R-WORK-4` |

### R-SCHED-26 — Unknown mergeability at a merge

In this table, "not merged" is the outcome Rigger records for the merge's end, `not merged`.

| The lane's reads of the pull request's mergeability, from the first | Scope |
|---|---|
| the first answers mergeable | in: Rigger reads it no more, and the merge goes on |
| the first answers conflicting | in: Rigger reads it no more, and the card's maker continues on it, under `R-CONFLICT-1` |
| unknown, then mergeable at any later read, the last included | in: the merge goes on at the pull request and head Rigger pulled |
| unknown, then conflicting at any later read, the last included | in: the card's maker continues on it, under `R-CONFLICT-1` |
| unknown on every read until one made 60 seconds or more after the first | in: not merged, and the card stays where it is |
| unknown, then a read on which Rigger answers other than a merge for another reason | in: not merged; `R-RECORD-10` names the answer |
| unknown, then a read that fails | in: not merged, and the card stays where it is |
| unknown, then the pull request at another head | in: not merged, and the card stays where it is |
| unknown, then the pull request merged | in: not merged; a later pull reads the merge, under `R-WORK-35` |
| the forge refuses the merge call because the mergeability is unknown | in: Rigger counts the refusal as a read that answers unknown. Where that read is the last, the merge ends `refused`, naming the refusal |
| another merge queued behind this one | in: it waits until this merge ends, under `R-SCHED-15` |
| unknown at a pull, before any merge starts | out: no merge starts, and a later pull reads it again |
| a merge a person makes | out: Rigger makes no merge call |

### R-SCHED-29 — The Ready cards a clock-held run pulls

Each row of this table is one state of the card and of the run. A card is in scope only where its
state matches the in-scope row at every moment from its start under `R-SCHED-29` until its bound
ends. A state matching an out-of-scope row at any moment in that span takes the card out of scope.

| A pull would claim the card | `R-SCHED-63` keeps the card skipped | Admission | A slot | Scope |
|---|---|---|---|---|
| yes | no | open | free | in |
| no | any | any | any | out: `R-CARD-7`, `R-SCHED-11`, `R-SCHED-12` and `R-SCHED-27` govern it |
| yes | yes | any | any | out: `R-SCHED-63` governs it |
| yes | no | closed | any | out: `R-SCHED-3` governs it |
| yes | no | open | none free | out |

### R-SCHED-41 — The template labels Rigger refuses

In this table, "the labels" are the labels a clock trigger's card template carries.

| The labels | What follows | Scope |
|---|---|---|
| no kind of work would select the template's card by them | Rigger refuses the configuration | in |
| two or more kinds of work would select the template's card by them | Rigger refuses the configuration | in |
| they include the status label | Rigger refuses the configuration | in |
| exactly one kind of work would select the template's card by them, and they exclude the status label | this row refuses nothing | in |

### R-SCHED-44 — A card in Ready carrying a hand label

Each row is a card in Ready that carries a hand label and that another row of this register also
reaches. Where one of the first three rows reaches the card, the first of them that does governs.
Where none of them does, `R-SCHED-44` to `R-SCHED-47` govern, beside any other row that reaches it.

| The card also | The row that governs | What `rigger plan` reports | Scope |
|---|---|---|---|
| carries the status label (`R-SCHED-27`) | `R-SCHED-27` | nothing: the item is never reported as refused | in |
| carries the escalation label (`R-ESCALATE-10`) | `R-ESCALATE-10` | the card as escalated, never as refused | in |
| carries the epic label, or no kind of work selects it (`R-SCHED-11`) | `R-SCHED-11` | nothing: the card is never reported as refused | in |
| is reached by no other row | `R-SCHED-44` to `R-SCHED-47` | the card as refused, naming each hand label it carries | in |
| has no acceptance, or one that only restates its title (`R-CARD-7`, `R-CARD-8`) | `R-SCHED-44` to `R-SCHED-47` | the card as refused, naming each hand label it carries and no other reason | in |
| is selected by two or more kinds of work (`R-SCHED-12`) | `R-SCHED-44` to `R-SCHED-47` | the card as refused, naming each hand label it carries and no other reason | in |
| carries labels selecting different tiers or providers for its maker (`R-LOOP-13`, `R-LOOP-16`) | `R-SCHED-44` to `R-SCHED-47` | the card as refused, naming each hand label it carries and no other reason | in |
| has its line of work, or a merged pull request from it, on the forge (`R-WORK-55`) | `R-SCHED-44` to `R-SCHED-47`, so Rigger escalates nothing for it | the card as refused, naming each hand label it carries and no other reason | in |
| is one a pull would not claim, the first out-of-scope row of `### R-SCHED-29 — The Ready cards a clock-held run pulls` | `R-SCHED-44` to `R-SCHED-47`, and the card is outside `R-SCHED-29`'s bound | the card as refused, naming each hand label it carries | in |
| is in Ready while admission is closed, or its record cannot be read (`R-SCHED-3`, `R-SCHED-18`) | `R-SCHED-44` to `R-SCHED-47`, beside `R-SCHED-18` for what the next run would pull | the card as refused, in every state of admission | in |
| is set aside by a clock-held run (`R-SCHED-63`) | both: the run never claims the card | the card as refused, naming each hand label it carries | in |

### R-SCHED-49 — A hand label over a card's life

In this table, "a read" is a read of the board that Rigger begins.

| The card | Rigger's next action for it, but for the hand label | What follows | Scope |
|---|---|---|---|
| in Ready, carrying a hand label at a read | any | `R-SCHED-44` to `R-SCHED-47` and their table govern it | in |
| outside Ready, carrying a hand label at a read, claimed or not | begin a maker's attempt, starting its work or continuing it | Rigger refuses it under `R-SCHED-48`; it stays in its column and is not escalated | in |
| outside Ready, carrying a hand label at a read, claimed or not | dispatch its judges, merge it, or move it | Rigger answers it as any other card, under `R-SCHED-49` | in |
| claimed before the first read that found its hand label, with an attempt running | any | that attempt runs to its end, its steps and its maker included; Rigger's next action after it follows the rows above | in |
| carrying no hand label at a read, because a person removed the label or the configuration stopped declaring it | any | Rigger answers it as any other card from that read on, and pulls it from Ready as any other card | in |
| a label added or removed after Rigger's last read | any | — | out: Rigger answers the card from the last read it made, and the next read finds the change |

### R-SCHED-56 — The state of a consumer check

The consumer's own checks are the ones `R-GATE-8` names. The forge owns each check's state, and Rigger reads it there (`D16`).

| What the forge shows for the check at the head | The check's state | Scope |
|---|---|---|
| its latest run completed, with a conclusion of success, neutral or skipped | passed | in |
| its latest run completed, with any other conclusion | failed | in |
| its latest run not yet completed | neither passed nor failed | in |
| a commit status of success | passed | in |
| a commit status of failure or error | failed | in |
| a commit status of pending | neither passed nor failed | in |
| no run and no status | neither passed nor failed | in |
| a run and a commit status of the same name | failed where either failed; otherwise neither where either is neither; otherwise passed | in |
| a check the base branch's rules do not require | — | out: it is none of the consumer's own checks |
| the gate's own check | — | out: `R-GATE-5` to `R-GATE-7` govern what it answers |

### R-SCHED-57 — A no-clock run held up by a card waiting on its checks

In this table, "the card" is a card waiting on its checks for which `R-SCHED-58` to `R-SCHED-61` hold.

| At a drain of a run with no clock trigger declared | What follows | Scope |
|---|---|---|
| no card waits on its checks | the run ends | in |
| the card | the run stays up, and reads the board again within its interval (`R-SCHED-62`) | in |
| the card, whose checks then all pass | Rigger merges it under `R-SCHED-62`, and the run ends at the first drain at which no such card remains | in |
| the card, one of whose checks then fails | Rigger escalates it under `R-ESCALATE-28`, and it holds the run up no longer | in |
| the card, whose wait then reaches the bound | Rigger escalates it under `R-ESCALATE-29`, and it holds the run up no longer | in |
| the card, whose head or acceptance then changes | it waits on its checks no longer, and Rigger answers it as any card whose verdicts are stale | in |
| the card, whose escalation the forge then refuses | the run sets it aside, and it holds the run up no longer | in |
| the card, while a read of the board fails | the run stays up until the card's wait, as Rigger last read it, reaches the bound | in |
| a card waiting on its checks that carries the escalation label, or that the run set aside and that has carried no escalation label since, or any card while admission is closed | it holds the run up not at all | in |
| a card the run set aside that carried the escalation label then or after, whoever added it, once a read of the board finds the label gone | it waits on its checks as any card does, and holds the run up while `R-SCHED-58` to `R-SCHED-61` hold for it | in |
| the card, and a pull while the run stays up finds a card in Ready and a slot free | Rigger claims the Ready card under `R-SCHED-6` | in |
| a signal, or the owner unloading the launchd job or stopping the systemd unit | — | out: the signal ends the run, whatever holds it up |
| `rigger once` | — | out: `once` ends after its one card |
| a clock trigger declared | — | out: `R-SCHED-28` keeps the run up |

### R-SCHED-62 — How soon a card whose checks pass merges

The bound runs from the moment the card's checks have all passed, except where a row below moves its start.

| When the checks all pass | Where the bound runs from | Scope |
|---|---|---|
| the run holds no claim, and no row below applies | the checks passing | in |
| the run holds a claim | the end of the first of its claims to end after the checks pass | in |
| a read of the board fails | the next read of the board that succeeds | in |
| the card carries the escalation label | the owner's removal of the label (`R-ESCALATE-11`) | in |
| the forge reads the pull request's mergeability as unknown | — | out: `R-SCHED-26` governs it |
| the forge reads the pull request as conflicting | — | out: `R-CONFLICT-1` governs it |
| admission is closed | — | out: `R-SCHED-3` governs it |
| a clock-held run keeps the card skipped | — | out: `R-SCHED-63` governs it |
| a run with no clock trigger declared set the card aside, the card carried the escalation label then or after, whoever added it, and the owner then removed the label | the run's first pull begun after the removal with admission open and a slot free | in |
| a run with no clock trigger declared set the card aside, and the card has carried no escalation label since | — | out: the card stays skipped for that run's life, and a later invocation reads it again |
| no run is up | — | out: nothing reads the board until the next invocation starts |
| the head or the acceptance changes after the checks pass | — | out: the verdicts are stale (`R-GATE-7`) |
| the forge refuses the merge | — | out: `R-RECORD-10` names why |
| a person merges the pull request | — | out: `R-WORK-35` governs it |


### R-SCHED-98 — A target inside the installed package that holds the unit's program

Each row has `rigger.service` loaded and its program read; `R-SCHED-81`, `R-SCHED-83`, `R-SCHED-84` and `R-SCHED-93` govern a line where either is not so. The program's path is its real path, every symbolic link resolved. A target whose path cannot be resolved whole adds no fault of its own: each row reads its path resolved as far as it exists, with the rest carried across unresolved.

"The candidate" is the nearest directory above the program's real path whose last three path segments are `node_modules`, `@williacj` and `rigger`. Only the candidate decides; a farther directory with those segments is never consulted. A cell reading "any" does not change the outcome, and "—" is not reached. Each outcome says which of `R-SCHED-98`, `R-SCHED-99`, `R-SCHED-109` and `R-SCHED-110` name a fault, and where `R-SCHED-97` names the same shared-tree fault. Elsewhere `R-SCHED-97` holds as its own row gives. A fault another row names is named beside these (`R-SCHED-130`).

| The program's real path | The candidate's `package.json` | A segment of the candidate's path is `_npx` | The target, against the candidate | The program, against the target | Outcome |
|---|---|---|---|---|---|
| cannot be resolved | — | — | — | any | in: `R-SCHED-99`'s fault holds, and the line fails, naming the program as the unit gives it and why its real path could not be resolved |
| resolves | there is no candidate | — | — | any | in: none of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` names a fault |
| resolves | cannot be read or parsed | any | any | any | in: `R-SCHED-109`'s fault holds, and the line fails, naming why |
| resolves | parses to `null` | any | any | any | in: `R-SCHED-110`'s fault holds, and the line fails, naming why the package's name could not be read |
| resolves | parses to an array, a string, a number or a boolean | any | any | any | in: none of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` names a fault |
| resolves | parses to an object with no `name`, or with a `name` that is not a string | any | any | any | in: none of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` names a fault |
| resolves | parses to an object whose `name` is a string other than exactly `"@williacj/rigger"`, one differing only in case included | any | any | any | in: none of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` names a fault |
| resolves | parses to an object whose `name` is exactly `"@williacj/rigger"` | yes | any | any | in: none of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` names a fault |
| resolves | parses to an object whose `name` is exactly `"@williacj/rigger"` | no | is its root | inside it, as it always is here | in: `R-SCHED-98`'s fault holds, and the line fails. `R-SCHED-97`'s holds too, and the line names the one fault once |
| resolves | parses to an object whose `name` is exactly `"@williacj/rigger"` | no | lies strictly beneath its root | not inside it | in: `R-SCHED-98`'s fault holds, and the line fails |
| resolves | parses to an object whose `name` is exactly `"@williacj/rigger"` | no | lies strictly beneath its root | inside it | in: `R-SCHED-98`'s fault holds, and the line fails. `R-SCHED-97`'s holds too, and the line names the one fault once |
| resolves | parses to an object whose `name` is exactly `"@williacj/rigger"` | no | strictly contains its root | inside it, as it always is here | in: `R-SCHED-98` names no fault; `R-SCHED-97`'s holds, and the line fails |
| resolves | parses to an object whose `name` is exactly `"@williacj/rigger"` | no | is not its root, and neither lies beneath it nor contains it | not inside it, as it never is here | in: none of `R-SCHED-98`, `R-SCHED-109` and `R-SCHED-110` names a fault, and nor does `R-SCHED-97` |

Instances of the rows, which add no condition:

- A project's `<project>/node_modules/@williacj/rigger`, a global install's `<prefix>/lib/node_modules/@williacj/rigger` and pnpm's `node_modules/.pnpm/<entry>/node_modules/@williacj/rigger` are each a candidate.
- A program reached through a link such as `<prefix>/bin/rigger`, and a target reached through a link, take the rows for their real paths.
- A program in a git checkout, or an interpreter such as `node` whatever script its arguments name, has no candidate where no directory above it has those last three path segments.
- An npx cache puts `_npx` in the candidate's path.

### R-SCHED-141 — A unit's program in no installed Rigger package

The rows below are an ordered list. A program meets the first row whose condition it satisfies, and takes that row's outcome; no later row is read. The last row meets every program the rows above it leave, so every program meets exactly one row.

Each row has `rigger.service` loaded. `R-SCHED-84`, `R-SCHED-85` and `R-SCHED-93` govern the line where the unit is not loaded or no systemd user manager runs. They also govern it where the unit's load state is not known, or the platform is not Linux, and `R-SCHED-141` names no fault there.

"Holds" means `R-SCHED-141`'s fault holds, and the line fails. "Does not hold" means `R-SCHED-141` names no fault, and the line takes the outcome the other rows give it. The program is the loaded unit's program, and its path is its real path, every symbolic link resolved. The arguments the unit's `ExecStart` passes the program do not change which row it meets.

"The candidate" is the nearest directory above the program's real path whose last three path segments are `node_modules`, `@williacj` and `rigger`. Only the candidate decides; a farther directory with those segments is never consulted. Whether the candidate is an installed Rigger package is as `R-SCHED-105` defines it.

An example under a row is a program that satisfies no condition above that row. A like program that satisfies an earlier condition meets that earlier row.

| Order | Condition | Outcome | Examples |
|---|---|---|---|
| 1 | the unit's program cannot be read | in: does not hold; `R-SCHED-81` or `R-SCHED-83` governs the line | — |
| 2 | its real path cannot be resolved | in: does not hold; the line fails as `R-SCHED-99` gives | the `rigger` a `yarn dlx` run executed, its path read outside that run's process, in the layout #1700's report measured |
| 3 | there is a candidate, and its `package.json` cannot be read or parsed | in: does not hold; the line fails as `R-SCHED-109` gives | the same where the candidate's path has an `_npx` segment |
| 4 | there is a candidate, and its `package.json` parses to `null` | in: does not hold; the line fails as `R-SCHED-110` gives | the same where the candidate's path has an `_npx` segment |
| 5 | there is a candidate, and a segment of its path is `_npx` | in: holds | npm's one-off run cache; a checkout whose nearest candidate's path has an `_npx` segment, its `package.json` naming `"@williacj/rigger"`; a valid outer package behind an `_npx` candidate whose `package.json` parses to a value other than `null` |
| 6 | there is a candidate, and its `package.json` parses to anything but an object whose `name` is exactly the string `"@williacj/rigger"` | in: holds | an array, a string, a number or a boolean; an object with no `name`, or a `name` that is not a string; a `name` differing only in case |
| 7 | there is a candidate | in: does not hold | a project's `<project>/node_modules/@williacj/rigger`; a global install's `<prefix>/lib/node_modules/@williacj/rigger`; pnpm's `node_modules/.pnpm/<entry>/node_modules/@williacj/rigger`; `<prefix>/bin/rigger` linking into one of those. Also a git checkout cloned to `<dir>/node_modules/@williacj/rigger`, that candidate's path having no `_npx` segment. Also the `rigger` a `pnpm dlx` or `bunx` run executed, in the layouts #1700's report measured |
| 8 | every program the rows above leave: its real path resolves and there is no candidate | in: holds | a git checkout; a link `npm link` or `npm install <folder>` left, resolving into a checkout; a launcher or interpreter, such as `/usr/bin/env` in `ExecStart=/usr/bin/env rigger run`, or `node`; any other program, such as `/usr/bin/sleep`. Also a runner's own command, `pnpm`, `yarn` or `bunx`, and the shim a `pnpm dlx` run wrote, in the layouts #1700's report measured. Also the shim a `yarn dlx` run wrote, read during that run, as that report measured it |

The target changes no row's outcome. Beside the order, the line's faults combine as these two rules give:

- Where row 5, 6 or 8 holds and the program lies inside the target, the line fails and names `R-SCHED-97`'s fault and `R-SCHED-141`'s fault, each once.
- Where row 5, 6 or 8 holds and the program does not lie inside the target, `R-SCHED-97` names no fault, wherever the target lies.

Row 7's outcome rests on the candidate's path and `package.json` alone, and `_npx` is the only cache segment the rows name. Each layout #1700's report measured meets the first row whose condition it satisfies, as every program does. That report is `docs/spikes/one-off-runner-layouts.md`. Whether a one-off runner's cache that report did not measure needs an outcome other than the one the rows give it is out of scope here. Such caches include those of another runner, of another major version of a measured runner, of a measured runner configured to another path, and of any runner on a host other than WSL2. Rows 5 and 8 still decide npm's one-off run cache and a git checkout.

## R-WORK — isolation and exclusivity

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-WORK-2 | At most one actor mutates a card's board state or its workspace at any moment. | the engine | the event record, by two writers on one card | D11 |
| R-WORK-3 | A card's workspace and its line of work are derivable from the card, so the same card always yields the same ones. The rule that derives them is the consumer's. | the engine | the test suite | |
| R-WORK-4 | One engine at a time has sole control of a repository's board and its workspaces. Two engines never work one repository. | the consumer's configuration | nothing yet | |
| R-WORK-5 | Rigger keeps the board current as a card progresses, because the board is what a restart reads. | the engine | the event record, by a transition the board never received | D1 |
| R-WORK-6 | A card's work is delivered as a change a judge can read and rule on before it lands, never as a change already in place. | the engine | the repository's history, against the record | |
| R-WORK-7 | Rigger works the board the consumer's configuration names, and no other, whichever user or organisation owns it. | the engine | the test suite | |
| R-WORK-8 | Two engines never share one board. A board Rigger works holds no issue or pull request of any repository but the one Rigger works, whether or not an engine works that other repository. | the consumer's configuration | `rigger doctor`, by an issue or pull request of another repository on the board | |
| R-WORK-9 | Rigger refuses a configuration whose rule could derive one workspace, or one line of work, for two different cards. The refusal names the rule. | the config validator | the test suite | |
| R-WORK-10 | An attempt that starts a card's work from the beginning runs in a workspace holding the repository's main line as the forge held it when the workspace was made. That workspace holds nothing an earlier attempt left. | the engine | the test suite | D1 |
| R-WORK-12 | No two dispatches use one workspace at once, whether they work one card or two. | the engine | the event record, by two dispatches naming one workspace over overlapping intervals | |
| R-WORK-13 | Where a directory is at a card's workspace path and any condition below does not hold, Rigger fails the attempt, names the path, and changes nothing. Rigger replaces that directory only when all of these hold: | the engine | the test suite | |
| R-WORK-14 | — the directory is a worktree added to the repository Rigger works, and not that repository's main worktree, the one its added worktrees belong to; | the engine | the test suite | |
| R-WORK-15 | — the line of work the worktree holds is exactly the card's; | the engine | the test suite | |
| R-WORK-16 | — it is not the worktree Rigger was handed as the repository, whatever line of work that worktree holds; | the engine | the test suite | |
| R-WORK-17 | — no other worktree of the repository, the handed one included, lies inside it. | the engine | the test suite | |
| R-WORK-18 | Rigger moves a card to review only once its maker has exited successfully and the forge holds an open pull request from the card's line of work. Except as `R-LOOP-21` to `R-LOOP-24` give, a maker that exits successfully with no such pull request leaves the card where it was, and Rigger names the card and why. | the engine | the test suite | |
| R-WORK-20 | Where a directory is at the path of the directory Rigger makes for a judge's dispatch, and any condition below does not hold, Rigger dispatches no judge there, names the path, and changes nothing. Rigger replaces that directory only when all of these hold: | the engine | the test suite | |
| R-WORK-21 | — everything in it is a worktree added to the repository Rigger works, each at a detached commit; | the engine | the test suite | |
| R-WORK-22 | — none of them is the worktree Rigger was handed as the repository; | the engine | the test suite | |
| R-WORK-23 | — no other worktree of the repository lies inside it. | the engine | the test suite | |
| R-WORK-24 | Rigger does a card in review again from the beginning where the forge holds no pull request from the card's line of work, open or merged, and not the line of work itself. The card shows coding while it is done again. | the engine | the test suite | D1 |
| R-WORK-25 | An attempt that continues a card's work, rather than starting it from the beginning, runs in a workspace holding the card's line of work as the forge held it when the workspace was made. That workspace holds nothing an earlier attempt left that the forge does not hold. The states it covers are in `### R-WORK-25 — Continuing workspace states`. | the engine | the test suite | |
| R-WORK-26 | Where a directory is at the path of a role's scratch directory for a card, and any condition below does not hold, Rigger dispatches no role with that directory, names the path, and changes nothing. Rigger replaces that directory only when all of these hold: | the engine | the test suite | |
| R-WORK-27 | — it is a directory and not a symbolic link, and so are the card's directory above it and the directory named `scratch` under the worktree root; | the engine | the test suite | |
| R-WORK-28 | — it lies in no git checkout, and no git checkout lies in it; | the engine | the test suite | |
| R-WORK-29 | — it is no worktree of the repository Rigger works, lies in none, and holds none. | the engine | the test suite | |
| R-WORK-31 | A session Rigger dispatches leaves no file of its own outside its dispatch's directory and its scratch directory, read on real paths once the session's process has ended. Its bound is in `### R-WORK-31 — Where a dispatched session's files land`. | the engine | the test suite | |
| R-WORK-32 | Where a directory is at the path Rigger makes for the dispatch of a role an escalation goes to, Rigger replaces it only when `R-WORK-21` to `R-WORK-23` all hold of it. Otherwise Rigger dispatches no role there, names the path, and changes nothing. | the engine | the test suite | |
| R-WORK-35 | Before Rigger moves a card to Done for its merged pull request, whoever merged it, Rigger removes the card's directories. They are its workspace and each directory under `judges/<topic>`, `escalations/<topic>` and `scratch/<topic>` for the card's topic, whichever role it is named for. Rigger removes each only where `R-WORK-13`, `R-WORK-20`, `R-WORK-26` or `R-WORK-32` lets Rigger replace it, and otherwise names the path and leaves it. Rigger moves the card to Done only once no removal failed, and a path left under those rows is no failure. Where a removal failed, the card stays where it is, and Rigger names each path that remains. The states it covers are in `### R-WORK-35 — When a merged card's directories are removed`. | the engine | the test suite | |
| R-WORK-42 | A maker Rigger dispatches, on any provider Rigger ships and on each host Rigger supports, can commit to its card's line of work and push that line, under the settings `rigger init` gives a consumer. | the engine | the test suite | |
| R-WORK-44 | Once a dispatch has ended, and before Rigger acts on its outcome, Rigger removes the dispatch's scratch directory and every leftover in it, whatever role the dispatch was for. A leftover is anything under that directory, a git repository among them, that was not there when the dispatch began. Rigger removes a git checkout, or a worktree of the repository Rigger works, only where it shows that the dispatch made it. A dispatch has ended once Rigger has ended its processes, or recorded those it could not end, as `R-STATE-17`, `R-STATE-19` and `R-STATE-29` oblige. Rigger retains only what a row of `### R-WORK-44 — A dispatch's scratch directory once it ends` retains. | the engine | the test suite | |
| R-WORK-67 | Once a dispatch has ended, and before Rigger acts on its outcome, Rigger removes the dispatch's scratch directory and every leftover in it, whatever role the dispatch was for. A leftover is anything under that directory, a git repository among them, that was not there when the dispatch began. Rigger removes a git checkout, or a worktree of the repository Rigger works, only where it shows that the dispatch made it. A dispatch has ended once Rigger has ended its processes, or recorded those it could not end, as `R-STATE-17`, `R-STATE-19` and `R-STATE-29` oblige. Rigger retains only what a row of `### R-WORK-67 — A dispatch's scratch directory once it ends` retains. | the engine | the test suite | |
| R-WORK-45 | A dispatch's scratch directory holds nothing an earlier dispatch left when the dispatch begins, whichever card or role the earlier dispatch was for. Rigger refuses no dispatch on account of anything an earlier dispatch left under its scratch directory, whether Rigger removed it, failed to remove it, or retains it. | the engine | the test suite | |
| R-WORK-46 | Rigger names each leftover it retains under `R-WORK-44`, with its card, its role and the row that retains it, in its output and in the event record at the end of the dispatch that left it. Except for one that the row retaining it leaves for a person, Rigger tries again to remove each such leftover before it next dispatches any role for that card. It also tries again before `R-WORK-35` or `R-WORK-56` removes the card's directories. | the engine | the test suite | |
| R-WORK-47 | Once each dispatch of a card has ended, Rigger keeps no more under the worktree root for that card than what follows, however many dispatches the card has had. That is its workspace, one directory for each judge role and each escalation role dispatched for it, and the leftovers `### R-WORK-44 — A dispatch's scratch directory once it ends` retains. The directories on the path to each of them count among it. | the engine | the test suite | |
| R-WORK-48 | Where a card stops being worked in a way `### R-WORK-48 — A card's directories once it stops being worked` names, Rigger removes or retains each directory it made for the card as that table states. Rigger keeps a retained one only until the event that table names. | the engine | the test suite | |
| R-WORK-49 | `rigger doctor` names each directory under the worktree root that Rigger retains under either `### R-WORK-44 — A dispatch's scratch directory once it ends` or `### R-WORK-48 — A card's directories once it stops being worked`. It names one only while no dispatch of its card runs, with the card where the board holds it and the row that retains it. A directory it names leaves `doctor`'s exit status as it is. | the engine | the test suite | |
| R-WORK-50 | A maker Rigger dispatches, on any provider Rigger ships and on each host Rigger supports, can bring its card's line of work up to date, under the settings Rigger gives a consumer for that provider. A line of work is up to date where it contains the head commit of the repository's main line, as the forge held it when the maker read it. Its states are in `### R-WORK-50 — Bringing a line of work up to date`. | the engine | the test suite | |
| R-WORK-51 | A maker bringing its card's line of work up to date replaces no commit the forge already holds on that line. The line it pushes contains every commit the forge held on it when the maker began. | the role prompt, and the settings Rigger gives a consumer | the test suite | |
| R-WORK-52 | A maker bringing its card's line of work up to date changes no line of work on the forge but its card's, and pushes nothing to the repository's main line. | the role prompt, and the settings Rigger gives a consumer | the test suite | |
| R-WORK-53 | A maker Rigger dispatches, on any provider Rigger ships and on each host Rigger supports, can replace the body of the open pull request from its card's line of work, under the settings Rigger gives a consumer for that provider. Its states are in `### R-WORK-53 — Replacing a pull request's body`. | the engine | the test suite | |
| R-WORK-54 | A maker changes nothing of any pull request except the body of the open one from its card's line of work, beyond what opening that pull request sets (`R-WORK-18`) and the commits it pushes to that line. Instances of what stays unchanged are a pull request's title, base, state, draft status, labels, reviewers, assignees, milestone, projects, auto-merge setting and whether maintainers may edit it. A comment on a pull request is outside this row. | the engine, and the role prompt | the test suite, for a change the maker asks its agent CLI for; nothing could for code the maker writes and runs, which acts with the consumer's own credentials (`R-SAFE-4`) | |
| R-WORK-55 | Except as `R-WORK-57` gives, Rigger never starts a card's work from the beginning while the forge holds the card's line of work, or a merged pull request from it. It refuses the card, naming it and what the forge holds. | the engine | the test suite | D10 |
| R-WORK-56 | Except as `R-WORK-59` defers it, before Rigger acts on a closed card satisfying `R-WORK-37` to `R-WORK-40`, it removes the card's directories as `R-WORK-35` names them. It leaves and names each directory that `R-WORK-35` does not let it remove. Where removal fails, Rigger names each remaining path and performs the following action. The states it covers are in `### R-WORK-56 — When a closed card's directories are removed`, and it binds a card where all of these hold: | the engine | the test suite | |
| R-WORK-37 | — the card is in review or in the owner's column; | the engine | the test suite | |
| R-WORK-38 | — the card carries no escalation label; | the engine | the test suite | |
| R-WORK-39 | — the forge holds a pull request from the card's line of work closed without merging, and none from it open or merged; | the engine | the test suite | |
| R-WORK-40 | — no dispatch of the card runs. | the engine | the test suite | |
| R-WORK-59 | In a no-clock `run`, Rigger defers a removal under `R-WORK-56`, and its following action, to the next invocation where any one of these holds: | the engine | the test suite |  |
| R-WORK-60 | — Rigger already began that same removal action in this invocation. A new closed pull request number, a changed head, or an owner's answer given since Rigger began it makes a different removal action; | the engine | the test suite |  |
| R-WORK-61 | — `R-LOOP-19` bars the following maker; | the engine | the test suite |  |
| R-WORK-62 | — Rigger could not read whether a prior non-zero maker left its line or a pull request on the forge. | the engine | the test suite |  |
| R-WORK-57 | Rigger dispatches a maker for a card where all of these hold. `R-WORK-66` says where that maker starts, and `### R-WORK-57 — Where an answered card's maker starts` gives its states: | the engine | the test suite | D1 |
| R-WORK-63 | — the card is in Ready, in coding, in review or in the owner's column; | the engine | the test suite |  |
| R-WORK-64 | — the owner has answered the card's latest escalation, and no maker for the card has been dispatched since that answer; | the engine | the test suite |  |
| R-WORK-65 | — the forge holds no open or merged pull request from the card's line of work. | the engine | the test suite |  |
| R-WORK-66 | Where the forge holds no line of work for a card `R-WORK-57` binds, or holds it at the head of a pull request from it closed without merging, its maker starts the card's work from the beginning. Its line of work then replaces the earlier one on the forge. Otherwise the maker continues from the line of work as the forge holds it, and opens a pull request from it. | the engine | the test suite | D1 |
| R-WORK-67 | Once a judge's dispatch has ended, and before Rigger acts on its outcome, Rigger removes every leftover in the directory it made for that dispatch. A leftover there is anything at any depth in that directory, outside the worktrees Rigger made in it, that was not there when the dispatch began. Rigger never removes a git checkout, or a worktree of the repository Rigger works, that it did not make there itself. Rigger names each leftover it does not remove, with its card and role, in its output and in the event record. A dispatch has ended as `R-WORK-44` says. | the engine | nothing yet | |
| R-WORK-58 | Except as `R-LOOP-32` gives, after an attempt that continues a card's work, where the maker exits successfully, Rigger moves the card to review and decides its judges only at the head the maker left. That head is the commit at the tip of the card's line of work in its workspace when the maker exits. Rigger reads the card's pull request again 5 seconds after each read showing another head, until a read made 60 seconds or more after the first. Where no read shows the head the maker left, the card stays in coding. Rigger then names the card, the head the maker left, and the head the forge last showed. Its states are in `### R-WORK-58 — The head a continuing attempt is judged at`. | the engine | the test suite | |

### R-WORK-25 — Continuing workspace states

| What is at the workspace path | Line of work on the forge | Scope |
|---|---|---|
| nothing | at the head L2 read | in |
| the card's earlier worktree, clean | at the head | in |
| the card's earlier worktree, with uncommitted changes | at the head | in: none remains |
| the card's earlier worktree, with untracked and ignored files | at the head | in: none remains |
| the card's earlier worktree, with local commits not on the forge | at the head | in: none remains |
| nothing, but a local branch of the card's name holds commits not on the forge | at the head | in: none remains |
| any | force-moved, so the earlier worktree's commits are not its ancestors | in: the workspace holds the forge's tip |
| any | moved since L2 read the head | in: refused, naming both SHAs; nothing changed |
| a worktree on another line of work, or a detached `HEAD` | any | in: refused under `R-WORK-13`; path named; nothing changed |
| a directory `R-WORK-13` refuses | any | in: refused; path named; nothing changed |
| the card's branch checked out in a worktree elsewhere | at the head | in: refused, naming that worktree |
| any | deleted after L2 read it | in: refused, naming it |
| any | the fetch fails, or times out | in: refused as an environment failure, path named |
| any | deleted before L2 read it | out: the forge closes the pull request, and `R-WORK-24` answers a start from the beginning |

### R-WORK-35 — When a merged card's directories are removed

| Situation | Scope |
|---|---|
| a merge the engine's lane makes, answered merged or already merged | in: removed before the Done move |
| a merge the engine's lane makes, answered refused or not merged | in: nothing removed; removed once a later pull reads the pull request as merged |
| a merge the engine's lane makes that fails | in: nothing removed; removed once a later pull reads the pull request as merged |
| Rigger cannot record the end of a merge the engine's lane makes | in: nothing removed; removed once a later pull reads the merge |
| merged by a person while the engine runs, or while it is stopped | in: removed at the next pull that reads the merge |
| the engine killed between the merge and the removal | in: the card stays where it is; removed at a later pull that reads the merge |
| a removal failing after another of the card's directories was removed | in: the card stays where it is; each remaining path named; a later pull removes them |
| a removal failing partway through one directory | in: the card stays where it is; the path named; a later pull removes it where its row still lets Rigger replace it, and otherwise leaves and names it |
| a check `R-WORK-13`, `R-WORK-20`, `R-WORK-26` or `R-WORK-32` asks for that Rigger cannot make, because git or the file system gives no answer to it, or does not answer in time | in: a failed removal, not a refusal: the path left and named; the card stays where it is; a later pull removes again |
| a check `R-WORK-13`, `R-WORK-20`, `R-WORK-26` or `R-WORK-32` asks for that git or the file system answers, finding that the condition does not hold | in: a refusal: the path left and named; it does not hold back the Done move |
| a workspace directory whose `.git` entry is still there after git dropped its registration, as a removal failing partway leaves it | in: a refusal under `R-WORK-13`: the path left and named; it does not hold back the Done move |
| Rigger cannot record an event of the removal | in: the card stays where it is; Rigger says what went unrecorded; a later pull removes again |
| a second removal pass over a card already removed | in: nothing changes, and nothing fails |
| none of the card's directories exists | in: nothing changes, and nothing fails |
| a directory of the card already gone, with or without its registration | in: nothing fails; git then lists no registration of the card's whose directory is gone, unless a person locked it |
| a worktree of the card's that a person locked | in: left as it is, its lock kept, and named; the card stays where it is until the lock is lifted |
| a person moved the card to Done before Rigger read the merge | out: Rigger reads no Done card, and its directories stay |
| a Ready or Coding card whose pull request is merged | out: Rigger refuses it under `R-WORK-55`, and its directories stay |
| a pull request closed without merging, and none merged | out: `R-WORK-56` answers it |
| a dispatch of the card by a judge, or by a role an escalation goes to, still running when its pull request merges | in: removed at the first pull that reads the merge once no dispatch of the card runs |
| a process Rigger did not start working in a directory | out: removal proceeds, as it does when Rigger replaces the directory |
| a process Rigger started and could not end, working in a directory | out: removal proceeds, as for a process Rigger did not start |
| a workspace with uncommitted changes or commits not on the forge | in: removed, as `R-WORK-13` replaces it |
| a workspace path named through a symbolic link to the card's worktree, or anything else `R-WORK-13` refuses | in: as `R-WORK-13` answers it: the worktree and the link removed, or the path left and named |
| a symbolic link at the path of a judge's directory, of a scratch directory, or of the directory of a role an escalation goes to, or anything else `R-WORK-20`, `R-WORK-26` or `R-WORK-32` refuses | in: left and named |
| `judges/<topic>`, `escalations/<topic>` and `scratch/<topic>`, once empty | in: removed where each is a directory and not a symbolic link, and so is `judges`, `escalations` or `scratch` above it; otherwise left and named |
| the card's local branch | out: kept |
| output an agent CLI other than Claude Code writes outside the scratch base | out: until that adapter's spike measures it. Claude Code's lies under the dispatch's directory |

### R-WORK-31 — Where a dispatched session's files land

Claude Code's configuration home is `~/.claude` unless the consumer moves it. Each row below writes that home as `<home>`, and names each path under it from there. Each in-scope row holds for a maker in its workspace, for a judge in its `main` reaching `head`, and for a role dispatched to answer an escalation.

| What the session writes | Agent CLI | Scope |
|---|---|---|
| a tool result too large to return inline, from `Bash`, `Read` or a tool of the directory's own MCP server | Claude Code | in |
| its transcript under `<home>/projects/`, in the entry for the directory the session runs in | Claude Code | in |
| files under `/tmp/claude-<uid>/` named for the directory the session runs in | Claude Code | in |
| a background task's output | Claude Code | in |
| any other path under `<home>` that a session creates or changes | Claude Code | in |
| the automatic memory under the session's entry in `<home>/projects/` | Claude Code | out: Rigger dispatches no session with automatic memory |
| `<home>/session-env/<session id>/` | Claude Code | out: until a card measures a route that confines it |
| a file under `<home>`, or `~/.claude.json` beside it, that every session shares and no session id or directory names, of which `~/.claude.json`, `<home>/backups/`, `<home>/history.jsonl`, `<home>/.last-cleanup` and `<home>/.last-update-result.json` are instances | Claude Code | out: no test can attribute a write to it while other sessions run |
| a file a command the agent runs writes, rather than the agent CLI itself, such as `npm`'s cache | any | out: the command's own behaviour, outside the adapter |
| a write through a symbolic link inside the dispatch's directory to a target outside it | any | out: the link is the work's, and Rigger cannot confine where it points |
| anything a session that persists writes | Claude Code | out: Rigger dispatches no session that persists |
| output from `WebFetch` or `WebSearch` | Claude Code | out: no live run here reaches the public web |
| output from `Grep`, `Glob`, the agent tool or `Workflow` | Claude Code | out: Rigger does not offer them |
| `Edit`, `Write` or `NotebookEdit` | Claude Code | out: they return no command or file output |
| what a session killed at its timeout writes | Claude Code | out: the file's place is fixed before the session ends, a judgment |
| anything | Codex | out: no claiming card yet; the home Codex keeps for the dispatch, written `<Codex home>`, lies under its scratch directory, and its linked `<Codex home>/auth.json` (#646) is the known path outside |
| anything | a Claude Code version other than the one the claiming test names | out |

### R-WORK-44 — A dispatch's scratch directory once it ends

Each row is one thing under a dispatch's scratch directory once the dispatch has ended, or one way that end or its removal goes. Each row that retains a leftover names the event that removes it.

| Situation | Scope |
|---|---|
| a dispatch of any role, on any provider Rigger ships, whose command exits on its own, runs past its time, or ends by a signal | in: its scratch directory removed, every leftover with it, before Rigger acts on the outcome |
| a dispatch whose command never started, its scratch directory made | in: its scratch directory removed; `### R-FAIL-8 — Environment failures and the hold` classes the failure as it otherwise would |
| a git repository whose git directory lies inside the scratch directory, which Rigger shows the dispatch made, with or without commits, a remote or alternates | in: removed |
| a worktree of the repository Rigger works, which Rigger shows the dispatch added under the scratch directory | in: removed, with the repository's registration of it; any branch it held kept |
| a git checkout, or a worktree of the repository Rigger works, under the scratch directory, that Rigger cannot show the dispatch made, a process outside the dispatch having put it there or Rigger being unable to tell | in: `R-WORK-26`'s outcome holds for it: Rigger dispatches no role with that directory, names the path, and changes nothing in the checkout. The scratch directory holding it is retained and left for a person, whose removal of it ends the retention. It is named under `R-WORK-46` and `R-WORK-49` |
| a worktree of another repository, or any other git checkout whose git directory lies outside the scratch directory | in: retained and left for a person, whose removal of it ends the retention; named under `R-WORK-46` and `R-WORK-49` |
| a symbolic link the session made | in: the link removed, never what it points to |
| a file a judge wrote holding its verdict, of which the verdict file M8-U192 kept by hand is an instance | in: removed with the rest; the verdict Rigger reads is the judge's marker on the pull request |
| what Rigger made in the scratch directory for the dispatch, before or while it ran | in: removed with the rest |
| anything other than a git checkout or a worktree of the repository Rigger works, put under the scratch directory by a process outside the dispatch while the dispatch ran | in: a leftover, since it was not there when the dispatch began; removed or retained as the rows above answer it |
| a git checkout, or a worktree of the repository Rigger works, at or under the scratch directory's path before the dispatch began | out of `R-WORK-44`: `R-WORK-26` answers it, so no role is dispatched with that directory, the path is named, and nothing changes |
| a removal that fails wholly or partway through, or a check that git or the file system gives no answer to, or none in time | in: each remaining path retained and named under `R-WORK-46`, and Rigger acts on the outcome as it otherwise would. The next dispatch of that card and role proceeds under `R-WORK-45`, and Rigger removes again at each event `R-WORK-46` names. The failure fails no dispatch, and counts toward no hold under `R-FAIL-8` |
| Rigger cannot record an event of the removal | in: Rigger says in its output what went unrecorded, and acts on the outcome as it otherwise would |
| a process `R-STATE-17` or `R-STATE-29` obliges Rigger to end, working in a leftover, which Rigger ends | in: the dispatch ends once that process is ended, and the leftover is then removed |
| a sign under `R-STATE-31` or `R-STATE-32` naming a process of the dispatch, its process group, its scratch directory or the dispatch, because Rigger could not end a process under `R-STATE-19` or could not read which processes worked there | in: the scratch directory retained and named, since its removal would end a sign with no read showing its processes gone. Rigger removes it at the first event `R-WORK-46` names once no sign names it, as `R-STATE-35`'s start shows. Where `R-WORK-35` or `R-WORK-56` removes the card's directories first, `### R-WORK-35`'s table answers it as a process in a directory |
| a process `R-STATE-17` does not oblige Rigger to end, working in a leftover | out: removal proceeds, as `### R-WORK-35`'s table has it for a process Rigger did not start |
| Rigger stopped, or killed outright, while the dispatch ran or after it ended and before its scratch directory was removed | in: the leftovers stay until Rigger next starts; that start ends what remains of the dispatch as `R-STATE-10` and `R-STATE-35` have it; Rigger then removes them at the first event `R-WORK-46` names |
| Rigger's own exit running past the fixed time of `R-STATE-28` before the removal | in: as for Rigger killed outright |
| a card carrying the escalation label when its dispatch ends, whoever added it | in: the scratch directory retained and named, since `R-ESCALATE-10` and `D27` rule 1 have Rigger act on no such card; removed at the first event `R-WORK-46` names after the owner removes the label, or when `R-WORK-35` removes the card's directories |
| a leftover a dispatch left before Rigger met `R-WORK-44`, of which the git repositories under a reviewer's temporary directory for card 95 of the Emend engine on 2026-11-27 are an instance | in: retained and left for a person, since Rigger cannot show which dispatch made it; named under `R-WORK-49`. No later dispatch uses its directory, and `R-WORK-45` refuses none for it. `R-WORK-35` and `R-WORK-56` answer it as `R-WORK-26` lets them |
| two dispatches of one card and role, one after the other | in: the later dispatch's scratch directory holds nothing the earlier one left, under `R-WORK-45` |
| judges of one panel running together | in: removing one judge's scratch directory changes nothing in another's |
| a file the session wrote outside its scratch directory | out: `R-WORK-31` bounds where it lands, and `R-WORK-44` removes nothing outside the scratch directory |
| anything in the directory the dispatch ran in: the card's workspace, a judge's directory, or an escalation directory | out: `R-WORK-13`, `R-WORK-20`, `R-WORK-32`, `R-WORK-35` and `R-WORK-56` answer it |

### R-WORK-67 — A dispatch's scratch directory once it ends

Each row is one thing under a dispatch's scratch directory once the dispatch has ended, or one way that end or its removal goes. Each row that retains a leftover names the event that removes it.

| Situation | Scope |
|---|---|
| a dispatch of any role, on any provider Rigger ships, whose command exits on its own, runs past its time, or ends by a signal | in: its scratch directory removed, every leftover with it, before Rigger acts on the outcome |
| a dispatch whose command never started, its scratch directory made | in: its scratch directory removed; `### R-FAIL-8 — Environment failures and the hold` classes the failure as it otherwise would |
| a git repository whose git directory lies inside the scratch directory, which Rigger shows the dispatch made, with or without commits, a remote or alternates | in: removed |
| a worktree of the repository Rigger works, which Rigger shows the dispatch added under the scratch directory | in: removed, with the repository's registration of it; any branch it held kept |
| a git checkout, or a worktree of the repository Rigger works, under the scratch directory, that Rigger cannot show the dispatch made, a process outside the dispatch having put it there or Rigger being unable to tell | in: `R-WORK-26`'s outcome holds for it: Rigger dispatches no role with that directory, names the path, and changes nothing in the checkout. The scratch directory holding it is retained and left for a person, whose removal of it ends the retention. It is named under `R-WORK-46` and `R-WORK-49` |
| a worktree of another repository, or any other git checkout whose git directory lies outside the scratch directory | in: retained and left for a person, whose removal of it ends the retention; named under `R-WORK-46` and `R-WORK-49` |
| a symbolic link the session made | in: the link removed, never what it points to |
| a file a judge wrote holding its verdict | in: removed with the rest; the verdict Rigger reads is the judge's marker on the pull request |
| what Rigger made in the scratch directory for the dispatch, before or while it ran | in: removed with the rest |
| anything other than a git checkout or a worktree of the repository Rigger works, put under the scratch directory by a process outside the dispatch while the dispatch ran | in: a leftover, since it was not there when the dispatch began; removed or retained as the rows above answer it |
| a git checkout, or a worktree of the repository Rigger works, at or under the scratch directory's path before the dispatch began | out of `R-WORK-67`: `R-WORK-26` answers it, so no role is dispatched with that directory, the path is named, and nothing changes |
| a removal that fails wholly or partway through, or a check that git or the file system gives no answer to, or none in time | in: each remaining path retained and named under `R-WORK-46`, and Rigger acts on the outcome as it otherwise would. The next dispatch of that card and role proceeds under `R-WORK-45`, and Rigger removes again at each event `R-WORK-46` names. The failure fails no dispatch, and counts toward no hold under `R-FAIL-8` |
| Rigger cannot record an event of the removal | in: Rigger says in its output what went unrecorded, and acts on the outcome as it otherwise would |
| a process `R-STATE-17` or `R-STATE-29` obliges Rigger to end, working in a leftover, which Rigger ends | in: the dispatch ends once that process is ended, and the leftover is then removed |
| a failed read under `R-STATE-41` of the dispatch, its process group or its scratch directory, which neither stands nor is settled | in: retained as for a sign in the row below, since its removal would settle that failure with no read showing its processes gone |
| a sign under `R-STATE-31` or `R-STATE-46` naming a process of the dispatch, its process group, its scratch directory or the dispatch, because Rigger could not end a process under `R-STATE-19` or could not read which processes worked there | in: the scratch directory retained and named, since its removal would end a sign with no read showing its processes gone. Rigger removes it at the first event `R-WORK-46` names once neither a sign nor such a failure names it, as `R-STATE-35`'s start or a read under `R-STATE-44` shows. Where `R-WORK-35` or `R-WORK-56` removes the card's directories first, `### R-WORK-35`'s table answers it as a process in a directory |
| a process `R-STATE-17` does not oblige Rigger to end, working in a leftover | out: removal proceeds, as `### R-WORK-35`'s table has it for a process Rigger did not start |
| Rigger stopped, or killed outright, while the dispatch ran or after it ended and before its scratch directory was removed | in: the leftovers stay until Rigger next starts; that start ends what remains of the dispatch as `R-STATE-10` and `R-STATE-35` have it; Rigger then removes them at the first event `R-WORK-46` names |
| Rigger's own exit running past the fixed time of `R-STATE-28` before the removal | in: as for Rigger killed outright |
| a card carrying the escalation label when its dispatch ends, whoever added it | in: the scratch directory retained and named, since `R-ESCALATE-10` and `D27` rule 1 have Rigger act on no such card; removed at the first event `R-WORK-46` names after the owner removes the label, or when `R-WORK-35` removes the card's directories |
| a leftover a dispatch left before Rigger met `R-WORK-44` | in: retained and left for a person, since Rigger cannot show which dispatch made it; named under `R-WORK-49`. No later dispatch uses its directory, and `R-WORK-45` refuses none for it. `R-WORK-35` and `R-WORK-56` answer it as `R-WORK-26` lets them |
| two dispatches of one card and role, one after the other | in: the later dispatch's scratch directory holds nothing the earlier one left, under `R-WORK-45` |
| judges of one panel running together | in: removing one judge's scratch directory changes nothing in another's |
| a file the session wrote outside its scratch directory | out: `R-WORK-31` bounds where it lands, and `R-WORK-67` removes nothing outside the scratch directory |
| anything in the directory the dispatch ran in: the card's workspace, a judge's directory, or an escalation directory | out: `R-WORK-13`, `R-WORK-20`, `R-WORK-32`, `R-WORK-35` and `R-WORK-56` answer it |

### R-WORK-48 — A card's directories once it stops being worked

A card stops being worked when no dispatch of it runs, and Rigger starts none for it until a person, the forge or the board changes something. Each row is one such way. A card's directories are the ones `R-WORK-35` names. The table states only what becomes of them, never what Rigger next does with the card.

| How the card stops being worked | Scope |
|---|---|
| its pull request merged, and Rigger reads the merge | in: removed under `R-WORK-35`. A path `R-WORK-35` leaves after a failed removal, an unanswered check or a person's lock is kept only until the later pull or the lifted lock that `### R-WORK-35`'s table names, while the card stays where it is. A path it leaves as a refusal is retained until a person removes it, and named under `R-WORK-49` |
| its pull request closed without merging, where `R-WORK-37` to `R-WORK-40` hold | in: removed under `R-WORK-56`. A path `R-WORK-56` leaves after a failed removal, an unanswered check or a person's lock is kept only until the later pull or the lifted lock that `### R-WORK-56`'s table names. A path it leaves as a refusal is retained until a person removes it, and named under `R-WORK-49` |
| a person, or the forge acting on a person's merge or close, moves the card to Done before Rigger reads a merge, or with none | in: retained, since Rigger reads no Done card; kept until a person removes them, or until the card leaves Done for a column Rigger works and its next attempt replaces them; named under `R-WORK-49` |
| the card carries the escalation label, in any column, whatever its category or raiser, a refusal under `R-WORK-55` or `R-ESCALATE-12` among them | in: retained under `R-ESCALATE-10` and `D27` rule 1; kept until the owner removes the label and Rigger works the card again, or until `R-WORK-35` removes them for a merged pull request; named under `R-WORK-49` |
| the card's issue closed with no pull request from its line of work | in: the issue's state is no condition; the row for the card's column, its label, or its place on the board answers it |
| the card taken off the board | in: retained, since Rigger reads only the board's cards; kept until a person removes them, or until the card returns to the board and its next attempt replaces them; named under `R-WORK-49` |
| admission closed, by a hold under `R-FAIL-8` or by the owner's pause | in: retained while admission stays closed; once it reopens, the row for the card's state answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card Rigger refuses for its acceptance's form, its kinds, or its labels' tiers or providers (`R-CARD-7`, `R-CARD-8`, `R-SCHED-12`, `R-LOOP-13`, `R-LOOP-16`) | in: retained while the refusal stands; kept until its next attempt replaces them, or another row answers the card; named under `R-WORK-49` |
| a card that stops after two attempts fail in different host ways, or at an attempt meeting a branch name git refuses or a worktree root that is no absolute path (`### R-FAIL-8 — Environment failures and the hold`) | in: retained; kept until its next attempt replaces them, or another row answers the card; named under `R-WORK-49` |
| a card in the owner's column awaiting the owner's verdict: every agent judge sound at its head, no escalation label, and no owner marker there | in: retained; kept until the owner's marker lets Rigger act on the card again, after which a row above answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card whose judges are sound and whose merge waits on the forge: its required checks still running or not passing, or its mergeability unknown (`R-SCHED-26`) | in: retained; kept until a later pull reads the forge changed, after which a row above answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card a run held up by a clock trigger has set aside (`R-SCHED-63`) | in: retained while the skip lasts; kept until the column change that ends the skip, or that run's end, after which a row above answers it, or its next attempt replaces them; named under `R-WORK-49` |
| a card with a dispatch still running | out: it is still being worked, and `R-WORK-44` answers each dispatch as it ends |

### R-WORK-50 — Bringing a line of work up to date

In this table, "the head" is the head commit of the repository's main line as the forge held it when the maker read it. "The forge's line" is the card's line of work as the forge holds it once the maker's dispatch ends.

| Situation | Scope |
|---|---|
| the card's line of work already contains the head | in: nothing changes on the forge |
| the head joins the line of work with no conflict | in: the forge's line contains the head and every commit it held when the maker began |
| a conflict the maker resolves | in: the forge's line contains the head, the maker's resolution, and every commit it held when the maker began |
| a conflict the maker cannot resolve | in: the maker escalates the card as ambiguous (`R-ESCALATE-19`), naming each path in conflict; the forge's line gains no commit that leaves a conflict unresolved |
| reading the main line from the forge fails, or the maker ends that read unanswered | in: the maker escalates the card as ambiguous, naming the read and how it failed; the forge's line gains no commit of the unfinished update |
| that read still unanswered when the dispatch's time runs out | in: the dispatch has failed under `R-LOOP-15`; the forge's line gains no commit of the unfinished update |
| the forge refuses the push of the updated line, or the push fails | in: the maker escalates the card as ambiguous, naming the push and how it failed |
| the forge's line moved after the maker's workspace was made | in: the maker replaces none of the forge's commits; it brings them into its line, or escalates the card as ambiguous naming both heads |
| the main line moves on after the maker read it | in: the forge's line contains the head the maker read; whether it conflicts with the later head is read again, as `### R-SCHED-26 — Unknown mergeability at a merge` answers |
| a provider Rigger does not ship, or a host Rigger does not support | out |

### R-WORK-53 — Replacing a pull request's body

In this table, "the pull request" is the open pull request from the card's line of work.

| Situation | Scope |
|---|---|
| the forge accepts the body | in: the pull request holds the body the maker wrote, and nothing else of it changes |
| the forge refuses the edit | in: the maker escalates the card as ambiguous (`R-ESCALATE-19`), naming the refusal |
| the edit fails, or the maker ends it unanswered | in: the maker escalates the card as ambiguous, naming the edit and how it failed, whatever body the forge then holds |
| the edit still unanswered when the dispatch's time runs out | in: the dispatch has failed under `R-LOOP-15` |
| more than one open pull request from the card's line of work | in: the maker replaces no body, and escalates the card as ambiguous naming each pull request |
| a pull request from another line of work, or of another repository | in: the maker replaces no body there, under `R-WORK-54` |
| no open pull request from the card's line of work | out: the maker has no body to replace, and `R-WORK-18` answers the card |
| what a replaced body changes in judging, in rounds or at the gate | out: this row states nothing of it |
| a provider Rigger does not ship, or a host Rigger does not support | out |

### R-WORK-56 — When a closed card's directories are removed

For an in-scope row, the no-clock deferrals in `R-WORK-59` apply before Rigger claims removal. When Rigger defers it, neither removal nor its following action occurs in that invocation.

Each row is a card the forge holds a pull request for, from its line of work, closed without merging.

| Situation | Scope |
|---|---|
| a card in review, its line of work still on the forge | in: removed; where `R-WORK-57` binds the card, Rigger then answers it as that row gives. Otherwise Rigger then refuses the card and escalates it under `R-ESCALATE-12` |
| a card in review, its line of work deleted | in: removed; Rigger then does the card again from the beginning under `R-WORK-24` |
| a card in the owner's column | in: removed; where `R-WORK-57` binds the card, Rigger then answers it as that row gives. Otherwise Rigger then refuses the card and escalates it under `R-ESCALATE-12` |
| a card carrying the escalation label | out: `R-ESCALATE-10`; its directories stay until the owner removes the label, and a later pull that finds every condition removes them |
| two or more pull requests closed, none open or merged | in: removed |
| a pull request from the line of work open beside the closed one | in: nothing removed |
| a pull request from the line of work merged beside the closed one | out: `R-WORK-35` answers it |
| the pull request reopened before Rigger reads it | in: nothing removed |
| the pull request reopened after Rigger read it closed | in: nothing restored; each later dispatch's directory is made as `R-WORK-20`, `R-WORK-25`, `R-WORK-26` or `R-WORK-32` requires |
| an attempt from the beginning, started after the removal | in: nothing of the attempt's removed under this row while the card is in coding |
| a card that is Ready or in coding | out: its next attempt replaces its directories under `R-WORK-10` or `R-WORK-25`, or `R-WORK-55` refuses it, except where `R-WORK-57` binds the card |
| a dispatch of the card running when Rigger reads the pull request closed | in: removed at the first pull that finds every condition once no dispatch of the card runs |
| a person moved the card to Done | out: Rigger reads no Done card, and its directories stay |
| the card's issue closed while the card stays in review or in the owner's column | in: as the rows above answer it; the issue's state is no condition |
| a removal that fails, wholly or partway through one directory | in: each remaining path named; Rigger acts on the card as it otherwise would; a later pull that finds every condition removes again |
| Rigger cannot record an event of the removal | in: Rigger says what went unrecorded, and acts on the card as it otherwise would |
| a second removal pass over a card already removed, or none of its directories exists | in: nothing changes, and nothing fails |
| a check, a lock, a symbolic link, a process in a directory, a workspace's contents, or a topic directory once empty | in or out as `### R-WORK-35`'s table answers that situation |
| the card's local branch | out: kept |

### R-WORK-57 — Where an answered card's maker starts

Each row is a card in Ready, in coding, in review or in the owner's column, whose latest escalation the owner has answered, before any maker for it has been dispatched since that answer.

| What the forge holds of the card's line of work | Pull requests from it | Scope |
|---|---|---|
| nothing | none | in: started from the beginning, under `R-WORK-10` |
| nothing | one or more closed without merging, none open or merged | in: started from the beginning, under `R-WORK-10` |
| the line, at the head of a pull request from it closed without merging | closed without merging, none open or merged | in: started from the beginning; the new line of work replaces the earlier one on the forge, and the closed pull request still holds the earlier head |
| the line, at a head no pull request from it holds | none | in: continued from the line as the forge holds it; the maker opens a pull request from it |
| the line, at a head no pull request from it holds | closed without merging, none open or merged | in: continued from the line as the forge holds it; the maker opens a pull request from it |
| any, on a card in review or in the owner's column | closed without merging, with directories `R-WORK-56` has not yet removed | in: removed first, under `R-WORK-56`, which `R-WORK-37` lets bind this card; the maker follows as `R-WORK-56`'s following action |
| any, on a card in Ready or in coding | closed without merging, with directories of an earlier attempt still at their paths | in: nothing removed under `R-WORK-56`, which `R-WORK-37` does not let bind this card; the maker's attempt replaces the card's directories under `R-WORK-10` or `R-WORK-25`, as `### R-WORK-56`'s Ready-or-coding row gives |
| any | one open | out: judged and continued as any card with an open pull request, under `R-LOOP-30` and `R-ESCALATE-34` |
| any | two or more open | in: refused and escalated under `R-ESCALATE-12`, naming each |
| any, on a card in review or in the owner's column | one merged | out: `R-WORK-35` moves it to Done |
| any, on a card in Ready or in coding | one merged | in: refused under `R-WORK-55` and escalated under `R-ESCALATE-12`; the work has landed, and the owner moves the card to Done |
| a read of the line of work, or of its pull requests, that fails | — | in: no maker dispatched; Rigger names the card and the read, and reads again at a later pull |
| the line, moved or deleted after Rigger read it | any | out: as `### R-FAIL-8 — Environment failures and the hold` answers it, the next pull reads the forge again |
| any, while a dispatch of the card runs | any | out: `R-WORK-2` |
| any, on a card carrying the escalation label | any | out: `R-ESCALATE-10` |
| any, on a card in Done or in no column Rigger works | any | out: Rigger reads no such card |

### R-WORK-58 — The head a continuing attempt is judged at

| The maker | What Rigger reads after the maker exits | Scope |
|---|---|---|
| exits successfully | the pull request at the head the maker left, at the first read | in: moved to review; judges decided at that head |
| exits successfully, having added no commit to the line of work and left its pull request's body as it found it | the pull request at the head the attempt started from, which is the head the maker left | in: escalated as ambiguous under `R-LOOP-32`; not moved to review |
| exits successfully, having added no commit to the line of work and changed its pull request's body | the pull request at the head the attempt started from, which is the head the maker left | in: moved to review; judges decided at that head, under `R-LOOP-33`. Where `R-LOOP-40` holds, escalated as ambiguous under it instead, and not moved to review |
| exits successfully | the pull request at another head, then at the head the maker left at any later read, the last included | in: moved to review; judges decided at the head the maker left |
| exits successfully | the pull request at another head on every read until one made 60 seconds or more after the first | in: stays in coding; Rigger names the card and both heads |
| exits successfully | no tip of the card's line of work Rigger can read in its workspace | in: stays in coding; Rigger names the card and why |
| exits successfully | no open pull request from the card's line of work, or more than one | in: stays in coding, under `R-WORK-18` |
| exits successfully | a read of the card's pull requests that fails | in: stays in coding; Rigger names the card and the read |
| exits unsuccessfully, or never starts | nothing | out: the forge is not read, and the card stays in coding |
| starts the card's work from the beginning | any | out: `R-WORK-18` alone governs it |

## R-LOOP — maker, judges, and rounds

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-LOOP-1 | The maker finishes against the acceptance, not against its own reading of the card. | the role prompt | a judge, under R-LOOP-5 | D2 |
| R-LOOP-2 | A maker that cannot meet an acceptance item escalates the card as ambiguous, naming the item. It never closes the card. | the role prompt | the event record, by a card closed by its maker | D2, D3 |
| R-LOOP-3 | No judge is the maker, and no configuration removes that separation. | the engine | the config validator | D6 |
| R-LOOP-4 | No judge is given another judge's verdict, and no judge is given the maker's session. | the engine | the event record, by what each dispatch carried | D6, D9 |
| R-LOOP-5 | Every judge rules on every acceptance item, recording each as met or unmet. | the role prompt | the gate, for omitted items only | D2 |
| R-LOOP-6 | Every judge rules on whether the acceptance covered what the card asked. A judge finding it did not returns the card to its author with the reason, and never rewrites the acceptance. | the role prompt, and the engine for the return | the gate, for an omitted coverage ruling | D2 |
| R-LOOP-7 | The agent judges for a card rule without waiting for each other. | the engine | the event record, by overlapping judge dispatches | D6 |
| R-LOOP-9 | A disagreement is bounded. The consumer sets how many rounds each kind of work gets, three unless the consumer says otherwise. Exhausting them escalates the card as ambiguous. | the engine | the event record, by rounds against the configured bound | D3, D4 |
| R-LOOP-10 | No role settles a disagreement between a maker and a judge. | the consumer's configuration | the config validator | D4 |
| R-LOOP-11 | The owner, when named as a judge, judges last and is asked only once every agent judge is satisfied. The owner is never dispatched. | the engine | the event record, by a dispatch naming the owner | D3 |
| R-LOOP-12 | A role runs at the tier the consumer declares for it, unless the card carries a label the consumer declares as selecting another tier for that role. The role then runs at the tier that label selects. | the engine | the event record, by the tier each dispatch names | |
| R-LOOP-13 | Rigger never dispatches a role for a card carrying two or more labels that select different tiers for that role. It refuses the card, and the refusal names the role and every such label. | the engine | the test suite | |
| R-LOOP-14 | A judge takes its role's instructions, and every setting and tool declaration its agent loads, from the repository's main line as the forge held it when Rigger made the judge's directory. It never takes them from the work it judges. | the engine | the test suite | D6 |
| R-LOOP-15 | A role's dispatch runs no longer than the consumer allows that role, four hours unless the consumer says otherwise. A dispatch that runs past its time has failed. | the engine | the test suite | |
| R-LOOP-16 | A role runs on the provider the consumer declares for it, unless a card label the consumer declares selects another provider for that role. Rigger refuses a card carrying two labels that select different providers for one role, naming the role and each label. | the engine | the test suite | D24 |
| R-LOOP-17 | An agent judge whose entry carries a provider rule runs on the provider that rule gives: the fixed provider, or the one the rule names for the provider its maker runs on. | the engine | the test suite | D24 |
| R-LOOP-19 | Rigger dispatches no maker again, in the invocation that ran it, for a card whose maker exited non-zero and left the forge holding nothing of the card's line of work. The forge holds nothing of it where it holds no branch of it and no open or merged pull request from it. A card whose skip `R-SCHED-63` ends is the exception, and Rigger then dispatches it as it would any other. The next invocation dispatches the card as it would any other. | the engine | the test suite | |
| R-LOOP-21 | Rigger escalates a card as ambiguous, naming why, where its maker has delivered nothing, and dispatches no maker for it until the owner answers. A maker has delivered nothing where all of these hold: | the engine | the test suite | D3 |
| R-LOOP-22 | — the maker started the card's work from the beginning; | the engine | the test suite | |
| R-LOOP-23 | — the maker exited successfully; | the engine | the test suite | |
| R-LOOP-24 | — the forge then holds no open pull request from the card's line of work, or Rigger cannot read whether it does. | the engine | the test suite | |
| R-LOOP-25 | A judge's dispatch that started, and ended without leaving a verdict Rigger can read at the head and acceptance it was dispatched for, has failed. A judge's dispatch that ran past its time has failed, whatever it left. Either failure spends no round. Its cases are in `### R-LOOP-25 — A judge that leaves no verdict`. | the engine | the test suite | |
| R-LOOP-26 | Rigger escalates a card as ambiguous, naming the judge and each failure, where all of these hold for one of the card's judges: | the engine | the test suite | D3 |
| R-LOOP-27 | — the judge's dispatch has failed under `R-LOOP-25` twice at one head and one acceptance; | the engine | the test suite | |
| R-LOOP-28 | — the judge left no verdict between the two failures, counting a verdict left by a dispatch that failed by running past its time; | the engine | the test suite | |
| R-LOOP-29 | — Rigger raised no escalation for the card between the two failures. | the engine | the test suite | D3 |
| R-LOOP-30 | Once the owner answers an escalation of a card, `R-LOOP-9` counts only the card's rounds whose judges rule after a maker for the card has exited since that answer. A round its judges rule before then spends none of the card's rounds. | the engine | the test suite | D3 |
| R-LOOP-31 | A change to the work, or to the acceptance, sends every judge back. Either spends one round, except as `R-LOOP-30` gives. A maker's answer that changes only its pull request's body sends every judge back too, and spends no round (`R-LOOP-33`). | the engine | the event record, by rounds against changes | D2, D3 |
| R-LOOP-32 | Rigger escalates a card as ambiguous, whatever rounds remain, where a maker continuing it answered nothing, and dispatches no maker for it until the owner answers. A maker continuing a card answered nothing where all of these hold: | the engine | the test suite | D3 |
| R-LOOP-34 | — the maker exited successfully; | the engine | the test suite |  |
| R-LOOP-35 | — the card's head is the one the maker started from; | the engine | the test suite |  |
| R-LOOP-36 | — the pull request's body is the one the forge held when the maker started. | the engine | the test suite |  |
| R-LOOP-33 | Where all of these hold for a maker continuing a card, Rigger sends every judge back at the card's head and acceptance, except as `R-LOOP-40` gives. Rigger acts on no verdict those judges ruled there before the maker exited, and their ruling spends none of the card's rounds: | the engine | the test suite | D3 |
| R-LOOP-37 | — the maker exited successfully; | the engine | the test suite |  |
| R-LOOP-38 | — the card's head is the one the maker started from; | the engine | the test suite |  |
| R-LOOP-39 | — the pull request's body differs from the one the forge held when the maker started. | the engine | the test suite |  |
| R-LOOP-40 | Where `R-LOOP-33`'s conditions hold for a maker continuing a card, and held for an earlier maker of the card at the same head and acceptance, Rigger escalates the card as ambiguous, whatever rounds remain. Rigger then sends no judge back, and dispatches no maker for the card until the owner answers. An earlier maker counts only where it exited since the owner last answered an escalation of the card. | the engine | the test suite | D3 |

### R-LOOP-25 — A judge that leaves no verdict

| How the judge's dispatch ended | What it left at the head and acceptance it was dispatched for | Scope |
|---|---|---|
| it exited non-zero | no verdict | in: failed |
| it exited successfully | no verdict | in: failed |
| it exited, successfully or not | a verdict Rigger cannot read | in: failed |
| it ran past its time (`R-LOOP-15`) | anything | in: failed |
| it exited, successfully or not | a verdict Rigger can read | out: the verdict is read as any other |
| it exited, successfully or not | Rigger cannot read the forge to tell whether it left a verdict | out: not counted; the next read of the forge answers it |
| it never started | — | out: `### R-FAIL-8 — Environment failures and the hold` |
| Rigger killed it at a later start, as a process a dead engine left | — | out: not the judge's failure |

## R-EVIDENCE — what a judge is given

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-EVIDENCE-1 | Except as `R-EVIDENCE-7` gives, Rigger gives a judge the facts of the work it is ruling on, so that the judge does not go and find them itself. | the engine | the event record, by what each judge was given | D9 |
| R-EVIDENCE-2 | A judge may look beyond what it was given. What it is given is a floor, never a limit. | the engine | the test suite | D9 |
| R-EVIDENCE-3 | Except as `R-EVIDENCE-7` gives, what a judge is given identifies the card, its acceptance, the work under review, and what that work changed. On a second or later round it also identifies what changed since the round before. | the engine | the event record, by what each judge was given | D9 |
| R-EVIDENCE-4 | What a judge is given carries no other judge's findings or verdict, and no part of the maker's session. | the engine | the event record, by what each judge was given | D9, D6 |
| R-EVIDENCE-5 | Rigger records what each judge was given, so a later reader can tell whether two judges ruled on the same thing. | the engine | the event record | D9 |
| R-EVIDENCE-6 | Rigger gives a judge the work it judges as the pull request's head, provisioned by the steps the card's kind selects, in a directory apart from where the judge's instructions are read. | the engine | the test suite | D9 |
| R-EVIDENCE-7 | A judge's prompt is the instruction and evidence Rigger hands its provider's CLI on standard input. Rigger measures a prompt in UTF-8 bytes, against the largest prompt it holds that provider's CLI to: that provider's prompt limit. Where a judge's prompt exceeds its provider's prompt limit, Rigger gives the judge the paths the work changed in place of the lines it changed, and says that it did so. Its cases are in `### R-EVIDENCE-7 — Evidence larger than a provider accepts`. | the engine | the test suite | D9 |
| R-EVIDENCE-8 | Where a judge's prompt would still exceed its provider's prompt limit with the evidence `R-EVIDENCE-7` gives, Rigger does not dispatch that judge. It escalates the card as ambiguous, naming the judge and that limit. | the engine | the test suite | D3, D9 |
| R-EVIDENCE-9 | No judge is given an owner's answer, or the comment Rigger posts for an escalation. An owner's answer reaches a judge only through the card's acceptance, which only the card's author changes (`R-CARD-5`). | the engine | the event record, by what each judge was given | D6, D9 |

### R-EVIDENCE-7 — Evidence larger than a provider accepts

| Rigger holds a prompt limit for the judge's provider | The prompt, with what `R-EVIDENCE-3` names | The prompt, with the paths changed in place of the lines | Scope |
|---|---|---|---|
| yes | within the limit, and the provider accepts it | — | out: `R-EVIDENCE-3` as written |
| yes | past the limit | within it | in: `R-EVIDENCE-7` |
| yes | past the limit | past it | in: `R-EVIDENCE-8` |
| yes | within the limit, and the provider refuses it | — | out: the judge fails under `R-LOOP-25`, and `R-LOOP-26` bounds it |
| no | — | — | out: a judge its provider refuses fails under `R-LOOP-25`, and `R-LOOP-26` bounds it |

## R-VERDICT — what a judge returns

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-VERDICT-1 | A verdict takes one of a set of values Rigger fixes. A consumer chooses none of them and adds none. | the engine | the gate | |
| R-VERDICT-2 | The set holds exactly three: the work is sound, the work needs revision, and the work has a fault that must not merge. | the engine | the test suite | |
| R-VERDICT-3 | A verdict that is not sound names what would make it sound. | the role prompt | the gate | |
| R-VERDICT-4 | A verdict leaving an acceptance item unmet is not sound. | the role prompt | the gate | D2 |
| R-VERDICT-5 | A verdict is bound to the work it ruled on and to the acceptance it ruled against, so a later reader can tell what it covered. | the engine | the event record, by what each verdict names | D2 |
| R-VERDICT-6 | A judge returns critical, the verdict for a fault that must not merge, only where no maker revision could resolve that fault without an owner decision. A fault a maker revision could resolve is needs revision. | the role prompt | nothing yet | D14 |
| R-VERDICT-7 | An agent judge's verdict names the provider it ran on. | the engine, through the judge's instruction | the event record, by the provider each marker.read event names | D24 |
| R-VERDICT-8 | `rigger verdict` posts the owner's verdict on a pull request, in the form the gate rule reads as an owner's marker. The verdict rules on every acceptance item and on coverage, against the head and the acceptance standing when the owner runs it. | the engine | the test suite | D25 |
| R-VERDICT-9 | `rigger verdict` shows the owner the whole verdict, with each acceptance item beside its ruling, and posts it only once the owner confirms it. No argument or setting skips that confirmation. | the engine | the test suite | D25 |
| R-VERDICT-10 | `rigger verdict` asks for that confirmation on a terminal at its standard input, and posts nothing where its standard input is no terminal. Its edges are in `### R-VERDICT-10 — Who can confirm the owner's verdict`. | the engine | the test suite | D25 |
| R-VERDICT-11 | Nothing Rigger dispatches or runs, with the standard input Rigger started it with, posts the owner's verdict through `rigger verdict`. Rigger never runs that verb itself. A process under a dispatch that opens a terminal of its own lies outside this row (`D35` rule 2). | the engine | the test suite | D25 |
| R-VERDICT-12 | `rigger verdict` posts each verdict as one new comment, at most once for each confirmation. It never edits or deletes a comment on the forge. | the engine | the test suite | D25 |
| R-VERDICT-13 | `rigger verdict` posts nothing, and names the reason, where the owner's input or the forge's state cannot make a verdict the gate reads at the pull request's head. The cases are in `### R-VERDICT-13 — When the owner's verdict is posted`. | the engine | the test suite | D25 |
| R-VERDICT-14 | Where a fault `R-CARD-42` makes the card's own is left unfixed, a judge returns a verdict that is not sound, naming the fault and its class. | the role prompt | nothing could: no observer but a judge reads the work for such a fault | D33 |

### R-VERDICT-10 — Who can confirm the owner's verdict

| Who runs the verb | Its standard input | What follows | Scope |
|---|---|---|---|
| the owner, at a shell in a terminal | that terminal | the verb shows the verdict, asks, and posts it once the owner confirms | in |
| the owner, with standard input from a file or a pipe | no terminal | the verb posts nothing, and says it has no terminal to ask on | in |
| a job a scheduler starts, such as the launchd job, the systemd unit or a cron job | no terminal | the verb posts nothing, and says it has no terminal to ask on | in |
| a role Rigger dispatched, or a process under it, with the standard input Rigger started it with | no terminal | the verb posts nothing, and says it has no terminal to ask on | in |
| a provisioning step Rigger runs, or a process under it, with the standard input Rigger started it with | no terminal | the verb posts nothing, and says it has no terminal to ask on | in |
| a process under a Rigger dispatch that opens a terminal of its own | that terminal | — | out: `D35` rule 2 |
| an agent session the owner started, which Rigger did not dispatch, running the verb with its tool's standard input | no terminal | the verb posts nothing, and says it has no terminal to ask on | in |
| that agent session opening a terminal of its own and running the verb there | that terminal | — | out: `D35` rule 2 |
| an agent session the owner started, which Rigger did not dispatch, handed the owner's terminal | that terminal | — | out: `D35` rule 2, and the question still appears on the owner's terminal |
| any process posting a verdict with `gh` itself | — | — | out: `D35` rule 2 |

### R-VERDICT-13 — When the owner's verdict is posted

| Case | What follows | Scope |
|---|---|---|
| a sound verdict ruling an item unmet | nothing posted, naming `R-VERDICT-4` | in |
| a sound verdict given a line naming what would make it sound | nothing posted | in |
| a verdict other than sound given no line naming what would make it sound | nothing posted, naming `R-VERDICT-3` | in |
| that line, or the reason for an insufficient coverage ruling, empty or holding a line break | nothing posted | in |
| an insufficient coverage ruling given no reason | nothing posted | in |
| a verdict outside the three `R-VERDICT-2` fixes | nothing posted | in |
| a ruling on an item number the acceptance does not hold, or on one item twice | nothing posted | in |
| no consumer config in the directory the verb runs in | nothing posted, naming the missing config | in |
| a consumer config there that Rigger refuses | nothing posted, naming the refusal | in |
| that config naming a repository other than the one the default branch's config names | nothing posted, naming both | in |
| no pull request at the number given, or one closed or merged | nothing posted | in |
| a pull request whose head is in another repository | nothing posted | in |
| a pull request whose branch names no card, or names a number that is no issue | nothing posted | in |
| a card whose acceptance holds no item the form check counts (`R-CARD-7`) | nothing posted | in |
| a read of the forge failing | nothing posted, naming the read | in |
| the head or the acceptance changed between the verb showing the verdict and posting it | nothing posted, naming the change | in |
| the post failing | the verb says the post failed, and posts no second time | in |
| a card whose kind names no owner judge | posted, as on any other card | in |
| a card no kind selects, or one carrying the epic label | posted, as on any other card | in |
| an owner's verdict already posted at the same head and acceptance | posted as a new verdict, leaving the earlier one as it was | in |
| the head or the acceptance changed after the verb last read them, before its comment landed | — | out: `R-GATE-7` |
| the Rigger the gate or the self-hosting check runs reading the card's acceptance differently from the Rigger the owner installed | — | out: `ARCHITECTURE.md`'s "The gate", `AGENTS.md`'s "Self-hosting" and `D35` rule 7 |
| an owner's account without write access to the repository | — | out: `ARCHITECTURE.md`'s "The gate" |

## R-GATE — what admits a merge

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-GATE-1 | Work reaches the repository's main line only by passing the gate, whatever started the attempt and whoever started it. | the gate | the repository's history, against the record | |
| R-GATE-2 | The gate fails closed. Evidence that is missing, unreadable or stale refuses the attempt. | the gate | the test suite | |
| R-GATE-3 | The gate exercises no judgement and takes no instruction. Nothing a role says changes what it admits. | the gate | the test suite | |
| R-GATE-4 | The gate admits an attempt only on positive evidence. All of these hold, or it refuses: | the gate | the test suite | |
| R-GATE-5 | — every configured judge has returned a verdict; | the gate | the test suite | |
| R-GATE-6 | — every one of those verdicts is sound; | the gate | the test suite | |
| R-GATE-7 | — every one of those verdicts ruled on the work now being merged, and against the card's current acceptance; | the gate | the test suite | D2 |
| R-GATE-8 | — the consumer's own checks have passed; | the gate | the test suite | |
| R-GATE-9 | — every configured agent judge's verdict names the provider the configuration requires of that judge for the card, and the owner's verdict names none. | the gate | the test suite | D24 |
| R-GATE-77 | `rigger setup-gate`, given the gate App's id and the file holding its private key, makes these settings hold on the repository the config names, and changes no other setting. What it does in each state it meets is in `### R-GATE-77 — The states setup-gate meets`: | the engine | the test suite | |
| R-GATE-11 | — the environment `gate`, with `can_admins_bypass` false; | the engine | the test suite | |
| R-GATE-37 | — a deployment-branch policy in `gate` admitting the default branch, by its name, and nothing else; | the engine | the test suite | |
| R-GATE-12 | — the variable `GATE_APP_ID` in `gate`, holding the App's id; | the engine | the test suite | |
| R-GATE-13 | — the secret `GATE_APP_PRIVATE_KEY` in `gate`, holding the key file's content; | the engine | the test suite | |
| R-GATE-14 | — an active ruleset of its own requiring the context "rigger/gate" on the default branch, pinned to the App's id; | the engine | the test suite | |
| R-GATE-15 | — in a public repository, an active Actions event policy of the repository's own, written by `rigger setup-gate`. It surely covers the gate's workflow and allows the gate's events, as `### R-GATE-15 — An event policy and the gate's workflow` defines them. | the engine | the test suite | |
| R-GATE-28 | `rigger setup-gate` changes no ruleset, no branch protection and no Actions event policy that it did not write. | the engine | the test suite | |
| R-GATE-29 | A run of `rigger setup-gate` that finds a conflict with the gate writes no setting, names each conflict it found, and exits non-zero. `### R-GATE-29 — Conflicts with the gate` names what is a conflict, of these two kinds: | the engine | the test suite | |
| R-GATE-34 | — a rule requiring "rigger/gate" that `rigger setup-gate` did not write, in a ruleset or in branch protection; | the engine | the test suite | |
| R-GATE-35 | — an Actions event policy that `rigger setup-gate` did not write. | the engine | the test suite | |
| R-GATE-79 | A run of `rigger setup-gate` reads the gate's workflow on the default branch before its first write. A run in which the forge refuses a read before its first write, or whose read finds no gate workflow there, writes no setting, names why, and exits non-zero. `### R-GATE-77 — The states setup-gate meets` defines a refused read and the run's first write. | the engine | the test suite | |
| R-GATE-82 | A run of `rigger setup-gate` stops unsure where either of these holds, as `### R-GATE-77 — The states setup-gate meets` defines their terms. `R-GATE-84` gives what a run that stops unsure does: | the engine | the test suite | |
| R-GATE-87 | — the forge refuses a read after the run's first write; | the engine | the test suite | |
| R-GATE-88 | — a write the run sends, or its request to create the gate App, stays unconfirmed. | the engine | the test suite | |
| R-GATE-83 | While a write or a request to create the gate App awaits an answer, a run of `rigger setup-gate` has no other request to the forge or GitHub awaiting one. | the engine | the test suite | |
| R-GATE-84 | A run of `rigger setup-gate` that stops unsure sends no further request to the forge or GitHub, and exits non-zero. It names the refused read or the unconfirmed request. It lists each write and each request to create the App it sent, with the answer it observed: confirmed, refused, answered with a status that confirms nothing, which it names, or no answer before the run stopped waiting. | the engine | the test suite | |
| R-GATE-91 | A run of `rigger setup-gate` that stops unsure says it cannot tell what state the repository and any App the run may have created are in. It claims that a setting holds or does not hold, or that the forge or GitHub carried out a request, only where an answer it observed shows it. | the engine | the test suite | |
| R-GATE-55 | Every run of `rigger setup-gate` given an App id names, in its output, the two steps it leaves to the owner: creating the gate App, and installing it on the repository. | the engine | the test suite | |
| R-GATE-56 | Every run of `rigger setup-gate` given an App id says, in its output, that it cannot tell whether the App id it was given names an App installed on the repository. | the engine | the test suite | |
| R-GATE-18 | `rigger doctor`'s gate line passes on a repository for which all of these hold: | the engine | the test suite | |
| R-GATE-30 | — `rigger setup-gate` exited 0 on it; | the engine | the test suite | |
| R-GATE-31 | — since that run, nothing `rigger doctor`'s gate line reads on the repository has changed; | the engine | the test suite | |
| R-GATE-32 | — its default branch holds the gate's workflow; | the engine | the test suite | |
| R-GATE-33 | — the App whose id that run was given is installed on it. | the engine | the test suite | |
| R-GATE-54 | `rigger doctor`'s gate line passes on a repository for which all of these hold: | the engine | the test suite | |
| R-GATE-61 | — `rigger setup-gate`, given no App id, exited 0 on it; | the engine | the test suite | |
| R-GATE-62 | — since that run, nothing `rigger doctor`'s gate line reads on the repository has changed; | the engine | the test suite | |
| R-GATE-63 | — its default branch holds the gate's workflow; | the engine | the test suite | |
| R-GATE-64 | — the App `GATE_APP_ID` named at that run's end is installed on it. | the engine | the test suite | |
| R-GATE-19 | `rigger setup-gate` writes no ruleset requiring "rigger/gate", and changes none, unless in the same run it read the gate's workflow on the default branch. | the engine | the test suite | |
| R-GATE-20 | `rigger setup-gate` writes no ruleset requiring "rigger/gate", and changes none, unless in the same run it made every setting `R-GATE-11` to `R-GATE-13`, `R-GATE-15` and `R-GATE-37` name hold for the repository's visibility. | the engine | the test suite | |
| R-GATE-21 | `rigger setup-gate` writes no part of the private key it is given to its standard output, its standard error, or any file under the repository or Rigger's state directory. The secret `GATE_APP_PRIVATE_KEY` is the one place it writes the key. | the engine | the test suite | |
| R-GATE-76 | `rigger setup-gate`, run by a process descended from a dispatch as `R-STATE-29` defines descent, writes no setting in each case `### R-GATE-76 — The dispatch descendants setup-gate refuses` marks in scope. In each such case it says it refuses because its process descends from a dispatch, and exits non-zero. This row gives no outcome to a run in a case that table marks out. The dispatched agent can still write the same settings through `gh` itself (`R-SAFE-4`). | the engine | the test suite | |
| R-GATE-23 | `rigger setup-gate` writes no setting in a run whose input `### R-GATE-77 — The states setup-gate meets` marks refused. It names that input and why it refused it, and exits non-zero. | the engine | the test suite | |
| R-GATE-24 | `rigger setup-gate` exits 0 only where every setting `R-GATE-77` names holds for the repository's visibility at the end of its run. | the engine | the test suite | |
| R-GATE-25 | Every run of `rigger setup-gate` names, in its output, each setting it wrote or changed. | the engine | the test suite | |
| R-GATE-81 | Where a run of `rigger setup-gate` ends with a setting `R-GATE-77` names for the repository's visibility not holding, its output names that setting and why. Where the forge refused the write, the why is the forge's reason. This row reaches no run that stops unsure, as `R-GATE-82` defines it. | the engine | the test suite | |
| R-GATE-74 | However many times `rigger setup-gate` has run on a repository, the repository holds at most one ruleset and at most one Actions event policy that `rigger setup-gate` wrote. That count leaves out each ruleset and policy that, at any time after `rigger setup-gate` wrote it, held neither the name `rigger setup-gate` gave it nor, for a ruleset, a rule requiring "rigger/gate". | the engine | the test suite | |
| R-GATE-71 | A run of `rigger setup-gate` writes no setting, names why, and exits non-zero in each state whose row in `### R-GATE-77 — The states setup-gate meets` cites `R-GATE-71`. In each, the run cannot show `rigger setup-gate` wrote a ruleset or Actions event policy it finds, or cannot read what earlier runs kept of what they wrote. | the engine | the test suite | |
| R-GATE-92 | A run of `rigger setup-gate` names a ruleset or an Actions event policy where all of the rows below hold. It says it could not keep that fact, and that a later run cannot show `rigger setup-gate` wrote it, and it exits non-zero. The rows are: | the engine | the test suite | |
| R-GATE-96 | — the run sent a request creating that ruleset or policy; | the engine | the test suite | |
| R-GATE-97 | — the forge confirmed that request, as `### R-GATE-77 — The states setup-gate meets` defines it; | the engine | the test suite | |
| R-GATE-98 | — the run cannot keep the fact that it created that ruleset or policy. | the engine | the test suite | |
| R-GATE-100 | `rigger setup-gate` asks the owner once to confirm the gate App's creation in the browser, and creates the App only after that confirmation, in a run for which all of these hold. Its states are in `### R-GATE-100 — Creating the gate App`: | the engine | the test suite | |
| R-GATE-66 | — the run was given no App id; | the engine | the test suite | |
| R-GATE-99 | — `R-GATE-80` does not apply to the run; | the engine | the test suite | |
| R-GATE-68 | — `R-GATE-52` does not apply to the run. | the engine | the test suite | |
| R-GATE-69 | A run in which `rigger setup-gate` creates the gate App then makes the settings `R-GATE-77` names hold for that App, except where a row has it refuse or fail. | the engine | the test suite | |
| R-GATE-65 | For a run given no App id, `R-GATE-77` and every row citing its settings read the App the run creates, or the one `R-GATE-60` keeps, as the App given. They read that App's private key as the key file's content. | the engine | the test suite | |
| R-GATE-90 | The confirmation `rigger setup-gate` asks for creates the gate App under the account that owns the repository the config names, a user or an organization. Where GitHub's answer to the run's request to create the App names an App owned by any other account, the run writes no setting, names both accounts, and exits non-zero. | the engine | the test suite | |
| R-GATE-40 | The gate App `rigger setup-gate` creates holds the permissions Commit statuses (write) and Metadata (read), and no other permission. | the engine | the test suite | |
| R-GATE-41 | The gate App `rigger setup-gate` creates is not public, so only the account that owns it can install it. | the engine | the test suite | |
| R-GATE-42 | The gate App `rigger setup-gate` creates sends no webhook. | the engine | the test suite | |
| R-GATE-43 | A run of `rigger setup-gate` given no App id neither asks for a file holding the gate App's private key nor names one. | the engine | the test suite | |
| R-GATE-44 | `rigger setup-gate` writes no part of any secret the App's creation carries to its standard output, its standard error, or any file under the repository or Rigger's state directory. Those secrets are the confirmation's code, and the App's private key, webhook secret and client secret. | the engine | the test suite | |
| R-GATE-45 | `rigger setup-gate` writes the private key of an App it creates nowhere but the secret `GATE_APP_PRIVATE_KEY` in `gate`, and writes that App's webhook secret and client secret nowhere. | the engine | the test suite | |
| R-GATE-46 | A run of `rigger setup-gate` that creates an App writes no setting until its output has named that App and where on GitHub its owner deletes it. | the engine | the test suite | |
| R-GATE-86 | A run of `rigger setup-gate` that creates an App and exits non-zero says, in its output, that the App remains on GitHub, and whether a later run given no App id keeps it. This row reaches no run that stops unsure, as `R-GATE-82` defines it. | the engine | the test suite | |
| R-GATE-85 | `rigger setup-gate` names, in its output, a page on GitHub where the owner can install the App the run created. It tells the owner to install that App on the repository the config names alone. It does both in a run for which all of these hold: | the engine | the test suite | |
| R-GATE-89 | — the run creates an App; | the engine | the test suite | |
| R-GATE-93 | — `GATE_APP_ID` names that App when the run exits; | the engine | the test suite | |
| R-GATE-94 | — `GATE_APP_PRIVATE_KEY` names that App when the run exits; | the engine | the test suite | |
| R-GATE-95 | — the run does not stop unsure, as `R-GATE-82` defines it. | the engine | the test suite | |
| R-GATE-49 | A run of `rigger setup-gate` that asks the owner to confirm names, in its output, the address where they confirm. It waits for the confirmation at most one hour from asking, the limit GitHub's "Registering a GitHub App from a manifest" sets on the whole flow. Where none arrives in that time, or GitHub refuses to create the App from it, the run writes no setting, names why, and exits non-zero. | the engine | the test suite | |
| R-GATE-50 | `rigger setup-gate` creates no App from a confirmation that does not answer the request its own run made. It names that confirmation as refused, and goes on waiting for its own within `R-GATE-49`'s hour. It writes no setting before its own confirmation arrives. | the engine | the test suite | |
| R-GATE-80 | No run of `rigger setup-gate` opens a browser, asks the owner for a confirmation or creates an App in a state whose row in `### R-GATE-77 — The states setup-gate meets` has a run write no setting. This row reaches no run in which the forge refuses a read after the run asks the owner to confirm. `### R-GATE-100 — Creating the gate App` gives what that run does. | the engine | the test suite | |
| R-GATE-52 | A run of `rigger setup-gate` given no App id creates no App, and asks for no confirmation, on a repository whose `gate` holds both of these: | the engine | the test suite | |
| R-GATE-58 | — the variable `GATE_APP_ID`, as decimal digits; | the engine | the test suite | |
| R-GATE-59 | — the secret `GATE_APP_PRIVATE_KEY`. | the engine | the test suite | |
| R-GATE-60 | A run `R-GATE-52` has create no App keeps the App `GATE_APP_ID` names. It does what `### R-GATE-77 — The states setup-gate meets` has a run given that App id do, except that it reads no key file and leaves `GATE_APP_PRIVATE_KEY` unchanged. It names that App id, and says it cannot tell whether that App is installed on the repository. | the engine | the test suite | |
| R-GATE-53 | Whether it exits or ends, no run of `rigger setup-gate` given no App id leaves `gate` holding `GATE_APP_ID` for one App and `GATE_APP_PRIVATE_KEY` for another. So however many times it has run on a repository, that repository's `gate` names at most one gate App. | the engine | the test suite | |
| R-GATE-57 | Where a run of `rigger setup-gate` asks the owner to confirm and cannot open a browser on the host it runs on, it says so. It names, in its output, the address where the owner confirms, and the run given an App id and key file as the other route. | the engine | the test suite | |
| R-GATE-101 | In a run of `rigger setup-gate` for which all of these hold, the output tells the owner what an earlier App is, as `### R-GATE-100 — Creating the gate App` defines one. It says that one or more may exist on GitHub, and that the run cannot tell whether any does. It says so before the run asks the owner to confirm the gate App's creation, and whatever earlier runs did. Its states are under that heading: | the engine | the test suite | |
| R-GATE-103 | — the run was given no App id; | the engine | the test suite | |
| R-GATE-104 | — the run asks the owner to confirm the gate App's creation; | the engine | the test suite | |
| R-GATE-105 | — a user owns the repository the config names. | the engine | the test suite | |
| R-GATE-102 | Where `R-GATE-101` has a run tell the owner of earlier Apps, the run names, in its output, the page on GitHub that lists the GitHub Apps of the user who owns the repository. It tells the owner to look for earlier Apps there. | the engine | the test suite | |

### R-GATE-77 — The states setup-gate meets

"Its settings" are the ones `R-GATE-77` names for the repository's visibility. The gate's workflow is the one `rigger init` forks, at the path it forks it to. Whether the gate App is installed is a fact neither `rigger setup-gate` nor `rigger doctor` can read (#659). Each row whose outcome exits 0, with the gate's workflow on the default branch and the App installed, is one where `R-GATE-18` holds.

`rigger setup-gate` gives each ruleset it creates a name it fixes, and each Actions event policy it creates a name it fixes. A run keeps the fact that it created a ruleset or a policy, for later runs to read. A run can show `rigger setup-gate` wrote a ruleset or policy where, and only where, what earlier runs kept, read in this run, names it.

The run's first write is the first of these the forge or GitHub carried out for the run: a setting the forge accepted, or the App GitHub created for it. It counts whether or not the run received the forge's or GitHub's answer. A write the forge refused, or never carried out, is not one.

The forge refuses a read where it answers with an error status, as 403, a 5xx or a rate limit, or gives no answer before the run stops waiting. A 404 is no refusal where a row reads it as the resource's absence, or where it answers a read of a setting the run wrote. An answer showing absent a setting the run wrote is one `R-GATE-24` and `R-GATE-81` hold.

The forge confirms a write where it answers it with a success status, and refuses it where it answers with a 4xx status. A write is unconfirmed where the answer holds any other status, or none comes before the run stops waiting. The run's request to create the App is a write here, and GitHub answers it. The run stops waiting for that answer at most one hour from asking the owner to confirm, the limit `R-GATE-49` cites for the whole flow.

The states are in two tables. The second holds the rulesets, branch protection and Actions event policies the run finds, one column to each condition. Where a run meets more than one row of either, the first of these that applies decides its outcome:

1. A run `R-GATE-76` covers does what that row gives, whatever else holds of it.
2. A run that stops unsure, as `R-GATE-82` defines it, does what `R-GATE-84` and `R-GATE-91` give. It also says what each other row it meets has it say, so far as `R-GATE-91` permits.
3. A run meeting any row whose outcome writes no setting writes no setting and exits non-zero. It names what each such row has it name, for every such row whose state it could read. It need not name a state it could not read for one of these reasons:
   - the config was refused;
   - the key file was refused;
   - the App id was refused;
   - the forge refused a read;
   - what earlier runs kept could not be read.
4. Any other run does what each row it meets gives. Where those rows differ over its exit status, it exits non-zero. Where they differ over whether a setting is written or changed, the run neither writes nor changes it.

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| every setting absent, the gate's workflow on the default branch, the App installed | makes its settings hold and exits 0 | `R-GATE-77`, `R-GATE-18`, `R-GATE-24` | in |
| the gate's workflow not on the default branch | writes no setting, names why, and exits non-zero | `R-GATE-19`, `R-GATE-79` | in |
| any read the forge refuses before the run's first write, of the workflow, the default branch, the visibility, a ruleset, branch protection, an Actions event policy, or a setting the verb writes | writes no setting, names the refused read, and exits non-zero | `R-GATE-79` | in |
| any read the row above names, the forge refusing it after the run's first write, in a run given an App id or one `R-GATE-60` has keep an App | stops unsure: does what `R-GATE-84` and `R-GATE-91` give | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91` | in |
| a write the run sends that stays unconfirmed | stops unsure: does what `R-GATE-84` and `R-GATE-91` give | `R-GATE-82`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| a setting other than a ruleset or Actions event policy, already holding what the run makes hold | leaves it holding that | `R-GATE-77` | in |
| `gate` present with `can_admins_bypass` true | leaves `gate` as `R-GATE-11` names it | `R-GATE-11` | in |
| `gate` present with a deployment-branch policy admitting protected branches, every branch, another branch, a tag, or more than one branch | leaves `gate`'s policy as `R-GATE-37` names it | `R-GATE-37` | in |
| `GATE_APP_ID` present, holding another value | leaves it holding the App id given | `R-GATE-12` | in |
| `GATE_APP_PRIVATE_KEY` already present, its value unreadable | leaves it holding the key file's content | `R-GATE-13` | in |
| a ruleset or branch protection `rigger setup-gate` did not write, holding a conflict `### R-GATE-29 — Conflicts with the gate` names | writes no setting, leaves it unchanged, names the rule, and exits non-zero | `R-GATE-28`, `R-GATE-29`, `R-GATE-34` | in |
| an Actions event policy `rigger setup-gate` did not write, holding a conflict `### R-GATE-29 — Conflicts with the gate` names | writes no setting, leaves the policy unchanged, names it, and exits non-zero | `R-GATE-28`, `R-GATE-29`, `R-GATE-35` | in |
| an Actions event policy `rigger setup-gate` did not write, holding no such conflict | leaves it unchanged and makes its settings hold | `R-GATE-77`, `R-GATE-28` | in |
| a private repository on a plan without rulesets or environments, the forge refusing a read with 403 before the run's first write | writes no setting, names the refused read, and exits non-zero | `R-GATE-79` | in |
| a private repository on a plan without rulesets or environments, the forge refusing a write with 403 | writes each setting the forge accepts, names each it refused with the forge's reason, writes no ruleset requiring "rigger/gate", and exits non-zero | `R-GATE-20`, `R-GATE-24`, `R-GATE-25`, `R-GATE-81` | in |
| a private repository | writes and changes no Actions event policy, finds no conflict in one, and exits 0 where its other settings hold | `R-GATE-15`, `R-GATE-24`, `R-GATE-35` | in |
| a public repository owned by an organization whose own policy covers the gate's workflow | writes the repository's own Actions event policy all the same | `R-GATE-15` | in |
| `rigger.config.mjs` absent, or one Rigger cannot read or refuses | refused: writes no setting, names the config and why, and exits non-zero | `R-GATE-23` | in |
| the key file named absent or unreadable | refused: writes no setting, names the file and why, and exits non-zero | `R-GATE-23` | in |
| the App id given not decimal digits | refused: writes no setting, names the App id and why, and exits non-zero | `R-GATE-23` | in |
| the App id given naming no App installed on the repository | makes its settings hold as for an installed App, and says it cannot tell whether the App is installed; `R-GATE-33` does not hold, so `R-GATE-18` does not apply | `R-GATE-56` | in |
| a token whose reads the forge refuses, the first of them before the run's first write | writes no setting, names the refused read, and exits non-zero | `R-GATE-79` | in |
| a token that can read the repository's settings and cannot write them | writes each setting the forge accepts, names each it refused with the forge's reason, writes no ruleset requiring "rigger/gate", and exits non-zero | `R-GATE-20`, `R-GATE-24`, `R-GATE-25`, `R-GATE-81` | in |
| a run that ended partway, through a refused write or a fault | a later run does what the rows give for the state the repository then holds, and for what that run reads of what earlier runs kept. Whether it can show `rigger setup-gate` wrote a ruleset or policy the earlier run created follows from that read alone | `R-GATE-81`, `R-GATE-74` | in |
| a checkout holding nothing that runs of `rigger setup-gate` kept of what they wrote, whether none was ever kept there or what was kept has since been lost, as in a fresh clone of a repository earlier runs set up | finds no kept fact, which is no refusal. It does what the other rows give, each ruleset and Actions event policy it finds being one it cannot show `rigger setup-gate` wrote. It exits 0 where no row it meets refuses and its settings hold | `R-GATE-77`, `R-GATE-24` | in |
| what earlier runs of `rigger setup-gate` kept of what they wrote, existing and unreadable | writes no setting, names what it cannot read and why, and exits non-zero | `R-GATE-71` | in |
| a ruleset or Actions event policy that `R-GATE-92` reaches | names that ruleset or policy, says it could not keep that fact and that a later run cannot show `rigger setup-gate` wrote it, and exits non-zero. | `R-GATE-92`, `R-GATE-74` | in |
| a run `R-GATE-76` covers | writes no setting, names why, and exits non-zero | `R-GATE-76` | in |
| the gate's workflow leaving the default branch after the run's read found it there | — | — | out: the repository changing during a run, as for two runs at once; `R-GATE-19` and `R-GATE-79` hold of the read the run made |
| anything `rigger doctor`'s gate line reads, changed after a run that exited 0 | — | — | out: `R-GATE-31` does not hold; a later run makes the settings hold for the repository as it then stands |
| a read `rigger doctor` makes that the forge refuses | — | — | out: the line names the refused read, which is no setting `rigger setup-gate` makes hold |
| two runs at once on one repository | — | — | out: one owner runs it by hand |
| `internal` visibility | — | — | out: GitHub offers it only to enterprise organizations |

In the second table, "any" means the row holds whatever that column holds, and "—" means the column does not apply to that object. The table reads each ruleset, branch protection and policy as the run finds it before its first write. One the run creates in that run meets none of its rows. Where the run could not keep the fact that it created one, the row above for that case decides. A ruleset, branch protection or policy holding a conflict `### R-GATE-29 — Conflicts with the gate` names also meets the conflict rows above.

| Object | Source | Visibility | Written by `rigger setup-gate` | The run can show `rigger setup-gate` wrote it | Holds the name `rigger setup-gate` gives what it creates | Requires "rigger/gate" | Holds a conflict `### R-GATE-29 — Conflicts with the gate` names | Holds what the run makes hold | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|---|---|---|---|---|---|---|---|
| a ruleset | the repository's own | any | yes | yes | any | any | any | yes | leaves it holding that, and writes no second ruleset | `R-GATE-14`, `R-GATE-74` | in |
| a ruleset | the repository's own | any | yes | yes | any | any | any | no: not active, or requiring "rigger/gate" pinned to another App | leaves that ruleset active and pinned to the App id given, and writes no second one | `R-GATE-14`, `R-GATE-74` | in |
| an Actions event policy | the repository's own | public | yes | yes | any | — | any | yes | leaves it holding that, and writes no second policy | `R-GATE-15`, `R-GATE-74` | in |
| an Actions event policy | the repository's own | public | yes | yes | any | — | any | no | leaves that policy as `R-GATE-15` names it, and writes no second one | `R-GATE-15`, `R-GATE-74` | in |
| a ruleset | the repository's own | any | any | no | yes | any | any | any | writes no setting, leaves it unchanged, names it and why, and exits non-zero | `R-GATE-28`, `R-GATE-71`, `R-GATE-74` | in |
| a ruleset | the repository's own | any | any | no | any | yes, whatever its enforcement and whatever branches it targets | no | any | writes no setting, leaves it unchanged, names it and why, and exits non-zero | `R-GATE-28`, `R-GATE-71`, `R-GATE-74` | in |
| a ruleset | inherited from the repository's organization or enterprise | any | no | — | yes | any | any | — | leaves it unchanged, makes its settings hold, and exits 0 where they hold; the name decides nothing, since `rigger setup-gate` writes no inherited ruleset | `R-GATE-77`, `R-GATE-28` | in |
| a ruleset | inherited from the repository's organization or enterprise | any | no | — | any | yes | no | — | leaves it unchanged, makes its settings hold, and exits 0 where they hold | `R-GATE-77`, `R-GATE-28` | in |
| classic branch protection | — | any | no | — | — | yes | no | — | leaves it unchanged, makes its settings hold, and exits 0 where they hold | `R-GATE-77`, `R-GATE-28` | in |
| an Actions event policy | the repository's own | public | any | no | yes | — | any | any | writes no setting, leaves it unchanged, names it and why, and exits non-zero | `R-GATE-28`, `R-GATE-71`, `R-GATE-74` | in |
| an Actions event policy | the repository's own | private | any | no | yes | — | any | — | leaves it unchanged, writes and changes no Actions event policy, and exits 0 where its other settings hold; the name decides nothing, since `rigger setup-gate` writes no policy in a private repository | `R-GATE-15`, `R-GATE-24`, `R-GATE-28` | in |
| a ruleset | the repository's own | any | yes | no | no | no | any | — | — | — | out: nothing the run can read tells it from one a person wrote, since the forge does not answer which tool wrote a ruleset. The run may write a second one. `R-GATE-74` leaves this one out of its count from then on, whatever it holds later and whichever checkout a later run is in |
| an Actions event policy | the repository's own | any | yes | no | no | — | any | — | — | — | out: nothing the run can read tells it from one a person wrote, since the forge does not answer which tool wrote a policy. An event policy a run in another checkout wrote, renamed since, is one. The run may write a second one, and `R-GATE-74` leaves this one out of its count from then on |

### R-GATE-15 — An event policy and the gate's workflow

These terms read a policy's `workflow_path` condition, with its include and exclude lists, and its `restrict_action_events` rules. A pattern is plain where it is not `~ALL` and holds none of `*`, `?`, `[`, `]`, `{`, `}` and `!`. The gate's events are the events the gate's workflow declares.

| Term | A policy has it where |
|---|---|
| surely covers the gate's workflow | it has no `workflow_path` condition; or its include list is empty, holds `~ALL` or holds the workflow's path, and its exclude list holds neither that path nor a pattern that is not plain |
| may cover the gate's workflow | it has no `workflow_path` condition; or its exclude list does not hold the workflow's path, and its include list is empty or holds `~ALL`, the workflow's path or a pattern that is not plain |
| allows the gate's events | it holds at least one `restrict_action_events` rule, and each of those rules allows every one of the gate's events |
| lacks one of the gate's events | one of its `restrict_action_events` rules does not allow one of the gate's events |

### R-GATE-29 — Conflicts with the gate

Each source is one `rigger setup-gate` did not write. A rule is pinned to no integration where it names none.

| Source | A conflict where | No conflict where |
|---|---|---|
| a ruleset with `enforcement: active`, of the repository's own or inherited from its organization or enterprise | a rule in it requires "rigger/gate" on the default branch, pinned to an integration other than the App's id | every such rule is pinned to the App's id or to no integration |
| a ruleset whose enforcement is not active | — | always |
| classic branch protection on the default branch | it requires "rigger/gate" pinned to an integration other than the App's id | the check is pinned to the App's id or to no integration |
| in a public repository, an Actions event policy of the repository's own with `enforcement: active` | it may cover the gate's workflow and lacks one of the gate's events, as `### R-GATE-15 — An event policy and the gate's workflow` defines both terms | it cannot cover the workflow, or lacks none of the gate's events |
| an Actions event policy whose enforcement is not active, or any in a private repository | — | always |

### R-GATE-76 — The dispatch descendants setup-gate refuses

Each row is one process that runs `rigger setup-gate`, as it stands when the run starts. A descendant is a process descended from a dispatch, as `R-STATE-29` defines descent. A dispatch's mark is what Rigger gave that dispatch's command to mark the dispatch. A process's environment is replaced where it holds no dispatch's mark, whether the mark is absent from it, empty, or names no dispatch.

A local record is a record of a dispatch's processes, as `### R-STATE-29 — A dispatch's descendants` uses the word, that Rigger keeps in a worktree of the repository the run is in. A local record places a process where it puts that process in a dispatch's process group or among that dispatch's descendants. It places it whether or not Rigger has ended that dispatch.

A live ancestor is one a read of the process table, taken as the run starts, reaches from the process by following the parent it lists for each process. An ancestor that has exited is not live, and neither is any ancestor above one that has exited.

Every process that runs `rigger setup-gate` meets at least one row. The first row it meets decides its scope. So a descendant whose environment was replaced, and that a local record places itself or through a live ancestor, is in, whatever a later row holds of it.

| Descends from a dispatch | Its environment | What a local record places | A worktree of the run's repository holds the dispatching engine's record | Its own record | Its parent | Scope |
|---|---|---|---|---|---|---|
| no | holds a dispatch's mark | — | — | — | — | out: it descends from no dispatch, so `R-GATE-76` does not bind it. This table neither requires nor forbids that `rigger setup-gate` refuse it |
| no | holds no dispatch's mark | — | — | — | — | out: it descends from no dispatch, so `R-GATE-76` does not bind it. The owner's own run of `rigger setup-gate` is one |
| yes | holds its own dispatch's mark | any | any | any | any | in: refused |
| yes | holds another dispatch's mark | any | any | any | any | in: refused |
| yes | replaced | the process, or a live ancestor of it | any | any | any | in: refused |
| yes | replaced | nothing | no | any | any | out: nothing kept in the repository the run is in places the process in a dispatch, so no run there can tell it from a process no dispatch started |
| yes | replaced | neither the process nor a live ancestor of it | any | a read showed it, and no record holds it because Rigger's write of it failed | exited | out: no record holds it, and the parent a record could have linked it through has exited |
| yes | replaced | one or more ancestors of it, none of them live, and not the process | any | any | any | out: the live parent chain reaches none of the ancestors a local record places, so nothing the run can read links the process to a dispatch |
| yes | replaced | nothing. A process the rows of `### R-STATE-29 — A dispatch's descendants` beginning "no read showed it" describe is one, where no local record places the process itself or any ancestor of it. No read may ever have shown it, and a worktree of the run's repository must hold the dispatching engine's record | any | any | any | out: no record kept in a worktree of the repository the run is in places the process or an ancestor of it, so nothing the run can read there tells it from a process no dispatch started |

### R-GATE-100 — Creating the gate App

Each row is a run given no App id, except where it says otherwise. "Its settings" are the ones `R-GATE-77` names for the repository's visibility, read as `R-GATE-65` has them. A run exits where it reports its own status. It ends where a fault or a signal stops it, and then prints nothing further. A run that ends does what the row for a run ending at that point gives, over a row for a run that exits. A refused read, the run's first write and an unconfirmed write are as `### R-GATE-77 — The states setup-gate meets` defines them. From sending its request to create the App until GitHub's answer names an App, a run sends no read: `R-GATE-83` holds while the request awaits its answer, and a refused or unconfirmed request ends the run's requests.

The App table is the three tables below. The first holds what a run does. The second holds a run that left its request to create the App interrupted. The third holds what a run tells the owner of earlier Apps.

The first two rows of the first table hold where the forge and GitHub accept every read, write and creation the run makes. Where any later row of that table, or any row of the second table, applies, it decides the outcome over those two. Where a run meets more than one of those rows, the first of these that applies decides its outcome:

1. A run `R-GATE-76` covers does what that row gives.
2. A run that stops unsure, as `R-GATE-82` defines it, does what the row for that state gives, below or in `### R-GATE-77 — The states setup-gate meets`. So does a run in which the forge refuses a read after it asks the owner to confirm. That row decides whether the run opens a browser, asks for a confirmation, writes a setting or creates an App, and its exit status.
3. A row whose outcome writes no setting and creates no App decides over one that creates an App, as `R-GATE-99` and `R-GATE-80` have it.
4. Any other run does what each row it meets gives.

An earlier run is one on the same repository, in any checkout. It left its request interrupted where it ended after it requested the App's creation and before its output named an App.

An earlier App is an App that exists on GitHub under the user who owns the repository the config names, and that GitHub created from an earlier run's request for that repository. An App under any other account is not one. Whether any run's output named an App does not decide whether it is one.

A later run is one given no App id. Where a row says what a later run does, the rows that run's own state meets decide over it. A later run that one of those rows has refuse before it asks the owner to confirm asks for no confirmation and creates no App. One that asks, and then creates no App, keeps the outcome its own row gives.

In a run that creates the App, no rule already present names that App's id. So every rule `### R-GATE-29 — Conflicts with the gate` reads as pinned to an integration is pinned to another one. What exists on GitHub before and after an App's creation is measured in the spike report `docs/spikes/app-manifest-flow-on-loopback.md`, under "Answers to #1581's three gaps".

| State | What `rigger setup-gate` does | Governing rows | Scope |
|---|---|---|---|
| the repository owned by the user who confirms in the browser | creates the App owned by that user, makes its settings hold, names where to install the App on that repository alone, and exits 0 | `R-GATE-100`, `R-GATE-69`, `R-GATE-90`, `R-GATE-85`, `R-GATE-24` | in |
| the repository owned by an organization, and the user confirming may create Apps for it | creates the App owned by that organization, makes its settings hold, names where to install the App on that repository alone, and exits 0 | `R-GATE-100`, `R-GATE-69`, `R-GATE-90`, `R-GATE-85`, `R-GATE-24` | in |
| the App created under an account other than the one owning the repository | names the App and where its owner deletes it, writes no setting, names both accounts, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-90`, `R-GATE-46`, `R-GATE-86`, `R-GATE-85` | in |
| `gate` holding `GATE_APP_PRIVATE_KEY`, and `GATE_APP_ID` as decimal digits | opens no browser and creates no App. It keeps the App `GATE_APP_ID` names, does what a run given that App id does with `GATE_APP_PRIVATE_KEY` left unchanged, names that App id, and says it cannot tell whether that App is installed | `R-GATE-52`, `R-GATE-58`, `R-GATE-59`, `R-GATE-60` | in |
| `gate` holding one of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` alone, or `GATE_APP_ID` not as decimal digits | creates an App as where `gate` holds neither | `R-GATE-100`, `R-GATE-52` | in |
| an App id given | opens no browser and creates no App; `### R-GATE-77 — The states setup-gate meets` holds what it does | `R-GATE-77`, `R-GATE-55`, `R-GATE-56` | in |
| no confirmation returned: the owner closes the browser or declines; an organization member who may not create Apps; a name already taken, which the owner edits on GitHub's page before confirming | waits at most one hour from asking, then writes no setting, says no confirmation arrived, and exits non-zero. No App exists on GitHub | `R-GATE-49` | in |
| a confirmation arriving after the run stopped waiting at `R-GATE-49`'s hour | the run has already exited as in the row above, having written no setting and created no App. Nothing Rigger does afterwards creates an App from that confirmation | `R-GATE-49` | in |
| GitHub refusing to create the App from the run's confirmation | sends no further request, writes no setting, names GitHub's reason, and exits non-zero | `R-GATE-49` | in |
| a confirmation that does not answer this run's request | creates no App from it, writes no setting, names it as refused, and goes on waiting for its own. Where the run then ends or its hour passes, `gate` is as the run found it | `R-GATE-49`, `R-GATE-50` | in |
| the run ending after the owner confirms and before it requests the App's creation from GitHub | no App exists on GitHub, and `gate` is as the run found it. Where a later run creates an App, it asks for a new confirmation first | `R-GATE-100`, `R-GATE-46` | in |
| the run ending after it names the App and before `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both name it | its output has named the App and where its owner deletes it. `gate` holds no pair of credentials naming two Apps. Where a later run creates an App, it is another App | `R-GATE-46`, `R-GATE-52`, `R-GATE-53` | in |
| the forge refusing a write of `GATE_APP_ID` or `GATE_APP_PRIVATE_KEY` for the App the run created | `gate` holds no pair of credentials naming two Apps. The run names the refused setting and the forge's reason, says the App remains and that a later run does not keep it, gives no installation page, and exits non-zero | `R-GATE-81`, `R-GATE-86`, `R-GATE-85`, `R-GATE-53` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and a later write refused | names the refused setting and the forge's reason, names where to install the App, says the App remains and that a later run keeps it, and exits non-zero | `R-GATE-81`, `R-GATE-86`, `R-GATE-85`, `R-GATE-60` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` both naming the created App, and the run ending before its other settings hold | a later run keeps that App and makes its other settings hold | `R-GATE-53`, `R-GATE-60` | in |
| the forge refusing a read after the run asks the owner to confirm and before it sends its request to create the App | sends no request to create the App. Where every write the run sent was refused, or it sent none, the read comes before the run's first write: the run writes no setting, names the refused read, and exits non-zero. Where the forge confirmed a write, or left one unconfirmed, the run stops unsure: it does what `R-GATE-84` and `R-GATE-91` give. Nothing Rigger does afterwards creates an App from this run's confirmation | `R-GATE-79`, `R-GATE-80`, `R-GATE-82`, `R-GATE-87`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| the run's request to create the App unconfirmed, as where no answer comes by one hour from asking | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It names the account's GitHub Apps, where the owner finds and deletes any App the request created | `R-GATE-82`, `R-GATE-88`, `R-GATE-84`, `R-GATE-91` | in |
| the forge refusing a read after GitHub's answer names the App the run created, whatever the forge answered to the run's writes of `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` | stops unsure: does what `R-GATE-84` and `R-GATE-91` give. It names the App and where its owner deletes it | `R-GATE-82`, `R-GATE-87`, `R-GATE-84`, `R-GATE-91`, `R-GATE-46` | in |
| the App created and its settings holding, and the owner not installing it | exits 0, having named where to install it; `R-GATE-64` does not hold, so `R-GATE-54` does not apply | `R-GATE-24`, `R-GATE-85`, `R-GATE-54` | in |
| the App installed on repositories beyond the one the config names | reports nothing of it: the owner installs after the run, which told them to choose that repository alone | `R-GATE-85` | in |
| no browser can be opened on the host, as over SSH | says so, names the address where the owner confirms, and names the run given an App id and key file as the other route | `R-GATE-57` | in |
| a run `R-GATE-76` covers | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-76`, `R-GATE-80` | in |
| a refused input or a conflict, as `### R-GATE-77 — The states setup-gate meets` and `### R-GATE-29 — Conflicts with the gate` name them, or a read the forge refuses before the run asks the owner to confirm | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-23`, `R-GATE-29`, `R-GATE-79`, `R-GATE-80` | in |
| a state whose row in `### R-GATE-77 — The states setup-gate meets` cites `R-GATE-71`: a ruleset or Actions event policy the run cannot show `rigger setup-gate` wrote, or what earlier runs kept of what they wrote, unreadable | writes no setting, opens no browser, asks for no confirmation, creates no App, names why, and exits non-zero | `R-GATE-71`, `R-GATE-80` | in |
| any secret the flow carries: the confirmation's code, the private key, the webhook secret, the client secret | writes no part of any to its standard output or error, or to any file under the repository or Rigger's state directory; writes the private key nowhere but `GATE_APP_PRIVATE_KEY` | `R-GATE-44`, `R-GATE-45` | in |
| `GATE_APP_ID` and `GATE_APP_PRIVATE_KEY` naming two different Apps, written by a run given an App id or by hand | — | — | out: no run can read a secret's value, so none can tell the pair apart |
| a setting changing while the run waits for the owner's confirmation | — | — | out: one owner runs it by hand, as for two runs at once |
| a public App, or one shared across repositories | — | — | out: the App is the gate of one repository (`R-GATE-41`) |

Each row of the second table is a run given no App id that ends after it requests the App's creation and before its output names an App. Each holds whether or not the run received GitHub's answer.

| When GitHub creates the App | The account that owns the App | What holds | Governing rows | Scope |
|---|---|---|---|---|
| never: the request never reaches GitHub, or GitHub refuses it | — | no App from that request exists on GitHub, and `gate` is as the run found it. A later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-100`, `R-GATE-101`, `R-GATE-102` | in |
| after the run has stopped | the user who owns the repository | the App exists on GitHub, the run's output does not name it, and `gate` is as the run found it. While it exists it is an earlier App to a later run: a later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name. Where the later run creates an App, it is another App | `R-GATE-46`, `R-GATE-53`, `R-GATE-101`, `R-GATE-102` | in |
| before the run has stopped | the user who owns the repository | the App exists on GitHub, the run's output does not name it, and `gate` is as the run found it. While it exists it is an earlier App to a later run: a later run that `R-GATE-101` reaches says that earlier Apps may exist, and names the page `R-GATE-102` has it name. Where the later run creates an App, it is another App | `R-GATE-46`, `R-GATE-53`, `R-GATE-101`, `R-GATE-102` | in |
| before or after the run has stopped | the organization that owns the repository | — | — | out: where GitHub lists an App an organization owns is unmeasured, so nothing here says what a later run tells the owner of it. The spike report `docs/spikes/app-manifest-flow-on-loopback.md` lists such an App under "Scope edges, unproved" |
| before or after the run has stopped | an account other than the one owning the repository | — | — | out: where GitHub lists such an App is unmeasured, since that spike created every App under the account owning its scratch repository. It is not an earlier App, so what `R-GATE-101` and `R-GATE-102` have a later run say does not cover it |

Each row of the third table is a run given no App id on a repository a user owns. It says only what the run tells the owner of earlier Apps, and decides nothing else: the order above does not read it. "Any" means the row holds whatever that column holds. An unsure request is one to create the App that stayed unconfirmed, the earlier run stopping unsure. Two kinds of run are in no row:

- A run on a repository an organization owns is out of scope here, since where GitHub lists an App an organization owns is unmeasured.
- A run that a fault or a signal ends before it asks the owner to confirm prints nothing further.

Every other run has exactly one value in the column "This run":

- **asks**: it asks the owner to confirm the gate App's creation, whatever happens afterwards;
- **keeps an App**: `R-GATE-52` applies to it, and it does not refuse before asking;
- **exits without asking**: every other run that exits without asking the owner to confirm, whatever the reason. A run that refuses before it asks is one, where a row of the first table or of `### R-GATE-77 — The states setup-gate meets` has it write no setting.

| Requests earlier runs left interrupted | Unsure requests of earlier runs | This run | What its checkout holds of what earlier runs kept | What it tells the owner | Governing rows | Scope |
|---|---|---|---|---|---|---|
| none | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| one | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| two or more | any | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | one or more | asks | any | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | any | asks | nothing, as in a fresh clone | says that earlier Apps may exist, and names the page `R-GATE-102` has it name | `R-GATE-101`, `R-GATE-102` | in |
| any | any | exits without asking | any | does not say that earlier Apps may exist, and asks for no confirmation | `R-GATE-80`, `R-GATE-104` | in |
| any | any | keeps an App | any | does not say that earlier Apps may exist, and asks for no confirmation | `R-GATE-52`, `R-GATE-60`, `R-GATE-104` | in |

## R-ESCALATE — where an escalation goes

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-ESCALATE-4 | A maker or the loop raises an escalation. A judge does not; a judge returns a verdict. | the engine | the event record, by what raised each escalation | D3 |
| R-ESCALATE-5 | A kind of work naming the owner as its last judge is the loop running, not an escalation. | the engine | the event record, by owner dispatches against escalations | D3 |
| R-ESCALATE-6 | When a judge returns a fault that must not merge, the loop escalates the card in that category rather than spending its rounds. | the engine | the event record, by the category on each escalation | D3 |
| R-ESCALATE-7 | An escalation carries the card, the reason it escalated, and the work as it stands. | the engine | the event record, by what each escalation carried | D3 |
| R-ESCALATE-8 | A card Rigger escalates to the owner moves to the owner's column and carries the escalation label, a label Rigger fixes. | the engine | the test suite | D3 |
| R-ESCALATE-9 | Rigger posts each escalation to the owner as a comment on the card's issue, carrying what `R-ESCALATE-7` lists, and never leaves the escalation label on a card without that comment. A retried escalation may post the comment again, each copy naming the same category and reason. Its edges are in `### R-ESCALATE-9 — An escalation partly written`. | the engine | the test suite | D3 |
| R-ESCALATE-10 | Rigger dispatches nothing for a card carrying the escalation label, in any column, and escalates it no further, whoever added the label. A card whose pull request the forge holds as merged is the exception, which `R-WORK-35` answers. `rigger plan` names a labelled card as escalated, never as refused. | the engine | the test suite | D3 |
| R-ESCALATE-11 | Rigger reads an escalation as answered once the escalation label is gone from the card, and never removes that label itself. | the engine | the test suite | D3 |
| R-ESCALATE-12 | Rigger escalates a card to the owner as ambiguous, naming the refusal, where it refuses the card for what its workspace, a judge's directory, a scratch directory or the forge's hold on its line of work shows. It escalates at the attempt or pull where the refusal happens, with no second attempt. The refusals are the card-local rows of `### R-FAIL-8 — Environment failures and the hold`. | the engine | the test suite | D3 |
| R-ESCALATE-13 | The set of categories is Rigger's, and a consumer adds none. A consumer may name each category's destination, the owner or one of its roles. Its bound is in `### R-ESCALATE-13 — Escalation destinations`. | the engine | the config validator, for the destinations it refuses | D3, D26 |
| R-ESCALATE-14 | Rigger refuses a configuration naming a role as the destination of a recorded-decision change or of critical, and the refusal names the category. | the config validator | the test suite | D14, D26 |
| R-ESCALATE-15 | Only an ambiguous escalation a maker raises goes to a role, where its category's destination is a role. Rigger sends every escalation the loop raises to the owner, whatever its configured destination. | the engine | the test suite | D26 |
| R-ESCALATE-16 | A card already sent to a role, as its issue shows, goes to the owner when it escalates as ambiguous again. A card whose issue no longer shows it, because a person deleted that record, may go to a role again. | the engine | the test suite | D26 |
| R-ESCALATE-17 | A card whose kind names, as its maker or as one of its judges, the role its ambiguous escalation would go to goes to the owner instead. | the engine | the test suite | D26 |
| R-ESCALATE-18 | Rigger hands a role an escalation goes to the card, its acceptance and the maker's reason, and hands it no judge's verdict. What the maker's reason quotes, and what the role reads through the forge itself, are outside this row. | the engine | the event record, by what each dispatch carried | D26, D18 |
| R-ESCALATE-19 | The set holds exactly three: a change to a recorded decision, a fault that must not merge — the same fault a verdict names — and an ambiguity neither the maker nor its judges could resolve. | the engine | the test suite | D3 |
| R-ESCALATE-20 | Every escalation is one of Rigger's categories. A card escalated to the owner proceeds no further until the owner answers it. A card whose pull request the forge holds as merged is the exception, which `R-WORK-35` answers. | the engine | the event record, by the category on each escalation | D3 |
| R-ESCALATE-22 | A category given no destination goes to the owner. | the engine | the test suite | D3, D26 |
| R-ESCALATE-23 | While a role works on a card, the card keeps its column and carries no escalation label. | the engine | the test suite | D26 |
| R-ESCALATE-21 | Rigger sends a card to the owner, after it went to a role, where any one of these holds: | the engine | the test suite | D26 |
| R-ESCALATE-24 | — the role writes an escalation note of its own, in any category; | the engine | the test suite | D26 |
| R-ESCALATE-25 | — the role exits non-zero; | the engine | the test suite | D26 |
| R-ESCALATE-26 | — the role's dispatch fails to start twice. A role's dispatch that fails to start never closes admission. | the engine | the test suite | D26 |
| R-ESCALATE-27 | A maker, or a role an escalation goes to, that Rigger dispatches, on any provider Rigger ships and on each host Rigger supports, can write the escalation note its instruction asks for, under the settings `rigger init` gives a consumer. | the engine | the test suite | D26 |
| R-ESCALATE-28 | Rigger escalates a card waiting on its checks as ambiguous at the first read that finds one of the consumer's own checks at its head failed, and dispatches no maker for it. Its comment on the card's issue (`R-ESCALATE-9`) names the pull request, its head and each failed check. It says Rigger cannot tell whether the work or its environment failed them. Rigger never escalates it as a fault that must not merge. Its states are in `### R-ESCALATE-28 — A card waiting on its checks`. | the engine | the test suite | D3 |
| R-ESCALATE-29 | Rigger escalates a card waiting on its checks, none of them failed, as ambiguous at the first read at which its wait has reached the bound. The consumer sets the bound, two hours unless the consumer says otherwise. The wait runs from the later of the card's last sound verdict at that head and acceptance, and the latest start the forge shows for one of those checks. The escalation names each check that has not passed, and its state. | the engine | the test suite | D3 |
| R-ESCALATE-30 | Rigger reads the owner's answer to an escalation from the card's issue, and from nowhere else. The answer is each comment written there, from the escalation label's addition to its removal, by an account with write access to the repository. Its bound is in `### R-ESCALATE-30 — What an owner's answer holds`. | the engine | the test suite | D27 |
| R-ESCALATE-31 | Every maker Rigger dispatches for a card after the owner answers an escalation of it is given each escalation of the card that the owner has answered, oldest first. Each comes with its category, its reason and the owner's answer to it. Where that answer holds no comment, the maker is given that the owner answered by removing the label alone. | the engine | the event record, by what each dispatch carried | D27 |
| R-ESCALATE-32 | An owner's answer is no verdict and no change to the acceptance, and nothing the gate admits turns on it. An owner's verdict is no owner's answer, whether or not the card's kind names the owner as a judge. | the engine | the test suite | D35 |
| R-ESCALATE-33 | Where Rigger cannot read the owner's answer to an escalation of a card, it dispatches no maker for the card. It names the card and the read that failed, and reads again at a later pull. That failure escalates nothing, and counts toward no hold. | the engine | the test suite | D3 |
| R-ESCALATE-34 | Once the owner answers an escalation of a card, a verdict ruled before that answer that the work has a fault that must not merge escalates the card no further. Rigger dispatches the card's maker to continue the card, given that verdict, as for a verdict that the work needs revision. | the engine | the test suite | D3, D14 |

### R-ESCALATE-9 — An escalation partly written

| What the forge refused | What the board then shows | What follows | Scope |
|---|---|---|---|
| nothing, on the card's first escalation | the card in the owner's column, labelled, with one comment | — | in |
| nothing, on an escalation retried after a refused move or label | the card in the owner's column, labelled, with one copy of the comment for each invocation that posted it, each naming the same category and reason | — | in |
| the comment | nothing changed | a later invocation escalates the card again | in |
| the move, after the comment | the comment, the card in its column, no label | a later invocation escalates again, and the comment may repeat | in |
| the label, after the comment and the move | the comment, the card in the owner's column, no label | a later invocation escalates again, and the comment may repeat | in |

### R-ESCALATE-13 — Escalation destinations

| What the configuration says | What Rigger does | Scope |
|---|---|---|
| no `escalate` key | every category goes to the owner | in |
| a category's key absent | that category goes to the owner | in |
| a category's destination `owner` | it goes to the owner | in |
| `ambiguous` to a declared role | a maker-raised ambiguity goes to that role; every other goes to the owner | in |
| `ambiguous` to the kind's maker or one of its judges | the card goes to the owner | in |
| `critical` or `recorded-decision` to a declared role | refused, naming the category | in |
| any category to a role the configuration does not declare | refused, naming the role | in |
| any category to a value that is not a string | refused, naming the category | in |
| a key that is no category | refused, naming the key | in |
| `escalate` as a list of categories | refused, naming the key | in |

### R-ESCALATE-28 — A card waiting on its checks

In this table, a check's state is as `### R-SCHED-56 — The state of a consumer check` gives it, and "the bound" is the one `R-ESCALATE-29` sets.

| The consumer's checks at the card's head, as Rigger reads them | What follows | Scope |
|---|---|---|
| every one passed | Rigger merges the card under `R-SCHED-62` | in |
| one failed, whatever the others' states | Rigger escalates the card under `R-ESCALATE-28` at that read | in |
| none failed, some neither passed nor failed, and the wait is below the bound | the card stays where it is, and Rigger reads its checks again at its next read of the board | in |
| none failed, some neither passed nor failed, and the wait has reached the bound | Rigger escalates the card under `R-ESCALATE-29` | in |
| the read fails, or times out | the card stays where it is. Rigger names the read in its output and its record, and reads again at its next read of the board. A failed read escalates nothing | in |
| one failed, then passed on a re-run before Rigger read it | Rigger reads it passed, and the rows above answer the card | in |
| one failed and Rigger escalated the card, then it passed on a re-run, with the label still on | Rigger dispatches nothing for the card (`R-ESCALATE-10`) | in |
| one failed and Rigger escalated the card, then it passed on a re-run, and the owner removed the label | Rigger merges the card under `R-SCHED-62`, in the owner's column or in Review, whichever holds it | in |
| one failed and Rigger escalated the card, and the owner removed the label while it still fails | Rigger escalates the card again at its next read | in |
| one failed and Rigger escalated the card, then a re-run still running when the owner removed the label | the card waits on its checks, and its wait runs as `R-ESCALATE-29` gives it, the re-run's start counting as a start of one of those checks | in |
| the card's head or acceptance changed after its verdicts | — | out: it waits on its checks no longer, and its judges rule again (`R-LOOP-31`) |
| a judge has returned no sound verdict at the head and acceptance | — | out: it waits on no checks |
| the base branch's rules require no check but the gate's own | — | out: a card whose judges are all sound has no consumer check to wait on |
| the forge refuses a write of the escalation | — | out: `### R-ESCALATE-9 — An escalation partly written` governs it |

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

## R-STATE — what survives a restart

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-STATE-1 | The board is the truth for a card's workflow state. Rigger persists no card workflow state of its own. | the engine | the test suite | D1 |
| R-STATE-2 | A restart loses no card and completes no partial one. A card interrupted mid-flight is done again from the beginning, except where `R-WORK-55` refuses to start that card's work again. | the engine | the test suite | D1, D10 |
| R-STATE-3 | A card done again after an interruption is distinguishable afterwards from one done at the first attempt. | the engine | the event record | D1 |
| R-STATE-4 | Except as `R-RECORD-19` gives, Rigger persists only what it cannot rebuild from the board: whether admission is open and why it closed, the processes it must still clean up, and the record. Each survives a restart. | the engine | the test suite | D1 |
| R-STATE-17 | A process works in a directory when its working directory is that directory or lies under it. A process outside every process group Rigger created, and working in no directory Rigger made for a dispatch, is outside this rule. Except as `R-STATE-19` and `R-STATE-28` allow, Rigger ends every process in a process group it created, and every process of its own user working in a dispatch's directory, whenever any of these holds: | the engine | the test suite | |
| R-STATE-7 | — the command Rigger ran in that group returns; | the engine | the test suite | |
| R-STATE-8 | — that command runs past its time; | the engine | the test suite | |
| R-STATE-9 | — Rigger itself exits, unless it is killed outright: ended by a signal that no process can catch or that Rigger cannot safely handle, by an abort, or by a fatal runtime error. | the engine | the test suite | |
| R-STATE-19 | Where Rigger cannot end a process `R-STATE-17` or `R-STATE-10` obliges it to end, it records the process by name and command line as not ended, and waits on it no further. That holds only where Rigger may not signal the process, or where the process outlives Rigger's kill for a bound Rigger sets. Except as `R-STATE-26` allows, where Rigger cannot read which processes a group or a dispatch's directory held, it records that group or directory in their place, and waits on it no further. | the engine | the test suite | |
| R-STATE-28 | Where Rigger's own exit runs past a fixed time, it ends each remaining group without searching that group's directories, keeps that group's record, and its next start ends what remains in them. | the engine | the test suite | |
| R-STATE-29 | A process's parent is the process that started it. A process descends from a dispatch while its parent is in the process group Rigger created for that dispatch, or descends from that dispatch. Once it has descended, it stays the dispatch's after its parent exits, whatever process group or working directory it moves to. Whenever `R-STATE-17`, `R-STATE-28` or `R-STATE-10` obliges Rigger to end a dispatch's processes, Rigger also ends every process descended from that dispatch, except as `### R-STATE-29 — A dispatch's descendants` allows. `R-STATE-12`, `R-STATE-13` and `R-STATE-19` apply to such a process as to one `R-STATE-17` obliges Rigger to end. For `R-STATE-26`, a read that showed it is a read of its dispatch's process group. | the engine | the test suite | |
| R-STATE-30 | While a sign below stands in its record, Rigger starts no dispatch for the repository it works on that host, whatever role or card the dispatch is for. `### R-STATE-30 — Signs Rigger stops on` bounds each sign. A sign is any of these, each until the condition it names: | the engine | the test suite | |
| R-STATE-31 | — a process of a dispatch that Rigger could not end, as `R-STATE-19` has it, until Rigger shows it gone; | the engine | the test suite | |
| R-STATE-32 | — a process group, a dispatch's directory, or a dispatch, recorded in place of processes Rigger could not read, until a later read of it shows none of them alive, or shows it is not the one recorded; | the engine | the test suite | |
| R-STATE-33 | — Rigger's record of the processes it must still clean up, where Rigger cannot read it, until Rigger reads it; | the engine | the test suite | |
| R-STATE-34 | — a write of that record that failed or did not complete, and left it without a process the write would have named, until Rigger shows that process gone. | the engine | the test suite | |
| R-STATE-35 | A start of Rigger tries again to end each process a sign names that it confirms is still the one it recorded, whatever ended its previous run. It also ends each process a read shows alive in a group, directory or dispatch a sign names, where that is still the one recorded. A start that still finds a sign after that starts no work. | the engine | the test suite | |
| R-STATE-36 | A dispatch is running once its command has started. A dispatch running when a sign arises runs to its own end, whatever role or card it is for. A Rigger that finds a sign while running claims no card after it, and ends its run once no dispatch it started still runs. `### R-STATE-36 — Work beside a sign` bounds this. | the engine | the test suite | |
| R-STATE-37 | Where a sign stops Rigger, Rigger names each sign in its output and in the event record, and the verb exits non-zero. It names a process by pid, name and command line, and a failed read by what it read and why. It names a record by its path, and a failed or unfinished write of it by that path and why. | the engine | the test suite | |
| R-STATE-38 | Rigger shows a process gone only by a read of the process table that succeeds and shows no process at its pid is still the one Rigger recorded. A process that has exited and that no parent has yet reaped is gone. | the engine | the test suite | |
| R-STATE-39 | A dispatch that a sign kept from starting spends none of its card's attempts, and counts toward no hold under `R-FAIL-8`. | the engine | the test suite | |
| R-STATE-40 | While a sign stands in its record, Rigger starts no dispatch for the repository it works on that host, whatever role or card the dispatch is for. A sign is any that `R-STATE-31`, `R-STATE-46`, `R-STATE-33` or `R-STATE-34` names, each until the condition it names. `### R-STATE-40 — Signs Rigger stops on` bounds each sign. | the engine | the test suite | |
| R-STATE-46 | A process group, a dispatch's directory, or a dispatch, recorded in place of processes Rigger could not read, is a sign under `R-STATE-40`. It is one from when its failure stands under `R-STATE-41`, or from a start that finds it recorded. It stays one until a later read of it settles the failure as `R-STATE-44` has it. | the engine | the test suite | |
| R-STATE-41 | While Rigger runs, a read of a running dispatch that fails, whether it timed out or failed otherwise, stands as a sign only as these hold. `### R-STATE-41 — A failed read of a running dispatch` bounds them: | the engine | the test suite | |
| R-STATE-42 | — Rigger reads that dispatch again, and at least one later read of it ends within 60 s of the first failed read; | the engine | the test suite | |
| R-STATE-43 | — except as `R-STATE-45` has it, the failure stands no earlier than the end of a later read that did not settle it. Unless a later read settled it first, it stands no later than 60 s after the first failed read; | the engine | the test suite | |
| R-STATE-44 | — a later read settles the failure where it succeeds while the dispatch's command still runs, where it shows none of the dispatch's processes alive, or where it shows the group or directory is not the one recorded; | the engine | the test suite | |
| R-STATE-45 | — where Rigger's own exit begins before the failure stands or is settled, the failure stands as a sign at once, and that exit keeps the fixed time of `R-STATE-28`. | the engine | the test suite | |
| R-STATE-47 | A dispatch is running once its command has started. A dispatch running when a sign arises runs to its own end, whatever role or card it is for. A Rigger that finds a sign while running claims no card while a sign stands. It claims again from the first claim it would make once no sign stands. It ends its run once no dispatch it started still runs while a sign still stands. `### R-STATE-47 — Work beside a sign` bounds this. | the engine | the test suite | |
| R-STATE-48 | While a sign under `R-STATE-46` stands in a run, Rigger reads again what it names at least once every 60 s while a dispatch Rigger started still runs, and once more before it ends the run. Where such a read shows processes alive of a dispatch whose command has returned, still the ones recorded, Rigger ends them. | the engine | the test suite | |
| R-STATE-49 | Rigger names each sign that arises while it runs in its output and in the event record as the sign arises, with what `R-STATE-37` requires for that sign's kind. It names the sign before any other dispatch running when the sign arose ends, and before the run ends. | the engine | the test suite | |
| R-STATE-10 | If Rigger is itself killed outright, its next start ends what remains of each dispatch whose process group it recorded, except as `R-STATE-11` and `R-STATE-19` allow. | the engine | the test suite | |
| R-STATE-11 | A start that cannot read its record of process groups ends nothing, starts no work, and names the record. A start that cannot tell whether a recorded group is still the one Rigger recorded ends nothing in it, starts no work, and names the group. A later start ends such a group only once it confirms the group is still Rigger's. | the engine | the test suite | |
| R-STATE-12 | Except as `R-STATE-26` allows, Rigger records every process it had to end by force. Where it cannot read which processes a group held, it records the group it ended in their place. | the engine | the event record, by the kill events it holds | |
| R-STATE-13 | Where Rigger ends without having settled which repository it serves, it reports each process it ended by force on standard error instead of recording it, except as `R-STATE-26` allows. It writes nothing under its target. | the engine | standard error, by the forced ends a Rigger that never settled its repository reports there | |
| R-STATE-26 | Rigger's record of forced ends holds only what its reads of the process table can show. Before Rigger kills a process group, its reads may list none of the group's processes for as long as it reads while the system still reports the group present. Rigger then cannot read which processes the group held, as `R-STATE-12` and `R-STATE-19` put it. After the kill, a read shows the processes it lists, because a process Rigger killed can still be reported present while it exits. A process that no read of its group or of a dispatch's directory showed, while those reads showed which processes the group or directory held, is outside `R-STATE-12`, `R-STATE-13` and `R-STATE-19`, and Rigger need not record it. | the engine | the test suite | |
| R-STATE-14 | A command's result is its exit code and what reached its output until Rigger stopped reading that output. | the engine | the test suite | |
| R-STATE-15 | A command that returns on its own gives its result's exit code, and no process that outlives it changes that code. | the engine | the test suite | |
| R-STATE-16 | A command that Rigger ended at its time has a result that never reads as success, whatever it exited with. The same holds for a command whose ending Rigger saw was by a signal. | the engine | the test suite | |
| R-STATE-18 | Rigger leaves no process stopped that it stopped, whether or not the process is still in a process group Rigger created. This holds unless Rigger is killed outright, as `R-STATE-9` defines it. | the engine | the test suite | |

### R-STATE-29 — A dispatch's descendants

Each row is one process that descended from a dispatch and left its process group. A read is one read of the process table that Rigger takes while the dispatch's command runs, or as it ends the dispatch.

In these rows, a process's parent is the process that started it, as the `R-STATE-29` row defines the word. A process that has exited is not descended from the dispatch at a read taken after it exits. A process that has descended stays the dispatch's after its parent exits, as the `R-STATE-29` row has it.

| What the reads showed | How Rigger ends the dispatch | Scope |
|---|---|---|
| a read showed it while its parent was in the dispatch's process group or descended from the dispatch, whatever a later read showed or whether a later read failed | as `R-STATE-17` obliges | in: ended |
| the same, and Rigger's next start confirms the process is still the one a read showed | Rigger's own exit runs past the fixed time of `R-STATE-28` | in: ended by Rigger's next start |
| the same, Rigger recorded it, and Rigger's next start confirms the process is still the one recorded | Rigger is killed outright | in: ended by Rigger's next start, as `R-STATE-10` has it |
| the same, and Rigger's next start cannot confirm the process at that pid is still the one recorded | Rigger is killed outright, or its own exit runs past the fixed time of `R-STATE-28` | out: the next start ends nothing at that pid, and records the process as not ended |
| the same, and Rigger had not yet recorded it | Rigger is killed outright | out: no record of it survives |
| no read showed it while its parent was in the dispatch's process group or descended from the dispatch, and a read failed while the dispatch ran | any | out: Rigger records the dispatch and why in its place, as `R-STATE-19` records a group it cannot read |
| no read showed it while its parent was in the dispatch's process group or descended from the dispatch, and no read failed | any | out: a known escape. An immediate double fork is the known case: a descendant starts a process that leaves the dispatch's process group, starts this one, and exits at once |
| it started after the last read before Rigger ended the dispatch's process group | any | out: no read could show it |

### R-STATE-30 — Signs Rigger stops on

Each row is one thing Rigger knows of an earlier dispatch's process, or of its record, at the moment it would start a dispatch. A read of a dispatch is a read of its process group, of each of its directories, and of each process Rigger recorded as descended from it. A read that fails shows nothing.

| What Rigger has | Scope |
|---|---|
| a process of a dispatch that Rigger could not end, and a later read shows a process at its pid that is still the one Rigger recorded | in: a sign |
| a process of a dispatch that Rigger could not end, and a later read cannot tell whether the process at its pid is still the one Rigger recorded | in: a sign |
| a process of a dispatch that Rigger could not end, where the sink refused the event recording it | in: a sign, as any process Rigger could not end |
| a process of a dispatch that Rigger could not end, and a later read lists no process at its pid, or one that is not the one Rigger recorded | out: shown gone, so no sign |
| a process of a dispatch that Rigger could not end, now exited and not yet reaped by its parent | out: shown gone, so no sign |
| a descendant a later start cannot confirm is still the one recorded because a read shows it is another process, recorded as not ended under `### R-STATE-29 — A dispatch's descendants` | out: shown gone, so no sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, and every later read of it failed | in: a sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, and a later read of it succeeded and showed none of its processes alive | out: no sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, still the one recorded, and a later read of it succeeded and showed processes of it alive | in: a sign. A start ends those processes, as `R-STATE-35` has it, and the sign stands until a later read shows none of them alive |
| a group recorded in place of the processes Rigger could not read, whose id a later read shows is now another group's | out: no longer the one recorded, so no sign |
| a directory recorded in place of the processes Rigger could not read, gone from its path or replaced there | out: no longer the one recorded, so no sign |
| a process still working in such a directory after it left its path | out: no read can find it there, as no read showed it |
| a record Rigger cannot read, at a start or while it runs | in: a sign, and at a start `R-STATE-11` holds as well |
| a recorded group Rigger cannot confirm is the one it recorded | out of `R-STATE-30`: `R-STATE-11` governs alone, and has the start start no work |
| a write of the record that failed while Rigger runs, leaving the record without a process the write would have named | in: a sign, until that process is shown gone |
| at a start, a write of the record that did not complete, where Rigger can read what that write would have named | in: a sign, until each process it named and the record does not is shown gone |
| at a start, a write of the record that did not complete, where Rigger cannot read what that write would have named | in: a record Rigger cannot read |
| a write of the record that failed outright, after which Rigger was killed outright | out: the next start has nothing to read the failure from |
| a write that left the record without a process the write would have named, where each later write of it failed, no unfinished write remained at Rigger's own exit, and Rigger had not shown the process gone by then | out: the next start has nothing to read the failure from. Rigger names the sign on standard error at that exit, as `R-STATE-37` names it |
| a process Rigger saw and had not yet recorded when it was killed outright, as `### R-STATE-29 — A dispatch's descendants` has it | out: no record of it survives |
| a dispatch's start in the event record with no end, whose process group Rigger was killed outright before recording | out: the start event names no group and no directory identity, so no read could show the sign gone |
| a process no read showed, where no read failed; an immediate double fork's grandchild is the known case | out: a known escape, which `### R-STATE-29 — A dispatch's descendants` names |
| a process that started after the last read before Rigger ended its dispatch's process group | out: no read could show it |
| a record removed by anyone but Rigger | out: Rigger cannot tell it from no record |
| a process of a command that is not a dispatch, which Rigger could not end | out: it belongs to no dispatch. `R-STATE-19` still records it |
| a sign another engine holds, for another repository on the same host | out: each engine stops on the signs in its own record |
| a dispatch on another host | out: `D11` keeps one engine per repository, and `D13` makes macOS v0's only host |

### R-STATE-36 — Work beside a sign

Each row is one piece of work other than the dispatch whose process is the sign. A panel's judges run together, so each judge of a panel is a row here, as a step or another card's maker is.

| The other work | Scope |
|---|---|
| a dispatch Rigger would start after the sign arose, in the same run, for any role or card: the same card's next attempt, its next round, a judge, a provisioning step, or an escalation's role | in: not started |
| a dispatch whose start Rigger recorded, and whose command had not started when the sign arose | in: its command does not start, and `R-STATE-39` holds |
| a judge's dispatch whose start Rigger recorded, and whose command never started because of a sign | out of `R-LOOP-25`, which covers a judge's dispatch that started: it is no judge failure, and counts toward no escalation under `R-LOOP-26` |
| a dispatch whose command had started when the sign arose, for any role or card, a judge of the same panel among them | out of the refusal: it runs to its own end |
| a card Rigger would claim after the sign arose, in the same run | in: not claimed |
| a board move, an escalation note or a merge for a card already claimed, that is not a dispatch | out of the refusal: the rows refuse dispatches and claims only |
| a dispatch Rigger would start in a later run, where a sign still stands once the start has tried again to end each process a sign names | in: not started, since the start starts no work |
| a dispatch Rigger would start in a later run, where the start has shown every sign gone | out: started as any dispatch is |
| `rigger plan` while a sign stands | out: `plan` reads no process table, so it lists cards a start held by a sign will not pull |

### R-STATE-40 — Signs Rigger stops on

Each row is one thing Rigger knows of an earlier dispatch's process, or of its record, at the moment it would start a dispatch. A read of a dispatch is a read of its process group, of each of its directories, and of each process Rigger recorded as descended from it. A read that fails shows nothing.

| What Rigger has | Scope |
|---|---|
| a process of a dispatch that Rigger could not end, and a later read shows a process at its pid that is still the one Rigger recorded | in: a sign |
| a process of a dispatch that Rigger could not end, and a later read cannot tell whether the process at its pid is still the one Rigger recorded | in: a sign |
| a process of a dispatch that Rigger could not end, where the sink refused the event recording it | in: a sign, as any process Rigger could not end |
| a process of a dispatch that Rigger could not end, and a later read lists no process at its pid, or one that is not the one Rigger recorded | out: shown gone, so no sign |
| a process of a dispatch that Rigger could not end, now exited and not yet reaped by its parent | out: shown gone, so no sign |
| a descendant a later start cannot confirm is still the one recorded because a read shows it is another process, recorded as not ended under `### R-STATE-29 — A dispatch's descendants` | out: shown gone, so no sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read while Rigger runs, whose failure neither stands nor is settled under `R-STATE-41` | out: not yet a sign. `### R-STATE-41 — A failed read of a running dispatch` gives the run's outcome |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, whose failure stands under `R-STATE-41` or that a start found recorded, and every later read of it failed | in: a sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, and a later read of it succeeded and showed none of its processes alive | out: no sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, and a later read of it succeeded while its dispatch's command still ran | out: settled, as `R-STATE-44` has it, so no sign |
| a group, directory or dispatch recorded in place of the processes Rigger could not read, still the one recorded, and a later read of it succeeded once its dispatch's command had returned and showed processes of it alive | in: a sign, once its failure stands. A start ends those processes, as `R-STATE-35` has it, and a running Rigger does, as `R-STATE-48` has it. The sign stands until a later read shows none of them alive |
| a group recorded in place of the processes Rigger could not read, whose id a later read shows is now another group's | out: no longer the one recorded, so no sign |
| a directory recorded in place of the processes Rigger could not read, gone from its path or replaced there | out: no longer the one recorded, so no sign |
| a process still working in such a directory after it left its path | out: no read can find it there, as no read showed it |
| a record Rigger cannot read, at a start or while it runs | in: a sign, and at a start `R-STATE-11` holds as well |
| a recorded group Rigger cannot confirm is the one it recorded | out of `R-STATE-40`: `R-STATE-11` governs alone, and has the start start no work |
| a write of the record that failed while Rigger runs, leaving the record without a process the write would have named | in: a sign, until that process is shown gone |
| at a start, a write of the record that did not complete, where Rigger can read what that write would have named | in: a sign, until each process it named and the record does not is shown gone |
| at a start, a write of the record that did not complete, where Rigger cannot read what that write would have named | in: a record Rigger cannot read |
| a write of the record that failed outright, after which Rigger was killed outright | out: the next start has nothing to read the failure from |
| a write that left the record without a process the write would have named, where each later write of it failed, no unfinished write remained at Rigger's own exit, and Rigger had not shown the process gone by then | out: the next start has nothing to read the failure from. Rigger names the sign on standard error at that exit, as `R-STATE-37` names it |
| a process Rigger saw and had not yet recorded when it was killed outright, as `### R-STATE-29 — A dispatch's descendants` has it | out: no record of it survives |
| a dispatch's start in the event record with no end, whose process group Rigger was killed outright before recording | out: the start event names no group and no directory identity, so no read could show the sign gone |
| a process no read showed, where no read failed; an immediate double fork's grandchild is the known case | out: a known escape, which `### R-STATE-29 — A dispatch's descendants` names |
| a process that started after the last read before Rigger ended its dispatch's process group | out: no read could show it |
| a record removed by anyone but Rigger | out: Rigger cannot tell it from no record |
| a process of a command that is not a dispatch, which Rigger could not end | out: it belongs to no dispatch. `R-STATE-19` still records it |
| a sign another engine holds, for another repository on the same host | out: each engine stops on the signs in its own record |
| a dispatch on another host | out: `D11` keeps one engine per repository, and `D13` makes macOS v0's only host |

### R-STATE-41 — A failed read of a running dispatch

Each row is one dispatch that was running when a read of it first failed while Rigger ran, and what the later reads of that dispatch in the same run showed. A read of a dispatch is as `### R-STATE-40 — Signs Rigger stops on` defines it. Where a row's first column names both, its outcome is the same whether the first failed read timed out or failed otherwise. Rigger's claiming is as `R-STATE-47` has it, and its dispatches as `R-STATE-40` has them.

| The first failed read | The later reads of that dispatch in the same run | The failure | Claiming | The run's end |
|---|---|---|---|---|
| timed out | none has ended yet | does not yet stand | as with no failure | as with no failure |
| failed otherwise | none has ended yet | does not yet stand | as with no failure | as with no failure |
| timed out, or failed otherwise | before the failure stands, a read succeeds and shows none of the dispatch's processes alive | settled, so it never stands | as with no failure | as with no failure |
| timed out, or failed otherwise | after the failure stood, a read succeeds and shows none of the dispatch's processes alive | the sign ends at that read | none from when the sign arose; Rigger claims again from that read, where no other sign stands | the run does not end on that sign |
| timed out, or failed otherwise | before the failure stands, a read succeeds while the dispatch's command still runs, and shows processes of it alive, still the ones recorded | settled, so it never stands. Those processes are the dispatch's, and Rigger ends them as `R-STATE-17` and `R-STATE-29` oblige | as with no failure | as with no failure |
| timed out, or failed otherwise | after the failure stood, a read succeeds while the dispatch's command still runs, and shows processes of it alive, still the ones recorded | the sign ends at that read. Rigger ends those processes as `R-STATE-17` and `R-STATE-29` oblige | none from when the sign arose; Rigger claims again from that read, where no other sign stands | the run does not end on that sign |
| timed out, or failed otherwise | before the failure stands, a read succeeds once the dispatch's command has returned, and shows processes of it alive, still the ones recorded | not settled. Rigger ends those processes as `R-STATE-17` obliges. A later read that shows none of them alive settles it; otherwise it stands as `R-STATE-43` has it | as with no failure until it stands; then as in the row after this one | as with no failure where it is settled; otherwise as in the row after this one |
| timed out, or failed otherwise | after the failure stood, a read succeeds once the dispatch's command has returned, and shows processes of it alive, still the ones recorded | the sign stands. Rigger ends those processes as `R-STATE-48` has it, and the sign stands until a later read shows none of them alive | none while the sign stands; Rigger claims again from the read that shows none alive, where no other sign stands | the run ends as in the row where every later read fails, unless a read shows none alive first |
| timed out, or failed otherwise | before the failure stands, a read shows the group or directory is no longer the one recorded | settled, so it never stands | as with no failure | as with no failure |
| timed out, or failed otherwise | after the failure stood, a read shows the group or directory is no longer the one recorded | the sign ends at that read | none from when the sign arose; Rigger claims again from that read, where no other sign stands | the run does not end on that sign |
| timed out, or failed otherwise | every later read in the run fails | stands no earlier than the end of the first later read, and no later than 60 s after the first failed read, as `R-STATE-43` has it | none from when it stands | the run ends once no dispatch Rigger started still runs, and the read `R-STATE-48` has Rigger make then fails too. The verb exits non-zero, naming each sign as `R-STATE-37` has it. The next start tries again under `R-STATE-35` |
| timed out, or failed otherwise | Rigger's own exit begins before the failure stands and before any later read settles it | stands at once, as `R-STATE-45` has it | none, since Rigger is exiting | the exit keeps the fixed time of `R-STATE-28`, and the next start tries again under `R-STATE-35` |
| a read that fails at a start, of a dispatch an earlier run recorded | any | out of `R-STATE-41`: a sign at once, as `R-STATE-46` has it | the start starts no work, as `R-STATE-35` has it | not reached: the start stops, as `R-STATE-37` has it |
| any | a process a read showed descended from the dispatch, as `R-STATE-29` has it, whatever happened to it between the first failed read and a later read that settled the failure | in: still the dispatch's, and Rigger ends it as the row of `### R-STATE-29 — A dispatch's descendants` for a process a read showed has it, with `R-STATE-12`, `R-STATE-13` and `R-STATE-19` applying to it. Settling the failure changes nothing Rigger owes that process | as with no failure | as with no failure |
| any | a process no read showed descended from the dispatch, which left the group, and whose parent exited, between the first failed read and a later read that settled the failure | out: no read showed that process, so it is outside `R-STATE-12`, `R-STATE-19` and `R-STATE-46`. It is a known escape, as an immediate double fork is under `### R-STATE-29 — A dispatch's descendants` | as with no failure | as with no failure |

### R-STATE-47 — Work beside a sign

Each row is one piece of work other than the dispatch whose process is the sign. A panel's judges run together, so each judge of a panel is a row here, as a step or another card's maker is.

| The other work | Scope |
|---|---|
| a dispatch Rigger would start after the sign arose and while a sign stands, in the same run, for any role or card: the same card's next attempt, its next round, a judge, a provisioning step, or an escalation's role | in: not started |
| a dispatch whose start Rigger recorded, and whose command had not started when the sign arose | in: its command does not start, and `R-STATE-39` holds |
| a judge's dispatch whose start Rigger recorded, and whose command never started because of a sign | out of `R-LOOP-25`, which covers a judge's dispatch that started: it is no judge failure, and counts toward no escalation under `R-LOOP-26` |
| a dispatch whose command had started when the sign arose, for any role or card, a judge of the same panel among them | out of the refusal: it runs to its own end |
| a card Rigger would claim after the sign arose and while a sign stands, in the same run | in: not claimed |
| a card Rigger would claim, or a dispatch it would start, in the same run once no sign stands | out of the refusal: claimed or started as any is |
| a read of a running dispatch that failed, whose failure neither stands nor is settled under `R-STATE-41` | out: no sign has arisen, so claims and dispatches go on |
| a board move, an escalation note or a merge for a card already claimed, that is not a dispatch | out of the refusal: the rows refuse dispatches and claims only |
| a dispatch Rigger would start in a later run, where a sign still stands once the start has tried again to end each process a sign names | in: not started, since the start starts no work |
| a dispatch Rigger would start in a later run, where the start has shown every sign gone | out: started as any dispatch is |
| `rigger plan` while a sign stands | out: `plan` reads no process table, so it lists cards a start held by a sign will not pull |

## R-FAIL — infrastructure failure

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-FAIL-1 | Work that failed before the maker ran its first command is tried again rather than judged. Nothing about the work has been shown. | the engine | the event record, by whether a maker emitted anything | D12 |
| R-FAIL-2 | An infrastructure failure dispatches no maker, and the card is tried once more. | the engine | the event record, by attempts against starts | D12 |
| R-FAIL-4 | An infrastructure failure never escalates to the owner as a fault in the work. | the engine | the event record, by the category on each escalation | D3, D12 |
| R-FAIL-8 | Rigger closes admission, and records why, when a card's second attempt fails in its environment the same way its first did. The ways are in `### R-FAIL-8 — Environment failures and the hold`. | the engine | the event record, by failures counted against the hold | D12 |

### R-FAIL-8 — Environment failures and the hold

Each failure is one of three classes:

- **a host failure:** a second attempt that fails the same way closes admission;
- **card-local:** it escalates under `R-ESCALATE-12` at once, and an attempt pair that includes one escalates rather than stops;
- **out:** neither.

| Failure | Class | The same way when | Scope |
|---|---|---|---|
| the workspace not made, because git or the file system gave no answer, or none in time | host | always | in |
| a continuing workspace's fetch failing or timing out (`R-WORK-25`) | host | always | in |
| a required provisioning step that never started | host | it is the same step | in |
| a required step that exited non-zero or ran past its time | host | it is the same step | in |
| the maker's dispatch never started, its scratch directory made, or its scratch directory not made because the file system gave no answer, or none in time | host | always | in |
| the directory at the card's workspace path, refused under `R-WORK-13` | card-local | — | in: `R-ESCALATE-12` |
| a role's scratch directory refused under `R-WORK-26`, the maker's or a judge's | card-local | — | in: `R-ESCALATE-12` |
| a judge's directory refused under `R-WORK-20` | card-local | — | in: `R-ESCALATE-12` |
| the card's branch checked out in a worktree elsewhere (`R-WORK-25`) | card-local | — | in: `R-ESCALATE-12` |
| the forge holding the card's line of work, or a merged pull request from it, under `R-WORK-55` | card-local | — | in: `R-ESCALATE-12` |
| more than one open pull request from the card's line of work | card-local | — | in: `R-ESCALATE-12` |
| a card in the owner's column with no pull request from its line of work | card-local | — | in: `R-ESCALATE-12` |
| a host failure on one attempt and a card-local refusal on the other | card-local | — | in: `R-ESCALATE-12`, never a hold |
| the line of work moved, or deleted, since L2 read it (`R-WORK-25`) | out | — | out: the next pull reads the forge again |
| two attempts failing in different host ways | out | — | out: the card stops, and admission stays open |
| a derived branch name git refuses | out | — | out: the card stops at the attempt that meets it, with no second attempt, and admission stays open |
| a worktree root that is not an absolute path | out | — | out: the card stops at the attempt that meets it, with no second attempt, and admission stays open |
| an optional step that failed or never started | out | — | out: `R-PROV-2` |
| a judge's directory not made, or a required step in a judge's `head` that failed or never started | out | — | out: no second attempt is made in that invocation, and the next invocation tries again |
| a judge's scratch directory not made because the file system gave no answer, or none in time | out | — | out: no second attempt is made in that invocation, and the next invocation tries again |
| a judge's dispatch that never started because its provider has no adapter, or its tier no model in that adapter | out | — | out: the config validator refuses a configuration naming either, and Rigger pulls no card under a configuration the validator refuses |
| a judge's dispatch that never started because its provider's CLI is not found on the host | host | it is the same provider | in |
| a judge's dispatch that never started because its provider's CLI is not executable on the host | host | it is the same provider | in |
| a judge's dispatch that never started because the host refused its command line as too long | host | always | in |
| a judge's dispatch that never started because its command line holds a character the host cannot pass | host | always | in |
| a judge's agent file on the main line that lies outside the repository (`R-SAFE-6`) | host | it is the same file | in |
| a judge's agent file on the main line that is a link that cannot be resolved | host | it is the same file | in |
| a judge's agent file on the main line that cannot be read | host | it is the same file | in |
| Claude Code settings on the main line that are no JSON object Rigger can read, for a judge on Claude Code | host | always | in |
| Claude Code settings on the main line that declare a Bash rule for a compound command line, for a judge on Claude Code | host | always | in |
| a Codex configuration on the main line that cannot be read, for a judge on Codex | host | always | in |
| a path above a judge's `main` that holds a character Claude Code's `CLAUDE.md` exclusions read as a pattern, for a judge on Claude Code | host | it is the same path | in |
| a judge's `head` whose real path holds a character other than a letter, a digit, a space or one of `/._+-`, for a judge on Claude Code | host | it is the same path | in |
| a judge's directory whose real path holds a character Rigger cannot read back from the processes working there | host | it is the same path | in |
| a judge's scratch directory whose real path holds a character Rigger cannot read back from the processes working there | host | it is the same path | in |
| a judge's check of the skills Codex would load that exits non-zero | host | always | in |
| a judge's check of the skills Codex would load that answers nothing Rigger can read | host | always | in |
| a judge's check of the skills Codex would load that names a skill whose real path cannot be read | host | always | in |
| a judge's check of the skills Codex would load that runs past its time | host | always | in |
| a judge's dispatch that never started because its provider adapter set an environment variable Rigger may not set | host | it is the same variable | in |
| a judge's dispatch that never started because Rigger handed it a scratch base or repository that is no absolute path | host | always | in |
| a judge's dispatch that never started because Rigger handed it no dispatch id, or one its record of process groups cannot hold | host | always | in |
| a judge's dispatch that never started because Rigger handed it a time that is no positive number of milliseconds | host | always | in |
| a judge's dispatch that never started because Rigger handed it no way to record its events | host | always | in |
| the file system failing the write of Rigger's record of process groups before a judge's dispatch starts | host | always | in |
| the file system failing to make the Codex home or temporary directory in a judge's scratch directory | host | always | in |
| the file system failing to write a file the Codex home in a judge's scratch directory holds | host | always | in |
| a judge's dispatch that never started because the host could not spare a process or memory for it | host | always | in |
| a judge's dispatch that never started because a directory made for it was gone or unreadable when it started | host | always | in |
| a judge's dispatch that never started because its working directory was replaced, so that its real path lies outside the judge's directory | host | always | in |
| a judge's dispatch that never started because another dispatch's entry in Rigger's record of process groups held the judge's directory | host | always | in |
| Rigger's record of process groups that cannot be read, or that holds no list of entries Rigger can read, when a judge's dispatch is about to start | out | — | out: a sign under `R-STATE-33`, so `R-STATE-39` holds |
| a dispatch that never started because a sign under `R-STATE-30` stood, whatever its role or card | out | — | out: `R-STATE-39`; this row governs over any other row that names the same dispatch |
| Claude Code settings on the main line holding a permission rule Rigger cannot read as text, for a judge on Claude Code | host | always | in |
| the owner's home directory that cannot be found, for a judge on Codex where `CODEX_HOME` is not set | host | always | in |
| a configuration naming, as a judge's agent file, a value that is no string | host | always | in |
| a judge's dispatch that never started because the host had no file descriptor to spare for it | host | always | in |
| a judge's dispatch that never started for any other error the host reported while Rigger started a process or used the file system for it, which no other row names | host | always | in |
| a judge's dispatch that never started because Rigger could not record one of its events | out | — | out: `R-RECORD-9` |
| a maker that ran its first command and then failed | out | — | out: the work's failure, not the environment's |
| two cards each failing once | out | — | out: counted per card |
| a card refused for its acceptance's form (`R-CARD-7`, `R-CARD-8`) | out | — | out: it stays a refusal `rigger plan` reports |
| a card refused for its kinds (`R-SCHED-12`) | out | — | out: it stays a refusal `rigger plan` reports |
| a card refused for its labels' tiers or providers (`R-LOOP-13`, `R-LOOP-16`) | out | — | out: it stays a refusal `rigger plan` reports |
| a card refused for a hand label (`R-SCHED-46`, `R-SCHED-48`) | out | — | out: it stays a refusal `rigger plan` reports |

## R-PROV — provisioning

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-PROV-1 | A provisioning step declares whether the work requires it. A step that does not declare it is optional. | the consumer's configuration | the config validator | D12 |
| R-PROV-2 | An optional step that fails is recorded, and the work proceeds. | the engine | the event record | D12 |
| R-PROV-3 | A required step that fails stops the card before any maker runs, so it is the environment that failed and not the work. | the engine | the event record, by whether a maker emitted anything | D12 |
| R-PROV-4 | Rigger runs a card's provisioning steps one at a time, in the order its kind of work lists them, each in the card's workspace. Every one of them ends before the maker that follows them starts. | the engine | the test suite | D12 |
| R-PROV-5 | A provisioning step that runs past its time has failed, as a step exiting non-zero has. | the engine | the test suite | D12 |

## R-CONFLICT — two cards touching one thing

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFLICT-1 | Two cards changing the same thing never silently overwrite each other. One of them is stopped and returned to its maker. | the engine | the repository's history, by a change silently lost | D5 |

## R-RECORD — what Rigger records

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-RECORD-1 | Rigger records what it did from its first dispatch, without the consumer turning anything on. | the engine | the test suite | |
| R-RECORD-2 | The record yields signals for how work ran: how long it took, how often a host fault interrupted it, how often a process outlived its dispatch, and what the queue was carrying. | the engine | the test suite | |
| R-RECORD-3 | It yields signals for how work turned out: rounds per kind of work, how much came back, how often a tier was corrected, how often work escalated and why, and which proposals were taken. | the engine | the test suite | |
| R-RECORD-4 | An owner can read those signals back without reading the raw record. | the engine | the test suite | |
| R-RECORD-5 | Rigger never rewrites what it already recorded. | the engine | the test suite | |
| R-RECORD-6 | The record loses no event. What Rigger emitted is what a later reader finds. | the engine | the test suite | |
| R-RECORD-7 | Every event says when it happened, which run it belongs to, and which card and dispatch it concerns, so a reader can put two events beside each other. | the engine | the test suite | |
| R-RECORD-9 | When Rigger cannot record an event, it says what went unrecorded and starts no further work until it can. | the engine | the test suite | |
| R-RECORD-10 | Rigger's record of the end of every merge its lane starts names why the pull request was not merged, whatever the outcome other than merged. What each outcome names is in `### R-RECORD-10 — Why a merge ended unmerged`. | the engine | the test suite | |
| R-RECORD-11 | After an attempt that continues a card's work, where the maker exits successfully, Rigger's record names the head of the card's pull request that Rigger last read under `R-WORK-58`. | the engine | the test suite | |
| R-RECORD-12 | Where Rigger read the forge again under `R-SCHED-26` or `R-WORK-58`, its record of the merge's end, or of the card's move to review or stay in coding, names how many reads it made. It also names how long after the first read the last one came. | the engine | the test suite | |
| R-RECORD-13 | A copy of the record that Rigger places beyond the consumer's own machine holds, as of each successful push, every event the original held when that push started. The push states it covers, and the rows governing each, are in `### R-RECORD-13 — Push states`. | the engine | the test suite | |
| R-RECORD-14 | Where a push of the record does not succeed, Rigger keeps working. It starts and finishes work as it would have had the push succeeded. | the engine | the test suite | |
| R-RECORD-15 | Where a push of the record does not succeed, Rigger says so in its output, naming the failure, and records the failure. | the engine | the test suite | |
| R-RECORD-16 | After a push of the record that did not succeed, Rigger tries the push again at its next push, however many pushes before it did not succeed. | the engine | the test suite | |
| R-RECORD-17 | Every push of the record has a time limit, and a push that runs past it has not succeeded. | the engine | the test suite | |
| R-RECORD-18 | A push of the record that does not succeed leaves the exit status of the verb that made it as that verb would otherwise have had it. | the engine | the test suite | |
| R-RECORD-19 | Rigger keeps what each dispatch's agent CLI wrote to its standard output and its standard error, as `R-STATE-14` defines its output, on the consumer's machine, under the dispatch's id. It never places that output in the record, or anywhere beyond that machine. Where it cannot keep it, it names the dispatch and why, and the dispatch's outcome is as it would have been. | the engine | the test suite | |
| R-RECORD-20 | Only `run` and `once` copy the record beyond the consumer's own machine. Every other verb records what it did and copies nothing. | the engine | the test suite | |

### R-RECORD-13 — Push states

| Telemetry push | The push | Governing rows | Scope |
|---|---|---|---|
| off | — | `R-SAFE-3`: nothing is copied | in |
| on | succeeds | `R-RECORD-13` | in |
| on | refused by the forge | `R-RECORD-14`, `R-RECORD-15`, `R-RECORD-16`, `R-RECORD-18` | in |
| on | runs past its time | `R-RECORD-14`, `R-RECORD-15`, `R-RECORD-16`, `R-RECORD-17`, `R-RECORD-18` | in |
| on | fails on the host before reaching the forge | `R-RECORD-14`, `R-RECORD-15`, `R-RECORD-16`, `R-RECORD-18` | in |
| on | the data ref absent before the push | `R-RECORD-13` | in |
| on | an event is recorded while a push is in flight | `R-RECORD-13` | in |
| on | Rigger killed outright during the push | `R-RECORD-13` | in |
| on | any other way the push does not succeed | `R-RECORD-14`, `R-RECORD-15`, `R-RECORD-16`, `R-RECORD-18` | in |

### R-RECORD-10 — Why a merge ended unmerged

| How the merge ended | Outcome recorded | Why it names |
|---|---|---|
| the forge merged the pull request | merged | out: none is required |
| the forge held the pull request as merged before the merge call | already merged | that the forge held it as merged already |
| the forge refused the merge call | refused | the refusal, and the check the refusal names where it names one |
| the merge call failed | failed | the failure |
| Rigger could not read the card again before the merge call | not merged | why it could not |
| on reading the card again, Rigger answered other than a merge, giving a reason | not merged | the answer, and the reason it gave |
| on reading the card again, Rigger answered other than a merge, giving no reason | not merged | the answer, and what the answer names |
| on reading the card again, Rigger answered a merge at another pull request or head | not merged | the pull request and head it answered, and the ones it pulled |

## R-IMPROVE — what the loops may do

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-IMPROVE-1 | No improvement loop changes code. A loop that acts on its own changes data alone: what runs next, and at what tier. | the engine | the gate | |
| R-IMPROVE-2 | A loop that acts on its own acts without asking. Anything it would change that the owner recorded as a decision becomes a proposal instead. | the engine | the event record, by what each move touched | |
| R-IMPROVE-3 | A proposal cites the signal it would improve, taken from the telemetry of the thing it proposes to change. | the role prompt | the engine, when it refuses a proposal | |
| R-IMPROVE-4 | A proposal that would push Rigger past a budget names the budget and is refused. | the engine | the test suite | |
| R-IMPROVE-5 | A proposal that survives those checks goes to the owner, whether it targets Rigger or the consumer's own roles and procedures. | the engine | the event record, by proposals against owner answers | |
| R-IMPROVE-6 | A proposal is recorded like anything else, so the record shows which were taken and whether they helped. | the engine | the event record | |

## R-SAFE — credentials, telemetry, and the network

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SAFE-1 | Rigger stores no credentials. It uses the ones the owner has already given its tools. | the engine | the test suite | |
| R-SAFE-3 | The record is sent to nobody. Copying it anywhere beyond the consumer's own machine is off until the owner turns it on. | the engine | the test suite | |
| R-SAFE-4 | An agent Rigger dispatches has the access of the account Rigger runs under, and no more. | the operating system | the operating system | |
| R-SAFE-5 | Rigger never runs against the source tree it is running from. | the engine | the test suite | |
| R-SAFE-6 | The role prompts, skills and hooks a consumer uses live in the consumer's repository. Rigger reads none of them from its own package at run time. | the engine | the test suite | |
| R-SAFE-7 | An agent Rigger dispatches can use only the tools and connectors the consumer's repository declares. A tool in these rows is an action the agent CLI offers the agent. A connector is an outside service, such as mail or a shop, that the agent acts on through the owner's own sessions or login. What counts as declared: | the engine | the test suite | |
| R-SAFE-8 | — a tool built into the agent CLI counts as declared unless the repository withholds it, except a tool `R-SAFE-9` names; | the engine | the test suite | |
| R-SAFE-9 | — a connector, and a built-in tool that acts through the owner's own sessions or login, count as declared only where the repository declares them. Such a tool, for example, drives the owner's browser or desktop, or publishes as the owner. The agent never uses one the repository does not declare, even a connector the owner connected to their own account. | the engine | the test suite | |
| R-SAFE-10 | Each file path rule the consumer's repository declares relative to itself, allowing or denying an agent's access to files, holds for an agent Rigger dispatches as it holds from the repository's root, whatever directory the agent's shell has moved to. | the engine | the test suite | |
| R-SAFE-11 | Rigger makes no network call except through the tools the owner has already given it, and to the Temporal Service its configuration names. Withdraws R-SAFE-2. | the engine | the test suite | D40 |

## R-INIT — what `rigger init` writes

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-INIT-22 | A starter config is the `rigger.config.mjs` that `rigger init` writes into a repository holding none. `rigger init` with no starter argument among its arguments writes one starter config, and each starter it offers writes its own. | the engine | nothing yet | |
| R-INIT-23 | After `rigger init` with no starter argument among its arguments, the repository holds the core. The core is `rigger.config.mjs`, `.claude/settings.json`, `.claude/hooks/refuse-reserved-git-commands.mjs`, `.githooks/pre-push`, `.codex/config.toml`, and the agent file of each role its starter config declares. | the engine | nothing yet | |
| R-INIT-3 | Where the package `rigger init` runs from records the commit it was packed from, the core also holds the gate's workflow. Where the package records none, `rigger init` writes no gate workflow and its output says why. | the engine | nothing yet | |
| R-INIT-4 | The starter config `rigger init` writes with no starter named declares exactly one kind of work. | the starter config | nothing yet | |
| R-INIT-5 | The starter config `rigger init` writes with no starter named declares two roles: the maker of its one kind of work, and one judge of that kind. | the starter config | nothing yet | |
| R-INIT-6 | The one kind of work in the starter config `rigger init` writes with no starter named declares no provisioning step, required or optional. | the starter config | nothing yet | |
| R-INIT-7 | `rigger init` with no starter named writes no role's agent file other than those of the roles its starter config's one kind of work names. | the engine | nothing yet | |
| R-INIT-8 | `rigger init` with no starter named writes none of the skills `rigger init --starter engineering` writes. So a repository that held none of them before holds none after. | the engine | nothing yet | |
| R-INIT-24 | `rigger init` given the `engineering` starter writes each file `R-INIT-23` and `R-INIT-3` name that the repository does not hold, with its own starter config as the one they name. It also writes each skill Rigger ships that the repository does not hold. | the engine | nothing yet | |
| R-INIT-10 | The starter config `rigger init --starter engineering` writes declares the engineer, reviewer, PM, architect and spike engineer roles, and no other role. | the starter config | nothing yet | |
| R-INIT-11 | Each role a starter config declares has its agent file in the repository after the `rigger init` run that wrote that config, with or without a starter. | the engine | nothing yet | |
| R-INIT-12 | `rigger init`, with or without a starter, leaves each file already at a path it would write as it was, and its output names that file. | the engine | nothing yet | |
| R-INIT-14 | `rigger init` given a starter it does not offer refuses it. It writes nothing into the repository, and its output names the starter it refused. | the engine | nothing yet | |
| R-INIT-15 | `rigger init`, with or without a starter, writes no asset that configures the host rather than the repository, such as the launchd job. | the engine | nothing yet | |
| R-INIT-16 | `rigger init` writes no config pin, with or without a starter. | the engine | nothing yet | D38 |
| R-INIT-25 | A starter argument is an argument to `rigger init` that is `--starter`, or that begins with `--starter=`. `--starter` names the argument after it, where one follows and does not begin with `-`. `--starter=` names what follows its `=`, where anything does. `rigger init` is given a starter where its arguments hold exactly one starter argument, and that argument names the starter. | the engine | nothing yet | |
| R-INIT-17 | Where `rigger init`'s arguments hold a starter argument, and `rigger init` is given no starter it offers, it refuses them. Every path in the repository, its git configuration among them, then holds the bytes it held before, and no path is added or removed. Its exit status is non-zero. Its output names why: a starter argument naming no starter, more than one starter argument, or a starter it does not offer. It also names each starter argument, with the argument after each `--starter` where one follows. Its cases are in `### R-INIT-17 — Starter arguments rigger init refuses`. | the engine | nothing yet | |
| R-INIT-18 | A placeholder is a value a starter config holds where only the consumer can supply one, such as its board's project number. The config validator refuses each starter config `rigger init` writes for its placeholders, and for nothing else. | the starter config | nothing yet | |
| R-INIT-19 | In a repository already holding `rigger.config.mjs`, `rigger init` given the `engineering` starter writes what `R-INIT-24` has it write, whatever the configuration in force holds and whatever wrote it. Its cases are in `### R-INIT-19 — The engineering starter over a configuration already there`. | the engine | nothing yet | |
| R-INIT-20 | In `R-INIT-19`'s case, where the config validator accepts the configuration in force, or refuses it for nothing but placeholders, `rigger init`'s output names each role its starter config declares that the configuration in force does not. Its exit status is zero. | the engine | nothing yet | |
| R-INIT-21 | In `R-INIT-19`'s case, where `R-INIT-20` does not hold, `rigger init`'s output names why the configuration in force was not read or was refused. Its exit status is non-zero. | the engine | nothing yet | |

### R-INIT-17 — Starter arguments rigger init refuses

In each case `rigger init` writes nothing into the repository, as `R-INIT-17` states, and its exit status is non-zero. An unoffered name is a starter's name `rigger init` does not offer.

| Arguments after `init` | Writes into the repository | Why it refuses | Output also names | Exit status | Scope |
|---|---|---|---|---|---|
| `--starter` | nothing | a starter argument naming no starter | `--starter` | non-zero | in |
| `--starter --help` | nothing | a starter argument naming no starter | `--starter`, and `--help` after it | non-zero | in |
| `--starter=` | nothing | a starter argument naming no starter | `--starter=` | non-zero | in |
| `--starter --starter engineering` | nothing | more than one starter argument | each `--starter`, and `--starter` and `engineering` after them | non-zero | in |
| `--starter engineering --starter engineering` | nothing | more than one starter argument | each `--starter`, and `engineering` after each | non-zero | in |
| `--starter engineering --starter`, then an unoffered name | nothing | more than one starter argument | each `--starter`, and `engineering` and the unoffered name after them | non-zero | in |
| `--starter`, then an unoffered name | nothing | a starter it does not offer | `--starter`, and the unoffered name (`R-INIT-14`) | non-zero | in |
| `--starter=`, then an unoffered name | nothing | a starter it does not offer | that starter argument, which holds the unoffered name (`R-INIT-14`) | non-zero | in |
| `--starter engineering`, or `--starter=engineering` | — | — | — | — | out: `rigger init` is given the `engineering` starter (`R-INIT-24`) |
| no starter argument | — | — | — | — | out: `R-INIT-22` and `R-INIT-23` |

### R-INIT-19 — The engineering starter over a configuration already there

Each case is `rigger init` given the `engineering` starter, in a repository already holding `rigger.config.mjs`. In each, its output also names each file it left (`R-INIT-12`).

| The configuration in force | Writes into the repository | Output also names | Exit status | Scope |
|---|---|---|---|---|
| importing it throws | each file `R-INIT-24` has it write | that it was not read, and why | non-zero | in: `R-INIT-21` |
| it imports, and its default export is absent or is not plain data | each file `R-INIT-24` has it write | that it was not read, and why | non-zero | in: `R-INIT-21` |
| it imports as plain data, and the config validator refuses it for something other than a placeholder | each file `R-INIT-24` has it write | each refusal the config validator gives | non-zero | in: `R-INIT-21` |
| it holds the core's starter config, its board's project still the placeholder, whatever wrote it | each file `R-INIT-24` has it write | each role the engineering starter config declares that it does not | zero | in: `R-INIT-20`, since `R-INIT-18` has the config validator refuse it for its placeholders alone |
| it imports as plain data, and the config validator refuses it for nothing but placeholders | each file `R-INIT-24` has it write | each role the engineering starter config declares that it does not | zero | in: `R-INIT-20` |
| a config pin is present, and Rigger refuses it under `R-CONFIG-6` | each file `R-INIT-24` has it write | why Rigger refused the pin, as `### R-CONFIG-6 — A config pin Rigger refuses` gives it | non-zero | in: `R-INIT-21` |
| it imports as plain data, and the config validator accepts it | each file `R-INIT-24` has it write | each role the engineering starter config declares that it does not | zero | in: `R-INIT-20` |
| a write `rigger init` attempts fails | — | — | — | out: no row yet states it |

## R-CONFIG — which configuration Rigger acts on

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-1 | A consumer pins its configuration by holding a config pin: the file `rigger.pin.json` at its repository's top level, naming one commit of that repository in the form `D38` rule 1 gives. Where a config pin is present, the configuration in force is `rigger.config.mjs` at the commit it names. | the engine, and the gate | the test suite | D38 |
| R-CONFIG-2 | Where no config pin is present, the configuration in force is the live one. For a verb, that is `rigger.config.mjs` in the checkout it runs in. For the gate, it is `rigger.config.mjs` on the default branch. | the engine, and the gate | the test suite | D38 |
| R-CONFIG-3 | A verb reads the config pin in the checkout it runs in. | the engine | the test suite | D38 |
| R-CONFIG-4 | The gate reads the config pin on the default branch. A config pin on a pull request's head changes nothing the gate does until that pull request merges. | the gate | the test suite | D38 |
| R-CONFIG-5 | Rigger's verbs and the gate act only on the configuration in force, wherever another row names the consumer's configuration. While a config pin is present, a change to `rigger.config.mjs` that leaves the pin as it was changes nothing either does. | the engine, and the gate | the test suite | D38 |
| R-CONFIG-6 | Rigger refuses, naming why, where a config pin is present but names no configuration it can read. The cases are in `### R-CONFIG-6 — A config pin Rigger refuses`. | the engine, and the gate | the test suite | D38 |
| R-CONFIG-7 | After a refusal under `R-CONFIG-6`, Rigger acts on no configuration. A verb takes no action that reads one, and the gate admits no merge. Neither acts on the live configuration in the pin's place. | the engine, and the gate | the test suite | D38 |
| R-CONFIG-8 | Reading the configuration a config pin names adds no ref and no object to the consumer's repository. | the engine | the test suite | D38 |
| R-CONFIG-9 | `rigger doctor`'s check of the configuration names the configuration it validated: the live one, or the commit the config pin names. | the engine | the test suite | D38 |
| R-CONFIG-16 | Rigger refuses a configuration whose `temporal` key gives no `address`, no `namespace` or no `tls`, and the refusal names each key missing. None has a default. `address` is the Temporal Service's host and port. | the config validator | the test suite | D40 |
| R-CONFIG-17 | Rigger connects to the Temporal Service as `temporal.tls` says: without TLS where it is `false`, and with TLS where it is `true` or an object. An object's keys are `caFile`, `certFile`, `keyFile` and `serverName`, each optional. What each form does is in `### R-CONFIG-17 — How Rigger connects under temporal.tls`. | the engine | the test suite | D40 |
| R-CONFIG-18 | Rigger refuses a `temporal.tls` object that gives one of `certFile` and `keyFile` without the other, and the refusal names both keys. | the config validator | the test suite | D40 |
| R-CONFIG-19 | Rigger refuses a configuration that gives `temporal.apiKeyEnv` while `temporal.tls` is `false`, and the refusal names both keys. Where TLS is on, `apiKeyEnv` is optional, and Rigger authenticates to the Service with the key held in the variable it names. | the config validator, and the engine | the test suite | D40 |
| R-CONFIG-20 | `rigger run` and `rigger once` refuse to start, and exit non-zero, where `temporal.apiKeyEnv` names a variable that is unset. The refusal names `temporal.apiKeyEnv` and the variable. | the engine | the test suite | D40 |
| R-CONFIG-23 | `rigger run` and `rigger once` refuse to start, and exit non-zero, where `temporal.apiKeyEnv` names a variable that is set but empty. The refusal names `temporal.apiKeyEnv` and the variable. | the engine | the test suite | D40 |
| R-CONFIG-24 | `rigger run` and `rigger once` refuse to start, and exit non-zero, where a file `temporal.tls` names cannot be read. The refusal names the key and the file, and never shows the file's contents. A relative path in `temporal.tls` is taken from the top level of the consumer's repository. | the engine | the test suite | D40 |
| R-CONFIG-22 | Rigger refuses a configuration whose `temporal.address` names its host by an IP address while TLS is on, unless `temporal.tls` is an object that gives `serverName`. TLS is on where `temporal.tls` is `true` or an object, whatever else the object gives. The refusal names `temporal.address` and `temporal.tls.serverName`. | the config validator | the test suite | D40 |

### R-CONFIG-6 — A config pin Rigger refuses

| The config pin | What follows | Scope |
|---|---|---|
| not one JSON object whose only key is `config` | refused, naming the pin's form | in |
| `config` not 40 lowercase hexadecimal digits | refused, naming the value | in |
| `config` naming a commit Rigger cannot read in the repository it reads the pin from | refused, naming the commit | in |
| `config` naming a commit holding no `rigger.config.mjs` | refused, naming the missing configuration | in |
| `config` naming a commit whose `rigger.config.mjs` the config validator refuses | — | out: the rows naming the config validator rule on the configuration in force (`R-CONFIG-5`) |
| `config` naming a commit the default branch does not reach | — | out: `D38`'s notes on rule 3 |
| present only on a pull request's head | — | out: `R-CONFIG-4` |

### R-CONFIG-17 — How Rigger connects under temporal.tls

A host "by name" is any host in `address` other than an IP address.

| `temporal.tls` | `address`'s host | How Rigger connects | Scope |
|---|---|---|---|
| `false` | by name or an IP address | without TLS | in |
| `true` | by name | with TLS, verifying the Service's certificate against the public certificate authorities Rigger's runtime trusts by default | in |
| an object without `caFile` | by name, or an IP address where the object gives `serverName` | with TLS, verifying the Service's certificate as for `true` | in |
| an object with `caFile` | by name, or an IP address where the object gives `serverName` | with TLS, accepting the Service's certificate only where the authority in `caFile` issued it | in |
| an object with `certFile` and `keyFile` | by name, or an IP address where the object gives `serverName` | with TLS, presenting the client certificate in `certFile`, with its private key in `keyFile` | in |
| an object with `serverName` | by name or an IP address | with TLS, checking the Service's certificate against `serverName` in place of the host in `address` | in |
| `true` or an object, beside a `temporal.apiKeyEnv` | by name, or an IP address where the object gives `serverName` | as the rows above give for that form and host, and authenticating with the key as well | in |
| `true` | an IP address | — | out: `R-CONFIG-22` refuses it, with or without `apiKeyEnv` |
| an object without `serverName` | an IP address | — | out: `R-CONFIG-22` refuses it, whatever else the object gives, `certFile` and `keyFile` among them, and with or without `apiKeyEnv` |
| an object with one of `certFile` and `keyFile` alone | any | — | out: `R-CONFIG-18` refuses it |
| any other value, or an object with a key this table does not name | any | — | out: `R-SCHED-10` refuses it, naming the key |
| `false`, beside a `temporal.apiKeyEnv` | any | — | out: `R-CONFIG-19` refuses it |

## R-OPTION — what a consumer may leave out

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-OPTION-1 | A consumer configures only what it uses. Leaving a capability unconfigured yields a Rigger that runs without it, and that absence is a tested state rather than a degraded one. | the engine | the test suite | |
