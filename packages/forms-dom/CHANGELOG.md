# @gridkitjs/forms-dom

## 0.2.0

### Minor Changes

- af55bad: `createRowVirtualizer` can keep one row drawn while the window scrolls away from it: `keepRow(index)` keeps it until `keepRow(null)` or `destroy()`. While that row is outside the window, the range `onRange` reports carries it as `kept: { index, spaceBefore, spaceAfter }`, the spacers to draw before and after it in place of the one spacer on its side, so the rows' total height stays the same; `kept` is `null` otherwise. `onRange` now receives a `RowVirtualizerRange`, the `VisibleRange` it received before plus `kept`, and both packages export it with `KeptRow`.
- 3cc43e7: `attachTextInput` and `attachSegments` return a `type(text)` that types `text` as though the keyboard had, focusing the control first when focus is elsewhere: over a text control's selection, or into the segment typing is in (the free-text box while it shows). The field's `beforeInput` and its filter judge it as they would a key, so a fixed-decimal number field moves to its decimals on a typed separator. It is for a renderer that opens a field from a key typed somewhere else, such as a grid cell's editor.

## 0.1.0

### Minor Changes

- d540019: Adds `abortSignals`, the browser's `AbortController` as a forms-core
  `AbortFactory`: pass it as `abort` to `createOptionSourceController`, and
  each request to an option source gets its own `AbortSignal`, aborted when a
  newer query supersedes it.
- 66c5f18: Adds `attachDialog(panel, { onDismiss, initialFocus, returnFocusTo, returnFocusFallback })`,
  which makes a panel a modal dialog: focus moves in, Tab and Shift+Tab cycle
  inside it, focus moved out by any other route comes back, a press outside
  it moves no focus and dismisses nothing, and focus goes back to what opened
  it as it detaches. It sits on the overlay stack `attachOverlay` uses, so a
  popup opened inside it stacks above it and takes Escape first;
  `onDismiss` hears `"escape"` and `"parent"`. `OverlayInitialFocus` is
  unchanged and still exported.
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
- 5098846: Adds `attachChoiceGroup(root, controller, access, options)`, which
  connects a group of native radios (one key) or checkboxes (several keys)
  to a forms-core field controller as `attachToggle` does for one
  checkbox: a click chooses or ticks through `controller.pick` with
  `source` and `trigger` `"toggle"`, the arrow keys in a radio group move
  and choose following the writing direction in every browser, the
  field's first error is the first input's custom validity, and a form's
  reset resets the field.
- 0934df6: `attachCombobox` leaves the popup open when focus moves from the control
  into the popup's `panel`, as a popup that takes focus itself (a grid of
  rows) needs. Focus moving anywhere else still closes it with `"blur"`.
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
- ce173b1: `attachChecklist`, with its `ChecklistOptions` and `AttachedChecklist`
  types, is deprecated: a forms `ListBox` with `multiple` draws a checklist,
  with type-ahead and its own virtualizer. It keeps working unchanged.

  **Before:** `attachChecklist(list, { onToggle, scrollToIndex })` over a
  `role="listbox"` you draw and virtualize yourself.

  **After:** `<ListBox multiple options={…} value={…} onChange={…} />` from
  `@gridkitjs/forms`, or `attachListbox` for a list you draw yourself.

- 48aa55a: Adds `attachDragReorder`, which lets a mouse or a pen drag the rows of a
  listbox standing alone into a new order: a press that moves a few pixels
  starts a drag, the list captures the pointer and scrolls near its edges,
  `onDragChange` reports where the row would land and `onDrop` where it was
  let go. Escape, a release outside the list or lost capture drop nothing,
  and a touch is left to scroll.
- 74c3d98: Adds `attachFileDrop`, which takes files dragged over an area: it reports
  while files are over it (`onDragChange`), counting entries into children so
  the state does not flicker, and hands a drop's files to `onFiles` with the
  folders left out; a drag of text or a link is left to the browser.
  `attachFilePaste` hands over the files of a paste made inside an element,
  and `writeInputFiles(input, files)` makes an `<input type="file">` hold
  files through a `DataTransfer`, so a plain form submits dropped and pasted
  files too.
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

- 48aa55a: Adds `attachFormReset(element, controller)`, which calls the field
  controller's `reset()` when the form `element` belongs to is reset (unless
  the app's own `reset` listener prevented it), for a field whose value no
  native control holds, such as a list of options or a select-only
  combobox. `element` is usually the field's validity carrier.
- 23395f6: `attachOverlay` takes `keepFocusOnBarePress`: with it, a press outside the
  panel on nothing that takes focus (the page's background, plain text)
  leaves focus where the overlay hands it back as it detaches, rather than
  letting the browser drop it to the page. A press on a control still moves
  focus there. It is off by default, so an overlay without it behaves as
  before.
- 5098846: `attachListbox` rows take an optional `selected`. In roving mode, while no
  row is active, the first selected row is the list's tab stop rather than
  always the first row, and focus given to the list itself goes on to it.
- 48aa55a: `attachListbox` drives a tree drawn as a flat list: with `tree: true` and
  rows carrying `level`, `expanded` and `parent`, → opens a closed row or
  moves to an open one's first child, ← closes an open row or moves to its
  parent (mirrored right to left), and `*` opens every sibling, each asked of
  the renderer through `onExpand(index, expand, nativeEvent)` (`expand` is a
  `ListboxExpand`). `expander` names a row's expander by selector, so a click
  on it opens or closes the row instead of choosing it.
- d540019: Adds `attachListbox`, the behaviour of a choice input's option list,
  virtualized or not: the arrow keys, Home, End, PageUp and PageDown move the
  active option (stopping at the ends, never on a group header), printable
  keys find one by its label, Enter, Space and clicks choose, and with several
  values Shift ranges and Ctrl+A chooses all. `focus: "active-descendant"`
  keeps focus in a combobox; `focus: "roving"` makes the list one tab stop.
  Disabled options are skipped unless `disabledOptions` is `"focus"`.
- d20ccb1: `ComboboxOptions.openOnF4` (default `true`): `false` leaves F4 to the
  control's own handlers, with the popup open or closed, in place of opening
  and closing it.
- d20ccb1: While a field's text is being resolved (its reading is `resolving`),
  `attachTextInput` sets the control's custom validity to the new
  `TextInputOptions.resolvingValidity` (default
  `defaultFormsMessages.lookupChecking`), so a submit then is refused. No
  message shows it, and the answer clears it.
- 5098846: `attachRovingFocus` takes an optional `preferred` selector, the stop that
  is the tab stop while focus is outside the root (a radio group's checked
  radio), and keeps the tab stop current as stops are disabled or chosen,
  not only as they come and go. Before, a stop disabled in place kept the
  tab stop. Focus given to the root itself goes on to the tab stop.
- 66c5f18: `TextInputOptions` gains `isInside(node)`: focus moving from the control to
  a node it accepts (a dialog the input opened, which hands focus back)
  neither commits nor blurs the field, and focus coming back goes on with
  the same edit.
- 86602bd: `attachValidityCarrier(carrier, control, controller)` makes a visually
  hidden `<input>` hold a field's first error as its custom validity, for a
  control that takes no constraint validation (a select-only combobox's
  `<button>`), so a plain `<form>` refuses to submit; focusing the carrier
  moves focus on to the control. `AttachedTextInput` gains `refresh()`,
  which writes the controller's text into the control again when it changed
  without the field changing, such as a label arriving after its key.
- c949161: Every custom validity forms-dom sets (`attachTextInput`, `attachToggle`,
  `attachChoiceGroup`, `attachValidityCarrier`) is forms-core's `fieldError`, so
  it matches an input handle's `getError()`. `ValidityController` now includes
  `getState`: a hand-built controller passed to `attachValidityCarrier` needs it
  too. A `FieldController` already has it.

### Patch Changes

- ce173b1: Enter in a date or time segment submits its form in Chromium. Before, the segments cancelled the line break's `beforeinput` Chromium fires for Enter, which kept the form from submitting; they now let it through, as a text field does.
- 734f5a7: A `NumberInput`, `PercentInput` or any other input built on `useFieldInput`
  writes its value again when the locale of its `FormsProvider`, `FormsScope`,
  form or `Field` changes. Before, a mounted field kept the text of the old
  locale ("239,00" after switching from `de-DE` to `en-US`) until its value
  changed; now it shows "239.00" at once. Text being typed stays as typed, and
  the next commit writes it in the new locale.

  `attachTextInput`'s `refresh()` writes nothing while the pipeline is
  inserting text of its own, which the field has not read yet, so a renderer
  can call it on every render.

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
  - @gridkitjs/forms-core@0.1.0
