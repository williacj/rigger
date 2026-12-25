ABOUTME: Requirement R-SAFE-13 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-SAFE-13 | No comment in which Rigger escalates a card to the owner, no status issue it opens, and no comment it posts on one for a hold, names the home directory. Rigger writes `~` in its place. What the home directory is, what names it and where this row does not reach are in `### R-SAFE-13 — What names the home directory`. | the engine | the test suite | |

### R-SAFE-13 — What names the home directory

The home directory is the path the lookup, Node's `os.homedir()`, answers the process that composes the text or runs the check, less any trailing `/`. Nothing else defines it, `HOME` included. The examples take it to be `/Users/a`. A name character is `_`, `-`, or any character Unicode classes as a letter (`L`) or a decimal digit (`Nd`). A line ends at a line feed. The paths in a text are read from left to right. One that overlaps a path already found to name the directory does not name it, whatever N1 and N2 give for it.

| Row | The text, or the home directory | What follows | Scope |
|---|---|---|---|
| N1 | the path followed by `/`, at the start of a line or after any character N4 does not name, once or several times, as after a backtick, after `(`, and in `file:///Users/a/x` | each names it | in |
| N2 | the path placed as in N1, but at the end of the text, before a `.` that no name character follows, or before any character other than `/`, `.` and a name character | names it | in |
| N3 | the path placed as in N1, but before a name character, or before a `.` that one follows, as in `/Users/ab` and `/Users/a.b` | does not name it | in |
| N4 | the path after a name character, `.` or `~`, whatever follows it, as in `/srv/Users/a/x`, `-I/Users/a/x` and a line break escaped as `\n` before the path | does not name it | in |
| N5 | `~/x`, with the path nowhere | does not name it | in |
| N6 | a lookup that fails or answers nothing, whatever `HOME` holds; a home directory answered as `/`, as empty, or as no absolute path | nothing names it | in |
| N7 | the path in any other spelling, such as through a symbolic link; the account's name alone; another account's home directory; a home directory whose path holds a line break or a `~` | — | out |
| N8 | the account's own directory, where the lookup answers another | — | out |
