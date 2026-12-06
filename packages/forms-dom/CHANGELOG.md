# @gridkitjs/forms-dom

## 0.1.0

### Minor Changes

- d540019: Adds `abortSignals`, the browser's `AbortController` as a forms-core
  `AbortFactory`: pass it as `abort` to `createOptionSourceController`, and
  each request to an option source gets its own `AbortSignal`, aborted when a
  newer query supersedes it.
- 86602bd: Adds two behaviours for a choice input's chips. `attachRovingFocus(root,
options)` moves focus through a group of stops with the arrow keys, Home
  and End (mirrored right to left), keeping one of them the group's tab
  stop unless `tabStop: false`, and hands keys it does not take to `onKey`.
  `attachOverflowCount(container, { items, reserve, onCount })` counts how
  many items fit on one line while leaving room for a "+3" after them, and
  recounts as the container or its items resize.

  `attachCombobox` takes two optional options: `drivesField`, for a search
  box whose text is only a query (it then calls the controller's `focus`,
  `blur`, `commit` and `revert` itself, and commits on Enter while closed),
  and `isInside`, the elements focus can move to without leaving the field,
  such as a chip's remove button.

- d540019: Adds `createChoiceAnnouncer`, a polite live region for a choice list:
  `results(query, count)` reads "12 results" or "No matches for “par”" once
  typing pauses (500 ms by default), never per key, and `selected(count)`
  reads "3 selected" at once. The texts are forms-core's `resultCount`,
  `noMatches` and `selectedCount` messages.
- 23c5489: `attachCombobox` takes an optional `popup` option. With `popup: false`
  the control is a plain text box with no popup, such as a tag input with no
  suggestions: nothing opens, and it writes no `aria-expanded`,
  `aria-controls` or `aria-activedescendant`, while the chip keys, focus,
  commits and reverts work as before.

  It also leaves alone the keydown WebKit fires after a composition ends
  (`keyCode` 229), so the Enter that ends a composition never chooses an
  option.

- d540019: Adds `attachCombobox`, the behaviour of a combobox whose popup holds a
  listbox, for a text box or a select-only button: its keys open the popup
  (with a `PopupOpenReason`), move the list's active option through
  `attachListbox` and choose, Escape and Tab ask to close it, and focus stays
  in the control. It writes `aria-expanded`, `aria-controls` and
  `aria-activedescendant`, and listens in the capture phase so that the keys
  it takes never reach `attachTextInput`.
- f179192: First release of `@gridkitjs/forms-dom`, the browser behaviours a forms
  renderer attaches to its own controls, as plain TypeScript with no
  framework:

  - `attachTextInput`: connects a native `<input>` or `<textarea>` to a
    `@gridkitjs/forms-core` field controller, reading typing, pastes, drops,
    undo and IME composition, with Enter, Tab and Escape committing or
    reverting.
  - `attachSegments` for segmented date, time and date-time fields,
    `attachStepKeys` and `attachHoldRepeat` for number stepping,
    `attachToggle` for checkboxes and switches, `attachAutoGrow` for a
    `<textarea>` that grows with its text, and `attachFitCount`.
  - `attachEnterNavigation`, `attachFocusGroup`, `findFirstInvalidControl`,
    `focusTargetIn` and `compareDocumentOrder` for moving through a form, and
    `scheduleTimeout`.
  - The behaviours it shares with the grid, which `@gridkitjs/dom`
    re-exports under the same names: `attachOverlay` and `placeOverlay` (one
    overlay stack for the page, whichever copy of the package opened a
    popup), `attachChecklist`, `createRowVirtualizer`, `writingDirection` and
    `createLiveAnnouncer`, whose region takes `gridkit-forms-sr-only` unless
    `options.className` names another class.

  Install `@gridkitjs/forms` to use the inputs; this package is for writing a
  forms renderer of your own.

- d540019: Adds `attachListbox`, the behaviour of a choice input's option list,
  virtualized or not: the arrow keys, Home, End, PageUp and PageDown move the
  active option (stopping at the ends, never on a group header), printable
  keys find one by its label, Enter, Space and clicks choose, and with several
  values Shift ranges and Ctrl+A chooses all. `focus: "active-descendant"`
  keeps focus in a combobox; `focus: "roving"` makes the list one tab stop.
  Disabled options are skipped unless `disabledOptions` is `"focus"`.
- 86602bd: `attachValidityCarrier(carrier, control, controller)` makes a visually
  hidden `<input>` hold a field's first error as its custom validity, for a
  control that takes no constraint validation (a select-only combobox's
  `<button>`), so a plain `<form>` refuses to submit; focusing the carrier
  moves focus on to the control. `AttachedTextInput` gains `refresh()`,
  which writes the controller's text into the control again when it changed
  without the field changing, such as a label arriving after its key.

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
  - @gridkitjs/forms-core@0.1.0
