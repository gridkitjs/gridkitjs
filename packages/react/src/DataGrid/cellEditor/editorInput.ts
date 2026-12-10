import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { CellEditDraft, ColumnType } from "@gridkitjs/core";
import type { InputHandle } from "@gridkitjs/forms";
import { typeIntoInput } from "@gridkitjs/forms/renderer";

/** What every built-in editor is drawn with. */
export interface EditorInputProps {
  readonly type: ColumnType | undefined;
  /** The cell's value as `dataSource` holds it now. */
  readonly value: unknown;
  readonly draft: CellEditDraft;
  /** The column's header text, the input's accessible name. */
  readonly label: string;
  /** The message's id while the last commit was refused, else `undefined`. */
  readonly errorId: string | undefined;
  readonly setDraft: (draft: CellEditDraft) => void;
  /**
   * Called once, when the input is drawn and attached, with the control
   * focus starts on, for the editor to focus with its value selected.
   */
  readonly onReady: (control: HTMLElement | null) => void;
}

/** How an editor's input stands for the cell: its value for a cell's, and its draft. */
export interface EditorReading<V> {
  readonly valueOf: (cell: unknown) => V | null;
  /** What the input holds now, as the edit's draft. */
  readonly draftOf: (input: InputHandle<V>) => CellEditDraft;
}

/**
 * The draft of an input holding a value: that value, as the cell takes it,
 * or `unreadable` while the input holds text it cannot read, which a commit
 * refuses rather than reading as blank.
 */
export function valueDraft<V>(
  input: InputHandle<V>,
  cellOf: (value: V | null) => unknown,
): CellEditDraft {
  return input.getError() === null
    ? { kind: "value", value: cellOf(input.getValue()) }
    : { kind: "unreadable" };
}

/**
 * What a built-in editor hands its forms input, which holds the edit
 * uncontrolled while the draft follows it.
 *
 * The input starts from the draft the edit started with: the cell's value,
 * or empty for an edit started by Backspace or Delete. An edit started by
 * typing a character starts on the cell's value, selected, and types the
 * character into the input's own pipeline, which reads it as a key press
 * would (a fixed-decimal amount moves to its decimals on the separator).
 * Each change to the value, or to whether the input can read its text,
 * becomes the draft. While the draft is untouched, a change to the cell's
 * value starts the input over on it.
 */
export function useEditorInput<V>(
  { value, draft, setDraft, onReady }: EditorInputProps,
  { valueOf, draftOf }: EditorReading<V>,
) {
  const handle = useRef<InputHandle<V> | null>(null);
  const [start] = useState(draft);
  const [defaultValue] = useState(() => {
    switch (start.kind) {
      case "current":
        return valueOf(value);
      case "text":
        return start.text === "" ? null : valueOf(value);
      case "value":
        return valueOf(start.value);
      case "unreadable":
        return null;
    }
  });
  const started = useRef(false);
  const shown = useRef(value);
  const begin = useRef<() => void>(() => undefined);

  useLayoutEffect(() => {
    begin.current = () => {
      const input = handle.current;
      if (started.current || input === null || input.element === null) {
        return;
      }
      started.current = true;
      onReady(input.element);
      if (start.kind === "text" && start.text !== "") {
        typeIntoInput(input, start.text);
      }
      if (start.kind !== "current") {
        setDraft(draftOf(input));
      }
    };
  });

  useLayoutEffect(() => {
    if (draft.kind === "current" && !Object.is(value, shown.current)) {
      shown.current = value;
      handle.current?.restart(valueOf(value));
    }
  });

  const sync = () => {
    const input = handle.current;
    if (input !== null) {
      setDraft(draftOf(input));
    }
  };
  return {
    defaultValue,
    // An input hands over a handle as it mounts and again once its control
    // is in the page; the start waits for the commit that attaches the
    // control's behaviour, which typing goes through.
    handleRef: useCallback((instance: InputHandle<V> | null) => {
      handle.current = instance;
      if (instance !== null && !started.current) {
        queueMicrotask(() => {
          begin.current();
        });
      }
    }, []),
    onChange: sync,
    onValidate: sync,
  };
}

/** The props every built-in editor hands its forms input. */
export function controlProps({ label, errorId }: EditorInputProps) {
  return {
    className: "gridkit-cell-editor-input",
    "aria-label": label,
    invalid: errorId !== undefined,
    "aria-describedby": errorId,
  };
}
