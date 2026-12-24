import type { ExportColumn } from "@gridkitjs/core";
import { describe, expect, test } from "vitest";

import { PLAIN } from "../layout/testing";
import { readColumns } from "./columnOptions";
import type { FontStyle } from "./fontLoader";
import { createLook } from "./look";
import { type PdfStyles, readStyles } from "./styles";
import type { Typeface } from "./typefaces";

const COLUMNS: readonly ExportColumn[] = (["left", "right"] as const).map(
  (alignment, index) => ({
    id: `c${String(index)}`,
    header: "",
    type: "string",
    alignment,
    width: 100,
  }),
);

/** A look, and the faces that were loaded for it. */
async function lookOf(
  styles: PdfStyles = {},
  mayChange = false,
  settings = readColumns(),
) {
  const loaded: string[] = [];
  const typefaceFor = ({ bold, italic }: FontStyle) => {
    const names = [bold ? "bold" : "", italic ? "italic" : ""];
    loaded.push(names.join(" ").trim() || "regular");
    const { measurer, ascent, descent } = PLAIN;
    return Promise.resolve({ measurer, ascent, descent } as Typeface);
  };
  const look = await createLook(
    { sheet: readStyles(styles), columns: COLUMNS, settings, mayChange },
    typefaceFor,
  );
  return { look, loaded: loaded.toSorted() };
}

const RED = [1, 0, 0];
const GREEN = [0, 1, 0];
const BLUE = [0, 0, 1];

describe("a cell's style", () => {
  test("is that of its row over that of every cell, field by field", async () => {
    const { look } = await lookOf({
      cell: { color: "#f00", fontSize: 12, background: "#0f0" },
      header: { color: "#00f" },
      data: { fontSize: undefined, italic: true },
    });

    // The row of names has a background and bold text of its own.
    expect(look.cells("header", false)[0]).toMatchObject({
      color: BLUE,
      fontSize: 12,
      bold: true,
    });
    expect(look.cells("header", false)[0]?.background).not.toEqual(GREEN);
    expect(look.cells("data", false)[0]).toMatchObject({
      color: RED,
      fontSize: 12,
      background: GREEN,
      bold: false,
      italic: true,
    });
  });

  test("is its column's over that of every cell and under its row's", async () => {
    const settings = readColumns({
      c1: { style: { color: "#0f0", align: "center", background: "#f00" } },
    });
    const styles: PdfStyles = {
      cell: { color: "#f00", align: "left" },
      header: { color: "#00f" },
      stripe: "#00f",
    };
    const { look } = await lookOf(styles, false, settings);

    const [first, second] = look.cells("data", false);
    expect(first).toMatchObject({ color: RED, alignment: "left" });
    expect(second).toMatchObject({
      color: GREEN,
      alignment: "center",
      background: RED,
    });
    expect(look.cells("data", true)[1]?.background).toEqual(BLUE);
    expect(look.cells("header", false)[1]?.color).toEqual(BLUE);
    // A group's label is in no column.
    expect(look.label.color).toEqual(RED);
  });

  test("has a stripe under the style of rows of data", async () => {
    const stripe = "#0f0";
    const cell = { background: "#f00", color: "#00f" } as const;
    const { look } = await lookOf({ stripe, cell });
    const over = await lookOf({ stripe, data: { background: "#00f" } });

    expect(look.cells("data", false)[0]?.background).toEqual(RED);
    expect(look.cells("data", true)[0]).toMatchObject({
      background: GREEN,
      color: BLUE,
    });
    expect(over.look.cells("data", true)[0]?.background).toEqual(BLUE);
  });

  test("is aligned as the grid's column is, unless a style says so", async () => {
    const alignmentsIn = async (styles?: PdfStyles) =>
      (await lookOf(styles)).look
        .cells("total", false)
        .map(({ alignment }) => alignment);

    expect(await alignmentsIn()).toEqual(["left", "right"]);
    expect(await alignmentsIn({ total: { align: "center" } })).toEqual([
      "center",
      "center",
    ]);
  });

  test("can be changed, and stays as it was where it is not", async () => {
    const { look } = await lookOf({ cell: { color: "#f00" } }, true);
    const style = look.label;
    const changed = look.change(style, { italic: true, align: "right" });

    expect(changed).toMatchObject({ color: RED, bold: true, italic: true });
    expect(changed.alignment).toBe("right");
    expect(style).toMatchObject({ italic: false, alignment: "left" });
  });
});

describe("the fonts", () => {
  test("are those the styles ask for", async () => {
    expect((await lookOf()).loaded).toEqual(["bold", "regular"]);
    const italic = { subtitle: { italic: true } };
    expect((await lookOf(italic)).loaded).toEqual([
      "bold",
      "italic",
      "regular",
    ]);
  });

  test("are all of them when cells may ask for any", async () => {
    expect((await lookOf({}, true)).loaded).toEqual([
      "bold",
      "bold italic",
      "italic",
      "regular",
    ]);
  });
});
