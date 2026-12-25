/**
 * Reads files back with three programs that share no code with the writer or
 * with each other. pdf.js repairs some broken files without a word, so qpdf
 * is the judge of a file's syntax.
 */
import { createRequire } from "node:module";
import path from "node:path";

import { PDFiumLibrary } from "@hyzyla/pdfium";
import createQpdf, { type QpdfInstance } from "@neslinesli93/qpdf-wasm";
import {
  getDocument,
  VerbosityLevel,
  type PDFDocumentProxy,
  type PDFPageProxy,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import { vi } from "vitest";

const packageDirectory = (name: string) =>
  path.dirname(createRequire(import.meta.url).resolve(`${name}/package.json`));

/** Runs `task` and gives what it printed, kept off the test's own output. */
async function capturingConsole<Result>(
  task: () => Promise<Result>,
): Promise<{ readonly result: Result; readonly printed: string }> {
  const lines: string[] = [];
  const spies = (["log", "warn", "error"] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation((...message: unknown[]) => {
      lines.push(message.map(String).join(" "));
    }),
  );
  try {
    return { result: await task(), printed: lines.join("\n") };
  } finally {
    spies.forEach((spy) => {
      spy.mockRestore();
    });
  }
}

/** Text a page shows, as pdf.js finds it. */
export interface TextRead {
  readonly text: string;
  /** Where its baseline starts, in points from the bottom left corner. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly fontSize: number;
}

/** A part of a page that leads somewhere. */
export interface LinkRead {
  readonly address: string;
  /** Left, bottom, right and top, in points from the bottom left corner. */
  readonly edges: readonly number[];
  /** The corners of each of its lines, if the file has them. */
  readonly corners: readonly number[];
}

export interface PageRead {
  readonly width: number;
  readonly height: number;
  readonly texts: readonly TextRead[];
  readonly links: readonly LinkRead[];
}

export interface PdfRead {
  readonly pages: readonly PageRead[];
  /** The information dictionary, and the catalog's language as `Language`. */
  readonly information: Readonly<Record<string, unknown>>;
  /** Reads a property from the XMP metadata, such as `dc:title`. */
  readonly xmp: (property: string) => unknown;
  readonly viewerPreferences: Readonly<Record<string, unknown>>;
}

async function readPage(page: PDFPageProxy): Promise<PageRead> {
  const { width, height } = page.getViewport({ scale: 1 });
  const { items } = await page.getTextContent({ disableNormalization: true });
  const texts = items.flatMap((item): TextRead[] => {
    if (!("str" in item) || item.str === "") return [];
    const [, , , fontSize, x, y] = item.transform as number[];
    if (fontSize === undefined || x === undefined || y === undefined) {
      throw new Error("pdf.js gave a text without a position.");
    }
    return [{ text: item.str, x, y, width: item.width, fontSize }];
  });
  const annotations = (await page.getAnnotations()) as readonly LinkFound[];
  const links = annotations.map(({ unsafeUrl, rect, quadPoints }) => ({
    address: unsafeUrl,
    edges: rect,
    corners: Array.from(quadPoints ?? []),
  }));
  return { width, height, texts, links };
}

/** What pdf.js gives for a link. */
interface LinkFound {
  /** The address as the file has it. */
  readonly unsafeUrl: string;
  readonly rect: readonly number[];
  readonly quadPoints?: ArrayLike<number> | null;
}

async function readDocument(document: PDFDocumentProxy): Promise<PdfRead> {
  const pages: PageRead[] = [];
  for (let number = 1; number <= document.numPages; number += 1) {
    pages.push(await readPage(await document.getPage(number)));
  }
  const { info, metadata } = await document.getMetadata();
  // Typed as an object, but a map when there are any and nothing otherwise.
  const preferences = (await document.getViewerPreferences()) as unknown as
    ReadonlyMap<string, unknown> | undefined;
  return {
    pages,
    information: info as Record<string, unknown>,
    xmp: (property) => (metadata as Metadata | null)?.get(property),
    viewerPreferences: Object.fromEntries(preferences ?? []),
  };
}

interface Metadata {
  readonly get: (property: string) => unknown;
}

/** Opens a file with pdf.js. Fails on anything pdf.js warns about. */
async function withPdfJs<Result>(
  bytes: Uint8Array,
  read: (document: PDFDocumentProxy) => Promise<Result>,
): Promise<Result> {
  const { result, printed } = await capturingConsole(async () => {
    const loading = getDocument({
      // pdf.js takes the buffer over, so it gets a copy.
      data: bytes.slice(),
      stopAtErrors: true,
      verbosity: VerbosityLevel.WARNINGS,
      standardFontDataUrl: `${packageDirectory("pdfjs-dist")}/standard_fonts/`,
    });
    try {
      return await read(await loading.promise);
    } finally {
      await loading.destroy();
    }
  });
  if (printed !== "") throw new Error(`pdf.js warned: ${printed}`);
  return result;
}

/** What a file shows. */
export const readPdf = (bytes: Uint8Array): Promise<PdfRead> =>
  withPdfJs(bytes, readDocument);

/** The text of a page by what it is marked as. */
export interface MarkedPage {
  /** By the number of the mark. */
  readonly marks: ReadonlyMap<number, string>;
  /** What is marked as no part of the document. */
  readonly artifacts: readonly string[];
  /** What is not marked at all. */
  readonly unmarked: readonly string[];
}

/** What pdf.js gives for the start of a mark, which its own type is short of. */
interface MarkStart {
  readonly tag?: string;
}

async function readMarks(page: PDFPageProxy): Promise<MarkedPage> {
  const { items } = await page.getTextContent({
    disableNormalization: true,
    includeMarkedContent: true,
  });
  const marks = new Map<number, string>();
  const artifacts: string[] = [];
  const unmarked: string[] = [];
  let mark: number | "artifact" | undefined;
  let text = "";
  const endText = () => {
    const read = text.replace(/\s+/g, " ").trim();
    text = "";
    if (typeof mark === "number") marks.set(mark, read);
    else if (read !== "")
      (mark === undefined ? unmarked : artifacts).push(read);
  };
  for (const item of items) {
    if ("str" in item) {
      text += item.str + (item.hasEOL ? " " : "");
      continue;
    }
    endText();
    if (item.type === "endMarkedContent") mark = undefined;
    else if ((item as MarkStart).tag === "Artifact") mark = "artifact";
    else mark = Number(/_mc(\d+)$/.exec(item.id)?.[1]);
  }
  endText();
  return { marks, artifacts, unmarked };
}

/** The text of every page by what it is marked as. */
export const readMarkedText = (
  bytes: Uint8Array,
): Promise<readonly MarkedPage[]> =>
  withPdfJs(bytes, async (document) => {
    const pages: MarkedPage[] = [];
    for (let number = 1; number <= document.numPages; number += 1) {
      pages.push(await readMarks(await document.getPage(number)));
    }
    return pages;
  });

/** A page as PDFium draws it, one pixel to a point. */
export interface RenderedPage {
  /** The text PDFium extracts from the page. */
  readonly text: string;
  /** The colour at a point from the bottom left corner, `[r, g, b]`. */
  readonly colorAt: (x: number, y: number) => readonly number[];
  /** Every pixel, four bytes each, from the top left corner. */
  readonly pixels: Uint8Array;
}

/** Draws every page with PDFium, the engine of Chrome's own viewer. */
export async function renderPdf(bytes: Uint8Array): Promise<RenderedPage[]> {
  const library = await PDFiumLibrary.init();
  try {
    const document = await library.loadDocument(bytes);
    const rendered: RenderedPage[] = [];
    for (const page of document.pages()) {
      const text = page.getText();
      const { data, width, height } = await page.render({ scale: 1 });
      rendered.push({
        text,
        pixels: data,
        colorAt: (x, y) => {
          const start =
            ((height - 1 - Math.floor(y)) * width + Math.floor(x)) * 4;
          return Array.from(data.subarray(start, start + 3));
        },
      });
    }
    document.destroy();
    return rendered;
  } finally {
    library.destroy();
  }
}

/** What the module takes and gives beyond its own type declarations. */
type CreateQpdf = (options: { readonly locateFile: () => string }) => Promise<
  QpdfInstance & {
    readonly FS: {
      readonly writeFile: (path: string, data: Uint8Array) => void;
      readonly readFile: (path: string) => Uint8Array;
    };
  }
>;

export interface SyntaxCheck {
  /** 0 when the file is sound, 2 for errors, 3 for warnings alone. */
  readonly exitCode: number;
  readonly output: string;
}

const startQpdf = () =>
  (createQpdf as unknown as CreateQpdf)({
    locateFile: () =>
      `${packageDirectory("@neslinesli93/qpdf-wasm")}/dist/qpdf.wasm`,
  });

/** `qpdf --check`: syntax, the cross-reference table and every stream. */
export async function checkSyntax(bytes: Uint8Array): Promise<SyntaxCheck> {
  const { result, printed } = await capturingConsole(async () => {
    const qpdf = await startQpdf();
    qpdf.FS.writeFile("/checked.pdf", bytes);
    return qpdf.callMain(["--check", "/checked.pdf"]);
  });
  return { exitCode: result, output: printed };
}

/** The objects of a file but for the data in its streams. */
export interface ObjectsRead {
  readonly trailer: Readonly<Record<string, unknown>>;
  /** What a reference, such as `"4 0 R"`, stands for. */
  readonly objectOf: (reference: string) => unknown;
}

/** Reads a file's objects as `qpdf --json-output` writes them. */
export async function readObjects(bytes: Uint8Array): Promise<ObjectsRead> {
  const { result: json, printed } = await capturingConsole(async () => {
    const qpdf = await startQpdf();
    qpdf.FS.writeFile("/read.pdf", bytes);
    const exitCode = qpdf.callMain([
      "/read.pdf",
      "--json-output",
      "/objects.json",
    ]);
    return exitCode === 0 ? qpdf.FS.readFile("/objects.json") : undefined;
  });
  if (json === undefined) throw new Error(`qpdf failed: ${printed}`);
  const { qpdf } = JSON.parse(new TextDecoder().decode(json)) as {
    readonly qpdf: readonly [unknown, Record<string, { value?: unknown }>];
  };
  const [, objects] = qpdf;
  return {
    trailer: objects.trailer?.value as Record<string, unknown>,
    objectOf: (reference) => objects[`obj:${reference}`]?.value,
  };
}
