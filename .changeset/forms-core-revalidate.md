---
"@gridkitjs/forms-core": minor
---

Adds `FieldController.revalidate()`, which runs the validators again on the
value held and fires `onValidate` (`source: "api"`) with no change: for an
input whose validators read state outside its value.
