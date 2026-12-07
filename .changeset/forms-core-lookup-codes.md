---
"@gridkitjs/forms-core": minor
---

Adds the logic of a lookup's typed code. `LookupOption` is a `ChoiceOption`
whose `label` is the code, and `LookupSource` an `OptionSource` with an
optional `matchCode`. `matchCodeIn` and `sameCode` compare codes trimmed,
inner white space as one space, and folded as choice labels are matched.
`createCodeResolver` answers a code with a `CodeMatch` (`exact`, `several`,
`partial` or `none`): from the value held, a fresh page in the cache, a
whole local list or an answer it remembers when they decide, else from the
source (`matchCode`, or `search`), aborting a superseded request and
ignoring its late answer. Its state is a `CodeResolution`, every transition
in `codeResolutionReducer`.
