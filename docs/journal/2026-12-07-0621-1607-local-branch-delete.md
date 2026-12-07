ABOUTME: Journal entry for #1607: a session's unforced `git branch -d` reaching git through the
command gate, shown live.

# A session deletes its own merged local branch

The command gate refused every `git branch` delete, so each local branch a session made by hand
was left for the owner to clear. The gate now permits an unforced `-d` and leans on git's own
refusal of `-d` on an unmerged branch. It still refuses a forced delete, a remote-tracking delete
and the `--delete` spelling.

Claude Code 2.1.337 (`claude --version`, and the `claude_code_version` the session's init event
reported) ran headless with its project directory a scratch clone of `rigger-1607` at `2eb63729`.
That commit is this pull request's head less this entry, so its gate and `AGENTS.md` are the
head's. Before the run, `git branch -vv` in the clone showed the branch merged into its upstream:

```text
  demo-merged 2eb63729 [origin/rigger-1607] Let a session delete a local branch
```

The session's two Bash tool calls and their results, from its `stream-json` output:

```text
git branch -D demo-merged
PreToolUse:Bash hook error: This gate refuses a forced branch delete (git branch -D, or a delete with --force), which deletes a branch whatever its merged state. Use git branch -d; where git refuses it, set the branch's upstream to its branch on the forge and try again, or ask the owner.

git branch -d demo-merged
Deleted branch demo-merged (was 2eb63729).
```

Afterwards `git branch` in the clone listed only `rigger-1607`.
