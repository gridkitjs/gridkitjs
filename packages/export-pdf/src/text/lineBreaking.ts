import { SOFT_HYPHEN } from "./cleanText";
import { graphemesOf } from "./graphemes";

/** How wide a text without line ends or break marks is. */
export type MeasureText = (text: string) => number;

/** The spaces a line may break after. The others hold words together. */
const SPACES = " \\u2000-\\u2006\\u2008-\\u200a\\u205f\\u3000";

/**
 * Chinese, Japanese and Korean, and their punctuation. Not the conjoining
 * Korean letters, several of which make up one syllable.
 */
const CJK =
  "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Bopomofo}" +
  "\\u3131-\\u318e\\uac00-\\ud7a3\\u3001-\\u303f\\u309b\\u309c\\u30a0\\u30fb\\u30fc\\uff01-\\uff9f";

/**
 * What a line does not start with, in CJK text: closing brackets, the
 * punctuation that ends something, small letters and repetition marks.
 */
const NOT_FIRST =
  "\\p{Close_Punctuation}\\p{M}、。，．：；！？％・･｡､〜゠ーｰ゛゜ﾞﾟ々〻ヽヾゝゞ" +
  "ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶㇰ-ㇿｧ-ｯ";

/**
 * What a line may break after: spaces and break marks, which it leaves out, a
 * hyphen in a word, or a CJK character.
 */
const BREAKS = new RegExp(
  [
    `([${SPACES}\\u200b\\u00ad]+)`,
    "[-\\u2010\\u2013](?<=[\\p{L}\\p{M}].)(?=\\p{L})",
    `[${CJK}](?<!\\p{Open_Punctuation})(?=[${CJK}])(?![${NOT_FIRST}])`,
  ].join("|"),
  "gu",
);

const BREAK_MARKS = /[\u00ad\u200b]/g;

/** A line of a text, without the space that was after it. */
export interface TextLine {
  readonly text: string;
  /** Whether there was one, and so whether the next line is another word. */
  readonly endsWord: boolean;
}

/** A stretch of a paragraph that a line does not break in, if it has the room. */
interface Word {
  /** Its place in the paragraph. */
  readonly start: number;
  readonly end: number;
  readonly width: number;
  /** Whether there are spaces after it, left out at the end of a line. */
  readonly hasGap: boolean;
  readonly gapWidth: number;
  /** The width of the hyphen it has at the end of a line, if it has one. */
  readonly hyphenWidth: number;
}

/**
 * Widths are sums of fractions, and the same ones in another order can differ
 * in their last digits. Text has to fit a box made to its measure.
 */
const TOLERANCE = 1e-6;

function splitWords(paragraph: string, measure: MeasureText): Word[] {
  const words: Word[] = [];
  let start = 0;
  const add = (end: number, tail: string) => {
    const next = end + tail.length;
    const gap = tail.replace(BREAK_MARKS, "");
    const mayHyphenate =
      gap === "" && tail.includes(SOFT_HYPHEN) && next < paragraph.length;
    words.push({
      start,
      end,
      width: measure(paragraph.slice(start, end)),
      hasGap: gap !== "",
      gapWidth: measure(gap),
      hyphenWidth: mayHyphenate ? measure(SOFT_HYPHEN) : 0,
    });
    start = next;
  };
  for (const { 0: found, 1: tail = "", index } of paragraph.matchAll(BREAKS)) {
    add(index + found.length - tail.length, tail);
  }
  if (start < paragraph.length || start === 0) add(paragraph.length, "");
  return words;
}

/** Cuts a word that is too wide for a line into pieces that are not. */
function cutWord(
  paragraph: string,
  word: Word,
  width: number,
  measure: MeasureText,
): Word[] {
  if (word.width + word.hyphenWidth <= width) return [word];
  // There is no room for the hyphen, so the word goes without.
  if (word.width <= width) return [{ ...word, hyphenWidth: 0 }];

  const pieces: Word[] = [];
  let { start } = word;
  let end = start;
  let taken = 0;
  for (const grapheme of graphemesOf(paragraph.slice(start, word.end))) {
    const graphemeWidth = measure(grapheme);
    if (end > start && taken + graphemeWidth > width) {
      const noGap = { hasGap: false, gapWidth: 0, hyphenWidth: 0 };
      pieces.push({ start, end, width: taken, ...noGap });
      start = end;
      taken = 0;
    }
    end += grapheme.length;
    taken += graphemeWidth;
  }
  const last = { ...word, start, width: taken };
  const hasRoom = taken + word.hyphenWidth <= width;
  return [...pieces, hasRoom ? last : { ...last, hyphenWidth: 0 }];
}

/** The last word of the line that starts with the word at `start`. */
function lineEnd(words: readonly Word[], start: number, width: number): number {
  let end = start;
  let taken = 0;
  for (let index = start; index < words.length; index += 1) {
    const word = words[index];
    if (word === undefined) break;
    taken += word.width;
    // Never on the first word, which is cut to fit, but for a single
    // character that is wider than the line.
    if (taken > width && index > start) break;
    if (taken + word.hyphenWidth <= width) end = index;
    taken += word.gapWidth;
  }
  return end;
}

/**
 * Cuts clean text into lines at most `width` wide, each as full as it gets.
 * Spaces at the end of a line are left out. A soft hyphen is left only where
 * it is drawn, at the end of a line. A single character wider than `width`
 * is the one thing that sticks out of a line.
 */
export function breakLines(
  text: string,
  width: number,
  measure: MeasureText,
): TextLine[] {
  const room = width + TOLERANCE;
  const lines: TextLine[] = [];
  const paragraphs = text.split("\n");
  paragraphs.forEach((paragraph, index) => {
    const isLast = index === paragraphs.length - 1;
    const words = splitWords(paragraph, measure).flatMap((word) =>
      cutWord(paragraph, word, room, measure),
    );
    for (let next = 0; next < words.length;) {
      const first = words[next];
      const end = lineEnd(words, next, room);
      const last = words[end];
      if (first === undefined || last === undefined) break;
      next = end + 1;
      const drawn = paragraph.slice(first.start, last.end);
      const line =
        drawn.replace(BREAK_MARKS, "") +
        (last.hyphenWidth > 0 ? SOFT_HYPHEN : "");
      const isEnd = next === words.length;
      // Spaces a paragraph starts with take no line of their own when the
      // first word does not fit after them.
      if (line === "" && !isEnd) continue;
      lines.push({ text: line, endsWord: isEnd ? !isLast : last.hasGap });
    }
  });
  return lines;
}

/** The room clean text needs for none of its words to be cut. */
export function widestWord(text: string, measure: MeasureText): number {
  let widest = 0;
  for (const paragraph of text.split("\n")) {
    for (const { width, hyphenWidth } of splitWords(paragraph, measure)) {
      widest = Math.max(widest, width + hyphenWidth);
    }
  }
  return widest;
}
