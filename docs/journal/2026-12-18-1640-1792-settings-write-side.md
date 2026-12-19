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
| The branch-rules read takes any 404 for classic protection as its absence (`### R-GATE-106 — The states setup-gate meets`) | a 404 there that means something other than no protection |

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
  `fe3d23d7` and 3,539 at this card's head, 189 more, against #1763's estimate of 250. The package
  holds 11,457 production lines against 12,730.

## Left for later cards

Each `R-GATE` row speaks of a run of the verb, so this card claims none (#1763's journal). C3 calls
the side and the reads. C7's owner run proves the writes on a real host.
