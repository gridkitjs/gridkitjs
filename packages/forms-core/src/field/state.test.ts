import { describe, expect, test } from "vitest";

import type { FieldMessage } from "../messages/fieldMessage";
import {
  createFieldState,
  fieldError,
  fieldMessages,
  fieldText,
  formatPurpose,
  messagesShown,
  revealsMessages,
  shownMessages,
  type FieldState,
} from "./state";

const warning: FieldMessage = {
  severity: "warning",
  text: "Odd",
  code: null,
  source: "validate",
};
const tooLong: FieldMessage = {
  severity: "error",
  text: "Too long",
  code: "tooLong",
  source: "validate",
};
const refusal: FieldMessage = {
  severity: "error",
  text: "Taken",
  code: "refused",
  source: "commit",
};

const format = (value: number | null) =>
  value === null ? "" : value.toFixed(2);

describe("fieldText", () => {
  test("formats the value for a current draft", () => {
    expect(fieldText(createFieldState(12, []), format)).toBe("12.00");
  });

  test("shows typed text as it is", () => {
    const state: FieldState<number> = {
      ...createFieldState(12, []),
      draft: { kind: "text", text: "12.", reading: { kind: "pending" } },
    };
    expect(fieldText(state, format)).toBe("12.");
  });
});

describe("fieldMessages", () => {
  test("lists the refusal and the validation in display order", () => {
    const state: FieldState<number> = {
      ...createFieldState(12, [warning, tooLong]),
      refusal,
    };
    expect(fieldMessages(state)).toEqual([refusal, tooLong, warning]);
  });

  test("shows only why unreadable text cannot be read, and a refusal", () => {
    const state: FieldState<number> = {
      ...createFieldState(12, [tooLong]),
      draft: {
        kind: "text",
        text: "12a",
        reading: { kind: "unreadable", message: "Enter a number" },
      },
      refusal,
    };
    expect(fieldMessages(state)).toEqual([
      {
        severity: "error",
        text: "Enter a number",
        code: "unreadable",
        source: "parse",
      },
      refusal,
    ]);
  });
});

describe("formatPurpose", () => {
  test("writes for editing while the field has focus", () => {
    const values = { initialValue: 1, committedValue: 1 };
    expect(formatPurpose({ kind: "idle" })).toBe("display");
    expect(formatPurpose({ kind: "editing", ...values })).toBe("edit");
    expect(formatPurpose({ kind: "leaving", ...values })).toBe("edit");
    const checking = {
      kind: "checking",
      ...values,
      trigger: "enter",
      attempt: 1,
    } as const;
    expect(formatPurpose({ ...checking, leaving: false })).toBe("edit");
    expect(formatPurpose({ ...checking, leaving: true })).toBe("display");
  });
});

describe("shownMessages", () => {
  test("shows nothing until the field is revealed", () => {
    const state = createFieldState(12, [tooLong]);
    expect(shownMessages(state)).toEqual([]);
    expect(shownMessages({ ...state, revealed: true })).toEqual([tooLong]);
  });

  test("shows everything from the start under always", () => {
    const state = createFieldState(12, [tooLong]);
    expect(messagesShown(state, "always")).toBe(true);
    expect(shownMessages(state, "always")).toEqual([tooLong]);
  });

  test.each(["touched", "input", "submit"] as const)(
    "waits for the reveal under %s",
    (show) => {
      const state = createFieldState(12, [tooLong]);
      expect(messagesShown(state, show)).toBe(false);
      expect(messagesShown({ ...state, revealed: true }, show)).toBe(true);
    },
  );
});

describe("revealsMessages", () => {
  const expected = {
    touched: { input: false, commit: true, submit: true },
    input: { input: true, commit: true, submit: true },
    submit: { input: false, commit: false, submit: true },
    always: { input: true, commit: true, submit: true },
  } as const;
  const cases = (Object.keys(expected) as (keyof typeof expected)[]).flatMap(
    (show) =>
      (["input", "commit", "submit"] as const).map(
        (moment) => [show, moment, expected[show][moment]] as const,
      ),
  );

  test.each(cases)("under %s, a %s moment reveals: %s", (show, moment, out) => {
    expect(revealsMessages(show, moment)).toBe(out);
  });
});

describe("fieldError", () => {
  const checking = "Checking…";
  const held = (draft: FieldState<number>["draft"]): FieldState<number> => ({
    ...createFieldState(12, []),
    draft,
  });

  test("is the checking text while the draft's text is being resolved", () => {
    const state = held({
      kind: "text",
      text: "ab",
      reading: { kind: "resolving", attempt: 1 },
    });
    expect(fieldError(state, [tooLong], checking)).toBe(checking);
  });

  test("is why unreadable text cannot be read", () => {
    const state = held({
      kind: "text",
      text: "1,2,3",
      reading: { kind: "unreadable", message: "Enter a number" },
    });
    expect(fieldError(state, fieldMessages(state), checking)).toBe(
      "Enter a number",
    );
  });

  test("is a refusal", () => {
    const state = { ...createFieldState(12, []), refusal };
    expect(fieldError(state, fieldMessages(state), checking)).toBe("Taken");
  });

  test("is a validator's error, the first one in display order", () => {
    const state = createFieldState(12, [warning, tooLong]);
    expect(fieldError(state, fieldMessages(state), checking)).toBe("Too long");
  });

  test("is null for warnings alone, and for no messages", () => {
    expect(
      fieldError(createFieldState(12, []), [warning], checking),
    ).toBeNull();
    expect(fieldError(createFieldState(12, []), [], checking)).toBeNull();
  });
});
