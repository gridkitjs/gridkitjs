---
"@gridkitjs/core": minor
---

Cells can be edited. A column opts in with `editable` (`true`, or a
function of the row), and may add `valueParser`, `(text: string, row: Row |
undefined) => unknown` (typed text to a value), `validate`, `(value:
unknown, row: Row | undefined) => string | null` (a message refuses the
value), and `editTemplate` (a custom editor, given an
`EditTemplateContext`). The grid always passes both functions the cell's
row; `row` is typed `Row | undefined` because a form field built from the
same definition may have no record yet. The grid never writes the data: a
committed edit is reported once through the new `onCellEditCommit` option,
as a `CellEditCommitEvent` carrying the row, the column's `field`, the new
value and the previous one, and the app passes the new rows.

`GridController` holds the edit outside `GridState`, so `getState()` and the
saved state never include it: `getCellEdit()` returns a `CellEditState`
(`idle`, `editing` or `invalid`, with its `CellEditDraft`), and
`startCellEdit`, `setCellEditDraft`, `commitCellEdit` and `cancelCellEdit`
change it. A commit reads the draft, closes without a report when the value
equals the cell's own, then asks `validate`; a refusal keeps the edit open
as `invalid` with the message. `subscribe` also fires when the edit
changes, and an edit whose cell leaves the page, is hidden or stops being
editable is cancelled without a report.

`isCellEditable(view, cell)` says whether a cell may be edited; the
renderer entry gains `isColumnEditable`. `parseCellText(text, type, {
locale, format })` reads typed text as the forms inputs do: numbers with
the locale's separators and the column's digits ("1.234,5" in German),
dates in the locale's order with ISO also accepted, date-times in
`format.timeZone` or the runtime's zone; `formatCellEditText` writes the
same forms; both take their options as a `CellTextOptions`. A cell edit
reads in the grid's `locale`. The
new message `cellEditUnreadable` asks for the column's kind of value
("Enter a number"). `CellEditState` and `CellEditDraft` may gain members in
a minor release.

The new built-in command `edit.cell` ("Edit cell", the new `editCell`
message, with an `F2` shortcut hint) starts an edit, and shows only on a
cell `isCellEditable` accepts. `defaultContextMenu.cell` now starts with it
and a separator. A grid with no editable column is unchanged, its cell menu
included.
