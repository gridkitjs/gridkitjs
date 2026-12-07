import { describe, expect, test } from "vitest";

import { defaultFormsMessages } from "../messages/formsMessages";
import { parsed, unreadable, type ParseResult } from "../parse";
import type { Schedule } from "../schedule";
import { formatText, textParser } from "../text";
import { requiredRule } from "../validation/validators";
import {
  createFieldController,
  type FieldOptions,
} from "./createFieldController";
import type { FieldHandlers, NoDetails } from "./events";
import type { TextEdit } from "./plan";
import { shownMessages } from "./state";

type Options = Partial<FieldOptions<string, NoDetails, string>>;
type HandlerName = keyof FieldHandlers<string, NoDetails, string>;

/**
 * A text field on a controller, its handlers recording every call in order
 * before running the ones `options` gives.
 */
function textField(options: Options = {}) {
  const calls: { name: HandlerName; event: object }[] = [];
  const record = (name: HandlerName, event: object) => {
    calls.push({ name, event });
  };
  const controller = createFieldController<string, NoDetails, string>({
    defaultParse: textParser(),
    defaultFormat: formatText,
    messages: defaultFormsMessages,
    ...options,
    onFocus: (event) => {
      record("onFocus", event);
      options.onFocus?.(event);
    },
    onBeforeInput: (event) => {
      record("onBeforeInput", event);
      options.onBeforeInput?.(event);
    },
    onInput: (event) => {
      record("onInput", event);
      options.onInput?.(event);
    },
    onBeforeChange: (event) => {
      record("onBeforeChange", event);
      options.onBeforeChange?.(event);
    },
    onChange: (event) => {
      record("onChange", event);
      options.onChange?.(event);
    },
    onValidate: (event) => {
      record("onValidate", event);
      options.onValidate?.(event);
    },
    onBeforeCommit: (event) => {
      record("onBeforeCommit", event);
      return options.onBeforeCommit?.(event);
    },
    onCommit: (event) => {
      record("onCommit", event);
      options.onCommit?.(event);
    },
    onBlur: (event) => {
      record("onBlur", event);
      options.onBlur?.(event);
    },
  });
  return {
    controller,
    calls,
    names: () => calls.map((call) => call.name),
    event: (name: HandlerName) =>
      calls.findLast((call) => call.name === name)?.event,
    clear: () => {
      calls.length = 0;
    },
  };
}

/** Typing that leaves `text` in the control. */
function typed(text: string, isComposing = false): TextEdit<string> {
  return {
    text,
    source: "typing",
    nativeEvent: `input ${text}`,
    input: {
      inputType: isComposing ? "insertCompositionText" : "insertText",
      data: text.slice(-1),
      selectionStart: text.length,
      selectionEnd: text.length,
      isComposing,
    },
  };
}

/** Lets every promise already settled run its callbacks. */
async function settle(): Promise<void> {
  for (let turn = 0; turn < 10; turn++) {
    await Promise.resolve();
  }
}

/** A `Schedule` whose timers run only when the test says. */
function fakeSchedule() {
  const timers: { callback: () => void; delay: number; cancelled: boolean }[] =
    [];
  const schedule: Schedule = (callback, delay) => {
    const timer = { callback, delay, cancelled: false };
    timers.push(timer);
    return () => {
      timer.cancelled = true;
    };
  };
  return {
    schedule,
    timers,
    live: () => timers.filter((timer) => !timer.cancelled),
    fire: () => {
      for (const timer of timers.splice(0)) {
        if (!timer.cancelled) {
          timer.callback();
        }
      }
    },
  };
}

describe("an asynchronous onBeforeCommit", () => {
  test("commits once it resolves", async () => {
    const gate = Promise.withResolvers<undefined>();
    const field = textField({ onBeforeCommit: () => gate.promise });
    const { controller } = field;
    controller.focus("focus");
    controller.input(typed("a"));
    field.clear();
    expect(controller.commit("enter", "Enter")).toEqual({ kind: "checking" });
    expect(controller.getState().phase).toMatchObject({
      kind: "checking",
      trigger: "enter",
      leaving: false,
    });
    expect(field.names()).toEqual(["onBeforeCommit"]);

    gate.resolve(undefined);
    await settle();
    expect(field.names()).toEqual(["onBeforeCommit", "onCommit"]);
    expect(field.event("onCommit")).toMatchObject({
      trigger: "enter",
      value: "a",
      previousValue: null,
      changed: true,
      nativeEvent: "Enter",
    });
    expect(controller.getState().phase).toEqual({
      kind: "editing",
      initialValue: null,
      committedValue: "a",
    });
  });

  test("refuses with the message it gives once it has waited", async () => {
    const gate = Promise.withResolvers<undefined>();
    const field = textField({
      onBeforeCommit: async (event) => {
        await gate.promise;
        event.preventDefault({ text: "Taken", code: "duplicate" });
      },
    });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    controller.commit("enter", null);
    gate.resolve(undefined);
    await settle();
    expect(field.names()).not.toContain("onCommit");
    expect(controller.getState().refusal).toEqual({
      severity: "error",
      text: "Taken",
      code: "duplicate",
      source: "commit",
    });
    expect(controller.getState().phase.kind).toBe("editing");
    expect(controller.getState().revealed).toBe(true);
  });

  test("refuses with checkFailed when it rejects", async () => {
    const field = textField({
      onBeforeCommit: () => Promise.reject(new Error("offline")),
    });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    controller.commit("enter", null);
    await settle();
    expect(field.names()).not.toContain("onCommit");
    expect(controller.getState().refusal?.text).toBe(
      "This value could not be checked",
    );
  });

  test("ignores a refusal made after it settled", async () => {
    const held: { refuseLate: () => void } = { refuseLate: () => {} };
    const field = textField({
      onBeforeCommit: (event) => {
        held.refuseLate = () => {
          event.preventDefault("Too late");
        };
        return Promise.resolve();
      },
    });
    const { controller } = field;
    controller.focus(null);
    controller.commit("enter", null);
    await settle();
    held.refuseLate();
    expect(field.names()).toContain("onCommit");
    expect(controller.getState().refusal).toBeNull();
  });

  test("ignores the answer of a check that typing superseded", async () => {
    const gates = [
      Promise.withResolvers<undefined>(),
      Promise.withResolvers<undefined>(),
    ];
    let asked = 0;
    const field = textField({
      onBeforeCommit: () => gates[asked++]?.promise,
    });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    controller.commit("enter", null);
    controller.input(typed("ab"));
    expect(controller.getState().phase.kind).toBe("editing");

    gates[0]?.resolve(undefined);
    await settle();
    expect(field.names()).not.toContain("onCommit");

    controller.commit("enter", null);
    gates[1]?.resolve(undefined);
    await settle();
    expect(field.event("onCommit")).toMatchObject({ value: "ab" });
  });

  test("waits for the same check when asked to commit again", () => {
    const field = textField({ onBeforeCommit: () => new Promise(() => {}) });
    const { controller } = field;
    controller.focus(null);
    controller.commit("enter", null);
    expect(controller.commit("enter", null)).toEqual({ kind: "checking" });
    expect(field.names().filter((name) => name === "onBeforeCommit")).toEqual([
      "onBeforeCommit",
    ]);
  });

  test("ignores the answer after destroy", async () => {
    const gate = Promise.withResolvers<undefined>();
    const field = textField({ onBeforeCommit: () => gate.promise });
    const { controller } = field;
    controller.focus(null);
    controller.commit("enter", null);
    controller.destroy();
    gate.resolve(undefined);
    await settle();
    expect(field.names()).not.toContain("onCommit");
  });

  test("holds onBlur until it answers", async () => {
    const gate = Promise.withResolvers<undefined>();
    const field = textField({ onBeforeCommit: () => gate.promise });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    field.clear();
    controller.commit("enter", null);
    controller.blur("focusout");
    expect(field.names()).toEqual(["onBeforeCommit"]);
    expect(controller.getState().phase).toMatchObject({
      kind: "checking",
      leaving: true,
    });

    gate.resolve(undefined);
    await settle();
    expect(field.names()).toEqual(["onBeforeCommit", "onCommit", "onBlur"]);
    expect(field.event("onBlur")).toMatchObject({ nativeEvent: "focusout" });
    expect(controller.getState().phase.kind).toBe("idle");
  });

  test("on Tab, reports onCommit then onBlur, and the blur commits nothing more", async () => {
    const gate = Promise.withResolvers<undefined>();
    const field = textField({ onBeforeCommit: () => gate.promise });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    field.clear();
    controller.commit("tab", "Tab");
    expect(controller.getState().phase).toMatchObject({
      kind: "checking",
      trigger: "tab",
      leaving: true,
    });
    controller.blur("focusout");
    gate.resolve(undefined);
    await settle();
    expect(field.names()).toEqual(["onBeforeCommit", "onCommit", "onBlur"]);
    expect(field.event("onCommit")).toMatchObject({ trigger: "tab" });

    controller.blur("focusout again");
    expect(field.names()).toHaveLength(3);
  });

  test("ends the edit on a refusal after focus left, then onBlur", async () => {
    const gate = Promise.withResolvers<undefined>();
    const field = textField({
      onBeforeCommit: async (event) => {
        await gate.promise;
        event.preventDefault("Taken");
      },
    });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    field.clear();
    controller.blur("focusout");
    expect(controller.getState().phase).toMatchObject({
      kind: "checking",
      trigger: "blur",
      leaving: true,
    });
    gate.resolve(undefined);
    await settle();
    expect(field.names()).toEqual(["onBeforeCommit", "onBlur"]);
    expect(controller.getState().phase.kind).toBe("idle");
    expect(controller.getState().refusal?.text).toBe("Taken");
  });
});

describe("a controlled value", () => {
  test("starts the field, over defaultValue", () => {
    expect(
      textField({ value: "x", defaultValue: "y" }).controller.getState().value,
    ).toBe("x");
    expect(
      textField({ value: null, defaultValue: "y" }).controller.getState().value,
    ).toBeNull();
    expect(textField({ defaultValue: "y" }).controller.getState().value).toBe(
      "y",
    );
  });

  test("is adopted silently while idle, and validated", () => {
    const field = textField({ value: "a", validators: [requiredRule()] });
    const { controller } = field;
    controller.sync(null);
    expect(field.calls).toEqual([]);
    expect(controller.getState().value).toBeNull();
    expect(controller.getText()).toBe("");
    expect(controller.getState().validation).toMatchObject([
      { code: "required" },
    ]);
  });

  test("is held while the user types, and adopted once the edit ends", () => {
    const field = textField({ value: "a" });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("ab"));
    expect(controller.getState().value).toBe("ab");

    // The app did not take the value: its prop is still "a".
    controller.sync("a");
    expect(controller.getState().value).toBe("ab");
    expect(controller.getText()).toBe("ab");

    controller.commit("enter", null);
    field.clear();
    controller.sync("a");
    expect(field.calls).toEqual([]);
    expect(controller.getState().value).toBe("a");
    expect(controller.getText()).toBe("a");
    expect(controller.getState().phase).toMatchObject({
      kind: "editing",
      committedValue: "a",
    });
  });

  test("is held off while a check is pending", () => {
    const field = textField({
      value: "a",
      onBeforeCommit: () => new Promise(() => {}),
    });
    const { controller } = field;
    controller.focus(null);
    controller.commit("enter", null);
    controller.sync("z");
    expect(controller.getState().value).toBe("a");
  });
});

describe("setValue and reset", () => {
  test("change runs the change chain with the cause given, and no commit", () => {
    const field = textField();
    const { controller } = field;
    controller.focus(null);
    field.clear();
    controller.change("b", {
      source: "step",
      nativeEvent: "keydown ArrowUp",
      input: null,
    });
    expect(field.names()).toEqual(["onBeforeChange", "onChange", "onValidate"]);
    expect(field.event("onChange")).toMatchObject({
      value: "b",
      source: "step",
      nativeEvent: "keydown ArrowUp",
    });
    expect(controller.getState().phase).toMatchObject({
      kind: "editing",
      committedValue: null,
    });
  });

  test("setValue runs the change chain with source api", () => {
    const field = textField();
    field.controller.setValue("x");
    expect(field.names()).toEqual(["onBeforeChange", "onChange", "onValidate"]);
    expect(field.event("onChange")).toMatchObject({
      value: "x",
      source: "api",
      nativeEvent: null,
    });
  });

  test("reset returns to defaultValue, or null, with source api", () => {
    const withDefault = textField({ defaultValue: "d" });
    withDefault.controller.setValue("x");
    withDefault.clear();
    withDefault.controller.reset();
    expect(withDefault.controller.getState().value).toBe("d");
    expect(withDefault.event("onChange")).toMatchObject({
      value: "d",
      previousValue: "x",
      source: "api",
    });

    const plain = textField();
    plain.controller.setValue("x");
    plain.controller.reset();
    expect(plain.controller.getState().value).toBeNull();
  });

  test("reset cancels a reading still waiting", () => {
    const timers = fakeSchedule();
    const field = textField({ changeDelay: 300, schedule: timers.schedule });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    controller.reset();
    expect(timers.live()).toEqual([]);
    field.clear();
    timers.fire();
    expect(field.calls).toEqual([]);
  });
});

describe("a change delay", () => {
  test("fires onInput at once and reads the text once typing pauses", () => {
    const timers = fakeSchedule();
    const field = textField({ changeDelay: 300, schedule: timers.schedule });
    const { controller } = field;
    controller.focus(null);
    field.clear();
    controller.input(typed("a"));
    controller.input(typed("ab"));
    expect(field.names()).toEqual(["onInput", "onInput"]);
    expect(timers.live()).toHaveLength(1);
    expect(timers.timers.map((timer) => timer.delay)).toEqual([300, 300]);

    timers.fire();
    expect(field.names()).toEqual([
      "onInput",
      "onInput",
      "onBeforeChange",
      "onChange",
      "onValidate",
    ]);
    expect(field.event("onChange")).toMatchObject({
      value: "ab",
      previousText: "",
      text: "ab",
    });
  });

  test("reads at once on a commit, cancelling the timer", () => {
    const timers = fakeSchedule();
    const field = textField({ changeDelay: 300, schedule: timers.schedule });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    field.clear();
    controller.commit("enter", null);
    expect(field.names()).toEqual([
      "onBeforeChange",
      "onChange",
      "onValidate",
      "onBeforeCommit",
      "onCommit",
    ]);
    expect(timers.live()).toEqual([]);
  });

  test("reads at once on blur", () => {
    const timers = fakeSchedule();
    const field = textField({ changeDelay: 300, schedule: timers.schedule });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    controller.blur(null);
    expect(controller.getState().value).toBe("a");
    expect(timers.live()).toEqual([]);
  });

  test("is cancelled by destroy", () => {
    const timers = fakeSchedule();
    const field = textField({ changeDelay: 300, schedule: timers.schedule });
    field.controller.focus(null);
    field.controller.input(typed("a"));
    field.controller.destroy();
    expect(timers.live()).toEqual([]);
  });

  test("reads at once with no schedule to wait on", () => {
    const field = textField({ changeDelay: 300 });
    field.controller.focus(null);
    field.controller.input(typed("a"));
    expect(field.controller.getState().value).toBe("a");
  });
});

describe("an input method", () => {
  test("reports every update with onInput and reads once composition ends", () => {
    const field = textField();
    const { controller } = field;
    controller.focus(null);
    field.clear();
    controller.input(typed("k", true));
    controller.input(typed("か", true));
    expect(field.names()).toEqual(["onInput", "onInput"]);
    expect(field.event("onInput")).toMatchObject({
      input: { isComposing: true },
    });
    expect(controller.getState().value).toBeNull();

    controller.endComposition("compositionend");
    expect(field.names()).toEqual([
      "onInput",
      "onInput",
      "onBeforeChange",
      "onChange",
      "onValidate",
    ]);
    expect(field.event("onChange")).toMatchObject({
      value: "か",
      previousText: "",
      nativeEvent: "compositionend",
      input: { isComposing: false },
    });

    // A browser that fires the last input after compositionend.
    controller.input(typed("か"));
    expect(field.names()).toHaveLength(5);
  });

  test("ends a composition whose end was not reported at the next plain input", () => {
    const field = textField();
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("か", true));
    controller.input(typed("か"));
    expect(controller.getState().value).toBe("か");
  });

  test("puts back the text from before composing when the change is refused", () => {
    const field = textField({
      defaultValue: "a",
      onBeforeChange: (event) => {
        event.preventDefault();
      },
    });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("aか", true));
    controller.endComposition(null);
    expect(controller.getText()).toBe("a");
  });

  test("filterComposition asks the input's own filter alone, with the text from before composing", () => {
    const seen: { text: string; before: string }[] = [];
    const field = textField({
      filterInput: (edit, before) => {
        seen.push({ text: edit.text, before });
        return { kind: "replace", text: edit.text.toUpperCase(), caret: 2 };
      },
    });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("ab", true));
    field.clear();

    const decision = controller.filterComposition(typed("ab"), "");

    expect(decision).toEqual({ kind: "replace", text: "AB", caret: 2 });
    expect(seen).toEqual([{ text: "ab", before: "" }]);
    expect(field.names()).toEqual([]);
  });

  test("filterComposition allows the text of an input with no filter", () => {
    const { controller } = textField();
    expect(controller.filterComposition(typed("か"), "")).toEqual({
      kind: "allow",
    });
  });
});

describe("a request made from inside a handler", () => {
  test("runs once the current sequence ends", () => {
    let asked = false;
    const field = textField({
      onChange: () => {
        if (!asked) {
          asked = true;
          field.controller.setValue("z");
        }
      },
    });
    const { controller } = field;
    controller.focus(null);
    field.clear();
    controller.input(typed("a"));
    expect(field.names()).toEqual([
      "onInput",
      "onBeforeChange",
      "onChange",
      "onValidate",
      "onBeforeChange",
      "onChange",
      "onValidate",
    ]);
    expect(field.event("onChange")).toMatchObject({
      value: "z",
      previousValue: "a",
      source: "api",
    });
  });

  test("answers a commit with checking, then commits after", () => {
    const outcomes: unknown[] = [];
    const field = textField({
      onValidate: () => {
        outcomes.push(field.controller.commit("enter", null));
      },
    });
    const { controller } = field;
    controller.focus(null);
    field.clear();
    controller.input(typed("a"));
    expect(outcomes).toEqual([{ kind: "checking" }]);
    expect(field.names().slice(-2)).toEqual(["onBeforeCommit", "onCommit"]);
  });

  test("sees the state as the sequence has moved it", () => {
    const seen: (string | null)[] = [];
    const field = textField({
      onChange: () => {
        seen.push(field.controller.getState().value);
      },
    });
    field.controller.focus(null);
    field.controller.input(typed("a"));
    expect(seen).toEqual(["a"]);
  });
});

describe("listeners", () => {
  test("hear once from each request that changes the state", () => {
    const field = textField();
    const { controller } = field;
    let heard = 0;
    const unsubscribe = controller.subscribe(() => {
      heard++;
    });
    controller.focus(null);
    controller.input(typed("a"));
    expect(heard).toBe(2);

    controller.focus(null);
    controller.input(typed("a"));
    expect(heard).toBe(2);

    unsubscribe();
    controller.input(typed("ab"));
    expect(heard).toBe(2);
  });

  test("are not told about new options", () => {
    const field = textField();
    let heard = 0;
    field.controller.subscribe(() => {
      heard++;
    });
    field.controller.setOptions({
      defaultParse: textParser(),
      defaultFormat: formatText,
      messages: defaultFormsMessages,
    });
    expect(heard).toBe(0);
  });

  test("read the same messages until the state changes", () => {
    const field = textField({ validators: [requiredRule()] });
    const { controller } = field;
    const first = controller.getMessages();
    expect(controller.getMessages()).toBe(first);
    expect(first).toMatchObject([{ code: "required" }]);
    controller.setValue("a");
    expect(controller.getMessages()).not.toBe(first);
    expect(controller.getMessages()).toEqual([]);
  });
});

describe("the text's purpose", () => {
  /** A field writing "edit:" or "display:" before its value, by the context's purpose. */
  function purposeField() {
    return textField({
      defaultValue: "a",
      defaultFormat: (value, { purpose }) => `${purpose}:${value ?? ""}`,
      defaultParse: (text) => parsed(text.replace(/^\w+:/, "")),
    });
  }

  test("is display while idle and edit once focused", () => {
    const field = purposeField();
    const { controller } = field;
    expect(controller.getText()).toBe("display:a");
    controller.focus(null);
    expect(field.event("onFocus")).toMatchObject({ text: "edit:a" });
    expect(controller.getText()).toBe("edit:a");
  });

  test("an Enter commit reports the edit form, a blur the display form", () => {
    const field = purposeField();
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("edit:b"));
    controller.commit("enter", null);
    expect(field.event("onCommit")).toMatchObject({ text: "edit:b" });
    expect(controller.getText()).toBe("edit:b");

    controller.input(typed("edit:c"));
    controller.blur(null);
    expect(field.event("onBeforeCommit")).toMatchObject({ text: "edit:c" });
    expect(field.event("onCommit")).toMatchObject({ text: "display:c" });
    expect(field.event("onBlur")).toMatchObject({ text: "display:c" });
    expect(controller.getText()).toBe("display:c");
  });

  test("Tab commits in the edit form and the blur after it shows display", () => {
    const field = purposeField();
    const { controller } = field;
    controller.focus(null);
    controller.commit("tab", null);
    expect(field.event("onCommit")).toMatchObject({ text: "edit:a" });
    controller.blur(null);
    expect(field.event("onBlur")).toMatchObject({ text: "display:a" });
  });

  test("the input's own format receives the same purpose as the app's", () => {
    const field = textField({
      defaultValue: "a",
      defaultFormat: (value, { purpose }) => `${purpose}:${value ?? ""}`,
      format: (value, { defaultFormat }) => `[${defaultFormat(value)}]`,
    });
    expect(field.controller.getText()).toBe("[display:a]");
    field.controller.focus(null);
    expect(field.controller.getText()).toBe("[edit:a]");
  });
});

describe("validation", () => {
  test("runs at creation, shown only once revealed", () => {
    const field = textField({ validators: [requiredRule()] });
    const { controller } = field;
    expect(controller.getMessages()).toMatchObject([{ code: "required" }]);
    expect(shownMessages(controller.getState())).toEqual([]);
    controller.reveal();
    expect(shownMessages(controller.getState())).toMatchObject([
      { code: "required" },
    ]);
  });

  describe("showMessages", () => {
    function shownAfter(
      showMessages: FieldOptions<string>["showMessages"],
      steps: (controller: ReturnType<typeof textField>["controller"]) => void,
    ): boolean {
      const { controller } = textField({
        showMessages,
        validators: [requiredRule()],
      });
      steps(controller);
      return controller.getState().revealed;
    }
    const typing = (controller: ReturnType<typeof textField>["controller"]) => {
      controller.focus(null);
      controller.input(typed("a"));
    };
    const commit = (controller: ReturnType<typeof textField>["controller"]) => {
      typing(controller);
      controller.commit("enter", null);
    };

    test("touched: a commit reveals, typing does not", () => {
      expect(shownAfter("touched", typing)).toBe(false);
      expect(shownAfter("touched", commit)).toBe(true);
      expect(shownAfter(undefined, commit)).toBe(true);
    });

    test("input: the first change reveals, a change from the app does not", () => {
      expect(shownAfter("input", typing)).toBe(true);
      expect(
        shownAfter("input", (controller) => {
          controller.change("b", {
            source: "step",
            nativeEvent: null,
            input: null,
          });
        }),
      ).toBe(true);
      expect(
        shownAfter("input", (controller) => {
          controller.setValue("b");
        }),
      ).toBe(false);
    });

    test("submit: only reveal shows them", () => {
      expect(
        shownAfter("submit", (controller) => {
          commit(controller);
          controller.blur(null);
        }),
      ).toBe(false);
      expect(
        shownAfter("submit", (controller) => {
          commit(controller);
          controller.reveal();
        }),
      ).toBe(true);
    });

    test("always: shown from the start", () => {
      const { controller } = textField({
        showMessages: "always",
        validators: [requiredRule()],
      });
      expect(shownMessages(controller.getState(), "always")).toMatchObject([
        { code: "required" },
      ]);
    });
  });

  test("runs again on reveal", () => {
    let limit = 5;
    const field = textField({
      defaultValue: "abc",
      validators: [
        (value) => (value !== null && value.length > limit ? "Long" : null),
      ],
    });
    expect(field.controller.getMessages()).toEqual([]);
    limit = 2;
    field.controller.reveal();
    expect(field.controller.getMessages()).toMatchObject([{ text: "Long" }]);
  });

  test("a warning is shown but leaves the field valid", () => {
    const field = textField({
      validators: [
        (value) =>
          value === "admin" ? { text: "Reserved", severity: "warning" } : null,
      ],
    });
    field.controller.focus(null);
    field.controller.input(typed("admin"));
    expect(field.event("onValidate")).toMatchObject({
      valid: true,
      messages: [{ severity: "warning", text: "Reserved" }],
    });
    field.controller.commit("enter", null);
    expect(field.names()).toContain("onCommit");
  });
});

describe("details", () => {
  test("receive the change's cause, where the edit happened included", () => {
    const controller = createFieldController<string, { at: string }, string>({
      defaultParse: textParser(),
      defaultFormat: formatText,
      messages: defaultFormsMessages,
      details: (_current, _previous, cause) => ({
        at: `${cause.source}@${String(cause.input?.selectionStart ?? null)}`,
      }),
      onInput: (event) => {
        seen.push(`input ${event.at}`);
      },
      onChange: (event) => {
        seen.push(`change ${event.at}`);
      },
      onCommit: (event) => {
        seen.push(`commit ${event.at}`);
      },
    });
    const seen: string[] = [];
    controller.focus(null);
    controller.input({
      ...typed("ab"),
      input: {
        inputType: "insertText",
        data: "b",
        selectionStart: 1,
        selectionEnd: 1,
        isComposing: false,
      },
    });
    controller.commit("enter", null);

    expect(seen).toEqual([
      "input typing@1",
      "change typing@1",
      "commit typing@null",
    ]);
  });

  test("describe the value proposed in onBeforeChange, and the value held after", () => {
    const seen: string[] = [];
    const controller = createFieldController<string, { held: string }, string>({
      defaultParse: textParser(),
      defaultFormat: formatText,
      messages: defaultFormsMessages,
      defaultValue: "a",
      details: (current) => ({ held: current.value ?? "" }),
      onBeforeChange: (event) => {
        seen.push(`before ${event.held}`);
      },
      onChange: (event) => {
        seen.push(`change ${event.held}`);
      },
    });
    controller.pick("b", "picker", "picker", null);

    expect(seen).toEqual(["before b", "change b"]);
  });
});

describe("read", () => {
  test("reads text with the app's parse around the input's own, changing nothing", () => {
    const field = textField({
      defaultValue: "a",
      parse: (text, { defaultParse }) =>
        text === "none" ? parsed(null) : defaultParse(text),
    });
    const { controller } = field;
    const before = controller.getState();

    expect(controller.read("none")).toEqual({ kind: "value", value: null });
    expect(controller.read("b")).toEqual({ kind: "value", value: "b" });
    expect(controller.getState()).toBe(before);
    expect(field.names()).toEqual([]);
  });
});

describe("readOn commit", () => {
  test("leaves typing unread, onInput per keystroke, and reads on Enter", () => {
    const field = textField({ readOn: "commit" });
    const { controller } = field;
    controller.focus(null);
    field.clear();
    controller.input(typed("a"));
    controller.input(typed("ab"));
    expect(field.names()).toEqual(["onInput", "onInput"]);
    expect(controller.getState().draft).toEqual({
      kind: "text",
      text: "ab",
      reading: { kind: "pending" },
    });

    field.clear();
    expect(controller.commit("enter", "Enter")).toEqual({ kind: "accepted" });
    expect(field.names()).toEqual([
      "onBeforeChange",
      "onChange",
      "onValidate",
      "onBeforeCommit",
      "onCommit",
    ]);
    expect(field.event("onChange")).toMatchObject({
      value: "ab",
      previousText: "",
      source: "typing",
    });
  });

  test("reads on blur, then onBlur", () => {
    const field = textField({ readOn: "commit" });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    field.clear();
    controller.blur("focusout");
    expect(field.names()).toEqual([
      "onBeforeChange",
      "onChange",
      "onValidate",
      "onBeforeCommit",
      "onCommit",
      "onBlur",
    ]);
    expect(controller.getState().value).toBe("a");
  });

  test("holds no timer, even with a change delay", () => {
    const timers = fakeSchedule();
    const field = textField({
      readOn: "commit",
      changeDelay: 300,
      schedule: timers.schedule,
    });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    expect(timers.timers).toEqual([]);
  });

  test("reads once an input method ends composing only at the commit", () => {
    const field = textField({ readOn: "commit" });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("か", true));
    controller.endComposition("compositionend");
    expect(controller.getState().draft).toMatchObject({
      reading: { kind: "pending" },
    });
    controller.commit("enter", null);
    expect(controller.getState().value).toBe("か");
  });
});

describe("resolveText", () => {
  /** A field whose `resolveText` answers each text when the test says. */
  function resolvingField(options: Options = {}) {
    const asked: {
      text: string;
      answer: PromiseWithResolvers<ParseResult<string>>;
    }[] = [];
    const field = textField({
      readOn: "commit",
      resolveText: (text) => {
        const answer = Promise.withResolvers<ParseResult<string>>();
        asked.push({ text, answer });
        return answer.promise;
      },
      ...options,
    });
    /** Answers the request for `text` made last with `reading`. */
    const answer = async (reading: ParseResult<string>, index = -1) => {
      asked.at(index)?.answer.resolve(reading);
      await settle();
    };
    return { ...field, asked, answer };
  }

  test("answering at once reads the text in place of the parser, and read keeps the parser", () => {
    const field = textField({
      readOn: "commit",
      resolveText: (text) => parsed(text.toUpperCase()),
    });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("ab12"));
    expect(controller.commit("enter", null)).toEqual({ kind: "accepted" });
    expect(controller.getState().value).toBe("AB12");
    expect(controller.getText()).toBe("AB12");
    expect(controller.read("ab12")).toEqual({ kind: "value", value: "ab12" });
  });

  test("answering later, Enter waits in checking with the reading resolving, then changes and commits", async () => {
    const field = resolvingField();
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("ab12"));
    field.clear();
    expect(controller.commit("enter", "Enter")).toEqual({ kind: "checking" });
    expect(field.asked.map((request) => request.text)).toEqual(["ab12"]);
    expect(controller.getState().phase).toMatchObject({
      kind: "checking",
      trigger: "enter",
      leaving: false,
    });
    expect(controller.getState().draft).toMatchObject({
      text: "ab12",
      reading: { kind: "resolving" },
    });
    expect(field.names()).toEqual([]);

    await field.answer(parsed("AB12"));
    expect(field.names()).toEqual([
      "onBeforeChange",
      "onChange",
      "onValidate",
      "onBeforeCommit",
      "onCommit",
    ]);
    expect(field.event("onChange")).toMatchObject({
      value: "AB12",
      source: "typing",
    });
    expect(field.event("onCommit")).toMatchObject({
      trigger: "enter",
      value: "AB12",
      nativeEvent: "Enter",
    });
    expect(controller.getState().phase).toEqual({
      kind: "editing",
      initialValue: null,
      committedValue: "AB12",
    });
    expect(controller.getText()).toBe("AB12");
  });

  test("on Tab, the answer commits, then onBlur, and the blur commits nothing more", async () => {
    const field = resolvingField();
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("ab12"));
    field.clear();
    controller.commit("tab", "Tab");
    expect(controller.getState().phase).toMatchObject({
      kind: "checking",
      trigger: "tab",
      leaving: true,
    });
    controller.blur("focusout");
    expect(field.names()).toEqual([]);

    await field.answer(parsed("AB12"));
    expect(field.names()).toEqual([
      "onBeforeChange",
      "onChange",
      "onValidate",
      "onBeforeCommit",
      "onCommit",
      "onBlur",
    ]);
    expect(field.event("onCommit")).toMatchObject({ trigger: "tab" });
    expect(field.event("onBlur")).toMatchObject({ nativeEvent: "focusout" });
    expect(controller.getState().phase.kind).toBe("idle");

    controller.blur("focusout again");
    expect(field.names()).toHaveLength(6);
  });

  test("on blur, the answer commits, then onBlur", async () => {
    const field = resolvingField();
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("ab12"));
    field.clear();
    controller.blur("focusout");
    expect(controller.getState().phase).toMatchObject({
      kind: "checking",
      trigger: "blur",
      leaving: true,
    });

    await field.answer(parsed("AB12"));
    expect(field.names()).toEqual([
      "onBeforeChange",
      "onChange",
      "onValidate",
      "onBeforeCommit",
      "onCommit",
      "onBlur",
    ]);
    expect(field.event("onCommit")).toMatchObject({ trigger: "blur" });
    expect(controller.getState().phase.kind).toBe("idle");
  });

  test("an unreadable answer on Enter keeps focus and the text, and reveals why", async () => {
    const field = resolvingField({ defaultValue: "AB12" });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("zz"));
    field.clear();
    controller.commit("enter", null);

    await field.answer(unreadable("No record has the code “zz”"));
    expect(field.names()).toEqual(["onValidate"]);
    expect(field.event("onValidate")).toMatchObject({
      valid: false,
      value: "AB12",
      text: "zz",
    });
    const state = controller.getState();
    expect(state.value).toBe("AB12");
    expect(state.phase.kind).toBe("editing");
    expect(state.revealed).toBe(true);
    expect(shownMessages(state)).toMatchObject([
      { severity: "error", text: "No record has the code “zz”" },
    ]);
  });

  test("an unreadable answer on Tab ends the edit with the error, then onBlur", async () => {
    const field = resolvingField();
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("zz"));
    field.clear();
    controller.commit("tab", "Tab");
    controller.blur("focusout");

    await field.answer(unreadable("No record has the code “zz”"));
    expect(field.names()).toEqual(["onValidate", "onBlur"]);
    const state = controller.getState();
    expect(state.phase.kind).toBe("idle");
    expect(state.draft).toMatchObject({
      text: "zz",
      reading: { kind: "unreadable" },
    });
    expect(controller.getMessages()).toHaveLength(1);
  });

  test("a rejected answer reads as checkFailed", async () => {
    const field = textField({
      readOn: "commit",
      resolveText: () => Promise.reject(new Error("offline")),
    });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("ab12"));
    controller.commit("enter", null);
    await settle();
    expect(controller.getMessages()).toMatchObject([
      { text: defaultFormsMessages.checkFailed, code: "unreadable" },
    ]);
  });

  test("a newer edit supersedes the answer", async () => {
    const field = resolvingField();
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("ab"));
    controller.commit("enter", null);
    controller.input(typed("ab1"));
    expect(controller.getState().phase.kind).toBe("editing");
    expect(controller.getState().draft).toMatchObject({
      reading: { kind: "pending" },
    });
    field.clear();

    await field.answer(parsed("AB"), 0);
    expect(field.names()).toEqual([]);
    expect(controller.getState().value).toBeNull();

    controller.commit("enter", null);
    await field.answer(parsed("AB1"));
    expect(controller.getState().value).toBe("AB1");
  });

  test("Escape puts the committed text back and supersedes the answer", async () => {
    const field = resolvingField({ defaultValue: "AB12" });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("zz"));
    controller.commit("enter", null);
    field.clear();
    expect(controller.revert("Escape")).toBe(true);
    expect(controller.getText()).toBe("AB12");
    expect(controller.getState().phase.kind).toBe("editing");
    expect(field.event("onInput")).toMatchObject({ source: "revert" });

    await field.answer(parsed("ZZ"));
    expect(controller.getState().value).toBe("AB12");
    expect(field.names()).not.toContain("onChange");
  });

  test("a pick supersedes the answer, the value held picked included", async () => {
    const field = resolvingField({ defaultValue: "AB12" });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("zz"));
    controller.commit("enter", null);
    expect(controller.pick("AB12", "picker", "picker", null)).toEqual({
      kind: "accepted",
    });
    expect(controller.getState().draft).toEqual({ kind: "current" });
    field.clear();

    await field.answer(parsed("ZZ"));
    expect(field.names()).toEqual([]);
    expect(controller.getState().value).toBe("AB12");
  });

  test("a controlled value is held off until the answer settles", async () => {
    const field = resolvingField({ value: "AB12" });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("cd"));
    controller.commit("enter", null);
    controller.sync("EF34");
    expect(controller.getState().value).toBe("AB12");

    await field.answer(parsed("CD"));
    expect(controller.getState().value).toBe("CD");
    expect(field.event("onCommit")).toMatchObject({ value: "CD" });
  });

  test("a second commit while waiting asks nothing more", () => {
    const field = resolvingField();
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("ab"));
    controller.commit("enter", null);
    expect(controller.commit("tab", null)).toEqual({ kind: "checking" });
    expect(field.asked).toHaveLength(1);
  });

  test("a slow onBeforeCommit after the answer is waited for in turn", async () => {
    const gate = Promise.withResolvers<undefined>();
    const field = resolvingField({ onBeforeCommit: () => gate.promise });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("ab"));
    controller.commit("tab", null);
    controller.blur("focusout");
    field.clear();

    await field.answer(parsed("AB"));
    expect(field.names()).toEqual([
      "onBeforeChange",
      "onChange",
      "onValidate",
      "onBeforeCommit",
    ]);
    expect(controller.getState().phase).toMatchObject({
      kind: "checking",
      leaving: true,
    });

    gate.resolve(undefined);
    await settle();
    expect(field.names().slice(-2)).toEqual(["onCommit", "onBlur"]);
    expect(field.event("onBlur")).toMatchObject({ nativeEvent: "focusout" });
  });

  test("ignores the answer after destroy", async () => {
    const field = resolvingField();
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("ab"));
    controller.commit("enter", null);
    controller.destroy();
    field.clear();
    await field.answer(parsed("AB"));
    expect(field.names()).toEqual([]);
  });

  test("autofill waits as a quiet check, with no onFocus or onBlur", async () => {
    const field = resolvingField();
    const { controller } = field;
    expect(field.asked).toHaveLength(0);
    controller.input({ ...typed("ab"), source: "autofill" });
    expect(field.asked.map((request) => request.text)).toEqual(["ab"]);
    expect(controller.getState().phase).toMatchObject({
      kind: "checking",
      trigger: "autofill",
      leaving: true,
    });

    await field.answer(parsed("AB"));
    expect(field.names()).toEqual([
      "onInput",
      "onBeforeChange",
      "onChange",
      "onValidate",
      "onBeforeCommit",
      "onCommit",
    ]);
    expect(field.event("onCommit")).toMatchObject({ trigger: "autofill" });
    expect(controller.getState().phase.kind).toBe("idle");
  });
});

describe("restart", () => {
  test("starts the field over with the value, dropping text and hiding messages, with no event", () => {
    const field = textField({
      defaultValue: "ab",
      validators: [requiredRule()],
    });
    const { controller } = field;
    const listened: string[] = [];
    controller.subscribe(() => {
      listened.push("state");
    });
    controller.focus(null);
    controller.input(typed(""));
    controller.blur(null);
    expect(shownMessages(controller.getState())).not.toEqual([]);
    field.clear();
    listened.length = 0;

    controller.restart("cd");
    expect(field.names()).toEqual([]);
    expect(listened).toEqual(["state"]);
    expect(controller.getState()).toMatchObject({
      value: "cd",
      draft: { kind: "current" },
      revealed: false,
      phase: { kind: "idle" },
    });
    expect(controller.getText()).toBe("cd");
    expect(shownMessages(controller.getState())).toEqual([]);
  });

  test("asks the validators about the new value, keeping their messages hidden", () => {
    const field = textField({
      defaultValue: "ab",
      validators: [requiredRule()],
    });
    field.controller.restart(null);
    expect(field.controller.getMessages()).toMatchObject([
      { severity: "error", text: defaultFormsMessages.required },
    ]);
    expect(field.controller.getState().revealed).toBe(false);
  });

  test("keeps a focused field editing, both its values the new one", () => {
    const field = textField({ defaultValue: "ab" });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("abc"));
    controller.restart("x");
    expect(controller.getState().phase).toEqual({
      kind: "editing",
      initialValue: "x",
      committedValue: "x",
    });
  });

  test("drops a pending check, whose late answer commits nothing and fires nothing", async () => {
    const gate = Promise.withResolvers<undefined>();
    const field = textField({ onBeforeCommit: () => gate.promise });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    expect(controller.commit("enter", null)).toEqual({ kind: "checking" });
    field.clear();

    controller.restart("b");
    expect(controller.getState().phase.kind).toBe("editing");
    gate.resolve(undefined);
    await settle();
    expect(field.names()).toEqual([]);
    expect(controller.getState().value).toBe("b");
  });

  test("drops a resolveText reading, whose late answer changes nothing", async () => {
    const asked: PromiseWithResolvers<ParseResult<string>>[] = [];
    const field = textField({
      readOn: "commit",
      resolveText: () => {
        const answer = Promise.withResolvers<ParseResult<string>>();
        asked.push(answer);
        return answer.promise;
      },
    });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("ab12"));
    controller.commit("enter", null);
    expect(controller.getState().draft).toMatchObject({
      reading: { kind: "resolving" },
    });
    field.clear();

    controller.restart(null);
    asked[0]?.resolve(parsed("AB12"));
    await settle();
    expect(field.names()).toEqual([]);
    expect(controller.getState()).toMatchObject({
      value: null,
      draft: { kind: "current" },
    });
  });

  test("cancels a reading the change delay holds", () => {
    const timers = fakeSchedule();
    const field = textField({ changeDelay: 300, schedule: timers.schedule });
    const { controller } = field;
    controller.focus(null);
    controller.input(typed("a"));
    expect(timers.live()).toHaveLength(1);
    controller.restart(null);
    expect(timers.live()).toEqual([]);
  });
});

describe("revalidate", () => {
  test("asks the validators again and fires onValidate, with no change", () => {
    const outside = { taken: false };
    const field = textField({
      defaultValue: "ab",
      validators: [
        () => (outside.taken ? { severity: "error", text: "Taken" } : null),
      ],
    });
    const { controller } = field;
    const listened: string[] = [];
    controller.subscribe(() => {
      listened.push("state");
    });

    outside.taken = true;
    controller.revalidate();
    expect(field.names()).toEqual(["onValidate"]);
    expect(field.event("onValidate")).toMatchObject({
      value: "ab",
      previousValue: "ab",
      text: "ab",
      source: "api",
      valid: false,
    });
    expect(controller.getMessages()).toMatchObject([{ text: "Taken" }]);
    expect(listened).toEqual(["state"]);

    controller.revalidate();
    expect(field.names()).toEqual(["onValidate", "onValidate"]);
  });
});
