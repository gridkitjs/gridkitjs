import type { Order } from "./orders";

/**
 * What the detail panel beside the grid shows: nothing chosen, the chosen
 * order read-only, the order open for editing, a new order being written,
 * an order on its way to the store, or a delete waiting for its confirm.
 */
export type PanelState =
  | { readonly kind: "closed" }
  | { readonly kind: "viewing"; readonly orderId: string }
  | { readonly kind: "editing"; readonly orderId: string }
  | { readonly kind: "creating" }
  | {
      readonly kind: "saving";
      readonly order: Order;
      readonly from: "editing" | "creating";
    }
  | { readonly kind: "confirmingDelete"; readonly orderId: string };

export type PanelAction =
  | { readonly type: "select"; readonly orderId: string | null }
  | { readonly type: "edit" }
  | { readonly type: "create" }
  | { readonly type: "save"; readonly order: Order }
  | { readonly type: "saved" }
  | { readonly type: "cancel" }
  | { readonly type: "askDelete" }
  | { readonly type: "deleted" };

export const CLOSED: PanelState = { kind: "closed" };

/**
 * Every move the panel makes. Choosing a row shows it, dropping an edit
 * in progress, except while a save is on its way, which nothing
 * interrupts. A save ends on the saved order; a cancel goes back to the
 * order, or closes a new one.
 */
export function panelReducer(
  state: PanelState,
  action: PanelAction,
): PanelState {
  switch (action.type) {
    case "select":
      if (state.kind === "saving") {
        return state;
      }
      return action.orderId === null
        ? CLOSED
        : { kind: "viewing", orderId: action.orderId };
    case "edit":
      return state.kind === "viewing"
        ? { kind: "editing", orderId: state.orderId }
        : state;
    case "create":
      return state.kind === "saving" ? state : { kind: "creating" };
    case "save":
      return state.kind === "editing" || state.kind === "creating"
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
  }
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
    case "closed":
    case "creating":
      return null;
  }
}
