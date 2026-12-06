---
"@gridkitjs/forms-core": minor
---

Adds `maxCountRule(max)` and `minCountRule(min)`, validators for a choice
input with several values: more keys than `max` is
`messages.tooManyChoices` (code `"tooManyChoices"`), fewer than `min`
`messages.tooFewChoices` (code `"tooFewChoices"`); an empty value passes
both.

`FormsMessages` gains the strings of a select with several values, a
remote source and created options: `typeMore`, `optionsFailed`, `retry`,
`moreChosen`, `moreChosenLabel`, `chosenList`, `removeChoice`,
`choiceRemoved`, `selectAll`, `selectAllLoaded`, `createOption`, `createFailed`,
`optionMissing`, `tooManyChoices`, `tooFewChoices` and
`maxChoicesReached`. A translation without them shows the English
defaults.
