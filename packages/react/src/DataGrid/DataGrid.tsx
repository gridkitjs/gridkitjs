import {
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";
import {
  headerFocus,
  resolveColumnHeaderText,
  resolveColumnPin,
  resolveMessages,
  resolveRows,
  type ColumnDefinition as CoreColumnDefinition,
  type DataColumn as CoreDataColumn,
  type ResolvedColumn as CoreResolvedColumn,
  type AggregateResults,
  type AggregateState,
  type Borders,
  type ColumnOrderState,
  type ColumnPin,
  type ColumnPinningState,
  type ColumnSizingState,
  type ColumnSortState,
  type ColumnVisibilityState,
  type DataMode,
  type DisplayRow,
  type FilterState,
  type GridCommandTarget,
  type GridContextMenuTarget,
  type GridOptions,
  type GridState,
  type GridView,
  type GroupByBarVisibility,
  type GroupByState,
  type GroupExpansionState,
  type HoverableConfig,
  type PaginationState,
  type PaginationUnit,
  type ResizeMode,
  type ResolvedRow,
  type CellEditState,
  type CellSelectionState,
  type SelectedCell as CoreSelectedCell,
  type SelectedCellRef,
  type SelectedColumn as CoreSelectedColumn,
  type SelectionState,
  type CellSelectEvent as CoreCellSelectEvent,
  type CellSelectionChangeEvent as CoreCellSelectionChangeEvent,
  type ColumnSelectEvent as CoreColumnSelectEvent,
  type ColumnSelectionChangeEvent as CoreColumnSelectionChangeEvent,
  type ColumnsSelectEvent as CoreColumnsSelectEvent,
  type SelectionCallbacks as CoreSelectionCallbacks,
  type SerializedGridState,
  type GridFocus,
} from "@gridkitjs/core";
import {
  moveColumnInPinGroup,
  pinnedWidths,
  totalColumnWidth,
} from "@gridkitjs/core/renderer";
import { keyOrigin, type ColumnDropTarget } from "@gridkitjs/dom";
import GridColgroup from "./components/GridColgroup";
import GridHeader from "./components/GridHeader";
import GridBody from "./components/GridBody";
import GridFooter from "./components/GridFooter";
import GridLoadingOverlay from "./components/GridLoadingOverlay";
import GridPager from "./components/GridPager";
import GroupByBar from "./components/GroupByBar";
import { announcedCallbacks } from "./announcedCallbacks";
import { ariaAttr } from "./ariaAttr";
import { isInCellEditor } from "./cellEditor/editorTargets";
import {
  useAnnounceCellEditRefusals,
  useEditedCell,
  useFocusTabStopWhenDrawn,
} from "./cellEditor/useCellEdit";
import { classNames } from "./classNames";
import useGridCopy from "./clipboard/useGridCopy";
import useGridCommands from "./commands/useGridCommands";
import GridContextMenu from "./contextMenu/GridContextMenu";
import useContextMenu from "./contextMenu/useContextMenu";
import { exportApi, type GridExportApi } from "./export/exportApi";
import { isControlKey } from "./controlKeys";
import { isOwnEvent } from "./isOwnEvent";
import useGridOverlay from "./overlay/useGridOverlay";
import GridPanels from "./panels/GridPanels";
import { panelApi, type GridPanelApi } from "./panels/panelApi";
import { printApi, type GridPrintApi } from "./print/printApi";
import useGridPanels from "./panels/useGridPanels";
import GridToolbar from "./toolbar/GridToolbar";
import useColumnDrag from "./useColumnDrag";
import useColumnResize from "./useColumnResize";
import useElementHeight from "./useElementHeight";
import useElementWidth from "./useElementWidth";
import useGridController, {
  type DataGridController,
} from "./useGridController";
import useGridNavigation from "./useGridNavigation";
import useGridSelection from "./useGridSelection";
import useInfiniteScroll from "./useInfiniteScroll";
import useLiveAnnouncer from "./useLiveAnnouncer";
import useRowVirtualizer from "./useRowVirtualizer";

/**
 * A column whose header and cells may render arbitrary React content.
 * @gridkitjs/core stays framework-agnostic and so leaves that output type open;
 * this is the binding React consumers want, and the one they should import.
 */
export type ColumnDefinition<Row> = CoreColumnDefinition<Row, ReactNode>;

/** A column paired with the width it renders at. */
export type ResolvedColumn<Row> = CoreResolvedColumn<Row, ReactNode>;

/** A column paired with its id, hidden or not — what `getDataColumns()` lists. */
export type DataColumn<Row> = CoreDataColumn<Row, ReactNode>;

/**
 * The selection payloads, bound to React's node type for the same reason
 * `ColumnDefinition` is: they carry a resolved column, whose label is whatever
 * a `headerTemplate` returned.
 *
 * The row payloads name no node type at all and so are re-exported from
 * `@gridkitjs/core` as they are.
 */
export type SelectedColumn<Row> = CoreSelectedColumn<Row, ReactNode>;
export type SelectedCell<Row> = CoreSelectedCell<Row, ReactNode>;
export type ColumnSelectEvent<Row> = CoreColumnSelectEvent<Row, ReactNode>;
export type ColumnsSelectEvent<Row> = CoreColumnsSelectEvent<Row, ReactNode>;
export type ColumnSelectionChangeEvent<Row> = CoreColumnSelectionChangeEvent<
  Row,
  ReactNode
>;
export type CellSelectEvent<Row> = CoreCellSelectEvent<Row, ReactNode>;
export type CellSelectionChangeEvent<Row> = CoreCellSelectionChangeEvent<
  Row,
  ReactNode
>;
export type SelectionCallbacks<Row> = CoreSelectionCallbacks<Row, ReactNode>;

/**
 * Imperative handle for a mounted `DataGrid`, reached via its `ref` prop:
 * the grid's DOM nodes, getters for its live state, the actions every grid
 * ref carries (focus, select all, scroll-to), and a setter for every slice of
 * state, for a toolbar, a saved layout or a test to drive it from outside.
 *
 * Every getter reads the grid's state at call time, so a read straight after
 * an action sees its result. Every setter changes the grid as the user's own
 * interaction would: it fires the slice's `on*Change` callback, and, for a
 * slice held through a controlled prop, only asks. `subscribe` is the
 * notify channel for state that changes; the `use*State` hooks, such as
 * `usePaginationState`, are built on it.
 */
export interface DataGridApi<Row>
  extends GridExportApi, GridPrintApi, GridPanelApi {
  /**
   * The grid's root element, `.gridkit-data-grid-viewport`. The tables
   * scroll inside it, in `.gridkit-data-grid-tables`, not on it.
   */
  readonly element: HTMLDivElement | null;
  /**
   * The grid's row-area `<table>` element — the one holding `<tbody>`. The
   * header and, when aggregates are active, footer render as their own
   * sibling `<table>`s outside this one; use `element` to reach the whole
   * grid instead.
   */
  readonly table: HTMLTableElement | null;

  /** Rows as currently filtered and sorted — what's rendered, ungrouped. */
  getRows(): readonly ResolvedRow<Row>[];
  /**
   * `getRows()` regrouped into the active `groupBy` — group headers
   * interleaved with data rows, in render order. Identical to `getRows()`
   * when `groupBy` is empty.
   */
  getDisplayRows(): readonly DisplayRow<Row>[];
  /**
   * The current page of `getDisplayRows()` — exactly the rows the body
   * renders. All of `getDisplayRows()` when `paginated` is off.
   */
  getPageRows(): readonly DisplayRow<Row>[];
  /** Columns as currently sized and ordered — what's rendered, so hidden columns are left out. */
  getColumns(): readonly ResolvedColumn<Row>[];
  /** Every column in its current order, hidden ones included — what sorting, filtering and grouping read. */
  getDataColumns(): readonly DataColumn<Row>[];

  /**
   * The sizing state: widths keyed by column id, for the columns a resize,
   * an autofit or the sizing props or setter sized. A column absent from it
   * takes its definition's `width`, or `columnSizeDefaults`.
   */
  getColumnSizing(): ColumnSizingState;
  /**
   * The column order state, as `columnOrder` takes it. Ids it leaves out
   * keep their place among `columns`; `getDataColumns()` lists every column
   * in the resulting order.
   */
  getColumnOrder(): ColumnOrderState;
  /** Columns shown or hidden since the grid mounted. A column absent from it follows its definition's `hidden`. */
  getColumnVisibility(): ColumnVisibilityState;
  /** Columns pinned or unpinned since the grid mounted. A column absent from it follows its definition's `pinned`. */
  getColumnPinning(): ColumnPinningState;
  /** The active sort, in priority order. Empty when nothing is sorted. */
  getColumnSort(): ColumnSortState;
  /** The filter the rows are shown through — every entry, ANDed together. */
  getFilter(): FilterState<Row>;
  /** The active group-by stack, outer to inner. Empty when the rows are not grouped. */
  getGroupBy(): GroupByState;
  /**
   * Which groups are open: a mode, `"allExpanded"` or `"allCollapsed"`, and
   * the group ids toggled against it in `except`.
   */
  getGroupExpansion(): GroupExpansionState;
  /** The active page and page size. Meaningful even when `paginated` is off — it stays at page 0 over the grid's whole (single) page. */
  getPagination(): PaginationState;
  /** How many pages the current `pagination.pageSize` splits the grid's rows into — `1` whenever `paginated` is off. */
  getPageCount(): number;
  /**
   * The grand-total aggregate results — every active aggregate computed over
   * the whole filtered/sorted dataset, ungrouped and unpaginated. A specific
   * group's own results are read off `getDisplayRows()` instead, on that
   * group header's `aggregates` field.
   */
  getAggregates(): AggregateResults;
  /** The selected row ids, as `getRowId` resolves them. */
  getRowSelection(): SelectionState;
  /**
   * The selected rows themselves, in the order they were selected — among
   * every row the filter lets through, on any page or in any group, so a row
   * filtered out while selected is left out until it is back.
   */
  getSelectedRows(): readonly ResolvedRow<Row>[];
  /** The selected column ids. */
  getColumnSelection(): SelectionState;
  /** The selected cell, `{ kind: "cell", rowId, columnId }`, or `{ kind: "none" }`. */
  getCellSelection(): CellSelectionState;
  /**
   * The cell currently holding the grid's single tab stop, in the shape
   * `focusCell` takes. Returns the same object until the focus moves.
   */
  getFocusedCell(): GridFocus;
  /**
   * Every slice of state as the grid applies it, in one object — what
   * `restoreState` takes back. Pass it through `serializeGridState` before
   * saving it as JSON.
   */
  getState(): GridState<Row>;
  /**
   * Puts back state saved earlier, whole or in part — from `getState()`, or
   * from `serializeGridState` and back through JSON. Each slice given is set
   * as its setter would set it, firing its callback when it changes; the
   * grid re-renders once. Saved state is read by its `version`; one without
   * a version, saved by an earlier release, still restores, and one newer
   * than this release reads throws.
   */
  restoreState(
    saved: Partial<GridState<Row>> | Partial<SerializedGridState<Row>>,
  ): void;

  /**
   * Moves the grid's tab stop, and the browser's focus, to a cell:
   * `{ area: "body", rowIndex, columnIndex }` or
   * `{ area: "header", columnIndex }`. Either index is held inside the grid.
   */
  focusCell(focus: GridFocus): void;
  /** Clears the row, column and cell selection together, as Escape does. */
  clearSelection(): void;
  /**
   * Selects every data row on the current page, as Ctrl+A does, under
   * `selectable.rows: "multiple"` only.
   */
  selectAllRows(): void;
  /**
   * Selects rows by id, as far as `selectable.rows` allows: `"replace"` (the
   * default) selects exactly these — only the last of them under
   * `"single"` — and `"toggle"` flips each one. Fires the row selection
   * callbacks once for the whole call, and none when nothing changed.
   */
  selectRows(rowIds: readonly string[], intent?: "replace" | "toggle"): void;
  /** Expands every group at once, as the `group.expandAll` command does. */
  expandAllGroups(): void;
  /** Collapses every group at once, as the `group.collapseAll` command does — one nested under a collapsed group, and one that appears later, too. */
  collapseAllGroups(): void;
  /** Moves to the given page, clamped into range. */
  goToPage(pageIndex: number): void;
  /** Moves to the next page. A no-op on the last page. */
  nextPage(): void;
  /** Moves to the previous page. A no-op on the first page. */
  previousPage(): void;
  /** Changes the page size, resetting to the first page. */
  setPageSize(pageSize: number): void;
  /**
   * Shows the columns with the given ids, each in the place it held when
   * hidden. Reports one `onColumnVisibilityChange` for the whole call, and
   * none if every column was already showing.
   */
  showColumns(columnIds: readonly string[]): void;
  /**
   * Hides the columns with the given ids. A hidden column still sorts,
   * filters and groups, and keeps its place in the column order.
   */
  hideColumns(columnIds: readonly string[]): void;
  /**
   * Pins a column to the `"start"` or `"end"` edge, or unpins it with
   * `"none"`, leaving the column order as it is: an unpinned column goes
   * back to its place among the others. Reports one
   * `onColumnPinningChange`, and none when the column is already there.
   */
  pinColumn(columnId: string, pin: ColumnPin): void;
  /**
   * Replaces the filter, the way a filter UI would, and sends an uncontrolled
   * grid back to its first page. Reports one `onFilterChange`, and none when
   * `filter` is equal to the current one. With a controlled `filter` prop it
   * only asks, as any change does.
   */
  setFilter(filter: FilterState<Row>): void;
  /**
   * Replaces the sort. Reports one `onColumnSortChange`, naming the first
   * column whose place or direction changed, and none for an equal sort —
   * the rule every setter below follows for its own slice and callback.
   */
  setColumnSort(sort: ColumnSortState): void;
  /** Replaces the group-by stack. Reports through `onGroupByChange`. */
  setGroupBy(groupBy: GroupByState): void;
  /** Replaces the group expansion. Reports through `onGroupExpansionChange` with `groupId: null`, and nothing for an equal expansion. */
  setGroupExpansion(expansion: GroupExpansionState): void;
  /** Replaces the page and page size as given. Reports through `onPaginationChange`. */
  setPagination(pagination: PaginationState): void;
  /** Replaces the column widths. Reports through `onColumnSizingChange`, as the `"end"` of a resize. */
  setColumnSizing(sizing: ColumnSizingState): void;
  /** Replaces the column order. Reports through `onColumnOrderChange`. */
  setColumnOrder(order: ColumnOrderState): void;
  /** Replaces the column visibility state. Reports through `onColumnVisibilityChange`. */
  setColumnVisibility(visibility: ColumnVisibilityState): void;
  /** Replaces the column pinning state. Reports through `onColumnPinningChange`. */
  setColumnPinning(pinning: ColumnPinningState): void;
  /** Replaces the selected row ids as given, whatever `selectable` allows. Fires the row selection callbacks. */
  setRowSelection(selection: SelectionState): void;
  /** Replaces the selected column ids as given. Fires the column selection callbacks. */
  setColumnSelection(selection: SelectionState): void;
  /** Replaces the cell selection as given, `{ kind: "none" }` for none. Fires the cell selection callbacks. */
  setCellSelection(selection: CellSelectionState): void;
  /**
   * Sizes a shown column to fit its content, as double-clicking its resize
   * handle does, reporting through `onColumnSizingChange`. A hidden column, or one
   * with no rows to measure, is left as it is.
   */
  autoFitColumn(columnId: string): void;
  /**
   * `autoFitColumn` for each of the given columns, or for every column shown
   * when given none.
   */
  autoFitColumns(columnIds?: readonly string[]): void;
  /**
   * Opens the context menu `target` has, as a right-click there would —
   * selecting it and focusing its cell first — beside `anchor`, a point in
   * viewport coordinates or an element, or else below its cell, in place of
   * any panel open. Says whether it opened: not for a target not on screen,
   * nor where `contextMenu` gives no menu.
   */
  openContextMenu(
    target: GridContextMenuTarget,
    anchor?: { readonly x: number; readonly y: number } | Element,
  ): boolean;
  /** Closes the context menu, if one is open. */
  closeContextMenu(): void;
  /**
   * Runs a command by id — a built-in or one of `commands` — on `target`,
   * `{ area: "grid" }` when left out, when it is visible and enabled there.
   * Reports it through `onCommand` with `source: "api"`, and says whether it
   * ran.
   */
  runCommand(commandId: string, target?: GridCommandTarget): boolean;
  /**
   * The cell being edited and its draft, or `{ kind: "idle" }`. The same
   * object until the edit changes.
   */
  getCellEdit(): CellEditState;
  /**
   * Opens the editor on a cell, `{ rowId, columnId }`, and moves focus into
   * it, as the user starting an edit there would. An edit open on another
   * cell is committed first, and cancelled if its commit is refused. A row
   * of a virtualized grid that is not drawn is drawn at once and scrolled
   * into view. Says whether the cell is being edited afterwards: `false`
   * when it is not editable, or its row is not on the current page.
   */
  startCellEdit(cell: SelectedCellRef): boolean;
  /**
   * Commits the open edit, as Enter does: a value the column accepts closes
   * it and is reported through `onCellEditCommit`, and a refusal keeps it
   * open with its message. Says whether an edit closed: `false` when refused
   * or when none was open.
   */
  commitCellEdit(): boolean;
  /** Closes the open edit without committing it, as Escape does. */
  cancelCellEdit(): void;
  /** Scrolls the row with the given id into view, if it is currently shown. */
  scrollToRow(rowId: string, options?: ScrollIntoViewOptions): void;
  /** Scrolls the column with the given id into view. */
  scrollToColumn(columnId: string, options?: ScrollIntoViewOptions): void;

  /**
   * Registers `listener` to be called after any render in which the grid's
   * internal state may have changed, and as the cell edit changes, typing in
   * an editor included — every getter above may return a different value
   * once `listener` fires, not just one. Returns an unsubscribe function.
   * The `use*State` hooks, such as `usePaginationState`, are built on it;
   * most consumers should reach for one of those instead of calling
   * `subscribe` directly.
   */
  subscribe(listener: () => void): () => void;
}

/**
 * Defined in `@gridkitjs/core` with the rest of `GridOptions`, and exported
 * from here too so a React consumer needs one import.
 */
export type {
  Borders,
  DataMode,
  GroupByBarVisibility,
  HoverableConfig,
  PaginationUnit,
  ResizeMode,
};

/**
 * A stable empty fallback for an omitted `aggregates` prop, for the parts of
 * the grid that draw aggregate cells — a fresh `[]` every render would hand
 * them a new array each time.
 */
const NO_AGGREGATES: AggregateState<never> = [];

/**
 * `DataGridApi.getPagination`, read off `controller` at call time: the page
 * shown — clamped, unlike the stored index — and the page size. The same
 * object while both stay the same, since a `useSyncExternalStore` snapshot
 * built fresh on every read makes React warn and re-render forever.
 */
function paginationReader<Row>(
  controller: DataGridController<Row>,
): () => PaginationState {
  let last: PaginationState | undefined;
  return () => {
    const { pageIndex } = controller.getView();
    const { pageSize } = controller.getState().pagination;
    if (last?.pageIndex !== pageIndex || last.pageSize !== pageSize) {
      last = { pageIndex, pageSize };
    }
    return last;
  };
}

/**
 * Everything a `pager.template` render prop needs to rebuild the built-in
 * pager's UI itself. Passed fresh on every render where pagination-relevant
 * state changed, so it's current by construction — unlike `DataGridApi`'s
 * imperative methods and snapshot getters, which carry no "something
 * changed, re-render" signal of their own.
 */
export interface PagerTemplateContext {
  /** Same shape as `DataGridApi.getPagination()` — 0-based `pageIndex`. */
  pagination: PaginationState;
  /** `pagination.pageIndex + 1`, clamped — the display-ready page number. */
  currentPage: number;
  /** How many pages there are, as `DataGridApi.getPageCount()` counts them. */
  pageCount: number;
  /** Passthrough of `pager.sizeOptions`, undefined when not given. */
  pageSizeOptions: readonly number[] | undefined;
  /** 0-based, same as `DataGridApi.goToPage` — not `currentPage`'s numbering. */
  goToPage: (pageIndex: number) => void;
  /** Moves to the next page, as `DataGridApi.nextPage` does. */
  nextPage: () => void;
  /** Moves to the previous page, as `DataGridApi.previousPage` does. */
  previousPage: () => void;
  /** Changes the page size and goes back to the first page, as `DataGridApi.setPageSize` does. */
  setPageSize: (pageSize: number) => void;
}

/** Presentation options for the grid's built-in pager. */
export interface PagerConfig {
  /** Page sizes offered by the built-in pager's page-size control. */
  sizeOptions?: readonly number[] | undefined;
  /** Defaults to `"compact"` — today's Prev/status/Next. */
  variant?: "compact" | "numbered" | undefined;
  /** Numbered variant only. How many pages to always show at each end. Defaults to 1. */
  boundaryCount?: number | undefined;
  /** Numbered variant only. How many pages to show on each side of the current page. Defaults to 1. */
  siblingCount?: number | undefined;
  /** Replaces the built-in pager entirely when given. `variant` is ignored. */
  template?: ((context: PagerTemplateContext) => ReactNode) | undefined;
}

/**
 * Loads more rows as the user scrolls near the bottom, in place of paging.
 * Appends only — there is no equivalent of `paginated`'s reset-to-page-0 for
 * a result set that shrinks out from under the current position.
 */
export interface InfiniteScrollConfig {
  /** Whether a further `onLoadMore` could still return more rows. `false` removes the sentinel entirely, so no further scrolling can trigger a load. */
  readonly hasMore: boolean;
  /**
   * Called when the sentinel comes within `rootMargin` of the body's
   * viewport, then not again until one of these says the request was
   * answered: `isLoadingMore` goes back to `false`, `hasMore` changes, the
   * sentinel leaves range and comes back, or rows appended while
   * `isLoadingMore` never read `true` move the sentinel down.
   */
  readonly onLoadMore: () => void;
  /** Whether a load triggered by `onLoadMore` is still in flight. Suppresses further calls to it until this goes back to `false`. */
  readonly isLoadingMore?: boolean | undefined;
  /**
   * How far from the bottom of the scrollable body `onLoadMore` fires, ahead
   * of the sentinel actually scrolling into view, as CSS margins — an
   * intersection observer's `rootMargin`. Defaults to `"200px"`.
   */
  readonly rootMargin?: string | undefined;
  /** Replaces the built-in "Loading more…" row (`messages.loadingMore`). */
  readonly loadingTemplate?: (() => ReactNode) | undefined;
}

/** What an `emptyTemplate` is handed when the grid has no rows to show. */
export interface EmptyTemplateContext {
  /**
   * Whether a filter or the toolbar's search is active: the rows may be
   * hidden by it rather than missing. It is how the built-in message picks
   * `messages.noMatchingRows` over `messages.noRows`.
   */
  readonly filtered: boolean;
}

/**
 * The props that name a React type, and so have no place in the
 * framework-free `GridOptions`: columns whose templates return `ReactNode`,
 * the pager and infinite-scroll configs whose templates do too, the empty
 * and loading templates and the toolbar's custom entries.
 */
export interface ReactRenderSlots<Row> {
  /**
   * The columns, in their starting order. Left out or empty, one column is
   * inferred per field of the rows in `dataSource`, as
   * `defineColumnsFromRows` does.
   */
  columns?: readonly ColumnDefinition<Row>[] | undefined;
  /** Presentation options for the built-in pager. */
  pager?: PagerConfig | undefined;
  /**
   * Loads more rows as the user scrolls near the bottom, instead of paging.
   * Mutually exclusive with `paginated` — setting both logs a dev-time
   * `console.error` and only `paginated` takes effect. Recommended (not
   * required) alongside `virtualized` for a dataset that grows without
   * bound, so the mounted row count never grows with it either.
   */
  infiniteScroll?: InfiniteScrollConfig | undefined;
  /**
   * Replaces the content of the message shown in place of the rows when
   * there are none to show (`messages.noRows`, or `messages.noMatchingRows`
   * while a filter hides every row). One that returns `null` leaves the
   * body blank.
   */
  emptyTemplate?: ((context: EmptyTemplateContext) => ReactNode) | undefined;
  /**
   * Replaces the content of the overlay shown over the body while `loading`
   * is on (`messages.loading`). Unrelated to `infiniteScroll.loadingTemplate`,
   * the row shown while infinite scroll loads more.
   */
  loadingTemplate?: (() => ReactNode) | undefined;
  /** Draws the toolbar's custom entries — `{ type: "custom", id }` — by id. */
  renderToolbarItem?: ((id: string) => ReactNode) | undefined;
}

/**
 * Every grid setting in `@gridkitjs/core`'s `GridOptions`, plus what only
 * React can express: render slots, selection callbacks carrying React-bound
 * columns, and the `ref`.
 */
export interface DataGridProps<Row>
  extends GridOptions<Row>, ReactRenderSlots<Row>, SelectionCallbacks<Row> {
  /** Imperative handle for reading live grid state and triggering actions. */
  ref?: Ref<DataGridApi<Row>> | undefined;
}

/**
 * `DataGridApi.getSelectedRows`, read off `controller` at call time: the
 * selected ids resolved against every filtered row. Recomputed only when the
 * rows or the selection change, so repeated reads are cheap and return the
 * same array.
 */
function selectedRowsReader<Row>(
  controller: DataGridController<Row>,
): () => readonly ResolvedRow<Row>[] {
  let last:
    | {
        readonly rows: readonly ResolvedRow<Row>[];
        readonly selection: SelectionState;
        readonly selected: readonly ResolvedRow<Row>[];
      }
    | undefined;
  return () => {
    const { rows } = controller.getView();
    const selection = controller.getState().rowSelection;
    if (last?.rows !== rows || last.selection !== selection) {
      const rowsById = new Map(rows.map((entry) => [entry.rowId, entry]));
      last = { rows, selection, selected: resolveRows(rowsById, selection) };
    }
    return last.selected;
  };
}

/**
 * The custom properties the scroll area's rules read, each set only when it
 * applies, so a grid with no `height` and no pinned column gets no `style`:
 * the rows' height and what the header and footer add to it, under
 * `height`, and the width pinned to each edge, while a column is pinned.
 */
function tablesStyle(
  height: number | string | undefined,
  headerHeight: number | null,
  footerHeight: number | null,
  pinned: { readonly start: number; readonly end: number },
): CSSProperties | undefined {
  const heights =
    height === undefined
      ? {}
      : {
          "--gridkit-body-height":
            typeof height === "number" ? `${String(height)}px` : height,
          ...(headerHeight === null
            ? {}
            : { "--gridkit-header-height": `${String(headerHeight)}px` }),
          ...(footerHeight === null
            ? {}
            : { "--gridkit-footer-height": `${String(footerHeight)}px` }),
        };
  const widths =
    pinned.start === 0 && pinned.end === 0
      ? {}
      : {
          "--gridkit-pinned-start-width": `${String(pinned.start)}px`,
          "--gridkit-pinned-end-width": `${String(pinned.end)}px`,
        };
  const style = { ...heights, ...widths };
  return Object.keys(style).length === 0 ? undefined : (style as CSSProperties);
}

/** The place of the data row `rowId` on the page drawn, or `-1` off it. */
function pageRowIndex<Row>(
  pageRows: readonly DisplayRow<Row>[],
  rowId: string,
): number {
  return pageRows.findIndex(
    (entry) => entry.kind === "data" && entry.rowId === rowId,
  );
}

/**
 * What the empty message is handed, or `null` while it does not show: while
 * there are rows, in a grid with no columns for it to span, while the app
 * says it is loading, and while infinite scroll can still load more. The
 * sentinel of an empty body is in view, so that load is already starting,
 * and its loading row is what the body shows meanwhile.
 */
function emptyContext<Row>(
  view: GridView<Row, ReactNode>,
  filter: FilterState<Row>,
  loading: boolean,
  infiniteScroll: InfiniteScrollConfig | undefined,
): EmptyTemplateContext | null {
  if (
    view.pageRows.length > 0 ||
    view.columns.length === 0 ||
    loading ||
    infiniteScroll?.hasMore === true
  ) {
    return null;
  }
  return { filtered: filter.length > 0 };
}

export function DataGrid<Row>(props: DataGridProps<Row>) {
  const {
    borders,
    hoverable,
    selectable,
    resizeMode = "fit",
    columnSizeDefaults,
    sortableColumns = false,
    groupableColumns = false,
    groupToggleIconColumns = true,
    groupByBarVisibility = "auto",
    loading = false,
    paginated = false,
    pager,
    infiniteScroll,
    aggregates = NO_AGGREGATES as AggregateState<Row>,
    groupAggregateDisplay = "inline",
    height,
    virtualized = false,
    overscan = 4,
    estimatedRowHeight = 40,
    label,
    labelledBy,
    locale,
    getRowProps,
    onRowClick,
    onRowDoubleClick,
    messages: messageOverrides,
    ref,
  } = props;
  const hoverRows = hoverable?.rows ?? true;
  const hoverColumns = hoverable?.columns ?? true;
  const hoverCells = hoverable?.cells ?? true;

  const viewportRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const headerTableRef = useRef<HTMLTableElement>(null);
  const bodyTableRef = useRef<HTMLTableElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const footerTableRef = useRef<HTMLTableElement>(null);
  const sentinelRef = useRef<HTMLTableRowElement>(null);
  // The tables' scroll area rather than the viewport: a vertical scrollbar
  // takes its width from the scroll area, and columns filling the viewport
  // would then overflow it by that much.
  const viewportWidth = useElementWidth(gridRef, resizeMode === "fit");
  const subscribersRef = useRef(new Set<() => void>());
  /** The grid element's id, for the toolbar's `aria-controls`. */
  const gridId = useId();
  /** Reports a change no visual cue can carry to a screen reader. */
  const { announce, announceAfterLast } = useLiveAnnouncer(viewportRef);
  /** Every string the grid shows or announces, `messages` over the English defaults. */
  const messages = useMemo(
    () => resolveMessages(messageOverrides, locale),
    [messageOverrides, locale],
  );

  /**
   * Every slice of grid state, and everything the grid draws, comes from
   * here. The change callbacks go in wrapped, so each change is announced
   * where the controller reports it — see `announcedCallbacks`.
   */
  const { controller, state, view } = useGridController<Row>({
    ...props,
    viewportWidth,
    ...announcedCallbacks({
      callbacks: props,
      announce,
      messages,
      columnName,
      columnOf,
    }),
  });
  useAnnounceCellEditRefusals(controller, announce);

  /**
   * `getPagination()`'s value: the page shown — clamped, unlike the stored
   * index — and the page size, kept as one object while both stay the same.
   * Read live off the controller rather than this render, so a read straight
   * after an action sees it.
   */
  const [readPagination] = useState(() => paginationReader(controller));
  const [readSelectedRows] = useState(() => selectedRowsReader(controller));

  /** The cell being edited, whose row stays drawn when it scrolls away. */
  const editedCell = useEditedCell(controller);
  const editedRowIndex = useMemo(
    () =>
      editedCell === null ? -1 : pageRowIndex(view.pageRows, editedCell.rowId),
    [view.pageRows, editedCell],
  );

  /**
   * `enabled` is `virtualized` alone, independent of `height`: an `auto`
   * height body has no `overflow`, so its measured `clientHeight` covers
   * the whole content and the computed range naturally comes out as
   * everything anyway — the dev-time warning below is what tells a consumer
   * that combination does nothing useful, not a behavioral gate here.
   */
  const virtualizer = useRowVirtualizer({
    enabled: virtualized,
    rows: view.pageRows,
    scrollRef: gridRef,
    bodyTableRef,
    estimatedRowHeight,
    overscan,
    // The editor and the text typed in it outlive scrolling away.
    keptIndex: editedRowIndex === -1 ? null : editedRowIndex,
  });

  useEffect(() => {
    if (virtualized && height === undefined) {
      console.error(
        "DataGrid: `virtualized` has no effect without `height` — a body with no bounded height has no viewport to window rows against.",
      );
    }
  }, [virtualized, height]);

  const hasInfiniteScroll = infiniteScroll !== undefined;
  useEffect(() => {
    if (paginated && hasInfiniteScroll) {
      console.error(
        "DataGrid: `paginated` and `infiniteScroll` are mutually exclusive — only `paginated` takes effect while both are set.",
      );
    }
  }, [paginated, hasInfiniteScroll]);

  const serverPagesUncounted =
    props.dataMode === "server" && paginated && props.rowCount === undefined;
  useEffect(() => {
    if (serverPagesUncounted) {
      console.error(
        'DataGrid: a `paginated` grid under `dataMode: "server"` needs `rowCount` — without it the pager counts only the rows given, one page. Pass `0` until the first response.',
      );
    }
  }, [serverPagesUncounted]);

  useInfiniteScroll({
    rootRef: gridRef,
    sentinelRef,
    config: infiniteScroll,
  });

  const empty = emptyContext(view, state.filter, loading, infiniteScroll);
  // A `"fit"` grid measures the scroll area already; another measures it
  // only while the empty message or the loading overlay needs it.
  const messageWidth = useElementWidth(
    gridRef,
    (empty !== null || loading) && resizeMode !== "fit",
  );
  const bodyViewportWidth = viewportWidth ?? messageWidth;

  // Once per load, as it starts: the rows that arrive announce themselves
  // through the result announcements already in place. After the last
  // announcement, which is often of the sort or page the load is for; a load
  // that ends first goes unannounced.
  useEffect(
    () => (loading ? announceAfterLast(messages.loading) : undefined),
    [loading, announceAfterLast, messages.loading],
  );

  /** A column's definition by id, hidden ones included. */
  function columnOf(columnId: string): ColumnDefinition<Row> | undefined {
    return view.dataColumns.find((candidate) => candidate.id === columnId)
      ?.column;
  }

  /** What a column is called in an announcement — see `resolveColumnHeaderText`. */
  function columnName(columnId: string): string {
    const column = columnOf(columnId);
    return column === undefined ? columnId : resolveColumnHeaderText(column);
  }

  const resize = useColumnResize<Row>({
    // `@gridkitjs/dom`'s `measureColumnContent` only ever matches
    // `td[data-gridkit-column]` (never `th`), so the header table has nothing
    // for it to find — the body table alone was already the effective scope
    // before this split.
    tableRef: bodyTableRef,
    controller,
    columnSizeDefaults,
  });
  const nav = useGridNavigation({
    gridRef,
    headerTableRef,
    bodyTableRef,
    // `null` when virtualization is off, in which case behavior is
    // byte-for-byte unchanged from before this feature existed.
    virtualRange: virtualized ? virtualizer : null,
    // Group headers are addressable rows too — the whole point of the flat
    // `DisplayRow[]` shape is that they share one position space with data
    // rows, so navigation counts them the same way. Page-relative
    // (`view.pageRows`, not `view.displayRows`): arrow keys operate on what's
    // actually in the DOM, which is the current page — a different "page"
    // concept than `useGridNavigation`'s own Page Up/Down viewport scrolling.
    rowCount: view.pageRows.length,
    columnCount: view.columns.length,
    // A group's own summary row (`groupAggregateDisplay: "row"`) occupies a
    // real slot in `rowCount` above — its DOM position has to line up with
    // everything else — but is presentational, never a tab stop: arrow-key
    // vertical movement steps over it rather than landing there.
    isSkippableRow: (rowIndex) => {
      const entry = view.pageRows[rowIndex];
      return entry?.kind === "group-summary";
    },
  });
  /** Where an editor's focus goes when the grid ends its edit under it. */
  const focusTabStop = useFocusTabStopWhenDrawn(nav.tabStopCell);

  const overlay = useGridOverlay({
    nav,
    onContextMenuOpenChange: props.onContextMenuOpenChange,
  });
  const panels = useGridPanels({
    rootRef: viewportRef,
    headerTableRef,
    overlay,
  });
  const commands = useGridCommands({
    controller,
    commands: props.commands,
    onCommand: props.onCommand,
    messages,
    announce,
    resize,
    openPanel: panels.open,
  });
  const handleCopyKey = useGridCopy({ controller, commands, nav });

  /**
   * Every id in display order, hidden ones included — the list a column
   * move is made among, so a hidden column keeps its slot through a move
   * made around it.
   */
  const orderedIds = useMemo(
    () => view.dataColumns.map((entry) => entry.id),
    [view.dataColumns],
  );

  /**
   * The ids of the columns on screen, which a drag or a keyboard move is
   * resolved against: a move one place left has to pass the next visible
   * column, not stop in front of a hidden one and appear to do nothing.
   */
  const displayedIds = useMemo(
    () => view.columns.map((entry) => entry.id),
    [view.columns],
  );

  /** Every column's definition by id, hidden ones included, for a group header naming a hidden column. */
  const definitions = useMemo(
    () => new Map(view.dataColumns.map((entry) => [entry.id, entry.column])),
    [view.dataColumns],
  );

  /** Column ids whose header may be dragged into the group-by bar at all. */
  const groupByDraggableIds = useMemo(
    () =>
      new Set(
        view.columns
          .filter((entry) => entry.groupByDraggable)
          .map((entry) => entry.id),
      ),
    [view.columns],
  );

  /** The edge a column is pinned to, hidden ones included. */
  function pinOf(columnId: string): ColumnPin {
    const column = definitions.get(columnId);
    return column === undefined
      ? "none"
      : resolveColumnPin(column, state.columnPinning);
  }

  /**
   * The one place a drop is applied — the two-armed switch on `target.kind`
   * the group-by bar's own second drop zone was always going to need.
   */
  function handleDrop(target: ColumnDropTarget, movedId: string): void {
    if (target.kind === "group-by") {
      // Already announced: `moveGroupBy` reports through the same
      // `onGroupByChange` pipeline the header toggle and the bar's own chip
      // drag do, so this needs no announcement or focus-follow of its own —
      // unlike a column-order drop, the moved thing leaves the grid's single
      // tab-stop system entirely for the bar's own independently-focusable
      // chips, which have no shared index to update.
      controller.moveGroupBy(movedId, target.beforeColumnId);
      return;
    }

    // The order the controller will arrive at, worked out here as well for
    // where the column lands on screen. `moveColumnInPinGroup` hands back
    // the same reference for a move that changes nothing, a move past the
    // edge of the column's pin group included, so a drop in place neither
    // renders nor reports.
    const next = moveColumnInPinGroup(
      orderedIds,
      pinOf,
      movedId,
      target.beforeId,
    );
    if (next === orderedIds) {
      return;
    }
    controller.moveColumn(movedId, target.beforeId);
    // Counted among the columns on screen, which is what the user can see
    // and what the tab stop indexes. The move stays inside the column's pin
    // group, which starts where it did and keeps the new order within it.
    const pin = pinOf(movedId);
    const group = next.filter(
      (id) => pinOf(id) === pin && displayedIds.includes(id),
    );
    const position =
      displayedIds.findIndex((id) => pinOf(id) === pin) +
      group.indexOf(movedId);
    announce(
      messages.columnMoved(
        columnName(movedId),
        position + 1,
        displayedIds.length,
      ),
    );
    /**
     * The tab stop travels with the column. React reorders the headers by key,
     * so the browser's focus stays on the moved one by itself — without this
     * the stop would be left on whichever column took its index, and the next
     * arrow key would appear to do nothing.
     */
    nav.focusCell(headerFocus(position));
  }

  const drag = useColumnDrag<Row>({
    order: displayedIds,
    groupBy: state.groupBy,
    groupByDraggableIds,
    pinOf,
    onDrop: handleDrop,
  });

  /** Whether the header drag currently open (if any) is for a column already in the group-by stack — reordering it is the chip's job, so dragging it back in is never a valid target. */
  const draggedColumnAlreadyGrouped =
    drag.draggedColumnId !== null &&
    state.groupBy.some((entry) => entry.columnId === drag.draggedColumnId);

  /**
   * Whether the drag currently open (if any) could land on the group-by bar
   * — the signal `groupByBarVisibility="auto"` needs to show the bar as a
   * drop target even while `groupBy` is still empty. Depends only on
   * `draggedColumnId` (set once the drag opens), the static
   * `groupByDraggableIds`, and whether that column is already grouped, never
   * the pointer's current position, so the bar mounts for the drag's whole
   * duration rather than flickering in only while directly hovering it.
   */
  const dragEligibleForGroupBy =
    drag.draggedColumnId !== null &&
    groupByDraggableIds.has(drag.draggedColumnId) &&
    !draggedColumnAlreadyGrouped;

  const showGroupByBar =
    groupByBarVisibility === "always" ||
    (groupByBarVisibility === "auto" &&
      (state.groupBy.length > 0 || dragEligibleForGroupBy));

  const headerGroupByDropTarget =
    drag.dropTarget?.kind === "group-by" ? drag.dropTarget : null;

  /** What the built-in pager draws, and what a `pager.template` is handed. */
  const pagerContext: PagerTemplateContext = {
    pagination: state.pagination,
    currentPage: Math.min(state.pagination.pageIndex + 1, view.pageCount),
    pageCount: view.pageCount,
    pageSizeOptions: pager?.sizeOptions,
    goToPage: controller.goToPage,
    nextPage: controller.nextPage,
    previousPage: controller.previousPage,
    setPageSize: controller.setPageSize,
  };

  const selection = useGridSelection<Row>({ controller, state, selectable });

  const multiselectable =
    selection.rowMode === "multiple" || selection.columnMode === "multiple";

  const contextMenu = useContextMenu({
    rootRef: viewportRef,
    scrollRef: gridRef,
    headerTableRef,
    bodyTableRef,
    bodyRef,
    footerTableRef,
    contextMenu: props.contextMenu,
    overlay,
    controller,
    commands,
    nav,
    selection,
    messages,
    columnName,
  });

  /**
   * Tells `subscribe`'s listeners once a render has drawn a change: to the
   * controller's state, view or cell edit — whether an action or a prop made
   * it — or to the focused cell, which `@gridkitjs/dom`'s grid focus keeps
   * apart from the controller.
   *
   * Gated on those values, not run after every render: `useSyncExternalStore`
   * re-renders a subscriber that is notified, and a subscriber that renders
   * this grid as a plain (non-memoized) child would re-render it in turn and
   * be notified again, forever, though nothing ever changed. The state, view
   * and edit objects keep their identity until something in them changes,
   * which is what breaks that cycle.
   */
  const cellEdit = controller.getCellEdit();
  useEffect(() => {
    for (const listener of subscribersRef.current) {
      listener();
    }
  }, [view, state, cellEdit, nav.focus]);

  // Typing changes the edit's draft alone, which the editor draws through a
  // subscription of its own without the grid rendering, so the listeners
  // hear that change from the controller as it is made.
  useEffect(() => {
    let heard = controller.getCellEdit();
    return controller.subscribe(() => {
      const edit = controller.getCellEdit();
      if (edit === heard) return;
      heard = edit;
      for (const listener of subscribersRef.current) {
        listener();
      }
    });
  }, [controller]);

  /**
   * No deps array: `nav`, `resize` and `virtualizer` are freshly
   * constructed every render (none of those hooks memoize their returned
   * API), so the handle has to be rebuilt every render too or its closures
   * would go stale. Grid state is read off the controller at call time.
   */
  useImperativeHandle(ref, () => ({
    get element() {
      return viewportRef.current;
    },
    get table() {
      return bodyTableRef.current;
    },
    getRows: () => controller.getView().rows,
    // Every group header's own `aggregates` field is populated here — the
    // whole reason `getDisplayRows()` is where a consumer reads a specific
    // group's computed results from.
    getDisplayRows: () => controller.getView().displayRows,
    getPageRows: () => controller.getView().pageRows,
    getColumns: () => controller.getView().columns,
    getDataColumns: () => controller.getView().dataColumns,
    getColumnSizing: () => controller.getState().columnSizing,
    getColumnOrder: () => controller.getState().columnOrder,
    getColumnVisibility: () => controller.getState().columnVisibility,
    getColumnPinning: () => controller.getState().columnPinning,
    getColumnSort: () => controller.getState().columnSort,
    getFilter: () => controller.getState().filter,
    getGroupBy: () => controller.getState().groupBy,
    getGroupExpansion: () => controller.getState().groupExpansion,
    getPagination: readPagination,
    getPageCount: () => controller.getView().pageCount,
    getAggregates: () => controller.getView().grandTotal,
    getRowSelection: () => controller.getState().rowSelection,
    getSelectedRows: readSelectedRows,
    getColumnSelection: () => controller.getState().columnSelection,
    getCellSelection: () => controller.getState().cellSelection,
    getFocusedCell: () => nav.focus,
    getState: controller.getState,
    restoreState: controller.restoreState,
    focusCell: nav.focusCell,
    clearSelection: controller.clearSelection,
    selectAllRows: controller.selectAllRows,
    selectRows: controller.selectRows,
    expandAllGroups: controller.expandAllGroups,
    collapseAllGroups: controller.collapseAllGroups,
    goToPage: controller.goToPage,
    nextPage: controller.nextPage,
    previousPage: controller.previousPage,
    setPageSize: controller.setPageSize,
    showColumns: controller.showColumns,
    hideColumns: controller.hideColumns,
    pinColumn: controller.pinColumn,
    setFilter: controller.setFilter,
    setColumnSort: controller.setColumnSort,
    setGroupBy: controller.setGroupBy,
    setGroupExpansion: controller.setGroupExpansion,
    setPagination: controller.setPagination,
    setColumnSizing: controller.setColumnSizing,
    setColumnOrder: controller.setColumnOrder,
    setColumnVisibility: controller.setColumnVisibility,
    setColumnPinning: controller.setColumnPinning,
    setRowSelection: controller.setRowSelection,
    setColumnSelection: controller.setColumnSelection,
    setCellSelection: controller.setCellSelection,
    autoFitColumn: (columnId) => {
      commands.host.autoFitColumns([columnId]);
    },
    autoFitColumns: (columnIds) => {
      commands.host.autoFitColumns(
        columnIds ?? controller.getView().columns.map((entry) => entry.id),
      );
    },
    openContextMenu: contextMenu.open,
    closeContextMenu: contextMenu.close,
    ...exportApi(commands),
    ...printApi(commands),
    ...panelApi(panels, controller),
    runCommand: (commandId, target = { area: "grid" }) =>
      commands.run(commandId, target, "api"),
    getCellEdit: controller.getCellEdit,
    startCellEdit: (cell) => controller.startCellEdit(cell),
    commitCellEdit: controller.commitCellEdit,
    cancelCellEdit: controller.cancelCellEdit,
    scrollToRow: (rowId, options) => {
      // `pageRows`, not `displayRows`: a data row's DOM position is its place
      // in the currently rendered page — with grouping active, that's its
      // place in the grouped, flattened output; with pagination also active,
      // that's the page's own slice of it. A row on a different page isn't
      // in the DOM at all, so there is nothing to scroll to.
      const index = pageRowIndex(controller.getView().pageRows, rowId);
      if (index === -1) return;
      // Under virtualization the target row may not be mounted at all —
      // `virtualizer.scrollToIndex` estimates, scrolls, and self-corrects
      // once it mounts and is measured, rather than reaching for a DOM row
      // that may not exist.
      if (virtualized) {
        virtualizer.scrollToIndex(index, options);
        return;
      }
      bodyTableRef.current?.tBodies[0]?.rows[index]?.scrollIntoView(options);
    },
    scrollToColumn: (columnId, options) => {
      // The whole viewport, not just one table: a column's cells with
      // `data-gridkit-column` now live across three sibling tables
      // (header/body/footer) rather than one, and the header's `<th>` is
      // the one guaranteed to exist even when the body has no rows.
      const cells = viewportRef.current?.querySelectorAll(
        "[data-gridkit-column]",
      );
      const cell = cells
        ? Array.from(cells).find(
            (entry) => entry.getAttribute("data-gridkit-column") === columnId,
          )
        : undefined;
      cell?.scrollIntoView(options);
    },
    subscribe: (listener) => {
      subscribersRef.current.add(listener);
      return () => {
        subscribersRef.current.delete(listener);
      };
    },
  }));

  // Shared by all three tables below, so borders/hover/selectable styling —
  // every `.gridkit-data-grid.<modifier>` rule in `theme-tailwind` — applies
  // identically to each rather than only to whichever one happened to carry
  // it. Each rule's own descendant selector (e.g. `.gridkit-borders-horizontal
  // .gridkit-grid-cell`) still needs the modifier class on that cell's own table
  // ancestor, which is exactly what splitting into one table per section
  // would otherwise lose.
  const gridTableClassName = classNames(
    "gridkit-data-grid",
    borders ? `gridkit-borders-${borders}` : "",
    // Hover is on by default and selection off, so one set of classes
    // turns styling off and the other turns it on. The polarity differs
    // because the defaults do.
    hoverRows ? "" : "gridkit-no-hover-rows",
    hoverColumns ? "" : "gridkit-no-hover-columns",
    hoverCells ? "" : "gridkit-no-hover-cells",
    selection.rowMode === false ? "" : "gridkit-selectable-rows",
    selection.columnMode === false ? "" : "gridkit-selectable-columns",
    selection.cellMode === false ? "" : "gridkit-selectable-cells",
  );
  const hasFooter = aggregates.length > 0;
  // What the header and footer, sticking to the scroll area's top and
  // bottom, cover of it: the area grows by both, so `height` is the rows'
  // alone, and keyboard focus scrolls a cell clear of both.
  const headerHeight = useElementHeight(headerTableRef, height !== undefined);
  const footerHeight = useElementHeight(
    footerTableRef,
    height !== undefined && hasFooter,
  );

  return (
    <div
      className="gridkit-data-grid-viewport"
      ref={viewportRef}
      // Chromium and Firefox make an element that scrolls a Tab stop of its
      // own; the grid's one stop is its roving cell, so no scroller takes a
      // place in the Tab order: not the tables below, nor this one, which
      // scrolls only when something beside them is wider than it.
      tabIndex={-1}
    >
      <GridToolbar<Row>
        toolbar={props.toolbar}
        renderItem={props.renderToolbarItem}
        gridId={gridId}
        controller={controller}
        commands={commands}
        messages={messages}
        locale={locale}
        announce={announce}
      />
      {showGroupByBar && (
        <GroupByBar<Row>
          columns={view.columns}
          definitions={definitions}
          groupBy={state.groupBy}
          controller={controller}
          columnName={columnName}
          headerDragEligible={dragEligibleForGroupBy}
          headerDragBlocked={draggedColumnAlreadyGrouped}
          headerDropTarget={headerGroupByDropTarget}
          messages={messages}
        />
      )}
      <div
        ref={gridRef}
        id={gridId}
        className="gridkit-data-grid-tables"
        /*
         * `role="grid"` sits on this wrapper rather than any one of the
         * three `<table>`s below: the WAI-ARIA grid pattern needs a single
         * ancestor holding every row — header, body, and (when aggregates
         * are active) footer alike — and no one table is an ancestor of the
         * other two's rows now that they're split. It obliges the single
         * tab stop `useGridNavigation` keeps.
         *
         * So each `<table>` is `role="presentation"`, and the header and
         * footer sections, the body's wrapper, and every row and cell carry
         * `rowgroup`, `row`, `columnheader` and `gridcell` explicitly: a native table inside a grid would own those rows
         * itself, with its own implicit roles, leaving the grid none, and
         * would make a group row's `aria-level`/`aria-expanded` invalid on
         * what is then a plain table row. The tables stay for layout alone.
         *
         * Switches to `"treegrid"` — the WAI-ARIA pattern for expandable,
         * collapsible rows — whenever `groupBy` is non-empty, rather than
         * committing to it unconditionally. The alternative (always
         * `treegrid`) would change what every existing, ungrouped consumer
         * announces to assistive technology the moment this feature shipped;
         * that regression is certain, while the edge case this trades away —
         * the role flipping mid-session if a consumer removes its last
         * group-by level — is rare and, per the WAI-ARIA grid pattern, still
         * a valid `role` change to make when the row structure itself
         * changes shape. See the "Scope note" this mirrors: grouping stays
         * an internal detail for an ungrouped grid, ARIA role included.
         */
        role={state.groupBy.length > 0 ? "treegrid" : "grid"}
        // The header is a row too, and counted from one, and so is the
        // grand-total footer. `view.rowCount` counts every row on every page,
        // group headers and summary rows included, and under
        // `dataMode: "server"` the rows the server has, so this stays the
        // true row count per the WAI-ARIA grid pattern even while paged.
        aria-rowcount={view.rowCount + (hasFooter ? 2 : 1)}
        aria-colcount={view.columns.length}
        // The one element that scrolls the rows, both ways, with the header
        // and footer sticking to its top and bottom: a Tab stop of its own
        // in Chromium and Firefox otherwise, as the viewport's note says.
        tabIndex={-1}
        style={tablesStyle(
          height,
          headerHeight,
          footerHeight,
          pinnedWidths(view.columns),
        )}
        {...ariaAttr(multiselectable, "aria-multiselectable", true)}
        {...ariaAttr(loading, "aria-busy", true)}
        {...ariaAttr(labelledBy !== undefined, "aria-labelledby", labelledBy)}
        {...ariaAttr(
          labelledBy === undefined && label !== undefined,
          "aria-label",
          label,
        )}
        onKeyDown={(event) => {
          // The keys that address the grid rather than a cell, caught here
          // where everything bubbles to rather than in each of them. A cell
          // editor's keys, Escape included, are its own.
          if (!isOwnEvent(event) || isInCellEditor(event.target)) return;
          if (event.key === "Escape") {
            // A gesture in flight has its own use for Escape — cancelling —
            // and gets it first.
            if (drag.draggedColumnId !== null || resize.activeColumnId !== null)
              return;
            if (keyOrigin(event.target) === "grid") {
              selection.clear();
              return;
            }
            // From a template's own control: back to the cell holding it,
            // which focusing the control made the tab stop.
            const cell = nav.tabStopCell();
            if (event.target instanceof Node && cell?.contains(event.target)) {
              cell.focus();
            }
            return;
          }
          if (isControlKey(event)) return;
          handleCopyKey(event);
          if (
            (event.ctrlKey || event.metaKey) &&
            (event.key === "a" || event.key === "A")
          ) {
            // Left to the browser unless the grid has something to do with it,
            // so a grid without multiple rows does not swallow select-all.
            if (selection.rowMode !== "multiple") return;
            event.preventDefault();
            selection.selectAllRows();
          }
        }}
      >
        <table
          ref={headerTableRef}
          role="presentation"
          // Widths are only honoured exactly when the table is as wide as its
          // columns; at `100%` the fixed layout redistributes the difference.
          style={{ width: totalColumnWidth(view.columns) }}
          className={classNames(gridTableClassName, "gridkit-data-grid-header")}
        >
          <GridColgroup columns={view.columns} />
          <GridHeader<Row>
            columns={view.columns}
            resize={resize}
            drag={drag}
            controller={controller}
            state={state}
            sortableColumns={sortableColumns}
            groupableColumns={groupableColumns}
            groupToggleIconColumns={groupToggleIconColumns}
            headerMenu={contextMenu.opens("header")}
            panels={panels}
            messages={messages}
            nav={nav}
            selection={selection}
          />
        </table>

        <div
          className="gridkit-data-grid-body"
          ref={bodyRef}
          // The body's rowgroup, rather than its `<tbody>`: an element that
          // can take focus, as `tabIndex` makes this one, must have a role
          // the grid allows among its children, and a rowgroup may not hold
          // another, so the `<tbody>` inside is presentational. Focusable
          // from script and by a click on the rows' empty space, never by
          // Tab.
          role="rowgroup"
          tabIndex={-1}
        >
          <table
            ref={bodyTableRef}
            role="presentation"
            style={{ width: totalColumnWidth(view.columns) }}
            className={gridTableClassName}
          >
            <GridColgroup columns={view.columns} />
            <GridBody<Row>
              columns={view.columns}
              definitions={definitions}
              rows={view.pageRows}
              activeColumnId={resize.activeColumnId}
              nav={nav}
              selection={selection}
              controller={controller}
              editedCell={editedCell}
              focusTabStop={focusTabStop}
              aggregates={aggregates}
              groupAggregateDisplay={groupAggregateDisplay}
              virtualRange={virtualized ? virtualizer : null}
              infiniteScroll={infiniteScroll}
              sentinelRef={sentinelRef}
              empty={empty}
              emptyTemplate={props.emptyTemplate}
              viewportWidth={bodyViewportWidth}
              locale={locale}
              getRowProps={getRowProps}
              onRowClick={onRowClick}
              onRowDoubleClick={onRowDoubleClick}
              messages={messages}
              cellMenu={contextMenu.opens("cell")}
              groupMenu={contextMenu.opens("group")}
            />
          </table>
          {loading && (
            <GridLoadingOverlay
              empty={view.pageRows.length === 0}
              viewportWidth={bodyViewportWidth}
            >
              {props.loadingTemplate
                ? props.loadingTemplate()
                : messages.loading}
            </GridLoadingOverlay>
          )}
        </div>

        {hasFooter && (
          <table
            ref={footerTableRef}
            role="presentation"
            style={{ width: totalColumnWidth(view.columns) }}
            className={classNames(
              gridTableClassName,
              "gridkit-data-grid-footer",
            )}
          >
            <GridColgroup columns={view.columns} />
            <GridFooter<Row>
              columns={view.columns}
              aggregates={aggregates}
              results={view.grandTotal}
              rows={view.rows.map((entry) => entry.row)}
              locale={locale}
              cellMessages={messages}
              ariaRowIndex={view.rowCount + 2}
            />
          </table>
        )}
      </div>
      <GridContextMenu contextMenu={contextMenu} />
      <GridPanels
        panels={panels}
        controller={controller}
        commands={commands}
        messages={messages}
        locale={locale}
      />
      {paginated &&
        (pager?.template ? (
          pager.template(pagerContext)
        ) : (
          <GridPager
            pager={pagerContext}
            config={pager}
            messages={messages}
            locale={locale}
          />
        ))}
    </div>
  );
}
