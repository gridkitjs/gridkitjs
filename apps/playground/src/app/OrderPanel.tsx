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
    case "confirmingDiscard":
      return panelTitle(state.writing);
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
    case "confirmingDiscard":
      return shownOrder(state.writing, orders);
    default:
      return findOrder(orders, state.orderId);
  }
}

/** A question the panel asks before it goes on, taking focus so a keyboard user lands on it. */
function Confirm({
  question,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  readonly question: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}) {
  const questionId = useId();
  return (
    <div
      role="alertdialog"
      aria-labelledby={questionId}
      className="mb-4 rounded border-2 border-gridkit-warning p-3"
    >
      <p id={questionId} className="text-sm">
        {question}
      </p>
      <div className="mt-3 flex gap-3">
        <button
          type="button"
          className={BUTTON.danger}
          autoFocus
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
        <button type="button" className={BUTTON.secondary} onClick={onCancel}>
          {cancelLabel}
        </button>
      </div>
    </div>
  );
}

/**
 * The detail panel beside the grid, labelled by its heading: a hint while
 * no order is chosen, the order's form, and the confirm a delete or
 * leaving unsaved changes asks for.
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
  const discarding = state.kind === "confirmingDiscard";

  return (
    <aside
      aria-labelledby={headingId}
      className="rounded-lg border border-gridkit-line bg-gridkit-surface p-5"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 id={headingId} className="text-lg font-semibold">
          {panelTitle(state)}
        </h2>
        {state.kind !== "closed" && (
          <button
            type="button"
            className={BUTTON.secondary}
            disabled={saving}
            onClick={() => {
              dispatch({ type: "close" });
            }}
          >
            Close
          </button>
        )}
      </div>
      {state.kind === "closed" && (
        <p className="text-sm text-gridkit-fg-muted">
          Choose an order in the grid to see it here, or start a new one.
        </p>
      )}
      {state.kind === "confirmingDelete" && (
        <Confirm
          question={`Delete order ${state.orderId}? This can't be undone.`}
          confirmLabel="Delete order"
          cancelLabel="Keep it"
          onConfirm={() => {
            onDelete(state.orderId);
          }}
          onCancel={() => {
            dispatch({ type: "cancel" });
          }}
        />
      )}
      {discarding && (
        <Confirm
          question="This order has changes that aren't saved. Discard them?"
          confirmLabel="Discard changes"
          cancelLabel="Keep editing"
          onConfirm={() => {
            dispatch({ type: "discard" });
          }}
          onCancel={() => {
            dispatch({ type: "keepEditing" });
          }}
        />
      )}
      {order !== undefined && (
        <OrderForm
          // Another order, or a new one, starts a form of its own.
          key={order?.id ?? "new"}
          order={order}
          locale={locale}
          editing={state.kind !== "viewing"}
          locked={saving || discarding}
          saving={saving}
          onDirtyChange={(dirty) => {
            dispatch({ type: "dirtyChanged", dirty });
          }}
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
