# @gridkitjs/forms

## 0.1.0

### Minor Changes

- 23c5489: Add `Autocomplete`, a text box that suggests options as it is typed in. Its value is the text: choosing a suggestion writes its label, and any other text stays as typed. The suggestions come from `options` or a `source`, as a `Select`'s do, and `inlineComplete` writes the rest of the first suggestion after the typed text, selected. Its events carry `AutocompleteDetails` (`option`, `query`), and it renders `gridkit-forms-autocomplete`, `gridkit-forms-autocomplete-control` and `gridkit-forms-autocomplete-popup`. `OptionsProps`, the props every input with options takes, is exported too.
- f179192: First release of `@gridkitjs/forms`, GridKit's form inputs and form
  structure for React 19, drawn with `gridkit-forms-*` class names and styled
  by the `forms.css` stylesheet in `@gridkitjs/theme-tailwind` or
  `@gridkitjs/theme-css`, so a form beside a grid follows the same preset,
  dark mode and tokens. It needs no grid package.

  - Inputs: `TextInput`, `SearchInput`, `NumberInput`, `PercentInput`,
    `NumberRangeInput`, `MaskedInput`, `DateInput`, `TimeInput`,
    `DateTimeInput`, `PeriodInput` and `DurationInput`, with picker popups on
    the date and time inputs, the `Calendar` and `RangeCalendar`, and the
    toggles `Checkbox` and `Switch`. Each fires the same events in the same
    order, controlled or not, and submits its value under `name` in a plain
    `<form>` too.
  - Structure: `Form` (validates on submit and leads the user to the first
    problem), `FormsProvider` (locale, messages, density), `Field` (label,
    description, a `help` toggletip, messages), `FormLayout`, `FormSection`,
    `Fieldset`, `FieldGroup` and `MessageSummary`, with display, read-only
    and disabled modes and three densities.
  - `useFieldInput`, the hook every input is built on, for writing an input
    of your own, and `useField` for joining an input of your own to a `Field`.

  The types an app writes against are re-exported from `@gridkitjs/forms-core`,
  so an app installs and imports `@gridkitjs/forms` alone.

- 86602bd: `Select` holds several values with `multiple`: its value is the chosen keys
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

- 86602bd: Add `Select`, a choice from a list of options whose value is the chosen option's key. It is a select-only combobox button by default, or with `searchable` a text box that filters the list as it is typed in, highlighting the matches and announcing how many there are. Options can sit in groups, show a description, be laid out in `columns` under a header row or drawn by `renderOption`; a long list draws only the options in view. It takes `clearable`, `placeholder`, `prefix`, `suffix`, `renderValue`, `disabledOptions` and every shared input prop, fires the shared events with the chosen option in their details plus `onOpenChange`, `onQueryChange` and `onHighlightChange`, and its `handleRef` adds `open()` and `close()`.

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

- 23c5489: Add `TagInput`, a text box that turns what is typed into tags shown as chips, such as e-mail recipients. Its value is the list of tags. Enter or a separator (`separators`, a comma by default) ends a tag, a paste holding separators or line breaks becomes several, and `addOnBlur` keeps the text left on leaving. `validateTag` checks each tag, and `invalidTags` keeps a refused one marked (`"mark"`, the default: the chip takes `is-invalid` and the field holds an error naming it) or leaves it as text (`"refuse"`); `allowDuplicates`, `parseTag` and `maxCount` shape what is accepted, and `options` or a `source` suggest tags. Its events carry `TagDetails` (`added`, `removed`, `invalid`, `pending`), and it renders `gridkit-forms-tag-input`, `gridkit-forms-tag-input-control` and `gridkit-forms-tag-input-popup`.

### Patch Changes

- Updated dependencies [d540019]
- Updated dependencies [86602bd]
- Updated dependencies [d540019]
- Updated dependencies [d540019]
- Updated dependencies [d540019]
- Updated dependencies [f179192]
- Updated dependencies [d540019]
- Updated dependencies [d540019]
- Updated dependencies [d540019]
- Updated dependencies [86602bd]
- Updated dependencies [86602bd]
- Updated dependencies [23c5489]
- Updated dependencies [d540019]
- Updated dependencies [86602bd]
- Updated dependencies [d540019]
- Updated dependencies [23c5489]
- Updated dependencies [d540019]
- Updated dependencies [f179192]
- Updated dependencies [d540019]
- Updated dependencies [86602bd]
  - @gridkitjs/forms-core@0.1.0
  - @gridkitjs/forms-dom@0.1.0
