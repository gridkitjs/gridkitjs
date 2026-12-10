import type { GridOptions } from "../options";
import type {
  ColumnDefinition,
  ColumnPinningState,
  ColumnSizingState,
  ColumnVisibilityState,
  GridState,
  GridView,
  GroupByState,
  GroupExpansionState,
  PaginationState,
  PaginationUnit,
} from "../types";
import { defineColumnsFromRows } from "../util/grid";
import {
  collapseAllGroups as collapsedGroups,
  expandAllGroups as expandedGroups,
  moveGroupByBefore,
  toggleGroupExpansion as toggledGroupExpansion,
} from "../util/grouping";
import { memoizeLast } from "../util/memoize";
import { moveColumnInPinGroup } from "../util/ordering";
import type { PaginatedRows } from "../util/paging";
import { resolveColumnPin, setColumnPin } from "../util/pinning";
import { reportError } from "../util/report";
import { NO_CELL_SELECTED } from "../util/selection";
import {
  type CurrentGridState,
  migrateSavedState,
  reviveFilter,
  reviveGroupExpansion,
} from "../util/serialize";
import { resolveColumnWidths, revertColumnSize } from "../util/sizing";
import { toggleColumnSort as toggledColumnSort } from "../util/sorting";
import {
  createGridViewResolver,
  resolvePage,
  STARTING_VIEW_STATE,
} from "../util/view";
import { setColumnVisibility as withColumnVisibility } from "../util/visibility";
import {
  changedEntryColumnId,
  changedId,
  changedKeys,
  sameFilter,
  sameGroupExpansion,
  samePagination,
} from "./changes";
import { createCellEditActions } from "./cellEditActions";
import type { GridController, GridControllerOptions } from "./gridController";
import { createSelectionActions } from "./selectionActions";

/**
 * Stable empty fallbacks: a fresh `[]` per call would change identity each
 * time and defeat every view stage memoised on it.
 */
const NO_ROWS: readonly never[] = [];
const NO_COLUMNS: readonly never[] = [];

type SliceKey = keyof GridState<unknown>;

const SLICE_KEYS = [
  "columnSizing",
  "columnOrder",
  "columnVisibility",
  "columnPinning",
  "columnSort",
  "filter",
  "groupBy",
  "groupExpansion",
  "pagination",
  "rowSelection",
  "columnSelection",
  "cellSelection",
] as const satisfies readonly SliceKey[];

/** The option that seeds each slice while it is uncontrolled. */
const DEFAULT_OPTION: { readonly [K in SliceKey]: `default${Capitalize<K>}` } =
  {
    columnSizing: "defaultColumnSizing",
    columnOrder: "defaultColumnOrder",
    columnVisibility: "defaultColumnVisibility",
    columnPinning: "defaultColumnPinning",
    columnSort: "defaultColumnSort",
    filter: "defaultFilter",
    groupBy: "defaultGroupBy",
    groupExpansion: "defaultGroupExpansion",
    pagination: "defaultPagination",
    rowSelection: "defaultRowSelection",
    columnSelection: "defaultColumnSelection",
    cellSelection: "defaultCellSelection",
  };

/** The slices the controller keeps itself — those not controlled. */
type OwnState<Row> = { -readonly [K in SliceKey]: GridState<Row>[K] };

/** The options read as controlled values: a slice given here is the caller's. */
type ControlledState<Row> = {
  readonly [K in SliceKey]?: GridState<Row>[K] | undefined;
};

/**
 * What sends an uncontrolled pagination back to the first page when it
 * changes: the filter, sort and grouping slices, and the unit a page counts.
 */
interface PagingInputs<Row> extends Pick<
  GridState<Row>,
  "filter" | "columnSort" | "groupBy"
> {
  readonly paginationUnit: PaginationUnit;
}

function startingState<Row>(options: GridOptions<Row>): OwnState<Row> {
  return {
    columnSizing:
      options.defaultColumnSizing ?? STARTING_VIEW_STATE.columnSizing,
    columnOrder: options.defaultColumnOrder ?? STARTING_VIEW_STATE.columnOrder,
    columnVisibility:
      options.defaultColumnVisibility ?? STARTING_VIEW_STATE.columnVisibility,
    columnPinning:
      options.defaultColumnPinning ?? STARTING_VIEW_STATE.columnPinning,
    columnSort: options.defaultColumnSort ?? STARTING_VIEW_STATE.columnSort,
    filter: options.defaultFilter ?? STARTING_VIEW_STATE.filter,
    groupBy: options.defaultGroupBy ?? STARTING_VIEW_STATE.groupBy,
    groupExpansion:
      options.defaultGroupExpansion ?? STARTING_VIEW_STATE.groupExpansion,
    pagination: options.defaultPagination ?? STARTING_VIEW_STATE.pagination,
    rowSelection: options.defaultRowSelection ?? [],
    columnSelection: options.defaultColumnSelection ?? [],
    cellSelection: options.defaultCellSelection ?? NO_CELL_SELECTED,
  };
}

/**
 * The columns the grid shows: the caller's, or — when it gives none — one per
 * field of the rows, re-inferred only when the rows change.
 */
function definedColumns<Row, Node>(
  columns: readonly ColumnDefinition<Row, Node>[] | undefined,
  rows: readonly Row[] | undefined,
): readonly ColumnDefinition<Row, Node>[] {
  if (columns !== undefined && columns.length > 0) {
    return columns;
  }
  if (rows !== undefined && rows.length > 0) {
    return defineColumnsFromRows<Row, Node>(rows);
  }
  return NO_COLUMNS;
}

/**
 * Several actions applied as one change — see `transaction` in
 * `createGridController`. Its commits only store their value: `held` keeps
 * their reports until it ends, and `pageAsked` records that it set the page
 * itself.
 */
interface Transaction {
  readonly kind: "transaction";
  readonly held: (() => void)[];
  pageAsked: boolean;
}

/**
 * What the controller is doing: `idle`, each commit is refreshed, reported
 * and announced on its own; or in a `Transaction`.
 */
type ControllerMode = { readonly kind: "idle" } | Transaction;

const IDLE: ControllerMode = { kind: "idle" };

function samePagingInputs<Row>(
  a: PagingInputs<Row>,
  b: PagingInputs<Row>,
): boolean {
  return (
    a.filter === b.filter &&
    a.columnSort === b.columnSort &&
    a.groupBy === b.groupBy &&
    a.paginationUnit === b.paginationUnit
  );
}

function pagingInputsOf<Row>(
  state: GridState<Row>,
  options: GridOptions<Row>,
): PagingInputs<Row> {
  return {
    filter: state.filter,
    columnSort: state.columnSort,
    groupBy: state.groupBy,
    paginationUnit: options.paginationUnit ?? "group",
  };
}

/**
 * Creates the state container for one grid — see `GridController`. Hold one
 * per grid for its whole life: it keeps the uncontrolled slices, and its view
 * is memoised across calls the way `createGridViewResolver`'s is.
 */
export function createGridController<Row, Node = string>(
  initial: GridControllerOptions<Row, Node>,
): GridController<Row, Node> {
  let options = initial;
  const own = startingState(initial);
  const resolveView = createGridViewResolver<Row, Node>();
  const resolveColumns = memoizeLast(definedColumns<Row, Node>);
  const listeners = new Set<() => void>();
  /** Slices already reported as given both ways, so each is reported once. */
  const reportedConflicts = new Set<SliceKey>();
  /** Whether an editable column without `getRowId` has been reported. */
  let reportedMissingRowId = false;
  let mode: ControllerMode = IDLE;
  const cellEdit = createCellEditActions<Row, Node>({
    getOptions: () => options,
    getView,
    notify,
  });

  let state = resolveSlices();
  let pagingInputs = pagingInputsOf(state, options);
  reportConflicts();
  reportMissingRowId();

  function controlledValue<K extends SliceKey>(
    key: K,
  ): GridState<Row>[K] | undefined {
    const controlled: ControlledState<Row> = options;
    return controlled[key];
  }

  function isControlled(key: SliceKey): boolean {
    return controlledValue(key) !== undefined;
  }

  function resolveSlice<K extends SliceKey>(key: K): GridState<Row>[K] {
    const controlled = controlledValue(key);
    return controlled === undefined ? own[key] : controlled;
  }

  function resolveSlices(): GridState<Row> {
    return {
      columnSizing: resolveSlice("columnSizing"),
      columnOrder: resolveSlice("columnOrder"),
      columnVisibility: resolveSlice("columnVisibility"),
      columnPinning: resolveSlice("columnPinning"),
      columnSort: resolveSlice("columnSort"),
      filter: resolveSlice("filter"),
      groupBy: resolveSlice("groupBy"),
      groupExpansion: resolveSlice("groupExpansion"),
      pagination: resolveSlice("pagination"),
      rowSelection: resolveSlice("rowSelection"),
      columnSelection: resolveSlice("columnSelection"),
      cellSelection: resolveSlice("cellSelection"),
    };
  }

  /**
   * A controlled value and its default together is a contradiction React's
   * own inputs report the same way: the controlled value wins, and the
   * default is never read.
   */
  function reportConflicts(): void {
    for (const key of SLICE_KEYS) {
      const defaultKey = DEFAULT_OPTION[key];
      if (
        reportedConflicts.has(key) ||
        !isControlled(key) ||
        options[defaultKey] === undefined
      ) {
        continue;
      }
      reportedConflicts.add(key);
      reportError(
        `\`${key}\` and \`${defaultKey}\` are both set — \`${key}\` is controlled, so \`${defaultKey}\` is ignored.`,
      );
    }
  }

  /**
   * Without `getRowId` a row's id is its position, so an edit open while the
   * rows move (a sort, new data) follows the place rather than the row.
   */
  function reportMissingRowId(): void {
    if (
      reportedMissingRowId ||
      options.getRowId !== undefined ||
      !(options.columns ?? []).some(
        (column) => column.editable !== undefined && column.editable !== false,
      )
    ) {
      return;
    }
    reportedMissingRowId = true;
    reportError(
      "a column is `editable` but `getRowId` is not set, so rows are told apart by position: an edit open while the rows move (a sort, new data) moves to the row taking its place. Set `getRowId`.",
    );
  }

  /**
   * Re-resolves every slice after a change, keeping the previous state object
   * when none differs, so a snapshot read twice is the same object, then
   * drops a cell edit the change left with no editable cell. Returns whether
   * the state or the edit changed: a commit to a controlled slice is only a
   * request, and leaves subscribers nothing new to read. For `keepPage`, see
   * `followPagingInputs`.
   */
  function refresh(keepPage = false): boolean {
    const before = state;
    const next = followPagingInputs(resolveSlices(), keepPage);
    state = SLICE_KEYS.every((key) => next[key] === state[key]) ? state : next;
    storeShownPage();
    const editDropped = cellEdit.dropUneditable();
    return state !== before || editDropped;
  }

  /**
   * The one rule linking slices: a user on page 7 of a result that
   * filtering, sorting or regrouping just shrank to 2 pages must not be left
   * on an empty page, so a change to any of the three, or to the unit a page
   * counts, sends an uncontrolled pagination back to the first page. It is a
   * consequence of that change, not a page change of its own, so it reports
   * nothing — the change that caused it already did. A controlled pagination
   * is the caller's to reset, and `keepPage` — a transaction that set the
   * page itself — keeps the page asked for alongside the change.
   */
  function followPagingInputs(
    next: GridState<Row>,
    keepPage: boolean,
  ): GridState<Row> {
    const inputs = pagingInputsOf(next, options);
    if (samePagingInputs(inputs, pagingInputs)) {
      return next;
    }
    pagingInputs = inputs;
    if (
      keepPage ||
      isControlled("pagination") ||
      own.pagination.pageIndex === 0
    ) {
      return next;
    }
    own.pagination = { ...own.pagination, pageIndex: 0 };
    return { ...next, pagination: own.pagination };
  }

  /**
   * Rows that shrink under a later page — a collapsed group, a shorter
   * `dataSource` — leave the view clamped to the last page that exists. An
   * uncontrolled pagination stores that page, so the rows growing back keep
   * the user on the page they saw rather than one they never chose. Like the
   * reset in `refresh`, it reports nothing. A controlled pagination is left
   * to the caller, and an empty grid has no page to clamp to, so a page
   * waiting for its rows to load is kept.
   */
  function storeShownPage(): void {
    const stored = storedPagination(state.pagination);
    if (stored !== state.pagination) {
      own.pagination = stored;
      state = { ...state, pagination: stored };
    }
  }

  /**
   * `pagination` as an uncontrolled paginated grid with rows stores it: its
   * page clamped to the one the view would show. Anything else, and a page
   * already in range, is the same object.
   */
  function storedPagination(pagination: PaginationState): PaginationState {
    if (options.paginated !== true || isControlled("pagination")) {
      return pagination;
    }
    const { pageCount, pageIndex } = pageOf(pagination);
    return pageCount === 0 || pageIndex === pagination.pageIndex
      ? pagination
      : { ...pagination, pageIndex };
  }

  function notify(): void {
    for (const listener of [...listeners]) {
      listener();
    }
  }

  /**
   * The shared tail of every action — see `GridController`. `report` fires
   * the slice's callback; it runs after the value is kept, so a callback
   * reading `getState()` or calling another action sees the change.
   */
  function commit<K extends SliceKey>(
    key: K,
    next: GridState<Row>[K],
    report: () => void,
  ): void {
    if (next === state[key]) {
      return;
    }
    if (!isControlled(key)) {
      own[key] = next;
    }
    if (mode.kind === "transaction") {
      mode.held.push(report);
      return;
    }
    const changed = refresh();
    report();
    if (changed) {
      notify();
    }
  }

  /**
   * Runs `run` as one change: its commits are stored as they go, and only
   * when it ends — returning or throwing — is the state refreshed, every
   * held report fired in order and subscribers called once if the state
   * changed, so no one sees a state halfway through it, and one that throws part-way still shows and
   * reports what it stored before rethrowing. A transaction started inside
   * another joins it.
   */
  function transaction(run: () => void): void {
    if (mode.kind === "transaction") {
      run();
      return;
    }
    const current: Transaction = {
      kind: "transaction",
      held: [],
      pageAsked: false,
    };
    mode = current;
    try {
      run();
    } finally {
      mode = IDLE;
      const changed = refresh(current.pageAsked);
      for (const report of current.held) {
        report();
      }
      if (changed) {
        notify();
      }
    }
  }

  function getView(): GridView<Row, Node> {
    return resolveView({
      rows: options.dataSource ?? NO_ROWS,
      getRowId: options.getRowId,
      columns: resolveColumns(options.columns, options.dataSource),
      state,
      options: {
        dataMode: options.dataMode,
        rowCount: options.rowCount,
        paginated: options.paginated,
        paginationUnit: options.paginationUnit,
        aggregates: options.aggregates,
        groupAggregateDisplay: options.groupAggregateDisplay,
        columnSizeDefaults: options.columnSizeDefaults,
        resizableColumns: options.resizableColumns,
        reorderableColumns: options.reorderableColumns,
        groupByDraggableColumns: options.groupByDraggableColumns,
        resizeMode: options.resizeMode,
        viewportWidth: options.viewportWidth,
      },
    });
  }

  function commitColumnSizing(
    next: ColumnSizingState,
    columnId: string,
    width: number,
    phase: "move" | "end",
  ): void {
    commit("columnSizing", next, () => {
      options.onColumnSizingChange?.({ columnId, width, sizing: next, phase });
    });
  }

  /**
   * The width a column's definition gives it, before any user resize or fit
   * — what a column reverts to when its sizing entry goes.
   */
  function definedWidth(columnId: string): number {
    const entry = getView().dataColumns.find(
      (candidate) => candidate.id === columnId,
    );
    const [resolved] =
      entry === undefined
        ? []
        : resolveColumnWidths(
            [entry.column],
            {},
            {
              sizes: options.columnSizeDefaults,
            },
          );
    return resolved?.width ?? 0;
  }

  /**
   * The ids whose entries differ between two per-column states, in column
   * order whatever order the caller named them in, and ids naming no column
   * last — how a visibility or pinning change names the columns it touched.
   */
  function changedColumnIds(
    previous: Readonly<Record<string, unknown>>,
    next: Readonly<Record<string, unknown>>,
  ): readonly string[] {
    const changed = new Set(changedKeys(previous, next));
    const known = getView()
      .dataColumns.map((entry) => entry.id)
      .filter((id) => changed.delete(id));
    return [...known, ...changed];
  }

  /** Reported once per change, naming every column it touched. */
  function commitColumnVisibility(next: ColumnVisibilityState): void {
    const previous = state.columnVisibility;
    commit("columnVisibility", next, () => {
      options.onColumnVisibilityChange?.({
        columnIds: changedColumnIds(previous, next),
        visibility: next,
      });
    });
  }

  function changeColumnVisibility(
    columnIds: readonly string[],
    visible: boolean,
  ): void {
    commitColumnVisibility(
      withColumnVisibility(
        getView().dataColumns,
        state.columnVisibility,
        columnIds,
        visible,
      ),
    );
  }

  /** Reported once per change, naming every column it touched. */
  function commitColumnPinning(next: ColumnPinningState): void {
    const previous = state.columnPinning;
    commit("columnPinning", next, () => {
      options.onColumnPinningChange?.({
        columnIds: changedColumnIds(previous, next),
        pinning: next,
      });
    });
  }

  function commitGroupBy(next: GroupByState, columnId: string): void {
    commit("groupBy", next, () => {
      options.onGroupByChange?.({ columnId, groupBy: next });
    });
  }

  function commitGroupExpansion(
    next: GroupExpansionState,
    groupId: string | null,
  ): void {
    commit("groupExpansion", next, () => {
      options.onGroupExpansionChange?.({ groupId, expansion: next });
    });
  }

  /**
   * The page count reported is `pageOf`'s whether or not the grid is
   * paginated, which is what a pager built on the event shows. A
   * pagination equal to the current one — `nextPage` on the last page,
   * `goToPage` to the page shown — reports nothing.
   *
   * An uncontrolled grid reports the pagination it stored, which clamps a
   * page past the last one. Inside a transaction the view does not yet
   * reflect the slices set before it, so the clamp waits for the `refresh`
   * that ends the transaction, and the report reads what it stored. The page
   * asked for there is kept over the transaction's other changes, even when
   * it is the page already shown.
   */
  function commitPagination(asked: PaginationState): void {
    let next = asked;
    if (mode.kind === "transaction") {
      mode.pageAsked = true;
    } else {
      next = storedPagination(asked);
    }
    if (samePagination(state.pagination, next)) {
      return;
    }
    commit("pagination", next, () => {
      const pagination = isControlled("pagination") ? next : own.pagination;
      options.onPaginationChange?.({
        pagination,
        pageCount: pageOf(pagination).pageCount,
      });
    });
  }

  /**
   * The page `pagination` names, over every display row and by the grid's
   * `dataMode` and `paginationUnit` — see `resolvePage`. Page counts and
   * clamping all go through this rather than by hand, so none can disagree
   * with the page the view shows.
   */
  function pageOf(pagination: PaginationState): PaginatedRows<Row> {
    const { displayRows, rows } = getView();
    return resolvePage(displayRows, rows, pagination, options);
  }

  /** `pageIndex` clamped into the pages that exist. */
  function goToPage(pageIndex: number): void {
    const current = state.pagination;
    const clamped = pageOf({ ...current, pageIndex }).pageIndex;
    commitPagination({ ...current, pageIndex: clamped });
  }

  /** The page shown, which may sit below a stored index past the last page. */
  function shownPageIndex(): number {
    return pageOf(state.pagination).pageIndex;
  }

  const selection = createSelectionActions<Row, Node>({
    getState: () => state,
    getOptions: () => options,
    getView,
    commit,
    transaction,
  });

  const controller: GridController<Row, Node> = {
    ...selection,
    ...cellEdit.actions,
    getOptions: () => options,
    setOptions(next) {
      options = next;
      reportConflicts();
      reportMissingRowId();
      refresh();
    },
    getState: () => state,
    getView,
    restoreState(saved) {
      const current = migrateSavedState(saved);
      transaction(() => {
        restoreSlices(current);
      });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    setColumnSizing(sizing) {
      const [columnId] = changedKeys(state.columnSizing, sizing);
      if (columnId !== undefined) {
        commitColumnSizing(
          sizing,
          columnId,
          sizing[columnId] ?? definedWidth(columnId),
          "end",
        );
      }
    },
    resizeColumn(columnId, width, phase) {
      commitColumnSizing(
        { ...state.columnSizing, [columnId]: width },
        columnId,
        width,
        phase,
      );
    },
    cancelColumnResize(columnId, startSizing, startWidth) {
      commitColumnSizing(
        revertColumnSize(state.columnSizing, startSizing, columnId),
        columnId,
        startWidth,
        "end",
      );
    },

    setColumnOrder(order) {
      const columnId = changedId(state.columnOrder, order);
      if (columnId === undefined) {
        return;
      }
      commit("columnOrder", order, () => {
        options.onColumnOrderChange?.({ columnId, order });
      });
    },
    /**
     * Applied to every id in column order rather than to the stored order,
     * which starts empty and may name only some columns, so would have
     * nothing to rearrange.
     */
    moveColumn(columnId, beforeId) {
      const { dataColumns } = getView();
      const orderedIds = dataColumns.map((entry) => entry.id);
      const pins = new Map(
        dataColumns.map((entry) => [
          entry.id,
          resolveColumnPin(entry.column, state.columnPinning),
        ]),
      );
      const next = moveColumnInPinGroup(
        orderedIds,
        (id) => pins.get(id) ?? "none",
        columnId,
        beforeId,
      );
      if (next === orderedIds) {
        return;
      }
      commit("columnOrder", next, () => {
        options.onColumnOrderChange?.({ columnId, order: next });
      });
    },

    setColumnVisibility(visibility) {
      if (changedKeys(state.columnVisibility, visibility).length > 0) {
        commitColumnVisibility(visibility);
      }
    },
    showColumns(columnIds) {
      changeColumnVisibility(columnIds, true);
    },
    hideColumns(columnIds) {
      changeColumnVisibility(columnIds, false);
    },

    setColumnPinning(pinning) {
      if (changedKeys(state.columnPinning, pinning).length > 0) {
        commitColumnPinning(pinning);
      }
    },
    pinColumn(columnId, pin) {
      commitColumnPinning(
        setColumnPin(getView().dataColumns, state.columnPinning, columnId, pin),
      );
    },

    setFilter(filter) {
      if (sameFilter(state.filter, filter)) {
        return;
      }
      commit("filter", filter, () => {
        options.onFilterChange?.({ filter });
      });
    },

    setColumnSort(sort) {
      const columnId = changedEntryColumnId(state.columnSort, sort);
      if (columnId === undefined) {
        return;
      }
      commit("columnSort", sort, () => {
        options.onColumnSortChange?.({ columnId, sort });
      });
    },
    toggleColumnSort(columnId, { stack = false } = {}) {
      const next = toggledColumnSort(state.columnSort, columnId, { stack });
      commit("columnSort", next, () => {
        options.onColumnSortChange?.({ columnId, sort: next });
      });
    },
    clearColumnSort(columnId) {
      const next = state.columnSort.filter(
        (entry) => entry.columnId !== columnId,
      );
      if (next.length === state.columnSort.length) {
        return;
      }
      commit("columnSort", next, () => {
        options.onColumnSortChange?.({ columnId, sort: next });
      });
    },

    setGroupBy(groupBy) {
      const columnId = changedEntryColumnId(state.groupBy, groupBy);
      if (columnId !== undefined) {
        commitGroupBy(groupBy, columnId);
      }
    },
    toggleGroupBy(columnId) {
      const grouped = state.groupBy.some(
        (entry) => entry.columnId === columnId,
      );
      commitGroupBy(
        grouped
          ? state.groupBy.filter((entry) => entry.columnId !== columnId)
          : [...state.groupBy, { columnId }],
        columnId,
      );
    },
    moveGroupBy(columnId, beforeColumnId) {
      commitGroupBy(
        moveGroupByBefore(state.groupBy, columnId, beforeColumnId),
        columnId,
      );
    },

    setGroupExpansion(expansion) {
      if (!sameGroupExpansion(state.groupExpansion, expansion)) {
        commitGroupExpansion(expansion, null);
      }
    },
    toggleGroupExpansion(groupId) {
      commitGroupExpansion(
        toggledGroupExpansion(state.groupExpansion, groupId),
        groupId,
      );
    },
    expandAllGroups() {
      commitGroupExpansion(expandedGroups(state.groupExpansion), null);
    },
    collapseAllGroups() {
      commitGroupExpansion(collapsedGroups(state.groupExpansion), null);
    },

    setPagination: commitPagination,
    goToPage,
    nextPage() {
      goToPage(shownPageIndex() + 1);
    },
    previousPage() {
      goToPage(shownPageIndex() - 1);
    },
    setPageSize(pageSize) {
      const first = { pageIndex: 0, pageSize };
      commitPagination({
        ...first,
        pageIndex: pageOf(first).pageIndex,
      });
    },
  };

  /** Each slice `saved` holds, through the action that sets it. */
  function restoreSlices(saved: CurrentGridState<Row>): void {
    if (saved.columnSizing !== undefined) {
      controller.setColumnSizing(saved.columnSizing);
    }
    if (saved.columnOrder !== undefined) {
      controller.setColumnOrder(saved.columnOrder);
    }
    if (saved.columnVisibility !== undefined) {
      controller.setColumnVisibility(saved.columnVisibility);
    }
    if (saved.columnPinning !== undefined) {
      controller.setColumnPinning(saved.columnPinning);
    }
    if (saved.columnSort !== undefined) {
      controller.setColumnSort(saved.columnSort);
    }
    if (saved.filter !== undefined) {
      controller.setFilter(reviveFilter(saved.filter, getView().dataColumns));
    }
    if (saved.groupBy !== undefined) {
      controller.setGroupBy(saved.groupBy);
    }
    if (saved.groupExpansion !== undefined) {
      controller.setGroupExpansion(reviveGroupExpansion(saved.groupExpansion));
    }
    if (saved.pagination !== undefined) {
      controller.setPagination(saved.pagination);
    }
    if (saved.rowSelection !== undefined) {
      controller.setRowSelection(saved.rowSelection);
    }
    if (saved.columnSelection !== undefined) {
      controller.setColumnSelection(saved.columnSelection);
    }
    if (saved.cellSelection !== undefined) {
      controller.setCellSelection(saved.cellSelection);
    }
  }

  return controller;
}
