---
"@gridkitjs/react": minor
---

Breaking: And/Or between the filter menu's two conditions is a forms
`ChoiceGroup`, still a radio group named "Combine conditions" with radios
named "And" and "Or", one stop for Tab, the arrow keys moving between them.
The `.gridkit-filter-menu-combinator-option` labels are gone.

**Before:** `.gridkit-filter-menu-combinator` held two
`label.gridkit-filter-menu-combinator-option`, each with a native radio.

**After:** `.gridkit-filter-menu-combinator` is the group's root `<div>`
(`role="radiogroup"`), its options `.gridkit-forms-choice-group-option`.
Tests that find the radios by role and name are unchanged.

**To migrate,** style the options through the forms classes
(`.gridkit-filter-menu-combinator .gridkit-forms-choice-group-option`).
