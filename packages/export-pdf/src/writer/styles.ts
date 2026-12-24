import type { ColumnAlignment } from "@gridkitjs/core";

import type { RgbColor } from "../document/content";
import { invalidOptionError } from "../errors";
import type { CellPadding } from "../layout/rowLayout";
import type { RowKind } from "../layout/tableRows";
import type { VerticalAlignment } from "../layout/text";
import {
  type PdfColor,
  type PdfLength,
  readChoice,
  readColor,
  readLength,
  type ReadOption,
  readPositive,
} from "./optionValues";

/** How a text looks. A field left out is as it would be without the style. */
export interface PdfTextStyle {
  readonly color?: PdfColor | undefined;
  readonly bold?: boolean | undefined;
  readonly italic?: boolean | undefined;
  /** In points. */
  readonly fontSize?: number | undefined;
}

/** How a cell looks. A field left out is as it would be without the style. */
export interface PdfCellStyle extends PdfTextStyle {
  readonly background?: PdfColor | undefined;
  readonly align?: ColumnAlignment | undefined;
  /** Where the text is in a row that is higher than it, `"top"` by default. */
  readonly verticalAlign?: VerticalAlignment | undefined;
}

/**
 * How the parts of the document look. A cell takes its style from `cell`,
 * then its column's `style`, then `stripe`, then the style of its kind of row,
 * then what `cellStyle` returns, each over the ones before it, field by field.
 */
export interface PdfStyles {
  /** Every cell. 9 points, black and at the top by default. */
  readonly cell?: PdfCellStyle | undefined;
  /** The row of column names. Bold on a pale fill by default. */
  readonly header?: PdfCellStyle | undefined;
  /** The rows of data. */
  readonly data?: PdfCellStyle | undefined;
  /** The headers of groups. Bold on a pale fill by default. */
  readonly group?: PdfCellStyle | undefined;
  /** The summaries of groups in rows of their own. Bold by default. */
  readonly groupSummary?: PdfCellStyle | undefined;
  /** The grand total. Bold on a pale fill by default. */
  readonly total?: PdfCellStyle | undefined;
  /** A background for every second row of data. None by default. */
  readonly stripe?: PdfColor | undefined;
  /**
   * The lines of the table: `"rows"`, the default, for one under each row,
   * `"all"` for one around each cell, or `"none"`.
   */
  readonly borders?: "rows" | "all" | "none" | undefined;
  readonly borderColor?: PdfColor | undefined;
  /**
   * The space around each cell's text: one length for every side, or `x` for
   * the left and right and `y` for the top and bottom. 5 and 3 points by
   * default.
   */
  readonly cellPadding?:
    | PdfLength
    | {
        readonly x?: PdfLength | undefined;
        readonly y?: PdfLength | undefined;
      }
    | undefined;
  /** From one line of text to the next, by the font size. 1.3 by default. */
  readonly lineHeight?: number | undefined;
  /** The title on the first page. 14 points and bold by default. */
  readonly title?: PdfTextStyle | undefined;
  /** The subtitle and the timestamp. 10 points and gray by default. */
  readonly subtitle?: PdfTextStyle | undefined;
  /** 8 points and gray by default. */
  readonly pageHeader?: PdfTextStyle | undefined;
  /** 8 points and gray by default. */
  readonly pageFooter?: PdfTextStyle | undefined;
}

/** What a style sets, its colours read. A field it does not set is missing. */
export interface StyleChoices {
  readonly color?: RgbColor;
  readonly background?: RgbColor;
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly fontSize?: number;
  readonly align?: ColumnAlignment;
  readonly verticalAlign?: VerticalAlignment;
}

type StyledPart =
  RowKind | "cell" | "title" | "subtitle" | "pageHeader" | "pageFooter";

/** `PdfStyles` with its defaults, ready to be used. */
export interface StyleSheet {
  readonly parts: Readonly<Record<StyledPart, StyleChoices>>;
  /** What `stripe` sets, nothing without one. */
  readonly stripe: StyleChoices;
  readonly borders: NonNullable<PdfStyles["borders"]>;
  readonly borderColor: RgbColor;
  readonly padding: CellPadding;
  readonly lineHeight: number;
}

const FIELDS: {
  readonly [Field in keyof StyleChoices]-?: ReadOption<
    NonNullable<PdfCellStyle[Field]>,
    StyleChoices[Field]
  >;
} = {
  color: readColor,
  background: readColor,
  bold: readChoice(true, false),
  italic: readChoice(true, false),
  fontSize: readPositive,
  align: readChoice("left", "center", "right"),
  verticalAlign: readChoice("top", "middle", "bottom"),
};

const PALE = readColor("#eef1f5", "");
const PALER = readColor("#f6f7f9", "");
const GRAY = readColor("#666666", "");

const DEFAULTS: StyleSheet["parts"] = {
  cell: {},
  header: { bold: true, background: PALE },
  data: {},
  group: { bold: true, background: PALER },
  groupSummary: { bold: true },
  total: { bold: true, background: PALE },
  title: { bold: true, fontSize: 14 },
  subtitle: { fontSize: 10, color: GRAY },
  pageHeader: { fontSize: 8, color: GRAY },
  pageFooter: { fontSize: 8, color: GRAY },
};

/**
 * Checks a style. TypeScript lets a function return an object with fields its
 * type does not have, so a misspelt one is refused here. `nameOf` gives what
 * messages call a field.
 */
export function readStyle(
  style: PdfCellStyle,
  nameOf: (field: string) => string,
): StyleChoices {
  const choices: Record<string, unknown> = {};
  for (const [field, given] of Object.entries(style)) {
    if (given === undefined) continue;
    const read = (
      FIELDS as Partial<Record<string, ReadOption<unknown, unknown>>>
    )[field];
    if (read === undefined) {
      throw invalidOptionError(
        `${nameOf(field)} is not something a style has. ` +
          `It has ${Object.keys(FIELDS).join(", ")}.`,
      );
    }
    choices[field] = read(given, nameOf(field));
  }
  return choices;
}

function readPadding(padding: PdfStyles["cellPadding"]): CellPadding {
  const option = "styles.cellPadding";
  if (typeof padding !== "object") {
    return padding === undefined
      ? { x: 5, y: 3 }
      : { x: readLength(padding, option), y: readLength(padding, option) };
  }
  return {
    x: readLength(padding.x ?? 5, `${option}.x`),
    y: readLength(padding.y ?? 3, `${option}.y`),
  };
}

export function readStyles(styles: PdfStyles = {}): StyleSheet {
  const { stripe, borders, borderColor, cellPadding, lineHeight } = styles;
  const part = (name: StyledPart): StyleChoices => ({
    ...DEFAULTS[name],
    ...readStyle(styles[name] ?? {}, (field) => `styles.${name}.${field}`),
  });
  return {
    parts: {
      cell: part("cell"),
      header: part("header"),
      data: part("data"),
      group: part("group"),
      groupSummary: part("groupSummary"),
      total: part("total"),
      title: part("title"),
      subtitle: part("subtitle"),
      pageHeader: part("pageHeader"),
      pageFooter: part("pageFooter"),
    },
    stripe:
      stripe === undefined
        ? {}
        : { background: readColor(stripe, "styles.stripe") },
    borders: readChoice(
      "rows",
      "all",
      "none",
    )(borders ?? "rows", "styles.borders"),
    borderColor: readColor(borderColor ?? "#d5d9e0", "styles.borderColor"),
    padding: readPadding(cellPadding),
    lineHeight: readPositive(lineHeight ?? 1.3, "styles.lineHeight"),
  };
}
