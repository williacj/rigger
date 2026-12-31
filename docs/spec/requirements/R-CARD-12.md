ABOUTME: Requirement R-CARD-12 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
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
