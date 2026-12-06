import type {
  ChangeSource,
  FieldController,
  PopupCloseReason,
  QueryChangeEvent,
} from "@gridkitjs/forms-core";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { queryOf } from "./useChoiceField";

/** A search box's query held apart from the field: a choice input with several values. */
export interface QueryText {
  /** The query, as the last render drew it. */
  readonly text: string;
  /** The query now, between renders. */
  readonly read: () => string;
  /** Sets the query, writing it into `input`, the box. */
  readonly write: (text: string, input: HTMLInputElement | null) => void;
}

/**
 * The query of a search box whose text is not the field's: the field
 * holds several values as chips, and the box only searches.
 */
export function useQueryText(): QueryText {
  const typed = useRef("");
  const [text, setText] = useState("");
  const read = useCallback(() => typed.current, []);
  const write = useCallback((next: string, input: HTMLInputElement | null) => {
    if (input !== null && input.value !== next) {
      input.value = next;
    }
    typed.current = next;
    setText(next);
  }, []);
  return { text, read, write };
}

function changeSourceOf(event: Event): ChangeSource {
  if (event instanceof InputEvent) {
    if (event.inputType === "insertFromPaste") {
      return "paste";
    }
    if (event.inputType === "insertFromDrop") {
      return "drop";
    }
  }
  return "typing";
}

/** What `useChoiceQuery` reads, on every render. */
export interface ChoiceQueryProps<V, D extends object> {
  readonly searchable: boolean;
  /** The search box's text is the field's draft: one value. */
  readonly searchText: boolean;
  /** Free text left in the box stays as the list closes on leaving, for the commit on leaving. */
  readonly keepsFreeText: boolean;
  readonly controller: FieldController<V, D, Event>;
  /** The field's draft as the last render drew it. */
  readonly draft: string;
  /** The query held apart from the field, with several values. */
  readonly typed: QueryText;
  readonly control: HTMLElement | null;
  readonly onQueryChange:
    ((event: QueryChangeEvent<Event>) => void) | undefined;
  /** The query changed, after `onQueryChange` heard it. */
  readonly onQuery: (query: string, source: ChangeSource) => void;
}

/** What `useChoiceQuery` gives the input. */
export interface ChoiceQuery {
  /** The query, as this render draws it. */
  readonly query: string;
  /** The query now, between renders. */
  readonly current: () => string;
  /** Tells `onQueryChange` the query, when it changed since it last heard. */
  readonly report: (source: ChangeSource, nativeEvent: Event | null) => void;
  /** Sets the query held apart from the field. */
  readonly setTyped: (
    text: string,
    source: ChangeSource,
    nativeEvent: Event | null,
  ) => void;
  /** Drops the query as the list closes for `reason`. */
  readonly drop: (reason: PopupCloseReason) => void;
}

/**
 * A choice input's search text: the field's draft with one value, or with
 * several a query of its own, read from the search box's `input` listener
 * (a layout effect that removes it), which is heard before the combobox
 * hears the same input open the list.
 */
export function useChoiceQuery<V, D extends object>({
  searchable,
  searchText,
  keepsFreeText,
  controller,
  draft,
  typed,
  control,
  onQueryChange,
  onQuery,
}: ChoiceQueryProps<V, D>): ChoiceQuery {
  const last = useRef("");
  // No control while rendering on the server, where `HTMLInputElement`
  // does not exist.
  const input =
    !searchText && control !== null && control instanceof HTMLInputElement
      ? control
      : null;

  const current = (): string =>
    searchText ? queryOf(controller.getState()) : typed.read();

  const report = (source: ChangeSource, nativeEvent: Event | null): void => {
    const query = current();
    const previousQuery = last.current;
    if (query === previousQuery) {
      return;
    }
    last.current = query;
    onQueryChange?.({ query, previousQuery, source, nativeEvent });
    onQuery(query, source);
  };

  const setTyped = (
    text: string,
    source: ChangeSource,
    nativeEvent: Event | null,
  ): void => {
    typed.write(text, input);
    report(source, nativeEvent);
  };

  const drop = (reason: PopupCloseReason): void => {
    const dropped = reason === "picker" ? "picker" : "revert";
    if (searchText) {
      const state = controller.getState();
      const keepsText =
        keepsFreeText && (reason === "blur" || reason === "outside");
      if (queryOf(state) !== "" && !keepsText) {
        controller.change(state.value, {
          source: "revert",
          nativeEvent: null,
          input: null,
        });
      }
      report(dropped, null);
    } else if (searchable && typed.read() !== "") {
      setTyped("", dropped, null);
    }
  };

  const latestSetTyped = useRef(setTyped);
  useLayoutEffect(() => {
    latestSetTyped.current = setTyped;
  });
  useLayoutEffect(() => {
    if (input === null) {
      return undefined;
    }
    const events = new AbortController();
    const read = (event: Event): void => {
      if (event instanceof InputEvent && event.isComposing) {
        return;
      }
      latestSetTyped.current(input.value, changeSourceOf(event), event);
    };
    input.addEventListener("input", read, { signal: events.signal });
    input.addEventListener("compositionend", read, { signal: events.signal });
    return () => {
      events.abort();
    };
  }, [input]);

  return {
    query: searchable ? (searchText ? draft : typed.text) : "",
    current,
    report,
    setTyped,
    drop,
  };
}
