import { useEffect, useRef, useState, type ReactNode } from "react";
import type {
  CellEditCommitEvent,
  CellEditState,
  ColumnDefinition,
  GridCommand,
} from "@gridkitjs/core";
import {
  DataGrid,
  type DataGridApi,
  type DataGridProps,
} from "@gridkitjs/react";

export interface CellEditRow {
  id: string;
  name: string;
  amount: number;
  price: number;
  share: number;
  level: string;
  code: string;
  due: Date | null;
  updated: Date;
  done: boolean;
  status: string;
}

const STATUSES = ["open", "closed", "blocked"];

const initialRows: readonly CellEditRow[] = [
  {
    id: "a",
    name: "Alpha",
    amount: 12.5,
    price: 1234.5,
    share: 0.25,
    level: "low",
    code: "AX",
    due: new Date(2024, 2, 1),
    updated: new Date(2024, 2, 1, 9, 30),
    done: true,
    status: "open",
  },
  {
    id: "b",
    name: "Bravo",
    amount: 3,
    price: 80,
    share: 0.1,
    level: "high",
    code: "BR",
    due: new Date(2024, 5, 15),
    updated: new Date(2024, 5, 15, 14, 5),
    done: false,
    status: "closed",
  },
  {
    id: "c",
    name: "Charlie",
    amount: 40,
    price: 15.25,
    share: 0.5,
    level: "low",
    code: "CH",
    due: null,
    updated: new Date(2024, 11, 31, 23, 59),
    done: false,
    status: "open",
  },
];

/** Plain rows after the first three, `r1` onwards, for a grid tall enough to scroll. */
function extraRowsOf(count: number): CellEditRow[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `r${String(index + 1)}`,
    name: `Row ${String(index + 1)}`,
    amount: index + 1,
    price: 10,
    share: 0.5,
    level: "low",
    code: "RW",
    due: null,
    updated: new Date(2024, 0, 1, 12, 0),
    done: false,
    status: "open",
  }));
}

/**
 * How many times each row's cells have been drawn, by row id. Kept across
 * mounts, so a spec reads it before and after an action and compares the two
 * (see `RowPropsGrid`).
 */
const renders = new Map<string, number>();

const columns: readonly ColumnDefinition<CellEditRow, ReactNode>[] = [
  {
    field: "id",
    width: 60,
    // Counts once per row render: `GridRow` calls each template as it draws.
    cellTemplate: ({ value, rowId }) => {
      const count = (renders.get(rowId) ?? 0) + 1;
      renders.set(rowId, count);
      return <span data-renders={count}>{String(value)}</span>;
    },
  },
  {
    field: "name",
    label: "Name",
    width: 120,
    editable: true,
    validate: (value) => (value === "" ? "Enter a name" : null),
  },
  {
    field: "amount",
    label: "Amount",
    type: "number",
    width: 100,
    editable: true,
    validate: (value) =>
      typeof value === "number" && value < 0 ? "Enter 0 or more" : null,
  },
  {
    field: "price",
    label: "Price",
    type: "currency",
    format: { currency: "EUR" },
    width: 110,
    editable: true,
  },
  {
    field: "share",
    label: "Share",
    type: "percent",
    width: 90,
    editable: true,
  },
  {
    field: "level",
    label: "Level",
    type: "string",
    options: [
      { value: "low", label: "Low" },
      { value: "high", label: "High" },
      { value: "urgent", label: "Urgent" },
    ],
    width: 110,
    editable: true,
  },
  {
    field: "code",
    label: "Code",
    width: 90,
    editable: true,
    valueParser: (text) => text.trim().toUpperCase(),
  },
  { field: "due", label: "Due", type: "date", width: 150, editable: true },
  {
    field: "updated",
    label: "Updated",
    type: "dateTime",
    width: 200,
    editable: true,
  },
  { field: "done", label: "Done", type: "boolean", width: 80, editable: true },
  {
    field: "status",
    label: "Status",
    width: 120,
    editable: true,
    validate: (value) => (value === "blocked" ? "Say why it is blocked" : null),
    editTemplate: ({
      value,
      draft,
      label,
      error,
      errorId,
      setValue,
      commit,
    }) => (
      <select
        aria-label={label}
        aria-invalid={error === null ? undefined : true}
        aria-describedby={error === null ? undefined : errorId}
        value={String(draft.kind === "value" ? draft.value : value)}
        onChange={(event) => {
          setValue(event.currentTarget.value);
          commit();
        }}
      >
        {STATUSES.map((status) => (
          <option key={status}>{status}</option>
        ))}
      </select>
    ),
  },
];

/**
 * `columns` with the status edited in a plain `<div tabindex="0">` that no
 * role marks as a control, ArrowDown stepping to the next status.
 */
const focusableStatusColumns: readonly ColumnDefinition<
  CellEditRow,
  ReactNode
>[] = columns.map((column) =>
  column.field === "status"
    ? {
        ...column,
        editTemplate: ({ value, draft, label, setValue }) => {
          const status = String(draft.kind === "value" ? draft.value : value);
          return (
            <div
              tabIndex={0}
              aria-label={label}
              data-testid="status-editor"
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setValue(
                    STATUSES[(STATUSES.indexOf(status) + 1) % STATUSES.length],
                  );
                }
              }}
            >
              {status}
            </div>
          );
        },
      }
    : column,
);

/**
 * Commands only a test runs, through the ref's `runCommand`: committing and
 * cancelling the open edit, and starting one as typing a character would.
 */
const commands: readonly GridCommand<CellEditRow>[] = [
  {
    id: "test.commitEdit",
    label: "Commit",
    execute: ({ actions }) => {
      actions.commitCellEdit();
    },
  },
  {
    id: "test.cancelEdit",
    label: "Cancel",
    execute: ({ actions }) => {
      actions.cancelCellEdit();
    },
  },
  {
    id: "test.typeIntoCell",
    label: "Type 7",
    execute: ({ actions, target }) => {
      if (target.area === "cell") {
        actions.startCellEdit(target, { kind: "text", text: "7" });
      }
    },
  },
];

/**
 * An edit as `heard-edits` lists it: `"idle"`, the draft's text or value,
 * or the draft's kind when it holds neither.
 */
function describeEdit(edit: CellEditState): string {
  if (edit.kind === "idle") return "idle";
  switch (edit.draft.kind) {
    case "text":
      return edit.draft.text;
    case "value":
      return String(edit.draft.value);
    default:
      return edit.draft.kind;
  }
}

/** One call a button made on the ref's edit methods, as `api-calls` lists it. */
interface ApiCall {
  readonly call: "start" | "commit" | "cancel";
  readonly result: boolean | null;
  /** `getCellEdit()` straight after the call. */
  readonly edit: CellEditState | null;
}

export interface CellEditGridProps extends Omit<
  DataGridProps<CellEditRow>,
  | "columns"
  | "dataSource"
  | "getRowId"
  | "ref"
  | "commands"
  | "onRowClick"
  | "onRowDoubleClick"
  | "onRowSelectionChange"
  | "onCellSelectionChange"
> {
  /** The cell the buttons start an edit on. */
  editCell: { readonly rowId: string; readonly columnId: string };
  /** How many plain rows follow the first three (`r1`, `r2`, …); none by default. */
  extraRows?: number;
  /** The status column's editor: the custom select (the default), or a focusable `<div>`. */
  statusEditor?: "select" | "div";
}

/**
 * A grid with an editable column of every built-in editor's type (a
 * currency in euros, a percent, a select of options, text read by a
 * `valueParser` that upper-cases it), a custom select editor, and a
 * validated text, number and select column. Its rows
 * live here and take each commit back by its `field`, as an app would, and
 * each commit is listed in `commits` as JSON. Row clicks, double-clicks and
 * selection changes are listed in `events`, one string each, such as
 * `"rowDoubleClick b"`, `"rowSelection a"` or `"cellSelection a/name"`.
 * A text field on each side of the grid takes the focus Tab moves out of it.
 *
 * The buttons drive the edit through the ref, from outside the grid, without
 * taking focus from the editor (`preventDefault` on the press), so what a
 * test sees is the editor's doing, not a button's: the first four run a
 * command on `editCell`, and the `api-*` ones call the ref's own edit
 * methods, each call listed in `api-calls` as JSON with what it returned
 * and `getCellEdit()` after it. A listener given to the ref's `subscribe`
 * lists `getCellEdit()` in `heard-edits` each time it reads one that
 * describes differently from the last (see `describeEdit`). Functions cannot cross
 * from a spec into the browser (see `ImperativeApiGrid`), so the templates,
 * the parser and the commands are defined here.
 */
export default function CellEditGrid({
  editCell,
  extraRows = 0,
  statusEditor = "select",
  ...props
}: CellEditGridProps) {
  const api = useRef<DataGridApi<CellEditRow>>(null);
  const [rows, setRows] = useState(() => [
    ...initialRows,
    ...extraRowsOf(extraRows),
  ]);
  const [commits, setCommits] = useState<
    readonly CellEditCommitEvent<CellEditRow>[]
  >([]);
  const [events, setEvents] = useState<readonly string[]>([]);
  const [apiCalls, setApiCalls] = useState<readonly ApiCall[]>([]);
  const [heardEdits, setHeardEdits] = useState<readonly string[]>([]);

  useEffect(() => {
    const grid = api.current;
    if (grid === null) return;
    let heard = describeEdit(grid.getCellEdit());
    return grid.subscribe(() => {
      const edit = describeEdit(grid.getCellEdit());
      if (edit === heard) return;
      heard = edit;
      setHeardEdits((current) => [...current, edit]);
    });
  }, []);

  function log(event: string) {
    setEvents((current) => [...current, event]);
  }

  function run(commandId: string) {
    api.current?.runCommand(commandId, { area: "cell", ...editCell });
  }

  function callApi(call: ApiCall["call"]) {
    const grid = api.current;
    if (grid === null) return;
    let result: boolean | null = null;
    switch (call) {
      case "start":
        result = grid.startCellEdit(editCell);
        break;
      case "commit":
        result = grid.commitCellEdit();
        break;
      case "cancel":
        grid.cancelCellEdit();
        break;
    }
    const edit = grid.getCellEdit();
    setApiCalls((current) => [...current, { call, result, edit }]);
  }

  /** What a button does: run a command on `editCell`, or call the ref. */
  const buttons: readonly [
    string,
    { readonly command: string } | { readonly api: ApiCall["call"] },
  ][] = [
    ["start-edit", { command: "edit.cell" }],
    ["type-into-cell", { command: "test.typeIntoCell" }],
    ["commit-edit", { command: "test.commitEdit" }],
    ["cancel-edit", { command: "test.cancelEdit" }],
    ["api-start-edit", { api: "start" }],
    ["api-commit-edit", { api: "commit" }],
    ["api-cancel-edit", { api: "cancel" }],
  ];

  return (
    <div>
      {buttons.map(([testId, action]) => (
        <button
          key={testId}
          type="button"
          tabIndex={-1}
          data-testid={testId}
          onMouseDown={(event) => {
            event.preventDefault();
          }}
          onClick={() => {
            if ("command" in action) {
              run(action.command);
            } else {
              callApi(action.api);
            }
          }}
        >
          {testId}
        </button>
      ))}
      <input aria-label="Before the grid" data-testid="before-grid" />
      <DataGrid
        {...props}
        ref={api}
        columns={statusEditor === "div" ? focusableStatusColumns : columns}
        dataSource={rows}
        getRowId={(row) => row.id}
        commands={commands}
        onRowClick={({ row }) => {
          log(`rowClick ${row.rowId}`);
        }}
        onRowDoubleClick={({ row }) => {
          log(`rowDoubleClick ${row.rowId}`);
        }}
        onRowSelectionChange={({ selected }) => {
          log(`rowSelection ${selected.map((entry) => entry.rowId).join(",")}`);
        }}
        onCellSelectionChange={({ selected }) => {
          log(
            `cellSelection ${selected === null ? "" : `${selected.rowId}/${selected.columnId}`}`,
          );
        }}
        onCellEditCommit={(event) => {
          setCommits((current) => [...current, event]);
          setRows((current) =>
            current.map((row) =>
              row.id === event.rowId
                ? { ...row, [event.field]: event.value }
                : row,
            ),
          );
        }}
      />
      <output data-testid="commits">
        {JSON.stringify(
          commits.map(({ rowId, columnId, value, previousValue }) => ({
            rowId,
            columnId,
            value,
            previousValue,
          })),
        )}
      </output>
      <output data-testid="events">{JSON.stringify(events)}</output>
      <output data-testid="api-calls">{JSON.stringify(apiCalls)}</output>
      <output data-testid="heard-edits">{JSON.stringify(heardEdits)}</output>
      <input aria-label="After the grid" data-testid="after-grid" />
    </div>
  );
}
