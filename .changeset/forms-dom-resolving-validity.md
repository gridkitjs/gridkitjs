---
"@gridkitjs/forms-dom": minor
---

While a field's text is being resolved (its reading is `resolving`),
`attachTextInput` sets the control's custom validity to the new
`TextInputOptions.resolvingValidity` (default
`defaultFormsMessages.lookupChecking`), so a submit then is refused. No
message shows it, and the answer clears it.
