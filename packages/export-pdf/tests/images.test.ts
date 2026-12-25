import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import type { ExportTable } from "@gridkitjs/core";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import type { PdfImage, PdfWriterOptions } from "../src/index";
import { cellsOf, CONTEXT, tableOf, textsOf, write } from "./support/exports";
import {
  GRAY,
  GRAY_ALPHA,
  exifOf,
  JPEG,
  makePng,
  PALETTE,
  type PngChoices,
  RGB,
  RGBA,
  withNotes,
} from "./support/imageFiles";
import {
  checkSyntax,
  readPdf,
  type RenderedPage,
  renderPdf,
} from "./support/readPdf";

const TOP = 841.89 - 36;

const imageOf = (
  source: PdfImage["source"],
  rest: Partial<PdfImage> = {},
): PdfImage => ({ kind: "image", source, height: 100, alt: "", ...rest });

/** Nothing on the page but the cells, the first at the top left margin. */
const BARE: PdfWriterOptions = {
  styles: { borders: "none", cellPadding: 0 },
  pageFooter: false,
};

const oneCell = tableOf([["text"]], { header: false });

const drawImage = (image: PdfImage, options: PdfWriterOptions = {}) =>
  write(oneCell, { ...BARE, cellContent: () => image, ...options });

/** How often a file has something in its own syntax. */
const countOf = (bytes: Uint8Array, syntax: string) =>
  Buffer.from(bytes).toString("latin1").split(syntax).length - 1;

/** The colours of an image's pixels, each drawn 20 points wide and high. */
async function pixelsOf(png: PngChoices, options?: PdfWriterOptions) {
  const { width, height } = png;
  const image = imageOf(makePng(png), { height: height * 20 });
  const bytes = await drawImage(image, options);
  expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
  await readPdf(bytes);
  const [page] = await renderPdf(bytes);
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      page?.colorAt(36 + x * 20 + 10, TOP - y * 20 - 10),
    ),
  );
}

const byte = (sample: number, bits: number) =>
  Math.round((sample / (2 ** bits - 1)) * 255);

/** Colours that differ by no more than rounding does. */
function expectColors(
  found: Awaited<ReturnType<typeof pixelsOf>>,
  expected: (x: number, y: number) => readonly number[],
) {
  found.forEach((row, y) => {
    row.forEach((color, x) => {
      const wanted = expected(x, y);
      const off = wanted.map((channel, index) =>
        Math.abs(channel - (color?.[index] ?? NaN)),
      );
      expect(
        Math.max(...off),
        `pixel ${String(x)}, ${String(y)} is ${String(color)}, not ${String(wanted)}`,
      ).toBeLessThanOrEqual(2);
    });
  });
}

describe("a PNG", () => {
  // Ten rows go through each filter twice.
  const size = { width: 6, height: 10 };

  test.each([1, 2, 4, 8, 16])("of %i-bit grays", async (bits) => {
    const gray = (x: number, y: number) => (x * 7 + y * 3) % 2 ** bits;
    const pixel = (x: number, y: number) =>
      bits > 4 ? Math.round(gray(x, y) * (2 ** bits / 80)) : gray(x, y);
    const png = { ...size, type: GRAY, bits };
    const found = await pixelsOf({ ...png, pixel: (x, y) => [pixel(x, y)] });

    expectColors(found, (x, y) => {
      const level = byte(pixel(x, y), bits);
      return [level, level, level];
    });
  });

  test.each([8, 16])("of %i-bit colors", async (bits) => {
    const most = 2 ** bits - 1;
    const pixel = (x: number, y: number) => [
      Math.round((x / 5) * most),
      Math.round((y / 9) * most),
      (x + y) % 2 === 0 ? most : 0,
    ];

    expectColors(await pixelsOf({ ...size, type: RGB, bits, pixel }), (x, y) =>
      pixel(x, y).map((sample) => byte(sample, bits)),
    );
  });

  test.each([1, 2, 4, 8])("of a palette in %i bits", async (bits) => {
    const colors = Array.from({ length: Math.min(16, 2 ** bits) }, (_, n) => [
      (n * 53) % 256,
      (n * 101) % 256,
      255 - n * 16,
    ]);
    const place = (x: number, y: number) => (x + y * 5) % colors.length;
    const png = { ...size, type: PALETTE, bits, palette: colors.flat() };
    const pixel = (x: number, y: number) => [place(x, y)];

    expectColors(
      await pixelsOf({ ...png, pixel }),
      (x, y) => colors[place(x, y)] ?? [],
    );
    // The first color half seen, the second not at all, the others opaque.
    const transparency = [128, 0];
    expectColors(await pixelsOf({ ...png, pixel, transparency }), (x, y) => {
      const alpha = (transparency[place(x, y)] ?? 255) / 255;
      const color = colors[place(x, y)] ?? [];
      return color.map((channel) => channel * alpha + 255 * (1 - alpha));
    });
  });

  test.each([
    [GRAY_ALPHA, 8],
    [GRAY_ALPHA, 16],
    [RGBA, 8],
    [RGBA, 16],
  ])("of type %i with %i-bit opacity", async (type, bits) => {
    const most = 2 ** bits - 1;
    const color = (x: number, y: number) =>
      type === RGBA ? [x / 5, y / 9, 0.5] : [x / 5];
    const alpha = (x: number, y: number) => ((x * 3 + y) % 5) / 4;
    const found = await pixelsOf({
      ...{ ...size, type, bits },
      pixel: (x, y) =>
        [...color(x, y), alpha(x, y)].map((part) => Math.round(part * most)),
    });

    expectColors(found, (x, y) => {
      const [red = 0, green = red, blue = red] = color(x, y);
      const seen = alpha(x, y);
      return [red, green, blue].map((part) => (part * seen + (1 - seen)) * 255);
    });
  });

  test("of colors, one of which is transparent", async () => {
    const pixel = (x: number) => (x === 2 ? [200, 0, 0] : [0, 0, 200]);
    const found = await pixelsOf({
      ...{ ...size, type: RGB, pixel },
      transparency: [0, 200, 0, 0, 0, 0],
    });
    expectColors(found, (x) => (x === 2 ? [255, 255, 255] : [0, 0, 200]));

    const grays = await pixelsOf({
      ...{ ...size, type: GRAY, bits: 4 },
      pixel: (x) => [x],
      transparency: [0, 3],
    });
    expectColors(grays, (x) => {
      const level = x === 3 ? 255 : x * 17;
      return [level, level, level];
    });
  });

  test("lets its cell's background through", async () => {
    const found = await pixelsOf(
      { ...size, type: RGBA, pixel: (x) => [255, 0, 0, x < 3 ? 255 : 0] },
      { ...BARE, cellStyle: () => ({ background: "#00ff00" }) },
    );
    expectColors(found, (x) => (x < 3 ? [255, 0, 0] : [0, 255, 0]));
  });
});

describe("a JPEG", () => {
  test("is drawn, its file as it is", async () => {
    const bytes = await drawImage(imageOf(JPEG));
    const [page] = await renderPdf(bytes);

    expect(await checkSyntax(bytes)).toMatchObject({ exitCode: 0 });
    await readPdf(bytes);
    // 200 points wide, as it is 100 high.
    expect(page && colorsIn(page, 200)).toEqual([
      "red",
      "green",
      "blue",
      "black",
    ]);
    expect(page?.colorAt(240, TOP - 50)).toEqual([255, 255, 255]);
    expect(Buffer.from(bytes).includes(Buffer.from(JPEG))).toBe(true);
  });

  /** The colors at the four corners of an image, 100 points high. */
  const colorsIn = ({ colorAt }: RenderedPage, width: number) =>
    [
      [0.25, 25],
      [0.75, 25],
      [0.25, 75],
      [0.75, 75],
    ].map(([across = 0, down = 0]) => {
      const color = colorAt(36 + across * width, TOP - down);
      const brightest = color.findIndex((channel) => channel > 200);
      return ["black", "red", "green", "blue"][brightest + 1];
    });

  // A camera held on its side stores the picture as its sensor has it.
  test.each([
    [1, 200, "red green blue black"],
    [2, 200, "green red black blue"],
    [3, 200, "black blue green red"],
    [4, 200, "blue black red green"],
    [5, 50, "red blue green black"],
    [6, 50, "blue red black green"],
    [7, 50, "black green blue red"],
    [8, 50, "green black red blue"],
  ])(
    "is turned as its orientation %i says, %i points wide",
    async (orientation, width, colors) => {
      const photo = withNotes(JPEG, exifOf(orientation));
      const bytes = await drawImage(imageOf(photo));
      const [page] = await renderPdf(bytes);

      expect(page && colorsIn(page, width).join(" ")).toBe(colors);
      expect(page?.colorAt(36 + width + 5, TOP - 50)).toEqual([255, 255, 255]);
    },
  );
});

describe("an image's place", () => {
  /** An opaque black image, by its pixels. */
  const black = (width: number, height: number) =>
    makePng({ width, height, type: GRAY, pixel: () => [0] });

  /** Left, bottom, right and top of what is black, in whole points. */
  async function edgesOf(image: PdfImage, options: PdfWriterOptions = {}) {
    const bytes = await drawImage(image, options);
    const pages = await renderPdf(bytes);
    const { pages: read } = await readPdf(bytes);
    return pages.map(({ colorAt }, index) => {
      const { width = 0, height = 0 } = read[index] ?? {};
      const columns: number[] = [];
      const rows: number[] = [];
      for (let y = 2; y < height; y += 4) {
        for (let x = 2; x < width; x += 4) {
          if ((colorAt(x, y)[0] ?? 255) > 128) continue;
          columns.push(x);
          rows.push(y);
        }
      }
      return [
        Math.min(...columns),
        Math.min(...rows),
        Math.max(...columns),
        Math.max(...rows),
      ].map(Math.round);
    });
  }

  const around = (found: readonly number[] = [], wanted: readonly number[]) => {
    expect(found).toHaveLength(4);
    found.forEach((edge, index) => {
      expect(Math.abs(edge - (wanted[index] ?? NaN))).toBeLessThanOrEqual(4);
    });
  };

  test("keeps its shape in its height, and in its width", async () => {
    const wide = black(40, 10);
    const [tall] = await edgesOf(imageOf(wide, { height: 60 }));
    around(tall, [36, TOP - 60, 36 + 240, TOP]);

    const narrow = imageOf(wide, { height: 60, width: "100pt" });
    const [fitted] = await edgesOf(narrow);
    // 100 points wide is 25 high, at the top of the 60 its row has.
    around(fitted, [36, TOP - 25, 136, TOP]);
  });

  test("is where its cell's text would be", async () => {
    const [found] = await edgesOf(
      imageOf(black(10, 10), { height: 60, width: 40 }),
      {
        ...BARE,
        cellStyle: () => ({ align: "right", verticalAlign: "bottom" }),
      },
    );
    const right = 595.28 - 36;
    around(found, [right - 40, TOP - 60, right, TOP - 20]);
  });

  test("is no wider than its cell", async () => {
    const [found] = await edgesOf(imageOf(black(40, 10), { height: 60 }), {
      ...BARE,
      columns: { c0: { width: 80 } },
    });
    around(found, [36, TOP - 20, 116, TOP]);
  });

  test("is made smaller to fit a page rather than cut", async () => {
    const options = { ...BARE, page: { size: { width: 300, height: 200 } } };
    const pages = await edgesOf(
      imageOf(black(10, 20), { height: 5000 }),
      options,
    );
    expect(pages).toHaveLength(1);
    around(pages[0], [36, 36, 36 + 64, 164]);
  });
});

describe("the same image", () => {
  const table = tableOf(
    Array.from({ length: 1000 }, (_, row) => [String(row), "photo"]),
  );
  const withSource = (sourceOf: () => PdfImage["source"]) =>
    write(table, {
      cellContent: ({ column, rowKind }) =>
        column.id === "c1" && rowKind === "data"
          ? imageOf(sourceOf(), { height: 12 })
          : undefined,
    });
  const imagesIn = (bytes: Uint8Array) => countOf(bytes, "/Subtype /Image");

  test("in a thousand rows is in the file once", async () => {
    let calls = 0;
    const source = () => {
      calls += 1;
      return JPEG;
    };
    const byFunction = await withSource(() => source);
    expect(imagesIn(byFunction)).toBe(1);
    expect(calls).toBe(1);

    expect(imagesIn(await withSource(() => JPEG))).toBe(1);
    const address = `data:image/jpeg;base64,${Buffer.from(JPEG).toString("base64")}`;
    const mixed = await withSource(() => address);
    expect(imagesIn(mixed)).toBe(1);
    expect(imagesIn(await withSource(() => new URL(address)))).toBe(1);
    expect(await checkSyntax(mixed)).toMatchObject({ exitCode: 0 });
  });
});

describe("images from a server", () => {
  let server: Server;
  let address: string;
  let open: number;
  let mostOpen: number;
  let requested: string[];
  let closed: number;
  /** How long a request waits for its answer. */
  let delayOf: (path: string) => number | undefined;

  beforeEach(async () => {
    [open, mostOpen, closed, requested] = [0, 0, 0, []];
    delayOf = () => 1;
    server = createServer((request, response) => {
      const path = request.url ?? "";
      requested.push(path);
      open += 1;
      mostOpen = Math.max(mostOpen, open);
      response.on("close", () => {
        open -= 1;
        closed += 1;
      });
      const delay = delayOf(path);
      if (delay === undefined) return;
      setTimeout(() => {
        response.writeHead(path.startsWith("/none") ? 404 : 200, {
          connection: "close",
        });
        response.end(JPEG);
      }, delay);
    });
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });
    const { port } = server.address() as AddressInfo;
    address = `http://127.0.0.1:${String(port)}`;
  });

  afterEach(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  const table = tableOf(Array.from({ length: 40 }, () => ["x"]));
  const options = (path = "/"): PdfWriterOptions => ({
    metadata: { creationDate: new Date(0) },
    cellContent: ({ rowId }) =>
      rowId === undefined
        ? undefined
        : imageOf(`${address}${path}${rowId}`, { height: 60 }),
  });

  test("load a few at a time, and make the same file in any order", async () => {
    delayOf = (path) =>
      (path.length * 7919 + (path.at(-1) ?? "").charCodeAt(0)) % 9;
    const first = await write(table, options());
    expect(requested).toHaveLength(40);
    expect(mostOpen).toBeGreaterThan(1);
    expect(mostOpen).toBeLessThanOrEqual(6);

    delayOf = () => 1;
    expect(Buffer.from(await write(table, options())).equals(first)).toBe(true);
  });

  test("reject the export when one is missing, naming its cell", async () => {
    await expect(write(table, options("/none/"))).rejects.toMatchObject({
      code: "image-load",
      message: `The image "${address}/none/r0" (column "c0", row "r0") could not be loaded: 404 Not Found.`,
    });
  });

  test("stop loading when the export is cancelled", async () => {
    const reason = new Error("The user left.");
    const controller = new AbortController();
    delayOf = () => undefined;
    const writing = write(table, options(), {
      ...CONTEXT,
      options: { signal: controller.signal },
    });
    const waiting = expect(writing).rejects.toBe(reason);
    while (requested.length < 6) await new Promise((r) => setTimeout(r, 5));
    controller.abort(reason);

    await waiting;
    while (closed < 6) await new Promise((r) => setTimeout(r, 5));
    expect(requested).toHaveLength(6);
  });
});

describe("an image that cannot be drawn", () => {
  test("names its cell when it does not load", async () => {
    const cause = new Error("No such photo.");
    const source = () => Promise.reject(cause);
    await expect(drawImage(imageOf(source))).rejects.toMatchObject({
      code: "image-load",
      message:
        'The image in column "c0", row "r0" could not be loaded: No such photo.',
      cause,
    });
    await expect(drawImage(imageOf("/photos/1.png"))).rejects.toThrow(
      "On a server, pass the image's bytes or a function that reads them.",
    );
  });

  test("names its cell when it has no source", async () => {
    for (const source of [null, undefined, ""]) {
      await expect(
        drawImage(imageOf(source as unknown as string)),
      ).rejects.toMatchObject({
        code: "image-load",
        message:
          'The image in column "c0", row "r0" has no source. Return undefined where there is no image.',
      });
    }
  });

  test("is refused with a size that is none", async () => {
    await expect(drawImage(imageOf(JPEG, { height: 0 }))).rejects.toThrow(
      'pdfWriter: the height of the image in column "c0", row "r0" is 0, and has to be a number above 0.',
    );
    const width = "wide" as unknown as number;
    await expect(drawImage(imageOf(JPEG, { width }))).rejects.toThrow(
      'the width of the image in column "c0", row "r0" is "wide", which is not a length.',
    );
  });

  test("is refused in the header of a group", async () => {
    const table: ExportTable = tableOf([], {
      columnCount: 1,
      rows: [
        {
          ...{ kind: "group", level: 0, groupId: "west", label: "West" },
          ...{ count: 1, cells: cellsOf([""]) },
        },
      ],
    });
    await expect(
      write(table, { cellContent: () => imageOf(JPEG) }),
    ).rejects.toThrow(
      'cellContent returned an image for column "c0", row "West", which is the header of a group',
    );
  });
});

test("an image takes the place of its cell's text alone", async () => {
  const bytes = await write(tableOf([["first", "second"]]), {
    cellContent: ({ column }) =>
      column.id === "c0" ? imageOf(JPEG) : undefined,
  });
  const texts = textsOf((await readPdf(bytes)).pages);

  expect(texts).not.toContain("first");
  expect(texts).toContain("second");
});
