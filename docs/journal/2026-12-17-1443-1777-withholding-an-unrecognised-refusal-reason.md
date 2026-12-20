ABOUTME: Records how card 1777 withdrew R-GATE-107 for R-GATE-119, whose refusal row names GitHub's
reason only where Rigger recognises it, so that it no longer conflicts with R-GATE-44.

# Withholding a refusal reason Rigger does not recognise

Card 1777 asks for `R-GATE-119` to replace `R-GATE-107`, changing one cell of its first table.
Read at `origin/main` `a0f668f3`. Done means every acceptance item met at the head.

**This delta is a proposal.** It binds only once the owner's marker is written on its pull request
and that pull request merges (`D37` rules 4 and 7).

## The conflict

`R-GATE-107`'s refusal row, for GitHub refusing to create the App from the run's confirmation, had
the run name GitHub's reason. The secrets row of the same table, under `R-GATE-44`, has the run
write no part of the confirmation's code to its standard output or error.

GitHub's reason is free text Rigger does not control. No rule over that text can both quote every
reason and guarantee that no piece of the code appears in what it quotes. Either rule can hold
alone; the two together cannot.

## The evidence

The round-4 verdict on PR #1769, at head `fce099f2` (1769#issuecomment-7818560599), found it.
Its blocking finding built two synthetic refusal messages from a confirmation code. Both passed the
filter the architecture then proposed, and each carried a suffix of the code into the displayed
reason. A third, harmless 220-character explanation was reduced to the status alone, so the filter
also failed the row's demand to name the reason. The verdict says the examples are synthetic and
makes no claim that GitHub has sent them.

## The owner's ruling

On 2026-12-17 the owner ruled "Secrecy wins; amend R-GATE-107", recorded at
1763#issuecomment-7820261584. The run names GitHub's reason only where it is one Rigger recognises.
For any other reason it names the status GitHub answered with, and says it withholds the reason.

## What changed

The edit changes what must be true of Rigger, so under the preamble's "Ids and lifespan" it takes a
new id. `R-GATE-119` is the next free id in the group at `a0f668f3`. `R-GATE-107`'s row and its
section move unchanged to `docs/spec/requirements-retired.md`, as `R-GATE-100`'s did on
2026-12-16, with `R-GATE-119` as the id that replaces it.

`R-GATE-119`'s row and section are `R-GATE-107`'s, with every `107` read as `119` and one cell
changed. That cell's governing rows now name `R-GATE-44` beside `R-GATE-49`, because the secrets
row is the reason a reason is withheld. Every live citation of `R-GATE-107` now names `R-GATE-119`.

Which messages Rigger recognises is left to the architecture's App side, which PR #1769 proposes.
`R-GATE-107` had no test claiming it, so `R-GATE-119` starts as a gap in the test matrix.
