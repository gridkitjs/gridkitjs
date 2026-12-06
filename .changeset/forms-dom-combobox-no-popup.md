---
"@gridkitjs/forms-dom": minor
---

`attachCombobox` takes an optional `popup` option. With `popup: false`
the control is a plain text box with no popup, such as a tag input with no
suggestions: nothing opens, and it writes no `aria-expanded`,
`aria-controls` or `aria-activedescendant`, while the chip keys, focus,
commits and reverts work as before.

It also leaves alone the keydown WebKit fires after a composition ends
(`keyCode` 229), so the Enter that ends a composition never chooses an
option.
