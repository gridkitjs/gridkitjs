import type { FieldMessage, FieldMessageInput } from "@gridkitjs/forms-core";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import type { WarningRule, WarningStore } from "./warningStore";

/** When a field's warning rules run: on each change, or on commit. */
export type WarnOn = "change" | "commit";

interface WarningFieldOptions<V, Values> {
  /** No store: no rules run and no warnings show. */
  readonly store: WarningStore | undefined;
  readonly name: string;
  readonly rules: readonly WarningRule<V, Values>[] | undefined;
  /** The value rules read until a run hands them a newer one. */
  readonly value: V | null;
  /** The form's values, read at each run. */
  readonly values: () => Values;
}

interface WarningField<V> {
  /** The field's warnings, as messages for its input's `message`. */
  readonly messages: readonly FieldMessageInput[];
  /** Notes `value` as the one the rules read from now on, without running them. */
  readonly hold: (value: V | null) => void;
  /** Runs the rules on `value`, which they read from now on. */
  readonly run: (value: V | null) => void;
}

const NO_MESSAGES: readonly FieldMessage[] = [];

function subscribeToNothing(): () => void {
  return () => undefined;
}

/** A store's message as an input's `message` entry. */
function toMessageInput(message: FieldMessage): FieldMessageInput {
  return message.code === null
    ? { text: message.text, severity: message.severity }
    : { text: message.text, severity: message.severity, code: message.code };
}

/**
 * Registers one field's warning rules in `store` while the field is in the
 * page, and gives its warnings. The rules and the values are read at each
 * run, so a field may pass new ones on every render.
 */
export function useWarningField<V, Values>({
  store,
  name,
  rules,
  value,
  values,
}: WarningFieldOptions<V, Values>): WarningField<V> {
  const latest = useRef({ rules, values, value });
  useLayoutEffect(() => {
    latest.current.rules = rules;
    latest.current.values = values;
  });
  useLayoutEffect(() => {
    latest.current.value = value;
  }, [value]);

  useLayoutEffect(() => {
    if (store === undefined) {
      return undefined;
    }
    return store.register<V, Values>(name, {
      get rules() {
        return latest.current.rules ?? [];
      },
      read: () => ({
        value: latest.current.value,
        values: latest.current.values(),
      }),
    });
  }, [store, name]);

  const shown = useSyncExternalStore(
    store?.subscribe ?? subscribeToNothing,
    () => store?.get(name) ?? NO_MESSAGES,
    () => NO_MESSAGES,
  );
  const messages = useMemo(() => shown.map(toMessageInput), [shown]);

  const hold = useCallback((next: V | null) => {
    latest.current.value = next;
  }, []);
  const run = useCallback(
    (next: V | null) => {
      latest.current.value = next;
      store?.run(name);
    },
    [store, name],
  );
  return { messages, hold, run };
}
