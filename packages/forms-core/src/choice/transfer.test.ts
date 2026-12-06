import { describe, expect, it } from "vitest";
import type { ChoiceOption } from "./options";
import {
  placeKeys,
  reorderKeys,
  transferDetails,
  transferMove,
} from "./transfer";

const roles: ChoiceOption<string>[] = [
  { value: "read", label: "Read" },
  { value: "write", label: "Write" },
  { value: "admin", label: "Admin" },
];
const optionOf = (key: string) =>
  roles.find((option) => option.value === key) ?? null;

describe("transferMove", () => {
  it("names a change that only adds keys a move to the chosen list", () => {
    expect(transferMove(null, ["read"])).toBe("toChosen");
    expect(transferMove(["read"], ["read", "write", "admin"])).toBe("toChosen");
  });

  it("names a change that only removes keys a move back", () => {
    expect(transferMove(["read", "write"], ["write"])).toBe("toAvailable");
    expect(transferMove(["read"], null)).toBe("toAvailable");
  });

  it("names the same keys in a new order a reorder", () => {
    expect(transferMove(["read", "write"], ["write", "read"])).toBe("reorder");
  });

  it("names nothing when keys come and go at once, or nothing changes", () => {
    expect(transferMove(["read"], ["write"])).toBeNull();
    expect(transferMove(["read", "write"], ["read", "write"])).toBeNull();
    expect(transferMove(null, null)).toBeNull();
  });
});

describe("transferDetails", () => {
  it("adds the move to a choice input's details", () => {
    const details = transferDetails(
      ["read", "admin"],
      ["read"],
      optionOf,
      "ad",
    );
    expect(details.moved).toBe("toChosen");
    expect(details.added.map((option) => option.label)).toEqual(["Admin"]);
    expect(details.removed).toEqual([]);
    expect(details.query).toBe("ad");
  });
});

describe("reorderKeys", () => {
  const value = ["a", "b", "c", "d", "e"];

  it("moves one key a place up or down", () => {
    expect(reorderKeys(value, ["c"], "up")).toEqual(["a", "c", "b", "d", "e"]);
    expect(reorderKeys(value, ["c"], "down")).toEqual([
      "a",
      "b",
      "d",
      "c",
      "e",
    ]);
  });

  it("moves keys apart from each other one place each, keeping their order", () => {
    expect(reorderKeys(value, ["b", "d"], "up")).toEqual([
      "b",
      "a",
      "d",
      "c",
      "e",
    ]);
    expect(reorderKeys(value, ["b", "d"], "down")).toEqual([
      "a",
      "c",
      "b",
      "e",
      "d",
    ]);
  });

  it("moves a run of keys as a block", () => {
    expect(reorderKeys(value, ["c", "d"], "up")).toEqual([
      "a",
      "c",
      "d",
      "b",
      "e",
    ]);
  });

  it("keeps a key at the end it moves towards, the others closing up", () => {
    expect(reorderKeys(value, ["a", "c"], "up")).toEqual([
      "a",
      "c",
      "b",
      "d",
      "e",
    ]);
  });

  it("returns the value itself when nothing can move", () => {
    expect(reorderKeys(value, ["a", "b"], "up")).toBe(value);
    expect(reorderKeys(value, ["e"], "down")).toBe(value);
    expect(reorderKeys(value, [], "up")).toBe(value);
    expect(reorderKeys(null, ["a"], "up")).toBeNull();
  });
});

describe("placeKeys", () => {
  const value = ["a", "b", "c", "d", "e"];

  it("puts a key before another", () => {
    expect(placeKeys(value, ["d"], "b")).toEqual(["a", "d", "b", "c", "e"]);
    expect(placeKeys(value, ["a"], "d")).toEqual(["b", "c", "a", "d", "e"]);
  });

  it("puts keys at the end for null, or for a key the value does not hold", () => {
    expect(placeKeys(value, ["b"], null)).toEqual(["a", "c", "d", "e", "b"]);
    expect(placeKeys(value, ["b"], "z")).toEqual(["a", "c", "d", "e", "b"]);
  });

  it("gathers several keys together in their order in the value", () => {
    expect(placeKeys(value, ["e", "b"], "d")).toEqual([
      "a",
      "c",
      "b",
      "e",
      "d",
    ]);
  });

  it("returns the value itself for a drop that moves nothing", () => {
    expect(placeKeys(value, ["c"], "d")).toBe(value);
    expect(placeKeys(value, ["c"], "c")).toBe(value);
    expect(placeKeys(value, ["b", "d"], "d")).toBe(value);
    expect(placeKeys(value, ["z"], "a")).toBe(value);
  });
});
