---
"@gridkitjs/forms-core": minor
---

First release of `@gridkitjs/forms-core`, the logic behind GridKit's form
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
