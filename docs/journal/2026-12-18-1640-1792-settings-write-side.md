ABOUTME: Records how card 1792 built L0's settings-write side, its runner and answers, `settings.created`, and the reads `rigger setup-gate` makes before its first write: the choices, what reverses each, and what was measured.

# The settings-write side and the reads before setup-gate's first write

Card 1792 (C1 of the setup-gate change cards) builds the forge side `rigger setup-gate` writes the
gate's settings through, and the reads it makes before its first write. No verb calls either until
C3. Done means every acceptance item met at the head and `npm test` exiting 0 there.

## The choices, and what would reverse each

| Choice | What would reverse it |
|---|---|
| Every `gh api` write sends its JSON body on standard input, as `gh api --input -`, and the runner reads that body before it sends: `can_admins_bypass` false on the environment's `PUT`, and the name `GATE_APP_ID` on each variable write | a body `gh`'s `-f` and `-F` fields can carry whole, ruleset rules included, which would let the runner read every value from the arguments |
| The secret's command is `gh secret set GATE_APP_PRIVATE_KEY --env gate --repo <owner/name>`. The `--repo` binds the write to the repository the side was built for, rather than the one `gh` infers from the checkout | none while Table W refuses a write to another repository |
| The variable is two writes, a creation and an update, and the verb chooses between them from its read of `GATE_APP_ID` | a single forge request that creates or updates an environment variable |
| An "environment request" is the `PUT` on `environments/gate`. A deployment-branch policy's request carries its own body, `name` and `type`, without `can_admins_bypass` | a reading of "Boundary rules", rule 2, that counts the policy endpoints as environment requests |
| A status `gh secret set` prints for its read of the public key is a refusal whatever the status, because no write was sent. A failure of that read with no status is sorted as a command that ended with no status, unconfirmed | a `gh` that sends the write before it has the key |
| A success to any write whose answer is not JSON is refused at entry and marked `made`, as Table A has it for a creation, because "Boundary rules", rule 4 checks every answer `gh` gives | a forge write that answers a success with text that is not JSON |
| Where the sink refuses a call's `call.end` and the call created a ruleset or policy, the side still records `settings.created`, so the id is kept where the sink will take it | none: a lost id costs a later run its ownership test |
| `readEventPolicies` keeps its own name in its failures and composes `readEventPolicyList` and `readEventPolicy`, so `doctor` reads as before | `doctor` taking a refused detail as one policy unread, which would let it call the two reads itself |
| The rulesets read lists with `includes_parents=false` and reads each ruleset's detail, since only the detail answers its rules | a list answer that holds each ruleset's rules |
| The branch-rules read takes only `gh: Branch not protected (HTTP 404)` for classic protection as its absence (`### R-GATE-106 — The states setup-gate meets`), as `readEffectiveRules` does; any other 404 refuses the read | a forge that answers the protection's absence in other words |
| A status `gh` printed is kept where L0's timeout then ended the call: the write is sorted by that status, its reason the line that holds it. Only a call with no status is unconfirmed with no answer | none: the process adapter keeps a killed group's output, and Table A's timeout row is for no status |
| The runner's refusal names the request's kind and its `gh` command, with `gh api`'s method, and no other argument, since any other argument can carry the key | a refusal that needs the path to be acted on, which would need a path the key cannot be in |
| Classic protection's checks keep their pins, `-1` read as any App's, as `readEffectiveRules` reads it, and each of its `contexts` its `checks` do not name is a check with no pin | a protection answer whose `contexts` and `checks` disagree otherwise |
| `readEventPolicyList` refuses a policy listed with no source type, and `readEventPolicy` a detail whose `conditions` are not an object, whose `workflow_path` is not lists of patterns, or whose `rules` are not a list of typed rules, since an untyped rule could be the one restricting the policy's events. A policy with no `workflow_path` is complete. `readEventPolicies` keeps `doctor`'s merge-base reading: leaving out the first, taking missing conditions or rules as none, and leaving an untyped rule out | `doctor` wanting the same checks, which is `doctor`'s card's to decide |
| The branch-rules read refuses a listed rule with no type, rather than leaving it out | none |

## Measured

- **The rulesets list holds no rules.** `gh api 'repos/williacj/rigger/rulesets?includes_parents=false&per_page=100&page=1' -X GET`
  with gh 2.105.0 on 2026-12-18 answered one ruleset with `id`, `name`, `source_type` and
  `enforcement`, and no `rules`. `rulesets/<id>` answered its `rules`.
- **A branch's rules carry their source.** `gh api 'repos/williacj/rigger/rules/branches/main?per_page=100&page=1' -X GET`
  on the same date answered each rule with `ruleset_id` and `ruleset_source_type`, as #1585's journal
  measured.
- **`gh secret set`'s failures**, read in gh's source at v2.105.0, not observed: a failed read of
  the public key returns `failed to fetch public key: %w`, and a failed write
  `failed to set secret %q: %w` (`pkg/cmd/secret/set/set.go`). Each wraps go-gh v2.17.0's HTTP
  error, `HTTP %d: %s (%s)` (`pkg/api/errors.go`). With no `--body` and no terminal, it reads the
  value from standard input. No write was made to observe them.
- **The Actions policy writes**, read in GitHub's REST documentation on 2026-12-18: `POST
  /repos/{owner}/{repo}/actions/policies` creates one and answers 201 with its `id`, and `PUT
  /repos/{owner}/{repo}/actions/policies/{policy_id}` changes one.
- **Budget.** `npm run budget:package`, summed by directory: `src/substrate/` holds 3,350 lines at
  `fe3d23d7` and 3,575 at this card's head, 225 more, against #1763's estimate of 250. The package
  holds 11,493 production lines against 12,730.

## Round 2: the tests' doubles and changes under `D33` rule 3

- **The reads' tests run over the fake gh.** The first round's reads tests answered from a path table
  of their own, which the reviewer found a fake not shared (the `tdd` skill's class 3), so
  `R-CARD-42` makes `test/settings-reads.test.mjs` this card's own. `test/fake-gh.mjs` now answers
  seeded `rulesets`, each ruleset's detail, seeded `policies` and scripted `policyFailures`. The
  test takes every refusal the fake models from it, a branch's rules through `ruleFailures` and a
  policy's detail through `policyFailures`, and every answer a seed can hold, malformed ones among
  them. It answers by path only what no seed makes the fake give: a list page that is not the
  list's form, an entry that is not an object, a detail lacking the id the fake finds it by, a
  refusal of the rulesets list, the policy list or classic protection, which the fake never
  refuses, and a call L0's timeout ended. A path answered locally is answered only once the fake
  has checked the command as one it models, the policy reads' API version header included.
- **`test/fake-gh.mjs`'s existing lines.** `D33` rule 3 reaches the fixture that test loads, and
  binds every test loading it. The policy list and detail handlers, and their comments, changed to
  answer a seed. No test loading the fake seeds `policies` or `policyFailures` but
  `test/settings-reads.test.mjs`, so each other loader is answered as at the merge base. The tests
  that reach the rewritten handlers declare no requirement, so condition 2 maps each behaviour the
  handlers had to the test that checks it at this head, unchanged:

  | Behaviour at the merge base | Test that checks it at this head |
  |---|---|
  | The list answers `actionsPolicy` alone, `total_count: 1`, without its conditions and rules | `test/gh-contract.test.mjs`, "gh contract against the fake gh: the repository's Actions policies, listed"; `test/in-process-fixtures.test.mjs`, case `F1-60` |
  | A page past the list's end answers no policy, `total_count` still 1 | `test/in-process-fixtures.test.mjs`, case `F1-60b` |
  | The detail of the listed policy answers `actionsPolicy` whole | `test/gh-contract.test.mjs`, "gh contract against the fake gh: an Actions policy in detail, by the ID its list answers"; `test/in-process-fixtures.test.mjs`, case `F1-61` |
  | The detail of any other id answers `notFound`'s 404 | `test/in-process-fixtures.test.mjs`, case `F3-61a` |

  `doctor`'s tests answer its policy reads from their own stubs (`gateAnswer`, `policyReport`),
  and its runs over the installed fake gh assert no policy answer, so they check no behaviour of
  these handlers. Every test loading the fake gh passes at this head.
- **The ruleset detail is a command the fake gh answers.** So the contract case "a ruleset in
  detail, with its rules, by the ID its list answers" and the in-process case `F1-67` cover it, and
  `test/forge-read.test.mjs`'s full read reads one ruleset's detail. The fake repository the
  contract reads holds one ruleset of the live form, with no pin.
- **One test serves Table A's and Table S's malformed-creation rows.** The Table S test that
  repeated the Table A test's inputs and empty-event check is removed (`D33` rule 3, condition 2).
  The behaviour it checked, no `settings.created` for such a success, is checked by "Table A and
  Table S: a success to a creation whose answer lacks the id or is not JSON is refused at entry,
  naming the write, with no settings.created".

## Round 4: Table M

- **Each read refuses Table M's answers where it enters.** The rulesets list refuses a page that is
  not a list, or holds an entry that is not an object or lacks a positive integer id, before any
  ruleset's detail is read. A ruleset's detail refuses a required-status-checks rule whose checks
  lack a string `context`, whatever the ruleset's enforcement. Classic protection refuses an answer
  that is not an object, `null` included, and a `required_status_checks` that is present and not
  an object; protection without it is still no rule, and the 404 still absence. Each refusal names
  the field. `doctor`'s read is unchanged.
- **The malformed-answer test is rewritten as Table M's, one case to a cell.** It is this card's own
  test (`R-CARD-42`), and `D33` rule 3, condition 2 maps what it checked: each case it held is a
  cell of the rewritten test, "Table M: each read refuses each malformed answer its row names,
  naming the read and the field, and sends no further gh request", which also asserts the field
  named and that the last request sent is the malformed answer's. The assertion that a policy with
  no `workflow_path` answers `workflowPath: null` moved from the detail test to "classic protection
  without required_status_checks, and a policy's detail without workflow_path, are each answered
  rather than refused".

## Round 5: the Table M test over the fake gh

- **Each Table M cell a seed can hold is answered by the fake gh.** The round-4 test answered each
  malformed record, and the valid pages before it, from a path table of its own, past the fake's
  checks of the command and the policy reads' version header (the `tdd` skill's class 3, in this
  card's own test). Each case now seeds the fake. The cases still answered locally are the six
  no seed produces: the rulesets list, the branch's rules and the policy list answered in another
  form, a listed ruleset that is not an object, and a ruleset's and a policy's detail lacking the
  id the fake finds it by. `doctor`'s lenient case seeds a policy with no rules and one with no
  source type in place of its local list and detail.
- **`D33` rule 3, condition 2.** No assertion changed. Each case keeps its read, its cell, its
  field and its final-request check; only where its answer comes from moved:

  | Case at `e112db43` | Answered at this head by |
  |---|---|
  | Listed ruleset with no id, or a string id; ruleset detail lacking name, enforcement or rules, rules not a list, an untyped rule, a check with no context | the fake, seeded `rulesets`; the list page from the same seed |
  | Each branch rule cell but the page in another form | the fake, seeded `rules` |
  | Each classic protection cell | the fake, seeded `protections`, the branch's page `[]` from the fake |
  | Each policy list cell but the page in another form | the fake, seeded `policies` |
  | Each policy detail cell but the one lacking its id | the fake, seeded `policies` |
  | `doctor`'s lenient list and detail | the fake, seeded `policies` |
  | Pages in another form, a non-object entry, a detail lacking its id | the local table, after the fake checks the command |

## Left for later cards

Each `R-GATE` row speaks of a run of the verb, so this card claims none (#1763's journal). C3 calls
the side and the reads. C7's owner run proves the writes on a real host.
