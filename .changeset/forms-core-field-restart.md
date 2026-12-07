---
"@gridkitjs/forms-core": minor
---

Adds `FieldController.restart(value)` and `CompositeController.restart(value)`,
which start a field over holding `value`, untouched, with no event: typed text
and a refusal are dropped, the messages hide until something reveals them
again, and a pending check or `resolveText` reading is dropped. A focused field
keeps its focus. `fieldReducer` takes the matching `{ type: "restart", value,
validation }` action in every phase. A composite restarts its parts and its
field together.
