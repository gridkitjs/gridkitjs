import {
  Fragment,
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
} from "react";
import {
  bodyFocus,
  isCellEditable,
  type AggregateState,
  type DisplayRow,
  type FormatLocale,
  type GridMessages,
  type GridOptions,
  type GroupAggregateDisplay,
  type ResolvedRow,
  type RowPointerEvent,
  type SelectedCellRef,
} from "@gridkitjs/core";
import { intentOf } from "@gridkitjs/core/renderer";
import {
  bodyCellFrom,
  bodyRowFrom,
  groupRowFrom,
  type BodyCellTarget,
} from "@gridkitjs/dom";
import type {
  ColumnDefinition,
  EmptyTemplateContext,
  InfiniteScrollConfig,
  ReactRenderSlots,
  ResolvedColumn,
} from "../DataGrid";
import {
  focusedColumnInRow,
  type GridNavigationApi,
} from "../useGridNavigation";
import type { DataGridController } from "../useGridController";
import { startDraftForKey } from "../cellEditor/editKeys";
import {
  editsInDateEditor,
  loadDateEditors,
} from "../cellEditor/loadDateEditors";
import {
  isInEditingCell,
  isPressBesideEditorControls,
} from "../cellEditor/editorTargets";
import type { RowVirtualizerApi } from "../useRowVirtualizer";
import { isControlKey, isKeyActivatedControl } from "../controlKeys";
import { isOwnEvent } from "../isOwnEvent";
import { createRowPropsResolver } from "../rowProps";
import {
  keyboardSelectIntent,
  type GridSelectionApi,
} from "../useGridSelection";
import GridEmptyRow from "./GridEmptyRow";
import GridGroupRow from "./GridGroupRow";
import GridGroupSummaryRow from "./GridGroupSummaryRow";
import GridRow from "./GridRow";

interface GridBodyProps<Row> {
  columns: readonly ResolvedColumn<Row>[];
  /** Every column's definition by id, hidden ones included — a grid may group or aggregate by a column it does not show. */
  definitions: ReadonlyMap<string, ColumnDefinition<Row>>;
  rows: readonly DisplayRow<Row>[];
  /** The column being resized, so its cells outline with its header. */
  activeColumnId: string | null;
  nav: GridNavigationApi;
  selection: GridSelectionApi;
  /** What a group header expands or collapses, and what the cell being edited reads and writes. */
  controller: DataGridController<Row>;
  /** The cell being edited, or `null` — see `useEditedCell`. */
  editedCell: SelectedCellRef | null;
  /** Where its editor hands focus when the grid ends the edit — see `useFocusTabStopWhenDrawn`. */
  focusTabStop: () => void;
  /** Active aggregates. Empty when none are active. */
  aggregates: AggregateState<Row>;
  /** Where a group's aggregates render — inline in its header, or as its own summary row. */
  groupAggregateDisplay: GroupAggregateDisplay;
  /** Windows `rows` down to the rows near the current scroll position, and the row kept drawn outside them. `null` when `virtualized` is off, in which case every row of `rows` renders exactly as it always has. */
  virtualRange: RowVirtualizerApi | null;
  /** Renders a sentinel row (and, while loading, a loading row) as the last child of `<tbody>` when set. `undefined` renders neither. */
  infiniteScroll: InfiniteScrollConfig | undefined;
  /** Ref the sentinel row attaches to — owned and observed by `DataGrid.tsx`'s `useInfiniteScroll`, not by this component. */
  sentinelRef: RefObject<HTMLTableRowElement | null>;
  /** Draws the empty message in place of the rows when set; `null` while there are rows to show, or infinite scroll can still load some. */
  empty: EmptyTemplateContext | null;
  emptyTemplate: ReactRenderSlots<Row>["emptyTemplate"];
  /** The scroll area's inner width, for the empty message; `null` until measured. */
  viewportWidth: number | null;
  /** The grid's `locale`, which every cell and aggregate without a template is formatted for. */
  locale: FormatLocale;
  getRowProps: GridOptions<Row>["getRowProps"];
  onRowClick: GridOptions<Row>["onRowClick"];
  onRowDoubleClick: GridOptions<Row>["onRowDoubleClick"];
  messages: GridMessages;
  /** Whether a data cell, or a group row, opens the grid's context menu — for their `aria-keyshortcuts`. */
  cellMenu: boolean;
  groupMenu: boolean;
}

/** A data row's cell an event happened in, and the row's id. */
interface DataCellHit {
  readonly position: BodyCellTarget;
  readonly rowId: string;
}

/**
 * A row the body draws, with the spacers drawn just before and after it:
 * none, except for the row kept outside the virtual window, which stands
 * between the two halves of its side's spacer.
 */
interface DrawnRow<Row> {
  readonly entry: DisplayRow<Row>;
  readonly spaceBefore: number;
  readonly spaceAfter: number;
}

/** The rows the body draws, and the spacers before and after them all. */
interface DrawnRows<Row> {
  readonly leadingSpace: number;
  readonly rows: readonly DrawnRow<Row>[];
  readonly trailingSpace: number;
}

function unspaced<Row>(entry: DisplayRow<Row>): DrawnRow<Row> {
  return { entry, spaceBefore: 0, spaceAfter: 0 };
}

/**
 * What the body draws of `rows`: every one while `virtualRange` is `null`;
 * otherwise its window between two spacers, and the row it keeps outside
 * the window in place of the spacer on that side.
 */
function drawnRows<Row>(
  rows: readonly DisplayRow<Row>[],
  virtualRange: RowVirtualizerApi | null,
): DrawnRows<Row> {
  if (virtualRange === null) {
    return { leadingSpace: 0, rows: rows.map(unspaced), trailingSpace: 0 };
  }
  const { startIndex, endIndex, offsetBefore, offsetAfter, kept } =
    virtualRange;
  const windowRows = rows.slice(startIndex, endIndex + 1).map(unspaced);
  const keptEntry = kept === null ? undefined : rows[kept.index];
  if (kept === null || keptEntry === undefined) {
    return {
      leadingSpace: offsetBefore,
      rows: windowRows,
      trailingSpace: offsetAfter,
    };
  }
  const keptRow = {
    entry: keptEntry,
    spaceBefore: kept.spaceBefore,
    spaceAfter: kept.spaceAfter,
  };
  return kept.index < startIndex
    ? {
        leadingSpace: 0,
        rows: [keptRow, ...windowRows],
        trailingSpace: offsetAfter,
      }
    : {
        leadingSpace: offsetBefore,
        rows: [...windowRows, keptRow],
        trailingSpace: 0,
      };
}

/** A row's React key: its row id, or its group's. */
function keyOf<Row>(entry: DisplayRow<Row>): string {
  switch (entry.kind) {
    case "data":
      return entry.rowId;
    case "group-summary":
      return `${entry.groupId}-summary`;
    case "group":
      return entry.groupId;
  }
}

/**
 * A spacer standing in for rows the virtualizer has not mounted.
 * `aria-hidden` and carrying neither `data-gridkit-column` nor
 * `data-gridkit-group`/`data-gridkit-row-index`, so `bodyCellFrom`/
 * `groupRowFrom` never mistake it for a real row — it exists purely to give
 * the browser's scrollbar the correct total height and thumb position, the
 * same way `GridFooter`'s `<tfoot>` isn't a "row" to any of this grid's own
 * row-counting logic.
 */
function SpacerRow({ height }: { readonly height: number }) {
  return (
    <tr aria-hidden="true">
      <td style={{ height, padding: 0, border: "none" }} />
    </tr>
  );
}

/**
 * Events are delegated to the body rather than bound per cell, which is what
 * lets `GridRow` be memoised: a handler rebuilt each render is a prop that
 * changes each render, and one reaching every row would defeat the boundary
 * entirely.
 */
export default function GridBody<Row>({
  columns,
  definitions,
  rows,
  activeColumnId,
  nav,
  selection,
  controller,
  editedCell,
  focusTabStop,
  aggregates,
  groupAggregateDisplay,
  virtualRange,
  infiniteScroll,
  sentinelRef,
  empty,
  emptyTemplate,
  viewportWidth,
  locale,
  getRowProps,
  onRowClick,
  onRowDoubleClick,
  messages,
  cellMenu,
  groupMenu,
}: GridBodyProps<Row>) {
  const { selectedCell, rowMode, cellMode, toggleOnClick } = selection;
  const editsDates = columns.some(({ column }) => editsInDateEditor(column));
  useEffect(() => {
    if (editsDates) {
      void loadDateEditors();
    }
  }, [editsDates]);
  // Every row of `rows` with no spacers while `virtualized` is off, which
  // reproduces today's output exactly.
  const drawn = drawnRows(rows, virtualRange);
  const { booleanTrue, booleanFalse, blankGroupValue } = messages;
  // Keyed on the strings rather than `messages`, so the memoised rows hold
  // still under a `messages` object rebuilt on every render.
  const cellMessages = useMemo(
    () => ({ booleanTrue, booleanFalse, blankGroupValue }),
    [booleanTrue, booleanFalse, blankGroupValue],
  );
  const [resolveRowProps] = useState(() => createRowPropsResolver<Row>());
  const rowPropsOf = resolveRowProps(
    drawn.rows
      .map(({ entry }) => entry)
      .filter((entry): entry is ResolvedRow<Row> => entry.kind === "data"),
    getRowProps,
  );

  /** The row and cell an event addresses, resolved once for every handler. */
  function targetOf(target: EventTarget): DataCellHit | null {
    const position = bodyCellFrom(target);
    const entry = position === null ? undefined : rows[position.rowIndex];
    if (position === null || entry?.kind !== "data") {
      return null;
    }
    return { position, rowId: entry.rowId };
  }

  function cellRefOf(found: DataCellHit): SelectedCellRef {
    return { rowId: found.rowId, columnId: found.position.columnId };
  }

  /**
   * Starts an edit of the focused cell `found` when `event` is a key that
   * starts one there (`startDraftForKey`), and says whether it did. On a
   * cell that cannot be edited it starts none, and the key does what it
   * did before.
   */
  function startEditByKey(
    event: ReactKeyboardEvent,
    found: DataCellHit,
  ): boolean {
    const column = definitions.get(found.position.columnId);
    const draft =
      column === undefined
        ? null
        : startDraftForKey(
            {
              key: event.key,
              ctrlKey: event.ctrlKey,
              metaKey: event.metaKey,
              altKey: event.altKey,
              shiftKey: event.shiftKey,
              isComposing: event.nativeEvent.isComposing,
            },
            column,
          );
    return draft !== null && controller.startCellEdit(cellRefOf(found), draft);
  }

  function select(
    rowId: string,
    columnId: string,
    modifiers: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean },
  ): void {
    // Independent of each other: selecting a cell says nothing about its row,
    // so a grid with both on reports both. `toggleOnClick` is the rows' own.
    if (rowMode !== false) {
      selection.selectRow(rowId, intentOf(modifiers, { toggleOnClick }));
    }
    if (cellMode !== false) {
      selection.selectCell({ rowId, columnId }, intentOf(modifiers));
    }
  }

  /**
   * What `onRowClick`/`onRowDoubleClick` are told of a pointer event on a
   * data row — `null` off one, a group header included. Unlike `targetOf`
   * it needs no cell: the row alone is enough to report.
   */
  function rowPointerEventOf(
    event: ReactMouseEvent,
  ): RowPointerEvent<Row> | null {
    const target = bodyRowFrom(event.target);
    const entry = target === null ? undefined : rows[target.rowIndex];
    if (target === null || entry?.kind !== "data") {
      return null;
    }
    return {
      row: entry,
      columnId: target.columnId,
      native: {
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        button: event.button,
      },
    };
  }

  function reportRowPointer(
    event: ReactMouseEvent,
    callback: ((event: RowPointerEvent<Row>) => void) | undefined,
  ): void {
    if (callback === undefined) return;
    const pointer = rowPointerEventOf(event);
    if (pointer !== null) {
      callback(pointer);
    }
  }

  /** One row of `rows`, keyed by the fragment around it (`keyOf`). */
  function drawRow(entry: DisplayRow<Row>) {
    switch (entry.kind) {
      case "data": {
        const rowProps = rowPropsOf(entry.rowId);
        return (
          <GridRow<Row>
            ref={virtualRange?.measureRow(entry.rowIndex)}
            columns={columns}
            rowId={entry.rowId}
            row={entry.row}
            rowIndex={entry.rowIndex}
            datasetIndex={entry.datasetIndex}
            groupLevel={entry.groupPosition?.level}
            groupPosition={entry.groupPosition?.position}
            groupSetSize={entry.groupPosition?.setSize}
            activeColumnId={activeColumnId}
            selectedColumnIds={selection.selectedColumnIds}
            selected={selection.selectedRowIds.has(entry.rowId)}
            /*
             * Narrowed to this row before it crosses the boundary, so
             * that moving the selected cell re-renders the two rows it
             * moved between rather than all of them.
             */
            selectedColumnId={
              selectedCell.kind === "cell" && selectedCell.rowId === entry.rowId
                ? selectedCell.columnId
                : null
            }
            focusedColumnIndex={focusedColumnInRow(nav.focus, entry.rowIndex)}
            rowsSelectable={rowMode !== false}
            cellsSelectable={cellMode !== false}
            contextMenu={cellMenu}
            locale={locale}
            cellMessages={cellMessages}
            rowClassName={rowProps.className}
            rowAttributes={rowProps.attributes}
            // Narrowed to this row too, so an edit starting or ending
            // re-renders the row it is in alone.
            editingColumnId={
              editedCell?.rowId === entry.rowId ? editedCell.columnId : null
            }
            controller={controller}
            focusTabStop={focusTabStop}
          />
        );
      }

      case "group-summary":
        return (
          <GridGroupSummaryRow<Row>
            ref={virtualRange?.measureRow(entry.rowIndex)}
            groupId={entry.groupId}
            level={entry.level}
            rowIndex={entry.rowIndex}
            datasetIndex={entry.datasetIndex}
            results={entry.aggregates}
            aggregates={aggregates}
            columns={columns}
            locale={locale}
            cellMessages={cellMessages}
          />
        );

      case "group":
        return (
          <GridGroupRow
            ref={virtualRange?.measureRow(entry.rowIndex)}
            columnCount={columns.length}
            groupId={entry.groupId}
            level={entry.level}
            // A grouping by a column the grid does not have reads its value
            // by its kind alone.
            groupColumn={
              definitions.get(entry.columnId) ?? { field: entry.columnId }
            }
            value={entry.value}
            expanded={entry.expanded}
            count={entry.count}
            rowIndex={entry.rowIndex}
            datasetIndex={entry.datasetIndex}
            posinset={entry.position}
            setsize={entry.setSize}
            // Inline rendering only under "inline" display — under "row",
            // the group's own summary row (above) already shows these, and
            // showing them twice would be redundant.
            aggregates={groupAggregateDisplay === "inline" ? aggregates : []}
            results={entry.aggregates}
            definitions={definitions}
            locale={locale}
            cellMessages={cellMessages}
            // Ignores `nav.focus.columnIndex`: with only one cell in this
            // row, whether it holds the tab stop depends on `rowIndex`
            // alone.
            focused={focusedColumnInRow(nav.focus, entry.rowIndex) !== null}
            contextMenu={groupMenu}
          />
        );

      default:
        return entry satisfies never;
    }
  }

  return (
    <tbody
      // The rowgroup is the scrolling element around the body's table.
      role="presentation"
      className="gridkit-grid-body"
      onFocus={(event) => {
        const group = groupRowFrom(event.target);
        if (group !== null) {
          // One cell for the whole row — see `focused` in `drawRow`.
          nav.focusCell(bodyFocus(group.rowIndex, 0));
          return;
        }
        const found = targetOf(event.target);
        if (found === null) return;
        nav.focusCell(
          bodyFocus(found.position.rowIndex, found.position.columnIndex),
        );
      }}
      onMouseDown={(event) => {
        if (isPressBesideEditorControls(event.target)) {
          event.preventDefault();
        }
      }}
      onClick={(event) => {
        if (isKeyActivatedControl(event) || isInEditingCell(event.target)) {
          return;
        }
        const group = groupRowFrom(event.target);
        if (group !== null) {
          controller.toggleGroupExpansion(group.groupId);
          return;
        }
        const found = targetOf(event.target);
        // The second click of a double-click that starts an edit selects
        // nothing more: under `toggleOnClick` it would take the first's back.
        if (
          found !== null &&
          !(
            event.detail > 1 &&
            isCellEditable(controller.getView(), cellRefOf(found))
          )
        ) {
          select(found.rowId, found.position.columnId, event);
        }
        // After selecting, so a handler reading the selection sees this
        // click's.
        reportRowPointer(event, onRowClick);
      }}
      onDoubleClick={(event) => {
        if (isInEditingCell(event.target)) return;
        const found = targetOf(event.target);
        // A double-click on an editable cell edits it, and is not reported
        // as the row's.
        if (found !== null && controller.startCellEdit(cellRefOf(found))) {
          return;
        }
        reportRowPointer(event, onRowDoubleClick);
      }}
      onKeyDown={(event) => {
        if (!isOwnEvent(event) || isControlKey(event)) return;
        const group = groupRowFrom(event.target);
        if (group !== null) {
          // One cell spans every column, so there is nothing to move within —
          // left/right stay a no-op rather than silently moving `nav`'s
          // stored column index off of a cell this row doesn't have.
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            return;
          }
          if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            controller.toggleGroupExpansion(group.groupId);
            return;
          }
          nav.onKeyDown(event);
          return;
        }

        const found = targetOf(event.target);
        if (found !== null && startEditByKey(event, found)) {
          event.preventDefault();
          return;
        }
        // Space builds a selection up and Enter replaces it, matching the
        // Ctrl-click and the plain click they stand in for.
        if (event.key === " " || event.key === "Enter") {
          if (found === null) return;
          // Taken whether or not anything is selectable: Space would otherwise
          // scroll the grid out from under the focused cell.
          event.preventDefault();
          select(
            found.rowId,
            found.position.columnId,
            keyboardSelectIntent(event),
          );
          return;
        }
        nav.onKeyDown(event);
      }}
    >
      {drawn.leadingSpace > 0 && <SpacerRow height={drawn.leadingSpace} />}
      {drawn.rows.map(({ entry, spaceBefore, spaceAfter }) => (
        // One fragment per row, holding its spacers, so a row moving between
        // the window and the place it is kept at stays the same element.
        <Fragment key={keyOf(entry)}>
          {spaceBefore > 0 && <SpacerRow height={spaceBefore} />}
          {drawRow(entry)}
          {spaceAfter > 0 && <SpacerRow height={spaceAfter} />}
        </Fragment>
      ))}
      {empty !== null && (
        <GridEmptyRow
          columnCount={columns.length}
          viewportWidth={viewportWidth}
        >
          {emptyTemplate
            ? emptyTemplate(empty)
            : empty.filtered
              ? messages.noMatchingRows
              : messages.noRows}
        </GridEmptyRow>
      )}
      {drawn.trailingSpace > 0 && <SpacerRow height={drawn.trailingSpace} />}
      {/*
       * Presentational, like the spacer rows above: neither carries
       * `data-gridkit-row-index`/`data-gridkit-column`, so `bodyCellFrom`/
       * `groupRowFrom` never match them, and neither is part of `rows` (the
       * array `aria-rowcount` and `useGridNavigation`'s `rowCount` are
       * computed from in `DataGrid.tsx`), so both are already excluded from
       * row counting and keyboard navigation without any extra check here.
       */}
      {infiniteScroll?.hasMore && (
        <>
          {infiniteScroll.isLoadingMore === true && (
            <tr aria-hidden="true" className="gridkit-grid-loading-row">
              <td
                colSpan={columns.length}
                className="gridkit-grid-loading-cell"
              >
                {infiniteScroll.loadingTemplate
                  ? infiniteScroll.loadingTemplate()
                  : messages.loadingMore}
              </td>
            </tr>
          )}
          <tr
            aria-hidden="true"
            ref={sentinelRef}
            className="gridkit-grid-sentinel-row"
          >
            <td
              colSpan={columns.length}
              style={{ padding: 0, border: "none" }}
            />
          </tr>
        </>
      )}
    </tbody>
  );
}
