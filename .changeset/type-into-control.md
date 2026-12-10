---
"@gridkitjs/forms-dom": minor
---

`attachTextInput` and `attachSegments` return a `type(text)` that types `text` as though the keyboard had, focusing the control first when focus is elsewhere: over a text control's selection, or into the segment typing is in (the free-text box while it shows). The field's `beforeInput` and its filter judge it as they would a key, so a fixed-decimal number field moves to its decimals on a typed separator. It is for a renderer that opens a field from a key typed somewhere else, such as a grid cell's editor.
