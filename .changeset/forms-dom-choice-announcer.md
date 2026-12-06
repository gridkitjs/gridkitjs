---
"@gridkitjs/forms-dom": minor
---

Adds `createChoiceAnnouncer`, a polite live region for a choice list:
`results(query, count)` reads "12 results" or "No matches for “par”" once
typing pauses (500 ms by default), never per key, and `selected(count)`
reads "3 selected" at once. The texts are forms-core's `resultCount`,
`noMatches` and `selectedCount` messages.
