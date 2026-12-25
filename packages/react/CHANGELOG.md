# @gridkitjs/react

## 0.24.0

### Minor Changes

- 42c1007: An export started from the toolbar, a menu or `runCommand` can be cancelled:
  `DataGridApi.cancelExport()` ends it at once and returns whether there was one,
  and so does aborting the `signal` in the grid's `export` option. Nothing is
  downloaded, a screen reader hears "Export cancelled" rather than "Export
  failed", nothing is logged, and the next export can start. `exportData` rejects
  with the signal's `reason` when the `signal` in its options aborts.
  `ExportAbortSignal` and `ExportProgress` are exported.

### Patch Changes

- 5bf5ca6: A grid whose `loading` turns on as its sort or page changes, as one under
  `dataMode: "server"` does, no longer replaces that change's announcement with
  "Loading…" before a screen reader can read it. "Loading…" now follows half a
  second later, and is left out when the load has ended by then.
- Updated dependencies [42c1007]
- Updated dependencies [42c1007]
- Updated dependencies [42c1007]
  - @gridkitjs/core@0.23.0
  - @gridkitjs/dom@0.10.2

## 0.23.0

### Minor Changes

- 23624f1: `ChoiceOption`, the type of a column's `options`, is exported from `@gridkitjs/core` and `@gridkitjs/react`, beside `FieldDefinition`, `FieldType`, `FieldFormat` and `FieldPath`, so typing a list of options for a column needs no import from `@gridkitjs/forms-core`. It is the same type under the same name.

  ```tsx
  import type { ChoiceOption } from "@gridkitjs/react";

  const priorities: readonly ChoiceOption[] = [
    { value: 1, label: "Low" },
    { value: 2, label: "High" },
  ];
  ```

- 23624f1: A resolved column calls what its header shows `header`, and
  `resolveColumnHeader(column)` returns it, so neither shares a name with a
  column definition's `label`, the plain text. `ResolvedColumn.label` and
  `resolveColumnLabel` still give the same values and are deprecated, kept
  through 1.x:

  ```ts
  // Before
  event.column.label; // the header's content, not the definition's label
  resolveColumnLabel(definition);

  // After
  event.column.header;
  resolveColumnHeader(definition);
  ```

  `event.column.column.label` is still the column definition's own `label`.

### Patch Changes

- 23624f1: Every member of `DataGridApi`, `PagerTemplateContext` and `DataGrid`'s props has a doc comment, so an editor's hover explains the state getters (`getColumnSizing`, `getColumnOrder`, `getColumnSort`, `getGroupBy`, `getGroupExpansion` and the selection getters), `clearSelection`, `selectAllRows`, the pager template's functions and `columns`. The comments on `DataGridApi` and `subscribe` name the `use*State` hooks rather than a source folder.
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
  - @gridkitjs/core@0.22.0
  - @gridkitjs/forms-core@0.1.1
  - @gridkitjs/dom@0.10.1

## 0.22.0

### Minor Changes

- af55bad: `DataGridApi` starts and ends a cell edit from code: `startCellEdit({ rowId, columnId })` opens the editor and moves focus into it, drawing and scrolling to a row a virtualized grid has not drawn, and returns `false` for a cell that is not editable or a row on another page; `commitCellEdit()` commits as Enter does and returns whether the edit closed; `cancelCellEdit()` closes it as Escape does; `getCellEdit()` returns the `CellEditState`.
- 3cc43e7: `DataGrid` draws an editor in the cell being edited, for columns marked `editable`: the column's `editTemplate`, or a built-in one, the `@gridkitjs/forms` input a field definition of the column draws (a `TextInput`; a `NumberInput`, currencies too, or a `PercentInput`, reading and writing in the grid's `locale` and the column's `format`; a `DateInput` or `DateTimeInput` with its calendar; a `Select` of the column's `options`; a `Checkbox` for booleans, which a flip changes without committing), or a `TextInput` for a column with a `valueParser` and no `options`. It is named by the column's `label` and fills the cell without changing its size. The date editors load on their own once a grid that can edit a date cell is drawn, so they stay out of the grid's bundle. A refused commit keeps the editor open and shows the message under it, tied to the input with `aria-describedby`; a value the input cannot read yet, such as a half-typed date, is refused rather than committed as blank. A commit reaches `onCellEditCommit`. The cell carries `is-editing`, and the editor the classes `gridkit-cell-editor` (`is-invalid` while refused), `gridkit-cell-editor-input` (on the forms input's root) and `gridkit-cell-editor-error`. `CellEditState`, `CellEditDraft`, `CellEditCommitEvent` and `EditTemplateContext` are exported.

  An edit starts from a focused editable cell with Enter or F2, by typing a character into a text, number, percent, currency, date or date-time column, which the input reads as a key press (a number editor refuses a letter, a currency moves to its cents on the decimal separator), with Backspace or Delete in those columns (empty), or by double-clicking it; a boolean or `options` column starts on Enter, F2 or a double-click alone. Enter on an editable cell now opens its editor rather than selecting; Space still selects, and on every other cell Enter selects as before. A double-click that starts an edit is not reported through `onRowDoubleClick`. While editing, Enter commits, Escape cancels, Tab and Shift+Tab commit and open the row's next or previous editable cell (leaving the grid past the row's end), and moving focus out of the cell commits; focus goes back to the cell after Enter and Escape. A key the editor handles itself stays its own: Enter on a closed select commits, while Enter and Escape in a select's list or a date's calendar pick and close it, and a popup the editor opens counts as inside it, so a click there keeps the edit. Every other key, a right-click and Shift+F10 inside the editor are the editor's. A refused commit is announced. Editable cells list `Enter F2` in `aria-keyshortcuts`.

  ```tsx
  const columns: ColumnDefinition<Task>[] = [
    { field: "title", editable: true },
    {
      field: "estimate",
      type: "number",
      editable: true,
      validate: (value) =>
        typeof value === "number" && value >= 0 ? null : "Enter 0 or more",
    },
  ];

  <DataGrid
    columns={columns}
    dataSource={tasks}
    getRowId={(task) => task.id}
    onCellEditCommit={({ rowId, field, value }) =>
      setTasks((current) =>
        current.map((task) =>
          task.id === rowId ? { ...task, [field]: value } : task,
        ),
      )
    }
  />;
  ```

- af55bad: In a `virtualized` grid, the row holding an open cell editor stays drawn while the grid scrolls away from it, so the editor keeps the text typed in it and the browser's focus. A key pressed in an editor scrolled out of view brings it back, and an edit that ends with focus in its editor (Enter, Escape, the `ref`) scrolls its cell back into view as focus returns to it.

  An edit the grid ends itself, because its cell can no longer be edited (its row left the page or the data, its column was hidden, `editable` turned false), gives the focus its editor held to the grid's focused cell, clamped into the rows and columns left, without scrolling to it: a row removed while the grid is scrolled away no longer pulls the grid back to where it was.

### Patch Changes

- af55bad: `GridFocusOptions` takes `keepsFocus(element)`: focus on an element inside a cell that it accepts stays there when `focusDrawnCell` draws a move to that cell, as focus on a control already did. `DataGrid` passes it for its cell editors, so an `editTemplate` that focuses a plain element with a `tabindex` (a `<div tabIndex={0}>` stepped through with the arrows) keeps focus when Tab or the ref opens it, where the grid used to take focus back to the cell and commit the edit.
- af55bad: `DataGridApi.subscribe` listeners hear every change to the cell edit, each character typed in an editor included, so a listener reading `getCellEdit()` sees the draft as it is typed. They were called only when a render changed the grid's state, view or focus, which typing does not.
- Updated dependencies [af55bad]
- Updated dependencies [af55bad]
- Updated dependencies [3cc43e7]
- Updated dependencies [3cc43e7]
- Updated dependencies [af55bad]
- Updated dependencies [3cc43e7]
  - @gridkitjs/core@0.21.1
  - @gridkitjs/dom@0.10.0
  - @gridkitjs/forms@0.2.0

## 0.21.0

### Minor Changes

- 734f5a7: The default `booleanTrue` and `booleanFalse` messages are "Yes" and "No",
  the words a forms `Checkbox` shows in display mode, so a `FieldDefinition`
  shared by a grid column and a `DefinedField` prints a boolean the same way in
  both. Before, a boolean cell read "true" or "false"; now it reads "Yes" or
  "No", and so do the filter menu's boolean value list, the excel filter's
  checklist, group headers, a boolean `min` or `max` in the footer, a group
  row or its summary row, and the text an export writes (`toCsv`, `toTsv`,
  `toHtmlTable`, print and copy). A spreadsheet export and `values: "raw"`
  still write real booleans.

  `formatAggregateValue` takes the messages as an optional fifth argument, as
  `formatCellValue` does, and reads a boolean result in their words; without
  them it still reads "true" or "false".

  To keep the old words, pass them as messages:

  ```tsx
  <DataGrid messages={{ booleanTrue: "true", booleanFalse: "false" }} />
  ```

- ce173b1: Breaking: the column chooser draws its search box, "Show all" and columns
  with forms inputs. The columns are one forms `ListBox`: one tab stop, the
  arrows, Home, End and type-ahead to move (passing over a column that cannot
  be hidden), Space to show or hide. Each column is a `role="option"` checked
  by `aria-checked`, not a checkbox. The search box is a forms `SearchInput`,
  and "Show all" a forms `Checkbox`, still `.gridkit-column-chooser-all` and
  still a checkbox.

  **Before:** `getByRole("checkbox", { name: "Price" })`,
  `input.gridkit-column-chooser-search`, `.gridkit-column-chooser-list li`,
  `.gridkit-column-chooser-option`.

  **After:** `getByRole("option", { name: "Price" })`,
  `div.gridkit-column-chooser-search` (the search box's root, the
  `<input>` inside it), `.gridkit-column-chooser-list .gridkit-forms-option`;
  `.gridkit-column-chooser-option` is gone.

  **To migrate,** find a column by its option role, the search box by its
  `searchbox` role, and style the list through the forms classes
  (`.gridkit-forms-option`, `.gridkit-forms-checkbox`).

- ce173b1: `@gridkitjs/react` now depends on `@gridkitjs/forms`, whose inputs draw the grid's search boxes, pickers and checklists; it installs with the grid. An app that draws forms of its own installs the version `@gridkitjs/react` depends on, so it keeps one copy.
- 6c1d644: Re-exports `FieldDefinition`, `FieldType` and `FieldFormat`, so a column
  and a form field can share one definition without another import.
- ce173b1: Breaking: the excel editor of the filter menu draws its search box, "Select
  all" and checklist with forms inputs. The checklist is a forms `ListBox`:
  one tab stop, the arrows, Home, End, PageUp, PageDown and type-ahead to
  move, Space or a click to check or uncheck, Enter to apply. Past a hundred
  values it draws only those in view. The search box is a forms
  `SearchInput`, with a clear button, and "Select all" a forms `Checkbox`,
  still `.gridkit-filter-menu-select-all` and still a checkbox. Roles, names
  and `aria-checked` are unchanged.

  **Before:** `.gridkit-filter-menu-checklist[role="listbox"]` held
  `.gridkit-filter-menu-option` items with `data-gridkit-checklist-item` and
  `data-gridkit-checklist-index`, each with a `.gridkit-filter-menu-option-check`;
  `.gridkit-filter-menu-search` was the `<input>`. Every value carried
  `aria-setsize` and `aria-posinset`.

  **After:** `.gridkit-filter-menu-checklist` is the list box's root, with the
  `listbox` inside it; each value is a `.gridkit-forms-option` with
  `data-gridkit-forms-row` and a `.gridkit-forms-option-check`, holding
  `.gridkit-filter-menu-option-label` and `.gridkit-filter-menu-option-count`.
  `.gridkit-filter-menu-search` is the search box's root `<div>`, the
  `<input>` inside it. `aria-setsize` and `aria-posinset` are on the values
  of a list past a hundred, the ones it draws a window of.

  **To migrate,** find the values by their `option` role in the `listbox`
  named "Values" and the search box by its `searchbox` role, and style the
  values through the forms classes
  (`.gridkit-filter-menu-checklist .gridkit-forms-option`).

- ce173b1: Breaking: And/Or between the filter menu's two conditions is a forms
  `ChoiceGroup`, still a radio group named "Combine conditions" with radios
  named "And" and "Or", one stop for Tab, the arrow keys moving between them.
  The `.gridkit-filter-menu-combinator-option` labels are gone.

  **Before:** `.gridkit-filter-menu-combinator` held two
  `label.gridkit-filter-menu-combinator-option`, each with a native radio.

  **After:** `.gridkit-filter-menu-combinator` is the group's root `<div>`
  (`role="radiogroup"`), its options `.gridkit-forms-choice-group-option`.
  Tests that find the radios by role and name are unchanged.

  **To migrate,** style the options through the forms classes
  (`.gridkit-filter-menu-combinator .gridkit-forms-choice-group-option`).

- ce173b1: Breaking: a filter menu condition's operator is a forms `Select`, a
  select-only combobox named "Operator" listing the same operators in the
  column type's words. Its list opens above the menu; Enter, Space or
  ArrowDown on it opens the list and Enter picks from it, where Enter on the
  native select applied the menu. Enter in a value box still applies.

  **Before:** `select.gridkit-filter-menu-operator`;
  `getByLabel("Operator").selectOption("gt")`, and Enter on it applied the
  menu.

  **After:** `.gridkit-filter-menu-operator` is the select's root `<div>`, the
  `combobox` button inside it; click it, then the option:
  `getByRole("combobox", { name: "Operator" }).click()`, then
  `getByRole("option", { name: "Greater than" }).click()`.

  **To migrate,** pick an operator by opening the combobox and choosing its
  option, read the chosen one from the combobox's text rather than its
  `value`, and style the box through the forms classes
  (`.gridkit-filter-menu .gridkit-forms-select`).

- ce173b1: Breaking: the filter menu's value boxes are forms inputs that read and show
  values as the grid's `locale` writes them: a `NumberInput` with the column's
  currency and digits ("12,5" in German; a percent box shows 25 for 0.25; no
  exponents), a `DateInput` or `DateTimeInput` in the locale's order (a
  date-and-time in the column's `format.timeZone`), a `TextInput`, and a
  `Select` for true or false and for Equals or Does not equal on a column with
  `options`, listing its labels. Text a box can't read keeps the menu open with
  the box's own message ("Complete the date"); a value left out still shows
  the message under the conditions. The date inputs load apart from the grid,
  the first time a date column's menu opens. An app's `Form` around the grid
  neither collects the boxes nor makes them read-only.

  **Before:** `.gridkit-filter-menu-value` was the `<input>` or `<select>`,
  marked `[aria-invalid="true"]`; a test filled it in a fixed format,
  `getByLabel("Value").fill("12.5")` or `fill("2026-03-01")`, and picked a
  boolean with `selectOption("true")`.

  **After:** `.gridkit-filter-menu-value` is the input's root `<div>`, an
  invalid box `.gridkit-forms-control.is-error` with `aria-invalid` on the
  control inside; type the value as a user in that locale would
  (`fill("12,5")` under `locale="de-DE"`), type a date into its segments
  (`3/1/2026`), and pick from a select by opening it and clicking the option.

  **To migrate,** find a box by its role and name (`spinbutton`, a `group` of
  date segments, or a `combobox` named "Value", "From" or "To"), type values
  in the grid's locale, and style the boxes through the forms classes
  (`.gridkit-filter-menu .gridkit-forms-control`).

- ce173b1: Breaking: the grid's own inputs take the text they draw themselves (a clear
  button's name, a list's status lines) from the forms messages, not from the
  grid's `messages`. Their names and placeholders are still grid messages.

  **Before:** every string the grid showed was a `GridMessages` key.

  **After:** the search boxes, the column chooser's list and the pager's
  page-size select are forms inputs, whose own text is `FormsMessages`.

  **To migrate,** an app that translates `messages` also passes the forms
  strings: wrap the grid in `<FormsProvider messages={...}>` from
  `@gridkitjs/forms`, installed at the version `@gridkitjs/react` depends on.

- ce173b1: Breaking: the pager's page size is a forms `Select`, a select-only combobox
  named "Rows per page" by the label after it, with the same sizes. The arrows,
  Enter and Space open its list; picking a size changes the page size as
  before.

  **Before:** a native `<select>` inside `label.gridkit-grid-pager-page-size`;
  `getByRole("combobox", { name: "Rows per page" }).selectOption("50")`.

  **After:** a combobox button in `div.gridkit-grid-pager-page-size`, named by
  `.gridkit-grid-pager-page-size-label`, which now has an `id`; click it, then
  the option: `getByRole("option", { name: "50" })`.

  **To migrate,** pick a size by opening the combobox and choosing its option,
  and style the box through the forms classes (`.gridkit-forms-select`,
  `.gridkit-forms-control`) rather than `.gridkit-grid-pager-page-size select`.

- ce173b1: Breaking: the toolbar's search box is a forms `SearchInput`, with a search
  icon and a clear button. Typing, Enter, Escape and the announcement work as
  before.

  **Before:** `input.gridkit-toolbar-search[data-gridkit-toolbar-item]`, with
  the item's `itemAttributes` on it.

  **After:** `div.gridkit-toolbar-search[data-gridkit-toolbar-item]` around the
  forms box; the `<input>` inside keeps the item's `itemAttributes`.

  **To migrate,** select the input by its role (`getByRole("searchbox", { name:
"Search" })`) or by its `itemAttributes`, and style the box through the forms
  classes (`.gridkit-forms-search-input`, `.gridkit-forms-control`) or the
  `--gridkit-forms-control-*` tokens.

### Patch Changes

- 21f6c09: A control a `cellTemplate` or `headerTemplate` draws now keeps its keys. Before, the grid took the arrows, Home, End, Space, Enter, Escape and Ctrl+A pressed in it, so a space typed into an input selected the row, and focusing the control with Tab or a click moved focus to its cell. Now a text field, a textarea or a select keeps every key; a button, a link or a checkbox keeps Space and Enter (activating it without selecting the row) while the arrow keys still move the grid's focus; and Escape in any such control returns focus to its cell without clearing the selection. A grid without controls in its cells behaves as before.
- Updated dependencies [dd9aed0]
- Updated dependencies [6655cb6]
- Updated dependencies [734f5a7]
- Updated dependencies [6c1d644]
- Updated dependencies [6c1d644]
- Updated dependencies [6c1d644]
- Updated dependencies [6c1d644]
- Updated dependencies [6655cb6]
- Updated dependencies [6655cb6]
- Updated dependencies [f179192]
- Updated dependencies [ce173b1]
- Updated dependencies [f179192]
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
- Updated dependencies [21f6c09]
  - @gridkitjs/core@0.21.0
  - @gridkitjs/dom@0.9.0
  - @gridkitjs/forms@0.1.0
  - @gridkitjs/forms-core@0.1.0

## 0.20.0

### Minor Changes

- c5d32e7: A grid with no rows to show now says so: under the header, one row spanning every column reads `messages.noMatchingRows` ("No rows match the current filter") while a filter or the toolbar's search is active, and `messages.noRows` ("No rows to show") otherwise. Before, the body was blank. The row (`tr.gridkit-grid-empty-row`, holding `td.gridkit-grid-empty-cell` and `div.gridkit-grid-empty-content`) is not counted in `aria-rowcount` and takes no focus. It is not drawn in a grid with no columns, or while `infiniteScroll.hasMore` is `true`.

  The new `emptyTemplate` prop replaces the message's content. It receives an `EmptyTemplateContext`, `{ filtered: boolean }`, exported from the package entry; a template returning `null` leaves the body blank.

  The built-in pager of a grid with no rows reads "Page 1 of 1" with every button unavailable, where it read "Page 0 of 0", and a page-size change there announces page 1 of 1. `getPageCount()`, `onPaginationChange` and `pager.template` still report a page count of `0`.

- a2ab69d: `DataMode`, the type of the `dataMode` prop (`"client" | "server"`), is exported from `@gridkitjs/react`, so typing a server grid needs no import from `@gridkitjs/core`.
- b292ac6: `DataGrid` takes `loading`: while it is `true`, a translucent overlay covers the body with `messages.loading` ("Loading…"), over the rows already drawn, which keep their places, so the grid does not jump when the new rows arrive. The header, toolbar and pager are not covered and stay usable; a click on the body selects nothing and fires no row event, and keyboard focus stays where it was. The grid element carries `aria-busy="true"`, and the message is announced once as loading starts. While loading, the empty message does not show. A grid that never sets `loading` renders as before.

  The new `loadingTemplate` prop replaces the overlay's message. It is separate from `infiniteScroll.loadingTemplate`, which still draws infinite scroll's own loading row.

  The overlay is `div.gridkit-grid-loading-overlay[role=row]`, `.is-empty` while there are no rows beneath it, holding `div.gridkit-grid-loading-overlay-content[role=gridcell]`, which carries `--gridkit-loading-width`. Like the empty row, it has no `aria-rowindex` and is not counted in `aria-rowcount`.

- a2ab69d: Under `dataMode: "server"`, the result of a toolbar search or a filter menu is announced once the server's rows arrive: at the first render after the change whose `dataSource` is a new array, while `loading` is off, with the count from `rowCount`. A filter menu announces the count alone there, the `searchResults` message ("12 rows found"), since the grid knows no total without the filter. Client grids announce as before, as soon as the rows are drawn.
- a2ab69d: `DataGrid` under `dataMode: "server"` counts the server's rows for assistive technology: the grid's `aria-rowcount` is `rowCount` plus the header (and the grand-total footer), and each row's `aria-rowindex` continues from the pages before it, so a screen reader on page 3 hears the row's place in the whole result. With `paginated`, the built-in pager counts its pages from `rowCount` too. A client grid's counts are unchanged.

  A server grid holds one page, and a few features cover only the rows it holds: the Excel-style filter checklist lists the values in those rows, select-all selects them (a selected row on another page keeps its id, and `getSelectedRows()` returns only the held ones), export scope `"all"` exports them, and `scrollToRow` does nothing for a row on another page.

- a2ab69d: A `paginated` `DataGrid` under `dataMode: "server"` without `rowCount` logs a `console.error`: without the total, the pager counts only the rows given, one page. Pass `rowCount={0}` until the first response arrives.

### Patch Changes

- Updated dependencies [bfca9ed]
- Updated dependencies [c5d32e7]
- Updated dependencies [b292ac6]
- Updated dependencies [bfca9ed]
  - @gridkitjs/core@0.20.0
  - @gridkitjs/dom@0.8.1

## 0.19.0

### Minor Changes

- abcf889: Breaking: the body's `rowgroup` role moves from its `<tbody>` to the element around
  the body's table, `div.gridkit-data-grid-body`, and the `<tbody>` becomes
  `role="presentation"`. That element scrolls under `height` and carries
  `tabindex="-1"`, and a focusable element inside a grid must have a role the
  grid allows. The grid still has three rowgroups, holding the same rows, so
  `getByRole("rowgroup")` finds what it did. A test or selector that reads
  the role from the `<tbody>` itself reads it from the `div` instead:

  ```ts
  // before
  grid.locator("tbody[role=rowgroup]");
  // after
  grid.locator(".gridkit-data-grid-body[role=rowgroup]");
  ```

- abcf889: `ResolvedGroupRow` has two new fields, `position` and `setSize`: a group's
  1-based place among the groups sharing its parent, and how many there are.
  `groupRows` sets them over the whole grouped result. Code that builds a
  `ResolvedGroupRow` by hand, such as a test fixture, needs to add them.

  `DataGrid` draws a group row's `aria-posinset` and `aria-setsize` from them.
  On a paginated grid they were counted over the current page only, so the
  first group on page 2 read as "1 of 1" where it was the second of two; they
  now count every group, whichever page is showing.

- abcf889: A data row in a grouped grid now says where it sits. `groupRows` gives each
  data row a `groupPosition` field, a new `RowGroupPosition` of `{ level,
position, setSize }`: its depth (`1` under a top-level group), its 1-based
  place among its group's rows, and how many rows the group holds. The field is
  absent from an ungrouped result, and `@gridkitjs/react` re-exports the type.
  No change is needed to existing code.

  `DataGrid` draws it as `aria-level`, `aria-posinset` and `aria-setsize` on
  each data row of a `treegrid`, as the WAI-ARIA treegrid pattern asks, so a
  screen reader can say how deep a row is and where it falls in its group. The
  set size is the whole group's, so a group split across pages by
  `paginationUnit: "row"` reads the same on every page. An ungrouped grid's
  rows are unchanged.

- c32ea0d: Breaking: the header, the rows and the footer scroll in one element,
  `.gridkit-data-grid-tables`, both up and down and sideways, with the header
  and footer stuck to its top and bottom. Before, `.gridkit-data-grid-body`
  scrolled the rows up and down under `height`, and
  `.gridkit-data-grid-viewport`, which `DataGridApi.element` returns, scrolled
  the tables sideways. No class, `data-gridkit-*` attribute or ARIA role moves,
  and `element` and `table` are the same elements, but code that reads or sets
  a scroll position, or listens for `scroll`, on the body or the viewport now
  addresses `.gridkit-data-grid-tables`:

  ```ts
  // before
  grid.querySelector(".gridkit-data-grid-body").scrollTop = 0;
  api.element.scrollLeft = 0;

  // after
  const tables = grid.querySelector(".gridkit-data-grid-tables");
  tables.scrollTop = 0;
  tables.scrollLeft = 0;
  ```

  `--gridkit-body-height`, which `height` sets, is set on
  `.gridkit-data-grid-tables` in place of `.gridkit-data-grid-body`; CSS that
  sets it itself sets it there.

  This fixes a grid wider than its container putting its column titles over the
  wrong columns. The rows scrolled sideways on their own, without the header and
  footer, on a horizontal wheel or trackpad over them, a swipe, or keyboard
  focus moving to a column out of view, and scrolling the grid sideways by its
  scrollbar cut the rows off at the container's width. Now the header, rows and
  footer stay in line however the scroll starts, in left-to-right and
  right-to-left pages, with or without `height`. Under `height` the vertical
  scrollbar stays at the grid's visible edge wherever it is scrolled sideways.

  What stays the same: `height` bounds the rows alone, as the scroll area grows
  by the header's and footer's measured heights (a server-rendered grid shows the
  rows that much shorter until it hydrates); the toolbar, group-by bar and pager
  stay where they are; keyboard focus and `scrollToRow` bring a row into view
  clear of the header and footer; and the browser's print of the page is
  unchanged. Under `resizeMode: "fit"` the columns fill the scroll area, so a
  vertical scrollbar no longer makes them overflow sideways by its width.

  `@gridkitjs/dom`: `observeElementHeight` reports an element's height as it
  changes. `measurePageSize(bodyTable, scrollElement?)` takes the element the
  rows scroll in and leaves out their block `scroll-margin`. `createGridFocus`
  scrolls a body cell that focus leaves partly in view the rest of the way
  (`block` and `inline` `"nearest"`). `createRowVirtualizer` works on a scroll
  element whose rows follow a header stuck to its top.

- f502536: Dragging a header shows where it can go when columns are pinned. A column
  only moves within its pin group, and the drop line, the drop, the keyboard
  move and its announcement now agree with that:

  - `ColumnDropContext` takes an optional `pinOf(columnId)`, the edge each
    column is pinned to. With it, `resolveColumnDropTarget` returns `null` over
    a header in another pin group, and only targets that would move the column
    within its own group.
  - While a header is dragged, the headers of the other pin groups carry
    `is-drag-blocked`, which the theme draws with a muted label and a
    `not-allowed` cursor. The gap at the end of a group is marked
    `is-drop-after` on its last header rather than `is-drop-before` on the next
    group's first.
  - Ctrl+Arrow on a header at its group's edge does
    nothing; it announced a move that never happened. A move within a group
    announces the column's position on screen.

- a39e9d6: A column's `alignment`, and an `AggregateSpec.alignment` in the footer or a
  group's summary row, follow the reading direction: `"left"` and `"right"`
  are the reading-start and reading-end sides, so under `dir="rtl"` text
  columns align right and number columns left. Cells now carry
  `text-align: start` or `end` in their inline style where they carried
  `left` or `right`; `"center"` is unchanged. Left-to-right pages are
  unaffected: they render exactly as before, though a test reading the
  computed `text-align` sees `start` or `end`.
- e4bb289: `DataGrid` pins columns. Its props take `defaultColumnPinning`, a controlled `columnPinning` and `onColumnPinningChange`, over each column definition's `pinned: "start" | "end"`. The ref gains `getColumnPinning()`, `pinColumn(columnId, pin)` and `setColumnPinning(pinning)`, and the new `useColumnPinningState(gridRef)` hook reads the state reactively outside the grid. Pinning or unpinning one column announces it in the grid's live region, with the new `columnPinned` and `columnUnpinned` messages. `ColumnPin`, `ColumnPinningState` and `ColumnPinningEvent` are exported from `@gridkitjs/react`.

  Every grid now draws its tables with separate borders, so a body row is half a pixel taller; see the theme's changelog.

- e4bb289: `DataGrid` marks pinned columns for the stylesheet to stick. Each header,
  body, footer and group summary cell of a column pinned to the start or end
  carries `is-pinned-start` or `is-pinned-end`, plus `is-pinned-edge` on the
  pinned column beside the scrolling ones, and `--gridkit-pin-offset` in its
  `style`: the summed widths of the columns pinned between it and its edge.
  While a column is pinned, `.gridkit-data-grid-tables` carries
  `--gridkit-pinned-start-width` and `--gridkit-pinned-end-width`, the width
  pinned to each edge. A grid with no pinned column renders as before.
- a39e9d6: `DataGrid` follows the writing direction of the page it is in, with no new
  prop. Inside `dir="rtl"`, the left and right arrows move focus the way they
  point in the body, the header, the group-by bar, the toolbar and menus
  (`ArrowLeft` moves to the next column), `Ctrl` and `Alt` with an arrow
  reorder and resize toward where the arrow points, dragging a column's resize
  handle outward grows it, a header dropped on another's right half lands
  before it, and menus and panels open aligned with their anchor's right edge,
  with submenus opening to the left. Menus and panels take the grid's
  direction as they open, through a `dir` attribute on the overlay, even when
  only an element around the grid sets `dir="rtl"`. The direction is read when
  a key is pressed, a drag starts or an overlay opens, so a page that switches
  direction is followed. Left-to-right pages are unaffected.

### Patch Changes

- f502536: `openContextMenu`, and Shift+F10 on a focused cell, open a cell's menu at
  the edge of the pinned columns when the cell is scrolled under them, as they
  already did for a cell scrolled out of view. The menu opened below a cell
  nobody could see.
- abcf889: `DataGrid` gives its two scroll containers, `.gridkit-data-grid-body` and
  `.gridkit-data-grid-viewport`, `tabindex="-1"`. In Chromium and Firefox,
  which make an element that scrolls focusable, a grid with a `height` had an
  extra Tab stop on its body between the header and the next control on the
  page, and in Firefox a grid wider than its container had another on the
  viewport before the header. Tab now reaches the grid once, on its roving
  cell, in every browser.
- Updated dependencies [e625820]
- Updated dependencies [42c8dc2]
- Updated dependencies [e4bb289]
- Updated dependencies [42c8dc2]
- Updated dependencies [42c8dc2]
- Updated dependencies [a39e9d6]
- Updated dependencies [a39e9d6]
- Updated dependencies [f502536]
- Updated dependencies [abcf889]
- Updated dependencies [abcf889]
- Updated dependencies [f502536]
- Updated dependencies [c32ea0d]
- Updated dependencies [f502536]
- Updated dependencies [e625820]
  - @gridkitjs/dom@0.8.0
  - @gridkitjs/core@0.19.0

## 0.18.0

### Minor Changes

- 5450e0c: Breaking: `CellSelectionState` is told apart by its `kind`, `{ kind: "none" }` or `{ kind: "cell", rowId, columnId }`, in place of `{ rowId, columnId }` or `null`. Every place that takes or gives one changes with it: `defaultCellSelection`, `cellSelection`, `setCellSelection`, `getCellSelection()`, the `selection` of `CellSelectEvent` and `CellSelectionChangeEvent`, `useSelectionState`'s `cellSelection` (`{ kind: "none" }` before the grid mounts), and `isSameCell`, `selectCell` and `toggleCellSelection` from `@gridkitjs/core`:

  ```tsx
  // Before
  <DataGrid defaultCellSelection={{ rowId: "7", columnId: "amount" }} />;
  api.setCellSelection(null);

  // After
  <DataGrid
    defaultCellSelection={{ kind: "cell", rowId: "7", columnId: "amount" }}
  />;
  api.setCellSelection({ kind: "none" });
  ```

  Reading the selection checks the `kind` first:

  ```ts
  // Before
  const cell = api.getCellSelection();
  if (cell !== null) {
    show(cell.rowId, cell.columnId);
  }

  // After
  const selection = api.getCellSelection();
  if (selection.kind === "cell") {
    show(selection.rowId, selection.columnId);
  }
  ```

  A later release may add a kind, such as a range of cells, so a `switch` over it needs a `default` branch. Passing the state to `resolveCell`, which still takes a `{ rowId, columnId }` address or `null`, needs the same check.

  `selectCell` and `toggleCellSelection` still take the cell to select as a `SelectedCellRef` (`{ rowId, columnId }`), and so does the controller's `selectCell`. Saved state keeps `version: 1`: a `cellSelection` saved without a `version`, as `null` or `{ rowId, columnId }`, restores as `{ kind: "none" }` or that cell.

- f4b7ff4: Breaking: the column-width callback is `onColumnSizingChange`, so every state slice reports through `on<Slice>Change`. It is the same callback under a new name: it still receives a `ColumnResizeEvent`, continuously with `phase: "move"` during a drag and once with `"end"`. Rename the prop on `DataGrid` and the option passed to `createGridController`:

  ```tsx
  // Before
  <DataGrid
    columnSizing={sizing}
    onColumnResize={(event) => setSizing(event.sizing)}
  />

  // After
  <DataGrid
    columnSizing={sizing}
    onColumnSizingChange={(event) => setSizing(event.sizing)}
  />
  ```

- f98c193: Breaking: `DataGridApi.focusCell` takes the cell as one `GridFocus`, and `getFocusedCell()` returns one, in place of a row and a column index where row `-1` meant the header. `GridFocus` is the header-or-body type from `@gridkitjs/core`, now re-exported by `@gridkitjs/react` too:

  ```ts
  // Before
  api.focusCell(2, 1);
  api.focusCell(-1, 0); // the header's first cell

  // After
  api.focusCell({ area: "body", rowIndex: 2, columnIndex: 1 });
  api.focusCell({ area: "header", columnIndex: 0 });
  ```

  `getFocusedCell()` tells the header apart by `area` rather than by a row of `-1`, and a header focus has no `rowIndex`:

  ```ts
  // Before
  const { rowIndex, columnIndex } = api.getFocusedCell();
  if (rowIndex === -1) {
    // the header
  }

  // After
  const focus = api.getFocusedCell();
  if (focus.area === "header") {
    // the header: { area: "header", columnIndex }
  } else {
    // a body cell: { area: "body", rowIndex, columnIndex }
  }
  ```

  Either index is still held inside the grid, and `getFocusedCell()` still returns the same object until the focus moves.

- f7250e8: Breaking: every class name the grid renders starts with `gridkit-`, so the theme's rules can no longer match a host page's own elements and a host's rules no longer reach into the grid. The rest of each name is unchanged (`grid-row` is `gridkit-grid-row`, `header-cell` is `gridkit-header-cell`, `borders-all` is `gridkit-borders-all`), and the `is-*` state classes keep their names. Names that already started with `gridkit-` are unchanged too. Custom CSS and test selectors that name a grid class add the prefix:

  ```css
  /* Before */
  .grid-row.is-overdue {
    color: red;
  }

  /* After */
  .gridkit-grid-row.is-overdue {
    color: red;
  }
  ```

  ```ts
  // Before
  page.locator(".header-cell.is-selected");

  // After
  page.locator(".gridkit-header-cell.is-selected");
  ```

  The print document and the HTML table `@gridkitjs/core` writes for copy and print follow the same rule: `export-group`, `export-group-summary`, `print-title`, `print-subtitle` and `print-timestamp` are `gridkit-export-group`, `gridkit-export-group-summary`, `gridkit-print-title`, `gridkit-print-subtitle` and `gridkit-print-timestamp`, and `printStyles` from `@gridkitjs/dom` targets them.

- f4b7ff4: `@gridkitjs/react` exports every core type its props, column definitions, callbacks and `DataGridApi` methods name, so a React app types a grid without importing from `@gridkitjs/core`. Added: `AggregateFn`, `AggregateResults`, `AggregateSpec`, `AggregateState`, `BuiltInAggregate`, `ColumnAlignment`, `ColumnFilterMenuOptions`, `ColumnOrderEvent`, `ColumnOrderState`, `ColumnSortEntry`, `ColumnSortEvent`, `ColumnSortState`, `ColumnType`, `ColumnWrapConfig`, `DisplayRow`, `ExportScalar`, `FieldPath`, `FooterTemplateContext`, `FormatLocale`, `GridFilterMenuOptions`, `GroupAggregateDisplay`, `GroupByEntry`, `GroupByEvent`, `GroupByState`, `GroupExpansionEvent`, `GroupExpansionState`, `PaginationChangeEvent`, `PaginationState`, `ResolvedGroupRow`, `ResolvedGroupSummaryRow` and `SortDirection`.

  ```ts
  // Before
  import type { ColumnSortState, PaginationState } from "@gridkitjs/core";

  // After
  import type { ColumnSortState, PaginationState } from "@gridkitjs/react";
  ```

  The import from `@gridkitjs/core` still works.

### Patch Changes

- f4b7ff4: The packages declare `"sideEffects": false`, so a bundler drops the modules an app imports nothing from. None of them does work at import.
- Updated dependencies [5450e0c]
- Updated dependencies [f4b7ff4]
- Updated dependencies [6302ace]
- Updated dependencies [e4196d1]
- Updated dependencies [f7250e8]
- Updated dependencies [f4b7ff4]
- Updated dependencies [5450e0c]
- Updated dependencies [9499370]
- Updated dependencies [f4b7ff4]
  - @gridkitjs/core@0.18.0
  - @gridkitjs/dom@0.7.0

## 0.17.1

### Patch Changes

- e09082a: Turning `virtualized` on keeps the focused cell and the scroll position in a
  body whose row heights differ from `estimatedRowHeight`. The first window was
  placed by the estimate, so far down a body of tall or mixed rows it could miss
  the rows on screen, drop the browser's focus and jump the scroll.
- Updated dependencies [dec6ab8]
- Updated dependencies [e09082a]
  - @gridkitjs/dom@0.6.0

## 0.17.0

### Minor Changes

- 098d4f3: **Breaking:** `DataGrid`'s props and handle take core's new shapes. Filter
  entries in `filter`, `defaultFilter` and `onFilterChange` carry `kind`;
  `defaultGroupExpansion`, `groupExpansion` and the `expansion` in
  `onGroupExpansionChange`'s event are `{ mode: "allExpanded" | "allCollapsed";
except: string[] }` instead of a list of collapsed group ids. A grid written
  against 0.16 changes those literals and readers; see the `@gridkitjs/core`
  0.17.0 notes for the before/after of each. `focusCell(rowIndex, columnIndex)`
  and `getFocusedCell()` keep their shape (the header is row `-1`).

### Patch Changes

- 53d54fd: Of two copies close together, only the latest is announced. A slow first copy used to finish after the second and announce what it had copied, as if that were on the clipboard.
- 53d54fd: A column or group-by chip drag resolves its drop targets, and drops, against the column order and grouping of the latest render. A controlled `columnOrder` that changed mid-drag used to have the drop land by the order the drag began with.
- d631aba: Reads `@gridkitjs/dom`'s drag reorder state by its `kind`. Column and
  group-by drags behave as before.
- 53d54fd: An export chosen while another is still being written no longer runs its writer. It was dropped unsaved before, but only after building its file.
- 0784333: The filter menu's editors read `@gridkitjs/core`'s `FilterEditorDraft` by its `kind`: the excel editor's checklist holds a `ValuesDraft`, and the simple editor builds a `ConditionsDraft` directly. Nothing a user sees changes; "Back to values" still brings the checklist back as it was left.
- 77b851d: `DataGridApi.focusCell(rowIndex, columnIndex)` and `getFocusedCell()` keep their signatures on top of the header-or-body `GridFocus` from `@gridkitjs/core`, and their docs now say what was only implied: a negative `rowIndex` passed to `focusCell` moves the tab stop to the header's cell at `columnIndex`, and `getFocusedCell()` reports the header as row `-1`.
- f0a8a8a: `InfiniteScrollConfig.onLoadMore`'s doc comment lists every event that lets
  it be called again: `isLoadingMore` going back to `false`, `hasMore`
  changing, the sentinel leaving range and coming back, or appended rows moving
  the sentinel before `isLoadingMore` read `true`.
- 9c1c06b: `DataGrid` reads group expansion as the mode with exceptions `@gridkitjs/core`
  now stores. A change to every group at once (`expandAllGroups`,
  `collapseAllGroups`, `setGroupExpansion`) is announced by the mode the groups
  follow afterwards, and `useGroupByState` reads `groupExpansion` as
  `ALL_EXPANDED` before the grid mounts.
- 53d54fd: Focus inside a toolbar dropdown's submenu whose entry leaves the menu goes back to the menu it opened from, rather than to the page's body.
- 53d54fd: Turning `virtualized` on keeps the browser's focus on a focused cell near the scroll position, and a `scrollToRow` in the same commit scrolls to its row. Before, every body row unmounted for a pass, or every row outside the window last drawn while virtualized, taking the focus to the page, and a `scrollToRow` from a parent's layout effect in that commit did nothing.
- Updated dependencies [0467527]
- Updated dependencies [f0a8a8a]
- Updated dependencies [d631aba]
- Updated dependencies [53d54fd]
- Updated dependencies [0784333]
- Updated dependencies [a2bfcd7]
- Updated dependencies [77b851d]
- Updated dependencies [77b851d]
- Updated dependencies [9c1c06b]
- Updated dependencies [0467527]
- Updated dependencies [0467527]
- Updated dependencies [0467527]
- Updated dependencies [0467527]
  - @gridkitjs/dom@0.5.0
  - @gridkitjs/core@0.17.0

## 0.16.0

### Minor Changes

- 35d135c: The context menu and the grid's panels (the column chooser and a column's
  filter menu) are now open one at a time, through the ref as well as in the
  grid. Before, `openColumnChooser()` or `openFilterMenu(columnId)` called while
  a context menu was open left both open; now the panel closes the menu, which
  reports `onContextMenuOpenChange({ open: false, target })`. Likewise
  `openContextMenu(target)` closes a panel open.

### Patch Changes

- 35d135c: A context menu open when `contextMenu` is turned off, or when the grid
  unmounts, now closes and reports `onContextMenuOpenChange({ open: false })`.
  Before, turning the option off left the menu up, and unmounting closed it
  without a word.
- c5ff365: A header click after a column drag cancelled with Escape is no longer
  swallowed. When the button was released away from the header, the next click
  on any header, including one that cannot be dragged, used to be taken for the
  end of the cancelled drag and did nothing.
- 04748e4: An export whose download the browser refuses is logged and announced as "Export failed", as a failing writer already was. It used to end in an unhandled promise rejection, or an exception thrown out of the menu item or `runCommand`, with nothing said to the user.
- 04748e4: An export dropped because another is still being written is no longer reported to `onCommand`, and `runCommand` returns `false` for it. Choosing a slow export twice used to report two exports while saving one file.
- 0e66a82: A filter applied from a filter menu, or a search typed in the toolbar's search box, that a controlled `filter` doesn't take is no longer announced later. Before, the "2 of 3 rows" or "2 rows found" announcement waited, and was read out at whatever render next showed that filter or search, such as the app taking it a while after.
- 0e66a82: OK in a filter menu that changes nothing leaves the column's filter as it is, and `onFilterChange` hears nothing. Before, the excel editor removed a filter set in code (conditions, or a custom filter) once a value had been unchecked and checked again, or "Select all" pressed twice; and the simple editor rewrote the column's own conditions on an untouched OK: two top-level conditions came back as one group, and a date set as a string as a `Date`. A value typed into the simple editor and taken out again now closes the menu on OK, as an untouched one does, rather than marking the box invalid.
- 35d135c: `closeFilterMenu` called right after `openFilterMenu`, before the grid has
  redrawn, closes the menu just opened rather than leaving it open.
- 0e66a82: An open filter menu now shows its column's filter when it is set in code while the menu is open, through `setFilter` or a controlled `filter`, as it would on opening the menu again. Before, it kept what was typed or checked, and OK wrote that over the new filter. A change to another column's filter leaves what was typed in the simple editor.
- c5ff365: `DataGrid` ends a column drag or resize when the grid unmounts, or when the
  column being dragged is hidden mid-gesture. Either used to leave the gesture
  listening for Escape: a hidden column's drag kept the group-by bar open and
  its ghost came back with the column, and the first Escape afterwards cancelled
  the dead gesture instead of clearing the selection. A resize cut short this
  way now puts the column back to its starting width, as Escape does.
- 7007a80: A virtualized `DataGrid` no longer scrolls back and pulls focus into a row a
  keyboard move asked for when focus has left the grid, or the body was
  scrolled or pressed, before that row mounted.
- 04748e4: A print from the toolbar, a menu or `runCommand` that fails is announced as "Print failed" (`messages.printFailed`), as a failed export or copy already was. It used to be logged only.
- 04748e4: The `use*State` hooks follow a grid that mounts after them. A hook called in the component that renders `DataGrid` only once its data has arrived used to stay on its fallback value for good; it now subscribes from the render that mounts the grid, and moves to a new grid when the ref's grid is swapped.
- 35d135c: A toolbar dropdown's submenu open while its entry leaves the menu, as one
  whose items all hide when the grid's state changes, stays closed when the
  entry comes back, rather than opening again by itself.
- 35d135c: A toolbar dropdown closed with Escape, or by an item that changed
  nothing, no longer pulls focus into the toolbar on a later redraw of the grid.
  A "More" menu open while the toolbar widens and takes its button away hands
  focus to the toolbar rather than dropping it to the page.
- Updated dependencies [071c1b7]
- Updated dependencies [04748e4]
- Updated dependencies [c5ff365]
- Updated dependencies [0e66a82]
- Updated dependencies [c5ff365]
- Updated dependencies [c5ff365]
- Updated dependencies [7007a80]
- Updated dependencies [7007a80]
- Updated dependencies [7007a80]
- Updated dependencies [35d135c]
- Updated dependencies [7007a80]
- Updated dependencies [7007a80]
- Updated dependencies [04748e4]
- Updated dependencies [071c1b7]
- Updated dependencies [071c1b7]
  - @gridkitjs/core@0.16.0
  - @gridkitjs/dom@0.4.0

## 0.15.0

### Minor Changes

- 8ac72f8: `DataGrid` takes a `paginationUnit` prop that sets what `pageSize` counts
  once the rows are grouped. `"group"`, the default, keeps pages of whole
  top-level groups. `"row"` counts data rows and collapsed group headers, so a
  page of 25 draws 25 rows however large the groups are, and a page that
  continues a group starts with that group's header again. The pager's page
  count follows it. `PaginationUnit` is exported from `@gridkitjs/react`.
- 2de78a3: The `toolbar` prop takes `itemAttributes`, which puts an `id` and `data-*`
  attributes of your own on toolbar items' elements, keyed by the item: a
  command id, `"search"`, `"export"`, or an inline item's, submenu's or custom
  entry's id. They go on the button, the dropdown's button, the search box's
  input or the custom entry's wrapper, under the toolbar's own attributes.
  `ToolbarItemAttributes` is exported from `@gridkitjs/react`.

### Patch Changes

- Updated dependencies [8ac72f8]
- Updated dependencies [9d549d2]
- Updated dependencies [2de78a3]
- Updated dependencies [479e045]
  - @gridkitjs/core@0.15.0
  - @gridkitjs/dom@0.3.3

## 0.14.0

### Minor Changes

- 2980dcf: Secondary text now meets WCAG AA contrast (4.5:1) on group rows. The light `--gridkit-fg-muted-light` default is darker, `oklch(0.5 0.015 250)` where it was `oklch(0.55 0.015 250)`, so a group row's `(n)` count and inline subtotals, which sat at about 4.4:1 on `--gridkit-surface-muted` and 4.1:1 on hover, now read at 5.5:1 and 5:1. Every other use of `--gridkit-fg-muted` in light mode is slightly darker too. The dark palette already met AA and is unchanged. A grid that overrides `--gridkit-fg-muted` or its `-light` value keeps its own colour.

  `datasetIndex` is each row's position in the whole result as shown, as documented. A data row's `datasetIndex` used to stay at its index in `dataSource` through filtering, sorting and grouping, so in a grouped grid a group's first data row could share an `aria-rowindex` with the group row above it, and in a sorted or filtered grid `aria-rowindex` skipped about or ran past `aria-rowcount`. `filterRows`, `sortRows`, `groupRows` and `withGroupAggregates` now renumber `datasetIndex` alongside `rowIndex`, so every row, group row and summary row has its own `aria-rowindex`, in order, on every page and under virtualization. A `cellTemplate` that reads `datasetIndex` as a running row number now counts 1, 2, 3 down the grid however it is sorted; to reach a row's index in `dataSource`, look the row up by its id instead.

  `DataGrid`'s grand-total footer row, drawn while `aggregates` is set, has an `aria-rowindex` of its own, after the last body row, and is counted in the grid's `aria-rowcount`, which is one higher than before for a grid with aggregates. It had neither, so a screen reader could not place it among the rows.

  The built-in pager keeps keyboard focus at either end. Pressing Next until the last page used to disable the focused button and drop focus to the page; now First, Previous, Next and Last are disabled with `aria-disabled="true"` instead of the `disabled` attribute, so the button stays focused and announced as unavailable, and pressing it again does nothing. The theme styles `.grid-pager-button[aria-disabled="true"]`, fading the chevron but not the focus ring. **Breaking:** CSS or tests of your own that look for the buttons' `disabled` attribute no longer match; CSS that targets `.grid-pager-button:disabled` should target `.grid-pager-button[aria-disabled="true"]`:

  ```css
  /* Before */
  .grid-pager-button:disabled {
    opacity: 0.3;
  }
  /* After */
  .grid-pager-button[aria-disabled="true"] {
    opacity: 0.3;
  }
  ```

### Patch Changes

- Updated dependencies [2980dcf]
  - @gridkitjs/core@0.14.1
  - @gridkitjs/dom@0.3.2

## 0.13.0

### Minor Changes

- 6a4c6c2: The built-in pager is redrawn as one connected bar, `« ‹ pages › »`, that no longer shifts as the user pages through it, followed by the page-size `<select>` with its label to its right.

  - New First and Last buttons, named by the new `firstPage` and `lastPage` messages.
  - Previous and Next show chevron icons instead of their text; `previousPage` and `nextPage` are now their accessible names and tooltips. A test that found them by text, such as `locator(".grid-pager-button", { hasText: "Next" })`, should find them by role: `getByRole("button", { name: "Next" })`.
  - The arrows and pages sit inside a new `.grid-pager-bar`. Arrow buttons carry `grid-pager-nav` plus `grid-pager-first`, `grid-pager-previous`, `grid-pager-next` or `grid-pager-last`; page-number buttons carry `grid-pager-page`. All of them keep `grid-pager-button`.
  - The compact status is wrapped in `.grid-pager-status-slot` beside a hidden `.grid-pager-status-sizer` holding its widest text, so it keeps one width; `.grid-pager-status` still holds the visible text.
  - The page-size label text follows the `<select>` inside `.grid-pager-page-size`, in a `.grid-pager-page-size-label` span, where it came before it.

- 6a4c6c2: `DataGrid`'s header, body and footer `<table>` elements are now `role="presentation"`, and their `<thead>`, `<tbody>` and `<tfoot>` carry `role="rowgroup"`, so every row and cell belongs to the `grid` or `treegrid` element instead of to a native table. A grouped grid's group rows keep `aria-level`, `aria-expanded`, `aria-posinset` and `aria-setsize`, which are now valid there; screen readers stop announcing a table inside the grid, and the axe `aria-required-children` and `aria-conditional-attr` violations are gone. Class names and keyboard behaviour are unchanged.

  A test that found the grid's markup by the `table` role no longer matches. Query the grid instead, or a class name:

  ```ts
  // Before
  page.getByRole("table");
  // After
  page.getByRole("grid"); // or "treegrid" while grouped
  page.locator(".gridkit-data-grid-header"); // one table, by class
  ```

### Patch Changes

- 2ac1c45: `DataGrid` formats the counts in its default messages with its `locale` prop.
- 6a4c6c2: `DataGrid` now renders on the server: a Next.js App Router page that prerenders a grid no longer fails with "Missing getServerSnapshot", and the grid hydrates on the client without a mismatch, so it no longer needs a client-only wrapper. The `use*State` hooks such as `usePaginationState` render their pre-mount values on the server too.
- Updated dependencies [2ac1c45]
- Updated dependencies [6a4c6c2]
- Updated dependencies [6a4c6c2]
  - @gridkitjs/core@0.14.0
  - @gridkitjs/dom@0.3.1

## 0.12.0

### Minor Changes

- 1026158: Applying a column's filter menu is announced: once the grid has drawn the rows
  the filter keeps, the live region reads how many of all the rows they are —
  "2 of 3 rows", the `filterResults` message. A controlled `filter` that doesn't
  take the change announces nothing.
- 610d28a: `filterMenu.ui: "excel"` — the grid's or a column's — now opens the excel
  editor in place of the simple one: a search box, a tri-state "Select all"
  checkbox and a checklist of the column's values, in its sort order and
  labelled as its cells print, with "(Blanks)" last and, under
  `filterMenu.showCounts`, how many rows hold each. The values cascade from the
  other columns' filters. The search narrows the list and "Select all" acts on
  what it shows; past `filterMenu.valueLimit` values (10,000 by default) the
  list waits for a search, then lists the first matches and how many more there
  are. The list is windowed, one `listbox` stop for Tab, moved through with the
  arrow keys, Home, End, PageUp and PageDown, Space checking a value.

  OK, or Enter anywhere but on a button, applies the checked values: every value
  checked removes the column's filter, anything less sets one `in` entry, OR-ed
  with `isEmpty` while "(Blanks)" stays checked. Conditions or a custom filter
  open with every value checked under a note, and stay until a value is changed
  and applied. Reopening a column's menu reuses the values it counted until the
  rows, the columns or another column's filter change.

- 1026158: A filterable header shows a filter button beside its sort toggle, which opens
  the column's filter menu and closes it pressed again, and
  `Alt+Shift+ArrowDown` on a focused header opens it too, listed in the
  header's `aria-keyshortcuts`. While the column is filtered the button carries
  `is-filtered` and the header `aria-description="Filtered"` (the
  `columnFiltered` message), whatever set the filter. A column without a filter
  menu shows neither, however it is filtered.

  `Alt+Shift+ArrowDown` on a groupable header no longer groups it: grouping
  takes `Alt+ArrowDown` alone, as its `aria-keyshortcuts` always said.

- 098fd6e: `excelFilter` is exported from `@gridkitjs/react`, so the Excel-style filter
  popup turns on with `<DataGrid {...excelFilter} />`. A prop written after the
  spread overrides it, e.g. `filterMenu={{ ui: "simple" }}`.
- 1026158: `DataGridApi` gains `openFilterMenu(columnId)`, which opens a shown column's
  filter menu below its header and returns whether it did — `false` for a
  column with no filter menu — and `closeFilterMenu()`, which closes it and
  leaves the column chooser open.
- 1026158: A column with a filter menu — every column under `filterableColumns`, or one
  whose own `filterable` is `true` — opens it from "Filter…" in its header's
  context menu: a dialog below the header, named after its column ("Name
  filter"), with the column's sort entries while it sorts, then "Clear filter",
  Cancel and OK. Tab stays inside it; Escape or a click outside closes it,
  giving focus back to the header. Its sort entries and "Clear filter" run the
  `sort.*` and `filter.clear` commands, so `onCommand` hears them with the
  source `"filterMenu"`.
- 1026158: The column filter menu has an editor: one condition — an operator and a value
  — and an optional second, joined by And or Or. The operators are the column
  type's, or its own `filterMenu.operators`, and the value box suits the type: a
  number box, a date picker on a `"date"` column, a date-and-time picker on a
  `"dateTime"` or `"time"` one, a true/false choice on a `"boolean"` one, text
  otherwise. OK, or Enter, applies the conditions in place of the column's
  filter; reopened, the menu shows them, however they were set. A value missing
  or not reading keeps the menu open, its box marked `aria-invalid` and
  focused; a filter the editor can't show reads "Custom filter" until
  conditions replace it.

  Focus now starts on the first condition's value box rather than the menu's
  first button.

- 610d28a: The excel filter editor has an operator submenu: a "Text filters" button —
  "Number filters", "Date filters" or "Boolean filters", by the column's type —
  above its search box opens a menu of the conditions the column offers,
  beside the filter menu. Choosing one shows the simple editor's conditions in
  place of the checklist, the first at the operator chosen, under a "Back to
  values" button that brings the checklist back as it was left; OK there
  applies the conditions in place of the column's checked values. While the
  column is filtered by conditions, the button is ticked and the operators in
  use are checked in its menu; choosing one opens the conditions as applied.
  The button follows the menu button pattern (Enter, Space or ArrowDown opens
  the menu on its first item, ArrowUp on its last), and Escape or Tab in the
  menu closes it alone. A column whose `filterMenu.operators` is empty offers
  no menu.

  Switching `filterMenu.ui` at runtime keeps every filter: conditions show in
  the simple editor or through this menu, checked values in the excel editor.

- ebac1dd: The grid copies to the clipboard, as tab-separated text and an HTML table, so
  a paste into a spreadsheet keeps the columns. With `contextMenu` on, the cell
  menu now starts with Copy cell, Copy row and Copy selection. Ctrl+C (Cmd+C on
  a Mac) in the grid copies the selection, else the focused cell — but not in a
  text field inside a cell or while text is highlighted on the page, which stay
  the browser's. `runCommand("copy.selection")` copies from code. A screen reader
  hears what was copied ("3 rows copied") or "Copy failed".
- 812d0b6: The grid exports. The toolbar's `"export"` entry draws an Export dropdown, and
  the export commands — `export.csv`, `export.json`, `exportSelection.csv` and
  the rest — download their file from the toolbar, a context menu or
  `runCommand`; none is shown by default, so list them where you want them:

  ```tsx
  <DataGrid toolbar={{ items: ["search", "spacer", "export"] }} />
  ```

  One export downloads at a time — one asked for while an asynchronous writer
  is still writing is dropped and logged — and a writer that fails is logged
  and announced as `messages.exportFailed`.

  The ref gains `exportData(format, options?)`, which resolves to a `Blob` of
  the export instead of downloading it, under the grid's `export` option with
  `options` over it. It rejects for a format no writer is registered for.
  `ExportFile`, `ExportOptions`, `ExportWriter` and `GridExportOptions` are
  re-exported from `@gridkitjs/react`.

- 0119cd3: The grid prints. `"print"` in the toolbar's items is a Print button, `print`
  in a context menu area a Print item, and `ref.current.print(options?)` prints
  from code, resolving once the print dialog has closed. Each prints every row
  the filter leaves — across every page and inside collapsed groups, not only
  the rows drawn — through a hidden frame, titled with the grid's `label`, with
  the header row repeated on every page and page numbers where the browser
  supports them. A new `print` prop, a `PrintOptions`, sets the title, subtitle,
  footer, timestamp, page and extra `styles`; a call's options go over it.
  `PrintOptions` is re-exported. Print stays opt-in: `toolbar` alone does not
  show the button.

### Patch Changes

- 7fc1b14: `formatGroupValue(value, column, locale, messages)` is exported from
  `@gridkitjs/core`: the text a group's own value reads as, as the grouped
  column's cells read it, with a missing value reading
  `messages.blankGroupValue`. The React grid's group headers now use it, so a
  header and an export name a group the same way; nothing changes on screen.
- bd78d43: The package manifests and READMEs now point at the repository's current home, `github.com/gridkitjs/gridkitjs`.
- Updated dependencies [7fc1b14]
- Updated dependencies [7fc1b14]
- Updated dependencies [ebac1dd]
- Updated dependencies [7fc1b14]
- Updated dependencies [812d0b6]
- Updated dependencies [812d0b6]
- Updated dependencies [812d0b6]
- Updated dependencies [7fc1b14]
- Updated dependencies [0119cd3]
- Updated dependencies [812d0b6]
- Updated dependencies [ebac1dd]
- Updated dependencies [7fc1b14]
- Updated dependencies [7fc1b14]
- Updated dependencies [0119cd3]
- Updated dependencies [0119cd3]
- Updated dependencies [ae1edc7]
- Updated dependencies [812d0b6]
- Updated dependencies [0119cd3]
- Updated dependencies [ebac1dd]
- Updated dependencies [610d28a]
- Updated dependencies [a5ace0c]
- Updated dependencies [a5ace0c]
- Updated dependencies [a5ace0c]
- Updated dependencies [1026158]
- Updated dependencies [1026158]
- Updated dependencies [a5ace0c]
- Updated dependencies [098fd6e]
- Updated dependencies [610d28a]
- Updated dependencies [a5ace0c]
- Updated dependencies [a5ace0c]
- Updated dependencies [ae1edc7]
- Updated dependencies [bd78d43]
  - @gridkitjs/core@0.13.0
  - @gridkitjs/dom@0.3.0

## 0.11.1

### Patch Changes

- 0cf56d4: The `expandAllGroups` doc comment no longer says the grid has no control for it: it does what the `group.expandAll` command does.
- 0cf56d4: The `useFilterState` doc comment no longer says the grid has no filter UI of its own: it sees the toolbar's search box too.
- Updated dependencies [0cf56d4]
- Updated dependencies [0cf56d4]
  - @gridkitjs/core@0.12.1
  - @gridkitjs/dom@0.2.1

## 0.11.0

### Minor Changes

- 22cf630: `DataGrid` has a column chooser: a dialog listing every data column, hidden
  ones included, with a checkbox each, a search box and a tri-state "Show all"
  over what the search lists. Each change applies at once through `showColumns`
  and `hideColumns`; a column with `hideable: false` and the last column shown
  cannot be unchecked. It opens from the toolbar's new "Choose columns" button —
  `toolbar` alone now lists it after "Clear filters" — and from the header
  context menu's new last item, below the header, and from the ref's new
  `openColumnChooser()` at the grid's top-end corner. Escape or a click outside
  closes it, giving focus back to where it opened from.

  Hiding or showing several columns in one change — "Show all", or
  `hideColumns` given a list — now announces how many: "3 columns hidden".

- 183babc: `DataGrid`'s `contextMenu` takes a function for an area, asked each time its
  menu opens with the place it opens on, the area's defaults and the grid's
  state — to add items, drop or reorder defaults, or give one column or row no
  grid menu (`null`). Inline items, submenus and checkable items in a context
  menu work as in any grid menu: a submenu opens with ArrowRight, Enter or the
  pointer resting on its item, and a checkable item is a `menuitemcheckbox`.
- 183babc: `DataGrid` takes `onContextMenuOpenChange`, called as its context menu opens
  or closes with `{ open, target }`, and `DataGridApi` has four new members:

  - `openContextMenu(target, anchor?)` opens the menu a header, cell, group row
    or the body's empty space has, as a right-click there would — selecting and
    focusing the cell first — beside a point or an element, or else below the
    cell. It returns whether it opened.
  - `closeContextMenu()` closes it.
  - `runCommand(commandId, target?)` runs a built-in or app command on a
    target, `{ area: "grid" }` by default, when it is visible and enabled there,
    firing `onCommand` with `source: "api"`, and returns whether it ran.
  - `autoFitColumns(columnIds?)` sizes the columns given, or every column
    shown, to their content.

  `openContextMenu` renders nothing synchronously, so it is safe to call from an
  effect. `GridCommandTarget`, `GridContextMenuTarget` and
  `ContextMenuOpenChangeEvent` are re-exported from `@gridkitjs/core`.

- 5f9a5da: `DataGrid` takes a `toolbar` prop: a toolbar above the grid, sticky to its
  start edge, written in the context menu's vocabulary. `toolbar` alone shows a
  search box, "Clear filters" and "Choose columns"; `toolbar={{ items, label }}` lists command
  buttons (a checkable one is a toggle), inline items, dropdowns opening a menu,
  separators, a spacer, the search box and custom entries, which the new
  `renderToolbarItem(id)` prop draws. Buttons follow the grid's state —
  disabled or hidden as their commands say — and fire `onCommand` with
  `source: "toolbar"` and the target `{ area: "toolbar", itemId }`.

  The search box writes the filter's global text entry once typing rests, or at
  once on Enter, empties on Escape, reads its text back from the filter, and
  announces how many rows it found. The toolbar is one tab stop the arrow keys
  move within, following the WAI-ARIA toolbar pattern. Off by default.

  The grid element now carries an `id`, which the toolbar's `aria-controls`
  names. `GridToolbarOptions` and `ToolbarEntry` are re-exported from
  `@gridkitjs/core`.

- 183babc: `DataGrid` takes `commands`, the app's own commands for its menus to list by
  id — one with a built-in's id replaces that built-in in every menu listing
  it, the defaults included — and `onCommand`, called after a command or an
  inline menu item runs from a context menu with `{ commandId, target, source }`.
  An item that did not run, being disabled, is not reported. `GridCommand`,
  `GridCommandEvent` and `GridContextMenuRequest` are re-exported from
  `@gridkitjs/core`.
- 183babc: `DataGrid` takes a `contextMenu` prop: the grid's own menu on a column header,
  opened by a right-click, Shift+F10 or the ContextMenu key, in place of the
  browser's. `contextMenu` alone shows the defaults — sort ascending or
  descending, clear the sort, group by the column or stop, autofit it or every
  column, hide it, choose the columns shown — each only where the column allows
  it; `contextMenu={{
header: [...] }}` lists the items. Opening it moves focus to the header, which
  gets focus back when the menu closes, and under `selectable.columns` selects
  the column first unless it is selected already. Off by default.

  While a header opens a menu, its `aria-keyshortcuts` lists `Shift+F10`.

  Hiding or showing one column — from the menu, or through the ref's
  `hideColumns` and `showColumns` — is now announced in the live region:
  "Name, column hidden".

  `GridContextMenuOptions` and `MenuEntry` are re-exported from
  `@gridkitjs/core`.

- 183babc: `contextMenu` now opens on data cells and group rows as well as headers.
  A cell's menu ("Row menu") selects every row or clears the selection, and in a
  grouped grid expands or collapses every group; a group row's ("Group menu")
  expands or collapses every group and stops grouping by its column. Opening
  one on a row or cell that is not selected selects it first, where rows or
  cells are selectable — opening it inside the selection keeps the selection —
  and focus moves to the cell, which gets it back when the menu closes. List an
  area's items with `contextMenu={{ cell: [...], group: [...] }}`, or `[]` for
  the browser's menu there. The body's empty space opens a menu once
  `contextMenu.body` lists one; a group's summary row, the footer and the pager
  keep the browser's menu.

  While cells or group rows open a menu, their `aria-keyshortcuts` lists
  `Shift+F10`.

- 66c2815: ArrowUp on a toolbar dropdown or "More" opens its menu with focus on the last
  item, as the WAI-ARIA menu button pattern has it; ArrowDown, Enter and Space
  still open it on the first.
- 5f9a5da: A toolbar too narrow for its items moves the ones that do not fit into a
  "More" menu button at its end — a button becomes a menu item, a toggle a
  checkable one, a dropdown a submenu — and brings them back as it widens. They
  run and report to `onCommand` exactly as their buttons would. The search box
  and custom entries always stay.

### Patch Changes

- 66c2815: "Autofit all columns", and the ref's `autoFitColumns` when it fits more than
  one column, announce once for the whole operation — "3 columns autofitted",
  the new `columnsAutoFitted` message — rather than a resize per column, of which
  a screen reader heard only the last.
- 66c2815: Hiding a column from the column chooser in a grid scrolled sideways to its end
  no longer closes the chooser when the grid scrolls back within its narrower
  columns.
- 66c2815: A context menu opened through the ref's `openContextMenu` on a cell the grid has
  scrolled out of view opens at the edge of the grid's view nearest that cell,
  rather than beside the hidden cell, possibly off the page.
- 4193f42: Keys pressed in content a template portals out of the grid — a popover or
  menu rendered into `document.body` — no longer reach the grid's own key
  handling. React bubbles a portal's events through the component tree, so
  Escape in such a panel used to clear the grid's selection, Ctrl+A in its text
  box selected every row instead of the text, and the arrow keys moved the
  grid's focus.
- 66c2815: A menu or panel opened below an element — a toolbar dropdown's menu, the column
  chooser, a context menu opened from the keyboard — now leaves a 4px gap below
  it instead of sitting flush against its border. Menus opened at the pointer,
  and submenus, are placed as before.
- 66c2815: A toolbar button relabelled while it is in "More" — a changed `messages` entry,
  say — is measured again, so it comes back out of "More" once its new label fits.
- Updated dependencies [183babc]
- Updated dependencies [183babc]
- Updated dependencies [22cf630]
- Updated dependencies [66c2815]
- Updated dependencies [183babc]
- Updated dependencies [183babc]
- Updated dependencies [183babc]
- Updated dependencies [183babc]
- Updated dependencies [183babc]
- Updated dependencies [183babc]
- Updated dependencies [1fdf433]
- Updated dependencies [1fdf433]
- Updated dependencies [3758583]
- Updated dependencies [3758583]
- Updated dependencies [3758583]
- Updated dependencies [22cf630]
- Updated dependencies [4193f42]
- Updated dependencies [66c2815]
- Updated dependencies [4193f42]
- Updated dependencies [db2ba38]
- Updated dependencies [5f9a5da]
- Updated dependencies [5f9a5da]
- Updated dependencies [5f9a5da]
- Updated dependencies [5f9a5da]
- Updated dependencies [5f9a5da]
- Updated dependencies [66c2815]
- Updated dependencies [5f9a5da]
  - @gridkitjs/core@0.12.0
  - @gridkitjs/dom@0.2.0

## 0.10.0

### Minor Changes

- 6af35c6: Columns can be shown and hidden. A column with `hidden: true` starts out
  hidden; `defaultColumnVisibility` (column id → `true`/`false`) overrides that
  per column, and the ref's `showColumns(ids)` / `hideColumns(ids)` change it
  afterwards. A hidden column still sorts, filters and groups, and keeps its
  place in the column order for when it is shown again.

  - `onColumnVisibilityChange` fires once per change with `{ columnIds,
visibility }`.
  - `DataGridApi` gains `getColumnVisibility()` and `getDataColumns()` (every
    column, hidden ones included); `getColumns()` lists only what is shown.
  - `useColumnVisibilityState(gridRef)` follows the visibility state from
    outside the grid.
  - `aria-colcount`, the column widths and keyboard column moves count only the
    columns shown; a group header or group-by chip for a hidden column keeps
    its label.

- bad8ea3: `DataGrid` takes controlled `columnSizing`, `columnOrder` and
  `columnVisibility` props beside `defaultColumnSizing`, `defaultColumnOrder`
  and `defaultColumnVisibility`. Given one, the grid applies it as given, and a
  resize, a drop or `showColumns`/`hideColumns` asks for a change through
  `onColumnResize` (whose `sizing` is the next state), `onColumnOrderChange` or
  `onColumnVisibilityChange` instead of making it.
- bad8ea3: `DataGrid` takes controlled `columnSort`, `groupBy`, `groupExpansion` and
  `pagination` props beside the existing `default*` ones. Given one, the grid
  shows exactly that value, and a header click, group toggle or pager button
  only asks for a change through the matching `on*Change` callback, taking
  effect once the prop follows:

  ```tsx
  const [sort, setSort] = useState<ColumnSortState>([]);

  <DataGrid
    sortableColumns
    columnSort={sort}
    onColumnSortChange={(event) => setSort(event.sort)}
  />;
  ```

  Each slice is controlled or not on its own; passing both a controlled prop and
  its default logs a `console.error` once and the controlled value wins. A
  controlled `pagination` is not sent back to the first page when the filter,
  sort or grouping changes — reset it alongside the change if you want that.

- 6af35c6: Cells and aggregates without a template now render through `formatCellValue`
  from `@gridkitjs/core`, and `DataGrid` takes a `locale` prop (`"de-DE"`, or a
  list to fall back through).

  - A `Date` cell renders as text instead of throwing, and a boolean cell reads
    `true`/`false` instead of rendering nothing.
  - Formatting is opt-in: setting `locale`, or a column's `format`, formats
    that column's dates and numbers through `Intl` by its `type` — `currency`
    with `format.currency`, `percent` reading `0.25` as 25%, `date` and
    `time` showing only that part. Without either, numbers, totals and group
    values read exactly as before.
  - Footer, group-summary and inline group aggregates then format like their
    column's values (a `count` reads as a plain number); a group header's value
    formats like its column's cells.
  - Announcements name a column by its new `header` text when it has one, so a
    column with a markup `headerTemplate` is announced by name.

- 78e10e5: Add `getPageRows()` to `DataGridApi`: the current page of `getDisplayRows()`,
  exactly the rows the body renders — all of them when `paginated` is off.
- bad8ea3: `DataGridApi` can now drive every slice of state, not only read it:
  `setColumnSort`, `setGroupBy`, `setGroupExpansion`, `setPagination`,
  `setColumnSizing`, `setColumnOrder`, `setColumnVisibility`,
  `setRowSelection`, `setColumnSelection` and `setCellSelection` each replace
  their slice and fire its `on*Change` callback as a user's change would
  (nothing for an equal value; only a request for a controlled slice).
  `getState()` reads every slice at once and `restoreState(saved)` puts a whole
  or partial state back with one re-render; `serializeGridState`, now
  re-exported from `@gridkitjs/react`, makes it safe to save as JSON.
  `autoFitColumn(columnId)` sizes a column to its content as double-clicking
  its resize handle does.

  `setFilter` now treats a filter equal in content to the current one as no
  change, rather than only the same entries.

- 8d411eb: `DataGrid` takes `messages`, a partial `GridMessages` that replaces its own
  English strings key by key: the pager's buttons and status, the group-by bar,
  the "Loading more…" row, boolean cell text and a blank group's "(blank)", and
  every live-region announcement. Left out, every string reads exactly as
  before. `GridMessages` is re-exported.
- bad8ea3: `@gridkitjs/core` exports `GridOptions<Row>`: every grid setting that names no
  renderer type — data, row identity, what the user may do, starting state and
  change callbacks — in one interface, with the `Borders`, `HoverableConfig` and
  `GroupByBarVisibility` types it uses. `DataGridProps<Row>` is now composed
  from it plus `ReactRenderSlots<Row>` (`columns`, `pager`, `infiniteScroll`),
  the selection callbacks and `ref`; every prop keeps its name and type.
  `@gridkitjs/react` still exports `Borders`, `HoverableConfig` and
  `GroupByBarVisibility`, and now also `GridOptions` and `ReactRenderSlots`.
- da4fbda: `@gridkitjs/react` now depends on `@gridkitjs/dom`, which holds the browser
  behaviours `DataGrid` attaches. Nothing changes at a call site.

  The live region is now created by `@gridkitjs/dom`'s `createLiveAnnouncer`,
  still as the last child of the grid's viewport element. One difference a
  screen-reader user can hear: an announcement identical to the one before it —
  the same column resized to the same width twice — is now read out again
  rather than silently dropped.

- 487d8fa: **Breaking:** the grid component is renamed from `DataGridComponent` to
  `DataGrid`, matching its `DataGridProps` and `DataGridApi` types. There is no
  deprecated alias — update the import and every JSX use:

  ```tsx
  // before
  import { DataGridComponent } from "@gridkitjs/react";
  <DataGridComponent columns={columns} dataSource={rows} />;

  // after
  import { DataGrid } from "@gridkitjs/react";
  <DataGrid columns={columns} dataSource={rows} />;
  ```

  Development warnings logged by the grid are now prefixed `DataGrid:` instead
  of `DataGridComponent:`.

- 8d411eb: `DataGrid` takes `onRowClick` and `onRowDoubleClick`, called with the row,
  the column clicked and the modifiers held, and `getRowProps`, which adds a
  class and `data-*` attributes to each data row. Every data row now carries
  `data-gridkit-row-id`, its id as `getRowId` resolves it.
  `selectable.toggleOnClick` makes a plain click toggle a row rather than
  select it alone. `RowPointerEvent` and `RowProps` are re-exported.
- bad8ea3: `DataGridApi` gains `selectRows(rowIds, intent?)`, which selects rows by id
  within `selectable.rows` (`"replace"` by default, or `"toggle"`) and fires the
  row selection callbacks once, and `getSelectedRows()`, which returns the
  selected rows themselves in selection order. Selection can also be held in
  your own state with the controlled `rowSelection`, `columnSelection` and
  `cellSelection` props beside their `default*` ones; a click then asks for a
  change through the selection callbacks instead of making it.
- bad8ea3: The filter can now change after mount. `DataGridApi` gains `getFilter()` and
  `setFilter(filter)`, which replaces the filter, sends the grid back to its
  first page and fires the new `onFilterChange` prop once (`{ filter }`). A
  `useFilterState(gridRef)` hook returns `{ filter, setFilter }` for a filter UI
  outside the grid, and a controlled `filter` prop holds the filter in your own
  state alongside `defaultFilter`.

### Patch Changes

- 487d8fa: In a `virtualized` grid, a key that moves focus to a row outside the mounted
  window (such as Ctrl+End) no longer gets stuck without scrolling when it is
  pressed while the grid is still updating from a scroll.
- da4fbda: The body's delegated clicks, focus and keys find their cell or row through
  `@gridkitjs/dom`'s `bodyCellFrom`, `groupRowFrom` and `bodyRowFrom`. Nothing
  changes for a caller.
- da4fbda: A right-button (or any non-primary) press on a column's resize handle no
  longer starts a resize. Resizing otherwise works as before, now through
  `@gridkitjs/dom`'s `startColumnResizeGesture`.
- da4fbda: A right-button (or any non-primary) press no longer starts a column-header or
  group-by chip drag. Dragging otherwise works as before, now through
  `@gridkitjs/dom`'s `startDragReorder`.
- da4fbda: `resizeMode: "fit"` measures the grid through `@gridkitjs/dom`'s
  `observeElementWidth`. Columns fit exactly as before.
- da4fbda: Keyboard navigation runs on `@gridkitjs/dom`'s `createGridFocus`. The keys,
  the tab stop, `focusCell` and `getFocusedCell` behave as before.
- da4fbda: `infiniteScroll` runs on `@gridkitjs/dom`'s `attachInfiniteScroll`. It loads
  exactly as before.
- da4fbda: `virtualized` runs on `@gridkitjs/dom`'s `createRowVirtualizer`. Rows window,
  measure and scroll as before; scrolling that keeps the same rows mounted no
  longer re-renders the grid.
- bad8ea3: `DataGrid` now keeps its sort, filter, grouping, expansion, paging, column
  widths, order and visibility in `@gridkitjs/core`'s grid controller rather
  than in React state, and draws the controller's view. Nothing changes for a
  grid using the existing props. `DataGridApi` getters now read the grid's
  current state at call time, so a read straight after an action such as
  `goToPage` already sees its result instead of the previous render's.
- bad8ea3: `DataGrid` keeps row, column and cell selection in its grid controller too,
  which fires the selection callbacks from one diff per change exactly as
  before. Nothing changes for a grid using the existing props.
- 78e10e5: Resizing a column, or the grid's width changing, no longer re-runs filtering,
  sorting, grouping and aggregation: `DataGrid` now derives what it shows through
  `createGridViewResolver` from `@gridkitjs/core`, whose row stages ignore column
  widths. Large datasets resize without stutter; nothing else changes.
- 487d8fa: The build now starts with a `"use client"` directive, so `@gridkitjs/react`
  works when imported from a Next.js App Router server component tree without a
  wrapper module of your own.
- 487d8fa: Keyboard navigation in a `virtualized` grid now moves the browser's focus to
  the cell it lands on once the grid has scrolled. Before, the focus could stay
  on the previous cell, or jump to a different row, while the highlighted cell
  moved on.
- Updated dependencies [78e10e5]
- Updated dependencies [6af35c6]
- Updated dependencies [6af35c6]
- Updated dependencies [bad8ea3]
- Updated dependencies [bad8ea3]
- Updated dependencies [78e10e5]
- Updated dependencies [da4fbda]
- Updated dependencies [da4fbda]
- Updated dependencies [da4fbda]
- Updated dependencies [da4fbda]
- Updated dependencies [da4fbda]
- Updated dependencies [da4fbda]
- Updated dependencies [da4fbda]
- Updated dependencies [da4fbda]
- Updated dependencies [da4fbda]
- Updated dependencies [da4fbda]
- Updated dependencies [44759b4]
- Updated dependencies [bad8ea3]
- Updated dependencies [8d411eb]
- Updated dependencies [bad8ea3]
- Updated dependencies [78e10e5]
- Updated dependencies [44759b4]
- Updated dependencies [bad8ea3]
- Updated dependencies [8d411eb]
  - @gridkitjs/core@0.11.0
  - @gridkitjs/dom@0.1.0

## 0.9.0

### Minor Changes

- bedd76c: `infiniteScroll`: loads more rows as the user scrolls near the bottom of the grid's body, in place of `paginated`'s page-by-page navigation.

  ```tsx
  <DataGridComponent
    columns={columns}
    dataSource={rows}
    height={400}
    infiniteScroll={{ hasMore, isLoadingMore, onLoadMore }}
  />
  ```

  `hasMore` and `onLoadMore` are required; `isLoadingMore` suppresses further calls while a load is in flight; `rootMargin` (default `"200px"`) tunes how early it fires relative to the grid's own scrollable body; `loadingTemplate` replaces the built-in "Loading more…" row.

  Mutually exclusive with `paginated` — setting both logs a dev-time `console.error` and only `paginated` takes effect. Independent of `virtualized`, though pairing the two is the recommended combination for a dataset that grows without bound.

- bedd76c: `height`: bounds the row area to a fixed size, independently scrollable — the group-by bar, header, footer, and pager stay outside it and always visible.

  ```tsx
  <DataGridComponent columns={columns} dataSource={rows} height={400} />
  ```

  A number is pixels; a string is passed through as a CSS length (e.g. `"60vh"`). Omitted, the body's height stays content-driven, exactly as before this prop existed.

  Breaking: the header, body, and footer now render as three separate `<table>`s — `.gridkit-data-grid-header`, the body's own (wrapped in a new `.gridkit-data-grid-body` scroll container), and `.gridkit-data-grid-footer` — inside a new `.gridkit-data-grid-tables` wrapper `<div>` that now carries `role="grid"`/`"treegrid"` and the grid's other grid-level ARIA attributes. Previously all three sat inside one `<table>`, which itself carried that role. This only matters to a consumer whose own CSS or tests reach into the grid's raw table structure (unsupported usage, but possible) — every cell-level role, and everything reachable through `DataGridApi`, is unchanged. One exception: `DataGridApi.table` now points at the body's `<table>` specifically (the one holding `<tbody>`) rather than a single table that also held the header and footer.

- bedd76c: `virtualized`: renders only the rows near the current scroll position rather than every row at once, for a dataset too large to mount in full. Requires `height` to be set — a body with no bounded height has no viewport to window rows against, and a dev-time `console.error` fires if `virtualized` is on without it.

  ```tsx
  <DataGridComponent
    columns={columns}
    dataSource={rows}
    height={400}
    virtualized
  />
  ```

  Row height is measured per row rather than assumed uniform, so `.is-wrapped` cells and group header/summary rows (which differ in height from data rows) lay out correctly. Two new props tune it: `overscan` (rows rendered outside the visible range on each side, default `4`) and `estimatedRowHeight` (the assumed height for a row never yet measured, default `40`) — both meaningful only with `virtualized` on.

  `scrollToRow` and keyboard navigation (arrow keys, `Home`/`End`, `Ctrl+Home`/`Ctrl+End`) both work correctly when their target row isn't currently mounted: they scroll it into range first, using measured heights where known, then correct the exact position once it mounts and is measured.

  Fully orthogonal to `paginated` and `groupBy` — combinable with either, though virtualizing an already-small paginated page is low-value.

  `@gridkitjs/core` gains `visibleRange` (plus its `RowHeights`/`VisibleRange` types) — the pure range math `virtualized` is built on. Not something most consumers need directly; it's exported for the same reason `paginateRows` is.

### Patch Changes

- Updated dependencies [bedd76c]
  - @gridkitjs/core@0.10.0

## 0.8.0

### Minor Changes

- 6e8189b: Aggregates: compute a subtotal per group and a grand total over the whole filtered/grouped dataset.

  ```ts
  <DataGridComponent
    columns={columns}
    dataSource={rows}
    groupableColumns
    defaultGroupBy={[{ columnId: "Region" }]}
    aggregates={[{ columnId: "Amount", fn: "sum" }]}
  />;
  ```

  - `aggregates` is a plain controlled prop — `AggregateState<Row>`, an array of `{ columnId, fn, id?, alignment? }` specs. Unlike `sort`/`filter`/`groupBy`/`pagination`, there is no built-in UI to add or remove an aggregate interactively, so there's no `defaultAggregates`/`onAggregatesChange` pair.
  - `groupAggregateDisplay` chooses how a group's own subtotal renders: `"inline"` (the default) keeps it as text in the group header, next to its leaf-row count; `"row"` instead renders a dedicated row after that group's last visible entry, with each aggregate's value in the `<td>` for its own column, aligned the same way the grand-total footer's cells are.
  - A footer or `"row"`-mode summary cell aligns the same way its column's own data cells do, unless `AggregateSpec.alignment` overrides it for that specific aggregate — e.g. centering a `count` under an otherwise right-aligned currency column. When two specs share a column and disagree, the first one in `aggregates` wins for that shared cell.
  - A grand-total footer (a `<tfoot>`, outside `aria-rowcount`) renders below the body whenever `aggregates` is non-empty, regardless of `groupAggregateDisplay`.
  - `ColumnDefinition.footerTemplate` renders a column's own aggregate result in place of its plain formatted value, in the grand-total footer and — under `groupAggregateDisplay: "row"` — a group's own summary row.
  - A group's summary row is presentational: it occupies a real row slot (`aria-rowindex` counts it, same as a header or data row) but the arrow keys step over it rather than landing a tab stop there, and it never splits from its own group across a page boundary.
  - Aggregates are always computed over the full dataset, never scoped to the current page — composed ahead of pagination in the render pipeline, so a group's subtotal reads identically regardless of which page currently shows it.
  - `DataGridApi` gains `getAggregates()` for the grand total; a specific group's own results are read off `getDisplayRows()`, which now returns rows carrying a populated `aggregates` field.

  Depends on `@gridkitjs/core`'s new aggregate primitives (`computeAggregates`/`withGroupAggregates`) — see that package's own changelog entry, including the additive `aggregates` field it adds to `ResolvedGroupRow`.

- 6e8189b: `pager.template` — a render prop that replaces the built-in pager's markup entirely, called on every render where pagination-relevant state changed. Also exports the new `PagerTemplateContext` type. As a side effect, `pager={{ template: () => null }}` is now the documented way to suppress the built-in pager while keeping `paginated` row-windowing and the imperative API active — previously there was no way to do that short of turning `paginated` off entirely.
- 6e8189b: Opt-in numbered pager: `pager={{ variant: "numbered" }}` swaps the built-in pager's "Page X of Y" display for `[Prev][1][2][3]…[n][Next]` page buttons. `pager.boundaryCount` (default `1`) and `pager.siblingCount` (default `1`) control how many pages are always shown at each end and around the current page. Default stays `"compact"` — today's Prev/status/Next — so no existing consumer's rendered output changes.
- 6e8189b: `DataGridProps.pageSizeOptions` is now grouped under a `pager` config object,
  so future pager presentation options (a variant, a custom template) can land
  without another breaking rename:

  ```diff
   <DataGridComponent
     paginated
  -  pageSizeOptions={[10, 25, 50]}
  +  pager={{ sizeOptions: [10, 25, 50] }}
   />;
  ```

- 6e8189b: Pagination: split the grid's rows into pages, respecting group boundaries.

  ```ts
  <DataGridComponent
    columns={columns}
    dataSource={rows}
    paginated
    defaultPagination={{ pageIndex: 0, pageSize: 25 }}
    pager={{ sizeOptions: [10, 25, 50] }}
    onPaginationChange={({ pagination }) => persist(pagination)}
  />;
  ```

  - `paginated` turns pagination on; `defaultPagination`/`onPaginationChange` are the uncontrolled page/page-size pair and its change callback, mirroring `defaultColumnSort`/`onColumnSortChange`. Pagination always composes after filtering, sorting, and grouping — a page is a window onto the finished result. When grouping is also active, a page's unit is a top-level group, never a leaf row, so a group is never split across a page boundary.
  - Turning `paginated` on renders a minimal, semantically-classed pager below the grid (Previous/Next, a page display, and — with `pager.sizeOptions` — a page-size select). Style it via `@gridkitjs/theme-tailwind` or your own CSS.
  - `DataGridApi` gains `getPagination()`, `getPageCount()`, `goToPage()`, `nextPage()`, `previousPage()`, and `setPageSize()`.
  - Filtering, sorting, or changing the group-by stack resets to the first page, so a user is never silently stranded on a page a smaller result set no longer has.

  Depends on `@gridkitjs/core`'s new pagination primitives (`paginateRows` and friends) — see that package's own changelog entry, including the `datasetIndex` field this adds to `ResolvedRow`/`ResolvedGroupRow`/`CellTemplateContext`.

  Breaking: `aria-rowindex` on a rendered row is now built from that row's absolute dataset position rather than its rendered position — the two only diverge once `paginated` is on, but the change applies unconditionally. `GridGroupRow`'s exported prop shape (if consumed directly, which is not the supported path) drops `rowIndex` in favor of `datasetIndex`.

- 6e8189b: `DataGridApi` gains `subscribe(listener)`, a read/notify channel for reacting to grid state without polling the imperative getters — not a second, imperative-only way to drive that state. It's the primitive the new `use*State` hooks (added in following changes) are built on with `useSyncExternalStore`; most consumers should reach for one of those instead of calling `subscribe` directly.
- 6e8189b: New `useAggregateState(gridRef)` hook: the grand-total aggregate results, read reactively off a mounted `DataGridComponent`'s `ref`, for a summary footer or bar living outside the grid's own DOM. Read-only, and updates even on changes with no dedicated `on*Change` prop of their own — a filter/sort/regroup altering the grand total.
- 6e8189b: New `useColumnSizingState(gridRef)` and `useColumnOrderState(gridRef)` hooks: column widths and column order, read reactively off a mounted `DataGridComponent`'s `ref`. Read-only — sizing and order stay uncontrolled via `defaultColumnSizing`/`defaultColumnOrder` and the grid's own resize/reorder handles.
- 6e8189b: New `useColumnSortState(gridRef)` hook: the grid's active sort, read reactively off a mounted `DataGridComponent`'s `ref`, for a sort indicator living outside the grid's own DOM. Read-only — `DataGridApi` has no sort-mutating action.
- 6e8189b: New `useGroupByState(gridRef)` hook: reactive group-by and group-expansion state read off a mounted `DataGridComponent`'s `ref`, with `expandAllGroups`/`collapseAllGroups` actions, for a custom group-by UI living outside the grid's own DOM.
- 6e8189b: New `usePaginationState(gridRef)` hook: reactive pagination state and actions (`goToPage`, `nextPage`, `previousPage`, `setPageSize`) read off a mounted `DataGridComponent`'s `ref`, for building a pager entirely outside the grid's own DOM. Updates on every pagination change, including the silent page-0 reset a filter/sort/regroup triggers.
- 6e8189b: New `useSelectionState(gridRef)` hook: row, column, and cell selection read together as one reactive concern off a mounted `DataGridComponent`'s `ref`, with `clearSelection`/`selectAllRows` actions, for a "N rows selected" toolbar living outside the grid's own DOM.

### Patch Changes

- Updated dependencies [6e8189b]
- Updated dependencies [6e8189b]
- Updated dependencies [6e8189b]
  - @gridkitjs/core@0.9.0

## 0.7.0

### Minor Changes

- 388def3: Drag a column header into the group-by bar to add it to the grouping, and
  drag chips within the bar to reorder the stack.

  ```ts
  <DataGridComponent
    columns={columns}
    dataSource={rows}
    groupableColumns
    groupByDraggableColumns
    groupByBarVisibility="always"
  />;
  ```

  - `groupByDraggableColumns` (grid-level) / `ColumnDefinition.groupByDraggable`
    (per-column) let a header be dragged straight into the group-by bar,
    independent of `groupableColumns` — a column can be groupable via its
    header's click/keyboard toggle, via this drag, both, or neither. Dropped at
    a specific point among the bar's existing chips, it's inserted there, not
    appended. A column already in the group-by stack rejects its own header
    dragged back toward the bar — a `not-allowed` cursor and a muted outline in
    place of the usual accent one — since repositioning an existing level is
    the chip's job, not the header's.
  - Chips in the group-by bar are now draggable to reorder the stack, and each
    chip is its own focusable stop — focus one and press `Ctrl+ArrowLeft`/
    `Ctrl+ArrowRight` to move it, mirroring a column header's own reorder
    shortcut.
  - `groupToggleIconColumns` (grid-level) / `ColumnDefinition.groupToggleIcon`
    (per-column) hide a groupable header's group-toggle icon without touching
    its capability — `Alt+ArrowDown` keeps working with the icon hidden.
  - `groupByBarVisibility` (`"always" | "auto" | "never"`, default `"auto"`)
    controls when the group-by bar renders, decoupled from `groupableColumns`.
    `"auto"` shows it once `groupBy` is non-empty, or while a header drag
    eligible to drop into it is in progress, so there's a drop target even
    from a fully empty grouping.

  **Breaking**: the group-by bar's visibility no longer follows
  `groupableColumns` — it's governed by the new `groupByBarVisibility` alone.
  A grid grouping purely programmatically (`defaultGroupBy` with
  `groupableColumns` off) previously showed no bar; under the new `"auto"`
  default it now does once `groupBy` is non-empty. Pass
  `groupByBarVisibility="never"` to keep the previous behavior.

  Internally, `useColumnDrag`'s pointer-drag mechanics are extracted into a
  new, reusable `useDragReorder` hook shared with the group-by bar's own chip
  dragging — no change to any existing public API.

- 388def3: Row grouping: stack one or more columns into nested, collapsible groups.

  ```ts
  <DataGridComponent
    columns={columns}
    dataSource={rows}
    groupableColumns
    defaultGroupBy={[{ columnId: "Region" }, { columnId: "Status" }]}
    onGroupByChange={({ groupBy }) => persist(groupBy)}
  />;
  ```

  - `groupableColumns` (grid-level) / `ColumnDefinition.groupable` (per-column)
    turn on each header's group toggle — click its icon, or focus the header
    and press `Alt+ArrowDown`, to add or remove that column from the group-by
    stack. A group-by bar above the grid lists the active stack as removable
    chips.
  - `defaultGroupBy`/`onGroupByChange` and `defaultGroupExpansion`/
    `onGroupExpansionChange` for the uncontrolled group-by stack and its
    collapsed/expanded state. Click a group header, or focus it and press
    `Space`/`Enter`, to toggle it.
  - `DataGridApi` gains `getGroupBy()`, `getGroupExpansion()`, `getDisplayRows()`
    (`getRows()`'s data regrouped, with group headers interleaved), and
    `expandAllGroups()`/`collapseAllGroups()`. `getRows()` itself is unchanged —
    it still returns the flat, ungrouped rows, exactly as before.
  - The grid's `role` switches from `"grid"` to the WAI-ARIA `"treegrid"`
    pattern whenever `groupBy` is non-empty, with `aria-expanded`/`aria-level`/
    `aria-posinset`/`aria-setsize` on each group header row. An ungrouped grid
    is unaffected — `role="grid"` stays exactly as it was.

  Depends on `@gridkitjs/core`'s new grouping primitives (`groupRows` and
  friends) — see that package's own changelog entry.

### Patch Changes

- Updated dependencies [388def3]
- Updated dependencies [388def3]
  - @gridkitjs/core@0.8.0

## 0.6.0

### Minor Changes

- ac7695f: `DataGrid` accessibility fixes, closing gaps found auditing it against the
  WAI-ARIA grid pattern:

  - Selecting a cell now announces it (e.g. "name, row 2, selected") via the
    grid's existing live region. Previously a grid configured with only cell
    selection gave a screen-reader user no feedback at all when selecting a
    cell — unlike row and column selection, which already announced counts.
  - New keyboard shortcut: `Alt+Enter` on a focused, resizable column header
    sizes that column to its content — the keyboard equivalent of
    double-clicking its resize handle. Advertised via `aria-keyshortcuts`
    alongside the existing resize/reorder/sort shortcuts, so `buildKeyShortcuts`
    (`@gridkitjs/core`) now includes `Alt+Enter` in its output for a resizable
    column.
  - Header `<th>` cells now set `role="columnheader"` explicitly, matching the
    explicit `role="gridcell"`/`role="row"` already set on body cells and rows,
    rather than relying on `<th scope="col">`'s implicit role mapping inside a
    `role="grid"` table.
  - Body `<td>` cells now set `aria-keyshortcuts="Space Enter"` when cell
    selection is enabled, matching the shortcuts header cells already
    advertise.

- ac7695f: `Borders` and `HoverableConfig` — the types behind `DataGridComponent`'s
  `borders` and `hoverable` props — are now exported from `@gridkitjs/react`.
- ac7695f: `DataGridComponent` accepts a `ref` prop typed `Ref<DataGridApi<Row>>`. The
  handle exposes the grid's live column sizing/order/sort, row/column/cell
  selection, resolved rows/columns, and the focused cell, plus `focusCell`,
  `clearSelection`, `selectAllRows`, `scrollToRow`, and `scrollToColumn`.

### Patch Changes

- ac7695f: Internal refactor of `DataGrid`'s implementation: pointer-drag lifecycles
  (column resize, column reorder), "compute next state, bail if unchanged,
  persist, notify" selection/sort commits, conditional class-name and ARIA
  attribute construction, keyboard select-intent handling, and a couple of
  `useMemo`-derived lookup structures now go through shared internal helpers
  instead of five-plus near-duplicate copies. No public API or rendered
  behavior changes for a correct caller.

  One deliberate exception: `useColumnResize`'s `commit` was already missing
  the bail-if-unchanged guard the other commit-style call sites have, so its
  `"move"`-phase `onColumnResize` calls during a drag pinned against a
  min/max clamp were left as-is (still firing on every pointer move) rather
  than silently gaining a new guard — kept out of the shared
  `commitIfChanged` helper on purpose, with a comment at the call site.

- ac7695f: `@gridkitjs/core` now exports pure grid logic that previously lived only
  inside `@gridkitjs/react`'s `DataGrid` hooks, so a future non-React binding
  (or any consumer working directly against `core`) can reuse it instead of
  reimplementing it:

  - `clampFocus`, `nextFocusForKey`, `HEADER_ROW`, and the `GridFocus`/
    `NavigationModifiers` types — the header/body focus-navigation state
    machine.
  - `intentOf` and `applySelectionIntent`, plus the `SelectIntent` type —
    reading a click or key press's modifiers into an intent, and applying it
    to a `SelectionState`.
  - `resolveRows`, `resolveColumns`, and `resolveCell` — resolving selected
    ids back to the row/column/cell records behind them, dropping any id whose
    row or column no longer exists.
  - `resolveKeyboardDropTarget` — the `beforeId` a keyboard column-reorder
    nudge produces, matching the pointer-drag drop path already in
    `moveColumnBefore`.
  - `buildKeyShortcuts` (and the `KeyShortcutCapabilities` type) — the
    `aria-keyshortcuts` string for a column header.
  - `revertColumnSize` — the sizing-state merge a cancelled resize reverts to.

  `@gridkitjs/react`'s `DataGrid` hooks (`useGridNavigation`,
  `useGridSelection`, `useColumnDrag`, `useColumnResize`) and `GridHeader` now
  call these instead of defining them locally. No behavior change for a
  correct caller — this is the same logic, moved.

- Updated dependencies [ac7695f]
- Updated dependencies [ac7695f]
  - @gridkitjs/core@0.7.0

## 0.5.0

### Minor Changes

- 26adc6f: Added filtering infrastructure: `FilterState`/`FilterEntry` — a discriminated
  union of a `%`-wildcard text query, a typed exact-value match (type-scoped:
  a number never matches a string column), a custom predicate, or a nested
  `GroupFilterEntry` for AND/OR composition — ANDed together across top-level
  entries. Added the core `filterRows` / `setColumnFilter` / `clearAllFilters`
  / `filterQueryFor` / `matchesQuery` functions, and `resolveShownRows`, which
  composes filtering and sorting. Seed a grid's filter with `defaultFilter` on
  `DataGridComponent`. No header or toolbar UI ships yet — pre-filter
  `dataSource` yourself with the exported functions, or seed `defaultFilter`,
  until it does.
- 26adc6f: Added multi-column stacked sorting. A header's sort toggle cycles a column
  through ascending, descending, and off; Shift-click adds or updates a column
  in the stack instead of replacing it, sorted in priority order. Configure
  with `sortableColumns` / `column.sortable`, seed with `defaultColumnSort`,
  and listen with `onColumnSortChange`.

### Patch Changes

- 26adc6f: Fixed a bug where cancelling a column drag with `Escape` could discard another
  column's width if that column was resized via keyboard while the drag was
  still in progress. The cancelled column now reverts on its own, leaving
  concurrent changes to other columns intact.
- 26adc6f: Fixed a spurious `onColumnResize` "end" event firing when a resize handle's
  pointer is released with no intervening move — including each of the two
  clicks that make up a double-click.
- 26adc6f: Fixed `sizeToContent` (double-click a resize handle) measuring the header's
  own label as if it were a data cell when the grid has no rows, instead of
  correctly doing nothing.
- Updated dependencies [26adc6f]
- Updated dependencies [26adc6f]
  - @gridkitjs/core@0.6.0

## 0.4.0

### Minor Changes

- f30a2a9: The grid is now an ARIA grid a keyboard can navigate. It carries `role="grid"`
  with row and column counts and indices, headers carry `scope="col"`, and one
  roving tab stop moves cell to cell under the arrow keys, Home, End, Ctrl+Home,
  Ctrl+End and the page keys.

  Two changes to what a keyboard already did:

  - **Tab now passes the whole grid**, entering it once instead of stopping on
    every resize handle. The handles have left the tab order — a widget under
    `role="grid"` has one tab stop, and a grid of twenty columns previously had
    twenty.
  - **Keyboard resize moved to `Alt+ArrowLeft` / `Alt+ArrowRight`** on the focused
    header, from the bare arrows on its handle, which the grid now needs for
    navigation. `Ctrl+ArrowLeft` / `Ctrl+ArrowRight` still reorder.

  `label` and `labelledBy` give the grid its accessible name, without which a
  screen reader announces only "grid":

  ```tsx
  <DataGridComponent label="Application costs" ... />
  ```

  Reorders and resizes are announced through a live region, so a change with only
  a visual cue is no longer silent.

- f92198e: `DataGridComponent` takes `getRowId`, giving each row a stable identity for
  state keyed by it. Rows are keyed by it rather than by their array position, and
  `cellTemplate` receives it as `rowId` alongside a `selected` flag.

  ```tsx
  <DataGridComponent dataSource={rows} getRowId={(row) => row.Id} />
  ```

  Without it a row is identified by its position, which is enough for a static
  grid — so nothing has to change — but ties row state to where a row sits rather
  than to the row itself.

- 4a92413: Rows, columns and cells can be selected. `selectable` says which and how many
  of each — off by default, since selection claims the click:

  ```tsx
  <DataGridComponent
    dataSource={rows}
    getRowId={(row) => row.Id}
    selectable={{ rows: "multiple", columns: "multiple", cells: "single" }}
    onRowSelect={({ row }) => console.log(row.row.Name)}
    onRowSelectionChange={({ added, removed, selected }) => persist(selected)}
  />
  ```

  A cell takes `false | "single"` rather than a mode of its own — it addresses one
  value, so there is no range to take.

  Click replaces, Ctrl-click toggles and Shift-click takes a range; from the
  keyboard, Space toggles the focused row or column, Enter replaces, `Ctrl+A`
  takes every row and Escape lets them all go. Rows and cells report
  `aria-selected`, and the grid `aria-multiselectable`.

  Thirteen callbacks report it — `onRowSelect`, `onRowsSelect`, `onRowDeselect`,
  `onRowsDeselect` and `onRowSelectionChange`, the same five for columns, and
  `onCellSelect` / `onCellDeselect` / `onCellSelectionChange`. Each carries the
  resolved row, column or cell value rather than a bare id, and all of them are
  fanned out from one diff, so no two can disagree about what an interaction did.
  `defaultRowSelection`, `defaultColumnSelection` and `defaultCellSelection` set
  the starting state.

  Give `getRowId` alongside `selectable` for data that sorts, filters or pages:
  without it a row is identified by its position, so a re-sort leaves the same
  positions selected under different rows.

### Patch Changes

- Updated dependencies [f92198e]
  - @gridkitjs/core@0.5.0

## 0.3.1

### Patch Changes

- Updated dependencies [375c736]
  - @gridkitjs/core@0.4.0

## 0.3.0

### Minor Changes

- 1e112a6: `ColumnDefinition`'s new `wrap`, `headerClassName`, and `cellClassName`
  fields now render: `wrap.header`/`wrap.cells` add an `is-wrapped` class to
  that column's `th`/`td` (rendered by `@gridkitjs/theme-tailwind` as
  `white-space: normal`), and `headerClassName`/`cellClassName` are appended
  to the same elements as-is.

### Patch Changes

- Updated dependencies [1e112a6]
  - @gridkitjs/core@0.3.0

## 0.2.0

### Minor Changes

- 7f0645b: `DataGrid` can reorder its columns by drag and drop. Set `reorderableColumns`
  to let the user drag a header to a new position; a column may opt out with
  `reorderable: false` on its definition. Dragging a header anywhere on the cell
  starts the move, a copy of the header follows the pointer, and the side of the
  header the pointer is nearer to decides whether the column lands before or
  after it.

  Order is uncontrolled and mirrors sizing: `defaultColumnOrder` sets the order
  to start in, and `onColumnOrderChange` reports each drop that changes it. A
  focused header also moves with `Ctrl+ArrowLeft` / `Ctrl+ArrowRight`.

  Turning `reorderableColumns` off stops further dragging but leaves an order the
  user already made in place.

### Patch Changes

- Updated dependencies [7f0645b]
  - @gridkitjs/core@0.2.0

## 0.1.0

### Minor Changes

- e0f5b59: Columns take `headerTemplate` in place of `header`, and a new `cellTemplate`
  renders a column's cells.

  `{ field: "Id", header: "#" }` becomes `{ field: "Id", headerTemplate: "#" }`.

  `cellTemplate` receives `{ value, row, rowIndex }` and returns whatever the
  adapter renders — in React, `cellTemplate: ({ value }) => <b>{value}</b>`.
  `value` is the cell's own value read off the field path, so a template that
  only formats it never repeats the path. A column without one renders the raw
  value as before.

- 401a2cc: Address nested fields with `"Parent.Child"` paths, and derive columns from data

  `ColumnDefinition["field"]` now autocompletes one level of nesting via the new
  `FieldPath<Row>` type, while still accepting any string so a path the type
  cannot see is never a hard error. `defineColumnsFromRows` derives a column per
  field across a set of rows, in first-seen order and without duplicates.

  `ColumnDefinition` takes a second type parameter for what a header renders to.
  It defaults to `string` in `@gridkitjs/core`, which stays framework-agnostic;
  `@gridkitjs/react` exports a `ColumnDefinition<Row>` alias bound to `ReactNode`,
  so a header callback can return JSX. This replaces the untyped `Function`.

- a3db97e: Resolve a column's label, resizability and alignment in core

  `ResolvedColumn` gains `label`, `resizable` and `alignment`, so it now describes
  a column completely rather than only its width. `resolveColumnWidths` decides
  all three: a header is resolved eagerly or by calling it, falling back to a
  label read off the field path; `resizable` takes the column's own setting over
  the grid's; alignment falls back to the column's type. A second framework
  adapter renders identically without repeating any of it.

  `resolveColumnWidths` takes a `ColumnResolveOptions` object as its third
  argument in place of the size defaults — `{ sizes: { width: 60 } }` where it was
  `{ width: 60 }` — since the grid-level defaults are no longer only sizes.
  `resolveColumnLabel`, `alignmentForType` and `KEYBOARD_STEP` are exported for
  adapters that resolve columns themselves.

  Columns that set a numeric `type` without an explicit `alignment` now align
  right, matching columns inferred from data — previously only the inferred ones
  did. Numeric alignment covers `decimal`, `currency` and `percent` alongside
  `number`. A column with `header: ""` now renders an empty header instead of
  falling back to its field name.

- 45e492c: Size, resize and auto-fit columns

  `ColumnDefinition` gains `width`, `minWidth`, `maxWidth` and `resizable`, plus an
  optional `id` that state is keyed by and that defaults to `field`. Every width
  calculation lives in `@gridkitjs/core` — `resolveColumnWidths` applies the
  precedence (sizing state, then the column, then the default) and clamps;
  `beginColumnResize`/`applyColumnResize` turn a pointer position into a width;
  `fitColumnsToWidth` distributes a container's width across columns. A future
  adapter for another framework inherits all of it.

  `DataGridComponent` takes `resizableColumns`, `resizeMode`, `onColumnResize` and
  two sizing props that read alike but differ: `defaultColumnSizing` sets the
  starting width of specific columns, keyed by id, while `columnSizeDefaults` sets
  the width and bounds used for any column that does not size itself. Columns can
  be dragged by their right edge, resized with the arrow keys, and sized to their
  content by double-clicking the handle.

  `resizeMode` chooses what a resize does to the other columns. Under the default
  `"fit"`, columns fill the grid: auto-fit leaves those the user has sized alone
  and shares the remaining width between the rest, so a column giving up space
  hands it to its neighbours. Under `"fixed"`, every column keeps its own width —
  a resize moves one column and nothing else, and the grid scrolls or leaves a gap
  to suit.

  The grid now renders inside a scrolling wrapper and sizes its columns through a
  `<colgroup>` with `table-layout: fixed`, which is what makes a width exact.
  Cell content that does not fit its column is truncated with an ellipsis instead
  of wrapping.

### Patch Changes

- Updated dependencies [e0f5b59]
- Updated dependencies [401a2cc]
- Updated dependencies [a3db97e]
- Updated dependencies [45e492c]
  - @gridkitjs/core@0.1.0
