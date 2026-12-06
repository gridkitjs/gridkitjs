import { describe, expect, it } from "vitest";
import {
  findDuplicateKeys,
  flattenOptions,
  keyText,
  sameKey,
  standInOption,
  type ChoiceOption,
} from "./options";

describe("keys", () => {
  it("compares keys of every primitive kind with Object.is", () => {
    expect(sameKey("a", "a")).toBe(true);
    expect(sameKey(1, 1)).toBe(true);
    expect(sameKey(1n, 1n)).toBe(true);
    expect(sameKey(true, true)).toBe(true);
    expect(sameKey(Number.NaN, Number.NaN)).toBe(true);
    expect(sameKey(0, -0)).toBe(false);
    expect(sameKey(1, "1")).toBe(false);
    expect(sameKey(1, 1n)).toBe(false);
    expect(sameKey(false, "false")).toBe(false);
  });

  it("writes every key kind as text", () => {
    expect(keyText("x")).toBe("x");
    expect(keyText(42)).toBe("42");
    expect(keyText(12345678901234567890n)).toBe("12345678901234567890");
    expect(keyText(false)).toBe("false");
  });

  it("makes a stand-in option labelled with the key's text", () => {
    expect(standInOption(42n)).toEqual({ value: 42n, label: "42" });
  });
});

describe("findDuplicateKeys", () => {
  it("reports keys that read the same as text, each once", () => {
    const options: ChoiceOption[] = [
      { value: 1, label: "One" },
      { value: "1", label: "One again" },
      { value: true, label: "Yes" },
      { value: 2n, label: "Two" },
      { value: "true", label: "Also yes" },
      { value: 2, label: "Two again" },
      { value: 1, label: "One a third time" },
    ];
    expect(findDuplicateKeys(options)).toEqual(["1", "true", "2"]);
  });

  it("reports nothing for unique keys", () => {
    expect(
      findDuplicateKeys([
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ]),
    ).toEqual([]);
  });
});

describe("flattenOptions", () => {
  const fruit: ChoiceOption<string>[] = [
    { value: "apple", label: "Apple", group: "Pome" },
    { value: "cherry", label: "Cherry", group: "Stone" },
    { value: "kiwi", label: "Kiwi" },
    { value: "pear", label: "Pear", group: "Pome" },
    { value: "plum", label: "Plum", group: "Stone", disabled: true },
  ];

  it("orders groups by their first option, each under its header", () => {
    expect(flattenOptions(fruit)).toEqual([
      { kind: "header", label: "Pome", size: 2 },
      { kind: "option", option: fruit[0], group: "Pome", position: 0 },
      { kind: "option", option: fruit[3], group: "Pome", position: 1 },
      { kind: "header", label: "Stone", size: 2 },
      { kind: "option", option: fruit[1], group: "Stone", position: 2 },
      { kind: "option", option: fruit[4], group: "Stone", position: 3 },
      { kind: "option", option: fruit[2], group: null, position: 4 },
    ]);
  });

  it("draws no header for a group with nothing to show", () => {
    const shown = fruit.filter((option) => option.group !== "Stone");
    const rows = flattenOptions(shown);
    expect(rows.filter((row) => row.kind === "header")).toEqual([
      { kind: "header", label: "Pome", size: 2 },
    ]);
    expect(flattenOptions([])).toEqual([]);
  });

  it("puts action rows before and after the options", () => {
    const rows = flattenOptions([fruit[2] as ChoiceOption<string>], {
      start: [{ kind: "selectAll", scope: "matching" }],
      end: [{ kind: "create", text: "Fig" }],
    });
    expect(rows.map((row) => row.kind)).toEqual(["action", "option", "action"]);
    expect(rows[0]).toEqual({
      kind: "action",
      action: { kind: "selectAll", scope: "matching" },
    });
  });

  it("keeps options with duplicate keys as separate rows", () => {
    const rows = flattenOptions([
      { value: 1, label: "First" },
      { value: 1, label: "Second" },
    ]);
    expect(rows).toHaveLength(2);
  });
});
