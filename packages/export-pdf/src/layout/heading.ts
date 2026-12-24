import { lineTooHighError } from "../errors";
import {
  lineHeightOf,
  type PlacedLine,
  placeLines,
  textLines,
  type TextStyle,
  wrapText,
} from "./text";

export type HeadingKind = "title" | "subtitle" | "timestamp";

/** A text above the table, ready to be measured and drawn. */
export interface HeadingText<Style extends TextStyle = TextStyle> {
  readonly kind: HeadingKind;
  readonly text: string;
  readonly style: Style;
}

/** A line above the table, from the top left corner of the page's room. */
export interface HeadingLine<Style extends TextStyle = TextStyle> {
  /** Of the text it is a line of. */
  readonly kind: HeadingKind;
  readonly line: PlacedLine;
  readonly style: Style;
}

/** What of the heading is on one page. */
export interface HeadingPart<Style extends TextStyle = TextStyle> {
  readonly lines: readonly HeadingLine<Style>[];
  readonly height: number;
}

/** Sums of heights can miss a page's by their last digits. */
const TOLERANCE = 1e-6;

/**
 * Puts texts under each other, on as many pages of a height as they take:
 * one part, unless they are higher than a page.
 */
export function layOutHeading<Style extends TextStyle>(
  texts: readonly HeadingText<Style>[],
  width: number,
  pageHeight: number,
): readonly HeadingPart<Style>[] {
  let lines: HeadingLine<Style>[] = [];
  let top = 0;
  const parts: HeadingPart<Style>[] = [];
  const endPart = () => {
    parts.push({ lines, height: top });
    lines = [];
    top = 0;
  };

  for (const { kind, text, style } of texts) {
    const height = lineHeightOf(style);
    if (height > pageHeight + TOLERANCE) throw lineTooHighError();
    for (const line of textLines(text, wrapText(text, style, width))) {
      if (top + height > pageHeight + TOLERANCE) endPart();
      const placed = placeLines([line], style, "left", { x: 0, top, width });
      lines.push(...placed.map((own) => ({ kind, line: own, style })));
      top += height;
    }
  }
  endPart();
  return parts;
}
