# @gridkitjs/forms

React form inputs and form structure. Renders semantic `gridkit-forms-*`
class names and carries no styles of its own: the forms stylesheet in
`theme-tailwind` and `theme-css` styles it. Consumes `forms-core` and
`forms-dom`. Published. Read the root
[Structure](../../AGENTS.md#structure) section for how it fits with
`forms-core` and `forms-dom`.

## What must not go in it

`forms` only draws. Logic that runs without a DOM belongs in `forms-core`,
and a browser behaviour that needs no React in `forms-dom`, so a second
renderer reuses both. The `packages/forms/**` block of `eslint.config.mjs`
rejects every grid package (`@gridkitjs/core`, `@gridkitjs/dom`,
`@gridkitjs/react`, `@gridkitjs/export-xlsx`, `@gridkitjs/export-pdf`) and
the packages built on `forms` (`@gridkitjs/forms-lookup`, `@gridkitjs/forms-react-hook-form`,
`@gridkitjs/forms-tanstack-form`), and the React hooks rules apply.

Every class it renders starts with `gridkit-forms-`, and a state is an
`is-*` class beside one. Class names, states and `data-gridkit-forms-*`
attributes are public API, listed on
`packages/theme-tailwind/docs/forms-class-names.mdx`, whose test fails until
a new or renamed one is listed there.

## Public API

`src/index.ts` is the entry point apps import. A new export goes there,
and into the docs as described under [Docs](#docs). `src/renderer.ts` is a
second entry, `@gridkitjs/forms/renderer`, in the renderer tier: the parts a
package that draws more of an input builds on (`LookupBase` for
`@gridkitjs/forms-lookup`, `FormsScope`, `definedInput` and
`typeIntoInput` for `@gridkitjs/react`), which may
change in a minor release. It keeps
the choice units internal while another package composes them; nothing an
app needs goes there. The types an app writes
against (messages, events) are re-exported from `forms-core`, so an app
imports from `@gridkitjs/forms` alone.

The bundle is marked `"sideEffects": false` so that a bundler drops every
component an app does not import. Keep it true: no module-level calls a
bundler must assume have effects, such as `memo(...)` or `forwardRef(...)`
at the top level.

`tsup.config.ts` builds every module `src/index.ts` exports a value from as
an entry of its own, so the bundle splits by component. An app's bundler
assigns whole modules to chunks, so this is what lets it keep an input
loaded lazily (the grid's date inputs, with the calendar) out of the
chunks the page loads first; `scripts/smoke/vite-react/verify.mjs` checks
it. Only `index` and `renderer` get type declarations.

Two copies of the package on one page share no context. `noteCopy` in
`src/dev.ts`, called from `useFormSettings` on the first draw rather than at
import for the reason above, marks the page with a `Symbol.for` key and
warns once, in a development build, when another copy marked it first;
`src/dev.test.ts` covers it.

## State and teardown

| Machine                         | File                                    | States                                                                                                       | Tests                                                                                                                                                                                                                       |
| ------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RangePick` (forms-core's)      | `src/calendar/RangeCalendar.tsx`        | `idle`, `anchored`, `dragging` (holds pointer capture)                                                       | `forms-range-calendar.spec.tsx`                                                                                                                                                                                             |
| `CalendarView` (forms-core's)   | `src/calendar/useCalendarNavigation.ts` | `days`, `months`                                                                                             | `forms-calendar.spec.tsx`                                                                                                                                                                                                   |
| `PopupState` (forms-core's)     | `src/picker/usePickerPopup.ts`          | `closed`, `open` (holds the overlay)                                                                         | `forms-date-picker.spec.tsx`, `forms-time-picker.spec.tsx`, `forms-period-picker.spec.tsx`, `forms-date-range-input.spec.tsx`, `forms-range-input-presets.spec.tsx`, `forms-select.spec.tsx`, `forms-amount-input.spec.tsx` |
| `SourceState` (forms-core's)    | `src/choice/useOptionSource.ts`         | `idle`, `waiting`, `loading` (hold the debounce timer and the request's abort), `loaded`, `failed`           | `forms-select-source.spec.tsx`                                                                                                                                                                                              |
| `CodeResolution` (forms-core's) | `src/lookup/useLookupField.ts`          | `idle`, `resolving` (holds the request's abort), `resolved`, `failed`                                        | `forms-lookup.spec.tsx`                                                                                                                                                                                                     |
| `PickerState` (forms-core's)    | `src/lookup/useLookupPicker.ts`         | `closed`, `open` (holds the dialog)                                                                          | `forms-lookup-picker-dialog.spec.tsx`                                                                                                                                                                                       |
| `FiltersCheck`                  | `src/lookup/useLookupFilters.ts`        | `idle`, `checking` (holds the request's abort), each with the keys flagged                                   | `forms-lookup-filters.spec.tsx`                                                                                                                                                                                             |
| `ChildrenLoad` (forms-core's)   | `src/choice/useTreeChildren.ts`         | `unloaded`, `loading` (holds the request's abort), `loaded`, `failed`, one per tree node                     | `forms-tree-select.spec.tsx`                                                                                                                                                                                                |
| `HelpState`                     | `src/field/FieldHelp.tsx`               | `closed`, `opening` (holds the overlay and the frame that fills the live region), `open` (holds the overlay) | `forms-field.spec.tsx`                                                                                                                                                                                                      |
| `WarningCheck` (forms-core's)   | `src/warnings/useWarningField.ts`       | `idle`, `running` (the store holds the run's abort), one per field                                           | `forms-warnings.spec.tsx`                                                                                                                                                                                                   |

The specs are in `apps/playground/tests-ct/`. The convention is in the root
[State](../../AGENTS.md#state) section.

Every input is built on `useFieldInput` (`src/useFieldInput.tsx`), which
is also public, the API for writing an input of your own, so its props,
options and result are covered like any component's. It
holds no lifecycle of its own: the field's is the forms-core controller's,
and what the browser is in the middle of is forms-dom's. The hook creates
the controller once, hands it the latest props during render
(`setOptions` is silent), passes a controlled `value` to `sync` in a
layout effect after every render, attaches forms-dom to the control in a
layout effect keyed on the element, hands it the latest options and has it
write the control's text again after every render (the format can change
with the locale while the field does not) and calls `destroy` on unmount. The
control's text is forms-dom's alone, so React renders it as `defaultValue`
and never as a controlled `value`. StrictMode's second mount attaches again
and leaves the controller usable. `forms-events.spec.tsx` and
`forms-field-input.spec.tsx` cover it through the harness in
`tests-ct/support/forms/`. Its handle, a toggle's apart, and
`useSegmentedInput`'s are built with `withTypist` (`src/typing.ts`), which
keys forms-dom's `type` by the handle in a `WeakMap` for the renderer
entry's `typeIntoInput`; `forms-type-into-input.spec.tsx` covers it.

`TextInput` and `SearchInput` (`src/text/`) are the reference inputs: each
calls `useFieldInput` with its own `kind` and `FieldInputOptions`, and draws
the shared box (`ControlBox` in `src/text/parts.tsx`) around the control.
They hold no lifecycle: a password's reveal is one boolean, the counter's
announcement waits on a `scheduleTimeout` its effect cancels, and a
multiline input attaches forms-dom's `attachAutoGrow` in a layout effect
that detaches it. A later input copies this shape.
`forms-text-input.spec.tsx` and `forms-search-input.spec.tsx` cover them.

`NumberInput` and `PercentInput` (`src/number/`) share one internal
`NumberControl`, which calls `useFieldInput` with a number `kind` (forms-core's
number parser and formatter, an exact `equals`, `NumberDetails`, and
`filterNumberEdit` as its `filterInput`) and attaches forms-dom's
`attachStepKeys` to the control and `attachHoldRepeat` to each stepper
button, each in a layout effect that detaches it; a hold is cancelled when
the control loses focus. They hold no lifecycle of their own.
`forms-number-input.spec.tsx` covers them.

`NumberRangeInput` (`src/number/NumberRangeInput.tsx`) is the first input
made of parts. It calls `useCompositeInput` (`src/useCompositeInput.tsx`),
which does for forms-core's composite controller what `useFieldInput`
does for a field controller (the two share the settings, lifecycle,
messages and `Field` report helpers in `src/useFieldInput.tsx`) and
attaches forms-dom's `attachFocusGroup` to the root in a layout effect
that detaches it. Each end attaches the text pipeline to its part through
`usePartControl`, and forms-dom's step keys, each in a layout effect that
detaches it. The number kind both share with `NumberControl` is in
`src/number/numberKind.ts`. It holds no lifecycle of its own.
`forms-number-range-input.spec.tsx` covers it.

`AmountInput` and `QuantityInput` (`src/number/`) share one internal
`MeasuredControl`, a composite of two parts on `useCompositeInput`: the
number (`MeasuredNumber`, with the number kind and step keys) and the code,
a currency or a unit, read together by forms-core's `readMeasured`, which
rounds the number to the code's decimals. The number part is listed in
forms-core's `followValue`, so a new code's rounding reaches its text in
the same change. The code the number is typed in is React state, adopted
during render from the composite's code part, since the number part's
format depends on it. A chosen code is `CodePicker`, a select-only button
inside the box built from the choice units `Select` uses (the options and
source through `useChoiceOptions`, `useChoicePopup`, `useOptionRows`,
`useListActivation`, the combobox and announcer from `useCombobox.ts`),
with the code part as its controller in place of a field. Each variant
(`AmountInput.tsx`, `QuantityInput.tsx`) gives the control its value shape,
its codes' formats and options as a `MeasuredVariant` (`measuredProps.ts`).
They hold no lifecycle beyond the popup's and the source's.
`forms-amount-input.spec.tsx` and `forms-quantity-input.spec.tsx` cover
them.

`MaskedInput` (`src/mask/`) calls `useFieldInput` with a mask `kind`
(forms-core's mask parser, formatter and `filterMaskEdit` as its
`filterInput`, `MaskDetails`) built in `src/mask/maskKind.ts`, which also
resolves a preset and checks the patterns, falling back to plain text on a
malformed one. forms-dom lays composed text into the mask at
`compositionend` and keeps a clicked caret before the first empty slot
(`lastCaret`). It holds no lifecycle of its own.
`forms-masked-input.spec.tsx` covers it.

The date and time inputs are ten components, each with its own docs page;
`docs/dates-and-times.mdx` explains what they share.
`forms-dates-locales.spec.tsx` types into every one of them in five
locales, two of them right to left, and in two time zones.

| Component            | Folder           | Value                                  | Popup                             | Spec                                                                    |
| -------------------- | ---------------- | -------------------------------------- | --------------------------------- | ----------------------------------------------------------------------- |
| `DateInput`          | `src/date/`      | `PlainDate`                            | calendar (`PopupCalendar`)        | `forms-date-input.spec.tsx`, `forms-date-picker.spec.tsx`               |
| `TimeInput`          | `src/date/`      | `PlainTime`                            | time columns (`TimePicker`)       | `forms-time-input.spec.tsx`, `forms-time-picker.spec.tsx`               |
| `DateTimeInput`      | `src/date/`      | `PlainDateTime` or `Instant`           | calendar and time columns         | `forms-date-time-input.spec.tsx`, `forms-time-picker.spec.tsx`          |
| `Calendar`           | `src/calendar/`  | `PlainDate`                            | none: it is the calendar          | `forms-calendar.spec.tsx`                                               |
| `RangeCalendar`      | `src/calendar/`  | `DateRange`                            | none                              | `forms-range-calendar.spec.tsx`                                         |
| `DateRangeInput`     | `src/dateRange/` | a `DateRange` or a relative rule       | range calendar, presets beside it | `forms-date-range-input.spec.tsx`, `forms-range-input-presets.spec.tsx` |
| `DateTimeRangeInput` | `src/dateRange/` | a date-time range or a relative rule   | range calendar, presets beside it | `forms-date-time-range-input.spec.tsx`                                  |
| `TimeRangeInput`     | `src/dateRange/` | `TimeRange` (`overnight` flag)         | presets only                      | `forms-time-range-input.spec.tsx`                                       |
| `PeriodInput`        | `src/period/`    | `Period` (`"2026-03"`, `"2026-Q1"`, …) | period page (`PeriodPicker`)      | `forms-period-input.spec.tsx`, `forms-period-picker.spec.tsx`           |
| `DurationInput`      | `src/duration/`  | minutes, or `valueUnit`                | none                              | `forms-duration-input.spec.tsx`                                         |

`DateInput`, `TimeInput` and `DateTimeInput` (`src/date/`) share one
internal `SegmentedControl`, which draws the segments from forms-core's
layout and calls `useSegmentedInput` (`src/date/useSegmentedInput.tsx`),
the sibling of `useFieldInput` for an input of several controls: it makes
the controller, builds the segment reducer's context from it (a paste
reads through the controller's `read`, so the app's `parse` sees it)
and attaches forms-dom's `attachSegments` to the group in a layout
effect that detaches it. Each input builds its kind (forms-core's date,
time, date-time or instant parser, formatter and details) and holds
where the segments are through `createSegmentsAccess`, so its reading
can ask where typing stands: a short year still being typed is not
pivoted, and a date-time shortcut keeps the time typed. An instant's
info message for a skipped or repeated hour is one piece of state, set by
the change that read it and shown while the value stays. They hold no
lifecycle of their own. `forms-date-input.spec.tsx`,
`forms-time-input.spec.tsx` and `forms-date-time-input.spec.tsx` cover
them.

`PeriodInput` (`src/period/`) is a segmented input too: it draws
`SegmentedControl` with a period kind (forms-core's period layout, parser,
formatter and details, the fiscal year from its props) whose `reference`
makes an empty segment step from today's period, fiscal year included.
It holds no lifecycle of its own. `forms-period-input.spec.tsx` covers it.

`DurationInput` (`src/duration/`) calls `useFieldInput` with a duration
`kind` (forms-core's duration parser, formatter and details) and attaches
forms-dom's step keys through `useStepKeys` from `src/number/numberKind.ts`,
stepping with forms-core's `stepNumberValue` as `NumberInput` does. It
holds no lifecycle of its own. `forms-duration-input.spec.tsx` covers it.

`Calendar` and `RangeCalendar` (`src/calendar/`) hold a value that is
only ever chosen whole. `usePickerField` (`src/calendar/usePickerField.tsx`)
binds one to a field controller as `useFieldInput` binds a text control,
with no text to read and no commit on leaving (every pick commits), and
attaches forms-dom's focus group to the root through `useRootFocus`, so
focus entering and leaving the whole calendar fires `onFocus` and
`onBlur` once; a focused day that leaves the page as the months change
does not count as leaving.
`useCalendarNavigation` holds forms-core's `calendarReducer` state (the
months shown, the focused day, the month view) and follows a controlled
`month`; `CalendarBody` draws the months and the month view and wires the
keys and buttons to it. `RangeCalendar` holds forms-core's `RangePick`
(`idle`, `anchored`, `dragging`) in state and a mouse or pen press's
pointer capture, which the browser releases on every exit and whose loss
drops the drag, and attaches forms-dom's `attachFitCount` to choose how
many months show, in a layout effect that detaches it.
`forms-calendar.spec.tsx` and `forms-range-calendar.spec.tsx` cover them.

A segmented input's picker popup (`src/picker/`) is a `SegmentedPicker`
handed to `SegmentedControl`: the button in the box (`PickerButton`), the
popup portalled into the body (`PickerPopup`) and its content, drawn
while it is open. `usePickerPopup` holds forms-core's `PopupState` and
tells `onOpenChange` each change once; while the popup's panel is in the
page it attaches forms-dom's `attachOverlay` in a layout effect that
detaches it, and a close detaches it at once, so focus is back in the
field before the press that closed it moves on. The segments' focus
group counts the popup as inside (`isInside`), so opening it neither
commits nor blurs the field. `DateInput`'s content is `PopupCalendar`
(`src/calendar/PopupCalendar.tsx`), `CalendarBody` without a field of its
own, whose choice the input commits as a pick. `TimeInput`'s is
`TimePicker` (`src/time/`): `TimeColumns` draws forms-core's
`timeColumns` as one listbox per column, each holding only the option
focus moved to without choosing, and every choice is a pick that leaves
the popup open; its picker sets `tabOut`, so Tab past either end of the
popup closes it. `DateTimeInput`'s is `DateTimePicker`, `PopupCalendar`
beside the same columns, working on the wall clock an instant shows in
its zone. `PeriodInput`'s is `PeriodPicker` (`src/period/`), a page of
forms-core's `periodPage` as a grid of buttons, holding the page's year
and the focused place. None holds a lifecycle of its own.
`forms-date-picker.spec.tsx`, `forms-time-picker.spec.tsx` and
`forms-period-picker.spec.tsx` cover them.

`DateRangeInput`, `DateTimeRangeInput` and `TimeRangeInput`
(`src/dateRange/`) are ranges typed in segments. Each draws the internal
`SegmentedRangeControl`, a composite of two parts on `useCompositeInput`
as `NumberRangeInput` is, whose ends (`RangeEndSegments.tsx`) each draw
their segments (`SegmentFields` from `src/date/segmentParts.tsx`) and attach
forms-dom's `attachSegments` to their part through `useAttachedSegments`,
in a layout effect that detaches it. Each input gives the control a
`SegmentedRangeKind`: forms-core's range kind, each end's typing (the
`SegmentTyping` a single date input uses), its details and texts; the
rules on the ends and the span are `rangeRules` (`rangeRules.ts`). The
popup is a `SegmentedPicker` from `dateRangePicker` (`rangePicker.tsx`),
through the `useFieldPicker` units `SegmentedControl` shares; its content
is `PopupRangeCalendar` (`src/calendar/`), which shares its picking with
`RangeCalendar` through `useRangePicking`. `withPresets` (`presets.tsx`)
puts the `presets` before that content as an `OptionList` in `"roving"`
mode, or makes a presets-only picker where there is no calendar; a
preset is picked with `source` `"preset"`. A rule held as the value
shows its name from the kind's `ruleLabel`, and `RangeHiddenInputs`
submits the ends, the flags and the rule. The composite's focus group
counts the popup as inside, so opening it neither commits nor blurs the
input. `DateTimeRangeInput` builds its kind from a flavour, wall
clocks or moments in one zone (`dateTimeFlavour.ts`), and fills a typed
date's empty time from `defaultTimes`. `TimeRangeInput` gives the
`timeRangeKind` its `overnight` context and marks an overnight end with
the kind's `nextDay`. They hold no lifecycle beyond the popup's and the
pick's. `forms-date-range-input.spec.tsx`,
`forms-date-time-range-input.spec.tsx` and
`forms-time-range-input.spec.tsx` cover them.

`Select` (`src/choice/`) is a choice input: its value is an option's key.
`Select.tsx` composes focused units, which a later choice input reuses:
`useSelectField` binds the field (the options and their labels through
`useChoiceOptions`, the search text through `useChoiceQuery`, the
`ChoiceKind` and validators from `selectModel.ts`), `useChoicePopup` holds
the popup, its listbox and active row, `useOptionRows` the rows,
`useListActivation` where the active option starts, `useMultipleChoice` the
ticks, chips and "select all", `useCreateOption` a creation, and
`useCombobox.ts` the combobox and announcer attachments. `SelectTrigger.tsx`
draws the control in the box every choice input shares (`ChoiceBox.tsx`:
the chips, the clear button and the chevron), `ChoiceListPopup.tsx` the
list and `ChoiceStatus.tsx` its status lines; the props are in
`selectProps.ts`.
`useChoiceField` (`src/choice/useChoiceField.tsx`) binds it to a field
controller as `useFieldInput` binds a text control, through a `ChoiceKind`
(the label as text, the details, the keys a form submits). A searchable
select's search box attaches the text pipeline, so its typing is the
field's draft (the query), which only a pick turns into a value; a
select-only button attaches forms-dom's `attachValidityCarrier` to a hidden
input that holds its errors for the form. Each attach is a layout effect
that detaches it. `Select` opens a `ChoicePopup` through `usePickerPopup`
in `"list"` mode (focus stays in the control, the panel at least as wide as
the box) and attaches forms-dom's `attachCombobox` to the control and
`createChoiceAnnouncer` to its root, each in a layout effect that releases
it. `OptionList` (`src/choice/OptionList.tsx`) draws the rows, groups and
columns, attaches `attachListbox` in `"active-descendant"` mode and, for a
long list, `createRowVirtualizer`, in a layout effect that detaches and
destroys both, and hands the listbox to `Select` once its rows are set.
Closing the popup drops the query. With `multiple` the search box holds
only the query, read from its own `input` listener (a layout effect that
removes it), the combobox drives the field (`drivesField`), and
`ChipList` (`src/choice/ChipList.tsx`) draws the chips, attaching
forms-dom's `attachOverflowCount` and `attachRovingFocus` in layout
effects that detach them. A `source` goes through `useOptionSource`
(`src/choice/useOptionSource.ts`), which makes forms-core's option source
controller once, hands it the latest props during render, subscribes to
it with `useSyncExternalStore` and destroys it on unmount, so its timer
and request in flight never outlive the input. A creation or a "select
all" waiting on the app is cancelled as the list closes and on unmount.
They hold no lifecycle of their own beyond the popup's and the source's.
`forms-select.spec.tsx`, `forms-select-multiple.spec.tsx` and
`forms-select-source.spec.tsx` cover them.

`Autocomplete` (`src/choice/Autocomplete.tsx`) composes the same units
around a text value: `useAutocompleteField` binds the field (the box's
text is the field's, through the text pipeline) and holds the query
through `useAutocompleteQuery`, which keeps the part an inline completion
wrote (`inlineCompletion.ts`) out of it. The combobox does not drive the
field, Tab chooses nothing, and closing the list keeps the text. The
completion is written in a layout effect once the list has settled on
what was typed. It holds no lifecycle beyond the popup's and the
source's. `forms-autocomplete.spec.tsx` covers it.

`LookupBase` (`src/lookup/LookupBase.tsx`, with the control itself in
`LookupControl.tsx`, exported from the renderer entry only) composes the same units around a typed code: `useLookupField`
binds the field with `readOn: "commit"` and a `resolveText` that asks
forms-core's code resolver (made once by `useCodeResolver`, handed the
latest options during render and destroyed on unmount, so a request in
flight never outlives the lookup), and resets the resolver whenever the
field no longer holds the text it read. The combobox does not drive the
field, Tab chooses only a row the keys moved to, closing the list keeps
the text, and a row typing made active is the exact code, which Enter
reads rather than picks. `useLookupKeys` notes Enter in React's capture
phase, so Enter on typed text never submits the form, and Enter on a code
several or partly match opens the list. `useLookupList` holds the rows,
the active row and the combobox. With `multiple` the value is a list of
keys through `useMultipleChoice` and its chips, as `Select`'s; the box
holds only the query, apart from the field (`readOn` and `resolveText`
are for one value), the combobox drives the field, and the field's
errors sit on a validity carrier. `useLookupQuery` then reads the typed
code itself: on Enter and Tab from the capture-phase key handler, and on
a pointer leaving the box from a `blur` listener in the capture phase,
so the code is read before the combobox commits; an exact code adds its
key, and anything else is the error a validator reports while the query
holds it. `LookupShape` in `lookupModel.ts` holds what differs between
one value and several (keys, details, equality). `LookupCodeBox.tsx`
draws the code `<input>` in the shared choice box with the picker button;
`LookupDescriptions.tsx` draws the description fields, the chips'
descriptions and display mode; `lookupModel.ts` holds the readings,
details and default columns. With `onCreate`, `useLookupList` adds the
"Create" row through `useCreateOption`, whose awaited record outlives the
list closing (the app may be showing a form of its own), and the dialog's
New button has a `useCreateOption` of its own in `useLookupPicker`,
dropped as the dialog closes. `LookupRecordLink.tsx` draws the
open-record link or button after the box. With `picker`,
`useLookupPicker` holds forms-core's `PickerState` through
`pickerReducer`: it attaches forms-dom's `attachDialog` while open, and
detaches it inside the transition that closes the dialog, not in an effect
cleanup, so focus is back on the box before React commits; unmount
detaches it too. It also makes the lookup's handle and answers F4, and
`usePickerInside` gives the field the dialog's `isInside` before the
picker exists. `LookupPickerDialog.tsx` draws the dialog, its search
fields (outside the lookup's form and field contexts) and its footer; the
records are the `renderContent` slot, which the lookup package fills.
With `renderDropdown`, `LookupDropdown.tsx` draws the suggestions' popup
around that slot's content (a grid of records) in place of the option
list, and `useLookupDropdown` builds its slot: the combobox holds a
stand-in listbox with no rows while it shows, through which ↓ focuses the
content's first row; focus in the content is inside the field
(`usePickerInside`), and Tab, a printable key, a choice and every close
bring it back to the code field. Focus
in the dialog is inside the lookup for the text input and the combobox,
so the typed code is neither read nor dropped while it is open.
`useLookupFilters` watches `filters` by value: on a change it asks the
source's `resolve` for the value's keys under the new filters and flags
those missing with a validator, through `revalidate()`, or clears the
value with `clearOnFiltersChange`; every move goes through its `settle`,
which aborts the request a `checking` state holds, and unmount aborts it
too. `useLookupRecent` keeps the recent values in `localStorage` through
forms-core's `recentValues`, reading them once per `recentKey` and again
after each write, and `withRecent` (`lookupModel.ts`) puts them first in
the suggestions while the code is empty. It holds no lifecycle beyond the
popup's, the source's, the resolver's, the filters check's and the
dialog's. `forms-lookup.spec.tsx`, `forms-lookup-suggestions.spec.tsx`,
`forms-lookup-multiple.spec.tsx`, `forms-lookup-filters.spec.tsx`,
`forms-lookup-actions.spec.tsx` and `forms-lookup-dropdown.spec.tsx`
cover it through `Lookup`, and
`forms-lookup-picker-dialog.spec.tsx` covers the dialog through
`LookupBase` with stand-in records.

`TagInput` (`src/choice/TagInput.tsx`) holds a list of texts.
`useTagInputField` binds the field with its errors on the validity
carrier, keeps the box's text apart from it through `useChoiceQuery`, and
adds and removes tags as changes (`tagInputModel.ts` holds the kind and
validators); the combobox drives the field, with a popup only when
suggestions are given. `useTagTyping` attaches the `beforeinput` listener
that ends a tag at a separator and the `blur` listener that keeps the
text as a tag, in a layout effect that removes them, before the
combobox's, so its commit on leaving holds that tag. It holds no
lifecycle beyond the popup's and the source's. `forms-tag-input.spec.tsx`
covers it.

`ChoiceGroup`, `ListBox` and `ToggleGroup` (`src/choice/`) hold a choice
always in view. `useGroupField` (`src/choice/groupField.ts`) binds
`ChoiceGroup` and `ToggleGroup` to a field controller through
`useChoiceField`, with no search text and no commit on leaving (every
change commits), and `useGroupHandle` gives each its handle;
`ListBox` binds through `useSelectField`, as `Select` does.
`useRootFocus` (`src/useRootFocus.ts`) attaches forms-dom's focus group
to each root, so focus entering and leaving the whole group fires
`onFocus` and `onBlur` once. `ChoiceGroup` attaches forms-dom's
`attachChoiceGroup` to its native radios or checkboxes, `ToggleGroup`
`attachRovingFocus` to its buttons, and `ListBox` draws `OptionList` in
`"roving"` mode, each in a layout effect that detaches it; `ToggleGroup`
and `ListBox` hold their errors on a hidden validity carrier
(`ValidityCarrier.tsx`). They hold no lifecycle of their own beyond the
source's. `forms-choice-group.spec.tsx`, `forms-list-box.spec.tsx` and
`forms-toggle-group.spec.tsx` cover them.

`TransferList` (`src/choice/TransferList.tsx`) holds a list of keys in
two lists. `useTransferField` binds it to a field controller through
`useChoiceField`, with no commit on leaving (every move commits) and
forms-core's `transferDetails`, and splits the options into the two lists.
Each list is a `TransferPaneView` (`src/choice/TransferPane.tsx`): an
`OptionList` in `"roving"` mode with its own search box, whose ticks are
the list's own state, not the value. `useRootFocus` attaches the focus
group to the root, and the chosen list of an orderable one attaches
forms-dom's `attachDragReorder` in a layout effect that detaches it, so a
drag in flight is dropped with its pointer capture on unmount. After a
move, focus goes back to a list from a layout effect once its rows are
drawn. It holds no lifecycle of its own.
`forms-transfer-list.spec.tsx` covers it.

`TreeSelect` (`src/choice/TreeSelect.tsx`) is a `Select` whose popup is a
tree. It binds the field through `useSelectField`, with the tree's nodes
flattened as the options for their labels, and draws `SelectTrigger`, so
the control, the chips and the commit rules are a `Select`'s. The tree's
own units are hooks beside it: `useTreeChildren` holds forms-core's
`ChildrenLoad` per node in a reducer, with each load's abort, aborting
every load on unmount, on `reload` and when the filters change;
`useTreeView` the open nodes and the search's pruned tree; and
`useTreeTicks` the ticked set, read from the value each render with
forms-core's `tickedFromValue` (so children loaded later arrive ticked),
and a tick waiting on its node's children, applied from a layout effect
once they load; `useTreeActions` says what opening and choosing a row
does. `treeModel.ts` puts loaded children in place and adds the
loading and "Try again" rows. `TreeList` (`src/choice/TreeList.tsx`) draws
the `role="tree"` as flat rows, attaching `attachListbox` in tree mode
and, for a long tree, `createRowVirtualizer`, in a layout effect that
detaches and destroys both. It holds no lifecycle beyond the popup's, the
source's and the children's loads. `forms-tree-select.spec.tsx` covers it.

`FileInput` (`src/file/`) holds a list of `FileItem`s. `useFileInputField`
binds it to a field controller through `useChoiceField`, with no commit
on leaving (every add and removal commits) and the kind and validators
from `fileInputModel.ts`, where forms-core's checks sort the files added
into the value and the rejected; the rejections of the last action are
state, shown at once as the field's `replies`. The native file input is
the validity carrier and holds the value's files for a plain form,
written by forms-dom's `writeInputFiles` in a layout effect after every
change. `useFileArrivals` attaches forms-dom's `attachFileDrop` to the
drop target and `attachFilePaste` to the root, and `useFileInputField`
`createLiveAnnouncer` to the root, each in an effect that releases it.
`FileList.tsx` draws the items; an image's object URL is made by its
`<img>`'s ref callback and revoked in that callback's cleanup, so none
outlives its item. It holds no lifecycle of its own beyond forms-dom's
`FileDragState`. `forms-file-input.spec.tsx` covers it.

`Checkbox` and `Switch` (`src/toggle/`) share one internal `ToggleInput`,
which calls `useFieldInput` with the `toggle` option: the hook then
attaches forms-dom's `attachToggle` in place of the text pipeline, turns
off `commitOnLeave` and tells the `Field` the control's label sits beside
it, so a floating label sits as `top`. They hold no lifecycle of their
own. `forms-checkbox.spec.tsx` and `forms-switch.spec.tsx` cover them.

`Field` (`src/field/`) holds no lifecycle either, apart from its help: it
keeps what its input last reported (shown messages, and whether the control
is focused and empty) and gives the input its ids and states through
`FieldContext`. An input reports from a layout effect and takes its report
back in the effect's cleanup, so nothing outlives the input. The settings
every level of a form shares (mode, density, label position, `readOnly`,
`disabled`, locale, messages, `showMessages`) live in `src/settings.tsx`,
one memoized context per level, the outermost an optional `FormsProvider`.
`FormsScope` (`src/FormsScope.tsx`, renderer entry) starts a level apart
from any form: it sets `FormContext` and `FieldContext` to `null` and puts
what a form sets for its fields back at the defaults (`resetFormSettings`),
keeping the locale, strings, density and message timing from above. Its
`embedded` puts `is-embedded` on every `ControlBox` inside it, through the
settings; `forms-scope.spec.tsx` covers it.
Every binding hook passes `showMessages` to its controller and decides
what it shows through forms-core's `messagesShown` (`ownMessages` in
`src/useFieldInput.tsx` wraps it), so no input keeps a timing rule of its
own; `useChoiceField` shows its `notices` under the same rule and its
`replies` at once.
`forms-field.spec.tsx` and `forms-provider.spec.tsx` cover it. Its help
toggletip, `FieldHelp`, holds `HelpState` in a reducer; while its panel is
drawn it attaches forms-dom's `attachOverlay` and asks for the frame that
fills the panel's live region, in a layout effect that detaches the one and
cancels the other, so closing or unmounting releases both. Focus moving on
from its button closes it, since the overlay watches only its panel. A
`FieldGroup` gives its inputs the same context with no `controlId`, and
lists every input's report, keyed by the input's own `useId`.

`DefinedField` (`src/definition/`) draws a form field from forms-core's
`FieldDefinition`, the type a grid column extends: a `Field` with the
definition's label and `required` around the input `definedInput`
(`definedInput.ts`) picks for its `type` and `options`, with the number,
date or zone settings its `format` gives. The definition's `validate`,
`valueParser` and `valueFormatter` become the input's `validate`, `parse`
and display `format`, each handed `row`. `DefinedValue` types the value
from the literal definition. It holds no lifecycle of its own.
`shared-fields.spec.tsx` covers it, beside the grid columns spread from
the same definitions.

`Form` (`src/form/`) holds no lifecycle: it makes one `FormContext` when
it mounts, holding forms-core's field registry, the collapsible sections
and the `MessageSummary` element. Fields register while they show
messages, inputs add their controller's `reveal` (an app's own input its
`useField` `onReveal`), and sections and the summary add themselves, each from a layout effect or ref whose cleanup
takes it back. Only `MessageSummary` subscribes to the registry, so a
field's change re-renders that field and the summary, never the form. A
refused submit renders the reveal at once (`flushSync`) so the summary
lists the messages before it takes focus, and `focusControl` opens the
sections around a control the same way before focusing it. A
`FormSection`'s expansion is one boolean, controlled or not, and Enter
navigation is forms-dom's `attachEnterNavigation`, attached in a layout
effect that detaches it. `forms-form.spec.tsx`, `forms-layout.spec.tsx` and
`forms-message-summary.spec.tsx` cover them.

Warnings (`src/warnings/`) run apart from validation, in forms-core's
`WarningStore`, made with forms-dom's `abortSignals` and reporting a
failing rule to the console (`makeWarningStore`). `useWarnings` makes one
for a component's lifetime and destroys it on unmount. `useWarningField`
registers one field's rules in a layout effect whose cleanup removes them
with their warnings, reads its warnings with `useSyncExternalStore`, and
keeps the rules, the values reader and the value the rules read in a ref,
so a field passes new ones on every render. `useFieldWarnings` builds on
it for an input without a form library, and clears the field's warnings
when its `value` changes to one the input did not hand over.
`useFieldBinding` (`src/binding/`) builds on it too, with the store an
adapter hands it from `warningStoreFor`, one per library form in a
`WeakMap`, and clears the field's warnings when it restarts on a library
reset. `forms-warnings.spec.tsx` covers them, the binding through the
fake library in `tests-ct/support/formLibraries/`, and
`src/warnings/warningStore.test.ts` the store lookup.

## Commands

```bash
pnpm --filter @gridkitjs/forms test        # Vitest
pnpm --filter @gridkitjs/forms typecheck
pnpm --filter @gridkitjs/forms lint
pnpm --filter @gridkitjs/forms build       # tsup, only for publishing
```

## Tests

Vitest covers server rendering (`renderToString`) and hydration; everything
drawn is tested through Playwright in `apps/playground/tests-ct/`, see
[apps/playground/AGENTS.md](../../apps/playground/AGENTS.md). A new component
needs a test there, and `packages/forms/src/` counts toward its coverage
threshold.

## Docs

`packages/forms/docs/`, one page per component. Its overview's "Exports"
table names every export of `@gridkitjs/forms` with the page that documents
it. The website does not show the forms packages yet. The writing rules are
in [.claude/rules/docs.md](../../.claude/rules/docs.md).

## Releasing

Published, so a change to what it ships needs a changeset; tests,
docs and README edits do not. See
[.claude/rules/versioning.md](../../.claude/rules/versioning.md).
