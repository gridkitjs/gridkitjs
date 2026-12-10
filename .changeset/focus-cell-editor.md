---
"@gridkitjs/dom": minor
---

Adds `focusCellEditor(editor, caret)`, which moves focus into an editor drawn inside a grid cell: its first focusable element, focused without the browser's scroll and with the cell then scrolled into view to the nearest edge. A text field gets its text selected (`"selectAll"`) or the caret after it (`"end"`), with the type `CellEditorCaret`.
