import {
  moveActive,
  type DisabledOptions,
  type NavigableRow,
  type PopupOpenReason,
} from "@gridkitjs/forms-core";
import type { AttachedListbox, ChoiceAnnouncer } from "@gridkitjs/forms-dom";
import { useCallback, useLayoutEffect, useRef } from "react";

/** What asked for the popup, for where its active option starts. */
interface Opening {
  readonly reason: PopupOpenReason;
  readonly key: string | null;
  readonly altKey: boolean;
}

/**
 * Where the active option starts as the popup opens. A select-only
 * control opens on the chosen option, else the first (Home and End on
 * the first and last; a printable key leaves it to type-ahead). A search
 * box opens on the row typing makes active (`typedRow`), on the chosen
 * option or the first or last with ↓ or ↑, on the chosen option from a
 * press, and on nothing with Alt+↓ or F4.
 */
function openingRow(
  opening: Opening,
  searchable: boolean,
  rows: readonly NavigableRow[],
  chosen: number | null,
  typedRow: () => number | null,
  disabledOptions: DisabledOptions,
): number | null {
  const first = (): number | null =>
    moveActive(rows, null, { kind: "first" }, disabledOptions);
  const last = (): number | null =>
    moveActive(rows, null, { kind: "last" }, disabledOptions);
  if (opening.reason === "typing") {
    return searchable ? typedRow() : null;
  }
  if (!searchable) {
    switch (opening.key) {
      case "Home":
        return first();
      case "End":
        return last();
      default:
        return chosen ?? first();
    }
  }
  if (opening.key === "ArrowDown" && !opening.altKey) {
    return chosen ?? first();
  }
  if (opening.key === "ArrowUp") {
    return chosen ?? last();
  }
  return opening.reason === "button" ? chosen : null;
}

/** What `useListActivation` reads, on every render. */
export interface ListActivationProps {
  /** The listbox while the popup shows it, else `null`. */
  readonly listbox: AttachedListbox | null;
  /** The query the list has settled on, or `null` while a source answers it. */
  readonly settled: string | null;
  readonly searchable: boolean;
  readonly rows: readonly NavigableRow[];
  readonly chosenRow: number | null;
  /** Typing makes the first match active; not when free text is the value. */
  readonly typingHighlights: boolean;
  /**
   * The row typing makes active in place of the first match, given the
   * query: a lookup's record whose code is the query, else none.
   */
  readonly typingRow?: ((query: string) => number | null) | undefined;
  readonly disabledOptions: DisabledOptions;
  /** How many options the query leaves, announced as it settles. */
  readonly resultCount: number;
  readonly announcer: () => ChoiceAnnouncer | null;
}

/** What `useListActivation` gives the input. */
export interface ListActivation {
  /** The combobox asked for the popup, with the key that asked. */
  readonly request: (
    reason: PopupOpenReason,
    nativeEvent: Event | null,
  ) => void;
  /** The popup opened, for `reason` unless a request said more. */
  readonly opened: (reason: PopupOpenReason) => void;
}

/**
 * The active option of a choice list: set as the popup opens, from what
 * opened it, and again each time the search settles on new options, which
 * it announces.
 */
export function useListActivation({
  listbox,
  settled,
  searchable,
  rows,
  chosenRow,
  typingHighlights,
  typingRow,
  disabledOptions,
  resultCount,
  announcer,
}: ListActivationProps): ListActivation {
  const opening = useRef<Opening | null>(null);
  const activatedQuery = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (listbox === null || settled === null) {
      return;
    }
    const typedRow = (): number | null => {
      if (settled === "" || !typingHighlights) {
        return null;
      }
      return typingRow === undefined
        ? moveActive(rows, null, { kind: "first" }, disabledOptions)
        : typingRow(settled);
    };
    const opened = opening.current;
    if (opened !== null) {
      opening.current = null;
      activatedQuery.current = settled;
      listbox.activate(
        openingRow(
          opened,
          searchable,
          rows,
          chosenRow,
          typedRow,
          disabledOptions,
        ),
        opened.reason === "typing" ? "typing" : "open",
      );
    } else if (settled !== activatedQuery.current) {
      activatedQuery.current = settled;
      listbox.activate(typedRow(), "typing");
    } else {
      return;
    }
    if (settled !== "") {
      announcer()?.results(settled, resultCount);
    }
  }, [
    listbox,
    settled,
    searchable,
    rows,
    chosenRow,
    typingHighlights,
    typingRow,
    disabledOptions,
    resultCount,
    announcer,
  ]);

  const request = useCallback(
    (reason: PopupOpenReason, nativeEvent: Event | null): void => {
      opening.current = {
        reason,
        key: nativeEvent instanceof KeyboardEvent ? nativeEvent.key : null,
        altKey: nativeEvent instanceof KeyboardEvent && nativeEvent.altKey,
      };
    },
    [],
  );
  const opened = useCallback((reason: PopupOpenReason): void => {
    opening.current ??= { reason, key: null, altKey: false };
    activatedQuery.current = null;
  }, []);
  return { request, opened };
}
