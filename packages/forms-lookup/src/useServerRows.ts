import type { LookupPickerSlot } from "@gridkitjs/forms/renderer";
import {
  createPickerLoader,
  sameFilters,
  type OptionKey,
  type PickerLoaderOptions,
  type PickerPage,
} from "@gridkitjs/forms-core";
import { abortSignals, scheduleTimeout } from "@gridkitjs/forms-dom";
import type {
  ColumnSortEvent,
  ColumnSortState,
  FilterChangeEvent,
  FilterState,
  PaginationChangeEvent,
  PaginationState,
} from "@gridkitjs/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PickerQuery, ServerLookupPicker } from "./lookupPicker";

/** Rows on a page of a server-mode picker that sets none. */
const DEFAULT_PAGE_SIZE = 50;

const NO_ROWS: readonly never[] = [];

/** The part of a picker's query the grid holds. */
interface GridQuery<R> {
  readonly sort: ColumnSortState;
  readonly filter: FilterState<R>;
  readonly page: PaginationState;
}

type Query<R, F> = Omit<PickerQuery<R, F>, "signal">;

/** What a server-mode picker's grid draws, and the grid's changes it hears. */
export interface ServerRows<R> {
  /** The page shown: the last one answered, none once a query failed. */
  readonly rows: readonly R[];
  /** Rows matching in all, over every page. */
  readonly total: number;
  /** A request is in flight. */
  readonly loading: boolean;
  /** The last query failed; `retry` asks it again. */
  readonly failed: boolean;
  readonly view: GridQuery<R>;
  readonly retry: () => void;
  readonly onColumnSortChange: (event: ColumnSortEvent) => void;
  readonly onFilterChange: (event: FilterChangeEvent<R>) => void;
  readonly onPaginationChange: (event: PaginationChangeEvent) => void;
}

function firstPage<R>(view: GridQuery<R>): GridQuery<R> {
  return view.page.pageIndex === 0
    ? view
    : { ...view, page: { ...view.page, pageIndex: 0 } };
}

/**
 * A server-mode picker's rows, through forms-core's picker loader, made
 * once and handed the latest `load` on every render: the search, the
 * lookup's filters and the grid's sort, column filters and page make the
 * query. Opening, Enter in a search field, a filters change and the grid's
 * own changes ask at once; typing asks after the debounce, from the first
 * page. The loader aborts what is in flight as the picker closes, so a
 * late answer never lands.
 */
export function useServerRows<K extends OptionKey, R, F>(
  picker: ServerLookupPicker<K, R, F>,
  slot: LookupPickerSlot<K, R, F>,
  debounce: number | undefined,
): ServerRows<R> {
  const { gridProps } = picker;
  const options: PickerLoaderOptions<Query<R, F>, R, AbortSignal> = {
    load: (query, signal): Promise<PickerPage<R> | readonly R[]> =>
      picker.load({ ...query, signal }),
    abort: abortSignals,
    schedule: scheduleTimeout,
    debounce,
  };
  const [loader] = useState(() => createPickerLoader(options));
  loader.setOptions(options);
  const load = useSyncExternalStore(
    loader.subscribe,
    loader.getState,
    loader.getState,
  );

  const [view, setView] = useState<GridQuery<R>>(() => ({
    sort: gridProps?.defaultColumnSort ?? [],
    filter: gridProps?.defaultFilter ?? [],
    page: {
      pageIndex: 0,
      pageSize: picker.pageSize ?? DEFAULT_PAGE_SIZE,
    },
  }));
  // The filters held while equal by value, so an inline object asks nothing.
  const [filters, setFilters] = useState(slot.filters);
  if (!sameFilters(filters, slot.filters)) {
    setFilters(slot.filters);
  }
  const { search, searchSubmits } = slot;
  const latest = useRef({ view, search, filters });
  useEffect(() => {
    latest.current = { view, search, filters };
  });

  // What the last query was asked with, `null` before the first.
  const asked = useRef<{
    readonly search: typeof search;
    readonly submits: number;
    readonly filters: F;
  } | null>(null);
  useEffect(() => {
    const before = asked.current;
    asked.current = { search, submits: searchSubmits, filters };
    const next = firstPage(latest.current.view);
    setView(next);
    const query = { search, filters, ...next };
    if (
      before === null ||
      before.submits !== searchSubmits ||
      before.filters !== filters
    ) {
      loader.queryNow(query);
    } else {
      loader.query(query);
    }
  }, [loader, search, searchSubmits, filters]);

  useEffect(
    () => () => {
      loader.destroy();
      asked.current = null;
    },
    [loader],
  );

  function change(next: GridQuery<R>): void {
    setView(next);
    const { search: current, filters: held } = latest.current;
    loader.queryNow({ search: current, filters: held, ...next });
  }

  const page =
    load.kind === "idle" || load.kind === "failed" ? null : load.page;
  return {
    rows: page?.rows ?? NO_ROWS,
    total: page?.total ?? 0,
    loading: load.kind === "loading",
    failed: load.kind === "failed",
    view,
    retry: loader.retry,
    onColumnSortChange: (event) => {
      change(firstPage({ ...view, sort: event.sort }));
      gridProps?.onColumnSortChange?.(event);
    },
    onFilterChange: (event) => {
      change(firstPage({ ...view, filter: event.filter }));
      gridProps?.onFilterChange?.(event);
    },
    onPaginationChange: (event) => {
      change({ ...view, page: event.pagination });
      gridProps?.onPaginationChange?.(event);
    },
  };
}
