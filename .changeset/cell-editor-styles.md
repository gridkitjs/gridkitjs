---
"@gridkitjs/theme-tailwind": minor
"@gridkitjs/theme-css": minor
---

Styles the cell editor: `.gridkit-cell-editor` fills the cell being edited (`.gridkit-grid-cell.is-editing`) over its padding box, opaque and with the grid's focus ring, in pinned columns too; the built-in editor's forms input, `.gridkit-cell-editor-input`, fills it with no border or ring of its own and keeps the cell's inline padding, so the cell keeps its size, a boolean's checkbox sitting at the cell's start; `.is-invalid` rings it in the error colour, and `.gridkit-cell-editor-error` hangs under it, over the rows below, without moving them, in the grid's text colour with an error-coloured border. `.gridkit-data-grid-body` is now its own stacking context (`isolation: isolate`), which keeps what the rows lift over each other under the header and footer; nothing painted differs for a grid without an editor.
