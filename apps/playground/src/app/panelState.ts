import type { Order } from "./orders";

/** The panel while its form takes edits: an order opened, or a new one. `dirty` is whether the form holds changes not saved. */
export type WritingState =
  | {
      readonly kind: "editing";
      readonly orderId: string;
      readonly dirty: boolean;
    }
  | { readonly kind: "creating"; readonly dirty: boolean };

/** Where the user asked to go from a form with unsaved changes. */
export type LeaveTarget =
  | { readonly kind: "select"; readonly orderId: string | null }
  | { readonly kind: "create" }
  | { readonly kind: "close" };

/**
 * What the detail panel beside the grid shows: nothing chosen, the chosen
 * order read-only, the order open for editing, a new order being written,
 * an order on its way to the store, a delete waiting for its confirm, or
 * unsaved changes waiting for the user to drop them or go on editing.
 */
export type PanelState =
  | { readonly kind: "closed" }
  | { readonly kind: "viewing"; readonly orderId: string }
  | WritingState
  | {
      readonly kind: "saving";
      readonly order: Order;
      readonly from: "editing" | "creating";
    }
  | { readonly kind: "confirmingDelete"; readonly orderId: string }
  | {
      readonly kind: "confirmingDiscard";
      readonly writing: WritingState;
      readonly target: LeaveTarget;
    };

export type PanelAction =
  | { readonly type: "select"; readonly orderId: string | null }
  | { readonly type: "edit" }
  | { readonly type: "create" }
  | { readonly type: "close" }
  | { readonly type: "dirtyChanged"; readonly dirty: boolean }
  | { readonly type: "save"; readonly order: Order }
  | { readonly type: "saved" }
  | { readonly type: "cancel" }
  | { readonly type: "askDelete" }
  | { readonly type: "deleted" }
  | { readonly type: "discard" }
  | { readonly type: "keepEditing" };

export const CLOSED: PanelState = { kind: "closed" };

function isWriting(state: PanelState): state is WritingState {
  return state.kind === "editing" || state.kind === "creating";
}

/** Where `target` leads from a panel with nothing to lose. */
function leave(target: LeaveTarget): PanelState {
  switch (target.kind) {
    case "select":
      return target.orderId === null
        ? CLOSED
        : { kind: "viewing", orderId: target.orderId };
    case "create":
      return { kind: "creating", dirty: false };
    case "close":
      return CLOSED;
  }
}

/**
 * Asks to go to `target`: at once, unless a form holds unsaved changes,
 * which ask first; never while a save is on its way, which nothing
 * interrupts.
 */
function requestLeave(state: PanelState, target: LeaveTarget): PanelState {
  if (state.kind === "saving" || state.kind === "confirmingDiscard") {
    return state;
  }
  if (isWriting(state) && state.dirty) {
    return { kind: "confirmingDiscard", writing: state, target };
  }
  return leave(target);
}

/**
 * Every move the panel makes. Choosing a row, a new order or closing
 * leaves the panel as `requestLeave` allows. A save ends on the saved
 * order; Cancel drops the changes on purpose, going back to the order or
 * closing a new one.
 */
export function panelReducer(
  state: PanelState,
  action: PanelAction,
): PanelState {
  switch (action.type) {
    case "select":
      return requestLeave(state, { kind: "select", orderId: action.orderId });
    case "create":
      return requestLeave(state, { kind: "create" });
    case "close":
      return requestLeave(state, { kind: "close" });
    case "edit":
      return state.kind === "viewing"
        ? { kind: "editing", orderId: state.orderId, dirty: false }
        : state;
    case "dirtyChanged":
      return isWriting(state) && state.dirty !== action.dirty
        ? { ...state, dirty: action.dirty }
        : state;
    case "save":
      return isWriting(state)
        ? { kind: "saving", order: action.order, from: state.kind }
        : state;
    case "saved":
      return state.kind === "saving"
        ? { kind: "viewing", orderId: state.order.id }
        : state;
    case "cancel":
      switch (state.kind) {
        case "editing":
        case "confirmingDelete":
          return { kind: "viewing", orderId: state.orderId };
        case "creating":
          return CLOSED;
        default:
          return state;
      }
    case "askDelete":
      return state.kind === "viewing"
        ? { kind: "confirmingDelete", orderId: state.orderId }
        : state;
    case "deleted":
      return state.kind === "confirmingDelete" ? CLOSED : state;
    case "discard":
      return state.kind === "confirmingDiscard" ? leave(state.target) : state;
    case "keepEditing":
      return state.kind === "confirmingDiscard" ? state.writing : state;
  }
}

/** The form's state when the panel shows one taking edits, the confirm over it included. */
export function writingState(state: PanelState): WritingState | undefined {
  if (state.kind === "confirmingDiscard") {
    return state.writing;
  }
  return isWriting(state) ? state : undefined;
}

/** Whether the panel holds changes a reload or a move would lose. */
export function hasUnsavedChanges(state: PanelState): boolean {
  return writingState(state)?.dirty === true;
}

/** The order the panel is about, as the grid's selection: none while closed or writing a new one. */
export function panelOrderId(state: PanelState): string | null {
  switch (state.kind) {
    case "viewing":
    case "editing":
    case "confirmingDelete":
      return state.orderId;
    case "saving":
      return state.from === "editing" ? state.order.id : null;
    case "confirmingDiscard":
      return panelOrderId(state.writing);
    case "closed":
    case "creating":
      return null;
  }
}
