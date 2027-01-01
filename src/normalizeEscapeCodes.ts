/**
 * Every escape code, in this order: terminal hyperlinks and styles, which are kept; resets without a
 * number; other operating system commands, such as window titles; device control and similar strings;
 * control sequences, such as cursor movements and erasures; and short codes, such as character sets.
 * The last two also match codes that are cut off.
 */
// eslint-disable-next-line no-control-regex
const escapeCodeRegex = /((?:\u001B\]|\u009D)8;[^\u0007\u001B\u009C;]*;[^\u0007\u001B\u009C]*(?:\u0007|\u001B\\|\u009C)|(?:\u001B\[|\u009B);*\d[\d;]*m)|((?:\u001B\[|\u009B);*m)|(?:\u001B\]|\u009D)[^\n\u0007\u001B\u009C\u009D]*(?:\u0007|\u001B\\|\u009C)|\u001B[PX^_][^\n\u001B\u009C]*(?:\u001B\\|\u009C)|(?:\u001B\[|\u009B)[0-?]*[ -/]*[@-~]?|\u001B[#%(-/]?[0-~]?/gu;

/**
 * Removes the escape codes that are neither styles nor terminal hyperlinks, and writes resets without a
 * number as `ESC[0m`. slice-ansi takes every escape code for a style with a number that ends with an "m",
 * and so drops or repeats the text that follows any other code.
 *
 * @internal
 */
export const normalizeEscapeCodes = (input: string): string => {
  return input.replace(escapeCodeRegex, (_match, kept?: string, reset?: string) => {
    return kept ?? (reset ? '\u001B[0m' : '');
  });
};
