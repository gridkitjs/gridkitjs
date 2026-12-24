import { describe, expect, test } from "vitest";

import { encodeUtf8 } from "../platform";
import { createPdfFile, type PdfFile, type StreamOptions } from "./file";
import { pdfName } from "./objects";

const SLICER = {
  pause: () => Promise.resolve(),
  close: () => undefined,
};

/** The whole file as text, a character to a byte. */
async function finished(file: PdfFile, catalog: number): Promise<string> {
  const bytes = await file.finish({ catalog, information: catalog });
  return Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
}

async function writeStream(
  data: string,
  options?: StreamOptions,
): Promise<string> {
  const file = createPdfFile(SLICER);
  const id = file.allocate();
  await file.addStream(id, encodeUtf8(data), options);
  return finished(file, id);
}

describe("streams", () => {
  test("a short one is written as it is", async () => {
    expect(await writeStream("0 0 5 5 re f")).toContain(
      "1 0 obj\n<</Length 12>>\nstream\n0 0 5 5 re f\nendstream\nendobj\n",
    );
  });

  test("a longer one is compressed", async () => {
    const data = "0 0 5 5 re f\n".repeat(20);
    const written = await writeStream(data);

    expect(written).toContain("1 0 obj\n<</Filter /FlateDecode /Length ");
    expect(written).not.toContain(data);
  });

  test("stays readable when asked to", async () => {
    const data = "<x:xmpmeta/>".repeat(20);

    expect(
      await writeStream(data, {
        entries: { Type: pdfName("Metadata") },
        compress: false,
      }),
    ).toContain(`<</Type /Metadata /Length 240>>\nstream\n${data}\nendstream`);
  });
});

describe("a file that would be broken is refused", () => {
  test("when an object is written twice", async () => {
    const file = createPdfFile(SLICER);
    const id = file.allocate();
    file.add(id, pdfName("Once"));
    file.add(id, pdfName("Twice"));

    await expect(finished(file, id)).rejects.toThrow("object 1");
  });

  test("when a reserved object is never written", async () => {
    const file = createPdfFile(SLICER);
    const catalog = file.allocate();
    file.allocate();
    file.add(catalog, pdfName("Catalog"));

    await expect(finished(file, catalog)).rejects.toThrow(
      "object 2 was never written",
    );
  });
});
