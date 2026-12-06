# @gridkitjs/forms-core

## 0.1.0

### Minor Changes

- d540019: Adds `moveActive`, where a listbox's active row goes for the arrow keys,
  Home, End, PageUp and PageDown (stopping at the ends, never on a group
  header), and `typeaheadRow`, the row a typed buffer finds by folded label.
  Both take `DisabledOptions`: `"skip"` (the default) passes over disabled
  options, `"focus"` makes them reachable.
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

- 86602bd: `requiredChoiceRule()` refuses `null` with `messages.requiredChoice`
  ("Choose an option"): the required check of a choice input, whose value
  holds keys, so an empty string passes as a key like any other.
- 86602bd: `FormsMessages` gains the strings of `Select`: `requiredChoice` ("Choose an
  option", the required error of a choice list), `showOptions` ("Show
  options", the button beside a searchable select's text box) and
  `noOptions` ("No options", shown in a list with none). A translation
  without them shows the English defaults.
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
