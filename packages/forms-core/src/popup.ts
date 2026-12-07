/**
 * What opened a popup: its button, a key in the field (F4, Alt+ArrowDown),
 * or typing in a search box. A minor release may add a member, so a
 * `switch` over it needs a `default`.
 */
export type PopupOpenReason = "button" | "keyboard" | "typing";

/**
 * What closed a popup: Escape; a press outside it; a scroll outside it or
 * the window resizing, which would leave it behind its field; focus or
 * the window leaving it; the overlay it was opened above closing
 * (`"parent"`); its button pressed again; a value chosen in it
 * (`"picker"`); a dialog cancelled, by its Cancel button or Escape, with
 * nothing chosen (`"cancel"`); or the field turning disabled, read-only
 * or display-only.
 */
export type PopupCloseReason =
  | "escape"
  | "outside"
  | "scroll"
  | "resize"
  | "blur"
  | "parent"
  | "button"
  | "picker"
  | "cancel"
  | "disabled";

/** What `onOpenChange` is told as a popup opens or closes. */
export type PopupOpenChange =
  | { readonly open: true; readonly reason: PopupOpenReason }
  | { readonly open: false; readonly reason: PopupCloseReason };

/** Whether a popup is open, and what opened it. */
export type PopupState =
  | { readonly kind: "closed" }
  | { readonly kind: "open"; readonly openedBy: PopupOpenReason };

/** What can happen to a popup. */
export type PopupAction =
  | { readonly type: "open"; readonly reason: PopupOpenReason }
  | { readonly type: "close"; readonly reason: PopupCloseReason }
  /** Its button: opens a closed popup, closes an open one. */
  | { readonly type: "toggle" };

/** The popup after an action, and what `onOpenChange` is told: `null` when nothing changed. */
export interface PopupStep {
  readonly state: PopupState;
  readonly change: PopupOpenChange | null;
}

export const POPUP_CLOSED: PopupState = { kind: "closed" };

/**
 * A popup's open state after `action`. Opening an open popup and closing
 * a closed one change nothing, so `onOpenChange` hears each change once.
 */
export function popupReducer(
  state: PopupState,
  action: PopupAction,
): PopupStep {
  switch (action.type) {
    case "open":
      return state.kind === "open"
        ? { state, change: null }
        : {
            state: { kind: "open", openedBy: action.reason },
            change: { open: true, reason: action.reason },
          };
    case "close":
      return state.kind === "closed"
        ? { state, change: null }
        : {
            state: POPUP_CLOSED,
            change: { open: false, reason: action.reason },
          };
    case "toggle":
      return popupReducer(
        state,
        state.kind === "open"
          ? { type: "close", reason: "button" }
          : { type: "open", reason: "button" },
      );
  }
}
