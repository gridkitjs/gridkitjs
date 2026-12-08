import type { InputCheck } from "@gridkitjs/forms";
import type { StandardSchemaV1 } from "@tanstack/react-form";
import { describe, expect, it, vi } from "vitest";
import { withInputCheck, type ValidatorProps } from "./inputValidator";

/** An input check answering whatever `error` holds when it is asked. */
function checkHolding(error: { current: string | null }): InputCheck {
  return { error: () => error.current };
}

/** Validator props for `value`, with a stub `fieldApi` that runs a schema on it. */
function propsFor(value: unknown): ValidatorProps {
  return {
    value,
    fieldApi: {
      parseValueWithSchema: (schema) => {
        const result = schema["~standard"].validate(value);
        if (result instanceof Promise) {
          throw new Error("async schema");
        }
        return result.issues;
      },
    },
  };
}

/** A Standard Schema refusing numbers above 1000. */
const atMostThousand: StandardSchemaV1 = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) =>
      typeof value === "number" && value > 1000
        ? { issues: [{ message: "At most 1000" }] }
        : { value },
  },
};

describe("withInputCheck", () => {
  it("makes the input check the onChange validator when the app has none", () => {
    const error = { current: "Enter a number" as string | null };
    const { onChange } = withInputCheck(undefined, checkHolding(error));

    expect(onChange(propsFor(12))).toBe("Enter a number");
    error.current = null;
    expect(onChange(propsFor(12))).toBeUndefined();
  });

  it("calls the app's onChange function once the input holds no error", () => {
    const error = { current: "Enter a number" as string | null };
    const appOnChange = vi.fn(({ value }: ValidatorProps) =>
      value === null ? "Enter a quantity" : undefined,
    );
    const { onChange } = withInputCheck(
      { onChange: appOnChange },
      checkHolding(error),
    );

    expect(onChange(propsFor(null))).toBe("Enter a number");
    expect(appOnChange).not.toHaveBeenCalled();

    error.current = null;
    const props = propsFor(null);
    expect(onChange(props)).toBe("Enter a quantity");
    expect(appOnChange).toHaveBeenCalledWith(props);
    expect(onChange(propsFor(4))).toBeUndefined();
  });

  it("runs the app's onChange Standard Schema through the field", () => {
    const error = { current: null as string | null };
    const { onChange } = withInputCheck(
      { onChange: atMostThousand },
      checkHolding(error),
    );

    expect(onChange(propsFor(4))).toBeUndefined();
    expect(onChange(propsFor(2000))).toEqual([{ message: "At most 1000" }]);
    error.current = "Enter a number";
    expect(onChange(propsFor(2000))).toBe("Enter a number");
  });

  it("leaves the app's other validators, async ones included, untouched", () => {
    const onBlur = () => "On blur";
    const onSubmit = atMostThousand;
    const onChangeAsync = () => Promise.resolve("Taken");
    const validators = {
      onBlur,
      onSubmit,
      onChangeAsync,
      onChangeAsyncDebounceMs: 300,
    };
    const checked = withInputCheck(validators, checkHolding({ current: null }));

    expect(checked.onBlur).toBe(onBlur);
    expect(checked.onSubmit).toBe(onSubmit);
    expect(checked.onChangeAsync).toBe(onChangeAsync);
    expect(checked.onChangeAsyncDebounceMs).toBe(300);
    expect(validators).not.toHaveProperty("onChange");
  });
});
