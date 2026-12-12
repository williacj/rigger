// ABOUTME: Writes text from outside the process for one line of output: each control character,
// and each line or paragraph separator, as an escape, and any other text as it is.

/** The escapes `printable` writes for the line breaks a reader most often meets. */
const ESCAPES = { '\n': '\\n', '\r': '\\r', '\t': '\\t' };

/**
 * `text` with every character that ends a line or drives a terminal written as an escape: the C0
 * and C1 controls, DEL, and the line and paragraph separators. Text Rigger prints from outside the
 * process, such as a closer's reason, an entry's name or a path, is whatever anyone who could write
 * it chose, and Rigger prints a line per item, so a break left raw would let that text print a
 * line of its own. Any other text prints as it is, so ordinary words read exactly.
 */
export const printable = (text) => String(text).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g,
  (character) => ESCAPES[character] ?? `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`);
