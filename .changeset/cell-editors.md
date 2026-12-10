---
"@gridkitjs/react": minor
---

`DataGrid` draws an editor in the cell being edited, for columns marked `editable`: the column's `editTemplate`, or a built-in one, the `@gridkitjs/forms` input a field definition of the column draws (a `TextInput`; a `NumberInput`, currencies too, or a `PercentInput`, reading and writing in the grid's `locale` and the column's `format`; a `DateInput` or `DateTimeInput` with its calendar; a `Select` of the column's `options`; a `Checkbox` for booleans, which a flip changes without committing), or a `TextInput` for a column with a `valueParser` and no `options`. It is named by the column's `label` and fills the cell without changing its size. The date editors load on their own once a grid that can edit a date cell is drawn, so they stay out of the grid's bundle. A refused commit keeps the editor open and shows the message under it, tied to the input with `aria-describedby`; a value the input cannot read yet, such as a half-typed date, is refused rather than committed as blank. A commit reaches `onCellEditCommit`. The cell carries `is-editing`, and the editor the classes `gridkit-cell-editor` (`is-invalid` while refused), `gridkit-cell-editor-input` (on the forms input's root) and `gridkit-cell-editor-error`. `CellEditState`, `CellEditDraft`, `CellEditCommitEvent` and `EditTemplateContext` are exported.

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
