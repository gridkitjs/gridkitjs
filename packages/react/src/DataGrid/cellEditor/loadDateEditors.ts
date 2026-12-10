import { filterOperatorFamily } from "@gridkitjs/core/renderer";
import type { ColumnDefinition } from "../DataGrid";

type DateEditors = typeof import("./DateEditors");

/** The date editors' module, loading or loaded; one load for every grid on the page. */
let dateEditors: Promise<DateEditors> | undefined;
let loaded: DateEditors | undefined;

/**
 * Loads the cell editors for date and date-time columns, once. Their forms
 * inputs carry the calendar, so they stay out of the grid's own bundle
 * until a grid that can edit a date cell is drawn.
 */
export function loadDateEditors(): Promise<DateEditors> {
  dateEditors ??= import("./DateEditors").then((module) => {
    loaded = module;
    return module;
  });
  return dateEditors;
}

/** The date editors, once loaded: an editor drawn then needs no wait. */
export function loadedDateEditors(): DateEditors | undefined {
  return loaded;
}

/** Whether `column`'s cells may be edited in a date or date-time editor. */
export function editsInDateEditor<Row>(column: ColumnDefinition<Row>): boolean {
  return (
    column.editable !== undefined &&
    column.editable !== false &&
    column.editTemplate === undefined &&
    column.options === undefined &&
    column.valueParser === undefined &&
    filterOperatorFamily(column.type) === "date"
  );
}
