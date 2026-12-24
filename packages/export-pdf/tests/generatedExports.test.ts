import type { ExportCell, ExportRow, ExportTable } from "@gridkitjs/core";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type {
  PdfCellContent,
  PdfCellStyle,
  PdfWriterOptions,
} from "../src/index";
import { type Choices, createChoices } from "../src/layout/testing";
import { tableOf, write } from "./support/exports";
import { DEJAVU_SANS, NOTO_SANS, NOTO_SANS_BOLD } from "./support/fontFiles";
import { JPEG } from "./support/imageFiles";
import { checkSyntax, readPdf, renderPdf } from "./support/readPdf";
import {
  type ElementRead,
  elementsOf,
  readAloud,
  readStructure,
} from "./support/readStructure";

/** A test's name has its seed, and the same seed makes the same export. */
const SEEDS = Array.from({ length: 40 }, (_, seed) => seed);

/** What the built-in fonts have, PDF's own delimiters among it. */
const LATIN = [
  ...Array.from("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"),
  ...Array.from("0123456789()()\\\\<>[]{}/%#&\"'.,:;-+=€ßéÑø½©"),
  "e\u0301",
  "\u00a0",
  "\u00ad",
  "\u200b",
  "\t",
  "\0",
  "\x1b",
  "\u202e",
];

/** What takes a supplied font, whether or not that font has it. */
const ANY = [
  ...LATIN,
  ...Array.from(
    "ЃЌЉЊЏѓќљњџабвгдѐѝΆΈάέήΐčćđžšżęőű₺₽−…漢字かなカチャ、。「」한국",
  ),
  "😀",
  "\u{1df1e}",
  "a\u030b\u0323",
  "\ud800",
  "\uffff",
];

/** Ends the text, the string or the object it is in, if anything does. */
const HOSTILE = [
  ") Tj ET Q",
  "endstream endobj",
  "\\",
  "\\)",
  "<</S /URI>>",
  "]]>",
  "%%EOF",
];

function makeText(
  { below, chance }: Choices,
  alphabet: readonly string[],
  words: number,
): string {
  if (chance(10)) return "";
  return Array.from({ length: 1 + below(words) }, () => {
    if (chance(3)) return HOSTILE[below(HOSTILE.length)] ?? "";
    const length = 1 + below(chance(3) ? 60 : 9);
    return Array.from(
      { length },
      () => alphabet[below(alphabet.length)] ?? "",
    ).join("");
  }).join(chance(10) ? "\r\n" : " ");
}

const SAFE: readonly string[] = [
  "https://example.com/a?b=(c)",
  "mailto:ana@example.com",
];
const UNSAFE: readonly string[] = [
  "javascript:alert(1)",
  "data:text/html,x",
  "/orders",
];

interface Generated {
  readonly table: ExportTable;
  readonly options: PdfWriterOptions;
  /** By row and column, for some of the rows of data. */
  readonly contents: ReadonlyMap<string, PdfCellContent>;
}

const keyOf = (row: number, column: number | string) =>
  `${String(row)}/${String(column)}`;

function makeExport(seed: number): Generated {
  const choices = createChoices(seed);
  const { below, chance, oneOf } = choices;
  const hasFont = chance(70);
  const alphabet = hasFont ? ANY : LATIN;
  const text = (words: number) => makeText(choices, alphabet, words);
  const columnCount = 1 + below(chance(20) ? 16 : 6);
  const cells = (words: number, filled = 100): readonly ExportCell[] =>
    Array.from({ length: columnCount }, () => {
      const own = chance(filled) ? text(words) : "";
      return { value: own, text: own };
    });

  const hasGroups = chance(40);
  const contents = new Map<string, PdfCellContent>();
  const rows = Array.from({ length: below(40) }, (_, index): ExportRow => {
    const id = String(index);
    if (hasGroups && chance(15)) {
      const own = { level: below(4), groupId: id, count: 1 };
      return { kind: "group", ...own, label: text(4), cells: cells(2, 20) };
    }
    if (hasGroups && chance(10)) {
      return { kind: "groupSummary", level: below(3), cells: cells(2, 40) };
    }
    for (let column = 0; column < columnCount; column += 1) {
      if (!chance(6)) continue;
      const image = { source: JPEG, height: 10 + below(200), alt: text(3) };
      const href = oneOf([...SAFE, ...UNSAFE] as [string, ...string[]]);
      contents.set(
        keyOf(index, `c${String(column)}`),
        chance(30) ? { kind: "image", ...image } : { kind: "link", href },
      );
    }
    return { kind: "data", rowId: id, cells: cells(chance(3) ? 300 : 6) };
  });
  const table = tableOf([], {
    columnCount,
    header: chance(85),
    rows,
    footer: chance(40) ? { kind: "total", cells: cells(2, 50) } : null,
  });

  const style = (): PdfCellStyle => ({
    fontSize: chance(30) ? 5 + below(14) : undefined,
    bold: chance(30) ? chance(50) : undefined,
    italic: chance(20),
    align: oneOf(["left", "center", "right", undefined]),
    verticalAlign: oneOf(["top", "middle", "bottom", undefined]),
    background: chance(20) ? "#eef" : undefined,
  });
  return {
    table: {
      ...table,
      columns: table.columns.map((column) => ({
        ...column,
        header: text(3),
        width: 30 + below(250),
      })),
    },
    contents,
    options: {
      page: {
        size: oneOf(["A4", "A5", "Letter", { width: 400, height: 300 }]),
        orientation: oneOf(["portrait", "landscape", undefined]),
        margin: oneOf([undefined, 20, { top: "2cm" }]),
        fitToWidth: oneOf([true, false, "auto"]),
      },
      fonts: hasFont
        ? oneOf([
            { regular: NOTO_SANS, bold: NOTO_SANS_BOLD },
            { regular: NOTO_SANS },
            { regular: DEJAVU_SANS },
          ])
        : undefined,
      title: text(8),
      subtitle: text(8),
      pageHeader: { left: text(3), right: text(3) },
      metadata: { author: text(3), keywords: [text(1), text(2)] },
      columns: Object.fromEntries(
        table.columns.map(({ id }, column) => [
          id,
          {
            width: oneOf([undefined, undefined, "auto", "fill", "15%", 80]),
            wrap: chance(10) ? false : undefined,
            maxLines: chance(10) ? 1 + below(4) : undefined,
            repeat: column === 0 ? oneOf([undefined, false]) : undefined,
            style: style(),
          },
        ]),
      ),
      styles: {
        data: style(),
        header: style(),
        group: style(),
        stripe: chance(30) ? "#f5f5f5" : undefined,
        borders: oneOf(["rows", "all", "none"]),
      },
      cellStyle: ({ rowIndex }) =>
        rowIndex % 7 === 0 ? { bold: true, color: "#a00" } : undefined,
      cellContent: ({ rowIndex, rowKind, column }) =>
        rowKind === "data"
          ? contents.get(keyOf(rowIndex, column.id))
          : undefined,
    },
  };
}

/**
 * What a text shows, for one an app gave and one that was read alike. Spaces
 * are left out, as a line that ends takes the place of some, and so are
 * hyphens, as a soft one is drawn at the end of a line alone.
 */
const shown = (text: string) =>
  text
    .normalize("NFC")
    .toWellFormed()
    .replaceAll("\uffff", "\ufffd")
    .replace(/[\s\p{Cc}\p{Default_Ignorable_Code_Point}-]/gu, "");

const shownBy = (element: ElementRead) => shown(readAloud(element));

/** What the cells of a row have to show, one after another. */
function expectedRow(row: ExportRow, index: number, generated: Generated) {
  const { contents, options, table } = generated;
  if (row.kind === "group") {
    return shown(row.label + row.cells.map(({ text }) => text).join(""));
  }
  return row.cells.map(({ text }, column) => {
    const id = table.columns[column]?.id ?? "";
    const content = row.kind === "data" && contents.get(keyOf(index, id));
    if (content && content.kind === "image") return shown(content.alt);
    const isCut =
      row.kind === "data" && options.columns?.[id]?.maxLines !== undefined;
    return isCut ? { startOf: shown(text) } : shown(text);
  });
}

/** The cells of a row, in the form `expectedRow` has them. */
function foundRow(
  element: ElementRead,
  expected: ReturnType<typeof expectedRow>,
) {
  const texts = element.children.map(shownBy);
  if (typeof expected === "string") return texts.join("");
  return texts.map((text, column) => {
    const cell = expected[column];
    if (typeof cell !== "object") return text;
    const isStart =
      text === cell.startOf ||
      (text.endsWith("…") && cell.startOf.startsWith(text.slice(0, -1)));
    return isStart ? cell : text;
  });
}

/** What each page shows, however a reader takes its texts apart. */
const textOfPages = async (bytes: Uint8Array) =>
  (await readPdf(bytes)).pages.map(({ texts }) =>
    shown(texts.map(({ text }) => text).join("")),
  );

beforeEach(() => {
  vi.spyOn(console, "warn").mockReturnValue();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("an export of anything", () => {
  test.each(SEEDS)("seed %i: opens with all of its text", async (seed) => {
    const generated = makeExport(seed);
    const { table, options, contents } = generated;
    const bytes = await write(table, options);

    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
    const { root } = await readStructure(bytes);

    const names = table.columns.map(({ header }) => shown(header));
    const expected = [
      ...(table.header ? [names] : []),
      ...table.rows.map((row, index) => expectedRow(row, index, generated)),
      ...(table.footer?.cells.length
        ? [table.footer.cells.map(({ text }) => shown(text))]
        : []),
    ];
    const rows = elementsOf(root, "TR");
    expect(rows).toHaveLength(expected.length);
    expect(
      rows.map((row, index) => foundRow(row, expected[index] ?? "")),
    ).toEqual(expected);
    expect(elementsOf(root, "H1").map(shownBy).join("")).toBe(
      shown(options.title as string),
    );

    const addresses = elementsOf(root, "Link").flatMap(({ links }) => links);
    const allowed = [...contents.values()].flatMap((content) =>
      content.kind === "link" && SAFE.includes(content.href)
        ? [content.href]
        : [],
    );
    expect(allowed).toEqual(expect.arrayContaining(addresses));
  });

  test.each(SEEDS.filter((seed) => seed % 5 === 0))(
    "seed %i: shows the same without tags, in PDFium too",
    async (seed) => {
      const { table, options } = makeExport(seed);
      const bytes = await write(table, { ...options, tagged: false });
      const tagged = await write(table, options);

      expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
      const pages = await textOfPages(bytes);
      expect(pages).toEqual(await textOfPages(tagged));
      expect(await renderPdf(bytes)).toHaveLength(pages.length);
    },
  );
});
