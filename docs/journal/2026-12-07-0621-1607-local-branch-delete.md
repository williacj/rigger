ABOUTME: Journal entry for #1607: a session's unforced `git branch -d` reaching git through the
command gate, shown live.

# A session deletes its own merged local branch

The command gate refused every `git branch` delete, so each local branch a session made by hand
was left for the owner to clear. The gate now permits an unforced `-d` and leans on git's own
refusal of `-d` on an unmerged branch. It still refuses a forced delete, a remote-tracking delete
and the `--delete` spelling.

The run commit is `06fe9b18a8d7f42ff7465bccc8a93e0cbf1b5984`, on `rigger-1607`. Claude Code
2.1.339 ran headless with its project directory a scratch clone checked out at that commit. Its
version comes from `claude --version` and from the `claude_code_version` its init event
reported. Before the run, the clone's `demo-merged` branch was set to track `origin/rigger-1607`.

The session's four Bash tool calls and their results, from its `stream-json` output:

```text
git rev-parse HEAD
06fe9b18a8d7f42ff7465bccc8a93e0cbf1b5984

git branch -vv
  demo-merged 06fe9b18 [origin/rigger-1607] Name both reasons for a forced remote-tracking delete, and test the parsed decision
* rigger-1607 06fe9b18 [origin/rigger-1607] Name both reasons for a forced remote-tracking delete, and test the parsed decision

git branch --merged origin/rigger-1607
  demo-merged
* rigger-1607

git branch -d demo-merged
Deleted branch demo-merged (was 06fe9b18).
```

`git branch -vv` shows the branch's upstream, and `git branch --merged` shows it merged into
that upstream. Afterwards `git branch` in the clone listed only `rigger-1607`.
