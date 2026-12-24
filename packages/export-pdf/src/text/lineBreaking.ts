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

/** The places between two characters where a line may break. */
const BREAKS = new RegExp(
  [
    `(?<=[${SPACES}\\u200b\\u00ad])(?![${SPACES}])`,
    "(?<=[\\p{L}\\p{M}][-\\u2010\\u2013])(?=\\p{L})",
    `(?<=[${CJK}])(?<!\\p{Open_Punctuation})(?=[${CJK}])(?![${NOT_FIRST}])`,
  ].join("|"),
  "u",
);

/** The spaces and break marks at the end of what `BREAKS` cuts out. */
const TAIL = new RegExp(`[${SPACES}\\u200b\\u00ad]*$`, "u");
const BREAK_MARKS = /[\u00ad\u200b]/g;

/** A stretch of text that a line does not break in, if it has the room. */
interface Word {
  readonly text: string;
  readonly width: number;
  /** The spaces after it, left out at the end of a line. */
  readonly gap: string;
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
  const pieces = paragraph.split(BREAKS);
  return pieces.map((piece, index) => {
    const end = TAIL.exec(piece)?.index ?? piece.length;
    const text = piece.slice(0, end);
    const gap = piece.slice(end).replace(BREAK_MARKS, "");
    const mayHyphenate =
      piece.endsWith(SOFT_HYPHEN) && index < pieces.length - 1;
    return {
      text,
      width: measure(text),
      gap,
      gapWidth: measure(gap),
      hyphenWidth: mayHyphenate ? measure(SOFT_HYPHEN) : 0,
    };
  });
}

/** Cuts a word that is too wide for a line into pieces that are not. */
function cutWord(word: Word, width: number, measure: MeasureText): Word[] {
  if (word.width + word.hyphenWidth <= width) return [word];
  // There is no room for the hyphen, so the word goes without.
  if (word.width <= width) return [{ ...word, hyphenWidth: 0 }];

  const pieces: Word[] = [];
  let text = "";
  let textWidth = 0;
  for (const grapheme of graphemesOf(word.text)) {
    const graphemeWidth = measure(grapheme);
    if (text !== "" && textWidth + graphemeWidth > width) {
      pieces.push({
        text,
        width: textWidth,
        gap: "",
        gapWidth: 0,
        hyphenWidth: 0,
      });
      text = "";
      textWidth = 0;
    }
    text += grapheme;
    textWidth += graphemeWidth;
  }
  const last = { ...word, text, width: textWidth };
  const hasRoom = textWidth + word.hyphenWidth <= width;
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

function joinLine(words: readonly Word[]): string {
  const last = words.at(-1);
  if (last === undefined) return "";
  const before = words
    .slice(0, -1)
    .map(({ text, gap }) => text + gap)
    .join("");
  return before + last.text + (last.hyphenWidth > 0 ? SOFT_HYPHEN : "");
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
): string[] {
  const room = width + TOLERANCE;
  return text.split("\n").flatMap((paragraph) => {
    const words = splitWords(paragraph, measure).flatMap((word) =>
      cutWord(word, room, measure),
    );
    const lines: string[] = [];
    let start = 0;
    while (start < words.length) {
      const end = lineEnd(words, start, room);
      const line = joinLine(words.slice(start, end + 1));
      start = end + 1;
      // Spaces a paragraph starts with take no line of their own when the
      // first word does not fit after them.
      if (line !== "" || start === words.length) lines.push(line);
    }
    return lines;
  });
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
