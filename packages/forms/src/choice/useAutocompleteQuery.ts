import type { ChangeSource, FieldState } from "@gridkitjs/forms-core";
import { useCallback, useRef, useState } from "react";
import { writeCompletion } from "./inlineCompletion";

/** The typed text and the label an inline completion made of it. */
interface Written {
  readonly typed: string;
  readonly full: string;
}

/** What changed the value, other than typing. */
interface ChangeCause {
  readonly source: ChangeSource;
  readonly nativeEvent: Event | null;
}

/** What `useAutocompleteQuery` gives the autocomplete. */
export interface AutocompleteQuery {
  /** The query a state shows: its text, less an inline completion's part. */
  readonly queryOf: (state: FieldState<string>) => string;
  /** The completion the last render drew, or `null`. */
  readonly written: Written | null;
  /**
   * An edit reached the field: whether it is the user's, not the
   * completion's own writing. A user's edit drops the completion.
   */
  readonly heardInput: (
    source: ChangeSource,
    nativeEvent: Event | null,
  ) => boolean;
  /** A change that was not typing (a pick, a clear, a revert): it drops the completion. */
  readonly heardChange: (
    source: ChangeSource,
    nativeEvent: Event | null,
  ) => void;
  /** The change heard since the last render, taken once. */
  readonly takeCause: () => ChangeCause | null;
  /** The last edit typed text, which a completion may follow. */
  readonly typedText: () => boolean;
  /**
   * Writes `remainder` after `query` in `input`, as a completion; with
   * `null`, only marks the typing as answered.
   */
  readonly complete: (
    input: HTMLInputElement,
    query: string,
    remainder: string | null,
  ) => void;
  /** The query `next` replaces, or `null` when it is the one last told. */
  readonly moved: (next: string) => string | null;
}

/**
 * An autocomplete's query: the box's text, less the part an inline
 * completion wrote, with what changed it since the app last heard.
 */
export function useAutocompleteQuery(initialQuery: string): AutocompleteQuery {
  const [written, setWrittenState] = useState<Written | null>(null);
  const writtenNow = useRef<Written | null>(null);
  const completing = useRef(false);
  const typed = useRef(false);
  const cause = useRef<ChangeCause | null>(null);
  const told = useRef(initialQuery);

  const setWritten = useCallback((next: Written | null): void => {
    if (writtenNow.current !== next) {
      writtenNow.current = next;
      setWrittenState(next);
    }
  }, []);
  const queryOf = useCallback((state: FieldState<string>): string => {
    if (state.draft.kind !== "text") {
      return state.value ?? "";
    }
    const completion = writtenNow.current;
    return completion?.full === state.draft.text
      ? completion.typed
      : state.draft.text;
  }, []);

  return {
    queryOf,
    written,
    heardInput: (source, nativeEvent) => {
      if (completing.current) {
        return false;
      }
      typed.current =
        source === "typing" &&
        nativeEvent instanceof InputEvent &&
        nativeEvent.inputType === "insertText";
      setWritten(null);
      return true;
    },
    heardChange: (source, nativeEvent) => {
      setWritten(null);
      cause.current = { source, nativeEvent };
    },
    takeCause: () => {
      const taken = cause.current;
      cause.current = null;
      return taken;
    },
    typedText: () => typed.current,
    complete: (input, query, remainder) => {
      typed.current = false;
      if (remainder === null) {
        return;
      }
      // Set first, so the text the completion writes reads as this query.
      setWritten({ typed: query, full: query + remainder });
      completing.current = true;
      try {
        writeCompletion(input, remainder);
      } finally {
        completing.current = false;
      }
    },
    moved: (next) => {
      const previous = told.current;
      if (next === previous) {
        return null;
      }
      told.current = next;
      return previous;
    },
  };
}
