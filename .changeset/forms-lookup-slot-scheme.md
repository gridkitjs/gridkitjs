---
"@gridkitjs/forms": minor
---

`LookupPickerSlot` and `LookupDropdownSlot` in `@gridkitjs/forms/renderer`
carry `scheme`: the colour scheme the picker dialog or the dropdown is
pinned to, its field's (`"light"` or `"dark"`), or `null` when it follows
the page, so content with a palette of its own, such as a grid, can pin
itself to the same scheme.
