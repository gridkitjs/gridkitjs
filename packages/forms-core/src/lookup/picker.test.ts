import { describe, expect, test } from "vitest";

import type { ChoiceOption } from "../choice/options";
import {
  PICKER_CLOSED,
  pickerReducer,
  type PickerAction,
  type PickerState,
} from "./picker";

type Option = ChoiceOption<number>;

const ab12: Option = { value: 1, label: "AB12", description: "Acme" };
const cd34: Option = { value: 2, label: "CD34", description: "Contoso" };
const ef56: Option = { value: 3, label: "EF56", description: "Fabrikam" };

const closed: PickerState<Option> = PICKER_CLOSED;

/** The picker after each action in turn, from `state`. */
function after(
  state: PickerState<Option>,
  ...actions: PickerAction<Option>[]
): PickerState<Option> {
  return actions.reduce(
    (current, action) => pickerReducer(current, action).state,
    state,
  );
}

function opened(
  multiple: boolean,
  keys: readonly number[] = [],
): PickerState<Option> {
  return after(closed, {
    type: "open",
    reason: "keyboard",
    multiple,
    keys,
    search: { text: "ac" },
  });
}

describe("pickerReducer", () => {
  test("open starts from the value's keys and the search, and reports the opening", () => {
    const step = pickerReducer(closed, {
      type: "open",
      reason: "button",
      multiple: true,
      keys: [1, 2],
      search: { text: "" },
    });
    expect(step.state).toEqual({
      kind: "open",
      reason: "button",
      multiple: true,
      keys: [1, 2],
      options: [],
      search: { text: "" },
    });
    expect(step.change).toEqual({ open: true, reason: "button" });
    expect(step.chosen).toBeNull();
  });

  test("with one value, open keeps one key", () => {
    const state = after(closed, {
      type: "open",
      reason: "keyboard",
      multiple: false,
      keys: [1, 2],
      search: {},
    });
    expect(state.kind === "open" && state.keys).toEqual([1]);
  });

  test("opening an open picker changes nothing", () => {
    const state = opened(false, [1]);
    const step = pickerReducer(state, {
      type: "open",
      reason: "button",
      multiple: true,
      keys: [],
      search: {},
    });
    expect(step.state).toBe(state);
    expect(step.change).toBeNull();
  });

  test("every action but open leaves a closed picker closed", () => {
    const actions: PickerAction<Option>[] = [
      { type: "search", id: "text", text: "a" },
      { type: "select", options: [ab12] },
      { type: "toggle", options: [ab12] },
      { type: "remove", keys: [1] },
      { type: "choose", options: [ab12] },
      { type: "cancel", reason: "cancel" },
    ];
    for (const action of actions) {
      const step = pickerReducer(closed, action);
      expect(step.state).toBe(closed);
      expect(step.change).toBeNull();
      expect(step.chosen).toBeNull();
    }
  });

  test("search sets one field's text and keeps the others", () => {
    const state = after(opened(false), {
      type: "search",
      id: "city",
      text: "Sko",
    });
    expect(state.kind === "open" && state.search).toEqual({
      text: "ac",
      city: "Sko",
    });
  });

  test("search with the same text changes nothing", () => {
    const state = opened(false);
    const step = pickerReducer(state, {
      type: "search",
      id: "text",
      text: "ac",
    });
    expect(step.state).toBe(state);
  });

  test("select replaces the keys with one value, keeping the first option", () => {
    const state = after(opened(false, [3]), {
      type: "select",
      options: [cd34, ab12],
    });
    expect(state).toMatchObject({ keys: [2], options: [cd34] });
  });

  test("select replaces the keys with several values, once per key", () => {
    const state = after(opened(true, [3]), {
      type: "select",
      options: [cd34, ab12, cd34],
    });
    expect(state).toMatchObject({ keys: [2, 1], options: [cd34, ab12] });
  });

  test("toggle with several values ticks and unticks in the order chosen", () => {
    const state = after(
      opened(true, [3]),
      { type: "toggle", options: [ab12, cd34] },
      { type: "toggle", options: [ef56] },
    );
    expect(state).toMatchObject({ keys: [1, 2], options: [ab12, cd34] });
  });

  test("toggle with one value replaces the key, or clears it when it is the one chosen", () => {
    const replaced = after(opened(false, [3]), {
      type: "toggle",
      options: [ab12],
    });
    expect(replaced).toMatchObject({ keys: [1], options: [ab12] });
    const cleared = after(replaced, { type: "toggle", options: [ab12] });
    expect(cleared).toMatchObject({ keys: [], options: [] });
    expect(pickerReducer(cleared, { type: "toggle", options: [] }).state).toBe(
      cleared,
    );
  });

  test("remove unticks keys and forgets their options", () => {
    const state = after(
      opened(true, [3]),
      { type: "toggle", options: [ab12, cd34] },
      { type: "remove", keys: [3, 1] },
    );
    expect(state).toMatchObject({ keys: [2], options: [cd34] });
  });

  test("choose with several values commits what is chosen and closes", () => {
    const state = after(opened(true, [3]), {
      type: "toggle",
      options: [ab12],
    });
    const step = pickerReducer(state, { type: "choose" });
    expect(step.state).toBe(PICKER_CLOSED);
    expect(step.change).toEqual({ open: false, reason: "picker" });
    expect(step.chosen).toEqual({ keys: [3, 1], options: [ab12] });
  });

  test("choose with several values commits none chosen as an empty choice", () => {
    const state = after(opened(true, [3]), { type: "remove", keys: [3] });
    const step = pickerReducer(state, { type: "choose" });
    expect(step.chosen).toEqual({ keys: [], options: [] });
  });

  test("choose with one value and no key chosen changes nothing", () => {
    const state = opened(false);
    const step = pickerReducer(state, { type: "choose" });
    expect(step.state).toBe(state);
    expect(step.change).toBeNull();
    expect(step.chosen).toBeNull();
  });

  test("choose with options chooses them: a row double-clicked", () => {
    const step = pickerReducer(opened(false, [3]), {
      type: "choose",
      options: [cd34],
    });
    expect(step.chosen).toEqual({ keys: [2], options: [cd34] });
    expect(step.change).toEqual({ open: false, reason: "picker" });
  });

  test("choose keeps a value's key whose option is not known", () => {
    const step = pickerReducer(opened(false, [3]), { type: "choose" });
    expect(step.chosen).toEqual({ keys: [3], options: [] });
  });

  test("cancel closes with nothing chosen, telling why", () => {
    for (const reason of ["cancel", "parent", "disabled"] as const) {
      const step = pickerReducer(opened(true, [1]), {
        type: "cancel",
        reason,
      });
      expect(step.state).toBe(PICKER_CLOSED);
      expect(step.change).toEqual({ open: false, reason });
      expect(step.chosen).toBeNull();
    }
  });
});
