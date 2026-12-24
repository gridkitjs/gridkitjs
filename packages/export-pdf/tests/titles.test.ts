import type { ExportWriteContext } from "@gridkitjs/core";
import { describe, expect, test } from "vitest";

import { pdfWriter } from "../src/index";
import { CONTEXT, read, tableOf } from "./support/exports";

const ROWS = Array.from({ length: 130 }, (_, index) => [`r${String(index)}`]);
const DATE = new Date("2026-03-04T05:06:00Z");

describe("the lines above the table", () => {
  /** The large texts of the first page, and those of all the others. */
  const largeTexts = async (
    options: Parameters<typeof pdfWriter>[0],
    context: Partial<ExportWriteContext> = {},
  ) => {
    const { pages } = await read(tableOf(ROWS), options, {
      ...CONTEXT,
      ...context,
    });
    const [first, ...others] = pages.map(({ texts }) =>
      texts.filter(({ fontSize }) => fontSize > 9).map(({ text }) => text),
    );
    return [first, others.flat()];
  };

  test("are the grid's label by default, or none", async () => {
    const label = "Orders";

    expect(await largeTexts({}, { label })).toEqual([["Orders"], []]);
    expect(await largeTexts({ title: "" }, { label })).toEqual([[], []]);
    expect(await largeTexts({ title: "March" }, { label })).toEqual([
      ["March"],
      [],
    ]);
  });

  test("can have a subtitle and a time under the title", async () => {
    const options = {
      title: "Orders",
      subtitle: ({ locale }: ExportWriteContext) => `For ${String(locale)}`,
    };
    const printed = new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(DATE);
    const lines = ["Orders", "For en-GB", printed];

    expect(await largeTexts({ ...options, timestamp: DATE })).toEqual([
      lines,
      [],
    ]);
    const metadata = { creationDate: DATE };
    expect(await largeTexts({ ...options, timestamp: true, metadata })).toEqual(
      [lines, []],
    );
  });
});

describe("the document's properties", () => {
  const informationOf = async (
    options: Parameters<typeof pdfWriter>[0],
    context: Partial<ExportWriteContext> = {},
  ) =>
    (await read(tableOf([["a"]]), options, { ...CONTEXT, ...context }))
      .information;

  test("are those of the options", async () => {
    const information = await informationOf({
      title: "Orders",
      metadata: {
        title: "Orders of March",
        author: "Ана",
        subject: "Sales",
        keywords: ["orders", "march"],
        language: "mk",
        creationDate: DATE,
      },
    });

    expect(information).toMatchObject({
      Title: "Orders of March",
      Author: "Ана",
      Subject: "Sales",
      Keywords: "orders, march",
      Language: "mk",
      CreationDate: "D:20260304050600Z",
    });
  });

  test("have the first title there is", async () => {
    const label = "Orders";
    const options = { fileName: "orders-march" };

    expect((await informationOf({}, { label, options })).Title).toBe("Orders");
    expect((await informationOf({ title: "" }, { label, options })).Title).toBe(
      "Orders",
    );
    expect((await informationOf({}, { options })).Title).toBe("orders-march");
  });
});

describe("options that cannot be used", () => {
  test.each([
    ["timestamp is Invalid Date,", { timestamp: new Date("soon") }],
    [
      "metadata.creationDate is Invalid Date,",
      { metadata: { creationDate: new Date("soon") } },
    ],
    [
      'metadata.language is "english please", which is not a language tag',
      { metadata: { language: "english please" } },
    ],
    [
      'missingGlyphs is "ignore", and has to be "warn" or "error".',
      { missingGlyphs: "ignore" as "warn" },
    ],
    [
      'unsupportedText is "warn", and has to be "error" or "replace".',
      { unsupportedText: "warn" as "error" },
    ],
  ])("throw at once: %s", (message, options) => {
    expect(() => pdfWriter(options)).toThrow(`pdfWriter: ${message}`);
  });
});
