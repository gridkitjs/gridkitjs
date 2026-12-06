---
"@gridkitjs/forms-dom": minor
---

Adds `attachChoiceGroup(root, controller, access, options)`, which
connects a group of native radios (one key) or checkboxes (several keys)
to a forms-core field controller as `attachToggle` does for one
checkbox: a click chooses or ticks through `controller.pick` with
`source` and `trigger` `"toggle"`, the arrow keys in a radio group move
and choose following the writing direction in every browser, the
field's first error is the first input's custom validity, and a form's
reset resets the field.
