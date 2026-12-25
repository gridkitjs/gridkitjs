import type { TextPlace } from "../errors";
import {
  cleanText,
  isAlwaysClean,
  REPLACEMENT_CHARACTER,
  SOFT_HYPHEN,
  ZERO_WIDTH_SPACE,
} from "./cleanText";
import type { DrawnCharacter } from "./drawnCharacter";
import { graphemesOf } from "./graphemes";
import { breakLines, type TextLine, widestWord } from "./lineBreaking";
import { replaceUnsupported, unsupportedScript } from "./scripts";
import type { TextIssues } from "./textIssues";

/**
 * Measures and wraps the text drawn in one face. Only `prepare` takes an
 * app's text; the others take what it returned. Widths are for a size of 1,
 * and are sums of the font's advance widths: nothing is kerned.
 */
export interface TextMeasurer {
  /**
   * `text` as it can be drawn, which says where lines may break. `place` is
   * for messages about what cannot be.
   */
  readonly prepare: (text: string, place: TextPlace) => string;
  /** The width of one line, as `wrap` gives them. */
  readonly measure: (line: string) => number;
  /** Lines no wider than `width`. `Infinity` breaks only at line ends. */
  readonly wrap: (text: string, width: number) => readonly TextLine[];
  /** The width `text` needs for its lines to break only at line ends. */
  readonly widestLine: (text: string) => number;
  /** The width `text` needs for none of its words to be cut. */
  readonly widestWord: (text: string) => number;
  /** As much of a line as fits in `width` with "…" after it. */
  readonly shorten: (line: string, width: number) => string;
}

const ELLIPSIS = "…";

/** The characters JavaScript holds in one code unit. */
const CODE_UNITS = 0x10000;

export function createTextMeasurer(
  draw: (character: string) => DrawnCharacter,
  issues: TextIssues,
): TextMeasurer {
  /** The width of every character met. */
  const widths = new Map<string, number>();
  /**
   * The same by code unit, for the characters that are always drawn, and as
   * they are. `NaN` for all others, which makes `NaN` of any sum they are in.
   *
   * Almost all of a large table's text is of these characters alone, and is
   * prepared and measured with one pass over it.
   */
  const plainWidths = new Float64Array(CODE_UNITS).fill(NaN);

  /** Counts no further once it is past `most`. */
  const plainWidth = (text: string, most = Infinity) => {
    let width = 0;
    for (let index = 0; index < text.length; index += 1) {
      width += plainWidths[text.charCodeAt(index)] ?? NaN;
      if (width > most) break;
    }
    return width;
  };

  const learn = (character: string, place: TextPlace) => {
    if (widths.has(character)) return;
    const { width, isMissing } = draw(character);
    widths.set(character, width);
    if (isMissing && character !== REPLACEMENT_CHARACTER) {
      issues.missing(character, place);
    }
    if (
      character.length === 1 &&
      character !== SOFT_HYPHEN &&
      isAlwaysClean(character)
    ) {
      plainWidths[character.charCodeAt(0)] = width;
    }
  };

  const measure = (line: string) => {
    const plain = plainWidth(line);
    if (!Number.isNaN(plain)) return plain;
    let width = 0;
    for (const character of line) width += widths.get(character) ?? 0;
    return width;
  };

  /** The width of a text that is one line as it is, or `undefined`. */
  const oneLineWidth = (text: string, most?: number) => {
    const width = plainWidth(text, most);
    return Number.isNaN(width) || text !== text.trimEnd() ? undefined : width;
  };

  return {
    prepare: (text, place) => {
      if (!Number.isNaN(plainWidth(text))) return text;
      let prepared = cleanText(text);
      const script = unsupportedScript(prepared);
      if (script !== undefined) {
        issues.unsupported(script, place);
        prepared = replaceUnsupported(prepared);
      }
      for (const character of prepared) {
        if (character !== "\n" && character !== ZERO_WIDTH_SPACE) {
          learn(character, place);
        }
      }
      return prepared;
    },
    measure,
    wrap: (text, width) => {
      const own = oneLineWidth(text, width);
      return own !== undefined && own <= width
        ? [{ text, endsWord: false }]
        : breakLines(text, width, measure);
    },
    widestLine: (text) =>
      oneLineWidth(text) ??
      breakLines(text, Infinity, measure).reduce(
        (widest, line) => Math.max(widest, measure(line.text)),
        0,
      ),
    widestWord: (text) => widestWord(text, measure),
    shorten: (line, width) => {
      learn(ELLIPSIS, { part: "mark after shortened text" });
      const kept = graphemesOf(line.replace(SOFT_HYPHEN, ""));
      const room = width - measure(ELLIPSIS);
      while (kept.length > 0 && measure(kept.join("")) > room) kept.pop();
      return kept.join("").trimEnd() + ELLIPSIS;
    },
  };
}
