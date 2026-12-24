import {
  canCopySelection,
  copyContent,
  type CopyRequest,
} from "../export/copy";
import { exportFile } from "../export/exportFile";
import { exportPrintDocument } from "../export/print";
import { resolveExportWriters } from "../export/writer";
import type { GridMessages } from "../messages";
import { resolveColumnFilterMenu } from "../filterMenu/options";
import type {
  ColumnPin,
  DataColumn,
  SelectableConfig,
  SortDirection,
} from "../types";
import { isCellEditable } from "../util/cellEdit";
import { isColumnFiltered, touchesColumn } from "../util/filterEditor";
import { resolveColumnHeaderText } from "../util/grid";
import { resolveColumnPin } from "../util/pinning";
import { sortDirectionFor } from "../util/sorting";
import type {
  GridCommand,
  GridCommandContext,
  GridCommandTarget,
} from "./types";

/**
 * The id of every command `builtInCommands` returns. A minor release may
 * add a command, so a `switch` over it needs a `default`.
 */
export type BuiltInCommandId =
  | "sort.ascending"
  | "sort.descending"
  | "sort.clear"
  | "sort.clearAll"
  | "group.add"
  | "group.remove"
  | "group.clearAll"
  | "group.expandAll"
  | "group.collapseAll"
  | "column.hide"
  | "column.pinStart"
  | "column.pinEnd"
  | "column.unpin"
  | "column.autoFit"
  | "column.autoFitAll"
  | "column.choose"
  | "filter.open"
  | "filter.clear"
  | "selection.selectAllRows"
  | "selection.clear"
  | "filter.clearAll"
  | "export.csv"
  | "export.json"
  | "export.xlsx"
  | "export.pdf"
  | "exportSelection.csv"
  | "exportSelection.json"
  | "exportSelection.xlsx"
  | "exportSelection.pdf"
  | "edit.cell"
  | "copy.cell"
  | "copy.row"
  | "copy.selection"
  | "print";

/**
 * The icon keys the built-ins carry, which a renderer draws as icons of its
 * own. An app command may use them too, to look like the built-ins. A minor
 * release may add a key, so a renderer's map of them needs a fallback.
 */
export type BuiltInCommandIcon =
  | "sortAscending"
  | "sortDescending"
  | "group"
  | "hide"
  | "autoFit"
  | "copy"
  | "print";

type Area = GridCommandTarget["area"];
type CellTarget = Extract<GridCommandTarget, { readonly area: "cell" }>;
type Column<Row> = DataColumn<Row, unknown>;
type Context<Row> = GridCommandContext<Row>;

/**
 * Whether the command was asked for on one of `areas`. Each built-in acts on
 * a column, a row, a group or the whole grid, and is hidden on a target that
 * has none of what it needs — so any id can be listed in any menu unchecked.
 */
function isOn<Row>(context: Context<Row>, areas: readonly Area[]): boolean {
  return areas.includes(context.target.area);
}

/** The target's column, when the target is one of `areas`. */
function columnOn<Row>(
  context: Context<Row>,
  areas: readonly Area[],
): Column<Row> | null {
  return isOn(context, areas) ? context.column : null;
}

function isGroupedBy<Row>(context: Context<Row>, columnId: string): boolean {
  return context.state.groupBy.some((entry) => entry.columnId === columnId);
}

function sortableColumn<Row>(context: Context<Row>): Column<Row> | null {
  const column = columnOn(context, ["header"]);
  return column !== null &&
    (column.column.sortable ?? context.options.sortableColumns ?? false)
    ? column
    : null;
}

/** A header's column that may be grouped by, and is not yet. */
function groupableColumn<Row>(context: Context<Row>): Column<Row> | null {
  const column = columnOn(context, ["header"]);
  return column !== null &&
    (column.column.groupable ?? context.options.groupableColumns ?? false) &&
    !isGroupedBy(context, column.id)
    ? column
    : null;
}

function groupedColumn<Row>(context: Context<Row>): Column<Row> | null {
  const column = columnOn(context, ["header", "group"]);
  return column !== null && isGroupedBy(context, column.id) ? column : null;
}

/** A header's column with a filter menu — see `resolveColumnFilterMenu`. */
function filterableColumn<Row>(context: Context<Row>): Column<Row> | null {
  const column = columnOn(context, ["header"]);
  return column !== null &&
    resolveColumnFilterMenu(context.options, column.column) !== null
    ? column
    : null;
}

function hideableColumn<Row>(context: Context<Row>): Column<Row> | null {
  const column = columnOn(context, ["header"]);
  return column !== null && column.column.hideable !== false ? column : null;
}

/**
 * Read off the columns as rendered, where resizability is settled against
 * the grid-level default — and where a hidden column, with no width to fit,
 * is not.
 */
function resizableColumn<Row>(context: Context<Row>): Column<Row> | null {
  const column = columnOn(context, ["header"]);
  if (column === null) {
    return null;
  }
  return (
    context.view.columns.find(
      (entry) => entry.id === column.id && entry.resizable,
    ) ?? null
  );
}

function resizableColumnIds<Row>(context: Context<Row>): readonly string[] {
  return context.view.columns
    .filter((entry) => entry.resizable)
    .map((entry) => entry.id);
}

function isAnythingSelectable(
  selectable: SelectableConfig | undefined,
): boolean {
  return [selectable?.rows, selectable?.columns, selectable?.cells].some(
    (mode) => mode !== undefined && mode !== false,
  );
}

/** The target's column by name, for a label that names it. */
function columnName<Row>(context: Context<Row>): string {
  return context.column === null
    ? ""
    : resolveColumnHeaderText(context.column.column);
}

/** What a built-in acting on one column says about it. */
interface ColumnCommandSpec<Row> {
  readonly id: BuiltInCommandId;
  readonly label: (context: Context<Row>) => string;
  readonly icon?: BuiltInCommandIcon;
  /** The column the command acts on, or `null` where there is none — which hides it. */
  readonly find: (context: Context<Row>) => Column<Row> | null;
  readonly isEnabled?: (column: Column<Row>, context: Context<Row>) => boolean;
  readonly isChecked?: (column: Column<Row>, context: Context<Row>) => boolean;
  readonly execute: (column: Column<Row>, context: Context<Row>) => void;
}

/**
 * A built-in acting on the column `find` picks out. Every predicate and
 * `execute` look it up again rather than trusting an earlier answer, so each
 * holds up on its own when called with a context it was not resolved in.
 */
function columnCommand<Row>({
  id,
  label,
  icon,
  find,
  isEnabled,
  isChecked,
  execute,
}: ColumnCommandSpec<Row>): GridCommand<Row> {
  function test(
    predicate: (column: Column<Row>, context: Context<Row>) => boolean,
  ) {
    return (context: Context<Row>) => {
      const column = find(context);
      return column !== null && predicate(column, context);
    };
  }
  return {
    id,
    label,
    icon,
    isVisible: (context) => find(context) !== null,
    isEnabled: isEnabled === undefined ? undefined : test(isEnabled),
    isChecked: isChecked === undefined ? undefined : test(isChecked),
    execute: (context) => {
      const column = find(context);
      if (column !== null) {
        execute(column, context);
      }
    },
  };
}

/** What an export built-in says about itself. */
interface ExportCommandSpec {
  readonly id: BuiltInCommandId;
  /** The writer it exports with, by format. */
  readonly format: string;
  readonly label: (messages: GridMessages) => string;
  /** Whether it exports the selected rows only — and so shows only while some are. */
  readonly selection?: boolean;
}

/**
 * An export acts on the whole grid, so it shows wherever the grid as a
 * whole can be asked for — a cell's menu included, but not a header's or a
 * group's, which are about one column or one group.
 */
const EXPORT_AREAS: readonly Area[] = ["grid", "toolbar", "body", "cell"];

/**
 * A built-in exporting the grid as a file of `format`, under the grid's
 * `export` defaults, and handing it to the host to save. Shown only once a
 * writer for `format` is registered — CSV's and JSON's always are — and
 * disabled while there is nothing to export, so the item still says what is
 * possible.
 */
function exportCommand<Row>({
  id,
  format,
  label,
  selection = false,
}: ExportCommandSpec): GridCommand<Row> {
  return {
    id,
    label: ({ messages }) => label(messages),
    isVisible: (context) =>
      isOn(context, EXPORT_AREAS) &&
      resolveExportWriters(context.options.exportWriters).has(format) &&
      (!selection || context.state.rowSelection.length > 0),
    isEnabled: (context) =>
      (selection ? context.selectedRows() : context.view.rows).length > 0,
    execute: (context) => {
      if (context.host.canSave?.() === false) {
        return false;
      }
      const { export: defaults = {}, exportWriters } = context.options;
      const signal =
        context.host.exportSignal?.(defaults.signal) ?? defaults.signal;
      const file = exportFile(
        context,
        format,
        {
          ...defaults,
          scope: selection ? "selection" : defaults.scope,
          signal,
        },
        resolveExportWriters(exportWriters),
      );
      if (file === null) {
        return;
      }
      return context.host.saveFile(file) !== false;
    },
  };
}

/** A cell target that `isCellEditable` accepts, or `null`. */
function editableCell<Row>(context: Context<Row>): CellTarget | null {
  const { target } = context;
  return target.area === "cell" && isCellEditable(context.view, target)
    ? target
    : null;
}

/** What a copy built-in says about itself. */
interface CopyCommandSpec<Row> {
  readonly id: BuiltInCommandId;
  readonly label: (messages: GridMessages) => string;
  /** What it copies from here, or `null` where it does not show. */
  readonly request: (context: Context<Row>) => CopyRequest | null;
  /** Whether there is anything to copy, when that is cheaper to say than building the copy. */
  readonly isEnabled?: (context: Context<Row>) => boolean;
}

/**
 * The cell or row a cell target names — the copy a cell's menu offers, of
 * the cell or row it opened on.
 */
function cellRequest<Row>(
  context: Context<Row>,
  kind: "cell" | "row",
): CopyRequest | null {
  const { target } = context;
  if (target.area !== "cell") {
    return null;
  }
  return kind === "cell"
    ? { kind, rowId: target.rowId, columnId: target.columnId }
    : { kind, rowId: target.rowId };
}

/**
 * A built-in copying to the clipboard through the host, which writes the
 * text and HTML and says it did. Disabled where nothing would be copied —
 * a hidden or `exportable: false` column's cell, an empty selection — so
 * the item still says what is possible.
 */
function copyCommand<Row>({
  id,
  label,
  request,
  isEnabled,
}: CopyCommandSpec<Row>): GridCommand<Row> {
  function contentFor(context: Context<Row>) {
    const asked = request(context);
    return asked === null ? null : copyContent(context, asked);
  }
  return {
    id,
    label: ({ messages }) => label(messages),
    icon: "copy",
    isVisible: (context) => request(context) !== null,
    isEnabled: isEnabled ?? ((context) => contentFor(context) !== null),
    execute: (context) => {
      const content = contentFor(context);
      if (content !== null) {
        context.host.writeClipboard(content);
      }
    },
  };
}

/** A built-in moving a header's column to `pin`, hidden where it is already there. */
function pinCommand<Row>(
  id: BuiltInCommandId,
  pin: ColumnPin,
  label: (messages: GridMessages) => string,
): GridCommand<Row> {
  return columnCommand({
    id,
    label: ({ messages }) => label(messages),
    find: (context) => {
      const column = columnOn(context, ["header"]);
      return column !== null &&
        resolveColumnPin(column.column, context.state.columnPinning) !== pin
        ? column
        : null;
    },
    execute: (column, { actions }) => {
      actions.pinColumn(column.id, pin);
    },
  });
}

function sortCommand<Row>(direction: SortDirection): GridCommand<Row> {
  return columnCommand({
    id: direction === "asc" ? "sort.ascending" : "sort.descending",
    label: ({ messages }) =>
      direction === "asc" ? messages.sortAscending : messages.sortDescending,
    icon: direction === "asc" ? "sortAscending" : "sortDescending",
    find: sortableColumn,
    isChecked: (column, { state }) =>
      sortDirectionFor(state.columnSort, column.id) === direction,
    execute: (column, { actions }) => {
      actions.setColumnSort([{ columnId: column.id, direction }]);
    },
  });
}

/**
 * The grid's own commands, one per action its menus and toolbar offer —
 * sorting, grouping, hiding, pinning, fitting and choosing columns, selecting,
 * clearing, exporting, editing, copying and printing.
 * Labels come from `messages`, so they follow the grid's language.
 *
 * A function rather than a constant so each comes typed for the caller's
 * `Row`; the commands hold no state, and two calls build equal ones.
 */
export function builtInCommands<Row>(): readonly GridCommand<Row>[] {
  return [
    sortCommand("asc"),
    sortCommand("desc"),
    // Cleared rather than set, so the change reports this column — the one
    // the announcement names — rather than a key that moved up past it.
    columnCommand({
      id: "sort.clear",
      label: ({ messages }) => messages.clearSort,
      find: sortableColumn,
      isEnabled: (column, { state }) =>
        sortDirectionFor(state.columnSort, column.id) !== null,
      execute: (column, { actions }) => {
        actions.clearColumnSort(column.id);
      },
    }),
    {
      id: "sort.clearAll",
      label: ({ messages }) => messages.clearAllSorting,
      isVisible: (context) => isOn(context, ["grid", "toolbar", "header"]),
      isEnabled: ({ state }) => state.columnSort.length > 0,
      execute: ({ actions }) => {
        actions.setColumnSort([]);
      },
    },
    columnCommand({
      id: "group.add",
      label: (context) => context.messages.groupByColumn(columnName(context)),
      icon: "group",
      find: groupableColumn,
      execute: (column, { actions }) => {
        actions.toggleGroupBy(column.id);
      },
    }),
    // Toggled rather than set, so the change reports this column — the one
    // the announcement names — rather than the level that moved up.
    columnCommand({
      id: "group.remove",
      label: (context) => context.messages.removeGroupBy(columnName(context)),
      icon: "group",
      find: groupedColumn,
      execute: (column, { actions }) => {
        actions.toggleGroupBy(column.id);
      },
    }),
    {
      id: "group.clearAll",
      label: ({ messages }) => messages.ungroupAll,
      isVisible: (context) =>
        isOn(context, ["grid", "toolbar"]) && context.state.groupBy.length > 0,
      execute: ({ actions }) => {
        actions.setGroupBy([]);
      },
    },
    {
      id: "group.expandAll",
      label: ({ messages }) => messages.expandAllGroups,
      isVisible: (context) =>
        isOn(context, ["grid", "toolbar", "group", "cell"]) &&
        context.state.groupBy.length > 0,
      execute: ({ actions }) => {
        actions.expandAllGroups();
      },
    },
    {
      id: "group.collapseAll",
      label: ({ messages }) => messages.collapseAllGroups,
      isVisible: (context) =>
        isOn(context, ["grid", "toolbar", "group", "cell"]) &&
        context.state.groupBy.length > 0,
      execute: ({ actions }) => {
        actions.collapseAllGroups();
      },
    },
    columnCommand({
      id: "column.hide",
      label: ({ messages }) => messages.hideColumn,
      icon: "hide",
      find: hideableColumn,
      // The last column shown stays: a grid with none has no header left to
      // bring one back from.
      isEnabled: (column, { view }) =>
        view.columns.some((entry) => entry.id !== column.id),
      execute: (column, { actions }) => {
        actions.hideColumns([column.id]);
      },
    }),
    pinCommand("column.pinStart", "start", (messages) => messages.pinToStart),
    pinCommand("column.pinEnd", "end", (messages) => messages.pinToEnd),
    pinCommand("column.unpin", "none", (messages) => messages.unpinColumn),
    columnCommand({
      id: "column.autoFit",
      label: ({ messages }) => messages.autoFitColumn,
      icon: "autoFit",
      find: resizableColumn,
      execute: (column, { host }) => {
        host.autoFitColumns([column.id]);
      },
    }),
    {
      id: "column.autoFitAll",
      label: ({ messages }) => messages.autoFitAllColumns,
      icon: "autoFit",
      isVisible: (context) =>
        isOn(context, ["grid", "toolbar", "header"]) &&
        resizableColumnIds(context).length > 0,
      execute: (context) => {
        context.host.autoFitColumns(resizableColumnIds(context));
      },
    },
    // The target goes along, so the renderer opens the chooser where it was
    // asked for: beside the toolbar button, below the header, or at the
    // grid's corner for a call from nowhere in particular.
    {
      id: "column.choose",
      label: ({ messages }) => messages.chooseColumns,
      isVisible: (context) => isOn(context, ["grid", "toolbar", "header"]),
      execute: ({ host, target }) => {
        host.openPanel("columnChooser", target);
      },
    },
    // Opened below the header it was asked for, as the chooser is.
    columnCommand({
      id: "filter.open",
      label: ({ messages }) => messages.openFilter,
      find: filterableColumn,
      execute: (_column, { host, target }) => {
        host.openPanel("filter", target);
      },
    }),
    // Every entry about the column goes, whichever editor wrote it — or
    // none did, as with a predicate set in code — as applying an editor
    // replaces them all.
    columnCommand({
      id: "filter.clear",
      label: ({ messages }) => messages.clearColumnFilter,
      find: filterableColumn,
      isEnabled: (column, { state }) =>
        isColumnFiltered(state.filter, column.id),
      execute: (column, { actions, state }) => {
        actions.setFilter(
          state.filter.filter((entry) => !touchesColumn(entry, column.id)),
        );
      },
    }),
    {
      id: "selection.selectAllRows",
      label: ({ messages }) => messages.selectAllRows,
      isVisible: (context) =>
        isOn(context, ["grid", "cell"]) &&
        context.options.selectable?.rows === "multiple",
      isEnabled: ({ view }) => view.displayDataRows.length > 0,
      execute: ({ actions }) => {
        actions.selectAllRows();
      },
    },
    {
      id: "selection.clear",
      label: ({ messages }) => messages.clearSelection,
      isVisible: (context) =>
        isOn(context, ["grid", "cell", "header"]) &&
        isAnythingSelectable(context.options.selectable),
      isEnabled: ({ state }) =>
        state.rowSelection.length > 0 ||
        state.columnSelection.length > 0 ||
        state.cellSelection.kind !== "none",
      execute: ({ actions }) => {
        actions.clearSelection();
      },
    },
    {
      id: "filter.clearAll",
      label: ({ messages }) => messages.clearFilters,
      isVisible: (context) => isOn(context, ["grid", "toolbar", "header"]),
      isEnabled: ({ state }) => state.filter.length > 0,
      execute: ({ actions }) => {
        actions.setFilter([]);
      },
    },
    exportCommand({
      id: "export.csv",
      format: "csv",
      label: ({ exportCsv }) => exportCsv,
    }),
    exportCommand({
      id: "export.json",
      format: "json",
      label: ({ exportJson }) => exportJson,
    }),
    exportCommand({
      id: "export.xlsx",
      format: "xlsx",
      label: ({ exportXlsx }) => exportXlsx,
    }),
    exportCommand({
      id: "export.pdf",
      format: "pdf",
      label: ({ exportPdf }) => exportPdf,
    }),
    exportCommand({
      id: "exportSelection.csv",
      format: "csv",
      label: ({ exportSelectionCsv }) => exportSelectionCsv,
      selection: true,
    }),
    exportCommand({
      id: "exportSelection.json",
      format: "json",
      label: ({ exportSelectionJson }) => exportSelectionJson,
      selection: true,
    }),
    exportCommand({
      id: "exportSelection.xlsx",
      format: "xlsx",
      label: ({ exportSelectionXlsx }) => exportSelectionXlsx,
      selection: true,
    }),
    exportCommand({
      id: "exportSelection.pdf",
      format: "pdf",
      label: ({ exportSelectionPdf }) => exportSelectionPdf,
      selection: true,
    }),
    // Shown only on a cell an edit could start on, so a grid with no
    // editable column lists nothing new.
    {
      id: "edit.cell",
      label: ({ messages }) => messages.editCell,
      shortcut: "F2",
      isVisible: (context) => editableCell(context) !== null,
      execute: (context) => {
        const target = editableCell(context);
        if (target !== null) {
          context.actions.startCellEdit(target);
        }
      },
    },
    copyCommand({
      id: "copy.cell",
      label: ({ copyCell }) => copyCell,
      request: (context) => cellRequest(context, "cell"),
    }),
    copyCommand({
      id: "copy.row",
      label: ({ copyRow }) => copyRow,
      request: (context) => cellRequest(context, "row"),
    }),
    // Shown wherever the grid as a whole is asked for, as the exports are,
    // once anything can be selected; enabled once something is.
    copyCommand({
      id: "copy.selection",
      label: ({ copySelection }) => copySelection,
      request: (context) =>
        isOn(context, EXPORT_AREAS) &&
        isAnythingSelectable(context.options.selectable)
          ? { kind: "selection" }
          : null,
      isEnabled: canCopySelection,
    }),
    // Shown where the exports are, under the grid's `print` defaults. A grid
    // with no rows still prints its header; one with no columns, nothing.
    {
      id: "print",
      label: ({ messages }) => messages.print,
      icon: "print",
      isVisible: (context) => isOn(context, EXPORT_AREAS),
      isEnabled: ({ view }) => view.columns.length > 0,
      execute: (context) => {
        const { print: options = {} } = context.options;
        context.host.print(exportPrintDocument(context, options), options);
      },
    },
  ];
}
