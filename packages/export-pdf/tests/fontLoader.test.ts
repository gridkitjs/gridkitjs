import { createServer, type Server } from "node:http";
import type { AddressInfo, Socket } from "node:net";

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  createFontLoader,
  type FontStyle,
  type PdfFonts,
} from "../src/writer/fontLoader";
import { DEJAVU_SANS, NOTO_SANS, NOTO_SANS_BOLD } from "./support/fontFiles";

const REGULAR: FontStyle = { bold: false, italic: false };
const BOLD: FontStyle = { bold: true, italic: false };
const ITALIC: FontStyle = { bold: false, italic: true };
const BOLD_ITALIC: FontStyle = { bold: true, italic: true };

/** Never aborts. */
const SIGNAL = new AbortController().signal;

/** The requests a server got, and what it answers with next, if it does. */
let requests: string[];
let answer: { status: number; body: Uint8Array | string } | undefined;
let server: Server;
let address: string;

beforeEach(async () => {
  requests = [];
  answer = { status: 200, body: NOTO_SANS };
  server = createServer((request, response) => {
    requests.push(request.url ?? "");
    if (answer === undefined) return;
    response.writeHead(answer.status, { connection: "close" });
    response.end(answer.body);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address() as AddressInfo;
  address = `http://127.0.0.1:${String(port)}/fonts/Test.ttf`;
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

async function nameOf(fonts: PdfFonts, style: FontStyle) {
  const { font, imitate } = await createFontLoader(fonts).load(style, SIGNAL);
  return { name: font.metrics.name, imitate };
}

describe("sources", () => {
  const padded = new Uint8Array(4 + NOTO_SANS.length);
  padded.set(NOTO_SANS, 4);

  test("an address is fetched once, for exports at once and later", async () => {
    const loader = createFontLoader({
      regular: address,
      bold: new URL(address),
    });

    const [first, second] = await Promise.all([
      loader.load(REGULAR, SIGNAL),
      loader.load(REGULAR, SIGNAL),
    ]);
    const later = await loader.load(REGULAR, SIGNAL);
    const bold = await loader.load(BOLD, SIGNAL);

    expect(requests).toEqual(["/fonts/Test.ttf"]);
    expect(second.font).toBe(first.font);
    expect(later.font).toBe(first.font);
    expect(bold.font).toBe(first.font);
  });

  test("a function is called once", async () => {
    const regular = vi.fn(() => Promise.resolve(NOTO_SANS));
    const loader = createFontLoader({ regular });
    expect(regular).not.toHaveBeenCalled();

    await loader.load(REGULAR, SIGNAL);
    await loader.load(REGULAR, SIGNAL);

    expect(regular).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["bytes", NOTO_SANS],
    ["part of a larger buffer", padded.subarray(4)],
    ["a buffer", NOTO_SANS.slice().buffer],
    ["a function that is not async", () => NOTO_SANS],
  ])("takes %s", async (_, regular) => {
    expect(await nameOf({ regular }, REGULAR)).toMatchObject({
      name: "NotoSans-Regular",
    });
  });
});

describe("a failed load", () => {
  test("names the address and the answer, and is tried again", async () => {
    const loader = createFontLoader({ regular: address });
    answer = { status: 404, body: "" };

    await expect(loader.load(REGULAR, SIGNAL)).rejects.toMatchObject({
      name: "PdfExportError",
      code: "font-load",
      message: `The font "${address}" (fonts.regular) could not be loaded: 404 Not Found.`,
    });

    answer = { status: 200, body: NOTO_SANS };
    await expect(loader.load(REGULAR, SIGNAL)).resolves.toBeDefined();
    expect(requests).toHaveLength(2);
  });

  test("a web page in a font's place names the address", async () => {
    answer = { status: 200, body: "<!doctype html><title>Orders</title>" };

    await expect(
      createFontLoader({ regular: address }).load(REGULAR, SIGNAL),
    ).rejects.toMatchObject({
      code: "font-unsupported",
      message: expect.stringContaining(
        `"${address}" (fonts.regular) is not a TrueType`,
      ) as string,
    });
  });

  test("a relative address on a server says what to pass instead", async () => {
    await expect(
      createFontLoader({ regular: NOTO_SANS, bold: "/fonts/X.ttf" }).load(
        BOLD,
        SIGNAL,
      ),
    ).rejects.toMatchObject({
      code: "font-load",
      message: expect.stringMatching(
        /^The font "\/fonts\/X\.ttf" \(fonts\.bold\) could not be loaded: .+\. On a server, pass .+ fonts: \{ bold: \(\) => readFile\(/,
      ) as string,
    });
  });

  test("a function's own error is the cause", async () => {
    const cause = new Error("no such file.");

    await expect(
      createFontLoader({ regular: () => Promise.reject(cause) }).load(
        REGULAR,
        SIGNAL,
      ),
    ).rejects.toMatchObject({
      code: "font-load",
      message: "The font in fonts.regular could not be loaded: no such file.",
      cause,
    });
  });
});

describe("a cancelled load", () => {
  const reason = new Error("The user left.");
  const until = (event: string) =>
    new Promise((resolve) => server.once(event, resolve));

  test("ends the request, and the next export starts another", async () => {
    answer = undefined;
    const loader = createFontLoader({ regular: address });
    const controller = new AbortController();
    const requested = until("request");
    const ended = until("connection").then(
      (socket) =>
        new Promise((resolve) => (socket as Socket).once("close", resolve)),
    );
    const load = loader.load(REGULAR, controller.signal);
    await requested;
    controller.abort(reason);

    await expect(load).rejects.toBe(reason);
    answer = { status: 200, body: NOTO_SANS };
    await expect(loader.load(REGULAR, SIGNAL)).resolves.toBeDefined();
    await ended;
    expect(requests).toHaveLength(2);
  });

  test("goes on for another export that waits for the font", async () => {
    const { promise, resolve } = Promise.withResolvers<Uint8Array>();
    const regular = vi.fn(() => promise);
    const loader = createFontLoader({ regular });
    const controller = new AbortController();
    const cancelled = loader.load(REGULAR, controller.signal);
    const other = loader.load(REGULAR, SIGNAL);
    controller.abort(reason);

    await expect(cancelled).rejects.toBe(reason);
    resolve(NOTO_SANS);
    const { font } = await other;
    expect((await loader.load(REGULAR, SIGNAL)).font).toBe(font);
    expect(regular).toHaveBeenCalledTimes(1);
  });
});

describe("faces", () => {
  const regular = NOTO_SANS;
  const bold = NOTO_SANS_BOLD;
  const other = DEJAVU_SANS;

  test("a missing one is imitated with the nearest there is", async () => {
    expect(await nameOf({ regular }, BOLD_ITALIC)).toEqual({
      name: "NotoSans-Regular",
      imitate: BOLD_ITALIC,
    });
    expect(await nameOf({ regular, bold }, BOLD_ITALIC)).toEqual({
      name: "NotoSans-Bold",
      imitate: ITALIC,
    });
    expect(await nameOf({ regular, italic: other }, BOLD_ITALIC)).toEqual({
      name: "DejaVuSans",
      imitate: BOLD,
    });
    expect(await nameOf({ regular, bold }, ITALIC)).toEqual({
      name: "NotoSans-Regular",
      imitate: ITALIC,
    });
  });

  test("one there is, is drawn as it is", async () => {
    const fonts = { regular, bold, italic: other, boldItalic: other };

    expect(await nameOf(fonts, REGULAR)).toMatchObject({ imitate: REGULAR });
    expect(await nameOf(fonts, BOLD)).toEqual({
      name: "NotoSans-Bold",
      imitate: REGULAR,
    });
    expect(await nameOf(fonts, BOLD_ITALIC)).toEqual({
      name: "DejaVuSans",
      imitate: REGULAR,
    });
  });

  test("a font loads only when a style needs it", async () => {
    const loader = createFontLoader({ regular, bold: address });

    await loader.load(REGULAR, SIGNAL);
    expect(requests).toEqual([]);
    await loader.load(BOLD, SIGNAL);
    expect(requests).toHaveLength(1);
  });
});
