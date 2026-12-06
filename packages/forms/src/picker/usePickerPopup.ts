import {
  POPUP_CLOSED,
  popupReducer,
  type PopupAction,
  type PopupCloseReason,
  type PopupOpenChange,
  type PopupOpenReason,
  type PopupState,
  type WritingDirection,
} from "@gridkitjs/forms-core";
import {
  attachOverlay,
  writingDirection,
  type OverlayDismissReason,
} from "@gridkitjs/forms-dom";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefCallback,
} from "react";

/**
 * What a popup portalled out of its field copies from it, read as it
 * opens: the field's colour scheme where a palette pins one (the theme
 * pins the popup to it with `is-light` or `is-dark`), else `null` to
 * follow the page, and the writing direction, which lays out its content
 * and places it.
 */
export interface PickerScope {
  readonly scheme: "light" | "dark" | null;
  readonly direction: WritingDirection;
}

/** A list is never narrower than its field, whose options it offers. */
function matchAnchorWidth(panel: HTMLElement, anchor: HTMLElement): void {
  panel.style.minWidth = `${String(anchor.getBoundingClientRect().width)}px`;
}

/**
 * How a popup takes focus: a dialog moves it in and keeps it there with
 * Tab; a list (a choice input's options) leaves it in the field, as the
 * WAI-ARIA combobox does, and its field points into it with
 * `aria-activedescendant`.
 */
export type PickerPopupMode = "dialog" | "list";

/** What `usePickerPopup` reads, on every render. */
export interface PickerPopupOptions {
  /** `"dialog"` by default. */
  readonly mode?: PickerPopupMode | undefined;
  /** Whether the field can show its popup now: drawn, enabled and not read-only. */
  readonly enabled: boolean;
  /** The popup opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
  /**
   * A dialog's element in the field focus goes back to as the popup closes
   * when focus was not on a control in `anchor` as it opened: the first
   * segment. Focus never leaves the field for a list.
   */
  readonly returnFocusTo?:
    ((anchor: HTMLElement) => HTMLElement | null) | undefined;
  /** Where focus goes in a dialog as it opens: its chosen day; its first control by default. */
  readonly initialFocus?:
    ((panel: HTMLElement) => HTMLElement | null) | undefined;
}

/** What `usePickerPopup` gives the field that calls it. */
export interface PickerPopup {
  readonly state: PopupState;
  /** Read as the popup opened; `null` while it is closed. */
  readonly scope: PickerScope | null;
  readonly open: (reason: PopupOpenReason) => void;
  /**
   * Closes it, handing focus back to the field unless it left for
   * somewhere else: to `returnTo` when given (the picker button, for Tab
   * out of the popup), else to where it was as the popup opened.
   */
  readonly close: (reason: PopupCloseReason, returnTo?: HTMLElement) => void;
  /** Its button: opens it, or closes it. */
  readonly toggle: () => void;
  /** Whether `node` is in the popup, which the field's focus group counts as inside the field. */
  readonly isInside: (node: Node) => boolean;
  /**
   * What Escape in the popup does before it closes it: a handler that
   * returns `true` has dealt with the key (a calendar's month view going
   * back to the days), and the popup stays open. `null` removes it.
   */
  readonly setEscapeHandler: (handler: (() => boolean) | null) => void;
  /** The element the popup opens beside: the field's box. */
  readonly setAnchor: RefCallback<HTMLElement>;
  /** The popup's panel, drawn while it is open. */
  readonly setPanel: RefCallback<HTMLElement>;
}

/** The space between the field's box and the popup, for its shadow. */
const ANCHOR_GAP = 4;

/** The colour scheme `element` is drawn in, when it is exactly one. */
export function colorSchemeOf(element: Element): PickerScope["scheme"] {
  const { colorScheme } = getComputedStyle(element);
  return colorScheme === "light" || colorScheme === "dark" ? colorScheme : null;
}

/**
 * A field's picker popup: whether it is open (forms-core's
 * `popupReducer`, telling `onOpenChange` each change once), and, while its
 * panel is drawn, forms-dom's `attachOverlay` on it, below the field's box:
 * in `"dialog"` mode with focus moved in and kept there by Tab, in
 * `"list"` mode with focus left in the field and nothing to return.
 *
 * Closing detaches the overlay at once, so after a press outside focus
 * goes back to the field before the browser moves it for the press, and
 * the field then blurs as it would without a popup. Focus leaving the
 * popup for somewhere else (`"blur"`) closes it without taking focus
 * back. A field that stops being `enabled` closes it with `"disabled"`.
 */
export function usePickerPopup(options: PickerPopupOptions): PickerPopup {
  const [state, setState] = useState<PopupState>(POPUP_CLOSED);
  const [scope, setScope] = useState<PickerScope | null>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const latestState = useRef(state);
  const latestOptions = useRef(options);
  const panelRef = useRef<HTMLElement | null>(null);
  const escapeHandler = useRef<(() => boolean) | null>(null);
  const returnTarget = useRef<HTMLElement | null>(null);
  const closing = useRef<PopupCloseReason | null>(null);
  const detachOverlay = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    latestOptions.current = options;
    panelRef.current = panel;
  });

  const dispatch = useCallback((action: PopupAction): void => {
    const step = popupReducer(latestState.current, action);
    if (step.change === null) {
      return;
    }
    latestState.current = step.state;
    setState(step.state);
    if (!step.change.open) {
      closing.current = step.change.reason;
      // Detached now rather than once the panel leaves the page, so focus
      // is back in the field before the press that closed it moves it on.
      detachOverlay.current?.();
      detachOverlay.current = null;
      setScope(null);
    }
    latestOptions.current.onOpenChange?.(step.change);
  }, []);

  const open = useCallback(
    (reason: PopupOpenReason): void => {
      if (
        anchor === null ||
        !latestOptions.current.enabled ||
        latestState.current.kind === "open"
      ) {
        return;
      }
      const active = anchor.ownerDocument.activeElement;
      returnTarget.current =
        active instanceof HTMLElement &&
        anchor.contains(active) &&
        active.matches("input")
          ? active
          : (latestOptions.current.returnFocusTo?.(anchor) ?? null);
      closing.current = null;
      setScope({
        scheme: colorSchemeOf(anchor),
        direction: writingDirection(anchor),
      });
      dispatch({ type: "open", reason });
    },
    [anchor, dispatch],
  );

  const close = useCallback(
    (reason: PopupCloseReason, returnTo?: HTMLElement): void => {
      if (returnTo !== undefined && latestState.current.kind === "open") {
        returnTarget.current = returnTo;
      }
      dispatch({ type: "close", reason });
    },
    [dispatch],
  );

  const toggle = useCallback((): void => {
    if (latestState.current.kind === "open") {
      close("button");
    } else {
      open("button");
    }
  }, [open, close]);

  const isOpen = state.kind === "open";
  const { enabled } = options;
  useLayoutEffect(() => {
    if (!enabled && isOpen) {
      close("disabled");
    }
  }, [enabled, isOpen, close]);

  useLayoutEffect(() => {
    if (anchor === null || panel === null) {
      return undefined;
    }
    const onDismiss = (reason: OverlayDismissReason): void => {
      if (reason === "escape" && escapeHandler.current?.() === true) {
        return;
      }
      close(reason);
    };
    const list = latestOptions.current.mode === "list";
    if (list) {
      matchAnchorWidth(panel, anchor);
    }
    const detach = attachOverlay(anchor, panel, {
      placement: "bottom-start",
      gap: ANCHOR_GAP,
      trapFocus: !list,
      initialFocus: list
        ? "none"
        : (latestOptions.current.initialFocus?.(panel) ?? "first"),
      returnFocusTo: null,
      // Focus moving out of the panel has gone somewhere, and stays there;
      // the window losing focus leaves it in the panel, to come back to the
      // field. A list never had focus to give back.
      returnFocusFallback: () =>
        list ||
        (closing.current === "blur" &&
          !panel.contains(panel.ownerDocument.activeElement))
          ? null
          : returnTarget.current,
      onDismiss,
    });
    detachOverlay.current = detach;
    return () => {
      detach();
      if (detachOverlay.current === detach) {
        detachOverlay.current = null;
      }
    };
  }, [anchor, panel, close]);

  return {
    state,
    scope,
    open,
    close,
    toggle,
    isInside: useCallback(
      (node: Node) => panelRef.current?.contains(node) === true,
      [],
    ),
    setEscapeHandler: useCallback((handler: (() => boolean) | null) => {
      escapeHandler.current = handler;
    }, []),
    setAnchor,
    setPanel,
  };
}
