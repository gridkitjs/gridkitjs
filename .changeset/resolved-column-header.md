---
"@gridkitjs/core": minor
"@gridkitjs/react": minor
---

A resolved column calls what its header shows `header`, and
`resolveColumnHeader(column)` returns it, so neither shares a name with a
column definition's `label`, the plain text. `ResolvedColumn.label` and
`resolveColumnLabel` still give the same values and are deprecated, kept
through 1.x:

```ts
// Before
event.column.label; // the header's content, not the definition's label
resolveColumnLabel(definition);

// After
event.column.header;
resolveColumnHeader(definition);
```

`event.column.column.label` is still the column definition's own `label`.
