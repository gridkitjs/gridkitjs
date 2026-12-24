import type { ColumnAlignment } from "@gridkitjs/core";

/**
 * Measures and wraps text that is ready to be drawn, in one face. Widths are
 * for a size of 1.
 */
export interface TextMeasurer {
  readonly measure: (line: string) => number;
  /** Lines no wider than `width`, with no text left out. */
  readonly wrap: (text: string, width: number) => readonly TextLine[];
  /** The width `text` needs for its lines to break only at line ends. */
  readonly widestLine: (text: string) => number;
  /** The width `text` needs for none of its words to be cut. */
  readonly widestWord: (text: string) => number;
  /** As much of a line as fits in `width` with "…" after it. */
  readonly shorten: (line: string, width: number) => string;
}

/** How a text is set, as far as its measures go. */
export interface TextStyle {
  readonly measurer: TextMeasurer;
  /** How far the face reaches above the baseline, for a size of 1. */
  readonly ascent: number;
  /** The same below it, negative. */
  readonly descent: number;
  /** In points. */
  readonly fontSize: number;
  /** From one baseline to the next, by the font size. */
  readonly lineHeight: number;
}

/** Where a cell's text is in a row that is higher than it. */
export type VerticalAlignment = "top" | "middle" | "bottom";

/** How a cell's text is set. */
export interface CellStyle extends TextStyle {
  readonly alignment: ColumnAlignment;
  readonly verticalAlignment: VerticalAlignment;
}

/** A line of a text, without the space that was after it. */
export interface TextLine {
  readonly text: string;
  /** Whether there was one, and so whether the next line is another word. */
  readonly endsWord: boolean;
}

/** A line in its place: its left end, and the baseline it stands on. */
export interface PlacedLine extends TextLine {
  readonly x: number;
  readonly baseline: number;
}

/** Where lines are put, from its top left corner. */
export interface TextBox {
  readonly x: number;
  readonly top: number;
  readonly width: number;
}

export function lineHeightOf(style: TextStyle): number {
  return style.fontSize * style.lineHeight;
}

export function wrapText(
  text: string,
  style: TextStyle,
  width: number,
): readonly TextLine[] {
  return style.measurer.wrap(text, width / style.fontSize);
}

/** How much of the room beside a line is to its left. */
export const LEFT_SHARES: Readonly<Record<ColumnAlignment, number>> = {
  left: 0,
  center: 0.5,
  right: 1,
};

/** How much of the room a row has beside a cell's lines is above them. */
export const TOP_SHARES: Readonly<Record<VerticalAlignment, number>> = {
  top: 0,
  middle: 0.5,
  bottom: 1,
};

/**
 * Puts lines under each other in a box. The face's height is centred in that
 * of its line.
 */
export function placeLines(
  lines: readonly TextLine[],
  style: TextStyle,
  alignment: ColumnAlignment,
  box: TextBox,
): readonly PlacedLine[] {
  const height = lineHeightOf(style);
  const firstBaseline =
    box.top + (height + (style.ascent + style.descent) * style.fontSize) / 2;
  const share = LEFT_SHARES[alignment];
  return lines.map(({ text, endsWord }, index) => ({
    text,
    endsWord,
    x:
      share === 0
        ? box.x
        : box.x +
          (box.width - style.measurer.measure(text) * style.fontSize) * share,
    baseline: firstBaseline + index * height,
  }));
}
