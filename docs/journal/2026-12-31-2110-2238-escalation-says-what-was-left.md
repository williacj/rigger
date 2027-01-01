<!-- ABOUTME: #2238's evidence: its route, the mutations and proof its tests rest on, and the existing tests it changed. -->
# Saying what a maker that delivered nothing left and was refused

## Branch and route

- Branch `rigger-2238`, which the topic rule `rigger-{number}` in `rigger.config.mjs` gives.
- Kind `change`, by the label `type:change`. No `maker:codex` label.
- Maker: `engineer` on `claude`. Judges: `reviewer` on `codex` and `architect` on `codex`.
- The card changes `docs/spec/` and `ARCHITECTURE.md`, so its pull request also needs the owner's marker.

## Order of work

The source was written before the tests, against the `tdd` skill's loop. No test here was watched fail before its code existed. What stands in its place is the `proof:diff` report and the guarded mutations below.

### The owner's exception

Both judges ruled `needs revision` at `3a0b97e5` on that departure alone, each marking all twelve acceptance items met. The owner then accepted it in [PV-U158 on the card](https://github.com/williacj/rigger/issues/2238#issuecomment-8272623015), dated 2026-12-31:

> the owner accepts that the source in pull request #2247 was written before its tests.

The same comment says it covers this card's pull request alone, at `3a0b97e5` and any later head, changes no rule, and leaves a later round's new code to be written test-first. The round that records it adds no code and no test.

## The breaks the tests catch

| Card's break | Receipts |
|---|---|
| 1, Rigger's own files count as uncommitted | K1a (the escalation note), K1b (the temporary directory) |
| 2, a count that fails stops the escalation | K2 |
| 3, private text reaches the escalation | K3a (a connector's name, a first word that is not plain), K3b (git's own error), K3c (the output whole: argument, path, contents and the provider's reason) |
| 4, a refusal two `result` lines report counts twice | K4 |
| 5, an unread provider or report says nothing was refused | K5a (Codex), K5b (a report that cannot be read) |
| 6, a retry loses either line | K6a (the left line), K6b (the refused line) |

K7 and K8 are not card breaks. Each shows the defect one added test alone catches.

## The added tests

| Test | Defect it catches |
|---|---|
| says how many files its workspace holds uncommitted … | a miscounted workspace, or a failed count that stops or leaks (K1a, K1b, K2, K3b) |
| says what Claude Code reports refusing it … | a miscounted or misread refusal report (K4, K5b) |
| the card workflow's escalation holds the two lines … | the card workflow drops what L1 counted (K7) |
| where Rigger does not read a provider's refusals … | Codex reads as having refused nothing (K5a) |
| the verb's comment, refused by the forge … | a retry loses a line (K6a, K6b) |
| a role the escalation goes to is handed the two lines … | the role's instruction drops the lines, or private text reaches a role (K8, K3a, K3c) |

S1 is the survival receipt for all six. The fact it changes, which no card or requirement fixes, is the order of the two lines; each test reads a comment holding that order. Three assertions first pinned the order and were loosened to check each line apart.

These tests assert the lines' exact words, as the file already does for the rest of the comment. The card gives those words as an example only, so a rewording would red them.

## Existing tests changed (`D33` rule 3)

Each fails at the head unless changed, and each change adds to what it asserts.

- `test/maker-no-pull-request.test.mjs`: the expected owner comment in the helper `deliveredNothing` gains the two lines. N2, N6 and N7 name their own count of commits. The helper `workLines` expects the two lines too. Import lines grew to serve the added tests.
- `test/network-boundary.test.mjs`: the reviewed-site inventory and its two whole-text pins follow the changed source lines. Two entries went with the two `deliveredNothing` calls whose argument object became one `delivery` value.

- `test/restart-kill.test.mjs`, a host test: the expected event sequence of a restarted maker gains the eight `L0 call.end` events of counting what it left.

## Host suite

`npm run test:host` at `18866886` on the Mac ran 3301 tests: 3171 passed, 126 were skipped, three failed and one was cancelled.

- The three failures were the restart tests above, caused by this change. With the sequence updated the three pass.
- The cancelled one is `a file whose test abandons its X0 exit A3 failure after its forced read at the test's bound still exits`, which timed out at 20000 ms. It also times out run alone in the dispatch's workspace. In a disposable tree it passes at the base `40ef0c04` and at `18866886`, so this change does not cause it. What in the workspace does is not established; the session's temporary directory inside it is a guess.

The whole host suite was not run again after the restart tests changed.

## After merging `main`

`main` landed #2213 (`716a1d69`) after `3a0b97e5`, and the pull request conflicted with it, so CI's `fast` check did not start. The merge is `c21878a2`. The one conflict was the budget table and its paragraphs in `ARCHITECTURE.md`. As the card says, this card's rise is added to `main`'s rows: L0 4,240, L1 2,160, L2 2,445 and the package 15,920. Both paragraphs stay. `npm run budget:package` measured 15,897 production lines there.

Measured at `c21878a2` on the Mac:

- `npm test`: 12,272 tests, 12,269 passed, none failed or cancelled, one skipped, two TODO.
- `npm run test:host` over `restart-kill`, `dispatch`, `worktrees`, `once-host`, `escalation-once-host` and `escalation-loop-host`: 192 passed, none failed.
- `npm run test:host` over `activities-host`, `card-workflow-host`, `dispatch-activities-host`, `loop-host`, `loop-pull-host`, `maker-dispatch`, `loop-world-host`, `judge-dispatch-host` and `merge-activity-host`: 152 passed, none failed.
- `proof:diff` on `test/maker-no-pull-request.test.mjs` against `716a1d69`: exit 1 at the base and 0 at the head; 48 `proves`, 76 `passes at the base: proves nothing new`, 3 `no verdict at the base`.
- K7 again, since `main` changed the file it mutates: `killed`, anchor found once, exits 0, 1 and 0, 127 tests each, no file verdicts, restored byte for byte. The same test failed.

The other receipts were not run again; `main` changed none of the files they mutate.

Two attempts gave no result:

- The whole `npm run test:host` passed the 30-minute foreground bound and was stopped. Its outcome is unknown, so the whole host suite stays unproved at this head. The two batches above are the affected files.
- A batch that named `test/restart.test.mjs`, which is not on the host list, was refused before it ran any test.

## Limits

- The card workflow's production `maker(card)` does not answer `left` yet. #2056 wires it, so its test hands the settle L1's answer.
- `npm run preflight -- 2238` reports `clean: failed` for the untracked `.claude-tmp/` directory alone, which holds the agent CLI's temporary files and this session's scratch scripts.

## Mutation receipts

Each is condensed from `mutation:receipt` output. Every one applied its anchor once, and every mutant run reported as many tests as the unmutated run.

### K1a

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"file === ESCALATION_NOTE || temporaryNames()","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"451a78459afb3d0fabe9635ce25376fc947cba63288c7791ebcac5050d7db259","beforeRunHash":"451a78459afb3d0fabe9635ce25376fc947cba63288c7791ebcac5050d7db259","afterRunHash":"451a78459afb3d0fabe9635ce25376fc947cba63288c7791ebcac5050d7db259","status":""}
-const riggerWrote = (file) => file === ESCALATION_NOTE || temporaryNames().some((each) => file.startsWith(`${each}/`));
+const riggerWrote = (file) => temporaryNames().some((each) => file.startsWith(`${each}/`));
```

- `only ignored files, the escalation note and the agent CLI's temporary files`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Left in the workspace: 1 file uncommitted; no commit unpushed' - 'Left in the workspace: no file uncommitted; no commit unpushed' ]
  ```

### K1b

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"temporaryNames().some((each)","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"451a78459afb3d0fabe9635ce25376fc947cba63288c7791ebcac5050d7db259","beforeRunHash":"451a78459afb3d0fabe9635ce25376fc947cba63288c7791ebcac5050d7db259","afterRunHash":"451a78459afb3d0fabe9635ce25376fc947cba63288c7791ebcac5050d7db259","status":""}
-const riggerWrote = (file) => file === ESCALATION_NOTE || temporaryNames().some((each) => file.startsWith(`${each}/`));
+const riggerWrote = (file) => file === ESCALATION_NOTE || [].some((each) => file.startsWith(`${each}/`));
```

- `only ignored files, the escalation note and the agent CLI's temporary files`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Left in the workspace: 1 file uncommitted; no commit unpushed' - 'Left in the workspace: no file uncommitted; no commit unpushed' ]
  ```

### K2

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"return 'git did not answer';","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"451a78459afb3d0fabe9635ce25376fc947cba63288c7791ebcac5050d7db259","beforeRunHash":"451a78459afb3d0fabe9635ce25376fc947cba63288c7791ebcac5050d7db259","afterRunHash":"451a78459afb3d0fabe9635ce25376fc947cba63288c7791ebcac5050d7db259","status":""}
-      return 'git did not answer';
+      throw cause;
```

- `git not answering for the uncommitted files`:

  ```text
  the card's issue holds one escalation comment: 0 !== 1
  ```
- `git not answering for the commits`:

  ```text
  the card's issue holds one escalation comment: 0 !== 1
  ```

### K3a

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"GIVEN[kind].test(name)","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"5b66a563ad925a8ed7048a39cb78e5e83027fba1d753100396c75336007666b9","beforeRunHash":"5b66a563ad925a8ed7048a39cb78e5e83027fba1d753100396c75336007666b9","afterRunHash":"5b66a563ad925a8ed7048a39cb78e5e83027fba1d753100396c75336007666b9","status":""}
-    if (GIVEN[kind].test(name)) answer[kind].set(name, (answer[kind].get(name) ?? 0) + 1);
+    if (name !== undefined) answer[kind].set(name, (answer[kind].get(name) ?? 0) + 1);
```

- `a role the escalation goes to is handed the two lines, as are the comments, with none of a refused call's private text`:

  ```text
  the routing comment holds no private text: Rigger sends this card's ambiguous escalation to a role. Role: pm Category: ambiguous Rigger gave this reason: card #10's maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-10 Line o…
  ```
- `a refused call of any other tool`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Refused: by claude: `mcp__server__read`, once; `AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, once' - 'Refused: by claude: calls of tools Rigger does not name, 2 times' ]
  ```
- `a first word that is not plain`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Refused: by claude: commands starting `/usr/bin/node`, once; commands starting `FOO=bar`, once; commands starting `"node"`, once; commands starting `Node`, once; commands starting `aaaaaaaaaaaaaaaaaaaaa`, once; commands starting ``,…
  ```
- `the list card #2238 quotes`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Refused: by claude: commands starting `FOO=bar`, once; `Write`, once' - 'Refused: by claude: `Write`, once; commands whose first word Rigger does not repeat, once' ]
  ```

### K3b

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"return 'git did not answer';","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"451a78459afb3d0fabe9635ce25376fc947cba63288c7791ebcac5050d7db259","beforeRunHash":"451a78459afb3d0fabe9635ce25376fc947cba63288c7791ebcac5050d7db259","afterRunHash":"451a78459afb3d0fabe9635ce25376fc947cba63288c7791ebcac5050d7db259","status":""}
-      return 'git did not answer';
+      return cause.message;
```

- `git not answering for the uncommitted files`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Left in the workspace: uncommitted files not counted, as `git --no-optional-locks -C <suite>/rigger-optional-config-itSn5i/widgets-worktrees/rigger-10 -c core.fsmonitor=false ls-files --stage -z` exited 128: fatal: <suite>/rigger-op…
  ```
- `git not answering for the commits`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Left in the workspace: no file uncommitted; unpushed commits not counted, as `git rev-list --count 6d8ae94ce0ea0411abbb576f1678d8a7ad24a3a0 --not e1feea293865b0b12281df7426e19eabf5ab453b --remotes` exited 128: error: Could not read …
  ```

### K3c

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"tools: [...answer.tools] };","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"5b66a563ad925a8ed7048a39cb78e5e83027fba1d753100396c75336007666b9","beforeRunHash":"5b66a563ad925a8ed7048a39cb78e5e83027fba1d753100396c75336007666b9","afterRunHash":"5b66a563ad925a8ed7048a39cb78e5e83027fba1d753100396c75336007666b9","status":""}
-  return { ...answer, commands: [...answer.commands], tools: [...answer.tools] };
+  return { ...answer, commands: [...answer.commands], tools: [...answer.tools, [stdout.toString('utf8'), 1]] };
```

- `a role the escalation goes to is handed the two lines, as are the comments, with none of a refused call's private text`:

  ```text
  the routing comment holds no private text: Rigger sends this card's ambiguous escalation to a role. Role: pm Category: ambiguous Rigger gave this reason: card #10's maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-10 Line o…
  ```
- `a refused call of a tool that is not the shell, its name plain`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Refused: by claude: `Edit`, 2 times; `WebFetch`, once; `{"type":"result","subtype":"success","permission_denials":[{"tool_name":"Edit","tool_use_id":"a","tool_input":{}},{"tool_name":"Edit","tool_use_id":"b","tool_input":{}},{"tool_…
  ```
- `a refused call of any other tool`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Refused: by claude: `{"type":"result","subtype":"success","permission_denials":[{"tool_name":"mcp__server__read","tool_use_id":"a","tool_input":{}},{"tool_name":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA","tool_use_id":"b","tool_input":{}}]…
  ```
- `a refused shell command whose first word is plain`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Refused: by claude: commands starting `node`, 3 times; commands starting `npm`, once; commands starting `aaaaaaaaaaaaaaaaaaaa`, once; `{"type":"result","subtype":"success","permission_denials":[{"tool_name":"Bash","tool_use_id":"too…
  ```
- and 7 more failing tests.

### K4

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"call.tool_use_id || call, call","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"5b66a563ad925a8ed7048a39cb78e5e83027fba1d753100396c75336007666b9","beforeRunHash":"5b66a563ad925a8ed7048a39cb78e5e83027fba1d753100396c75336007666b9","afterRunHash":"5b66a563ad925a8ed7048a39cb78e5e83027fba1d753100396c75336007666b9","status":""}
-  const calls = new Map(lists.flat().map((call) => [call.tool_use_id || call, call]));
+  const calls = new Map(lists.flat().map((call) => [call, call]));
```

- `one refusal reported twice under one id`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Refused: by claude: commands starting `node`, 2 times' - 'Refused: by claude: commands starting `node`, once' ]
  ```

### K5a

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"return `Rigger does not read what ${provider} refused`;","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","beforeRunHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","afterRunHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","status":""}
-  if (refused === undefined) return `Rigger does not read what ${provider} refused`;
+  if (refused === undefined) return `${provider} reported refusing nothing`;
```

- `where Rigger does not read a provider's refusals, the escalation says so, naming the provider`:

  ```text
  Rigger escalates card #12 to the owner (ambiguous). card #12's maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-12 Line of work: rigger-12 Workspace: /work/rigger-12, its line of work at aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa…
  ```

### K5b

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"return `Rigger could not read what ${provider} refused`;","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","beforeRunHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","afterRunHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","status":""}
-  if (refused.unread) return `Rigger could not read what ${provider} refused`;
+  if (refused.unread) return `${provider} reported refusing nothing`;
```

- `no report`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Refused: claude reported refusing nothing' - 'Refused: Rigger could not read what claude refused' ]
  ```
- `a broken report`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Refused: claude reported refusing nothing' - 'Refused: Rigger could not read what claude refused' ]
  ```
- `a report that is no list`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Refused: claude reported refusing nothing' - 'Refused: Rigger could not read what claude refused' ]
  ```
- `a listed refusal with no tool name`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected [ + 'Refused: claude reported refusing nothing' - 'Refused: Rigger could not read what claude refused' ]
  ```

### K6a

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"'left', 'refused', 'route'","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","beforeRunHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","afterRunHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","status":""}
-const REPEATED = ['category', 'reason', 'raiser', 'class', 'item', 'pull', 'head', 'line', 'workspace', 'tip', 'tipUnread', 'left', 'refused', 'route', 'reads', 'elapsedMs', 'dispatch'];
+const REPEATED = ['category', 'reason', 'raiser', 'class', 'item', 'pull', 'head', 'line', 'workspace', 'tip', 'tipUnread', 'refused', 'route', 'reads', 'elapsedMs', 'dispatch'];
```

- `the verb's comment, refused by the forge and posted at the next start, holds the two lines, and its reason read back holds neither`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected + [] - [ - 'Left in the workspace: 1 file uncommitted; no commit unpushed' - ]
  ```

### K6b

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"'left', 'refused', 'route'","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","beforeRunHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","afterRunHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","status":""}
-const REPEATED = ['category', 'reason', 'raiser', 'class', 'item', 'pull', 'head', 'line', 'workspace', 'tip', 'tipUnread', 'left', 'refused', 'route', 'reads', 'elapsedMs', 'dispatch'];
+const REPEATED = ['category', 'reason', 'raiser', 'class', 'item', 'pull', 'head', 'line', 'workspace', 'tip', 'tipUnread', 'left', 'route', 'reads', 'elapsedMs', 'dispatch'];
```

- `the verb's comment, refused by the forge and posted at the next start, holds the two lines, and its reason read back holds neither`:

  ```text
  Expected values to be strictly deep-equal: + actual - expected + [] - [ - 'Refused: by claude: commands starting `node`, once' - ]
  ```

### K7

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"tipUnread: tipFailure, workspace, left: counts }","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"72a49156bee06b2b5d34a7bb614fa33cfe034178629a48bb090be03772e69224","beforeRunHash":"72a49156bee06b2b5d34a7bb614fa33cfe034178629a48bb090be03772e69224","afterRunHash":"72a49156bee06b2b5d34a7bb614fa33cfe034178629a48bb090be03772e69224","status":""}
-            settled = await l2.settled(item, outcome, { dispatch, continuing, ...(!exitedZero ? { noClock } : !continuing ? { noClock, tip, tipUnread: tipFailure, workspace, left: counts } : {
+            settled = await l2.settled(item, outcome, { dispatch, continuing, ...(!exitedZero ? { noClock } : !continuing ? { noClock, tip, tipUnread: tipFailure, workspace } : {
```

- `the card workflow's escalation holds the two lines, and its reason read back holds neither`:

  ```text
  Rigger escalates card #12 to the owner (ambiguous). card #12's maker started its work from the beginning and exited 0, and the forge holds no open pull request from its line of work rigger-12 Line of work: rigger-12 Workspace: /work/rigger-12, its line of work at aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa…
  ```

### K8

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "killed"
"anchor": {"text":"...(own ? workLines(next) :","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,1,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","beforeRunHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","afterRunHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","status":""}
-    ...(own ? workLines(next) : next.pull === undefined ? [] : [`Pull request: #${next.pull}`, `Head: ${next.head}`]), '',
+    ...(own ? workLines({ ...next, left: undefined, refused: undefined }) : next.pull === undefined ? [] : [`Pull request: #${next.pull}`, `Head: ${next.head}`]), '',
```

- `a role the escalation goes to is handed the two lines, as are the comments, with none of a refused call's private text`:

  ```text
  the role's instruction holds each of the two lines: Rigger dispatched this session to handle an escalation for card #10. Only the card's author changes an acceptance. Where you cannot meet an acceptance item, write this block to `.rigger-escalation.md` in the directory this session started in, filli…
  ```

### S1

```text
"tool": "mutation:receipt"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"status": "survived"
"anchor": {"text":"  ...(left === undefined ? [] : [`Left in the workspace: ${left}`]),\n  ...(refused === undefined ? [] : [`Refused: ${refused}`]),","expected":1,"found":1}
"exits (unmutated, mutant, restored)": [0,0,0]
"test counts": [29,29,29]
"mutant.fileVerdicts": []
"restoration": {"preimageHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","beforeRunHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","afterRunHash":"fd49151cca0d1bd94a44a13d01fca34f4a7b58bfa3002d15800a6c751133aae3","status":""}
-  ...(left === undefined ? [] : [`Left in the workspace: ${left}`]),
+  ...(left === undefined ? [] : [`Left in the workspace: ${left}`]),
```



## Proof report

```text
"tool": "proof:diff"
"head": "18866886f1ad3991a23b6cfae89e1504cac6f4fa"
"base": "40ef0c04602a1d76fe62733499a3fcd2dc1c2b71"
"base run": "fail", 127 tests
"head run": "pass", 127 tests
```

Tests reported `proves` (fail at the base on an assertion, pass at the head):

- N1: a fresh maker that commits, pushes nothing and exits 0 escalates ambiguous to the owner, and no later invocation dispatches a maker or remakes its workspace
- N2: a fresh maker that commits and pushes its branch, opens no pull request and exits 0 escalates ambiguous to the owner, and no later invocation dispatches a maker or remakes its workspace
- N3: a fresh maker that exits 0 where the forge holds only a closed pull request from its line of work escalates ambiguous to the owner
- N4: a fresh maker that exits 0 where the forge holds a merged pull request from its line of work and none open escalates ambiguous to the owner, naming the merged pull request
- N5: a pull request the maker opened that L2's one read after the exit does not show escalates the card, after one read and no read again
- N6: where L1 cannot read the workspace's tip and L2 reads no open pull request, the card escalates ambiguous to the owner, naming the workspace and why its tip was not read
- N7: where L2's read of the card's pull requests fails after the exit, the card escalates ambiguous to the owner, naming the failed read in place of what the forge holds
- E1: no comment
- E1: the block under a quote prefix
- E1: the dispatch named outside the block's fence
- E4: an item past the acceptance's count
- E5: a category Rigger does not have
- E6: an edited note
- E7: a block naming another dispatch
- E8: a block by a reader
- E8: a block by a triager
- E10: two lines before the block
- E11: a reason on two lines
- E11: no category line
- E11: item 0
- several notes Rigger cannot read, among comments that name no dispatch of this maker
- tracked files changed, added and deleted, and an untracked file no .gitignore matches, each counted once
- only ignored files, the escalation note and the agent CLI's temporary files
- a renamed file
- another git checkout inside the workspace
- commits on the card's branch never pushed, with another branch checked out
- no commit on the card's branch
- every commit pushed
- a submodule
- git not answering for the uncommitted files
- git not answering for the commits
- a refused call of a tool that is not the shell, its name plain
- a refused call of any other tool
- a refused shell command whose first word is plain
- a first word that is not plain
- several commands joined, and a first word ended by a tab or a line break
- one refusal reported twice under one id
- a refusal reported with no id
- no refusal
- no report
- a broken report
- a report that is no list
- a listed refusal with no tool name
- the list card #2238 quotes
- the card workflow's escalation holds the two lines, and its reason read back holds neither
- where Rigger does not read a provider's refusals, the escalation says so, naming the provider
- the verb's comment, refused by the forge and posted at the next start, holds the two lines, and its reason read back holds neither
- a role the escalation goes to is handed the two lines, as are the comments, with none of a refused call's private text

Reported `no verdict at the base`, each a top-level test whose base failure is its subtests':

- a fresh maker that delivers nothing escalates with its own note where Rigger reads one, and otherwise with each note of its dispatch Rigger could not read named
- the escalation for a maker that delivered nothing says how many files its workspace holds uncommitted and how many commits were never pushed
- the escalation for a maker that delivered nothing says what Claude Code reports refusing it, and how many times

The other 76 tests in the file pass at the base and are unchanged by this card.
