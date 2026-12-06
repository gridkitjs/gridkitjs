---
"@gridkitjs/forms-core": minor
---

Adds what a tag input and an autocomplete are built on. `TagDetails`
(`added`, `removed`, `invalid`, `pending`) and `tagDetails(value, previous,
isInvalid, pending)` are a tag input's event details; `splitTags(text,
separators)` cuts typed or pasted text at each separator and at line
breaks, and `hasTagSeparator` says whether it holds one. `tagMessages`
and `isInvalidTag` check one tag as text of its own, and
`tagsRule(validators)` makes the whole value invalid while any tag is,
with `messages.invalidTags(count, tags)` naming them (code
`"invalidTags"`). `AutocompleteDetails` (`option`, `query`) are an
autocomplete's.

`emailRule()` refuses text that is not one plain e-mail address
(`name@example.com`) with `messages.invalidEmail` (code `"email"`); it
checks the shape only.

`FormsMessages` gains `invalidEmail`, `tagEntries`, `duplicateTag`,
`invalidTags` and `notValid`. A translation without them shows the
English defaults.
