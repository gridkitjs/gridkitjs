/** The editor `CellEditor` draws over the cell being edited. */
const CELL_EDITOR = ".gridkit-cell-editor";

/** The cell being edited, its editor included. */
const EDITING_CELL = ".gridkit-grid-cell.is-editing";

/**
 * What a press can focus: a control, or anything that takes focus by
 * `tabindex`. A cell is among them, so the nearest one from a press in a
 * cell's own markup is the cell.
 */
const FOCUSABLE =
  "input, select, textarea, button, a[href], label, summary, [contenteditable], [tabindex]";

/**
 * Whether `target` is inside a cell editor, whose keys and menu are its own:
 * the grid's handlers leave them alone.
 */
export function isInCellEditor(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(CELL_EDITOR) !== null;
}

/**
 * Whether `target` is inside the cell being edited, where a click or a
 * double-click is the editor's and neither selects nor reports a row click.
 */
export function isInEditingCell(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(EDITING_CELL) !== null;
}

/**
 * Whether a press on `target` lands in the cell being edited but on none of
 * its editor's controls: on the editor's own markup, beside a checkbox, or
 * on its message. The browser would focus the cell, taking focus out of the
 * editor while it stays in its cell; the caller prevents that, so the press
 * leaves focus in the editor.
 */
export function isPressBesideEditorControls(
  target: EventTarget | null,
): boolean {
  if (!(target instanceof Element)) {
    return false;
  }
  const cell = target.closest(EDITING_CELL);
  return cell !== null && target.closest(FOCUSABLE) === cell;
}

/** The editor `element` is drawn in, or `null` outside one. */
export function editorOf(element: Element): HTMLElement | null {
  return element.closest<HTMLElement>(CELL_EDITOR);
}

/** The cell an editor is drawn in. */
export function cellOf(editor: HTMLElement): HTMLElement {
  return editor.closest<HTMLElement>("[data-gridkit-column]") ?? editor;
}

/**
 * The elements the editor's controls own by `aria-controls` or `aria-owns`:
 * a select's list, a date's calendar, drawn into the body while open.
 */
function ownedElements(editor: HTMLElement): HTMLElement[] {
  const document = editor.ownerDocument;
  const ids = Array.from(
    editor.querySelectorAll("[aria-controls], [aria-owns]"),
    (owner) =>
      `${owner.getAttribute("aria-controls") ?? ""} ${owner.getAttribute("aria-owns") ?? ""}`,
  )
    .join(" ")
    .split(/\s+/)
    .filter((id) => id !== "");
  return ids
    .map((id) => document.getElementById(id))
    .filter((element) => element !== null);
}

/**
 * Whether `target` is inside the editor: in the cell it is drawn in, or in
 * a popup one of its controls owns, wherever that is drawn.
 */
export function isInEditor(
  editor: HTMLElement,
  target: EventTarget | null,
): boolean {
  if (!(target instanceof Node)) {
    return false;
  }
  return (
    cellOf(editor).contains(target) ||
    ownedElements(editor).some((owned) => owned.contains(target))
  );
}

/** Whether `target` is a combobox whose list is closed. */
export function isClosedCombobox(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.getAttribute("role") === "combobox" &&
    target.getAttribute("aria-expanded") === "false"
  );
}
