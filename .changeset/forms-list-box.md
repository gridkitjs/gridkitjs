---
"@gridkitjs/forms": minor
---

Add `ListBox`, a list of options always in view. With one value the
arrows choose as they move (`selectionFollowsFocus`, on by default); with
`multiple`, Space ticks, Shift ticks a range, Ctrl+A ticks every option,
and `maxCount`, `minCount` and `selectAll` work as in a `Select`.
`searchable` adds a search box that filters the list, `height` sets its
height, and it takes a `Select`'s options props: groups, `renderOption`,
long lists drawn only in view, and a `source`. Every change commits at
once with `source` and `trigger` `"picker"`.

```tsx
<Field label="Attendees">
  <ListBox multiple searchable selectAll name="attendees" options={people} />
</Field>
```
