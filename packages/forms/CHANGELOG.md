# @gridkitjs/forms

## 0.2.0

### Minor Changes

- 3cc43e7: `FormsScope` takes an `embedded` prop, for inputs drawn inside a control of
  the renderer's, such as a grid cell's editor: each input's control box inside
  it takes the new `is-embedded` state class, which the theme draws with no
  border, background or focus ring of its own.
- 3cc43e7: The renderer entry `@gridkitjs/forms/renderer` adds `typeIntoInput(handle, text)`, which types `text` into the input an input's `handleRef` handle belongs to as though the keyboard had, focusing it first when focus is elsewhere, for a package that opens an input from a key typed somewhere else, as a grid cell's editor is. It types over a text box's selection, or into the segment typing is in of a date or time input, through the input's own pipeline: `onBeforeInput` and the input's filter judge it as they would a key, so a fixed-decimal `NumberInput` moves to its decimals on a typed separator. It returns whether the input takes typing: the inputs built on `useFieldInput` and the segmented date and time inputs do; a checkbox, a switch and the choice inputs do not.

### Patch Changes

- Updated dependencies [af55bad]
- Updated dependencies [3cc43e7]
  - @gridkitjs/forms-dom@0.2.0

## 0.1.0

### Minor Changes

- fa7e061: Adds `AmountInput`, an amount of money with its currency. Its value is
  `{ amount, currency }`, `null` while the amount is empty. The currency is
  fixed with `currency`, its sign drawn where the locale puts it, or chosen
  with `currencies` (ISO 4217 codes) or `currencySource` (an
  `OptionSource`) in a compact picker inside the same box, which keeps its
  choice while the amount is empty. The amount types, pastes and steps as a
  `NumberInput`'s, with the currency's minor units as its decimals (two for
  EUR, none for JPY, three for KWD) unless `fractionDigits`,
  `minimumFractionDigits` or `maximumFractionDigits` say otherwise, and
  choosing a currency with fewer rounds the amount in the same change. Tab
  moves from the amount to the picker and on, and the input commits once, as
  focus leaves it. Every event carries `AmountDetails`: the amount's number
  details, its `formatted` text with the currency, and `changedPart`
  (`"amount"`, `"currency"`, `"all"` or `null`). A plain form submits
  `<name>.amount` and `<name>.currency`. The types `Amount`,
  `AmountDetails`, `AmountInputProps`, `MeasuredInputProps` and
  `CombinedDetails` are exported.
- 23c5489: Add `Autocomplete`, a text box that suggests options as it is typed in. Its value is the text: choosing a suggestion writes its label, and any other text stays as typed. The suggestions come from `options` or a `source`, as a `Select`'s do, and `inlineComplete` writes the rest of the first suggestion after the typed text, selected. Its events carry `AutocompleteDetails` (`option`, `query`), and it renders `gridkit-forms-autocomplete`, `gridkit-forms-autocomplete-control` and `gridkit-forms-autocomplete-popup`. `OptionsProps`, the props every input with options takes, is exported too.
- d557a67: `useFieldBinding` runs warning rules. `BindingOptions` takes `warn`, the
  field's `WarningRule`s, and `warnOn` (`"commit"` by default, or `"change"`),
  and `FieldBindingOptions` takes the adapter's `warnings` store and `values`,
  a function returning the library's values for the rules' `context.values`.
  The warnings join the input's `message` with the `warning` severity, never
  reach the library, clear when the library resets the field and go with the
  field when it leaves the page. `warningStoreFor(key)` gives one store per
  library form, keyed by an object the library keeps for the form's lifetime.
  `BindingOptions` and `FieldBindingOptions` take the form's values type as a
  second, optional type parameter.
- d557a67: `useFieldBinding` leaves `disabled` out of the `BoundInputProps` it returns
  when the library gives none, so an input's own `disabled` set before the
  spread stays: `<TextInput disabled {...props} />` is disabled. `disabled` on
  `BoundInputProps` is optional (`disabled?: boolean`) where it was always
  present as `boolean | undefined`.
- 5098846: Add `ChoiceGroup`, a short list of options always in view: native radios
  when it holds one key, native checkboxes with `multiple`. `appearance`
  draws the options with a mark beside each label (`"plain"`), as cards
  with room for a description (`"card"`) or as buttons (`"button"`), and
  `orientation` lays them out one under another or in a row that wraps;
  only the look changes. In a radio group the arrow keys move and choose,
  following the writing direction. Every change commits at once with
  `source` and `trigger` `"toggle"`, and it takes every shared input prop.

  ```tsx
  <Field label="Shipping method">
    <ChoiceGroup
      name="shipping"
      appearance="card"
      options={[
        { value: "standard", label: "Standard", description: "3 to 5 days" },
        { value: "express", label: "Express", description: "Next day" },
      ]}
    />
  </Field>
  ```

  With `name`, the radios or checkboxes themselves carry it and their
  option's key, so a form holds one entry for the chosen radio, or one per
  ticked box.

  It also exports `GroupBaseProps` and `GroupOptionState`, which
  `ListBox` and `ToggleGroup` share.

- c949161: `NumberRangeInput`, `DateRangeInput`, `DateTimeRangeInput`, `TimeRangeInput`,
  `AmountInput` and `QuantityInput` now hold the error of the whole input (a
  required range left empty, an end before `min`, a reversed range) on a hidden
  `data-gridkit-forms-validity` input after their parts, so a `Form` or a plain
  `<form>` refuses the submit and focuses the input. Before, only an end's own
  unreadable text refused it, and a range with an error of the whole was
  submitted.
- 0429fe8: Adds `DateRangeInput`, a range of days typed as two segmented dates under
  one label, or picked on a range calendar in a popup (the calendar button,
  or F4 in a segment), named "Choose dates", showing two months
  where there is room. Its value is a `DateRange` stored half-open: 2 to 9
  November shows `11/02/2026` – `11/09/2026` and is
  `{ start: "2026-11-02", end: "2026-11-10" }` (`bounds="[]"` stores the
  last day itself). Either end can be left open (`null`); an end typed before
  its start is swapped, or refused with `reversed="error"`; `min`, `max` and
  `isDateDisabled` bound both ends, `minSpan` and `maxSpan` (a `DurationLike`
  such as `{ days: 30 }`) the span, which `showSpan` writes after the end
  ("8 days"). Tab moves from the start to the end with no commit, and the
  input commits once, as focus leaves it or on a pick. Every event carries
  `DateRangeDetails`: `changedEnd`, the `span` in days, each end's text and
  date details, and `rule` and `resolved` for a value given as a rule. A
  plain form submits `<name>.start` and `<name>.end`. The types
  `DateRangeInputProps`, `DateRangeValue`, `DateRangeDetails`, `RangeShape`,
  `SegmentedRangeProps` and `SegmentedRangeDetails` are exported, and
  `RangeValue`, `RelativeRange`, `RelativeDateRule` and `DurationLike` are
  re-exported from forms-core.
- 23395f6: Enter on a day in `DateTimeInput`'s popup chooses the day and moves focus
  on to the first time column, keeping the popup open for the time, as a
  click or Space on a day does. It used to close the popup. Enter in a time
  column, "Done" and "Now" still close it.
- 0429fe8: Adds `DateTimeRangeInput`, a range of dates with times typed as two
  segmented date-times under one label, or picked as days on the same range
  calendar popup as `DateRangeInput`. Its value is wall clocks
  (`PlainDateTime`), or with `valueType="instant"` exact moments typed in
  `timeZone`; the end shown is the end stored. Days picked start at
  `defaultTimes.start` on the first day and end at `defaultTimes.end` on the
  day after the last (midnight to midnight by default), and a date typed
  with its time left empty takes the same times. Both ends share the input's
  one zone, which measures the span, so 29 March picked alone in
  Europe/Berlin spans 23 hours. `min` and `max` are of the input's own value
  type, `disambiguation` reads a wall clock in a skipped or repeated hour,
  and the range props (`bounds`, `reversed`, `allowEmpty`, `minSpan`,
  `maxSpan`, `showSpan`) work as on `DateRangeInput`, the span in
  milliseconds and written in hours and minutes ("23 hr"). An app that
  stores an inclusive end rewrites it in `onBeforeChange`, and the end
  shows the rewrite. The types `DateTimeRangeInputProps`,
  `DateTimeRangeValue` and `DateTimeRangeDetails` are exported, and
  `DefaultTimes` is re-exported from forms-core.
- 6c1d644: Add `DefinedField`, a form field drawn from a `FieldDefinition`, the same
  definition a grid column spreads. It draws a `Field` with the definition's
  `label` around the input its `type` picks: a `TextInput` for `"string"` or
  no type, a `NumberInput` for `"number"`, `"decimal"` and `"currency"`
  (the currency and digits from `format`), a `PercentInput` for `"percent"`,
  a `DateInput` for `"date"`, a `DateTimeInput` holding an instant for
  `"dateTime"` and `"time"`, a `Checkbox` for `"boolean"`, and a select-only
  `Select` for a definition with `options`. `required` and `validate` refuse
  values as they do in a grid, and `valueParser` and `valueFormatter` read
  and show the text. The value type follows the definition (`DefinedValue`),
  and the optional `row` is handed to the definition's functions.

  ```tsx
  <DefinedField definition={price} row={order} defaultValue={order.price} />
  ```

  `FieldDefinition`, `FieldPath`, `FieldType` and `FieldFormat` are
  re-exported from `@gridkitjs/forms-core`.

- c949161: Adds `useFieldBinding`, which binds any forms input to a field of a form
  library: it takes the library's value, flags and errors and its `setValue`,
  `markBlurred` and `revalidate` calls, and returns `BoundInputProps` to spread
  onto the input. `useInputCheck` gives the library the input's own error as a
  rule, so the library refuses a submit while the input holds text it cannot
  read, and `libraryErrorText` reads the text of a library's error. With the
  types `FieldBindingOptions`, `BindingOptions` and `UpdateOn`.
- 74c3d98: Adds `FileInput`, which takes files chosen in the file dialog, dropped on it
  (or on a larger `dropTarget`) or pasted into it, and lists them with their
  name, size and an image's picture. Its value is a list of `FileItem`s: the
  files added, plus files uploaded earlier that the app hands back for an edit
  form. `accept`, `maxSize`, `minSize` and `maxFiles` turn files down with
  their reason, shown and announced at once and passed to `onReject`. It never
  uploads: the app reports each file's progress, success or failure (with a
  retry) through `status`. A plain form submits the files under `name` and the
  kept uploaded files' keys under `existingName`. The types `FileItem`,
  `FileStatus`, `FileDetails`, `FileRejection`, `FileRejectEvent` and
  `FileInputProps` are exported, and `FileProblem` is re-exported.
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

- c949161: Every input's `InputHandle` gains `getError()`, the error that refuses a submit
  now, shown or not (the same text the input sets as its control's custom
  validity, or `null`), and `restart(value)`, which starts the field over holding
  `value` with no event: the typed text and the shown messages go, and a check in
  flight is dropped. Inside a `Form`, the handle's `focus()` now opens a
  collapsed `FormSection` around the input first, as a refused submit does.
- 5098846: Add `ListBox`, a list of options always in view. With one value the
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

- 06fabd4: `LookupBase` in `@gridkitjs/forms/renderer` takes `onCreate`, as
  `Select` does: a "Create" row follows typed text no loaded record's code
  matches, and the picker dialog gains a New button that creates from its
  first search field's text. The record returned, at once or awaited, joins
  the lookup's records and is chosen (`source: "picker"`), closing the
  dialog; `null` creates nothing, and a rejection shows `createFailed`.
  With one value it also takes `onOpenRecord` and `recordHref`, which add
  a button or a link after the code (`gridkit-forms-lookup-record-link`,
  named `lookupOpenRecord(code)`) that opens the chosen record. The new
  `LookupOpenRecordEvent` type is exported from the renderer entry.
- d20ccb1: `LookupBase` (from `@gridkitjs/forms/renderer`) holds several values with `multiple`: its value is the keys in the order chosen (`readonly K[] | null`), drawn as chips with each record's code and description (`gridkit-forms-lookup-chip-description`), and its root takes `is-multiple`. Enter, Tab or leaving the box resolves the typed code and adds its record; a code no single record has stays in the box with an error that blocks the form's submit until it is edited. When the source answers after focus has gone, the key is added as a commit of its own, after `onBlur`. `maxCount` caps the records and `maxChips` the chips shown while it is not focused; its events carry `LookupDetails`. The props are split into `SingleLookupBaseProps` and `MultipleLookupBaseProps` (both exported, with `LookupCommonProps`), and `LookupBaseProps` is their union. Display mode shows the description fields as text beside the code, and while the value's record loads the first description field reads "Loading…". Choice inputs' chips can carry a description after their label.
- 66c5f18: `LookupBase` in `@gridkitjs/forms/renderer` takes `descriptionAppearance`:
  `"text"`, the default, draws the description fields as before, a muted
  label over plain text; `"field"` draws each as a read-only box like the
  code's, labelled as the form's fields are, and marks the root
  `is-description-field`. The renderer entry exports its type,
  `LookupDescriptionAppearance`. The fields stay read-only text, never
  focused.
- 0934df6: `LookupBase` in `@gridkitjs/forms/renderer` takes `renderDropdown`, which
  draws the suggestions' popup content (a grid of records) in place of the
  option list, from a new `LookupDropdownSlot`: the records the typed code
  matches, where the source stands, `choose`, `returnFocus` and `setHandle`.
  ↓ in the code field focuses the content's first row; focus in it stays in
  the field, and Escape, Tab, a choice and a printable key bring it back to
  the code field. The code field now carries `aria-haspopup`: `"listbox"`, or
  `"grid"` with a dropdown.
- 06fabd4: `LookupBase` in `@gridkitjs/forms/renderer` checks its value again when
  its `filters` change by value. The value stays; the source's `resolve` is
  asked for its keys under the new filters, and a key missing from the
  answer is flagged with `lookupFilteredOut(code)`, an error that blocks
  submit until another record is chosen or the filters admit it again.
  Without `resolve` nothing is checked. With the new `clearOnFiltersChange`
  the value is cleared instead, `onChange` firing with `source: "api"`,
  unless the app changes `value` in the same render.
- 66c5f18: Adds a picker dialog to `LookupBase` in `@gridkitjs/forms/renderer`. With
  the new `picker` prop, the lookup's box ends with a search button, and F4
  or a press on it opens a modal dialog: a title, search fields (from
  `picker.searchFields`, or drawn by `picker.renderSearch`), the records drawn
  by `picker.renderContent`, the chosen records as chips with `multiple`, and
  Cancel and Choose. Choose picks the records with `source` and `trigger`
  `"picker"`; Cancel, Escape and a press on the backdrop change nothing, and
  focus goes back to the box. `onPickerOpenChange` hears it open and close,
  and the handle, now `LookupBaseHandle`, gains `openPicker()` and
  `closePicker()`. The renderer entry exports `LookupBasePicker`,
  `LookupPickerSlot`, `LookupPickerContentHandle`, `PickerSearchField` and
  `PickerSearchSlot`. Without `picker`, F4 opens the suggestions as before.
- 66c5f18: `LookupPickerSlot.choose()` in `@gridkitjs/forms/renderer`, called with no
  records, commits the keys chosen so far only when the dialog's Choose
  could: it does nothing with one value and none chosen, or with more values
  chosen than `maxCount` allows. Content that answers a key of its own with
  it, such as a grid taking Ctrl+Enter, keeps to the dialog's rules.
- 66c5f18: `LookupPickerSlot`, what `LookupBase`'s `picker.renderContent` is given in
  `@gridkitjs/forms/renderer`, gains `strings` (the lookup's messages, for the
  content's own states, such as a failed load and its Retry) and `locale`
  (the lookup's locale, to fold the text the content matches its records
  against).
- 06fabd4: `LookupBase` in `@gridkitjs/forms/renderer` takes `recentKey` and
  `recentCount`. With `recentKey`, the records chosen by typing or picking
  are kept in `localStorage` under `"gridkit-forms-lookup:<recentKey>"`,
  without their `data`, and listed under a `lookupRecent` header at the top
  of the suggestions while the code is empty: at most `recentCount` (default
  5), those chosen under the current `filters`, and with several values none
  already chosen. A blocked or full storage means no recent values. Without
  `recentKey` nothing is kept or listed.
- 8dedcf0: `LookupPickerSlot` and `LookupDropdownSlot` in `@gridkitjs/forms/renderer`
  carry `scheme`: the colour scheme the picker dialog or the dropdown is
  pinned to, its field's (`"light"` or `"dark"`), or `null` when it follows
  the page, so content with a palette of its own, such as a grid, can pin
  itself to the same scheme.
- 23395f6: Closing a date, time, date-time or period picker popup puts focus back on
  what opened it. Opened from its button, focus returns to the button, where
  it used to go to the segment last focused (or the first segment); opened
  with F4 or Alt+ArrowDown, it returns to that segment, as before. This
  holds for Escape, a choice that closes the popup, and a press outside on
  nothing that takes focus, which used to drop focus to the page and blur
  the field; a press on another control still moves focus there.
- 23395f6: The prop that turns a date input's popup off is `picker` on every input
  that has one: `DateInput` and `DateTimeInput` take `picker` in place of
  `calendar`, as `TimeInput` and `PeriodInput` already did. Write
  `<DateInput picker={false} />` where it was `<DateInput calendar={false} />`.
  The forms packages are not released yet, so `calendar` is gone with no
  deprecated alias.
- fa7e061: Adds `QuantityInput`, a quantity with its unit of measure. Its value is
  `{ quantity, unit }`, `null` while the quantity is empty. The unit is fixed
  with `unit` or chosen with `units` or `unitSource` in a compact picker
  inside the same box, as `AmountInput`'s currency is. A unit is an Intl
  unit (`"kilogram"`), named by Intl in the locale and `unitDisplay`'s
  length, or a `UnitOption` of the app's own (`{ value: "pallet", label:
"pallets" }`), and each can keep its own decimals, so pieces take whole
  numbers while kilograms keep three; choosing a unit with fewer rounds the
  quantity in the same change. Every event carries `QuantityDetails`, with
  `changedPart` `"quantity"` or `"unit"`. The types `Quantity`,
  `QuantityDetails`, `QuantityInputProps` and `UnitOption` are exported.
- 0429fe8: `DateRangeInput`, `DateTimeRangeInput` and `TimeRangeInput` take
  `presets`: ranges to choose whole, as rules (kept as the rule) or fixed
  ends. A date or date-time range lists them before the calendar in its
  popup, or behind a presets button (`gridkit-forms-presets-button`, named
  "Presets") with `picker={false}`; a time range always shows the button, and
  takes `onOpenChange` for its popup. Choosing one commits it with `source`
  and `trigger` `"preset"` and `changedEnd: "both"`, and the preset the value
  equals is marked chosen. None show unless given: `commonDatePresets` holds
  today, yesterday, this week, the last 7 days, this month, last month, this
  quarter and year to date, and `relativePreset(id, rule, label?)` makes one.

  While a date or date-time range's value is a rule, the box shows its name
  at its start (`gridkit-forms-range-rule`, "Last 7 days"), read with each
  end, beside the days it stands for today; display mode writes "Last 7 days
  (Nov 19 – 25, 2026)", and a plain form submits the rule as JSON under
  `<name>.rule` beside the days. `commonDatePresets`, `relativePreset`,
  `resolveDateRange`, `DatePreset` and `DateRuleContext` are re-exported from
  forms-core.

- ce173b1: Adds `definedInput` to `@gridkitjs/forms/renderer`: the input a `FieldDefinition`'s `type`, `format` and `options` pick, as `DefinedField` draws it, tagged by `kind` (`select`, `text`, `number`, `percent`, `date`, `dateTime`, `checkbox`) with the settings each takes, for a package that draws its own input for a field. `DefinedInput`, `DefinedDigits` and `DefinedNumber` are its types.
- d20ccb1: Add the renderer-tier entry `@gridkitjs/forms/renderer`, for packages that draw more of an input. It exports `LookupBase`, the grid-free part of a lookup: a code field whose typed code resolves on Enter, Tab or leaving it to the record with that code (at once from what is loaded, or by asking the source's `matchCode` or `search`), stays as typed with an error when it names no single record, suggests records in columns as it is typed, and shows the chosen record in read-only `descriptions`. Its events carry `SingleLookupDetails` (`records`, `record`, `previousRecord` and `match`, how the typed code matched). It renders `gridkit-forms-lookup` (`is-checking`, `is-pending`, `is-resolving`), `gridkit-forms-lookup-code`, `gridkit-forms-lookup-popup` and the `gridkit-forms-lookup-description*` classes. Like the rest of the renderer tier, the entry may change in a minor release.
- ce173b1: Adds `FormsScope` to `@gridkitjs/forms/renderer`: inputs a renderer draws inside it belong to no form or field, and are neither read-only nor disabled because something around them is, while taking the locale, messages and density from above. It takes `locale`, `messages`, `density` and `showMessages` to set them for its inputs.
- ce173b1: Warns in the console, in a development build, when a second copy of `@gridkitjs/forms` draws on the page. Two copies share no context, so an input from one does not see a `Form`, `Field` or `FormsProvider` from the other; install one version.
- e8fcdba: `Select`'s "no longer available" warning, for a value whose option the
  source no longer has, shows with the field's other messages, when
  `showMessages` says: by default once the field is left or its form
  submitted, where it showed at once before. Under `showMessages="always"`
  it shows at once. A `TagInput`'s reason for refusing a tag still shows
  as the tag is refused, whatever `showMessages` says.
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

- e8fcdba: `showMessages` decides when a field's own messages show (its validators,
  `required`, text it cannot read, a refused commit): `"touched"`, the
  default and the behaviour so far (the first commit attempt or a `Form`'s
  submit), `"input"` (from the user's first change), `"submit"` (only once a
  `Form`'s submit or `revealMessages()` reveals them) or `"always"` (from
  the start). It is a setting on `FormsProvider`, `Form`, `FormSection`,
  `Fieldset` and `Field`, the nearest winning, and a prop of every input
  and of `useFieldInput`. The app's `message` always shows. `useField`
  returns it, for an input of your own to follow, and `ShowMessages` is
  exported; it may gain a member in a minor release.
- c949161: `Switch` takes `null` as its `value` and shows it as off, so a form library's
  empty value binds to it as it does to a `Checkbox`.
- 23c5489: Add `TagInput`, a text box that turns what is typed into tags shown as chips, such as e-mail recipients. Its value is the list of tags. Enter or a separator (`separators`, a comma by default) ends a tag, a paste holding separators or line breaks becomes several, and `addOnBlur` keeps the text left on leaving. `validateTag` checks each tag, and `invalidTags` keeps a refused one marked (`"mark"`, the default: the chip takes `is-invalid` and the field holds an error naming it) or leaves it as text (`"refuse"`); `allowDuplicates`, `parseTag` and `maxCount` shape what is accepted, and `options` or a `source` suggest tags. Its events carry `TagDetails` (`added`, `removed`, `invalid`, `pending`), and it renders `gridkit-forms-tag-input`, `gridkit-forms-tag-input-control` and `gridkit-forms-tag-input-popup`.
- 0429fe8: Adds `TimeRangeInput`, a range of times of day typed as two segmented
  times under one label. Its value is a `TimeRange`,
  `{ start, end, overnight }`, the end stored as shown: 09:00 to 17:00 is
  `{ start: "09:00", end: "17:00", overnight: false }`. With `overnight`, an
  end before its start (or at 00:00) is on the next day: 22:00 to 06:00 is
  `{ start: "22:00", end: "06:00", overnight: true }`, shown with a "+1"
  after the end that screen readers hear as "next day"; without it the ends
  are swapped, or refused with `reversed="error"`. Equal ends are refused
  unless `allowEmpty`; `min` and `max` bound each end to a window of the day;
  `minuteStep` steps the minutes; `minSpan`, `maxSpan` and `showSpan` take
  the span in minutes. Every event carries `TimeRangeDetails`. A plain form
  submits `<name>.start`, `<name>.end` and `<name>.overnight`. The types
  `TimeRangeInputProps` and `TimeRangeDetails` are exported, and `TimeRange`
  and `OvernightFlags` are re-exported from forms-core.
- 5098846: Add `ToggleGroup`, a row of buttons that press on and off, holding one
  key or several with `multiple`. An option can show an `icon`, or only the
  icon with `iconOnly`, and `appearance="segmented"` joins the buttons into
  one segmented control. Holding one value and `required`, it is a radio
  group whose chosen button stays pressed and whose arrows choose;
  otherwise its buttons carry `aria-pressed`. Every change commits at once
  with `source` and `trigger` `"toggle"`.

  ```tsx
  <Field label="View">
    <ToggleGroup
      required
      appearance="segmented"
      options={[
        { value: "day", label: "Day" },
        { value: "week", label: "Week" },
      ]}
    />
  </Field>
  ```

- 48aa55a: Add `TransferList`, two lists side by side: the options not chosen and
  the chosen ones, with buttons between them that move the ticked options
  across, or every option a list shows. Its value is the chosen keys in the
  chosen list's order. Each list ticks as a `ListBox` with `multiple` does,
  and Enter or a double click moves the ticked options, or the
  focused one. `searchable` puts a search box above each list, and
  `orderable` lets the user set the order with "Move up" and "Move down",
  Alt with an arrow, or a mouse drag. Every move commits at once with
  `source` and `trigger` `"picker"`, its details carry `moved`, and each
  move is announced. `maxCount` and `minCount` limit the count, and on a
  narrow container the lists stack.

  ```tsx
  <Field label="Permissions">
    <TransferList
      name="permissions"
      options={permissions}
      searchable
      orderable
    />
  </Field>
  ```

  It also re-exports `TransferDetails` and `TransferMove` from
  `@gridkitjs/forms-core`.

- 48aa55a: Add `TreeSelect`, a choice from a hierarchy: a `Select` whose popup is a
  tree. Its value is the chosen node's key; with `multiple`, the ticked
  nodes' keys shown as chips, where a tick cascades down to the children and
  up to a parent whose children are all ticked (`cascade`), and `valueMode`
  (`"all"`, `"leaves"` or `"parent"`) says which ticked nodes the value
  holds. A disabled node locks its subtree unless `tickThroughDisabled` lets
  ticks pass through it. → and ← open, close and move between levels
  (swapped in a right-to-left page), `*` opens every sibling, and a press on
  the expander opens a node. `searchable` keeps every match with its path
  open. The tree comes from `options`, or from a `TreeSource` whose
  `children` loads a node's children as it opens, with a loading row and
  "Try again" on failure. A tree of more than 100 nodes draws only the rows
  in view. The control is `aria-haspopup="tree"`, the popup a `role="tree"`
  of `treeitem` rows with their level, place and `aria-checked`.

  ```tsx
  <Field label="Department">
    <TreeSelect name="department" options={departments} searchable />
  </Field>
  ```

  It also exports `TreeSource` and re-exports `TreeOption` and
  `TreeValueMode` from `@gridkitjs/forms-core`.

- d557a67: Adds warnings without a form library. `useWarnings()` makes a `WarningStore`
  for the component's lifetime, and `useFieldWarnings({ store, name, rules,
warnOn, value })` returns `{ message, onChange, onCommit }` to spread onto an
  input: its `WarningRule`s run on commit (or on each change with `warnOn:
"change"`) and their messages show with the `warning` severity. A warning
  never blocks a submit, and `store.check()` runs every field's rules and
  resolves with the warnings, for a "save anyway?" question at submit. With the
  types `FieldWarningsOptions`, `FieldWarningsProps`, `WarnOn`, `WarningRule`,
  `WarningContext`, `WarningStore` and `FieldWarnings`.

### Patch Changes

- 48aa55a: A form's reset puts every choice input back to its `defaultValue`: a
  select-only or multiple `Select`, `TagInput`, `ListBox`, `ToggleGroup` and
  `TransferList` were left as they were.
- ce173b1: A choice list asks whether each row is chosen of a set of the chosen keys,
  so a `ListBox` or a multiple `Select` with thousands of options, thousands of
  them chosen, draws and toggles without searching the value once per row.
- 734f5a7: A `NumberInput`, `PercentInput` or any other input built on `useFieldInput`
  writes its value again when the locale of its `FormsProvider`, `FormsScope`,
  form or `Field` changes. Before, a mounted field kept the text of the old
  locale ("239,00" after switching from `de-DE` to `en-US`) until its value
  changed; now it shows "239.00" at once. Text being typed stays as typed, and
  the next commit writes it in the new locale.

  `attachTextInput`'s `refresh()` writes nothing while the pipeline is
  inserting text of its own, which the field has not read yet, so a renderer
  can call it on every render.

- ce173b1: The bundle is split by component: each component an app imports lives in
  modules of its own, beside chunks of what they share. A bundler that splits
  an app's code can then leave a lazily loaded input out of the chunks the
  page loads first; before, every component sat in one module, so loading one
  input lazily, such as the grid's date inputs with their calendar, still put
  its code in the first chunk. Imports and tree-shaking are unchanged.
- Updated dependencies [d540019]
- Updated dependencies [0429fe8]
- Updated dependencies [86602bd]
- Updated dependencies [d540019]
- Updated dependencies [d540019]
- Updated dependencies [d540019]
- Updated dependencies [d20ccb1]
- Updated dependencies [0429fe8]
- Updated dependencies [6c1d644]
- Updated dependencies [c949161]
- Updated dependencies [c949161]
- Updated dependencies [6655cb6]
- Updated dependencies [74c3d98]
- Updated dependencies [f179192]
- Updated dependencies [ce173b1]
- Updated dependencies [06fabd4]
- Updated dependencies [d20ccb1]
- Updated dependencies [06fabd4]
- Updated dependencies [d20ccb1]
- Updated dependencies [66c5f18]
- Updated dependencies [66c5f18]
- Updated dependencies [06fabd4]
- Updated dependencies [fa7e061]
- Updated dependencies [d540019]
- Updated dependencies [d540019]
- Updated dependencies [d540019]
- Updated dependencies [0429fe8]
- Updated dependencies [86602bd]
- Updated dependencies [d20ccb1]
- Updated dependencies [86602bd]
- Updated dependencies [e8fcdba]
- Updated dependencies [23c5489]
- Updated dependencies [48aa55a]
- Updated dependencies [48aa55a]
- Updated dependencies [d557a67]
- Updated dependencies [d540019]
- Updated dependencies [66c5f18]
- Updated dependencies [86602bd]
- Updated dependencies [d540019]
- Updated dependencies [5098846]
- Updated dependencies [0934df6]
- Updated dependencies [23c5489]
- Updated dependencies [d540019]
- Updated dependencies [ce173b1]
- Updated dependencies [48aa55a]
- Updated dependencies [74c3d98]
- Updated dependencies [f179192]
- Updated dependencies [48aa55a]
- Updated dependencies [23395f6]
- Updated dependencies [5098846]
- Updated dependencies [48aa55a]
- Updated dependencies [d540019]
- Updated dependencies [d20ccb1]
- Updated dependencies [d20ccb1]
- Updated dependencies [5098846]
- Updated dependencies [ce173b1]
- Updated dependencies [66c5f18]
- Updated dependencies [86602bd]
- Updated dependencies [c949161]
- Updated dependencies [734f5a7]
  - @gridkitjs/forms-core@0.1.0
  - @gridkitjs/forms-dom@0.1.0
