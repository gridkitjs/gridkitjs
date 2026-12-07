---
"@gridkitjs/forms-core": minor
---

Adds a lookup's recent values. `rememberRecent(recent, options, filters,
count)` moves the options chosen to the front, each key once, and keeps at
most `count` (`DEFAULT_RECENT_COUNT`, 5). `recentOptions(recent, filters,
count)` lists those chosen under the same filters, by value. `readRecent`
and `writeRecent` keep them in a `RecentStorage` (`localStorage`, say)
under `recentStorageKey(recentKey)`: each key keeps its type, the record's
`data` is never kept, and a storage that throws, or text that cannot be
read, reads as no recent values.
