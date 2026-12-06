---
"@gridkitjs/forms": minor
---

Add `Select`, a choice from a list of options whose value is the chosen option's key. It is a select-only combobox button by default, or with `searchable` a text box that filters the list as it is typed in, highlighting the matches and announcing how many there are. Options can sit in groups, show a description, be laid out in `columns` under a header row or drawn by `renderOption`; a long list draws only the options in view. It takes `clearable`, `placeholder`, `prefix`, `suffix`, `renderValue`, `disabledOptions` and every shared input prop, fires the shared events with the chosen option in their details plus `onOpenChange`, `onQueryChange` and `onHighlightChange`, and its `handleRef` adds `open()` and `close()`.

```tsx
<Field label="Country">
  <Select
    name="country"
    searchable
    options={[
      { value: "fr", label: "France" },
      { value: "de", label: "Germany" },
    ]}
  />
</Field>
```

`@gridkitjs/forms` also exports `keyText` and the choice types from `@gridkitjs/forms-core` (`ChoiceOption`, `OptionKey`, `SingleChoiceDetails` and the rest), and `OptionColumn` and `OptionState` for `columns` and `renderOption`.
