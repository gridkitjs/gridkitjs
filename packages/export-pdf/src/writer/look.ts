import type { ColumnAlignment } from "@gridkitjs/core";

import type { RgbColor } from "../document/content";
import type { CellPadding } from "../layout/rowLayout";
import type { RowKind } from "../layout/tableRows";
import type { CellStyle, TextStyle } from "../layout/text";
import type { FontStyle } from "./fontLoader";
import type { Typeface } from "./typefaces";

/** How a text is set and drawn. */
export interface DrawnTextStyle extends TextStyle {
  readonly typeface: Typeface;
  readonly color: RgbColor;
}

/** How a cell is set and drawn. */
export interface DrawnCellStyle extends DrawnTextStyle, CellStyle {
  readonly background: RgbColor | undefined;
}

/** What everything in a document looks like. */
export interface Look {
  /** The same object for the same arguments, as every cell keeps its own. */
  readonly cell: (kind: RowKind, alignment: ColumnAlignment) => DrawnCellStyle;
  readonly title: DrawnTextStyle;
  readonly pageNumber: DrawnTextStyle;
  readonly padding: CellPadding;
  /** The line under each row. */
  readonly rule: { readonly width: number; readonly color: RgbColor };
}

const LINE_HEIGHT = 1.3;
const CELL_FONT_SIZE = 9;

const REGULAR: FontStyle = { bold: false, italic: false };
const BOLD: FontStyle = { bold: true, italic: false };

const BLACK: RgbColor = [0, 0, 0];

interface RowLook {
  readonly font: FontStyle;
  readonly background?: RgbColor;
}

/** A colour by its channels as a hexadecimal number, `0xrrggbb`. */
function rgb(hex: number): RgbColor {
  const channel = (shift: number) => ((hex >> shift) & 0xff) / 0xff;
  return [channel(16), channel(8), channel(0)];
}

const ROW_LOOKS: Readonly<Record<RowKind, RowLook>> = {
  header: { font: BOLD, background: rgb(0xeef1f5) },
  data: { font: REGULAR },
  group: { font: BOLD, background: rgb(0xf6f7f9) },
  groupSummary: { font: BOLD },
  total: { font: BOLD, background: rgb(0xeef1f5) },
};

const RULE = { width: 0.5, color: rgb(0xd5d9e0) };
const PAGE_NUMBER_COLOR = rgb(0x666666);

/** The default look: light rules, and a pale fill behind names and totals. */
export async function createLook(
  typefaceFor: (style: FontStyle) => Promise<Typeface>,
): Promise<Look> {
  const [regular, bold] = await Promise.all([
    typefaceFor(REGULAR),
    typefaceFor(BOLD),
  ]);

  const textStyle = (
    typeface: Typeface,
    fontSize: number,
    color: RgbColor,
  ): DrawnTextStyle => ({
    typeface,
    measurer: typeface.measurer,
    ascent: typeface.ascent,
    descent: typeface.descent,
    fontSize,
    lineHeight: LINE_HEIGHT,
    color,
  });

  const byAlignment = (kind: RowKind) => {
    const { font, background } = ROW_LOOKS[kind];
    const typeface = font.bold ? bold : regular;
    const style = (alignment: ColumnAlignment): DrawnCellStyle => ({
      ...textStyle(typeface, CELL_FONT_SIZE, BLACK),
      alignment,
      verticalAlignment: "top",
      background,
    });
    return {
      left: style("left"),
      center: style("center"),
      right: style("right"),
    };
  };
  const cells = {
    header: byAlignment("header"),
    data: byAlignment("data"),
    group: byAlignment("group"),
    groupSummary: byAlignment("groupSummary"),
    total: byAlignment("total"),
  };

  return {
    cell: (kind, alignment) => cells[kind][alignment],
    title: textStyle(bold, 14, BLACK),
    pageNumber: textStyle(regular, 8, PAGE_NUMBER_COLOR),
    padding: { x: 5, y: 3 },
    rule: RULE,
  };
}
