import { useId, type Dispatch } from "react";
import { BUTTON } from "./buttons";
import { OrderForm } from "./OrderForm";
import type { Order, OrderValues } from "./orders";
import type { PanelAction, PanelState } from "./panelState";

export interface OrderPanelProps {
  readonly state: PanelState;
  readonly orders: readonly Order[];
  readonly locale: string;
  readonly dispatch: Dispatch<PanelAction>;
  /** Asks the store to save `values`, as the order `orderId` names or as a new one. */
  readonly onSave: (orderId: string | null, values: OrderValues) => void;
  readonly onDelete: (orderId: string) => void;
}

function findOrder(
  orders: readonly Order[],
  orderId: string,
): Order | undefined {
  return orders.find((order) => order.id === orderId);
}

/** The panel's heading for `state`, naming the order it is about. */
function panelTitle(state: PanelState): string {
  switch (state.kind) {
    case "closed":
      return "Order details";
    case "creating":
      return "New order";
    case "saving":
      return state.from === "creating"
        ? "New order"
        : `Order ${state.order.id}`;
    default:
      return `Order ${state.orderId}`;
  }
}

/** The order `state` shows in its form, `null` for a new one, or `undefined` when it shows none. */
function shownOrder(
  state: PanelState,
  orders: readonly Order[],
): Order | null | undefined {
  switch (state.kind) {
    case "closed":
    case "confirmingDelete":
      return undefined;
    case "creating":
      return null;
    case "saving":
      return state.from === "creating"
        ? null
        : findOrder(orders, state.order.id);
    default:
      return findOrder(orders, state.orderId);
  }
}

/**
 * The detail panel beside the grid, labelled by its heading: a hint while
 * no order is chosen, the order's form, or the confirm a delete asks for.
 */
export function OrderPanel({
  state,
  orders,
  locale,
  dispatch,
  onSave,
  onDelete,
}: OrderPanelProps) {
  const headingId = useId();
  const order = shownOrder(state, orders);
  const saving = state.kind === "saving";

  return (
    <aside
      aria-labelledby={headingId}
      className="rounded-lg border border-gridkit-line bg-gridkit-surface p-5"
    >
      <h2 id={headingId} className="mb-4 text-lg font-semibold">
        {panelTitle(state)}
      </h2>
      {state.kind === "closed" && (
        <p className="text-sm text-gridkit-fg-muted">
          Choose an order in the grid to see it here, or start a new one.
        </p>
      )}
      {state.kind === "confirmingDelete" && (
        <div role="alertdialog" aria-labelledby={`${headingId}-confirm`}>
          <p id={`${headingId}-confirm`} className="text-sm">
            Delete order {state.orderId}? This can't be undone.
          </p>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              className={BUTTON.danger}
              // The confirm takes focus, so a keyboard user lands on it.
              autoFocus
              onClick={() => {
                onDelete(state.orderId);
              }}
            >
              Delete order
            </button>
            <button
              type="button"
              className={BUTTON.secondary}
              onClick={() => {
                dispatch({ type: "cancel" });
              }}
            >
              Keep it
            </button>
          </div>
        </div>
      )}
      {order !== undefined && (
        <OrderForm
          // Another order, or a new one, starts a form of its own.
          key={order?.id ?? "new"}
          order={order}
          locale={locale}
          editing={
            state.kind === "editing" ||
            state.kind === "creating" ||
            state.kind === "saving"
          }
          saving={saving}
          onSave={(values) => {
            onSave(order?.id ?? null, values);
          }}
          onCancel={() => {
            dispatch({ type: "cancel" });
          }}
          onEdit={() => {
            dispatch({ type: "edit" });
          }}
          onDelete={() => {
            dispatch({ type: "askDelete" });
          }}
        />
      )}
      {/* Always in the page, so a screen reader hears the text it takes. */}
      <p role="status" className="mt-3 text-sm text-gridkit-fg-muted">
        {saving ? "Saving the order…" : ""}
      </p>
    </aside>
  );
}
