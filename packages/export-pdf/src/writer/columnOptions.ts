import type { ExportColumn } from "@gridkitjs/core";

import { unknownColumnError } from "../errors";
import type { ColumnSpec, ColumnWidth } from "../layout/columnWidths";
import {
  type PdfLength,
  pointsOf,
  readLength,
  type ReadOption,
  refuse,
} from "./optionValues";
import { type PdfCellStyle, readStyle, type StyleChoices } from "./styles";

/** How one column is laid out. */
export interface PdfColumnOptions {
  /**
   * A length, a share of the page's width such as `"20%"`, `"auto"` for the
   * width of its longest line, or `"fill"` for the room the others leave. By
   * default the column is as wide as in the grid, and wider when there is room.
   */
  readonly width?: PdfLength | `${number}%` | "auto" | "fill" | undefined;
  /** The least it is, when a table that is too wide is made narrower. */
  readonly minWidth?: PdfLength | undefined;
  /**
   * Whether its text goes on in more lines when it is too long for one. With
   * `false` the column is made wide enough for it. Defaults to `true` for a
   * column of text, and `false` for numbers, dates and other types.
   */
  readonly wrap?: boolean | undefined;
  /**
   * The most lines a row of data has in the column. Text beyond them is left
   * out, and the last one ends in "…". No limit by default, and nothing else
   * ever leaves text out. Names, group headers and totals have no limit.
   */
  readonly maxLines?: number | undefined;
  /**
   * Whether the column is on every page when the table is split across pages.
   * Defaults to `true` for the first column, unless any column sets it.
   */
  readonly repeat?: boolean | undefined;
  /** How its cells look, over `styles.cell` and under a row's own style. */
  readonly style?: PdfCellStyle | undefined;
}

/** `PdfColumnOptions` once read. */
export interface ColumnChoices {
  readonly width?: ColumnWidth | undefined;
  readonly minWidth?: number | undefined;
  readonly wrap?: boolean | undefined;
  readonly maxLines?: number | undefined;
  readonly repeat?: boolean | undefined;
  readonly style?: StyleChoices | undefined;
}

/** By column id. */
export type ColumnSettings = ReadonlyMap<string, ColumnChoices>;

/** A grid's pixels are 96 to the inch. */
const POINTS_PER_PIXEL = 0.75;

const readWidth: ReadOption<
  NonNullable<PdfColumnOptions["width"]>,
  ColumnWidth
> = (width, option) => {
  if (width === "auto" || width === "fill") return { kind: width };
  const [, percent] = /^([\d.]+)%$/.exec(String(width)) ?? [];
  const share = Number(percent) / 100;
  if (share > 0 && share <= 1) return { kind: "share", share };
  const points = pointsOf(width as PdfLength);
  return points > 0
    ? { kind: "fixed", points }
    : refuse(
        width,
        option,
        "which is not a width. " +
          'Use a length above 0, such as 80 or "3cm", a share of the page up to "100%", "auto" or "fill".',
      );
};

const readMaxLines: ReadOption<number> = (lines, option) =>
  Number.isInteger(lines) && lines > 0
    ? lines
    : refuse(lines, option, "and has to be a whole number from 1.");

/** Reads a value that may be missing. */
function optional<Given, Value>(
  given: Given | undefined,
  read: ReadOption<Given, Value>,
  option: string,
): Value | undefined {
  return given === undefined ? undefined : read(given, option);
}

export function readColumns(
  columns: Readonly<Record<string, PdfColumnOptions>> = {},
): ColumnSettings {
  return new Map(
    Object.entries(columns).map(([id, options]) => {
      const { width, minWidth, wrap, maxLines, repeat, style } = options;
      const name = (field: string) => `columns["${id}"].${field}`;
      return [
        id,
        {
          width: optional(width, readWidth, name("width")),
          minWidth: optional(minWidth, readLength, name("minWidth")),
          wrap,
          maxLines: optional(maxLines, readMaxLines, name("maxLines")),
          repeat,
          style: style && readStyle(style, (field) => name(`style.${field}`)),
        },
      ];
    }),
  );
}

/**
 * Refuses settings for a column the grid does not have. `known` is missing
 * when it cannot be told, for a table that was not made by a grid.
 */
export function checkColumnIds(
  settings: ColumnSettings,
  known: readonly string[] | undefined,
): void {
  if (known === undefined) return;
  for (const id of settings.keys()) {
    if (!known.includes(id)) throw unknownColumnError(id, known);
  }
}

/**
 * How wide a column is to be. Text wraps, and so its column can be as narrow
 * as its words. A number, a date or a yes or no is only read right on one line.
 */
export function columnSpec(
  { type, width: pixels }: ExportColumn,
  { width, minWidth = 0, wrap = type === "string", repeat }: ColumnChoices = {},
): ColumnSpec {
  return {
    width: width ?? { kind: "grid", points: pixels * POINTS_PER_PIXEL },
    minWidth,
    keepsLines: !wrap,
    repeats: repeat,
  };
}
