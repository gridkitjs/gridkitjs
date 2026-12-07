---
"@gridkitjs/forms": minor
---

`LookupBase` in `@gridkitjs/forms/renderer` takes `renderDropdown`, which
draws the suggestions' popup content (a grid of records) in place of the
option list, from a new `LookupDropdownSlot`: the records the typed code
matches, where the source stands, `choose`, `returnFocus` and `setHandle`.
↓ in the code field focuses the content's first row; focus in it stays in
the field, and Escape, Tab, a choice and a printable key bring it back to
the code field. The code field now carries `aria-haspopup`: `"listbox"`, or
`"grid"` with a dropdown.
