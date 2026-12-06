import { writingDirection } from "../writingDirection";

export interface RovingFocusOptions {
  /** The selector of the stops inside the root. A disabled one is passed over. */
  readonly items: string;
  /** Which arrow keys move: ← and → (mirrored right to left), ↑ and ↓, or all four. */
  readonly orientation: "horizontal" | "vertical" | "both";
  /** Whether a move past the last stop lands on the first, and back. */
  readonly wrap: boolean;
  /**
   * Whether the root is one tab stop: the stop focus was last on holds
   * `tabindex="0"`, the others `-1`. False leaves every stop at `-1`, for
   * stops reached from another control (a combobox's chips). Default true.
   */
  readonly tabStop?: boolean | undefined;
  /**
   * The selector of the stop that is the tab stop while focus is outside
   * the root, such as a radio group's checked radio, so Tab enters there;
   * the stop focus was last on when none matches.
   */
  readonly preferred?: string | undefined;
  /** A key moved focus to `item`: radio behaviour selects it here. */
  readonly onMove?:
    ((item: HTMLElement, nativeEvent: KeyboardEvent) => void) | undefined;
  /**
   * A key it does not take on the stop holding focus: one with no move, or
   * a move past an end without `wrap` (→ past the last chip returns to the
   * combobox).
   */
  readonly onKey?:
    ((item: HTMLElement, nativeEvent: KeyboardEvent) => void) | undefined;
}

export interface AttachedRovingFocus {
  /** Replaces the options, from the next key on. */
  readonly setOptions: (options: RovingFocusOptions) => void;
  /** Focuses `item`, one of the stops, making it the tab stop. */
  readonly focusItem: (item: HTMLElement) => void;
  /** Removes the listeners and the observer; the stops keep their `tabindex`. */
  readonly detach: () => void;
}

type Step = "previous" | "next" | "first" | "last";

/**
 * Makes the stops inside `root` (a toolbar's buttons, a list of chips) one
 * group the arrow keys move focus through, as the WAI-ARIA roving
 * `tabindex` pattern does: the arrows of `orientation` move to the
 * previous or next stop, Home and End to the first and last, each taking
 * focus and, with `tabStop`, `tabindex="0"`. Stops come and go, and are
 * disabled or chosen, as the page changes; an observer keeps one of them
 * the tab stop, the `preferred` one while focus is outside the root. With `tabStop`,
 * focus given to the root itself (one with `tabindex="-1"`) goes on to
 * the tab stop.
 *
 * It holds its listeners on the root, the observer and the stop focus was
 * last on; `detach` releases them.
 */
export function attachRovingFocus(
  root: HTMLElement,
  initialOptions: RovingFocusOptions,
): AttachedRovingFocus {
  let options = initialOptions;
  let current: HTMLElement | null = null;
  const events = new AbortController();
  const { signal } = events;

  function stops(): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>(options.items)).filter(
      (item) => !item.matches(":disabled"),
    );
  }

  function stopOf(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) {
      return null;
    }
    const item = target.closest<HTMLElement>(options.items);
    return item !== null && root.contains(item) ? item : null;
  }

  function setTabStops(): void {
    const all = stops();
    if (current !== null && !all.includes(current)) {
      current = null;
    }
    const stop =
      options.tabStop === false
        ? null
        : (preferredStop(all) ?? current ?? all[0]);
    for (const item of all) {
      item.tabIndex = item === stop ? 0 : -1;
    }
  }

  function preferredStop(all: readonly HTMLElement[]): HTMLElement | undefined {
    const { preferred } = options;
    if (preferred === undefined || root.contains(document.activeElement)) {
      return undefined;
    }
    return all.find((item) => item.matches(preferred));
  }

  function focusItem(item: HTMLElement): void {
    current = item;
    setTabStops();
    item.focus();
  }

  function stepOf(event: KeyboardEvent): Step | null {
    const { orientation } = options;
    const across = orientation !== "vertical";
    const down = orientation !== "horizontal";
    const rtl = writingDirection(root) === "rtl";
    switch (event.key) {
      case "ArrowLeft":
        return across ? (rtl ? "next" : "previous") : null;
      case "ArrowRight":
        return across ? (rtl ? "previous" : "next") : null;
      case "ArrowUp":
        return down ? "previous" : null;
      case "ArrowDown":
        return down ? "next" : null;
      case "Home":
        return "first";
      case "End":
        return "last";
      default:
        return null;
    }
  }

  function target(all: readonly HTMLElement[], from: number, step: Step) {
    switch (step) {
      case "first":
        return all[0];
      case "last":
        return all.at(-1);
      case "previous":
        return from > 0 ? all[from - 1] : options.wrap ? all.at(-1) : undefined;
      case "next":
        return from < all.length - 1
          ? all[from + 1]
          : options.wrap
            ? all[0]
            : undefined;
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    const item = stopOf(event.target);
    if (item === null || event.defaultPrevented) {
      return;
    }
    const modified = event.ctrlKey || event.metaKey || event.altKey;
    const step = modified ? null : stepOf(event);
    const all = stops();
    const next =
      step === null ? undefined : target(all, all.indexOf(item), step);
    if (next === undefined) {
      options.onKey?.(item, event);
      return;
    }
    event.preventDefault();
    if (next !== item) {
      focusItem(next);
      options.onMove?.(next, event);
    }
  }

  function onFocusIn(event: FocusEvent): void {
    // Focus given to the root itself (a form showing its error) goes on to
    // the tab stop.
    if (event.target === root && options.tabStop !== false) {
      stops()
        .find((item) => item.tabIndex === 0)
        ?.focus();
      return;
    }
    const item = stopOf(event.target);
    if (item !== null && item !== current) {
      current = item;
      setTabStops();
    }
  }

  function onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (
      options.preferred !== undefined &&
      !(next instanceof Node && root.contains(next))
    ) {
      queueMicrotask(setTabStops);
    }
  }

  const observer = new MutationObserver(setTabStops);
  // A stop disabled or chosen moves the tab stop as one added or removed does.
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["disabled", "aria-checked", "aria-pressed"],
  });
  root.addEventListener("keydown", onKeyDown, { signal });
  root.addEventListener("focusin", onFocusIn, { signal });
  root.addEventListener("focusout", onFocusOut, { signal });
  setTabStops();

  return {
    setOptions(next) {
      options = next;
      setTabStops();
    },
    focusItem,
    detach() {
      events.abort();
      observer.disconnect();
      current = null;
    },
  };
}
