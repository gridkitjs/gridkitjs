---
"@gridkitjs/dom": minor
---

Adds `focusCellEditor(editor, caret, control?)`, which moves focus into an editor drawn inside a grid cell: `control`, or its first focusable element without one, focused without the browser's scroll and with the cell then scrolled into view to the nearest edge. A text field gets its text selected (`"selectAll"`) or the caret after it (`"end"`), with the type `CellEditorCaret`.
