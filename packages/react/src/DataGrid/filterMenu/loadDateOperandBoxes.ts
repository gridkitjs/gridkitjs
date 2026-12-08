/** The date boxes' module, loading or loaded; one load for every grid on the page. */
let dateOperandBoxes: Promise<typeof import("./DateOperandBoxes")> | undefined;

/**
 * Loads the filter menu's date and date-and-time boxes, once. Their forms
 * inputs carry the calendar, the largest part of the forms a grid draws,
 * so they stay out of the grid's own bundle until a date column's filter
 * menu first opens.
 */
export function loadDateOperandBoxes(): Promise<
  typeof import("./DateOperandBoxes")
> {
  dateOperandBoxes ??= import("./DateOperandBoxes");
  return dateOperandBoxes;
}
