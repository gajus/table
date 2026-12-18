import baseSliceAnsi from 'slice-ansi';
import baseStringWidth from 'string-width';
import baseStripAnsi from 'strip-ansi';
import {
  getBorderCharacters,
} from './getBorderCharacters';
import type {
  BorderConfig,
  BorderUserConfig,
  SpanningCellConfig,
} from './types/api';
import type {
  BaseConfig,
  CellCoordinates,
  Grapheme,
  RangeCoordinate,
} from './types/internal';

/**
 * A user-perceived character: a code point together with the combining marks, variation selectors,
 * zero-width non-joiners, emoji modifiers, tag characters and Hangul vowel and final consonant jamo
 * attached to it, including zero-width joiner emoji sequences; or a pair of regional indicators, which
 * is rendered as a flag. A decomposed (NFD) Hangul syllable, as macOS writes it in file names, is an
 * initial consonant followed by those jamo.
 */
const graphemeRegex = /\p{Regional_Indicator}{2}|[\s\S][\p{M}\p{Emoji_Modifier}\u200C\u{E0020}-\u{E007F}\u1160-\u11FF\u{D7B0}-\u{D7FF}]*(?:\u200D[\s\S][\p{M}\p{Emoji_Modifier}\u200C\u{E0020}-\u{E007F}\u1160-\u11FF\u{D7B0}-\u{D7FF}]*)*/gu;

/**
 * Indic_Conjunct_Break=Linker viramas. Unicode 15.1 joins the consonants on either side of one of
 * these markers into one grapheme (GB9c). Intl.Segmenter applies that rule on current runtimes;
 * merging adjacent fallback segments also covers older ICU versions and runtimes without Segmenter.
 */
const indicLinkerRegex = /[\u094D\u09CD\u0ACD\u0B4D\u0C4D\u0D4D]/u;

const leadingLetterRegex = /^\p{L}/u;

type GraphemeSegment = {
  readonly segment: string,
};

type GraphemeSegmenter = {
  segment: (subject: string) => Iterable<GraphemeSegment>,
};

type GraphemeSegmenterConstructor = new (
  locales?: string | readonly string[],
  options?: {readonly granularity: 'grapheme', },
) => GraphemeSegmenter;

const Segmenter = (Intl as unknown as {readonly Segmenter?: GraphemeSegmenterConstructor, }).Segmenter;

const graphemeSegmenter = typeof Segmenter === 'function' ? new Segmenter(undefined, {granularity: 'grapheme'}) : null;

const legacyGraphemeSegments = function *(subject: string): Generator<string> {
  // A copy, so that this loop has its own lastIndex.
  const regex = new RegExp(graphemeRegex);

  for (let match = regex.exec(subject); match; match = regex.exec(subject)) {
    yield match[0];
  }
};

const segmenterGraphemeSegments = function *(segmenter: GraphemeSegmenter, subject: string): Generator<string> {
  for (const {segment} of segmenter.segment(subject)) {
    yield segment;
  }
};

const mergeIndicConjuncts = function *(segments: Iterable<string>): Generator<string> {
  let pending: string | undefined;

  for (const segment of segments) {
    if (pending !== undefined && indicLinkerRegex.test(pending.slice(-1)) && leadingLetterRegex.test(segment)) {
      pending += segment;
    } else {
      if (pending !== undefined) {
        yield pending;
      }

      pending = segment;
    }
  }

  if (pending !== undefined) {
    yield pending;
  }
};

const graphemeSegments = function *(subject: string): Generator<string> {
  const segments = graphemeSegmenter === null ? legacyGraphemeSegments(subject) : segmenterGraphemeSegments(graphemeSegmenter, subject);

  yield* mergeIndicConjuncts(segments);
};

/**
 * Hangul vowel and final consonant jamo. string-width counts each of them as a column, although they
 * join the initial consonant before them into one full-width syllable.
 */
const hangulVowelOrFinalRegex = /[\u1160-\u11FF\u{D7B0}-\u{D7FF}]/u;

/**
 * Printable ASCII, printable Latin-1, the IPA and spacing modifier letters, and the dashes, quotes and
 * ellipsis of General Punctuation. None of these is an escape code, a combining mark, an emoji or a
 * full-width character, so each is one grapheme, one terminal column and one slice-ansi position.
 */
const singleColumnRegex = /^[\u0020-\u007E\u00A0-\u02FF\u2010-\u2027]+$/u;

const printableAsciiRegex = /^[\u0020-\u007E]+$/u;

/**
 * Tests whether a string is non-empty single-column text. Printable ASCII, the most common content, is
 * tested first, because its expression is faster than the one of the whole set.
 */
const testSingleColumn = (subject: string): boolean => {
  return printableAsciiRegex.test(subject) || singleColumnRegex.test(subject);
};

/**
 * Tests whether a string is non-empty single-column text: no escape codes, and one grapheme, one
 * terminal column and one slice-ansi position per character.
 *
 * @internal
 */
export const isSingleColumn = (subject: string): boolean => {
  return testSingleColumn(subject);
};

/**
 * slice-ansi positions are not terminal columns: it advances one position per code point and two for
 * full-width BMP characters, but only one for astral characters such as emoji. Asking slice-ansi
 * directly keeps the computed boundaries aligned with how it slices.
 */
const countSlicePositions = (grapheme: string): number => {
  let positions = 0;

  for (const codePoint of grapheme) {
    positions += baseSliceAnsi(codePoint, 0, 1) === '' ? 2 : 1;
  }

  return positions;
};

/**
 * The characters that start an escape code or a terminal hyperlink. A string without them is left as it
 * is by strip-ansi and is sliced by slice-ansi only by counting positions.
 */
// eslint-disable-next-line no-control-regex
const escapeRegex = /[\u001B\u009B\u009D]/u;

/**
 * Like strip-ansi, but returns a string without escape codes as it is.
 */
const stripEscapes = (input: string): string => {
  return escapeRegex.test(input) ? baseStripAnsi(input) : input;
};

/**
 * Zero-width format characters: zero-width space and non-joiner, the directional marks and isolates, the
 * Arabic letter mark, the word joiner and the byte order mark. They occupy no terminal column, but
 * string-width 4 counts each of them as one, which misaligns Persian and Arabic text. The zero-width
 * joiner is left alone because string-width measures joined emoji sequences as a whole.
 */
const zeroWidthFormatRegex = /[\u061C\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/gu;

/**
 * Like string-width, but measures zero-width format characters as zero columns and decomposed (NFD)
 * Hangul syllables as the full-width syllables they are rendered as.
 */
const measureColumns = (input: string): number => {
  const visible = input.replace(zeroWidthFormatRegex, '');

  return baseStringWidth(hangulVowelOrFinalRegex.test(visible) ? visible.normalize('NFC') : visible);
};

const graphemeCache = new Map<string, Grapheme>();

/**
 * Measures a grapheme in terminal columns and in slice-ansi positions. Measurements are cached, and the
 * cache is emptied whenever it grows large so that its memory use stays bounded.
 */
const measureGrapheme = (value: string): Grapheme => {
  let grapheme = graphemeCache.get(value);

  if (!grapheme) {
    if (graphemeCache.size >= 10_000) {
      graphemeCache.clear();
    }

    grapheme = {
      positions: countSlicePositions(value),
      value,
      width: measureColumns(value),
    };

    graphemeCache.set(value, grapheme);
  }

  return grapheme;
};

/**
 * Splits a string without ANSI escape codes into graphemes, measured in terminal columns and in
 * slice-ansi positions.
 *
 * @internal
 */
export const splitGraphemes = (subject: string): Grapheme[] => {
  // Single-column text, the most common content, is one column and one slice-ansi position per character.
  if (testSingleColumn(subject)) {
    return Array.from(subject, (value) => {
      return {
        positions: 1,
        value,
        width: 1,
      };
    });
  }

  return Array.from(graphemeSegments(subject), measureGrapheme);
};

/**
 * Calculates the slice-ansi length of the longest run of whole graphemes at the start of a string
 * without ANSI escape codes that fits within the given width. At least one grapheme is included, so
 * that callers always make progress.
 *
 * @internal
 */
export const calculateSliceLength = (subject: string, maximumWidth: number): number => {
  // Single-column text is one column and one position per character. The character after the cut is
  // checked as well, so that a combining mark or modifier is never separated from the one before it.
  if (maximumWidth >= 1 && testSingleColumn(subject.slice(0, maximumWidth + 1))) {
    return Math.min(subject.length, maximumWidth);
  }

  let width = 0;
  let positions = 0;

  for (const segment of graphemeSegments(subject)) {
    const grapheme = measureGrapheme(segment);

    if (positions > 0 && width + grapheme.width > maximumWidth) {
      break;
    }

    width += grapheme.width;
    positions += grapheme.positions;
  }

  return positions;
};

type Hyperlink = {
  readonly close: string,
  readonly open: string,
};

type HyperlinkRun = {
  readonly end: number,
  readonly link: Hyperlink | undefined,
  readonly start: number,
};

type SeparatedHyperlinks = {
  readonly plain: string,
  readonly runs: HyperlinkRun[],
};

/**
 * A terminal hyperlink (OSC 8) sequence. An opening sequence carries the parameters and the URI of the
 * link that the text after it belongs to; a closing sequence has an empty URI.
 */
// eslint-disable-next-line no-control-regex
const hyperlinkRegex = /(\u001B\]|\u009D)8;[^\u0007\u001B\u009C;]*;([^\u0007\u001B\u009C]*)(\u0007|\u001B\\|\u009C)/gu;

const containsHyperlink = (input: string): boolean => {
  return input.includes(']8;') || input.includes('\u009D8;');
};

const removeHyperlinks = (input: string): string => {
  return containsHyperlink(input) ? input.replace(hyperlinkRegex, '') : input;
};

/**
 * Like strip-ansi, but also removes terminal hyperlinks, whatever their URI and terminator.
 *
 * @internal
 */
export const stripAnsi = (input: string): string => {
  // Single-column text has no escape codes to remove.
  if (testSingleColumn(input)) {
    return input;
  }

  return stripEscapes(removeHyperlinks(input));
};

/**
 * Like string-width, but also ignores terminal hyperlinks, whatever their URI and terminator.
 *
 * @internal
 */
export const stringWidth = (input: string): number => {
  // Single-column text is one column per character.
  if (testSingleColumn(input)) {
    return input.length;
  }

  return measureColumns(removeHyperlinks(input));
};

/**
 * Separates the terminal hyperlinks from the rest of the input, and divides its text into runs, measured
 * in slice-ansi positions, that each belong to one hyperlink or to none.
 */
const splitHyperlinks = (input: string): SeparatedHyperlinks => {
  // A copy, so that this loop has its own lastIndex.
  const regex = new RegExp(hyperlinkRegex);
  const runs: HyperlinkRun[] = [];

  let plain = '';
  let position = 0;
  let start = 0;
  let link: Hyperlink | undefined;
  let lastIndex = 0;

  const appendText = (text: string): void => {
    plain += text;
    position += calculateSliceLength(stripEscapes(text), Number.POSITIVE_INFINITY);

    if (position > start) {
      runs.push({end: position,
        link,
        start});
      start = position;
    }
  };

  for (let match = regex.exec(input); match; match = regex.exec(input)) {
    appendText(input.slice(lastIndex, match.index));

    const [escapeSequence, introducer, uri, terminator] = match;

    link = uri ? {close: introducer + '8;;' + terminator,
      open: escapeSequence} : undefined;
    lastIndex = regex.lastIndex;
  }

  appendText(input.slice(lastIndex));

  return {plain,
    runs};
};

const codePointPositionCache = new Map<string, number>();

/**
 * The number of slice-ansi positions of one code point: two for a full-width BMP character, one
 * otherwise. Measurements are cached, and the cache is emptied whenever it grows large.
 */
const measureCodePoint = (codePoint: string): number => {
  let positions = codePointPositionCache.get(codePoint);

  if (positions === undefined) {
    if (codePointPositionCache.size >= 10_000) {
      codePointPositionCache.clear();
    }

    positions = baseSliceAnsi(codePoint, 0, 1) === '' ? 2 : 1;
    codePointPositionCache.set(codePoint, positions);
  }

  return positions;
};

/**
 * Slices a string without escape codes exactly as slice-ansi does: each code point advances one
 * position, or two if it is full-width, and is kept if the position it reaches is within the range.
 */
const slicePlain = (input: string, begin: number, end?: number): string => {
  const stringEnd = typeof end === 'number' ? end : Number.POSITIVE_INFINITY;

  let output = '';
  let visible = 0;

  for (const codePoint of input) {
    visible += codePoint.charCodeAt(0) < 0x7F ? 1 : measureCodePoint(codePoint);

    if (visible > begin && visible <= stringEnd) {
      output += codePoint;
    } else if (visible >= stringEnd) {
      break;
    }
  }

  return output;
};

/**
 * Like slice-ansi, but keeps terminal hyperlinks: each part of the result that belongs to a hyperlink is
 * wrapped in its own opening and closing sequences.
 *
 * @internal
 */
export const sliceAnsi = (input: string, begin: number, end?: number): string => {
  // Single-column text has no escape codes and is one slice-ansi position per character.
  if (begin >= 0 && (end === undefined || end >= 0) && testSingleColumn(input)) {
    return input.slice(begin, end);
  }

  // Without escape codes, slice-ansi only counts positions.
  if (!escapeRegex.test(input)) {
    return slicePlain(input, begin, end);
  }

  if (!containsHyperlink(input)) {
    return baseSliceAnsi(input, begin, end);
  }

  const {plain, runs} = splitHyperlinks(input);

  if (!runs.some(({link}) => {
    return link;
  })) {
    return baseSliceAnsi(plain, begin, end);
  }

  return runs.map(({end: runEnd, link, start}) => {
    const from = Math.max(begin, start);
    const to = Math.min(end ?? Number.POSITIVE_INFINITY, runEnd);

    if (from >= to) {
      return '';
    }

    const text = baseSliceAnsi(plain, from, to);

    return link ? link.open + text + link.close : text;
  }).join('');
};

/**
 * Converts Windows-style newline to Unix-style
 *
 * @internal
 */
export const normalizeString = (input: string): string => {
  return input.replace(/\r\n/g, '\n');
};

/**
 * Splits ansi string by newlines
 *
 * @internal
 */
export const splitAnsi = (input: string): string[] => {
  const lines = input.split('\n');

  // Lines of single-column text have no escape codes and are one slice-ansi position per character, so
  // slicing the input gives back each line as it is.
  if (lines.every((line) => {
    return line === '' || testSingleColumn(line);
  })) {
    return lines;
  }

  // Line lengths in slice-ansi positions, which differ from display widths for emoji.
  const lengths = stripAnsi(input).split('\n').map((line) => {
    return calculateSliceLength(line, Number.POSITIVE_INFINITY);
  });

  const result: string[] = [];
  let startIndex = 0;

  lengths.forEach((length) => {
    result.push(length === 0 ? '' : sliceAnsi(input, startIndex, startIndex + length));

    // Plus 1 for the newline character itself
    startIndex += length + 1;
  });

  return result;
};

/**
 * Merges user provided border characters with the default border ("honeywell") characters.
 *
 * @internal
 */
export const makeBorderConfig = (border: BorderUserConfig | undefined): BorderConfig => {
  return {
    ...getBorderCharacters('honeywell'),
    ...border,
  };
};

/**
 * Groups the array into sub-arrays by sizes.
 *
 * @internal
 * @example
 * groupBySizes(['a', 'b', 'c', 'd', 'e'], [2, 1, 2]) = [ ['a', 'b'], ['c'], ['d', 'e'] ]
 */

export const groupBySizes = <T>(array: T[], sizes: number[]): T[][] => {
  let startIndex = 0;

  return sizes.map((size) => {
    const group = array.slice(startIndex, startIndex + size);

    startIndex += size;

    return group;
  });
};

/**
 * Counts the number of continuous spaces in a string
 *
 * @internal
 * @example
 * countGroupSpaces('a  bc  de f') = 3
 */
export const countSpaceSequence = (input: string): number => {
  return input.match(/\s+/g)?.length ?? 0;
};

/**
 * Creates the non-increasing number array given sum and length
 * whose the difference between maximum and minimum is not greater than 1
 *
 * @internal
 * @example
 * distributeUnevenly(6, 3) = [2, 2, 2]
 * distributeUnevenly(8, 3) = [3, 3, 2]
 */
export const distributeUnevenly = (sum: number, length: number): number[] => {
  const result = Array.from<number>({length}).fill(Math.floor(sum / length));

  return result.map((element, index) => {
    return element + (index < sum % length ? 1 : 0);
  });
};

export const sequence = (start: number, end: number): number[] => {
  return Array.from({length: end - start + 1}, (_, index) => {
    return index + start;
  });
};

export const sumArray = (array: number[]): number => {
  return array.reduce((accumulator, element) => {
    return accumulator + element;
  }, 0);
};

export const extractTruncates = (config: BaseConfig): number[] => {
  return config.columns.map(({truncate}) => {
    return truncate;
  });
};

export const flatten = <T>(array: T[][]): T[] => {
  const destination = [];
  const arrayLength = array.length;
  for (let index = 0; index < arrayLength; index++) {
    destination.push(...array[index]);
  }

  return destination;
};

export const calculateRangeCoordinate = (spanningCellConfig: SpanningCellConfig): RangeCoordinate => {
  const {row, col, colSpan = 1, rowSpan = 1} = spanningCellConfig;

  return {bottomRight: {col: col + colSpan - 1,
    row: row + rowSpan - 1},
  topLeft: {col,
    row}};
};

export const areCellEqual = (cell1: CellCoordinates, cell2: CellCoordinates): boolean => {
  return cell1.row === cell2.row && cell1.col === cell2.col;
};

export const isCellInRange = (cell: CellCoordinates, {topLeft, bottomRight}: RangeCoordinate): boolean => {
  return (
    topLeft.row <= cell.row &&
    cell.row <= bottomRight.row &&
    topLeft.col <= cell.col &&
    cell.col <= bottomRight.col
  );
};
