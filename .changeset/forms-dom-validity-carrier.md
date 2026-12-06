---
"@gridkitjs/forms-dom": minor
---

`attachValidityCarrier(carrier, control, controller)` makes a visually
hidden `<input>` hold a field's first error as its custom validity, for a
control that takes no constraint validation (a select-only combobox's
`<button>`), so a plain `<form>` refuses to submit; focusing the carrier
moves focus on to the control. `AttachedTextInput` gains `refresh()`,
which writes the controller's text into the control again when it changed
without the field changing, such as a label arriving after its key.
