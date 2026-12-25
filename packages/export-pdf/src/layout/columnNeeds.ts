import type { ImageBox } from "./image";
import type { TableRow } from "./tableRows";
import type { TextStyle } from "./text";
import { visitAll, type Work } from "./work";

/** What a column's texts and images take, in points and without padding. */
export interface ColumnNeeds {
  /** For each text to stay on its line. */
  readonly line: number;
  /** For no word to be cut, as far as it was asked for. */
  readonly word: number;
  /** The largest font size in it, which has room for any one character. */
  readonly character: number;
}

export interface TableNeeds {
  readonly columns: readonly ColumnNeeds[];
  /** The smallest font size in the table, `Infinity` without any text. */
  readonly smallestFont: number;
}

/** How far a group's label moves to the right for each level it is nested. */
export const LEVEL_INDENT = 12;

/**
 * Measures the texts of every column, and its images, which count as a word
 * as wide as they are asked to be, or as they are high. `keepsLines` says
 * which columns are made as wide as their lines, whose words then need no
 * measuring.
 */
export function* measureColumns(
  rows: readonly TableRow[],
  keepsLines: readonly boolean[],
): Work<TableNeeds> {
  const columns = keepsLines.map(() => ({ line: 0, word: 0, character: 0 }));
  let smallestFont = Infinity;

  const see = (
    column: number,
    text: string,
    { fontSize }: TextStyle,
  ): (typeof columns)[number] | undefined => {
    const needs = columns[column];
    if (text === "" || needs === undefined) return undefined;
    needs.character = Math.max(needs.character, fontSize);
    smallestFont = Math.min(smallestFont, fontSize);
    return needs;
  };

  /** An image can be made smaller, but not than a character of its cell. */
  const seeImage = (
    column: number,
    { width, height }: ImageBox,
    { fontSize }: TextStyle,
  ) => {
    const needs = columns[column];
    if (needs === undefined) return;
    const wanted = width ?? height;
    needs.line = Math.max(needs.line, wanted);
    needs.word = Math.max(needs.word, wanted);
    needs.character = Math.max(needs.character, fontSize);
  };

  yield* visitAll(rows, ({ cells, label }) => {
    cells.forEach(({ text, style, image }, column) => {
      if (image !== undefined) seeImage(column, image, style);
      const needs = see(column, text, style);
      if (needs === undefined) return;
      const line = style.measurer.widestLine(text) * style.fontSize;
      needs.line = Math.max(needs.line, line);
      if (keepsLines[column] !== true && line > needs.word) {
        const word = style.measurer.widestWord(text) * style.fontSize;
        needs.word = Math.max(needs.word, word);
      }
    });

    // A label reaches over the empty cells after it. With none, its words
    // have only the first column's room.
    const first = label?.cells[0];
    if (label === undefined || first === undefined) return;
    const { text, style } = first;
    const needs = see(0, text, style);
    if (needs !== undefined && cells[1]?.text !== "") {
      const word = style.measurer.widestWord(text) * style.fontSize;
      needs.word = Math.max(needs.word, word + label.level * LEVEL_INDENT);
    }
  });
  return { columns, smallestFont };
}
