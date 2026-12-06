---
"@gridkitjs/forms-dom": minor
---

First release of `@gridkitjs/forms-dom`, the browser behaviours a forms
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
