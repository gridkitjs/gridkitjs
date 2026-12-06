import { describe, expect, it } from "vitest";
import { foldText } from "./match";
import {
  isLandingRow,
  moveActive,
  moveInTree,
  typeaheadRow,
  type NavigableRow,
  type TreeNavigableRow,
  type TypeaheadRow,
} from "./moveActive";

const option: NavigableRow = { kind: "option", disabled: false };
const disabled: NavigableRow = { kind: "option", disabled: true };
const header: NavigableRow = { kind: "header", disabled: false };
const action: NavigableRow = { kind: "action", disabled: false };

// 0 action, 1 header, 2 option, 3 disabled, 4 option, 5 header, 6 option, 7 disabled
const rows: readonly NavigableRow[] = [
  action,
  header,
  option,
  disabled,
  option,
  header,
  option,
  disabled,
];

describe("isLandingRow", () => {
  it("never lands on a header, and on a disabled option only when asked", () => {
    expect(isLandingRow(header, "focus")).toBe(false);
    expect(isLandingRow(action, "skip")).toBe(true);
    expect(isLandingRow(disabled, "skip")).toBe(false);
    expect(isLandingRow(disabled, "focus")).toBe(true);
  });
});

describe("moveActive", () => {
  it("steps over headers and disabled options by default", () => {
    expect(moveActive(rows, 0, { kind: "next" })).toBe(2);
    expect(moveActive(rows, 2, { kind: "next" })).toBe(4);
    expect(moveActive(rows, 4, { kind: "next" })).toBe(6);
    expect(moveActive(rows, 6, { kind: "previous" })).toBe(4);
    expect(moveActive(rows, 2, { kind: "previous" })).toBe(0);
  });

  it("lands on disabled options when they are reachable", () => {
    expect(moveActive(rows, 2, { kind: "next" }, "focus")).toBe(3);
    expect(moveActive(rows, 6, { kind: "last" }, "focus")).toBe(7);
  });

  it("stops at the ends instead of wrapping", () => {
    expect(moveActive(rows, 6, { kind: "next" })).toBe(6);
    expect(moveActive(rows, 0, { kind: "previous" })).toBe(0);
  });

  it("goes to the first and last landing rows", () => {
    expect(moveActive(rows, 4, { kind: "first" })).toBe(0);
    expect(moveActive(rows, 2, { kind: "last" })).toBe(6);
  });

  it("starts from nothing at the first row, or the last going back", () => {
    expect(moveActive(rows, null, { kind: "next" })).toBe(0);
    expect(moveActive(rows, null, { kind: "previous" })).toBe(6);
    expect(moveActive(rows, null, { kind: "pageDown", rows: 3 })).toBe(0);
    expect(moveActive(rows, 99, { kind: "last" })).toBe(6);
  });

  it("moves by a page, landing past a row it cannot land on", () => {
    expect(moveActive(rows, 0, { kind: "pageDown", rows: 3 })).toBe(4);
    expect(moveActive(rows, 2, { kind: "pageDown", rows: 3 })).toBe(6);
    expect(moveActive(rows, 4, { kind: "pageDown", rows: 10 })).toBe(6);
    expect(moveActive(rows, 6, { kind: "pageUp", rows: 3 })).toBe(2);
    expect(moveActive(rows, 4, { kind: "pageUp", rows: 10 })).toBe(0);
  });

  it("falls back before a page target with nothing past it", () => {
    const tail: readonly NavigableRow[] = [option, option, header, disabled];
    expect(moveActive(tail, 0, { kind: "pageDown", rows: 3 })).toBe(1);
    expect(moveActive(tail, 1, { kind: "pageDown", rows: 3 })).toBe(1);
    const head: readonly NavigableRow[] = [header, disabled, option, option];
    expect(moveActive(head, 3, { kind: "pageUp", rows: 3 })).toBe(2);
  });

  it("has nowhere to go in a list with nothing to land on", () => {
    expect(moveActive([header, disabled], null, { kind: "next" })).toBeNull();
    expect(moveActive([], 0, { kind: "first" })).toBeNull();
  });

  it("moves through 100 000 rows by pages", () => {
    const many = Array.from({ length: 100_000 }, () => option);
    expect(moveActive(many, 0, { kind: "last" })).toBe(99_999);
    expect(moveActive(many, 99_999, { kind: "pageUp", rows: 10 })).toBe(99_989);
  });
});

describe("moveInTree", () => {
  // 0 A, 1 A.1 (disabled), 2 A.1.a, 3 A.2, 4 B, 5 B.1 (disabled)
  const node = (
    level: number,
    parent: number | null,
    isDisabled = false,
  ): TreeNavigableRow => ({
    kind: "option",
    disabled: isDisabled,
    level,
    parent,
  });
  const tree: readonly TreeNavigableRow[] = [
    node(1, null),
    node(2, 0, true),
    node(3, 1),
    node(2, 0),
    node(1, null),
    node(2, 4, true),
  ];

  it("goes to the parent, past one it cannot land on", () => {
    expect(moveInTree(tree, 3, "parent")).toBe(0);
    expect(moveInTree(tree, 2, "parent")).toBe(0);
    expect(moveInTree(tree, 2, "parent", "focus")).toBe(1);
    expect(moveInTree(tree, 0, "parent")).toBe(0);
  });

  it("goes to the first child it can land on", () => {
    expect(moveInTree(tree, 0, "firstChild")).toBe(3);
    expect(moveInTree(tree, 0, "firstChild", "focus")).toBe(1);
    expect(moveInTree(tree, 4, "firstChild")).toBe(4);
    expect(moveInTree(tree, 3, "firstChild")).toBe(3);
  });
});

describe("typeaheadRow", () => {
  const labelled = (label: string, disabled = false): TypeaheadRow => ({
    kind: "option",
    disabled,
    typeahead: foldText(label, "en").text,
  });
  const cities: readonly TypeaheadRow[] = [
    { kind: "header", disabled: false, typeahead: "europe" },
    labelled("Zürich"),
    labelled("Zagreb", true),
    labelled("Zaragoza"),
    labelled("Évora"),
  ];

  it("finds a row by its folded label", () => {
    expect(typeaheadRow(cities, null, "zu", "en")).toBe(1);
    expect(typeaheadRow(cities, null, "EV", "en")).toBe(4);
    expect(typeaheadRow(cities, null, "é", "en")).toBe(4);
  });

  it("skips headers and disabled options unless they are reachable", () => {
    expect(typeaheadRow(cities, null, "e", "en")).toBe(4);
    expect(typeaheadRow(cities, 1, "zag", "en")).toBeNull();
    expect(typeaheadRow(cities, 1, "zag", "en", "focus")).toBe(2);
  });

  it("steps through the rows a repeated letter starts", () => {
    expect(typeaheadRow(cities, 1, "z", "en")).toBe(3);
    expect(typeaheadRow(cities, 3, "zz", "en")).toBe(1);
  });
});
