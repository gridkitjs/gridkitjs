/**
 * Where the caret goes in the text field an editor starts with: all of its
 * text selected, to be typed over, or after its last character, to type on.
 */
export type CellEditorCaret = "selectAll" | "end";

/** Everything focusable by script, the first of which an editor focuses. */
const FOCUSABLE =
  "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]";

/**
 * Input types that take a text selection. `setSelectionRange` throws on the
 * others, a date field among them.
 */
const SELECTABLE_INPUTS = new Set(["text", "search", "url", "tel", "password"]);

function isSelectableText(
  element: Element,
): element is HTMLInputElement | HTMLTextAreaElement {
  return (
    element instanceof HTMLTextAreaElement ||
    (element instanceof HTMLInputElement && SELECTABLE_INPUTS.has(element.type))
  );
}

/**
 * Moves focus into an editor drawn inside a grid cell: onto `control`, or
 * without one onto the editor's first focusable element, and, when that is
 * a text field, selects its text or puts the caret after it, as `caret`
 * says. Returns whether anything took focus.
 *
 * Focused without the browser's own scroll, which ignores the scroll margins
 * a renderer gives its cells for the header, footer and pinned columns
 * stuck over them; the cell holding the editor (`[data-gridkit-column]`) is
 * then scrolled into view to the nearest edge, as `focusDrawnCell` scrolls a
 * cell.
 */
export function focusCellEditor(
  editor: HTMLElement,
  caret: CellEditorCaret,
  control?: HTMLElement | null,
): boolean {
  const target = control ?? editor.querySelector<HTMLElement>(FOCUSABLE);
  if (target === null) {
    return false;
  }
  target.focus({ preventScroll: true });
  if (target.ownerDocument.activeElement !== target) {
    return false;
  }
  if (isSelectableText(target)) {
    if (caret === "selectAll") {
      target.select();
    } else {
      const end = target.value.length;
      target.setSelectionRange(end, end);
    }
  }
  (
    editor.closest<HTMLElement>("[data-gridkit-column]") ?? editor
  ).scrollIntoView({ block: "nearest", inline: "nearest" });
  return true;
}
