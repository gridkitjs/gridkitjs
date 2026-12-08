import type { InputCheck } from "@gridkitjs/forms";
import {
  set,
  type FieldValues,
  type Resolver,
  type ResolverOptions,
  type ResolverResult,
} from "react-hook-form";
import { describe, expect, it } from "vitest";
import { INPUT_RULE, withInputRule } from "./inputRule";
import { isInputErrorsResolver, withInputErrors } from "./withInputErrors";

/**
 * The options react-hook-form hands a resolver: each name's registered
 * rules, nested by path, as `getResolverOptions` builds them.
 */
function resolverOptions(
  checks: Readonly<Record<string, string | null>>,
  names: readonly string[] = Object.keys(checks),
): ResolverOptions<FieldValues> {
  const fields = {};
  for (const [name, error] of Object.entries(checks)) {
    const check: InputCheck = { error: () => error };
    set(fields, name, { name, ...withInputRule(undefined, check) });
  }
  return {
    fields,
    names: [...names],
    shouldUseNativeValidation: undefined,
  };
}

/** A resolver that always gives `result`. */
function resolverGiving(result: ResolverResult): Resolver {
  return () => result;
}

const success: ResolverResult = { values: { quantity: 12 }, errors: {} };

describe("withInputErrors", () => {
  it("is marked as wrapped, unlike the resolver it wraps", () => {
    const resolver = resolverGiving(success);

    expect(isInputErrorsResolver(withInputErrors(resolver))).toBe(true);
    expect(isInputErrorsResolver(resolver)).toBe(false);
    expect(isInputErrorsResolver(undefined)).toBe(false);
  });

  it("gives the resolver's result when no input holds an error", async () => {
    const resolver = withInputErrors(resolverGiving(success));

    expect(
      await resolver({}, undefined, resolverOptions({ quantity: null })),
    ).toBe(success);
  });

  it("keeps the resolver's error for a field whose input holds none", async () => {
    const failed: ResolverResult = {
      values: {},
      errors: { quantity: { type: "too_small", message: "At least 1" } },
    };
    const resolver = withInputErrors(resolverGiving(failed));

    const result = await resolver(
      {},
      undefined,
      resolverOptions({ quantity: null, customer: "Checking…" }),
    );

    expect(result.errors).toEqual({
      quantity: { type: "too_small", message: "At least 1" },
      customer: { type: INPUT_RULE, message: "Checking…" },
    });
  });

  it("replaces the resolver's error with the input's", async () => {
    const failed: ResolverResult = {
      values: {},
      errors: { quantity: { type: "required", message: "Enter a quantity" } },
    };
    const resolver = withInputErrors(resolverGiving(failed));

    const result = await resolver(
      {},
      undefined,
      resolverOptions({ quantity: "Enter a number" }),
    );

    expect(result.errors).toEqual({
      quantity: { type: INPUT_RULE, message: "Enter a number" },
    });
  });

  it("turns a success into errors when an input holds one", async () => {
    const resolver = withInputErrors(resolverGiving(success));

    const result = await resolver(
      {},
      undefined,
      resolverOptions({ quantity: "Enter a number" }),
    );

    expect(result).toEqual({
      values: {},
      errors: { quantity: { type: INPUT_RULE, message: "Enter a number" } },
    });
  });

  it("reads a nested name by its path", async () => {
    const errors = {};
    set(errors, "lines.0.product", {
      type: "required",
      message: "Pick a product",
    });
    const resolver = withInputErrors(resolverGiving({ values: {}, errors }));

    const result = await resolver(
      {},
      undefined,
      resolverOptions({
        "lines.0.product": null,
        "lines.0.quantity": "Enter a number",
      }),
    );

    expect(result.errors).toEqual({
      lines: [
        {
          product: { type: "required", message: "Pick a product" },
          quantity: { type: INPUT_RULE, message: "Enter a number" },
        },
      ],
    });
  });

  it("asks only the inputs among the names validated", async () => {
    const resolver = withInputErrors(resolverGiving(success));

    const result = await resolver(
      {},
      undefined,
      resolverOptions({ quantity: "Enter a number", customer: "Checking…" }, [
        "customer",
      ]),
    );

    expect(result.errors).toEqual({
      customer: { type: INPUT_RULE, message: "Checking…" },
    });
  });

  it("waits for a resolver that answers later", async () => {
    const resolver = withInputErrors<FieldValues, unknown, FieldValues>(() =>
      Promise.resolve(success),
    );

    const result = await resolver(
      {},
      undefined,
      resolverOptions({ quantity: "Enter a number" }),
    );

    expect(result.errors).toEqual({
      quantity: { type: INPUT_RULE, message: "Enter a number" },
    });
  });
});
