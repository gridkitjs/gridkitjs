import { useCallback, useLayoutEffect, useRef, type RefCallback } from "react";
import type { ColumnType } from "@gridkitjs/core";
import type { InputHandle } from "@gridkitjs/forms";

/** What the editor reads of a value box as it applies. */
export type OperandHandle = Pick<
  InputHandle<unknown>,
  "getError" | "revealMessages" | "focus"
>;

/** What every value box is drawn with. */
export interface OperandBoxProps {
  readonly type: ColumnType | undefined;
  /** The operand as the draft holds it, in canonical text. */
  readonly text: string;
  /** Its accessible name: "Value", or a `between`'s "From" or "To". */
  readonly label: string;
  /**
   * Whether OK found it missing its value: drawn in the error state,
   * described by `describedBy`, the message under the conditions.
   */
  readonly invalid: boolean;
  readonly describedBy: string | undefined;
  /** The `ref` of the control focus starts on, for the first condition's first box. */
  readonly focusRef: RefCallback<HTMLElement> | undefined;
  /** Hands the editor the box's handle, for OK to read and focus it. */
  readonly handleRef: RefCallback<OperandHandle>;
  readonly onChange: (text: string) => void;
}

/**
 * The parts of a value box every kind shares: its handle, and the text it
 * last handed the draft. The draft can change under the box, when the
 * column's filter set in code starts the editor again; the box then starts
 * over holding the new value, dropping what was typed, as reopening the
 * menu would. Its own changes it already shows.
 */
export function useOperandBox<V>(
  { text, handleRef, onChange }: OperandBoxProps,
  valueOf: (text: string) => V | null,
): {
  readonly handleRef: RefCallback<InputHandle<V>>;
  readonly change: (text: string) => void;
} {
  const handle = useRef<InputHandle<V> | null>(null);
  const handedOver = useRef(text);
  useLayoutEffect(() => {
    if (text !== handedOver.current) {
      handedOver.current = text;
      handle.current?.restart(valueOf(text));
    }
  });
  return {
    handleRef: useCallback(
      (instance: InputHandle<V> | null) => {
        handle.current = instance;
        handleRef(instance);
      },
      [handleRef],
    ),
    change: (next) => {
      handedOver.current = next;
      onChange(next);
    },
  };
}

/** The props every value box hands its forms input. */
export function controlProps({
  label,
  invalid,
  describedBy,
  focusRef,
}: OperandBoxProps) {
  return {
    className: "gridkit-filter-menu-value",
    "aria-label": label,
    invalid,
    "aria-describedby": describedBy,
    ref: focusRef,
  };
}
