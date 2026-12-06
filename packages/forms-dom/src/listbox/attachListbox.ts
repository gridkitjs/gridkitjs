import {
  isLandingRow,
  moveActive,
  moveInTree,
  typeaheadRow,
  type ActiveMove,
  type DisabledOptions,
  type TreeMove,
  type TypeaheadRow,
} from "@gridkitjs/forms-core";
import { writingDirection } from "../writingDirection";

/**
 * How the active row is shown to assistive technology:
 * `"active-descendant"` keeps focus on a combobox, whose
 * `aria-activedescendant` points at the row; `"roving"` gives the active
 * row focus, the list's one tab stop.
 */
export type ListboxFocus = "active-descendant" | "roving";

/** What the listbox needs of each row, mounted or not. */
export interface ListboxRow extends TypeaheadRow {
  /**
   * What identifies the row across changes of the list: an option's key
   * as text, or the action's kind. The active row is kept by it.
   */
  readonly key: string;
  /**
   * In the value. In roving mode, while no row is active, the first such
   * row that is mounted is the tab stop, so Tab enters the list there.
   */
  readonly selected?: boolean | undefined;
  /** A tree's row: its depth from 1. */
  readonly level?: number | undefined;
  /** A tree's row: open, closed, or `null` for a leaf. */
  readonly expanded?: boolean | null | undefined;
  /** A tree's row: its parent's row, `null` at the top. */
  readonly parent?: number | null | undefined;
}

/** What a tree asks of a row: to open it, to close it, or to open every sibling (`*`). */
export type ListboxExpand = boolean | "siblings";

/** What a choice asks for. */
export type ListboxChoice =
  /** Enter or a click with one value; Space in a popup or with one value. */
  | { readonly kind: "one" }
  /** Enter, Space or a click with several values; Ctrl or Cmd with a click. */
  | { readonly kind: "toggle" }
  /** Several values: every row from `anchor` to the chosen one. */
  | { readonly kind: "range"; readonly anchor: number }
  /** Ctrl+A with several values. */
  | { readonly kind: "all" };

/**
 * What made a row active: a key, the mouse, the renderer as the search
 * text changed (`"typing"`) or as the popup opened (`"open"`), or the list
 * changing under the active row (`"list"`).
 */
export type ListboxActivation =
  "keyboard" | "pointer" | "typing" | "open" | "list";

/** How a row is brought into view: by as little as it takes, or to the middle. */
export type ListboxAlign = "nearest" | "center";

export interface ListboxOptions {
  readonly focus: ListboxFocus;
  /** Several values: Space and clicks toggle, Shift ranges, Ctrl+A chooses all. */
  readonly multiple: boolean;
  /** Printable keys find a row by its label; off where a text box takes them. */
  readonly typeahead: boolean;
  /** The locale the typed text is folded in, as the rows' `typeahead` was. */
  readonly locale?: Intl.LocalesArgument;
  /** Whether the keys reach disabled options. Default `"skip"`. */
  readonly disabledOptions?: DisabledOptions | undefined;
  /** With one value, a key that moves the active row also chooses it. */
  readonly selectionFollowsFocus?: boolean | undefined;
  readonly onActiveChange: (
    index: number | null,
    by: ListboxActivation,
  ) => void;
  /** A row is chosen. Never a header or a disabled row. */
  readonly onChoose: (
    index: number,
    choice: ListboxChoice,
    nativeEvent: Event,
  ) => void;
  /**
   * Brings row `index` into view, mounting it if the list's window does
   * not hold it: a virtualized renderer forwards this to its virtualizer's
   * `scrollToIndex` with `block` set to `align`.
   */
  readonly scrollToIndex: (index: number, align: ListboxAlign) => void;
  /**
   * One of the last five rows mounted or became active: time to load the
   * next page. Called once for each length of the list.
   */
  readonly onNearEnd?: (() => void) | undefined;
  /**
   * The rows are a tree's, with `level`, `expanded` and `parent`: → opens
   * a closed row or goes to an open one's first child, ← closes an open
   * row or goes to the parent, mirrored right to left, and `*` opens
   * every sibling of the active row.
   */
  readonly tree?: boolean | undefined;
  /** A tree asks to open or close row `index`, or to open its siblings. */
  readonly onExpand?:
    | ((index: number, expand: ListboxExpand, nativeEvent: Event) => void)
    | undefined;
  /**
   * A tree row's expander, as a selector: a click on it opens or closes
   * the row instead of choosing it, a disabled row's too.
   */
  readonly expander?: string | undefined;
}

export interface AttachedListbox {
  /** The list element it was attached to. */
  readonly element: HTMLElement;
  /**
   * Every row, mounted or not; call after each change of the list. The
   * active row is kept by `key`, else it moves to the nearest row it can
   * land on, and `onActiveChange` hears it with `"list"`.
   */
  readonly setRows: (rows: readonly ListboxRow[]) => void;
  /** Replaces the options, from the next event on. */
  readonly setOptions: (options: ListboxOptions) => void;
  /**
   * Makes row `index` active and scrolls to it (to the middle when `by` is
   * `"open"`, not at all when it is `"pointer"`); in roving mode it also
   * takes focus, once mounted. `null` clears the active row.
   */
  readonly activate: (index: number | null, by: ListboxActivation) => void;
  /**
   * Active-descendant mode: a key pressed in the combobox. True when the
   * listbox acted on it, and then the key is prevented.
   */
  readonly handleKey: (event: KeyboardEvent) => boolean;
  /** Chooses the active row as Enter with one value would; false when none can be. */
  readonly chooseActive: (nativeEvent: Event) => boolean;
  readonly getActive: () => number | null;
  /** The active row's `id` while it is mounted, else `null`: what `aria-activedescendant` holds. */
  readonly activeId: () => string | null;
  /** Calls `listener` whenever `activeId()` may have changed. */
  readonly subscribe: (listener: () => void) => () => void;
  /**
   * Removes every listener, the observer and the type-ahead timer; every
   * method does nothing after it. The rows keep their `tabindex`.
   */
  readonly detach: () => void;
}

const ROW_ATTRIBUTE = "data-gridkit-forms-row";
const ROW = `[${ROW_ATTRIBUTE}]`;

/** How long typing must pause before type-ahead starts a new word. */
const TYPEAHEAD_RESET = 500;

/** How close to the end a row must be for `onNearEnd`. */
const NEAR_END = 5;

/**
 * Where the active row is: nowhere, on a row, on a row whose focus waits
 * for it to mount (roving mode, scrolled out of the window), or nowhere
 * ever again once detached.
 */
type ListboxState =
  | { readonly kind: "inactive" }
  | { readonly kind: "active"; readonly index: number }
  | { readonly kind: "awaiting"; readonly index: number }
  | { readonly kind: "detached" };

const INACTIVE: ListboxState = { kind: "inactive" };

function rowIndex(row: Element): number {
  return Number(row.getAttribute(ROW_ATTRIBUTE));
}

/** The landing row nearest `from`: at or after it, else before it. */
function nearestLanding(
  rows: readonly ListboxRow[],
  from: number,
  disabledOptions: DisabledOptions,
): number | null {
  for (let index = Math.max(from, 0); index < rows.length; index++) {
    const row = rows[index];
    if (row !== undefined && isLandingRow(row, disabledOptions)) {
      return index;
    }
  }
  for (let index = Math.min(from, rows.length) - 1; index >= 0; index--) {
    const row = rows[index];
    if (row !== undefined && isLandingRow(row, disabledOptions)) {
      return index;
    }
  }
  return null;
}

/** A printable key: one character, typed without Ctrl, Cmd or Alt. */
function isPrintable(event: KeyboardEvent): boolean {
  return (
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    Array.from(event.key).length === 1
  );
}

/**
 * Makes `list`, a `role="listbox"` the renderer drew (usually virtualized,
 * so only a window of a long list is mounted), behave as the WAI-ARIA
 * listbox: the arrow keys, Home, End, PageUp and PageDown move the active
 * row, stopping at the ends; printable keys find a row by its label; Enter,
 * Space and clicks choose; with several values Shift ranges and Ctrl+A
 * chooses all. It decides; the renderer is told through the callbacks and
 * draws the outcome, `aria-selected` or `aria-checked` included.
 *
 * Rows are the list's descendants with `data-gridkit-forms-row` holding
 * their place in the whole list, which is all that survives a row being
 * unmounted and mounted again; `setRows` describes every row, mounted or
 * not. Headers are never active, and disabled options only with
 * `disabledOptions: "focus"`; neither is ever chosen. The list is the
 * element that scrolls: PageUp and PageDown move by as many rows as it
 * shows whole.
 *
 * In `"active-descendant"` mode focus stays in a combobox, which hands its
 * keys to `handleKey` (`attachCombobox` does) and points
 * `aria-activedescendant` at `activeId()`, so rows need an `id`. The mouse
 * moving over a row makes it active (a touch does not, so nothing lights
 * up before a tap), and a click chooses. A move key while the active row
 * is scrolled out of the window first scrolls back to it.
 *
 * In `"roving"` mode the active row holds focus and is the one row with
 * `tabindex="0"` (while none is active or the active one is scrolled
 * away, the first mounted `selected` row it can land on, else the first
 * it can land on), kept so by an observer as
 * rows mount; focus given to the list element itself goes on to that
 * row. Enter is left for a form around the list. A click chooses and
 * focuses, Ctrl or Cmd with a click toggles, Shift with a click ranges.
 *
 * The list itself gets `tabindex="-1"` in both modes: a browser may make
 * an element that scrolls a tab stop of its own, as Firefox does.
 */
export function attachListbox(
  list: HTMLElement,
  initialOptions: ListboxOptions,
): AttachedListbox {
  let options = initialOptions;
  let rows: readonly ListboxRow[] = [];
  let state: ListboxState = INACTIVE;
  /** The row a range starts from, by key: the last one chosen alone. */
  let anchorKey: string | null = null;
  let typed = "";
  let typeaheadTimer: ReturnType<typeof setTimeout> | undefined;
  /** The list length `onNearEnd` was last called for. */
  let nearEndFor = -1;
  /** A pointer is pressed, so the focus it brings is the pointer's. */
  let pointerPressed = false;
  const listeners = new Set<() => void>();
  const events = new AbortController();
  const { signal } = events;

  const disabledOptions = (): DisabledOptions =>
    options.disabledOptions ?? "skip";
  const roving = (): boolean => options.focus === "roving";

  function activeIndex(): number | null {
    return state.kind === "active" || state.kind === "awaiting"
      ? state.index
      : null;
  }

  function rowElement(index: number): HTMLElement | null {
    return list.querySelector<HTMLElement>(
      `[${ROW_ATTRIBUTE}="${String(index)}"]`,
    );
  }

  function rowOf(target: EventTarget | null): HTMLElement | null {
    const row =
      target instanceof Element ? target.closest<HTMLElement>(ROW) : null;
    return row !== null && list.contains(row) ? row : null;
  }

  function notify(): void {
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function setTabStop(): void {
    if (!roving()) {
      return;
    }
    const mounted = Array.from(list.querySelectorAll<HTMLElement>(ROW));
    const active = activeIndex();
    const landing = (row: HTMLElement): boolean => {
      const described = rows[rowIndex(row)];
      return (
        described !== undefined && isLandingRow(described, disabledOptions())
      );
    };
    const stop =
      mounted.find((row) => rowIndex(row) === active) ??
      mounted.find(
        (row) => rows[rowIndex(row)]?.selected === true && landing(row),
      ) ??
      mounted.find(landing);
    for (const row of mounted) {
      row.tabIndex = row === stop ? 0 : -1;
    }
  }

  function checkNearEnd(): void {
    if (options.onNearEnd === undefined || nearEndFor === rows.length) {
      return;
    }
    const threshold = rows.length - NEAR_END;
    const active = activeIndex();
    const last = Array.from(list.querySelectorAll(ROW)).at(-1);
    if (
      (active !== null && active >= threshold) ||
      (last !== undefined && rowIndex(last) >= threshold)
    ) {
      nearEndFor = rows.length;
      options.onNearEnd();
    }
  }

  /** Brings the state's focus to its row in roving mode, once mounted. */
  function focusActiveRow(): void {
    if (!roving() || (state.kind !== "active" && state.kind !== "awaiting")) {
      return;
    }
    const row = rowElement(state.index);
    if (row === null) {
      state = { kind: "awaiting", index: state.index };
    } else {
      state = { kind: "active", index: state.index };
      row.focus({ preventScroll: true });
    }
  }

  function setActive(
    index: number | null,
    by: ListboxActivation,
    align: ListboxAlign | null,
  ): void {
    if (state.kind === "detached") {
      return;
    }
    const previous = activeIndex();
    if (index === null || rows[index] === undefined) {
      state = INACTIVE;
    } else {
      state = { kind: "active", index };
      if (align !== null) {
        options.scrollToIndex(index, align);
      }
      focusActiveRow();
    }
    const next = activeIndex();
    if (next !== previous) {
      options.onActiveChange(next, by);
    }
    setTabStop();
    notify();
    checkNearEnd();
  }

  function anchorFor(fallback: number): number {
    const index =
      anchorKey === null ? -1 : rows.findIndex((row) => row.key === anchorKey);
    if (index !== -1) {
      return index;
    }
    anchorKey = rows[fallback]?.key ?? null;
    return fallback;
  }

  /** Chooses row `index`; false when it cannot be chosen. */
  function choose(index: number, choice: ListboxChoice, event: Event): boolean {
    const row = rows[index];
    if (row === undefined || row.kind === "header") {
      return false;
    }
    if (choice.kind !== "all" && row.disabled) {
      return false;
    }
    if (choice.kind === "one" || choice.kind === "toggle") {
      anchorKey = row.key;
    }
    options.onChoose(index, choice, event);
    return true;
  }

  function chooseAlone(index: number, event: Event): void {
    choose(index, { kind: options.multiple ? "toggle" : "one" }, event);
  }

  /** How many rows the list shows whole, for PageUp and PageDown. */
  function pageSize(): number {
    const top = list.getBoundingClientRect().top + list.clientTop;
    const bottom = top + list.clientHeight;
    const whole = Array.from(list.querySelectorAll(ROW)).filter((row) => {
      const box = row.getBoundingClientRect();
      return box.top >= top && box.bottom <= bottom;
    }).length;
    return Math.max(1, whole);
  }

  function move(step: ActiveMove, event: KeyboardEvent): boolean {
    const from = activeIndex();
    const relative = step.kind !== "first" && step.kind !== "last";
    if (relative && from !== null && !roving() && rowElement(from) === null) {
      options.scrollToIndex(from, "nearest");
      return true;
    }
    const to = moveActive(rows, from, step, disabledOptions());
    if (to === null) {
      return true;
    }
    const ranging = event.shiftKey && options.multiple;
    const anchor = ranging ? anchorFor(from ?? to) : null;
    setActive(to, "keyboard", "nearest");
    if (to === from) {
      return true;
    }
    if (anchor !== null) {
      choose(to, { kind: "range", anchor }, event);
    } else if (options.selectionFollowsFocus === true && !options.multiple) {
      choose(to, { kind: "one" }, event);
    }
    return true;
  }

  function moveAlong(from: number, step: TreeMove): void {
    const tree = rows.map((row) => ({
      kind: row.kind,
      disabled: row.disabled,
      level: row.level ?? 1,
      parent: row.parent ?? null,
    }));
    const to = moveInTree(tree, from, step, disabledOptions());
    if (to !== from) {
      setActive(to, "keyboard", "nearest");
    }
  }

  /**
   * → and ← on a tree's active row (mirrored right to left) open it or go
   * to its first child, and close it or go to its parent; `*` opens its
   * siblings. With no active row they are left alone, for a text box's
   * caret.
   */
  function treeKey(event: KeyboardEvent): boolean {
    const active = activeIndex();
    const row = active === null ? undefined : rows[active];
    if (active === null || row === undefined) {
      return false;
    }
    if (event.key === "*") {
      options.onExpand?.(active, "siblings", event);
      return true;
    }
    const inward =
      writingDirection(list) === "rtl" ? "ArrowLeft" : "ArrowRight";
    if (event.key === inward) {
      if (row.expanded === false) {
        options.onExpand?.(active, true, event);
      } else if (row.expanded === true) {
        moveAlong(active, "firstChild");
      }
    } else if (row.expanded === true) {
      options.onExpand?.(active, false, event);
    } else {
      moveAlong(active, "parent");
    }
    return true;
  }

  function typeahead(event: KeyboardEvent): boolean {
    if (!options.typeahead || !isPrintable(event)) {
      return false;
    }
    // Space types only within a word, so on its own it still chooses.
    if (event.key === " " && typed === "") {
      return false;
    }
    typed += event.key;
    clearTimeout(typeaheadTimer);
    typeaheadTimer = setTimeout(() => {
      typed = "";
    }, TYPEAHEAD_RESET);
    const from = activeIndex();
    const to = typeaheadRow(
      rows,
      from,
      typed,
      options.locale,
      disabledOptions(),
    );
    if (to !== null && to !== from) {
      setActive(to, "keyboard", "nearest");
      if (options.selectionFollowsFocus === true && !options.multiple) {
        choose(to, { kind: "one" }, event);
      }
    }
    return true;
  }

  function space(event: KeyboardEvent): boolean {
    const active = activeIndex();
    if (active === null) {
      return false;
    }
    // Held down, Space chooses once.
    if (event.repeat) {
      return true;
    }
    if (!roving()) {
      chooseAlone(active, event);
    } else if (options.multiple && event.shiftKey) {
      choose(active, { kind: "range", anchor: anchorFor(active) }, event);
    } else {
      chooseAlone(active, event);
    }
    return true;
  }

  function onKey(event: KeyboardEvent): boolean {
    if (state.kind === "detached" || event.isComposing || event.altKey) {
      return false;
    }
    const modified = event.ctrlKey || event.metaKey;
    if (
      options.tree === true &&
      !modified &&
      (event.key === "ArrowRight" ||
        event.key === "ArrowLeft" ||
        event.key === "*")
    ) {
      return treeKey(event);
    }
    if (typeahead(event)) {
      return true;
    }
    switch (event.key) {
      case "ArrowDown":
        return !modified && move({ kind: "next" }, event);
      case "ArrowUp":
        return !modified && move({ kind: "previous" }, event);
      case "PageDown":
        return !modified && move({ kind: "pageDown", rows: pageSize() }, event);
      case "PageUp":
        return !modified && move({ kind: "pageUp", rows: pageSize() }, event);
      // Ctrl+Shift+Home and End range as Shift+Home and End do.
      case "Home":
        return (!modified || event.shiftKey) && move({ kind: "first" }, event);
      case "End":
        return (!modified || event.shiftKey) && move({ kind: "last" }, event);
      case "Enter": {
        const active = activeIndex();
        if (roving() || active === null) {
          return false;
        }
        chooseAlone(active, event);
        return true;
      }
      case " ":
        return !modified && space(event);
      case "a":
      case "A": {
        if (!modified || !options.multiple) {
          return false;
        }
        const target =
          activeIndex() ?? nearestLanding(rows, 0, disabledOptions());
        return target !== null && choose(target, { kind: "all" }, event);
      }
      default:
        return false;
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (roving() && onKey(event)) {
      event.preventDefault();
    }
  }

  function onFocusIn(event: FocusEvent): void {
    if (!roving() || state.kind === "detached") {
      return;
    }
    // Focus given to the list itself (a form showing its error) goes on
    // to the row that is its tab stop.
    if (event.target === list) {
      list
        .querySelector<HTMLElement>(`${ROW}[tabindex="0"]`)
        ?.focus({ preventScroll: true });
      return;
    }
    const row = rowOf(event.target);
    if (row === null) {
      return;
    }
    const index = rowIndex(row);
    const previous = activeIndex();
    state = { kind: "active", index };
    if (index !== previous) {
      options.onActiveChange(index, pointerPressed ? "pointer" : "keyboard");
    }
    setTabStop();
    notify();
    checkNearEnd();
  }

  function onPointerMove(event: PointerEvent): void {
    if (roving() || event.pointerType !== "mouse") {
      return;
    }
    const row = rowOf(event.target);
    if (row === null) {
      return;
    }
    const index = rowIndex(row);
    const described = rows[index];
    if (
      index !== activeIndex() &&
      described !== undefined &&
      isLandingRow(described, disabledOptions())
    ) {
      setActive(index, "pointer", null);
    }
  }

  /** A click on a tree row's expander opens or closes the row; false when it was not one. */
  function onExpanderClick(
    event: MouseEvent,
    row: HTMLElement,
    index: number,
  ): boolean {
    const { expander } = options;
    const described = rows[index];
    if (
      options.tree !== true ||
      expander === undefined ||
      typeof described?.expanded !== "boolean" ||
      !(event.target instanceof Element)
    ) {
      return false;
    }
    const pressed = event.target.closest(expander);
    if (pressed === null || !row.contains(pressed)) {
      return false;
    }
    if (isLandingRow(described, disabledOptions())) {
      setActive(index, "pointer", null);
    }
    options.onExpand?.(index, !described.expanded, event);
    return true;
  }

  function onClick(event: MouseEvent): void {
    const row = rowOf(event.target);
    const index = row === null ? -1 : rowIndex(row);
    if (
      row !== null &&
      state.kind !== "detached" &&
      onExpanderClick(event, row, index)
    ) {
      return;
    }
    const described = rows[index];
    if (
      row === null ||
      state.kind === "detached" ||
      described === undefined ||
      !isLandingRow(described, disabledOptions())
    ) {
      return;
    }
    setActive(index, "pointer", null);
    if (roving() && options.multiple && event.shiftKey) {
      choose(index, { kind: "range", anchor: anchorFor(index) }, event);
    } else if (roving() && (event.ctrlKey || event.metaKey)) {
      choose(index, { kind: "toggle" }, event);
    } else {
      chooseAlone(index, event);
    }
  }

  // Rows mount and unmount as the window moves, and a kept element can take
  // another place when the list changes under it.
  const observer = new MutationObserver(() => {
    setTabStop();
    if (state.kind === "awaiting") {
      const row = rowElement(state.index);
      const focused = document.activeElement;
      if (row !== null) {
        state = { kind: "active", index: state.index };
        // Focus has gone elsewhere in the meantime: leave it there.
        if (
          focused === null ||
          focused === document.body ||
          list.contains(focused)
        ) {
          row.focus({ preventScroll: true });
        }
      }
    }
    notify();
    checkNearEnd();
  });
  observer.observe(list, {
    childList: true,
    subtree: true,
    attributeFilter: [ROW_ATTRIBUTE],
  });

  list.tabIndex = -1;
  list.addEventListener("keydown", onKeyDown, { signal });
  list.addEventListener("focusin", onFocusIn, { signal });
  list.addEventListener("pointermove", onPointerMove, { signal });
  list.addEventListener("click", onClick, { signal });
  list.addEventListener(
    "pointerdown",
    () => {
      pointerPressed = true;
    },
    { signal },
  );
  list.ownerDocument.addEventListener(
    "pointerup",
    () => {
      pointerPressed = false;
    },
    { signal, capture: true },
  );

  return {
    element: list,
    setRows(next) {
      if (state.kind === "detached") {
        return;
      }
      const previous = activeIndex();
      const previousKey = previous === null ? undefined : rows[previous]?.key;
      rows = next;
      if (state.kind === "active" || state.kind === "awaiting") {
        const kept =
          previousKey === undefined
            ? -1
            : next.findIndex((row) => row.key === previousKey);
        const index =
          kept !== -1
            ? kept
            : nearestLanding(
                next,
                Math.min(state.index, next.length - 1),
                disabledOptions(),
              );
        state = index === null ? INACTIVE : { kind: state.kind, index };
        if (index !== previous) {
          options.onActiveChange(index, "list");
        }
      }
      setTabStop();
      notify();
      checkNearEnd();
    },
    setOptions(next) {
      options = next;
      setTabStop();
    },
    activate(index, by) {
      setActive(
        index,
        by,
        by === "pointer" ? null : by === "open" ? "center" : "nearest",
      );
    },
    handleKey(event) {
      if (roving() || !onKey(event)) {
        return false;
      }
      event.preventDefault();
      return true;
    },
    chooseActive(nativeEvent) {
      const active = activeIndex();
      return (
        state.kind !== "detached" &&
        active !== null &&
        choose(active, { kind: "one" }, nativeEvent)
      );
    },
    getActive: activeIndex,
    activeId() {
      const active = activeIndex();
      const row = active === null ? null : rowElement(active);
      return row === null || row.id === "" ? null : row.id;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    detach() {
      if (state.kind === "detached") {
        return;
      }
      state = { kind: "detached" };
      observer.disconnect();
      events.abort();
      clearTimeout(typeaheadTimer);
      listeners.clear();
    },
  };
}
