---
"@gridkitjs/forms-core": minor
---

Adds the options model the choice inputs share: `ChoiceOption` (a `value`
key, a `label`, and optionally a `description`, `disabled`, a `group`,
extra `columns`, `keywords` and the app's `data`), `TreeOption`,
`OptionKey`, `sameKey`, `keyText`, `standInOption`, `findDuplicateKeys`, and
`flattenOptions`, which turns a list into group headers, options and action
rows.

Adds matching: `createOptionIndex`, `matchOption` and `matchText` match a
query in `"contains"`, `"startsWith"` or `"words"` mode on any of an
option's fields, folding case and accents per grapheme (`foldText`, with
Turkish dotted and dotless i handled), and return highlight ranges on the
original text. An `OptionMatcher` can replace or wrap the built-in matcher.
