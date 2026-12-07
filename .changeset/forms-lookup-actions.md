---
"@gridkitjs/forms": minor
---

`LookupBase` in `@gridkitjs/forms/renderer` takes `onCreate`, as
`Select` does: a "Create" row follows typed text no loaded record's code
matches, and the picker dialog gains a New button that creates from its
first search field's text. The record returned, at once or awaited, joins
the lookup's records and is chosen (`source: "picker"`), closing the
dialog; `null` creates nothing, and a rejection shows `createFailed`.
With one value it also takes `onOpenRecord` and `recordHref`, which add
a button or a link after the code (`gridkit-forms-lookup-record-link`,
named `lookupOpenRecord(code)`) that opens the chosen record. The new
`LookupOpenRecordEvent` type is exported from the renderer entry.
