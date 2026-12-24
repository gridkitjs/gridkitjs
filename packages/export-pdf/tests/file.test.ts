import { inflateSync } from "node:zlib";

import { expect, test } from "vitest";

import { createPdfFile } from "../src/document/file";
import { pdfDictionary, pdfNumber } from "../src/document/objects";
import { createSlicer, createStopper } from "../src/platform";

/** The data of the stream object at `offset`, inflated if it is compressed. */
function streamAt(file: Buffer, offset: number): Buffer {
  const start = file.indexOf("stream\n", offset) + "stream\n".length;
  const dictionary = file.toString("latin1", offset, start);
  const length = Number(/\/Length (\d+)/.exec(dictionary)?.[1]);
  const data = file.subarray(start, start + length);
  return dictionary.includes("/FlateDecode") ? inflateSync(data) : data;
}

test("every cross-reference entry leads to its object", async () => {
  const slicer = createSlicer(createStopper().signal);
  const file = createPdfFile(slicer);
  const objects = Array.from({ length: 450 }, () => file.allocate());
  for (const [index, id] of objects.entries()) {
    file.add(id, pdfDictionary({ Index: pdfNumber(index) }));
    if (index % 100 === 0) {
      await file.addStream(file.allocate(), Buffer.from("é".repeat(index)));
      await file.flush();
    }
  }
  const written = Buffer.from(
    await file.finish({ catalog: 1, information: 1 }),
  );
  slicer.close();

  const startXref = /startxref\n(\d+)\n%%EOF\n$/.exec(
    written.toString("latin1"),
  );
  const table = streamAt(written, Number(startXref?.[1]));
  const entries = Array.from({ length: table.length / 7 }, (_, id) => ({
    id,
    type: table.readUInt8(id * 7),
    position: table.readUInt32BE(id * 7 + 1),
    index: table.readUInt16BE(id * 7 + 5),
  }));

  expect(entries[0]).toEqual({ id: 0, type: 0, position: 0, index: 0xffff });
  const inFile = entries.filter(({ type }) => type === 1);
  // The 5 streams added, 3 object streams of at most 200, and the table.
  expect(inFile).toHaveLength(5 + 3 + 1);
  for (const { id, position } of inFile) {
    const header = `${String(id)} 0 obj\n`;
    expect(written.toString("latin1", position, position + header.length)).toBe(
      header,
    );
  }

  const inStreams = entries.filter(({ type }) => type === 2);
  expect(inStreams.map(({ id }) => id)).toEqual(objects);
  for (const { id, position, index } of inStreams) {
    const container = entries[position]?.position ?? Number.NaN;
    const data = streamAt(written, container).toString("latin1");
    const first = Number(
      /\/First (\d+)/.exec(written.toString("latin1", container))?.[1],
    );
    const header = data.slice(0, first).trim().split(" ").map(Number);
    const offset = header[index * 2 + 1] ?? Number.NaN;
    expect(header[index * 2]).toBe(id);
    expect(data.slice(first + offset).split("\n")[0]).toBe(
      `<</Index ${String(objects.indexOf(id))}>>`,
    );
  }
});
