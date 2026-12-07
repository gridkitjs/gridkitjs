---
"@gridkitjs/forms": minor
---

`LookupBase` in `@gridkitjs/forms/renderer` takes `recentKey` and
`recentCount`. With `recentKey`, the records chosen by typing or picking
are kept in `localStorage` under `"gridkit-forms-lookup:<recentKey>"`,
without their `data`, and listed under a `lookupRecent` header at the top
of the suggestions while the code is empty: at most `recentCount` (default
5), those chosen under the current `filters`, and with several values none
already chosen. A blocked or full storage means no recent values. Without
`recentKey` nothing is kept or listed.
