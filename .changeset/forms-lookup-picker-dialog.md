---
"@gridkitjs/forms": minor
---

Adds a picker dialog to `LookupBase` in `@gridkitjs/forms/renderer`. With
the new `picker` prop, the lookup's box ends with a search button, and F4
or a press on it opens a modal dialog: a title, search fields (from
`picker.searchFields`, or drawn by `picker.renderSearch`), the records drawn
by `picker.renderContent`, the chosen records as chips with `multiple`, and
Cancel and Choose. Choose picks the records with `source` and `trigger`
`"picker"`; Cancel, Escape and a press on the backdrop change nothing, and
focus goes back to the box. `onPickerOpenChange` hears it open and close,
and the handle, now `LookupBaseHandle`, gains `openPicker()` and
`closePicker()`. The renderer entry exports `LookupBasePicker`,
`LookupPickerSlot`, `LookupPickerContentHandle`, `PickerSearchField` and
`PickerSearchSlot`. Without `picker`, F4 opens the suggestions as before.
