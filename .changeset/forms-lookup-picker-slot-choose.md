---
"@gridkitjs/forms": minor
---

`LookupPickerSlot.choose()` in `@gridkitjs/forms/renderer`, called with no
records, commits the keys chosen so far only when the dialog's Choose
could: it does nothing with one value and none chosen, or with more values
chosen than `maxCount` allows. Content that answers a key of its own with
it, such as a grid taking Ctrl+Enter, keeps to the dialog's rules.
