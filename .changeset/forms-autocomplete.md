---
"@gridkitjs/forms": minor
---

Add `Autocomplete`, a text box that suggests options as it is typed in. Its value is the text: choosing a suggestion writes its label, and any other text stays as typed. The suggestions come from `options` or a `source`, as a `Select`'s do, and `inlineComplete` writes the rest of the first suggestion after the typed text, selected. Its events carry `AutocompleteDetails` (`option`, `query`), and it renders `gridkit-forms-autocomplete`, `gridkit-forms-autocomplete-control` and `gridkit-forms-autocomplete-popup`. `OptionsProps`, the props every input with options takes, is exported too.
