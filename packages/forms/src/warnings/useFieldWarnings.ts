import type { FieldMessageInput } from "@gridkitjs/forms-core";
import { useLayoutEffect, useMemo, useRef } from "react";
import type { FieldChangeEvent, FieldCommitEvent } from "../events";
import { messageList } from "../messageList";
import { useWarningField, type WarnOn } from "./useWarningField";
import type { WarningRule, WarningStore } from "./warningStore";

/** How one input's warnings run, without a form library. */
export interface FieldWarningsOptions<V> {
  /** From `useWarnings`. */
  readonly store: WarningStore;
  /** The field's name in the store, unique in the form. */
  readonly name: string;
  readonly rules: readonly WarningRule<V>[];
  /** `"commit"` by default. */
  readonly warnOn?: WarnOn | undefined;
  /**
   * The field's value: the app's, for a controlled input, or the one it
   * starts with. `check()` reads it for a field never changed. A new value
   * the input did not hand over clears the field's warnings.
   */
  readonly value?: V | null | undefined;
  /** The app's own handlers, called after the warnings' own. */
  readonly onChange?:
    ((event: FieldChangeEvent<Readonly<V>>) => void) | undefined;
  readonly onCommit?:
    ((event: FieldCommitEvent<Readonly<V>>) => void) | undefined;
  /** The app's own messages, shown beside the warnings. */
  readonly message?:
    FieldMessageInput | readonly FieldMessageInput[] | undefined;
}

/** What `useFieldWarnings` gives an input, to spread onto it. */
export interface FieldWarningsProps<V> {
  readonly message: readonly FieldMessageInput[] | undefined;
  readonly onChange: (event: FieldChangeEvent<Readonly<V>>) => void;
  readonly onCommit: (event: FieldCommitEvent<Readonly<V>>) => void;
}

/**
 * Runs one input's warning rules in `store` and shows their warnings as
 * the input's `warning` messages, for a form with no form library. The
 * rules run on `warnOn`, and read `undefined` as the form's values: there
 * is no form state to read. A warning never blocks a submit.
 */
export function useFieldWarnings<V>(
  options: FieldWarningsOptions<V>,
): FieldWarningsProps<V> {
  const { store, name, rules, warnOn = "commit" } = options;
  const value = options.value ?? null;
  const { messages, hold, run } = useWarningField<V, undefined>({
    store,
    name,
    rules,
    value,
    values: () => undefined,
  });

  // The value the field holds as far as its warnings know: the last one
  // the input handed over, or one set from elsewhere.
  const held = useRef(value);
  useLayoutEffect(() => {
    if (!Object.is(held.current, value)) {
      held.current = value;
      store.clear(name);
    }
  }, [store, name, value]);

  const appMessage = options.message;
  const message = useMemo(() => {
    const all = [...messageList(appMessage), ...messages];
    return all.length === 0 ? undefined : all;
  }, [appMessage, messages]);

  return {
    message,
    onChange: (event) => {
      held.current = event.value;
      (warnOn === "change" ? run : hold)(event.value);
      options.onChange?.(event);
    },
    onCommit: (event) => {
      held.current = event.value;
      (warnOn === "commit" ? run : hold)(event.value);
      options.onCommit?.(event);
    },
  };
}
