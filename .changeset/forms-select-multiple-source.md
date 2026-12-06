---
"@gridkitjs/forms": minor
---

`Select` holds several values with `multiple`: its value is the chosen keys
in the order chosen (`readonly K[] | null`), shown as chips before the
control that keep to one line with a "+3" count while the field is not
focused (`maxChips` caps them) and wrap while it is. Ticking options keeps
the list open; the value commits as the list closes or the field is left,
and a chip removed with its button, Backspace or Delete commits at once.
← from an empty search box moves to the chips. `maxCount` disables the
other options once reached and makes a longer value an error, `minCount`
refuses a value holding fewer, and `selectAll` adds a "Select all" row.
Its props type is `MultipleSelectProps`.

`Select` takes its options from a server with `source` (an `OptionSource`,
re-exported with `createOptionCache` and the types a source is written
against): it asks as the list opens and as the search pauses, shows that
it loads, loads the next page as the list nears its end, ignores an answer
a newer search replaced, and offers to try again after a failure, which
`onLoadError` reports. `filters` are the source's dependent values,
`cache` shares its pages and labels between inputs, and `valueOptions`
gives the labels of a value the list does not hold. A value whose label
is not loaded is asked of the source's `resolve`; one the source no longer
has stays, marked, with a warning. The handle's `reload()` forgets the
cached pages.

A searchable `Select` with string keys commits text no label matches as
the key itself with `allowCustomValue`, and `onCreate` adds a "Create"
row for new text, whose returned option (at once or awaited) is chosen.
