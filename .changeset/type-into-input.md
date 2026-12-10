---
"@gridkitjs/forms": minor
---

The renderer entry `@gridkitjs/forms/renderer` adds `typeIntoInput(handle, text)`, which types `text` into the input an input's `handleRef` handle belongs to as though the keyboard had, focusing it first when focus is elsewhere, for a package that opens an input from a key typed somewhere else, as a grid cell's editor is. It types over a text box's selection, or into the segment typing is in of a date or time input, through the input's own pipeline: `onBeforeInput` and the input's filter judge it as they would a key, so a fixed-decimal `NumberInput` moves to its decimals on a typed separator. It returns whether the input takes typing: the inputs built on `useFieldInput` and the segmented date and time inputs do; a checkbox, a switch and the choice inputs do not.
