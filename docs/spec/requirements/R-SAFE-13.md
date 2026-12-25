ABOUTME: Requirement R-SAFE-13 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SAFE-13 | No comment in which Rigger escalates a card to the owner, no status issue it opens, and no comment it posts on one for a hold, names the home directory of the account Rigger runs under. Rigger writes `~` in its place. What names that directory is in `### R-SAFE-13 — What names the home directory`. This row does not reach a home directory whose path holds a line break or a `~`. | the engine | the test suite | |

### R-SAFE-13 — What names the home directory

The home directory is the one the operating system reports to the process: `HOME` where it is set, and otherwise the account's own, less any trailing `/`. The examples take it to be `/Users/a`. A name character is a letter or a digit of any script, `_` or `-`. The paths in a text are read from left to right. One that overlaps a path already found to name the directory does not name it, whatever N1 and N2 give for it.

| Row | The text, or the home directory | What follows | Scope |
|---|---|---|---|
| N1 | the path followed by `/`, at the start of a line or after any character N4 does not name, once or several times, as after a backtick, after `(`, and in `file:///Users/a/x` | each names it | in |
| N2 | the path placed as in N1, but at the end of the text, before a `.` that no name character follows, or before any character other than `/`, `.` and a name character | names it | in |
| N3 | the path placed as in N1, but before a name character, or before a `.` that one follows, as in `/Users/ab` and `/Users/a.b` | does not name it | in |
| N4 | the path after a name character, `.` or `~`, whatever follows it, as in `/srv/Users/a/x`, `-I/Users/a/x` and a line break escaped as `\n` before the path | does not name it | in |
| N5 | `~/x`, with the path nowhere | does not name it | in |
| N6 | a home directory reported as `/`, as empty, or as no absolute path | nothing names it | in |
| N7 | the path in any other spelling, such as through a symbolic link; the account's name alone; another account's home directory; a home directory whose path holds a line break or a `~` | — | out |
