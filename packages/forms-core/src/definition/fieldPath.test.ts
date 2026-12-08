import { describe, expect, test } from "vitest";

import type { FieldPath } from "./fieldPath";

interface Application {
  Id: number;
  Name: string;
  Owner: { Name: string };
}

interface SampleRow {
  Id: number;
  Tags: readonly string[];
  CreatedAt: Date;
  Application: Application;
}

describe("FieldPath", () => {
  test("covers flat keys and one level of nesting", () => {
    const valid = [
      "Id",
      "Tags",
      "CreatedAt",
      "Application.Id",
      "Application.Name",
    ] satisfies FieldPath<SampleRow>[];

    expect(valid).toHaveLength(5);
  });

  test("excludes nested objects themselves and anything deeper", () => {
    const invalid: string[] = [
      // @ts-expect-error a nested object holds no value of its own
      "Application" satisfies FieldPath<SampleRow>,
      // @ts-expect-error two levels deep is beyond an addressable path
      "Application.Owner.Name" satisfies FieldPath<SampleRow>,
    ];

    expect(invalid).toHaveLength(2);
  });
});
