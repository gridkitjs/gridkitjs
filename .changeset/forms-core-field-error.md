---
"@gridkitjs/forms-core": minor
---

Adds `fieldError(state, messages, checkingText)`, the error that refuses a
submit now, shown or not yet: `checkingText` while the field's `resolveText`
reads its text, else the first error message, else `null`. Warnings and info
never count.
