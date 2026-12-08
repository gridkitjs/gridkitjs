---
"@gridkitjs/forms-dom": minor
---

Every custom validity forms-dom sets (`attachTextInput`, `attachToggle`,
`attachChoiceGroup`, `attachValidityCarrier`) is forms-core's `fieldError`, so
it matches an input handle's `getError()`. `ValidityController` now includes
`getState`: a hand-built controller passed to `attachValidityCarrier` needs it
too. A `FieldController` already has it.
