import { afterEach, describe, expect, test, vi } from "vitest";

import type { PdfCellContent, PdfWriterOptions } from "../src/index";
import { cellsOf, read, tableOf, textsOf, write } from "./support/exports";
import { checkSyntax, readPdf, renderPdf } from "./support/readPdf";

afterEach(() => {
  vi.restoreAllMocks();
});

const HOME = "https://example.com/";

/** Options that put `content` in the first column of every row of data. */
const withContent = (content: PdfCellContent): PdfWriterOptions => ({
  cellContent: ({ column, rowKind }) =>
    column.id === "c0" && rowKind === "data" ? content : undefined,
});

const withLink = (href: string, text?: string) =>
  withContent({ kind: "link", href, text });

describe("cellContent", () => {
  test("is asked once for each cell, after its style", async () => {
    const asked: string[] = [];
    await write(tableOf([["a", "b"], ["c"]], { columnCount: 2 }), {
      cellStyle: ({ cell }) => {
        asked.push(`style ${cell.text}`);
        return undefined;
      },
      cellContent: ({ cell }) => {
        asked.push(`content ${cell.text}`);
        return undefined;
      },
    });

    expect(asked).toEqual(
      ["a", "b", "c"].flatMap((text) => [`style ${text}`, `content ${text}`]),
    );
  });

  test("names the cell when it returns no known kind", async () => {
    const wrong = { kind: "button" } as unknown as PdfCellContent;

    await expect(
      write(tableOf([["a"]]), withContent(wrong)),
    ).rejects.toMatchObject({
      code: "invalid-option",
      message:
        'pdfWriter: the kind cellContent returned for column "c0", row "r0" is "button", and has to be "link" or "image".',
    });
  });
});

describe("a link", () => {
  test("is the cell's text or its own, over what it leads from", async () => {
    const table = tableOf([["Order 17", "b"]]);
    const own = await read(table, withLink("https://example.com/orders/17"));
    const given = await read(table, withLink(HOME, "Open"));

    expect(textsOf(own.pages)).toContain("Order 17");
    expect(textsOf(given.pages)).toContain("Open");
    expect(textsOf(given.pages)).not.toContain("Order 17");

    const [page] = own.pages;
    const text = page?.texts.find(({ text: found }) => found === "Order 17");
    const [link, ...others] = page?.links ?? [];
    expect(others).toEqual([]);
    expect(link?.address).toBe("https://example.com/orders/17");
    expect(link?.corners).toEqual([]);
    const [left = 0, bottom = 0, right = 0, top = 0] = link?.edges ?? [];
    const { x = 0, y = 0, width = 0 } = text ?? {};
    expect(left).toBeCloseTo(x, 1);
    expect(right).toBeCloseTo(x + width, 1);
    expect(bottom).toBeLessThan(y);
    expect(top).toBeGreaterThan(y + 6);
  });

  test("is one link with an area for each of its lines", async () => {
    const table = tableOf([["one two three four five six", "17"]]);
    const bytes = await write(table, {
      ...withLink(HOME),
      columns: { c0: { width: 60 } },
    });
    const { pages } = await readPdf(bytes);
    const lines = textsOf(pages).filter((text) => /^[a-z ]+$/.test(text));
    const [link, ...others] = pages[0]?.links ?? [];

    expect(lines.length).toBeGreaterThan(2);
    expect(others).toEqual([]);
    expect(link?.corners).toHaveLength(8 * lines.length);
    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
  });

  test("goes on with its row on the next page", async () => {
    const text = Array.from({ length: 40 }, () => "line").join("\n");
    const page = { size: { width: 300, height: 300 } };
    const { pages } = await read(tableOf([[text]]), {
      ...withLink(HOME),
      page,
    });

    expect(pages.length).toBeGreaterThan(1);
    expect(pages.map(({ links }) => links.length)).toEqual(pages.map(() => 1));
  });

  test("is blue and underlined, or in the color it was given", async () => {
    const colorsWith = async (options: PdfWriterOptions = {}) => {
      const bytes = await write(tableOf([["lllllllll"]]), {
        styles: { data: { fontSize: 60 } },
        ...withLink(HOME),
        ...options,
      });
      const [page] = await renderPdf(bytes);
      const [found] = (await readPdf(bytes)).pages;
      const text = found?.texts.find(({ fontSize }) => fontSize === 60);
      const { x = 0, y = 0, width = 0 } = text ?? {};
      return page?.colorAt(x + width / 2, y - 0.12 * 60);
    };

    expect(await colorsWith()).toEqual([0x0b, 0x57, 0xd0]);
    const red = { cellStyle: () => ({ color: "#f00" }) as const };
    expect(await colorsWith(red)).toEqual([255, 0, 0]);
    const black = { cellStyle: () => ({ color: "#000" }) as const };
    expect(await colorsWith(black)).toEqual([0, 0, 0]);
  });

  test("can be a group's label", async () => {
    const table = tableOf([], {
      columnCount: 2,
      rows: [
        {
          kind: "group",
          level: 0,
          groupId: "west",
          label: "West",
          count: 1,
          cells: cellsOf(["", "30"]),
        },
      ],
    });
    const { pages } = await read(table, {
      cellContent: ({ cell }) =>
        cell.text === "West" ? { kind: "link", href: HOME } : undefined,
    });

    expect(pages[0]?.links.map(({ address }) => address)).toEqual([HOME]);
  });

  test("can lead to a page, a mailbox or a telephone", async () => {
    const hrefs = [
      "http://example.com/a(b)\\c",
      "HTTPS://EXAMPLE.com/п?q=1#x",
      "mailto:ana@example.com?subject=Order 17",
      "tel:+38970123456",
    ];
    const { pages } = await read(tableOf(hrefs.map((href) => [href])), {
      cellContent: ({ cell }) => ({ kind: "link", href: cell.text, text: "x" }),
    });

    expect(pages[0]?.links.map(({ address }) => address)).toEqual([
      "http://example.com/a(b)/c",
      "https://example.com/%D0%BF?q=1#x",
      "mailto:ana@example.com?subject=Order%2017",
      "tel:+38970123456",
    ]);
  });
});

describe("a link that cannot be one", () => {
  const UNSAFE = [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    " \tjava\nscript\r:alert(1)",
    "\u0001javascript:alert(1)",
    "vbscript:x",
    "data:text/html,x",
    "file:///etc/passwd",
    "blob:https://example.com/1",
    "/orders/17",
    "orders/17",
    "//example.com/x",
    "#top",
    "",
    "https://",
    "https://exa mple.com/",
  ];

  test("prints as text, with one warning for all of them", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue();
    const table = tableOf(UNSAFE.map((_, index) => [`text ${String(index)}`]));
    const bytes = await write(table, {
      cellContent: ({ rowIndex }) => ({
        kind: "link",
        href: UNSAFE[rowIndex] ?? "",
      }),
    });
    const messages = warn.mock.calls.map(([message]) => String(message));
    warn.mockRestore();
    const { pages } = await readPdf(bytes);

    expect(pages[0]?.links).toEqual([]);
    expect(textsOf(pages)).toContain("text 0");
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain(
      'GridKit: The PDF has plain text in the place of links it cannot have: "javascript:alert(1)", "JaVaScRiPt:alert(1)"',
    );
    expect(messages[0]).toContain('first in column "c0", row "r0"');
    expect(String.fromCharCode(...bytes)).not.toMatch(/script:/i);
  });

  test("may have no address at all in the data", async () => {
    const missing = [null, undefined] as unknown as readonly string[];
    for (const href of missing) {
      const warn = vi.spyOn(console, "warn").mockReturnValue();
      const bytes = await write(tableOf([["text"]]), withLink(href));
      expect(warn).toHaveBeenCalledOnce();
      warn.mockRestore();
      const { pages } = await readPdf(bytes);
      expect(textsOf(pages)).toContain("text");
      expect(pages[0]?.links).toEqual([]);
    }
  });

  test("shows no more of a long address than tells it apart", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue();
    await write(tableOf([["a"]]), withLink(`data:${"x".repeat(5000)}`));

    expect(String(warn.mock.calls[0]?.[0]).length).toBeLessThan(500);
  });
});
