import { describe, expect, test } from "vitest";

import type { PdfWriterOptions } from "../src/index";
import { tableOf, write } from "./support/exports";
import { NOTO_SANS } from "./support/fontFiles";
import { JPEG } from "./support/imageFiles";
import { checkSyntax, readObjects, readPdf } from "./support/readPdf";
import { elementsOf, readAloud, readStructure } from "./support/readStructure";

const HOME = "https://example.com/";

/** An export with `text` in every place an app or its data can put one. */
function writeEverywhere(text: string, options: PdfWriterOptions = {}) {
  const table = tableOf([[text, "link", "image"]]);
  return write(
    {
      ...table,
      columns: table.columns.map((column) => ({
        ...column,
        header: text,
        width: 300,
      })),
    },
    {
      page: { size: "A3" },
      title: text,
      subtitle: text,
      pageHeader: { left: text },
      pageFooter: { left: text },
      metadata: { author: text, subject: text, keywords: [text] },
      cellContent: ({ column, rowKind }) => {
        if (rowKind !== "data" || column.id === "c0") return undefined;
        return column.id === "c1"
          ? { kind: "link", href: HOME, text }
          : { kind: "image", source: JPEG, height: 10, alt: text };
      },
      ...options,
    },
  );
}

/** What each of those places reads as. */
async function readEverywhere(bytes: Uint8Array) {
  expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
  const { root, artifacts } = await readStructure(bytes);
  const { information, xmp } = await readPdf(bytes);
  const cells = elementsOf(root, "TD");
  return {
    onPage: [
      ...["H1", "P", "TH"].flatMap((type) =>
        elementsOf(root, type).map(readAloud),
      ),
      ...cells.slice(0, 2).map(readAloud),
      ...artifacts.flat(),
    ],
    alt: elementsOf(root, "Figure").map(({ alt }) => alt),
    links: elementsOf(root, "Link").flatMap(({ links }) => links),
    information: ["Title", "Author", "Subject", "Keywords"].map(
      (name) => information[name],
    ),
    xmp: ["dc:title", "dc:creator", "dc:description", "dc:subject"].map(
      (name) => [xmp(name)].flat().join(),
    ),
  };
}

/** All of them, when each reads as `text`. */
const everywhere = (text: string) => ({
  // A title, a subtitle, three names, two cells and two bands.
  onPage: Array(9).fill(text),
  alt: [text],
  links: [HOME],
  information: Array(4).fill(text),
  xmp: Array(4).fill(text),
});

const FONTS: readonly [string, PdfWriterOptions][] = [
  ["a built-in font", {}],
  ["a supplied font", { fonts: { regular: NOTO_SANS } }],
];

describe.each(FONTS)("in %s", (_, options) => {
  test.each([
    ["brackets", ")) a (( b ) c ("],
    ["backslashes", "\\ a\\) \\\\ \\n \\101 \\"],
    ["the end of a text", ") Tj ET Q (x"],
    [
      "the end of an object",
      "> >> endstream endobj 1 0 obj <</Type /Catalog>>",
    ],
    ["the end of a file", "startxref 0 %%EOF trailer <<"],
    ["an action", ">> /OpenAction <</S /JavaScript /JS (app.alert(1))>>"],
    ["markup", "]]> </rdf:li> <!-- &amp; <?xpacket end='w'?> \"&#0;"],
    ["numbers and names of codes", "#28 <FEFF0041> 0 0 Td"],
  ])("%s are text like any other", async (_name, text) => {
    const bytes = await writeEverywhere(text, options);

    expect(await readEverywhere(bytes)).toEqual(everywhere(text));
    const { trailer, objectOf } = await readObjects(bytes);
    const catalog = objectOf(String(trailer["/Root"]));
    expect(catalog).not.toHaveProperty("/OpenAction");
  });

  test("control characters and direction marks draw nothing", async () => {
    const text = "a\0b\x07c\x1b[31m\x7fd\x9fe\u202ef\ufeffg";
    const bytes = await writeEverywhere(text, options);

    expect((await readEverywhere(bytes)).onPage).toEqual(
      everywhere("abc[31mdefg").onPage,
    );
  });
});

describe("half a character", () => {
  const LONE = "a\ud800b\udfffc";

  test.each([
    ["a question mark in a built-in font", {}, "a?b?c"],
    [
      "a box in a supplied one",
      { fonts: { regular: NOTO_SANS } },
      "a\ufffdb\ufffdc",
    ],
  ])("is %s", async (_, options, drawn) => {
    const bytes = await writeEverywhere(LONE, options);

    const { onPage, alt, information, xmp } = await readEverywhere(bytes);
    expect(onPage).toEqual(everywhere(drawn).onPage);
    const others = everywhere("a\ufffdb\ufffdc");
    expect({ alt, information, xmp }).toEqual({
      alt: others.alt,
      information: others.information,
      xmp: others.xmp,
    });
  });
});
