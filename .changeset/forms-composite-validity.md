---
"@gridkitjs/forms": minor
---

`NumberRangeInput`, `DateRangeInput`, `DateTimeRangeInput`, `TimeRangeInput`,
`AmountInput` and `QuantityInput` now hold the error of the whole input (a
required range left empty, an end before `min`, a reversed range) on a hidden
`data-gridkit-forms-validity` input after their parts, so a `Form` or a plain
`<form>` refuses the submit and focuses the input. Before, only an end's own
unreadable text refused it, and a range with an error of the whole was
submitted.
