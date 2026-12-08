import { describe, expect, test } from "vitest";

import { libraryErrorText } from "./libraryErrorText";

describe("libraryErrorText", () => {
  test("a string is its own text", () => {
    expect(libraryErrorText("Enter a quantity")).toBe("Enter a quantity");
  });

  test("an object with a string message gives the message", () => {
    expect(
      libraryErrorText({ type: "required", message: "Enter a customer" }),
    ).toBe("Enter a customer");
    expect(libraryErrorText({ message: "Too small", path: ["qty"] })).toBe(
      "Too small",
    );
    expect(libraryErrorText(new Error("Server said no"))).toBe(
      "Server said no",
    );
  });

  test.each([
    ["an empty string", ""],
    ["an empty message", { type: "validate", message: "" }],
    ["a message that is not a string", { message: 42 }],
    ["an object with no message", { type: "required" }],
    ["true", true],
    ["a number", 3],
    ["null", null],
    ["undefined", undefined],
  ])("%s has no text", (_name, error) => {
    expect(libraryErrorText(error)).toBeNull();
  });
});
