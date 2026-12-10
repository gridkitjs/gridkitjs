import {
  accessDotted,
  formatCellValue,
  type FormatLocale,
  type GridMessages,
} from "@gridkitjs/core";
import { isColumnEditable } from "@gridkitjs/core/renderer";
import { memo, type Ref } from "react";
import type { ResolvedColumn } from "../DataGrid";
import { ariaAttr } from "../ariaAttr";
import CellEditor from "../cellEditor/CellEditor";
import { classNames } from "../classNames";
import { pinnedCellClassNames, pinnedCellStyle } from "../pinnedCell";
import type { RowAttributes } from "../rowProps";
import { textAlignFor } from "../textAlign";
import type { DataGridController } from "../useGridController";
import { tabIndexFor } from "../useGridNavigation";

interface GridRowProps<Row> {
  columns: readonly ResolvedColumn<Row>[];
  rowId: string;
  row: Row;
  rowIndex: number;
  /** This row's absolute position in the whole dataset, unaffected by which page is showing — see `CellTemplateContext.datasetIndex`. */
  datasetIndex: number;
  /**
   * The row's `groupPosition` fields, for `aria-level`, `aria-posinset` and
   * `aria-setsize`; `undefined` in an ungrouped grid. Scalars rather than the
   * object, which regrouping rebuilds for every row and would defeat `memo`.
   */
  groupLevel: number | undefined;
  groupPosition: number | undefined;
  groupSetSize: number | undefined;
  /** The column being resized, so its cells outline with its header. */
  activeColumnId: string | null;
  selectedColumnIds: ReadonlySet<string>;
  selected: boolean;
  /** Which of this row's cells is the selected one, if any. */
  selectedColumnId: string | null;
  /** Which of this row's cells holds the grid's tab stop, if any. */
  focusedColumnIndex: number | null;
  rowsSelectable: boolean;
  cellsSelectable: boolean;
  /** Whether a cell opens the grid's context menu, which its `aria-keyshortcuts` says. */
  contextMenu: boolean;
  /** The grid's `locale`, which a cell without a template is formatted for. */
  locale: FormatLocale;
  /** A boolean cell's words, from `messages` — memoised on the two strings by `GridBody`. */
  cellMessages: Pick<GridMessages, "booleanTrue" | "booleanFalse">;
  /** The class `getRowProps` gave this row, `""` for none. */
  rowClassName: string;
  /** The `data-*` attributes `getRowProps` gave this row — the same object while they read the same, so they do not defeat `memo`. */
  rowAttributes: RowAttributes;
  /** Which of this row's cells is being edited, if any. */
  editingColumnId: string | null;
  /** What the editor of a cell being edited reads its draft from and writes it to. */
  controller: DataGridController<Row>;
  /** Where that editor hands focus when the grid ends its edit — see `useFocusTabStopWhenDrawn`. */
  focusTabStop: () => void;
  ref?: Ref<HTMLTableRowElement> | undefined;
}

/**
 * A body cell's `aria-keyshortcuts`: Space and Enter select a selectable
 * cell, Enter and F2 edit an editable one, and Shift+F10 opens the menu.
 * The ContextMenu key needs no mention: it says what it does on its face.
 */
function cellShortcuts(
  selectable: boolean,
  editable: boolean,
  contextMenu: boolean,
): string {
  return [
    selectable ? "Space" : "",
    selectable || editable ? "Enter" : "",
    editable ? "F2" : "",
    contextMenu ? "Shift+F10" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function GridRowComponent<Row>({
  columns,
  rowId,
  row,
  rowIndex,
  datasetIndex,
  groupLevel,
  groupPosition,
  groupSetSize,
  activeColumnId,
  selectedColumnIds,
  selected,
  selectedColumnId,
  focusedColumnIndex,
  rowsSelectable,
  cellsSelectable,
  contextMenu,
  locale,
  cellMessages,
  rowClassName,
  rowAttributes,
  editingColumnId,
  controller,
  focusTabStop,
  ref,
}: GridRowProps<Row>) {
  return (
    <tr
      // First, so the grid's own attributes below win over one of the same
      // name: `GridBody` finds rows by them.
      {...rowAttributes}
      ref={ref}
      role="row"
      // Two past the index: rows are counted from one, and the header is the
      // first of them. Built from `datasetIndex` rather than the
      // page-relative `rowIndex`, so a paginated grid still reports each
      // row's true position in the whole dataset — the two only diverge once
      // pagination is on.
      aria-rowindex={datasetIndex + 2}
      // This row's position in the full (unsliced) rows array — read by
      // `GridBody`'s event delegation (`bodyCellFrom`) instead of the DOM's own
      // `sectionRowIndex`, which under virtualization no longer matches a
      // row's array position once a leading spacer `<tr>` shifts it.
      data-gridkit-row-index={rowIndex}
      // The row's identity, for a test or a script to find it by however it
      // has moved — the index above changes with every sort.
      data-gridkit-row-id={rowId}
      // One-based, where `groupLevel` counts from zero as a group row's does.
      aria-level={groupLevel === undefined ? undefined : groupLevel + 1}
      aria-posinset={groupPosition}
      aria-setsize={groupSetSize}
      // Omitted rather than `false` when rows cannot be selected, which would
      // otherwise have every row announce that it is not.
      {...ariaAttr(rowsSelectable, "aria-selected", selected)}
      className={classNames(
        "gridkit-grid-row",
        selected ? "is-selected" : "",
        rowClassName,
      )}
    >
      {columns.map((entry, columnIndex) => {
        const { id, column, alignment } = entry;
        // Resolved either way, so a template never has to walk the field path
        // a second time.
        const value = accessDotted(row, column.field);
        const cellSelected = id === selectedColumnId;
        const editing = id === editingColumnId;
        const shortcuts = cellShortcuts(
          cellsSelectable,
          isColumnEditable(column, row),
          contextMenu,
        );
        const content = column.cellTemplate
          ? column.cellTemplate({
              value,
              row,
              rowIndex,
              datasetIndex,
              rowId,
              selected,
            })
          : formatCellValue(value, column, locale, row, cellMessages);

        return (
          <td
            key={id}
            role="gridcell"
            data-gridkit-column={id}
            aria-colindex={columnIndex + 1}
            tabIndex={tabIndexFor(columnIndex, focusedColumnIndex)}
            {...ariaAttr(cellsSelectable, "aria-selected", cellSelected)}
            {...ariaAttr(shortcuts !== "", "aria-keyshortcuts", shortcuts)}
            className={classNames(
              "gridkit-grid-cell",
              id === activeColumnId ? "is-resizing" : "",
              cellSelected || selectedColumnIds.has(id) ? "is-selected" : "",
              column.wrap?.cells ? "is-wrapped" : "",
              editing ? "is-editing" : "",
              pinnedCellClassNames(entry),
              column.cellClassName ?? "",
            )}
            style={{
              textAlign: textAlignFor(alignment),
              ...pinnedCellStyle(entry),
            }}
          >
            {editing ? (
              <>
                {/*
                 * The cell's own content stays, inert and out of the
                 * accessibility tree, under the editor drawn over it, so the
                 * cell and its row keep the size it gives them.
                 */}
                <span inert>{content}</span>
                <CellEditor<Row>
                  controller={controller}
                  columnId={id}
                  column={column}
                  rowId={rowId}
                  row={row}
                  value={value}
                  locale={locale}
                  focusTabStop={focusTabStop}
                />
              </>
            ) : (
              content
            )}
          </td>
        );
      })}
    </tr>
  );
}

/**
 * Selection lives at the top of the grid, so any change to it re-renders the
 * whole body — without this boundary a click would rebuild every cell of every
 * row rather than the one or two rows that changed.
 *
 * Every prop above is a scalar or already memoised for that reason, and no
 * handler reaches here at all: the body delegates its events, so a row has
 * nothing to compare that changes each render. `focusTabStop`, the one
 * function, keeps its identity for the grid's whole life.
 *
 * `memo` erases the type parameter, and the cast puts it back — the standard
 * price of memoising a generic component.
 */
const GridRow = memo(GridRowComponent) as typeof GridRowComponent;

export default GridRow;
