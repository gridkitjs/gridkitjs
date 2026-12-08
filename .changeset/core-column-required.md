---
"@gridkitjs/core": minor
---

A column with `required: true` (from the shared field definition) refuses to
commit a cell edit that leaves it blank (`null`, `undefined` or `""`): the
editor stays open showing the new `cellEditRequired` message ("Enter a
value"), and `validate` is not asked. Committing an empty cell unchanged
still closes the editor.
