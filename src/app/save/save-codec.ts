/**
 * Lossless reading and writing of the game's save files.
 *
 * `JSON.parse` turns every number into a double. That rounds the 64-bit IDs of the game and drops the ".0" of floats,
 * and it rejects the bare `Infinity` the game writes. So every number literal a double can not reproduce exactly is kept
 * as a marked string: `-7443251816652241137` becomes `"%-7443251816652241137%"` in memory and is written back unquoted.
 * All other numbers are ordinary numbers. Strings are never touched, whatever digits they contain.
 */

/** A number, or the marked text of a number a double can not hold (see above). */
export type SaveNumber = number | string;

const LITERAL = '-?(?:(?:0|[1-9]\\d*)(?:\\.\\d+)?(?:[eE][+-]?\\d+)?|Infinity)|NaN';
/** A complete string token, and that or a number literal outside of strings. */
const STRINGS = /"[^"\\]*(?:\\.[^"\\]*)*"/g;
const TOKENS = new RegExp(`${STRINGS.source}|${LITERAL}`, 'g');
const MARKED = new RegExp(`^%(${LITERAL})%$`);
/** A marked literal as string token, `escapes` are extra percent signs in front. */
const MARKED_TOKEN = new RegExp(`^"%(%*)(${LITERAL})%"$`);

/** The in-memory form of a number literal: a number when that is exact, else the marked text. */
export function toSaveNumber(literal: string): SaveNumber {
  return isExact(literal) ? Number(literal) : `%${literal}%`;
}

/** The exact text of a number read by `parseSave`. */
export function saveNumberText(value: SaveNumber): string {
  return typeof value === 'string' ? (value.match(MARKED)?.[1] ?? value) : String(value);
}

/** In-memory form of a text the user typed, so that a text like "%5%" is not written as the number 5. */
export function toSaveString(text: string): string {
  return MARKED_TOKEN.test(`"${text}"`) ? `%${text}` : text;
}

/** The text to show for a string read by `parseSave`. */
export function saveStringText(value: string): string {
  return MARKED_TOKEN.test(`"${value}"`) ? value.slice(1) : value;
}

function isExact(literal: string): boolean {
  const value = Number(literal);
  return Number.isFinite(value) && JSON.stringify(value) === literal;
}

/** Like `JSON.parse`, without losing digits. Throws a SyntaxError when the text is not a save's JSON. */
export function parseSave<T = unknown>(text: string): T {
  const quoted = text.replace(TOKENS, token => {
    if (token.startsWith('"')) {
      // A real string that looks like a marked number gets one more percent sign, so it stays a string
      return MARKED_TOKEN.test(token) ? `"%${token.slice(1)}` : token;
    }
    return isExact(token) ? token : `"%${token}%"`;
  });
  return JSON.parse(quoted) as T;
}

/** The reverse of `parseSave`. */
export function stringifySave(value: unknown): string {
  return JSON.stringify(value).replace(STRINGS, token => {
    const match = token.match(MARKED_TOKEN);
    if (!match) {
      return token;
    }
    return match[1] ? `"${token.slice(2)}` : match[2];
  });
}
