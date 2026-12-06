import { describe, expect, test } from "vitest";

import { defaultFormsMessages } from "../messages/formsMessages";
import { emailRule, type Validator } from "../validation/validators";
import {
  hasTagSeparator,
  isInvalidTag,
  splitTags,
  tagDetails,
  tagMessages,
  tagsRule,
} from "./tags";

const context = { locale: "en", messages: defaultFormsMessages };

describe("splitTags", () => {
  test("cuts at each separator, keeping each piece as written", () => {
    expect(splitTags("a@x.com, b@y.com", [","])).toEqual([
      "a@x.com",
      " b@y.com",
    ]);
    expect(splitTags("red;green, blue", [";", ","])).toEqual([
      "red",
      "green",
      " blue",
    ]);
  });

  test("cuts at line breaks of every kind", () => {
    expect(splitTags("a\nb\r\nc\rd", [","])).toEqual(["a", "b", "c", "d"]);
  });

  test("keeps empty pieces, and one piece without a separator", () => {
    expect(splitTags("a,,b,", [","])).toEqual(["a", "", "b", ""]);
    expect(splitTags("plain text", [","])).toEqual(["plain text"]);
    expect(splitTags("", [","])).toEqual([""]);
  });

  test("ignores an empty separator", () => {
    expect(splitTags("ab", [""])).toEqual(["ab"]);
  });

  test("hasTagSeparator says whether there is more than one piece", () => {
    expect(hasTagSeparator("a, b", [","])).toBe(true);
    expect(hasTagSeparator("a\nb", [","])).toBe(true);
    expect(hasTagSeparator("a b", [","])).toBe(false);
  });
});

describe("tagDetails", () => {
  const never = () => false;

  test("lists the tags added and removed, in each value's order", () => {
    expect(tagDetails(["a", "c", "d"], ["a", "b", "c"], never, "")).toEqual({
      added: ["d"],
      removed: ["b"],
      invalid: [],
      pending: "",
    });
  });

  test("counts a tag held twice twice", () => {
    expect(tagDetails(["a", "a"], ["a"], never, "").added).toEqual(["a"]);
    expect(tagDetails(["a"], ["a", "a"], never, "").removed).toEqual(["a"]);
  });

  test("reads null as no tags, and carries the invalid tags and the text left", () => {
    expect(
      tagDetails(["x@", "ada@example.com"], null, (tag) => tag === "x@", "b"),
    ).toEqual({
      added: ["x@", "ada@example.com"],
      removed: [],
      invalid: ["x@"],
      pending: "b",
    });
    expect(tagDetails(null, ["a"], never, "").removed).toEqual(["a"]);
  });
});

describe("tag checks", () => {
  const email = emailRule();
  const warnsLong: Validator<string> = (value) =>
    value !== null && value.length > 12
      ? { text: "A long address", severity: "warning" }
      : null;

  test("tagMessages checks a tag as text of its own", () => {
    const seen: string[] = [];
    const record: Validator<string> = (value, { text }) => {
      seen.push(`${String(value)}|${text}`);
      return null;
    };
    expect(tagMessages("x@", [record, email], context)).toEqual([
      {
        severity: "error",
        text: "Enter a valid email address",
        code: "email",
        source: "validate",
      },
    ]);
    expect(seen).toEqual(["x@|x@"]);
  });

  test("isInvalidTag is refused by an error, not by a warning", () => {
    expect(isInvalidTag("x@", [email], context)).toBe(true);
    expect(isInvalidTag("ada.lovelace@example.com", [warnsLong], context)).toBe(
      false,
    );
  });

  test("tagsRule names every refused tag in one message", () => {
    const rule = tagsRule([email]);
    const ruleContext = { ...context, text: "" };
    expect(rule(["ada@example.com", "x@"], ruleContext)).toEqual({
      text: "1 entry is not valid: x@",
      code: "invalidTags",
    });
    expect(rule(["x@", "ada@example.com", "y@"], ruleContext)).toEqual({
      text: "2 entries are not valid: x@, y@",
      code: "invalidTags",
    });
  });

  test("tagsRule passes valid tags, an empty list and null", () => {
    const rule = tagsRule([email, warnsLong]);
    const ruleContext = { ...context, text: "" };
    expect(rule(["ada.lovelace@example.com"], ruleContext)).toBeNull();
    expect(rule([], ruleContext)).toBeNull();
    expect(rule(null, ruleContext)).toBeNull();
  });
});
