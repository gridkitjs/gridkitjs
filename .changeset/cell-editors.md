---
"@gridkitjs/react": minor
---

`DataGrid` draws an editor in the cell being edited, for columns marked `editable`: the column's `editTemplate`, or a built-in one for its `type` (a text field, with a numeric keyboard for numbers, showing a number as the grid's `locale` writes it; a `date` or `datetime-local` field; a checkbox for booleans), named by the column's `label` and filling the cell without changing its size. A refused commit keeps the editor open and shows the message under it, tied to the input with `aria-describedby`; a date the browser cannot read yet is refused rather than committed as blank. A commit reaches `onCellEditCommit`. The cell carries `is-editing`, and the editor the classes `gridkit-cell-editor` (`is-invalid` while refused), `gridkit-cell-editor-input` and `gridkit-cell-editor-error`. `CellEditState`, `CellEditDraft`, `CellEditCommitEvent` and `EditTemplateContext` are exported.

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
