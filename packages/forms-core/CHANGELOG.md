# @gridkitjs/forms-core

## 0.1.1

### Patch Changes

- 23624f1: The doc comments of `FieldType` (and the grid's `ColumnType`, the same type),
  `ResolvedToolbarItem` and `ResolvedMenuEntry` say a minor release may add a
  member, so a `switch` over one needs a `default`. The stability page lists
  them as growable.

## 0.1.0

### Minor Changes

- d540019: Adds `moveActive`, where a listbox's active row goes for the arrow keys,
  Home, End, PageUp and PageDown (stopping at the ends, never on a group
  header), and `typeaheadRow`, the row a typed buffer finds by folded label.
  Both take `DisabledOptions`: `"skip"` (the default) passes over disabled
  options, `"focus"` makes them reachable.
- 0429fe8: An `onBeforeChange` event's input details now describe the value proposed,
  as its `value` does, rather than the value still held: a range input's
  `rule` and `resolved` are the incoming rule and the days it stands for, so
  `if (event.rule !== null && event.resolved !== null) event.setValue(event.resolved)`
  turns a rule into fixed dates as the date range docs show. `onChange` and
  the events after it are unchanged.
- 86602bd: Adds `maxCountRule(max)` and `minCountRule(min)`, validators for a choice
  input with several values: more keys than `max` is
  `messages.tooManyChoices` (code `"tooManyChoices"`), fewer than `min`
  `messages.tooFewChoices` (code `"tooFewChoices"`); an empty value passes
  both.

  `FormsMessages` gains the strings of a select with several values, a
  remote source and created options: `typeMore`, `optionsFailed`, `retry`,
  `moreChosen`, `moreChosenLabel`, `chosenList`, `removeChoice`,
  `choiceRemoved`, `selectAll`, `selectAllLoaded`, `createOption`, `createFailed`,
  `optionMissing`, `tooManyChoices`, `tooFewChoices` and
  `maxChoicesReached`. A translation without them shows the English
  defaults.

- d540019: Adds the event details of the choice inputs: `ChoiceDetails` (`options`,
  `previousOptions`, `added`, `removed`, `unknownKeys` and `query`, each list
  of full option objects), `SingleChoiceDetails` (with `option` and
  `previousOption`), the `choiceDetails` and `singleChoiceDetails` builders,
  and the smaller events `QueryChangeEvent`, `HighlightChangeEvent`,
  `CreateEvent` and `LoadErrorEvent`.
- d540019: `FormsMessages` gains the announcements of the choice lists:
  `resultCount(count)` ("12 results"), `noMatches(query)` ("No matches for
  “par”") and `selectedCount(count)` ("3 selected"), counts in the locale's
  digits. A translation without them shows the English defaults.
- d540019: The growable unions gain the members the choice inputs report:
  `ChangeSource` gains `"remove"` (a chip's or a file's remove button);
  `CommitTrigger` gains `"remove"`, `"drop"` and `"paste"`, for inputs that
  commit every change; `PopupOpenReason` gains `"typing"` (a search box opened
  by typing) and is now documented as growable. A `switch` over any of them
  needs a `default` branch.
- d20ccb1: A field can read its typed text only on a commit, and asynchronously.
  `FieldOptions.readOn: "commit"` leaves typing unread (`onInput` fires per
  keystroke, `onChange` only on Enter, Tab or blur), and
  `FieldOptions.resolveText` reads the text for a commit in place of the
  parser, returning a `ParseResult` or a promise of one. While a promise is
  pending the field is `checking` and its `TextReading` is the new
  `{ kind: "resolving", attempt }`; leaving waits for the answer as for an
  asynchronous `onBeforeCommit`, so the events keep their order with `onBlur`
  last, and a rejection reads as `messages.checkFailed`. An edit, Escape, a
  pick or a clear supersedes the answer. `FieldAction` gains `resolve`.
- 0429fe8: Adds what the date range inputs need. `formatDateTimeRange(range, options)`
  writes two wall clocks as one range through `formatRange`, the end as
  stored ("Mar 29, 2026, 12:00 AM – Mar 30, 2026, 12:00 AM"), and
  `formatInstantRange(range, timeZone, options)` writes two moments in their
  zone; an open end reads "from …" or "up to …". `shownEndsRule(kind, rule,
bounds, context)` runs a check of one value on the ends a range shows, so a
  half-open date range is checked on its last day rather than the day after
  it, and `resolvedRule(kind, rule, context)` runs a check of fixed ends on a
  value that may be a rule, resolving it first. The new message
  `chooseDateRange` ("Choose dates") names a date range input's calendar
  button and popup.
- 6c1d644: Adds `FieldDefinition<Row>`, one description of a record's field that a
  grid column and a form field both use: `field`, `label`, `type`, `format`,
  `valueFormatter`, `valueParser`, `validate`, `options` and `required`; and
  `FieldPath<Row>`, the typed path to it. Its functions take
  `row: Row | undefined`, since a form may be creating the record.
- c949161: Adds `fieldError(state, messages, checkingText)`, the error that refuses a
  submit now, shown or not yet: `checkingText` while the field's `resolveText`
  reads its text, else the first error message, else `null`. Warnings and info
  never count.
- c949161: Adds `FieldController.restart(value)` and `CompositeController.restart(value)`,
  which start a field over holding `value`, untouched, with no event: typed text
  and a refusal are dropped, the messages hide until something reveals them
  again, and a pending check or `resolveText` reading is dropped. A focused field
  keeps its focus. `fieldReducer` takes the matching `{ type: "restart", value,
validation }` action in every phase. A composite restarts its parts and its
  field together.
- 6655cb6: Adds `FieldType` and `FieldFormat`, the type and `Intl` format a field
  shares with a grid column, and `fieldNumberOptions(type, format)`, the
  number options for a field of that type: a currency with its code, or two
  fixed decimals without one; a percent as a fraction.
- 74c3d98: Adds the checks a file input runs on each file, reading only its `name`,
  `size` and `type` (`FileFacts`). `acceptsFile(accept, file)` reads the
  native `accept` syntax (`".pdf, image/*"`), `checkFile(file, { accept,
maxSize, minSize })` returns the first limit a file breaks (`"type"`,
  `"empty"` or `"size"`) or `null`, `formatFileSize(bytes, locale)` prints a
  size in decimal units ("1.2 MB"), `fileHint` builds the hint "PDF or PNG,
  up to 5 MB" and `fileRejectionMessage` says why a file was turned down.
  `requiredFileRule()` and `maxFilesRule(max)` check a file input's value.

  `FormsMessages` gains `chooseFiles(multiple)` ("Choose files"),
  `dropFiles` ("Drop to add"), `fileHint(types, maxSize)`, `fileKind(kind)`
  ("image files"), `fileTooLarge(name, max)`, `fileTooSmall(name, min)`,
  `fileEmpty(name)`, `fileType(name)`, `tooManyFiles(max)` ("Up to 3
  files"), `requiredFile` ("Choose a file"), `removeFile(name)`,
  `fileRemoved(name)`, `filesAdded(count)`, `fileUploading(percent)`
  ("Uploading 40%") and `fileUploaded` ("Uploaded").

- f179192: First release of `@gridkitjs/forms-core`, the logic behind GridKit's form
  inputs as plain TypeScript with no DOM and no framework, so a field can be
  driven from a browser, a Node test or a renderer of your own:

  - `createFieldController` and `fieldReducer`: a field's value, the draft
    being typed and how it reads, commits, reverts and asynchronous checks,
    with the events an input fires (`onBeforeChange`, `onChange`,
    `onValidate`, `onBeforeCommit`, `onCommit` and the rest) in a fixed order,
    and `createCompositeController` for an input of several parts.
  - Parsing and formatting: `textParser` and `formatText`; numbers in every
    locale's way with exact decimals; masks and their presets; dates, times,
    time zones, date ranges with relative rules, periods and durations, on
    `Intl` with no date or number library.
  - Validation: the built-in validators, messages with a `Severity`
    (`"error"`, `"warning"`, `"info"`, `"success"`; only an error blocks), the
    English `defaultFormsMessages` and `resolveFormsMessages` for a
    translation, and the field registry a form reveals its fields' messages
    through.
  - The helpers it shares with the grid, `WritingDirection`, `inlineStep`,
    `typeaheadIndex`, `visibleRange`, `RowHeights` and `VisibleRange`, which
    `@gridkitjs/core/renderer` re-exports under the same names.

  Install `@gridkitjs/forms` to use the inputs; this package is for writing a
  forms renderer of your own.

- 06fabd4: `FormsMessages` gains `lookupNew`, the button in a lookup's picker that
  creates a record, and `lookupOpenRecord(code)`, the name of the link or
  button that opens a lookup's record. A translation without them shows
  their English defaults.
- d20ccb1: Adds the logic of a lookup's typed code. `LookupOption` is a `ChoiceOption`
  whose `label` is the code, and `LookupSource` an `OptionSource` with an
  optional `matchCode`. `matchCodeIn` and `sameCode` compare codes trimmed,
  inner white space as one space, and folded as choice labels are matched.
  `createCodeResolver` answers a code with a `CodeMatch` (`exact`, `several`,
  `partial` or `none`): from the value held, a fresh page in the cache, a
  whole local list or an answer it remembers when they decide, else from the
  source (`matchCode`, or `search`), aborting a superseded request and
  ignoring its late answer. Its state is a `CodeResolution`, every transition
  in `codeResolutionReducer`.
- 06fabd4: `FormsMessages` gains `lookupFilteredOut(code)`, the error on a lookup's
  value that its filters no longer admit, and `lookupRecent`, the header of
  a lookup's recently chosen records. A translation without them shows their
  English defaults.
- d20ccb1: `FormsMessages` gains the lookup's keys: `lookupNoMatch(code)`,
  `lookupSeveral(code)`, `lookupChecking`, `lookupFailed`, `lookupCode`,
  `lookupDescription` and `lookupChosen(code, description)`. A translation
  without them shows their English defaults.
- 66c5f18: `FormsMessages` gains the lookup picker's keys: `lookupOpenPicker(label)`,
  `lookupPickerTitle(label)`, `lookupSearch`, `lookupChoose`,
  `lookupCancel` and `lookupChosenRecords`. A translation without them shows
  their English defaults.
- 66c5f18: Adds the logic of a lookup's picker dialog. `pickerReducer` holds what the
  dialog has chosen (`PickerState`: `closed`, or `open` with the keys, their
  options and the search), with the actions `open`, `search`, `select`,
  `toggle`, `remove`, `choose` and `cancel`. `createPickerLoader` asks a
  server for the dialog's rows (`PickerPage`), debounced, aborting a
  superseded request and ignoring its late answer, with `retry` after a
  failure. `PopupCloseReason` gains `"cancel"`: a dialog closed by its
  Cancel button or Escape with nothing chosen. A `switch` over it needs a
  `default`, as before.
- 06fabd4: Adds a lookup's recent values. `rememberRecent(recent, options, filters,
count)` moves the options chosen to the front, each key once, and keeps at
  most `count` (`DEFAULT_RECENT_COUNT`, 5). `recentOptions(recent, filters,
count)` lists those chosen under the same filters, by value. `readRecent`
  and `writeRecent` keep them in a `RecentStorage` (`localStorage`, say)
  under `recentStorageKey(recentKey)`: each key keeps its type, the record's
  `data` is never kept, and a storage that throws, or text that cannot be
  read, reads as no recent values.
- fa7e061: Adds what an amount or a quantity input needs. `readMeasured(number,
code, options)` reads a number and the currency or unit it counts:
  `null` while the number is empty, unreadable with `options.missingCode`
  when a number has no code, else `{ number, code }` with the number
  rounded to `options.fractionDigits(code)`, so 12.34 becomes 12 as the
  currency changes from EUR to JPY. `roundNumberValue(value, digits, mode)`
  rounds a number value in its own type, and `currencyNames(currency,
locale)` and `unitNames(unit, locale)` read a currency's sign and name and
  a unit's short and long names from Intl.

  `CompositeFieldOptions` takes `followValue`: the parts whose value
  `assemble` may change, which take the field's value at once after another
  part's edit, unless they are being typed in, rather than at the commit.

  `FormsMessages` gains `amountLabel` ("Amount"), `currencyLabel`
  ("Currency"), `currencyRequired` ("Choose a currency"), `quantityLabel`
  ("Quantity"), `unitLabel` ("Unit") and `unitRequired` ("Choose a unit").

- d540019: Adds several-value selection for the choice inputs: `addKeys`,
  `removeKeys`, `toggleKey`, `rangeKeys` (a Shift range in list order),
  `selectAll` with its tri-state `scopeState`, a maximum count
  (`canAddKey`, `canSelectAll`), `clearKeys`, `sameKeys` and `keyChanges`
  (the keys a change added and removed). A value with several keys is a
  `KeyList`: the keys in the order chosen, or `null` when empty.

  Adds the tree model: `createTreeIndex`, `tickNode` and `tickState` (ticks
  carrying down to enabled descendants and up to complete parents, with
  `"mixed"` parents), `treeValue` and `tickedFromValue` in the `"all"`,
  `"leaves"` and `"parent"` value modes, `flattenTree` for the visible rows,
  `searchTree`, which keeps every hit with its path, and
  `childrenLoadReducer` for children loading on demand.

- d540019: Adds the async option source the choice inputs share. An `OptionSource`
  has a `search` that receives the text, the app's dependent `filters`, a
  page `cursor` and an abort `signal`, an optional `resolve` for the labels
  of keys not loaded, and its tuning (`debounce`, `pageSize`,
  `minQueryLength`, `filtering`). Its types are generic over the signal
  type, and an `AbortFactory` supplies the signals.

  `createOptionSourceController` drives one input's queries: a debounce on
  a `Schedule`, a signal per request aborted when a newer query or filter
  value supersedes it, answers to older requests ignored even when the
  source ignores the signal, paging, retry and local filtering, with every
  transition in `sourceReducer`. `createOptionCache` keeps pages by query
  and filters and options by key, and batches `resolve` calls across the
  inputs that share it.

- d540019: Adds the options model the choice inputs share: `ChoiceOption` (a `value`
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

- 0429fe8: Adds three messages for the time range input, presets and rules:
  `rangeNextDayLabel` ("next day") is read with the "+1" an overnight time
  range's end shows, `relativeRangeDisplay(label, dates)` writes a rule in
  display mode ("Last 7 days (Nov 19 – 25, 2026)"), and `presetsLabel`
  ("Presets") names a range input's preset list and the button that opens it.
- 86602bd: `requiredChoiceRule()` refuses `null` with `messages.requiredChoice`
  ("Choose an option"): the required check of a choice input, whose value
  holds keys, so an empty string passes as a key like any other.
- d20ccb1: Adds `FieldController.revalidate()`, which runs the validators again on the
  value held and fires `onValidate` (`source: "api"`) with no change: for an
  input whose validators read state outside its value.
- 86602bd: `FormsMessages` gains the strings of `Select`: `requiredChoice` ("Choose an
  option", the required error of a choice list), `showOptions` ("Show
  options", the button beside a searchable select's text box) and
  `noOptions` ("No options", shown in a list with none). A translation
  without them shows the English defaults.
- e8fcdba: A field can choose when its messages show. `createFieldController` takes
  `showMessages`, a `ShowMessages`: `"touched"` (the default, as before: the
  first commit attempt or `reveal()`), `"input"` (the user's first change
  too; a `setValue` or `reset` does not count), `"submit"` (`reveal()`
  alone) or `"always"` (from the start). `ShowMessages` may gain a member in
  a minor release.

  `messagesShown(state, showMessages)` says whether a state shows its
  messages, `shownMessages(state, showMessages)` takes the same second
  argument, and `revealsMessages(showMessages, moment)` is the rule for a
  `RevealMoment` (`"input"`, `"commit"`, `"submit"`).

  Renderer tier: `fieldReducer` takes `showMessages` as a third argument
  (`"touched"` when left out), and its `reveal` action needs a `moment`:
  `{ type: "reveal", moment: "submit" }` where it was `{ type: "reveal" }`.

- 23c5489: Adds what a tag input and an autocomplete are built on. `TagDetails`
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

- 48aa55a: Adds what a transfer list needs. `TransferDetails` is `ChoiceDetails`
  plus `moved`: `"toChosen"`, `"toAvailable"`, `"reorder"`, or `null` for
  a change that both added and removed keys; `transferMove` reads it from
  two values and `transferDetails` builds the details. `reorderKeys(value,
keys, "up" | "down")` moves keys one place together, and `placeKeys(value,
keys, before)` drops them before another key.

  `FormsMessages` gains `available` ("Available"), `chosen` ("Chosen"),
  `moveSelected(to)` ("Move selected to Chosen"), `moveAll(to)`, `moveUp`,
  `moveDown` and `itemsMoved(count, to)` ("2 items moved to Chosen").

- 48aa55a: `tickNode`, `tickState` and `tickedFromValue` take an optional
  `TreeTickOptions` last: with `{ throughDisabled: true }` a tick carries
  through a disabled node to the enabled nodes below it, and the disabled
  node's state follows theirs. Without it a disabled node locks its subtree,
  as before.

  Adds `moveInTree(rows, from, move, disabledOptions?)`, which moves a tree's
  active row to its nearest ancestor (`"parent"`) or its first child
  (`"firstChild"`), skipping rows it cannot land on, over
  `TreeNavigableRow`s (a `NavigableRow` with `level` and `parent`).

- d557a67: Adds `createWarningStore`, which runs a form's warning rules apart from its
  validation: a `WarningRule` takes a field's value and a `WarningContext`
  (`name`, the form's `values`, an abort `signal`) and answers a message or
  none, at once or as a promise, and its message shows as a `"warning"`, so it
  never blocks. The `WarningStore` registers fields, runs one field's rules
  (`run`) or every field's (`check()`, for a submit), and lists the warnings
  (`get`, `list`, `subscribe`); a newer run, `clear`, removing a field and
  `destroy` abort a run and drop its late answer, and a rule that throws is
  reported to `onError` and counts as no warning. Each field's lifecycle is a
  `WarningCheck` moved by `warningReducer`. With the types `WarningField`,
  `FieldWarnings`, `WarningStoreOptions` and `WarningAction`.

### Patch Changes

- ce173b1: `keyChanges`, `addKeys`, `removeKeys`, `scopeState`, `canSelectAll` and
  `selectAll` look keys up in a set, so their time grows with the number of
  keys rather than with its square. Choosing one option in a list of 10,000
  with every one chosen took about half a second; it now takes a few
  milliseconds.
