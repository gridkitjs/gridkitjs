import {
  serializeGridState,
  type GridState,
  type SerializedGridState,
} from "@gridkitjs/react";

/** The `localStorage` key the orders grid keeps its view under. */
export const VIEW_STORAGE_KEY = "gridkit-playground:orders-view";

/** The slices a saved view keeps: what the user arranged, never what is selected. */
const VIEW_SLICES = [
  "version",
  "columnSizing",
  "columnOrder",
  "columnVisibility",
  "columnPinning",
  "columnSort",
  "filter",
  "groupBy",
  "groupExpansion",
  "pagination",
] as const;

export type SavedView<Row> = Partial<
  Pick<SerializedGridState<Row>, (typeof VIEW_SLICES)[number]>
>;

/** Writes the grid's view to `localStorage`, as JSON. */
export function saveView<Row>(state: GridState<Row>): void {
  const serialized = serializeGridState(state);
  const view = Object.fromEntries(
    VIEW_SLICES.map((slice) => [slice, serialized[slice]]),
  );
  localStorage.setItem(VIEW_STORAGE_KEY, JSON.stringify(view));
}

/** The view saved last, or `undefined` when none is, or what is there no longer reads. */
export function loadView<Row>(): SavedView<Row> | undefined {
  const saved = localStorage.getItem(VIEW_STORAGE_KEY);
  if (saved === null) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(saved);
    return typeof parsed === "object" && parsed !== null ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function clearView(): void {
  localStorage.removeItem(VIEW_STORAGE_KEY);
}
