import type { InputCheck } from "@gridkitjs/forms";
import type { Validate } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { INPUT_RULE, inputRuleCheck, withInputRule } from "./inputRule";

type Rule = Validate<unknown, Record<string, unknown>>;

/** An input check answering whatever `error` holds when it is asked. */
function checkHolding(error: { current: string | null }): InputCheck {
  return { error: () => error.current };
}

function validateRecord(rules: { validate?: unknown }): Record<string, Rule> {
  expect(typeof rules.validate).toBe("object");
  return rules.validate as Record<string, Rule>;
}

describe("withInputRule", () => {
  it("adds the input check as the only rule when the app has none", async () => {
    const error = { current: "Enter a number" as string | null };
    const rules = withInputRule(undefined, checkHolding(error));
    const validate = validateRecord(rules);

    expect(Object.keys(validate)).toEqual([INPUT_RULE]);
    expect(await validate[INPUT_RULE]?.(null, {})).toBe("Enter a number");
    error.current = null;
    expect(await validate[INPUT_RULE]?.(null, {})).toBe(true);
  });

  it("keeps the app's other rules beside it", () => {
    const rules = withInputRule(
      { required: "Enter a quantity", min: 1 },
      checkHolding({ current: null }),
    );

    expect(rules.required).toBe("Enter a quantity");
    expect(rules.min).toBe(1);
  });

  it("puts an app's validate function after it, under validate", async () => {
    const appRule: Rule = (value) => value === 13 || "Not 13";
    const rules = withInputRule(
      { validate: appRule },
      checkHolding({ current: null }),
    );
    const validate = validateRecord(rules);

    expect(Object.keys(validate)).toEqual([INPUT_RULE, "validate"]);
    expect(await validate.validate?.(12, {})).toBe("Not 13");
  });

  it("keeps an app's validate record's keys, after it", () => {
    const positive: Rule = (value) => Number(value) > 0 || "Above zero";
    const even: Rule = (value) => Number(value) % 2 === 0 || "Even";
    const rules = withInputRule(
      { validate: { positive, even } },
      checkHolding({ current: null }),
    );
    const validate = validateRecord(rules);

    expect(Object.keys(validate)).toEqual([INPUT_RULE, "positive", "even"]);
    expect(validate.positive).toBe(positive);
    expect(validate.even).toBe(even);
  });

  it("runs an app rule named input once the input check passes", async () => {
    const error = { current: "Enter a number" as string | null };
    const appInput: Rule = (value) => value !== 0 || "Not zero";
    const rules = withInputRule(
      { validate: { [INPUT_RULE]: appInput } },
      checkHolding(error),
    );
    const validate = validateRecord(rules);

    expect(Object.keys(validate)).toEqual([INPUT_RULE]);
    expect(await validate[INPUT_RULE]?.(0, {})).toBe("Enter a number");
    error.current = null;
    expect(await validate[INPUT_RULE]?.(0, {})).toBe("Not zero");
    expect(await validate[INPUT_RULE]?.(5, {})).toBe(true);
  });

  it("lets the input check be found again from its rule", () => {
    const check = checkHolding({ current: null });
    const validate = validateRecord(withInputRule(undefined, check));

    expect(inputRuleCheck(validate[INPUT_RULE])).toBe(check);
    expect(inputRuleCheck(() => true)).toBeNull();
    expect(inputRuleCheck(undefined)).toBeNull();
  });
});
