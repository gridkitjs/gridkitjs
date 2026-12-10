import { useEffect, useReducer, useState } from "react";
import { FormsProvider } from "@gridkitjs/forms";
import { AppHeader } from "./AppHeader";
import { useAppSettings } from "./appSettings";
import { OrderPanel } from "./OrderPanel";
import { OrdersGrid } from "./OrdersGrid";
import {
  nextOrderId,
  orderFromValues,
  type Order,
  type OrderValues,
} from "./orders";
import {
  CLOSED,
  hasUnsavedChanges,
  panelOrderId,
  panelReducer,
} from "./panelState";
import { seedOrders } from "./seedOrders";
import { useUnloadGuard } from "./useUnloadGuard";

/** How long the stand-in server takes to store an order. */
const SAVE_DELAY = 400;

/** `orders` with `order` in place of the one sharing its id, or added first when none does. */
function upsert(orders: readonly Order[], order: Order): readonly Order[] {
  return orders.some((entry) => entry.id === order.id)
    ? orders.map((entry) => (entry.id === order.id ? order : entry))
    : [order, ...orders];
}

/**
 * An order-management screen built the way an app on GridKit would be: the
 * orders grid, and beside it a panel with the chosen order's form, both
 * drawn from one set of field definitions and shown in one locale. The
 * orders live in memory; a save reaches them after a short delay, as a
 * server's answer would.
 */
export function OrdersApp() {
  const [settings, changeSettings] = useAppSettings();
  const { locale } = settings;
  const [orders, setOrders] = useState(seedOrders);
  const [panel, dispatch] = useReducer(panelReducer, CLOSED);
  useUnloadGuard(hasUnsavedChanges(panel));

  useEffect(() => {
    if (panel.kind !== "saving") {
      return;
    }
    const timer = setTimeout(() => {
      setOrders((current) => upsert(current, panel.order));
      dispatch({ type: "saved" });
    }, SAVE_DELAY);
    return () => {
      clearTimeout(timer);
    };
  }, [panel]);

  const save = (orderId: string | null, values: OrderValues) => {
    dispatch({
      type: "save",
      order: orderFromValues(orderId ?? nextOrderId(orders), values),
    });
  };

  return (
    <FormsProvider locale={locale}>
      <div className="flex min-h-dvh flex-col">
        <AppHeader settings={settings} onChange={changeSettings} />
        <main className="grid flex-1 items-start gap-6 p-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
          <section aria-label="Order list" className="min-w-0">
            <OrdersGrid
              orders={orders}
              locale={locale}
              selectedId={panelOrderId(panel)}
              onSelect={(orderId) => {
                dispatch({ type: "select", orderId });
              }}
              onOpen={(orderId) => {
                dispatch({ type: "select", orderId });
                dispatch({ type: "edit" });
              }}
              onNewOrder={() => {
                dispatch({ type: "create" });
              }}
            />
          </section>
          <OrderPanel
            state={panel}
            orders={orders}
            locale={locale}
            dispatch={dispatch}
            onSave={save}
            onDelete={(orderId) => {
              setOrders((current) =>
                current.filter((order) => order.id !== orderId),
              );
              dispatch({ type: "deleted" });
            }}
          />
        </main>
      </div>
    </FormsProvider>
  );
}
