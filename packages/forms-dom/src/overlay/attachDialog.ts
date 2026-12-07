import {
  initialFocusTarget,
  keepFocusThroughPress,
  keepTabInside,
  type OverlayInitialFocus,
} from "./overlayFocus";
import {
  isInsideOverlayAbove,
  pushOverlay,
  removeOverlay,
  type StackedOverlay,
} from "./overlayStack";

/** Why a dialog asked to close. */
export type DialogDismissReason = "escape" | "parent";

export interface DialogOptions {
  /**
   * The dialog asks to close: Escape was pressed while it was the topmost
   * overlay, or the overlay it was opened above detached. The caller
   * closes it — removes the panel and detaches — or keeps it open by doing
   * nothing, except after `"parent"`, which detaches it regardless.
   */
  readonly onDismiss: (reason: DialogDismissReason) => void;
  /** Where focus goes on attaching. Defaults to `"first"`, its first focusable element. */
  readonly initialFocus?: OverlayInitialFocus | undefined;
  /**
   * Where focus goes when the dialog detaches. Defaults to the element
   * that had focus when it attached; `null` leaves focus alone, unless
   * `returnFocusFallback` names somewhere.
   */
  readonly returnFocusTo?: HTMLElement | null | undefined;
  /**
   * Where focus goes when there is nothing to return it to as the dialog
   * detaches: `returnFocusTo` is `null`, or has left the page. Called
   * then; returning `null` leaves focus alone.
   */
  readonly returnFocusFallback?: (() => HTMLElement | null) | undefined;
}

/**
 * Makes `panel` a modal dialog, as the WAI-ARIA dialog pattern describes,
 * and returns the function that ends it. The caller renders the panel
 * (usually into `document.body`, above a backdrop of its own), with
 * `role="dialog"`, `aria-modal="true"` and its name; this moves focus into
 * it, keeps it there and hands it back.
 *
 * It sits on the same overlay stack as `attachOverlay`'s popups, so a
 * menu or list opened from inside it stacks above it: Escape goes to the
 * topmost overlay alone, so the first closes that menu and the next asks
 * the dialog to close, and what is in an overlay above counts as inside.
 * It is not a native `<dialog>`, whose top layer would draw over those
 * overlays.
 *
 * Tab and Shift+Tab cycle through the panel's tabbable elements. Focus
 * moved outside it by any other route (a script, a screen reader) comes
 * back to where it last was inside, and a press outside it, on its
 * backdrop say, moves no focus and dismisses nothing.
 *
 * Detaching removes every listener and returns focus, but only when focus
 * is still in the panel, in an overlay above it, or nowhere. Any overlay
 * still above it is dismissed with `"parent"` and detached first.
 */
export function attachDialog(
  panel: HTMLElement,
  options: DialogOptions,
): () => void {
  const { onDismiss } = options;
  const returnFocusTo =
    options.returnFocusTo === undefined
      ? document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
      : options.returnFocusTo;

  const stacked: StackedOverlay = {
    panel,
    onEscape: () => {
      onDismiss("escape");
    },
    onParentDetached: () => {
      onDismiss("parent");
      detach();
    },
  };

  /** In the panel, or in an overlay opened above it. */
  function inside(target: EventTarget | null): boolean {
    return (
      target instanceof Node &&
      (panel.contains(target) || isInsideOverlayAbove(stacked, target))
    );
  }

  let lastFocused: HTMLElement | null = null;

  function onPointerDown(event: PointerEvent): void {
    if (!inside(event.target)) {
      keepFocusThroughPress();
    }
  }

  function onFocusIn(event: FocusEvent): void {
    const { target } = event;
    if (inside(target)) {
      if (target instanceof HTMLElement && panel.contains(target)) {
        lastFocused = target;
      }
      return;
    }
    const back =
      lastFocused?.isConnected === true
        ? lastFocused
        : initialFocusTarget(panel, "first");
    back?.focus({ preventScroll: true });
  }

  function onKeyDown(event: KeyboardEvent): void {
    keepTabInside(stacked, event);
  }

  // On the stack before focus moves in, so an overlay below sees the focus
  // leaving it land inside an overlay above it rather than outside.
  pushOverlay(stacked);
  const first = initialFocusTarget(panel, options.initialFocus ?? "first");
  first?.focus({ preventScroll: true });
  lastFocused = first;

  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("focusin", onFocusIn);
  panel.addEventListener("keydown", onKeyDown);

  let attached = true;
  function detach(): void {
    if (!attached) {
      return;
    }
    attached = false;
    // Read before the overlays above close and hand focus back to wherever
    // they took it from, which may already have left the page with this panel.
    const active = document.activeElement;
    const focusInside =
      active === null || active === document.body || inside(active);
    removeOverlay(stacked);
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("focusin", onFocusIn);
    panel.removeEventListener("keydown", onKeyDown);

    if (!focusInside) {
      return;
    }
    const target =
      returnFocusTo?.isConnected === true
        ? returnFocusTo
        : options.returnFocusFallback?.();
    target?.focus({ preventScroll: true });
  }
  return detach;
}
