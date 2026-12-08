---
"@gridkitjs/forms": minor
---

Every input's `InputHandle` gains `getError()`, the error that refuses a submit
now, shown or not (the same text the input sets as its control's custom
validity, or `null`), and `restart(value)`, which starts the field over holding
`value` with no event: the typed text and the shown messages go, and a check in
flight is dropped. Inside a `Form`, the handle's `focus()` now opens a
collapsed `FormSection` around the input first, as a refused submit does.
