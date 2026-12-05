import { describe, expect, test } from "vitest";

import { typeaheadIndex } from "./typeahead";

describe("typeaheadIndex", () => {
  const labels = [
    "Sort ascending",
    "Sort descending",
    "Clear sort",
    "Select all rows",
  ];

  test("matches the start of a label, ignoring case, after the focused item", () => {
    expect(typeaheadIndex(labels, 0, "c")).toBe(2);
    expect(typeaheadIndex(labels, 0, "S")).toBe(1);
  });

  test("wraps round the end", () => {
    expect(typeaheadIndex(labels, 3, "s")).toBe(0);
  });

  test("a letter typed again and again steps through every item it starts", () => {
    expect(typeaheadIndex(labels, 0, "s")).toBe(1);
    expect(typeaheadIndex(labels, 1, "ss")).toBe(3);
    expect(typeaheadIndex(labels, 3, "sss")).toBe(0);
  });

  test("a longer query keeps the focused item while it still matches", () => {
    expect(typeaheadIndex(labels, 0, "so")).toBe(0);
    expect(typeaheadIndex(labels, 0, "sort d")).toBe(1);
    expect(typeaheadIndex(labels, 1, "se")).toBe(3);
  });

  test("with nothing focused, searches from the first item", () => {
    expect(typeaheadIndex(labels, -1, "s")).toBe(0);
    expect(typeaheadIndex(labels, -1, "cl")).toBe(2);
  });

  test("is -1 when nothing matches, or nothing was typed", () => {
    expect(typeaheadIndex(labels, 0, "x")).toBe(-1);
    expect(typeaheadIndex(labels, 0, "")).toBe(-1);
    expect(typeaheadIndex([], -1, "s")).toBe(-1);
  });
});
