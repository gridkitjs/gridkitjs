import { isInsideOverlayAbove, type StackedOverlay } from "./overlayStack";

/**
 * Where focus goes when an overlay attaches: its first focusable descendant,
 * the panel itself, nowhere — focus stays where it was — or a given element.
 */
export type OverlayInitialFocus = "first" | "panel" | "none" | HTMLElement;

/** Everything focusable by script, so a menu's `tabindex="-1"` items count. */
const FOCUSABLE =
  "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]";

/** What a press moves focus to: it, or an ancestor that matches. */
const TAKES_FOCUS = `${FOCUSABLE}, [contenteditable]:not([contenteditable="false"]), summary, iframe, audio[controls], video[controls]`;

/** Whether a press on `target` moves focus to it or to an ancestor. */
export function takesFocus(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(TAKES_FOCUS) !== null;
}

/**
 * Keeps the `mousedown` of the press under way from moving focus. The
 * press's own `pointerdown` has already reached the document, so the next
 * `pointerdown` is a new press, which ends the hold, as that `mousedown`
 * does.
 */
export function keepFocusThroughPress(): void {
  const hold = new AbortController();
  const options = { capture: true, signal: hold.signal };
  document.addEventListener(
    "mousedown",
    (event) => {
      event.preventDefault();
      hold.abort();
    },
    options,
  );
  document.addEventListener(
    "pointerdown",
    () => {
      hold.abort();
    },
    options,
  );
}

/**
 * What Tab stops on in `panel`, in document order: what is focusable without
 * a negative `tabindex`, enabled and shown.
 */
function tabbables(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) =>
      element.tabIndex >= 0 &&
      !element.matches(":disabled") &&
      element.checkVisibility({ visibilityProperty: true }),
  );
}

/**
 * The element `initialFocus` names, or `null` for none. The panel stands in
 * for a first focusable descendant it does not have, given `tabindex="-1"`
 * when it has no `tabindex` of its own so that it can take focus.
 */
export function initialFocusTarget(
  panel: HTMLElement,
  initialFocus: OverlayInitialFocus,
): HTMLElement | null {
  if (initialFocus === "none") {
    return null;
  }
  if (initialFocus instanceof HTMLElement) {
    return initialFocus;
  }
  const first =
    initialFocus === "first"
      ? panel.querySelector<HTMLElement>(FOCUSABLE)
      : null;
  if (first !== null) {
    return first;
  }
  if (!panel.hasAttribute("tabindex")) {
    panel.tabIndex = -1;
  }
  return panel;
}

/**
 * Keeps Tab and Shift+Tab inside `stacked`'s panel: from its last tabbable
 * element Tab moves to its first, and Shift+Tab from its first to its last.
 *
 * Only the moves that would leave the panel are made here — Tab with
 * nothing tabbable after the focused element, Shift+Tab with nothing before
 * it — and every other Tab is the browser's own, in its own order. What is
 * tabbable is read on each key, so controls drawn since attaching count; an
 * overlay above that sits inside the panel keeps its own Tab.
 */
export function keepTabInside(
  stacked: StackedOverlay,
  event: KeyboardEvent,
): void {
  if (
    event.key !== "Tab" ||
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    !(event.target instanceof Node) ||
    isInsideOverlayAbove(stacked, event.target)
  ) {
    return;
  }
  const stops = tabbables(stacked.panel).filter(
    (element) => !isInsideOverlayAbove(stacked, element),
  );
  const first = stops[0];
  const last = stops.at(-1);
  if (first === undefined || last === undefined) {
    event.preventDefault();
    return;
  }
  const position = event.target.compareDocumentPosition(
    event.shiftKey ? first : last,
  );
  const leaving = event.shiftKey
    ? (position & Node.DOCUMENT_POSITION_PRECEDING) === 0
    : (position & Node.DOCUMENT_POSITION_FOLLOWING) === 0;
  if (leaving) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}
