import { describe, expect, it } from "vitest";
import {
  addKeys,
  canAddKey,
  canSelectAll,
  clearKeys,
  hasKey,
  keyChanges,
  rangeKeys,
  removeKeys,
  sameKeys,
  scopeState,
  selectAll,
  toggleKey,
  toKeyList,
  valueKeys,
  type KeyList,
} from "./multi";
import { flattenOptions, type ChoiceOption } from "./options";

const colours: ChoiceOption<string>[] = [
  { value: "red", label: "Red" },
  { value: "green", label: "Green" },
  { value: "blue", label: "Blue", disabled: true },
  { value: "cyan", label: "Cyan" },
  { value: "black", label: "Black" },
];

describe("values", () => {
  it("reads null as no keys and writes no keys as null", () => {
    expect(valueKeys(null)).toEqual([]);
    expect(toKeyList([])).toBeNull();
    expect(toKeyList(["a"])).toEqual(["a"]);
  });

  it("finds keys by Object.is", () => {
    expect(hasKey([1, Number.NaN], Number.NaN)).toBe(true);
    expect(hasKey([1], "1" as unknown as number)).toBe(false);
    expect(hasKey(null, 1)).toBe(false);
  });

  it("counts a reorder as a change", () => {
    expect(sameKeys(["a", "b"], ["a", "b"])).toBe(true);
    expect(sameKeys(["a", "b"], ["b", "a"])).toBe(false);
    expect(sameKeys(null, [])).toBe(true);
    expect(sameKeys(["a"], null)).toBe(false);
  });
});

describe("adding and removing", () => {
  it("appends in the order chosen, skipping keys held", () => {
    expect(addKeys(["b"], ["a", "b", "c"])).toEqual(["b", "a", "c"]);
    expect(addKeys(null, ["a"])).toEqual(["a"]);
  });

  it("removes keys, keeping the rest in order, and empties to null", () => {
    expect(removeKeys(["a", "b", "c"], ["b"])).toEqual(["a", "c"]);
    expect(removeKeys(["a"], ["a"])).toBeNull();
  });

  it("returns the value itself when nothing changes", () => {
    const value: KeyList<string> = ["a"];
    expect(addKeys(value, ["a"])).toBe(value);
    expect(removeKeys(value, ["z"])).toBe(value);
    expect(addKeys(null, [])).toBeNull();
  });

  it("toggles a key in and out", () => {
    expect(toggleKey(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleKey(["a", "b"], "a")).toEqual(["b"]);
    expect(toggleKey(["a"], "a")).toBeNull();
  });

  it("stops at the maximum count", () => {
    const full: KeyList<string> = ["a", "b"];
    expect(canAddKey(full, 2)).toBe(false);
    expect(canAddKey(full, null)).toBe(true);
    expect(toggleKey(full, "c", 2)).toBe(full);
    expect(toggleKey(full, "a", 2)).toEqual(["b"]);
    expect(addKeys(["a"], ["b", "c", "d"], 3)).toEqual(["a", "b", "c"]);
  });

  it("adds nothing to a value already over the limit, and still removes", () => {
    const over: KeyList<string> = ["a", "b", "c"];
    expect(addKeys(over, ["d"], 2)).toBe(over);
    expect(toggleKey(over, "c", 2)).toEqual(["a", "b"]);
  });

  it("reports what a change added and removed, in value order", () => {
    expect(keyChanges(["a", "b", "c"], ["c", "d", "a", "e"])).toEqual({
      added: ["d", "e"],
      removed: ["b"],
    });
    expect(keyChanges(null, null)).toEqual({ added: [], removed: [] });
  });

  it("keeps keys whose option no longer exists", () => {
    expect(toggleKey(["gone", "red"], "green")).toEqual([
      "gone",
      "red",
      "green",
    ]);
    expect(clearKeys(["gone", "red"], () => false)).toBeNull();
  });
});

describe("rangeKeys", () => {
  const rows = flattenOptions([
    { value: "a", label: "A", group: "First" },
    { value: "b", label: "B", group: "First", disabled: true },
    { value: "c", label: "C", group: "Second" },
    { value: "d", label: "D", group: "Second" },
  ]);
  // Rows: header, a, b, header, c, d.

  it("takes the options between two rows in list order, skipping headers and disabled ones", () => {
    expect(rangeKeys(rows, 1, 5)).toEqual(["a", "c", "d"]);
    expect(rangeKeys(rows, 5, 1)).toEqual(["a", "c", "d"]);
    expect(rangeKeys(rows, 4, 4)).toEqual(["c"]);
  });

  it("appends a range to the value in list order", () => {
    expect(addKeys(["d"], rangeKeys(rows, 5, 1))).toEqual(["d", "a", "c"]);
  });
});

describe("select all", () => {
  it("adds the unchosen enabled options of the scope, the chosen keeping their place", () => {
    expect(scopeState(["cyan"], colours)).toBe("some");
    expect(selectAll(["cyan"], colours)).toEqual([
      "cyan",
      "red",
      "green",
      "black",
    ]);
  });

  it("removes the scope's options once all are chosen, leaving the rest", () => {
    const scope = colours.slice(0, 2);
    expect(scopeState(["red", "x", "green"], scope)).toBe("all");
    expect(selectAll(["red", "x", "green"], scope)).toEqual(["x"]);
  });

  it("never adds or removes a disabled option", () => {
    const all = selectAll(null, colours);
    expect(all).toEqual(["red", "green", "cyan", "black"]);
    expect(scopeState(all, colours)).toBe("all");
    expect(selectAll(["blue", ...(all ?? [])], colours)).toEqual(["blue"]);
  });

  it("works over a filtered list", () => {
    const matching = colours.filter((option) => option.label.startsWith("B"));
    expect(scopeState(null, matching)).toBe("none");
    expect(selectAll(["red"], matching)).toEqual(["red", "black"]);
  });

  it("works over stand-ins for every key a source has", () => {
    const keys = ["k1", "k2", "k3"].map((value) => ({ value, label: value }));
    expect(selectAll(["k2"], keys)).toEqual(["k2", "k1", "k3"]);
  });

  it("changes nothing past the maximum count", () => {
    const value: KeyList<string> = ["red", "green"];
    expect(canSelectAll(value, colours, 3)).toBe(false);
    expect(selectAll(value, colours, 3)).toBe(value);
    expect(canSelectAll(value, colours, 4)).toBe(true);
    expect(selectAll(value, colours, 4)).toEqual([
      "red",
      "green",
      "cyan",
      "black",
    ]);
  });
});

describe("clearKeys", () => {
  it("removes every key but the locked ones", () => {
    const disabled = (key: string): boolean => key === "blue";
    expect(clearKeys(["red", "blue", "cyan"], disabled)).toEqual(["blue"]);
    expect(clearKeys(["red"], disabled)).toBeNull();
  });
});
