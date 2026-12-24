# @gridkitjs/forms-core

Framework-free form-input logic: values and drafts, the field lifecycle and
its reducer, event objects and their order, the parse and format contract,
validators, messages and their catalogue, and reading and writing numbers in
every locale with exact decimals (`src/number/`, on `Intl` alone, with no
number library), the range model every range input shares
(`src/range/`), the mask engine with its presets (`src/mask/`), and dates,
times, zones, segmented typing, date ranges with relative rules, periods
and durations (`src/date/`, on `Date`'s UTC fields and `Intl`, with no date
library), the options model, matching, several values, the tree model,
the option source contract every choice input shares and a file input's
checks (`src/choice/`), a lookup's typed code matched and resolved against
its records, and its picker's choice and server rows (`src/lookup/`),
the warning rules a form runs apart from its validation
(`src/warnings/`), plus the helpers the grid shares with the forms (`src/direction.ts`,
`src/typeahead.ts`, `src/virtualization.ts`), which `@gridkitjs/core`
imports and re-exports from its renderer entry. Plain TypeScript with no DOM.
Published. Read the root
[Structure](../../AGENTS.md#structure) section for how it fits with
`forms-dom` and `forms`.

## What must not go in it

forms-core runs anywhere a field can be driven from, a Node test included,
so it has no DOM: its `tsconfig.json` `lib` is `["ES2025"]`. The
`packages/forms-core/**` block of `eslint.config.mjs` rejects `react`,
`react-dom`, every grid package (`@gridkitjs/core`, `@gridkitjs/dom`,
`@gridkitjs/react`, `@gridkitjs/export-xlsx`, `@gridkitjs/export-pdf`) and
the other forms packages. It has no dependencies. It keeps no timers either: whoever drives a field
hands it a `Schedule`. Anything that needs the DOM belongs in `forms-dom`.

## Public API

`src/index.ts` is the package's only entry point. A new export goes there,
and into the docs as described under [Docs](#docs).

## State and teardown

| Machine          | File                                                   | States                                                                                                                                          | Tests                                                                                                 |
| ---------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `fieldReducer`   | `src/field/fieldReducer.ts`                            | a `FieldPhase`: `idle`, `editing`, `checking` (async `onBeforeCommit` or `resolveText`), `leaving`                                              | `src/field/fieldReducer.test.ts`, `src/field/plan.test.ts`, `src/field/createFieldController.test.ts` |
| `ReadWait`       | `src/field/createFieldController.ts`                   | `none`, `composing` (an input method owns the text), `delayed` (holds the `changeDelay` timer), `commit`                                        | `src/field/createFieldController.test.ts`                                                             |
| `SegmentEntry`   | `src/date/segments.ts`                                 | `idle`, `active` (`advanced` after a move), `typing` (digits so far), `composing`, `text` (the free-text box)                                   | `src/date/segments.test.ts`                                                                           |
| `CalendarView`   | `src/date/calendar.ts` (`calendarReducer`)             | `days`, `months` (the month and year jump), beside the months shown and the focused day                                                         | `src/date/calendar.test.ts`                                                                           |
| `RangePick`      | `src/date/rangePick.ts`                                | `idle`, `anchored` (a first day chosen, previewing the other end), `dragging` (a mouse or pen pressed)                                          | `src/date/rangePick.test.ts`                                                                          |
| `PopupState`     | `src/popup.ts` (`popupReducer`)                        | `closed`, `open` (with what opened it)                                                                                                          | `src/popup.test.ts`                                                                                   |
| `SourceState`    | `src/choice/source.ts` (`sourceReducer`)               | `idle`, `waiting` (the debounce), `loading` (a request and its number), `loaded`, `failed` (with its error)                                     | `src/choice/source.test.ts`                                                                           |
| `ChildrenLoad`   | `src/choice/tree.ts` (`childrenLoadReducer`)           | `unloaded`, `loading` (with its request number), `loaded`, `failed` (with its error)                                                            | `src/choice/tree.test.ts`                                                                             |
| `CodeResolution` | `src/lookup/codeResolver.ts` (`codeResolutionReducer`) | `idle`, `resolving` (a request and its number), `resolved` (with how the code matched), `failed`                                                | `src/lookup/codeResolver.test.ts`                                                                     |
| `PickerState`    | `src/lookup/picker.ts` (`pickerReducer`)               | `closed`, `open` (what opened it, the keys chosen, their options, the search)                                                                   | `src/lookup/picker.test.ts`                                                                           |
| `PickerLoad`     | `src/lookup/pickerLoader.ts` (`pickerLoadReducer`)     | `idle`, `waiting` (the debounce), `loading` (a request and its number), `loaded`, `failed` (with its error), each but `idle` with the last page | `src/lookup/pickerLoader.test.ts`                                                                     |
| `WarningCheck`   | `src/warnings/warningCheck.ts` (`warningReducer`)      | `idle`, `running` (an attempt number), each with the warnings shown, one per field                                                              | `src/warnings/warningCheck.test.ts`, `src/warnings/warningStore.test.ts`                              |

The convention is in the root [State](../../AGENTS.md#state) section: a
lifecycle is one union tagged `kind`, every transition in one reducer, tested
in Vitest.

`src/field/plan.ts` holds the event order: one function per request, which
calls the app's handlers in order and dispatches `fieldReducer` actions
between them. The controller adds what the plans must not touch: the request
queue, the `ReadWait` timer and the promise a `checking` field waits for
(a pending check's, or `resolveText`'s). After every request it releases
what the state no longer needs (a wait for text that is no longer unread, a
check or reading the field stopped waiting for); `destroy` releases both,
and an answer that arrives after either is ignored.

`src/field/createCompositeController.ts` drives an input made of parts
(a range's two ends) with no lifecycle of its own: each part and the
field the app sees are `createFieldController`s, and the composite only
relays part edits to the field and pushes the field's value back into the
parts. The part a request is about is held for that request alone.
`src/field/createCompositeController.test.ts` covers it.

`src/date/segments.ts` holds no listeners or timers: `segmentReducer` is
pure, and forms-dom holds the `SegmentEntry` and releases its own listeners.
`calendarReducer`, `rangePickReducer` and `popupReducer` are pure too: the
calendars and pickers in `forms` hold their states, and the pointer capture
a drag takes.

`src/choice/sourceController.ts` holds a source's `SourceState` with what
the reducer must not touch: the debounce timer (on the `Schedule` it is
handed) and the request in flight with its abort. Every new query, filter
change, `close` and `destroy` releases both, and an answer whose request
number is no longer the one in flight is ignored. `src/choice/optionCache.ts`
batches `resolve` calls in a microtask and holds no timers; a batch is
never aborted, since several inputs may share it. `childrenLoadReducer` is
pure: the tree input holds each node's load.

`src/lookup/codeResolver.ts` holds a lookup's `CodeResolution` with the
request in flight, its abort and the promise its caller waits on, and the
source's answers remembered by filters and code. A newer `resolve`, `reset`,
a filters change and `destroy` abort the request and settle that promise
with `null`; an answer whose request number is no longer the one in flight
is ignored. It keeps no timers: an answer's age is read from its clock.

`pickerReducer` is pure: the lookup's dialog holds its `PickerState`.
`src/lookup/pickerLoader.ts` holds a picker's `PickerLoad` with the
debounce timer (on the `Schedule` it is handed) and the request in flight
with its abort; every new query, `close` and `destroy` release both, and
an answer whose request number is no longer the one in flight is ignored.

`src/warnings/warningStore.ts` holds each registered field's
`WarningCheck` with what the reducer must not touch: the run in flight
with its abort, and the waiters `check()` resolves when the run ends. A
newer run, `clear`, removing the field and `destroy` abort it and release
the waiters; an answer whose attempt is no longer the one running is
ignored. It keeps no timers, and a rule that throws or rejects is handed
to `onError` and counts as no warning.

The date tests take their zone and "now" as arguments, so they run the same
in any process zone; run them also west of UTC and in a zone with daylight
saving. On Windows set the zone with PowerShell
(`$env:TZ = 'America/Los_Angeles'`), which Git Bash's `TZ=` does not pass
to Node. Expected text comes from `Intl` at run time, not from literals,
because engines differ (Node writes U+202F before AM/PM in `formatToParts`).

## Commands

```bash
pnpm --filter @gridkitjs/forms-core test        # Vitest
pnpm --filter @gridkitjs/forms-core typecheck
pnpm --filter @gridkitjs/forms-core lint
pnpm --filter @gridkitjs/forms-core build       # tsup, only for publishing
```

## Tests

Vitest, next to the code as `*.test.ts`. Every transition of a reducer and
every event order has a test here, where no DOM is needed.

## Docs

`packages/forms-core/docs/`. Its overview's "Exports" table names every
export of `@gridkitjs/forms-core` with the page that documents it. The
website does not show the forms packages yet. The writing rules are in
[.claude/rules/docs.md](../../.claude/rules/docs.md).

## Releasing

Published, so a change to what it ships needs a changeset; tests,
docs and README edits do not. See
[.claude/rules/versioning.md](../../.claude/rules/versioning.md).
