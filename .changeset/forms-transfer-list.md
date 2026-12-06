---
"@gridkitjs/forms": minor
---

Add `TransferList`, two lists side by side: the options not chosen and
the chosen ones, with buttons between them that move the ticked options
across, or every option a list shows. Its value is the chosen keys in the
chosen list's order. Each list ticks as a `ListBox` with `multiple` does,
and Enter or a double click moves the ticked options, or the
focused one. `searchable` puts a search box above each list, and
`orderable` lets the user set the order with "Move up" and "Move down",
Alt with an arrow, or a mouse drag. Every move commits at once with
`source` and `trigger` `"picker"`, its details carry `moved`, and each
move is announced. `maxCount` and `minCount` limit the count, and on a
narrow container the lists stack.

```tsx
<Field label="Permissions">
  <TransferList name="permissions" options={permissions} searchable orderable />
</Field>
```

It also re-exports `TransferDetails` and `TransferMove` from
`@gridkitjs/forms-core`.
