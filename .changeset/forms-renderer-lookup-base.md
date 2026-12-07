---
"@gridkitjs/forms": minor
---

Add the renderer-tier entry `@gridkitjs/forms/renderer`, for packages that draw more of an input. It exports `LookupBase`, the grid-free part of a lookup: a code field whose typed code resolves on Enter, Tab or leaving it to the record with that code (at once from what is loaded, or by asking the source's `matchCode` or `search`), stays as typed with an error when it names no single record, suggests records in columns as it is typed, and shows the chosen record in read-only `descriptions`. Its events carry `SingleLookupDetails` (`records`, `record`, `previousRecord` and `match`, how the typed code matched). It renders `gridkit-forms-lookup` (`is-checking`, `is-pending`, `is-resolving`), `gridkit-forms-lookup-code`, `gridkit-forms-lookup-popup` and the `gridkit-forms-lookup-description*` classes. Like the rest of the renderer tier, the entry may change in a minor release.
