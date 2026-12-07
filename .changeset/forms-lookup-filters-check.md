---
"@gridkitjs/forms": minor
---

`LookupBase` in `@gridkitjs/forms/renderer` checks its value again when
its `filters` change by value. The value stays; the source's `resolve` is
asked for its keys under the new filters, and a key missing from the
answer is flagged with `lookupFilteredOut(code)`, an error that blocks
submit until another record is chosen or the filters admit it again.
Without `resolve` nothing is checked. With the new `clearOnFiltersChange`
the value is cleared instead, `onChange` firing with `source: "api"`,
unless the app changes `value` in the same render.
