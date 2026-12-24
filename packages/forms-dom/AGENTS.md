# @gridkitjs/forms-dom

Framework-free browser behaviours a GridKit forms renderer attaches to its
own controls: the text-input pipeline, segmented dates, toggles, auto-grow,
Enter navigation, focus helpers, the choice lists' listbox, a modal dialog,
and the behaviours the grid shares: overlays,
the checklist keyboard, the row virtualizer, `writingDirection` and the live
announcer, which `@gridkitjs/dom` re-exports under the same names. Plain
TypeScript with the DOM. Published. Read the root
[Structure](../../AGENTS.md#structure) section for how it fits with
`forms-core` and `forms`.

## What must not go in it

The `packages/forms-dom/**` block of `eslint.config.mjs` rejects `react`,
`react-dom`, `@gridkitjs/forms`, the packages built on it and every grid
package (`@gridkitjs/core`, `@gridkitjs/dom`, `@gridkitjs/react`,
`@gridkitjs/export-xlsx`, `@gridkitjs/export-pdf`). Its one
dependency is `@gridkitjs/forms-core`. Each behaviour owns its listeners and
reports through callbacks or a forms-core controller, so it names no
framework's types. Logic that does not need the DOM belongs in `forms-core`.

## Public API

`src/index.ts` is the package's only entry point. A new export goes there,
and into the docs as described under [Docs](#docs).

## State and teardown

| Machine                       | File                               | States                                                              | Tests                                                  |
| ----------------------------- | ---------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------ |
| `TextPipelineState`           | `src/text/attachTextInput.ts`      | `ready`, `editing`, `composing`, `rewriting`, `detached`            | `forms-events.spec.tsx`, `forms-field-input.spec.tsx`  |
| `HoldRepeatState`             | `src/step/attachHoldRepeat.ts`     | `idle`, `waiting`, `repeating`, `detached`                          | `forms-number-input.spec.tsx`                          |
| `SegmentEntry` (forms-core's) | `src/segments/attachSegments.ts`   | `idle`, `active`, `typing`, `composing`, `text`                     | `forms-segments.spec.tsx`, `forms-date-input.spec.tsx` |
| `VirtualizerPhase`            | `src/rowVirtualizer.ts`            | `ready`, `awaiting-row`, `destroyed`                                | `row-virtualization.spec.tsx`                          |
| `ChecklistState`              | `src/listbox/attachChecklist.ts`   | `settled`, `awaiting-item`, `detached`                              | `attach-checklist.spec.tsx`                            |
| `ListboxState`                | `src/listbox/attachListbox.ts`     | `inactive`, `active`, `awaiting`, `detached`                        | `forms-listbox.spec.tsx`                               |
| `ResultAnnouncement`          | `src/listbox/choiceAnnouncer.ts`   | `quiet`, `settling`, `destroyed`                                    | `forms-listbox.spec.tsx`                               |
| `DragReorderState`            | `src/listbox/attachDragReorder.ts` | `idle`, `pressed`, `dragging` (holds pointer capture), `detached`   | `forms-transfer-list.spec.tsx`                         |
| `FileDragState`               | `src/file/attachFileDrop.ts`       | `idle`, `over` (the depth of `dragenter`s not yet left), `detached` | `forms-file-input.spec.tsx`                            |

The specs are in `apps/playground/tests-ct/`. The convention is in the root
[State](../../AGENTS.md#state) section. Every behaviour releases what it
holds on every exit, through the `detach` or `destroy` it returns.

`attachTextInput` holds what the browser is in the middle of (an edit
`onBeforeInput` allowed, a composition, an insert of its own); the field's
own lifecycle is the forms-core controller's. Its listeners share one
`AbortController`, so `detach` removes them all at once.

`attachToggle` (`src/toggle/attachToggle.ts`) holds its listeners and the
Space `keydown` whose `click` is coming, cleared by that click, a pointer
press or blur; its `detach` removes the listeners. `forms-checkbox.spec.tsx`
and `forms-switch.spec.tsx` cover it. `attachChoiceGroup`
(`src/toggle/attachChoiceGroup.ts`) does the same for a group of radios
or checkboxes, holding its listeners on one `AbortController` and the
Space `keydown` whose `click` is coming; its `detach` removes the
listeners and clears every input's custom validity.
`forms-choice-group.spec.tsx` covers it.

`attachHoldRepeat` holds, while a stepper button is pressed, the
pointer's capture and the timer of the next step; letting go, cancelling,
losing capture, leaving the button, a step that changes nothing, `cancel`
and `detach` each clear the timer and release the capture.
`attachStepKeys` (`src/step/attachStepKeys.ts`) holds its listeners and
the wheel travel not yet stepped on; its `detach` removes them.
`forms-number-input.spec.tsx` covers both.

`attachSegments` holds the segment reducer's `SegmentEntry` (forms-core's
machine, whose transitions forms-core tests), its listeners on one
`AbortController`, a focus group on the group and the free-text box's
text pipeline; `detach` releases all three. The field's text stays the
controller's: before each action the entry is caught up with it.

`attachEnterNavigation` (`src/form/formControls.ts`) holds one `keydown`
listener on the form and no state; its `detach` removes it.

`attachFocusGroup` (`src/form/attachFocusGroup.ts`) holds its listeners
and whether the last key pressed in the group was a Tab, cleared by the
next `focusout`, key or pointer press; its `detach` removes the
listeners. `forms-number-range-input.spec.tsx` covers it.

`attachAutoGrow` (`src/text/attachAutoGrow.ts`) holds one `input` listener
and a `ResizeObserver` on the textarea, the last width it measured, and
the animation frame a width change sets the height in; its `detach`
removes all three. `forms-text-input.spec.tsx` covers it.

`attachFitCount` (`src/layout/attachFitCount.ts`) holds a
`ResizeObserver` on the element around its root and on the root's first
child, and the last count it reported; its `detach` disconnects the
observer. `forms-range-calendar.spec.tsx` covers it.

`attachOverlay` (`src/overlay/attachOverlay.ts`) holds, while a popup is
open, its listeners on the document, the window and the panel, a
`ResizeObserver` on the panel, the animation frames of
`ignoreScrollAfterInput` and its place on the overlay stack
(`src/overlay/overlayStack.ts`); its `detach` releases all of them and
detaches every overlay above it. With `keepFocusOnBarePress`, a press
outside on nothing focusable adds two `document` listeners that outlive
the detach it causes: they hold that press's `mousedown` from moving focus
and remove themselves on that `mousedown` or the next `pointerdown`. The stack, with its one Escape listener
on `window`, lives on `globalThis` under
`Symbol.for("@gridkitjs/overlay-stack")` so that overlays from separately
bundled packages nest in one stack. `placeOverlay` is pure and tested with
Vitest; `overlay.spec.tsx` covers the rest through `@gridkitjs/dom`'s
re-export, and the picker specs through the forms.

`attachDialog` (`src/overlay/attachDialog.ts`) holds, while a modal
dialog is open, its place on the same overlay stack, a `keydown`
listener on the panel for the Tab trap, `pointerdown` and `focusin`
listeners on the document and the element focus last had inside; its
`detach` releases all of them and detaches every overlay above it. A
press outside holds that press's `mousedown` from moving focus, as
`keepFocusOnBarePress` does. It shares its focus helpers with
`attachOverlay` (`src/overlay/overlayFocus.ts`). `overlay.spec.tsx`
covers it through `support/OverlayHarness.tsx`'s `modal`, and the lookup
picker specs through the forms.

`createRowVirtualizer` (`src/rowVirtualizer.ts`) holds the measured
heights, its scroll listener, a `ResizeObserver` on the scroll element and
one shared by the rows, and the row `keepRow` keeps drawn; `destroy`
releases them, the kept row too, and drops a `scrollToIndex` still waiting
for its row. The kept row is no phase of `VirtualizerPhase`: it holds no
listener or timer, and the renderer lets it go with `keepRow(null)`. `attachChecklist`
(`src/listbox/attachChecklist.ts`) holds its listeners, a
`MutationObserver` on the list and a move waiting for its item to mount;
`detach` releases them. `createLiveAnnouncer` (`src/announcer.ts`) holds
only its live region, which `destroy` removes. The grid's
`row-virtualization`, `attach-checklist` and `accessibility` specs cover them.

`attachListbox` (`src/listbox/attachListbox.ts`) holds its listeners on
one `AbortController`, a `MutationObserver` on the list, the
`ListboxState` (in roving mode `awaiting` is a row whose focus waits for
it to mount), the type-ahead buffer with its 500 ms timer, the range
anchor by key and its subscribers; `detach` releases them all. It follows
`attachChecklist`'s pattern without sharing its code, and drives the
grid's filter checklist too, through the forms `ListBox`.
`attachChecklist` is deprecated, kept exported (and re-exported by
`dom`) until the grid's next major; ESLint's `no-deprecated` allows its
names in this package, in `dom` and in its harness. `forms-listbox.spec.tsx` covers it through
`support/forms/ListboxHarness.tsx`.

`attachCombobox` (`src/listbox/attachCombobox.ts`) holds its listeners
on the control, a `mousedown` listener on the open popup's panel, its
subscription to the open popup's listbox, and the printable keys that
opened a select-only popup, waiting for its list; a new panel or listbox
replaces the old one's, closing drops the keys, and `detach` releases
everything. Whether the popup is open is the renderer's: the combobox is
open while `setOptions` hands it a listbox. `forms-listbox.spec.tsx`
covers it.

`attachRovingFocus` (`src/form/attachRovingFocus.ts`) holds its
listeners on the root, a `MutationObserver` that keeps one stop the tab
stop as stops come and go or are disabled or chosen, and the stop focus
was last on; `detach` releases them. `attachOverflowCount`
(`src/layout/attachOverflowCount.ts`) holds a `ResizeObserver` on the
container, its items and the reserve, a `MutationObserver` that watches
items come and go, and the last count; `detach` disconnects both.
`forms-select.spec.tsx` covers them through a select's chips, and
`forms-toggle-group.spec.tsx` the roving focus of a toggle group.

`attachValidityCarrier` (`src/form/attachValidityCarrier.ts`) holds a
`focus` listener on the hidden carrier input and its subscription to the
controller; `detach` releases both and clears the carrier's custom
validity. `forms-select.spec.tsx` covers it.

`createChoiceAnnouncer` (`src/listbox/choiceAnnouncer.ts`) holds a live
region from `createLiveAnnouncer` and its `ResultAnnouncement`: the last
results read, and in `settling` the timer of the results waiting for
typing to pause. A new `results`, `cancel` and `destroy` clear the timer;
`destroy` also removes the region.

`attachDragReorder` (`src/listbox/attachDragReorder.ts`) holds its
listeners on one `AbortController` (a `keydown` on the document among
them, for Escape), the `DragReorderState`, in `dragging` the pointer's
capture, and whether the next `click` follows a drag; letting go,
Escape, a cancelled pointer, lost capture, turning `enabled` off and
`detach` each release the capture. `forms-transfer-list.spec.tsx` covers
it.

`attachFileDrop` (`src/file/attachFileDrop.ts`) holds its listeners on
one `AbortController` and the `FileDragState`; a drop, turning `disabled`
on and `detach` each end a drag, telling `onDragChange`.
`attachFilePaste` holds one `paste` listener, and `writeInputFiles` no
state. `forms-file-input.spec.tsx` covers them.

## Commands

```bash
pnpm --filter @gridkitjs/forms-dom test        # Vitest, pure helpers only
pnpm --filter @gridkitjs/forms-dom typecheck
pnpm --filter @gridkitjs/forms-dom lint
pnpm --filter @gridkitjs/forms-dom build       # tsup, only for publishing
```

## Tests

forms-dom passes `--passWithNoTests`, as `dom` does: its behaviours need real
layout and events and are tested through Playwright, and Vitest covers only
pure helpers.

The Playwright suite lives in `apps/playground/tests-ct/`; see
[apps/playground/AGENTS.md](../../apps/playground/AGENTS.md). A new behaviour
needs a test there, and `packages/forms-dom/src/` counts toward its coverage
threshold.

## Docs

`packages/forms-dom/docs/`. Its overview's "Exports" table names every
export of `@gridkitjs/forms-dom` with the page that documents it. The
website does not show the forms packages yet. The writing rules are in
[.claude/rules/docs.md](../../.claude/rules/docs.md).

## Releasing

Published, so a change to what it ships needs a changeset; tests,
docs and README edits do not. See
[.claude/rules/versioning.md](../../.claude/rules/versioning.md).
