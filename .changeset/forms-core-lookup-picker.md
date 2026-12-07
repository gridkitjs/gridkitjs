---
"@gridkitjs/forms-core": minor
---

Adds the logic of a lookup's picker dialog. `pickerReducer` holds what the
dialog has chosen (`PickerState`: `closed`, or `open` with the keys, their
options and the search), with the actions `open`, `search`, `select`,
`toggle`, `remove`, `choose` and `cancel`. `createPickerLoader` asks a
server for the dialog's rows (`PickerPage`), debounced, aborting a
superseded request and ignoring its late answer, with `retry` after a
failure. `PopupCloseReason` gains `"cancel"`: a dialog closed by its
Cancel button or Escape with nothing chosen. A `switch` over it needs a
`default`, as before.
