# @gridkitjs/forms-lookup

## 0.1.3

### Patch Changes

- Updated dependencies [42c1007]
- Updated dependencies [5bf5ca6]
  - @gridkitjs/react@0.24.0

## 0.1.2

### Patch Changes

- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
  - @gridkitjs/react@0.23.0
  - @gridkitjs/forms-core@0.1.1

## 0.1.1

### Patch Changes

- Updated dependencies [af55bad]
- Updated dependencies [3cc43e7]
- Updated dependencies [af55bad]
- Updated dependencies [af55bad]
- Updated dependencies [3cc43e7]
- Updated dependencies [af55bad]
- Updated dependencies [af55bad]
- Updated dependencies [3cc43e7]
- Updated dependencies [3cc43e7]
  - @gridkitjs/react@0.22.0
  - @gridkitjs/forms@0.2.0
  - @gridkitjs/forms-dom@0.2.0

## 0.1.0

### Minor Changes

- 47c8e47: First release of `@gridkitjs/forms-lookup`, the lookup input of GridKit
  forms: `Lookup`, the field a user types a record's code into (a customer,
  an article, an account) to get the record, its key as the value and its
  name and other fields shown beside the code. It is built on
  `@gridkitjs/forms`, whose `Field`, `Form`, messages and `forms.css` it
  shares, and draws its grids with `@gridkitjs/react`; both are peer
  dependencies.

  - Codes: an exact code becomes the record on Enter, Tab or leaving the
    field; a partial one, or one several records share, keeps its text with a
    message and blocks a submit. Answered from what is loaded when it can be,
    otherwise from the source's `matchCode`.
  - Suggestions in columns as the code is typed, from `options` or the same
    async `source` contract as `Select`, and read-only `descriptions` of the
    chosen record beside the code. `multiple` holds several records as chips.
  - `picker`: F4 or the search button opens a dialog with search fields and
    a `DataGrid` of the records, in the browser (`rows`) or a page at a time
    from a server (`load`), whose row selection chooses one record or several.
  - `dropdown="grid"` shows the suggestions as a compact grid under the box.
  - `filters` from other fields, checked again when they change;
    `recentKey` for recently chosen records; `onCreate` for "Create new" and
    `onOpenRecord` or `recordHref` to open the chosen record.

  The types an app writes against are re-exported, so an app imports a lookup
  from this package alone.

- 8dedcf0: A lookup's picker grid and dropdown grid follow the lookup's colour scheme.
  Inside a `.gridkit-dark` wrapper on a light page (or `.gridkit-light` on a
  dark one), the dialog and the dropdown took the wrapper's scheme but the
  grid inside, its header, rows and column menus, kept the page's. Each grid
  now sits in a new `.gridkit-forms-lookup-grid-frame`, which carries the
  grid's `.gridkit-light` or `.gridkit-dark` for the lookup's scheme, and the
  grid's menus copy it from there.

### Patch Changes

- Updated dependencies [734f5a7]
- Updated dependencies [fa7e061]
- Updated dependencies [23c5489]
- Updated dependencies [d557a67]
- Updated dependencies [d557a67]
- Updated dependencies [5098846]
- Updated dependencies [48aa55a]
- Updated dependencies [c949161]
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
- Updated dependencies [0429fe8]
- Updated dependencies [23395f6]
- Updated dependencies [0429fe8]
- Updated dependencies [6c1d644]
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
- Updated dependencies [c949161]
- Updated dependencies [74c3d98]
- Updated dependencies [f179192]
- Updated dependencies [c949161]
- Updated dependencies [5098846]
- Updated dependencies [ce173b1]
- Updated dependencies [06fabd4]
- Updated dependencies [d20ccb1]
- Updated dependencies [66c5f18]
- Updated dependencies [0934df6]
- Updated dependencies [06fabd4]
- Updated dependencies [66c5f18]
- Updated dependencies [66c5f18]
- Updated dependencies [66c5f18]
- Updated dependencies [06fabd4]
- Updated dependencies [8dedcf0]
- Updated dependencies [734f5a7]
- Updated dependencies [23395f6]
- Updated dependencies [23395f6]
- Updated dependencies [fa7e061]
- Updated dependencies [0429fe8]
- Updated dependencies [ce173b1]
- Updated dependencies [d20ccb1]
- Updated dependencies [ce173b1]
- Updated dependencies [ce173b1]
- Updated dependencies [e8fcdba]
- Updated dependencies [86602bd]
- Updated dependencies [86602bd]
- Updated dependencies [e8fcdba]
- Updated dependencies [ce173b1]
- Updated dependencies [c949161]
- Updated dependencies [23c5489]
- Updated dependencies [0429fe8]
- Updated dependencies [5098846]
- Updated dependencies [48aa55a]
- Updated dependencies [48aa55a]
- Updated dependencies [d557a67]
- Updated dependencies [21f6c09]
- Updated dependencies [ce173b1]
- Updated dependencies [ce173b1]
- Updated dependencies [6c1d644]
- Updated dependencies [ce173b1]
- Updated dependencies [ce173b1]
- Updated dependencies [ce173b1]
- Updated dependencies [ce173b1]
- Updated dependencies [ce173b1]
- Updated dependencies [ce173b1]
- Updated dependencies [ce173b1]
  - @gridkitjs/react@0.21.0
  - @gridkitjs/forms@0.1.0
  - @gridkitjs/forms-core@0.1.0
  - @gridkitjs/forms-dom@0.1.0
