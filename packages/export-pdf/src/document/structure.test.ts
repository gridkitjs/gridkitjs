import { describe, expect, test } from "vitest";

import type { PdfFile } from "./file";
import type { ObjectId, PdfValue } from "./objects";
import { createStructure } from "./structure";

/** Keeps what is written, by its number. */
function fileStub() {
  const written = new Map<ObjectId, PdfValue>();
  let count = 0;
  const file: PdfFile = {
    allocate: () => (count += 1),
    add: (id, value) => written.set(id, value),
    addStream: () => Promise.resolve(),
    flush: () => Promise.resolve(),
    finish: () => Promise.resolve(new Uint8Array()),
  };
  return { file, written };
}

const PAGE = 90;
const NEXT_PAGE = 91;

describe("an element", () => {
  test("is written with the page that it is closed on", () => {
    const { file, written } = fileStub();
    const { tree, flush } = createStructure(file);
    const row = tree.add(tree.root, "TR");
    const cell = tree.add(row, "TD");
    flush();
    expect(written.size).toBe(0);

    tree.close(row);
    expect(written.size).toBe(0);
    flush();
    expect([...written.keys()].sort()).toEqual([row.id, cell.id].sort());
    expect(written.get(row.id)).toBe(
      `<</S /TR /P ${String(tree.root.id)} 0 R /K ${String(cell.id)} 0 R>>`,
    );
  });

  test("gets marks from the page it is closed on, and no later one", () => {
    const { file, written } = fileStub();
    const { tree, addMarks, flush } = createStructure(file);
    const cell = tree.add(tree.root, "TD");
    tree.close(cell);
    addMarks(PAGE, [cell]);
    flush();

    expect(written.get(cell.id)).toContain("/Pg 90 0 R /K 0");
    expect(() => addMarks(NEXT_PAGE, [cell])).toThrow("is written already");
    expect(() => tree.add(cell, "Link")).toThrow("is written already");
  });

  test("can be closed again, before and after it is written", () => {
    const { file, written } = fileStub();
    const { tree, flush } = createStructure(file);
    const cell = tree.add(tree.root, "TD");
    tree.close(cell);
    tree.close(cell);
    flush();
    tree.close(cell);
    flush();

    expect([...written.keys()]).toEqual([cell.id]);
  });

  test("names the page of a mark that is not on its first one", () => {
    const { file, written } = fileStub();
    const { tree, addMarks, finish } = createStructure(file);
    const cell = tree.add(tree.root, "TD");
    addMarks(PAGE, [cell, cell]);
    addMarks(NEXT_PAGE, [cell]);
    finish();

    expect(written.get(cell.id)).toContain(
      "/K [0 1 <</Type /MCR /Pg 91 0 R /MCID 0>>]",
    );
  });
});

describe("the parent tree", () => {
  test("is in nodes, each with the keys it has", () => {
    const { file, written } = fileStub();
    const { tree, addAnnotation, finish } = createStructure(file);
    const link = tree.add(tree.root, "Link");
    const keys = Array.from({ length: 501 }, () =>
      addAnnotation(PAGE, link, 80),
    );
    const root = written.get(finish()) ?? "";

    expect(keys.map(Number)).toEqual(keys.map((_, index) => index));
    expect(root).toContain("/ParentTreeNextKey 501");
    const nodes = [...written.values()].filter((value) =>
      value.includes("/Limits"),
    );
    expect(nodes).toEqual([
      expect.stringContaining("/Limits [0 499]"),
      `<</Limits [500 500] /Nums [500 ${String(link.id)} 0 R]>>`,
    ]);
  });
});
