import type { ChoiceOption } from "@gridkitjs/forms-core";
import { describe, expect, test } from "vitest";

import { optionLabel, optionPlace } from "./columnOptions";

const priorities: readonly ChoiceOption[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

describe("optionPlace", () => {
  test("finds where the option holding a value stands", () => {
    expect(optionPlace(priorities, "low")).toBe(0);
    expect(optionPlace(priorities, "high")).toBe(2);
  });

  test("finds none for a value no option holds", () => {
    expect(optionPlace(priorities, "urgent")).toBeUndefined();
    expect(optionPlace(priorities, "Low")).toBeUndefined();
  });

  test("tells keys of other kinds apart, as sameKey does", () => {
    const options: readonly ChoiceOption[] = [
      { value: 1, label: "One" },
      { value: "1", label: "Text one" },
      { value: 1n, label: "Big one" },
      { value: true, label: "Yes" },
    ];

    expect(optionPlace(options, 1)).toBe(0);
    expect(optionPlace(options, "1")).toBe(1);
    expect(optionPlace(options, 1n)).toBe(2);
    expect(optionPlace(options, true)).toBe(3);
    expect(optionPlace(options, false)).toBeUndefined();
  });

  test("tells 0 from -0 and finds NaN, as sameKey does", () => {
    const options: readonly ChoiceOption[] = [
      { value: 0, label: "Zero" },
      { value: -0, label: "Negative zero" },
      { value: Number.NaN, label: "Not a number" },
    ];

    expect(optionPlace(options, 0)).toBe(0);
    expect(optionPlace(options, -0)).toBe(1);
    expect(optionPlace(options, Number.NaN)).toBe(2);
    expect(optionPlace([{ value: 0, label: "Zero" }], -0)).toBeUndefined();
  });

  test("gives a key held twice the first option's place", () => {
    const options: readonly ChoiceOption[] = [
      { value: "a", label: "First" },
      { value: "a", label: "Second" },
    ];

    expect(optionPlace(options, "a")).toBe(0);
  });

  test("finds none for a value no key can be", () => {
    expect(optionPlace(priorities, null)).toBeUndefined();
    expect(optionPlace(priorities, new Date())).toBeUndefined();
    expect(optionPlace(priorities, { value: "low" })).toBeUndefined();
  });
});

describe("optionLabel", () => {
  test("gives the label of the option holding a value", () => {
    expect(optionLabel(priorities, "medium")).toBe("Medium");
  });

  test("gives none without options or for a value no option holds", () => {
    expect(optionLabel(undefined, "medium")).toBeUndefined();
    expect(optionLabel(priorities, "urgent")).toBeUndefined();
  });
});
