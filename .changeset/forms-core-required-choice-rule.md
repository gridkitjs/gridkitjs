---
"@gridkitjs/forms-core": minor
---

`requiredChoiceRule()` refuses `null` with `messages.requiredChoice`
("Choose an option"): the required check of a choice input, whose value
holds keys, so an empty string passes as a key like any other.
