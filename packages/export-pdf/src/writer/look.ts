import type { ExportColumn } from "@gridkitjs/core";

import type { RgbColor } from "../document/content";
import type { CellPadding } from "../layout/rowLayout";
import type { RowKind } from "../layout/tableRows";
import type { CellStyle, TextStyle } from "../layout/text";
import type { ColumnSettings } from "./columnOptions";
import type { FontStyle } from "./fontLoader";
import type { StyleChoices, StyleSheet } from "./styles";
import type { Typeface } from "./typefaces";

/** A style with every choice made. */
type FullStyle = Required<Omit<StyleChoices, "background">> &
  Pick<StyleChoices, "background">;

/** How a text is set and drawn. */
export interface DrawnTextStyle extends TextStyle {
  readonly typeface: Typeface;
  readonly color: RgbColor;
}

/** How a cell is set and drawn. */
export type DrawnCellStyle = DrawnTextStyle & CellStyle & FullStyle;

/** What everything in a document looks like. */
export interface Look {
  /**
   * The styles of a row's cells, before `cellStyle` has its say. `isStriped`
   * is for a row of data. The same objects each time, as every cell keeps one.
   */
  readonly cells: (
    kind: RowKind,
    isStriped: boolean,
  ) => readonly DrawnCellStyle[];
  /** A group's label. It belongs to no column, so it has no column's style. */
  readonly label: DrawnCellStyle;
  /** A style with some of its fields changed, as a new object. */
  readonly change: (
    style: DrawnCellStyle,
    choices: StyleChoices,
  ) => DrawnCellStyle;
  /**
   * A style as a link has it: in the color of links, unless a color was asked
   * for. The same object each time.
   */
  readonly link: (style: DrawnCellStyle) => DrawnCellStyle;
  readonly title: DrawnTextStyle;
  readonly subtitle: DrawnTextStyle;
  readonly pageHeader: DrawnTextStyle;
  readonly pageFooter: DrawnTextStyle;
  readonly padding: CellPadding;
  readonly borders: {
    readonly kind: StyleSheet["borders"];
    readonly width: number;
    readonly color: RgbColor;
  };
}

export interface LookInput {
  readonly sheet: StyleSheet;
  readonly columns: readonly ExportColumn[];
  readonly settings: ColumnSettings;
  /**
   * Whether styles are still to come from the app's `cellStyle`, which may ask
   * for any face.
   */
  readonly mayChange: boolean;
}

const BORDER_WIDTH = 0.5;

const PLAIN: FullStyle = {
  color: [0, 0, 0],
  bold: false,
  italic: false,
  fontSize: 9,
  align: "left",
  verticalAlign: "top",
};

/** `#0b57d0`. */
const LINK_COLOR: RgbColor = [0x0b / 0xff, 0x57 / 0xff, 0xd0 / 0xff];

const EVERY_FACE: readonly FontStyle[] = [true, false].flatMap((bold) =>
  [true, false].map((italic) => ({ bold, italic })),
);

const faceKey = ({ bold, italic }: FontStyle) =>
  Number(bold) * 2 + Number(italic);

/** Settles every style of a document, and loads the fonts those ask for. */
export async function createLook(
  { sheet, columns, settings, mayChange }: LookInput,
  typefaceFor: (style: FontStyle) => Promise<Typeface>,
): Promise<Look> {
  const { parts, stripe, padding, lineHeight } = sheet;

  const rowOf = (kind: RowKind, stripes: StyleChoices = {}) =>
    columns.map(({ id, alignment }): FullStyle => ({
      ...PLAIN,
      align: alignment,
      ...parts.cell,
      ...settings.get(id)?.style,
      ...stripes,
      ...parts[kind],
    }));
  const rows = {
    header: rowOf("header"),
    data: rowOf("data"),
    group: rowOf("group"),
    groupSummary: rowOf("groupSummary"),
    total: rowOf("total"),
  };
  const striped = rowOf("data", stripe);
  const label = { ...PLAIN, ...parts.cell, ...parts.group };
  const title = { ...PLAIN, ...parts.title };
  const subtitle = { ...PLAIN, ...parts.subtitle };
  const pageHeader = { ...PLAIN, ...parts.pageHeader };
  const pageFooter = { ...PLAIN, ...parts.pageFooter };

  const needed = new Map(
    [
      ...Object.values(rows).flat(),
      label,
      title,
      subtitle,
      pageHeader,
      pageFooter,
      ...(mayChange ? EVERY_FACE : []),
    ].map((style) => [faceKey(style), style]),
  );
  const typefaces = new Map(
    await Promise.all(
      Array.from(
        needed,
        async ([key, style]) => [key, await typefaceFor(style)] as const,
      ),
    ),
  );

  const drawn = (style: FullStyle): DrawnCellStyle => {
    const typeface = typefaces.get(faceKey(style));
    if (typeface === undefined)
      throw new Error("A style's font is not loaded.");
    const { measurer, ascent, descent } = typeface;
    return {
      ...style,
      typeface,
      measurer,
      ascent,
      descent,
      lineHeight,
      alignment: style.align,
      verticalAlignment: style.verticalAlign,
    };
  };
  const cells = {
    header: rows.header.map(drawn),
    data: rows.data.map(drawn),
    group: rows.group.map(drawn),
    groupSummary: rows.groupSummary.map(drawn),
    total: rows.total.map(drawn),
  };
  const stripedCells = striped.map(drawn);
  const links = new Map<DrawnCellStyle, DrawnCellStyle>();

  return {
    cells: (kind, isStriped) => (isStriped ? stripedCells : cells[kind]),
    label: drawn(label),
    change: (style, choices) => drawn({ ...style, ...choices }),
    link: (style) => {
      // Black that was asked for is another object than the default one.
      if (style.color !== PLAIN.color) return style;
      const known = links.get(style);
      if (known !== undefined) return known;
      const link = { ...style, color: LINK_COLOR };
      links.set(style, link);
      return link;
    },
    title: drawn(title),
    subtitle: drawn(subtitle),
    pageHeader: drawn(pageHeader),
    pageFooter: drawn(pageFooter),
    padding,
    borders: {
      kind: sheet.borders,
      width: BORDER_WIDTH,
      color: sheet.borderColor,
    },
  };
}
