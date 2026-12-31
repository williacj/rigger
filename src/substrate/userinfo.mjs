// ABOUTME: Replaces the user information in each address a text holds, for what the engine records
// and prints.

/**
 * `text` with `<userinfo>` in place of each address's user information: what stands between `://`
 * and the last `@` before the next `/` or blank, whatever stands before the scheme (`R-SAFE-1`).
 */
export const withoutUserinfo = (text) => text.replace(/:\/\/[^\s/]*@/g, '://<userinfo>@');
