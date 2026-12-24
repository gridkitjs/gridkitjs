// React components will be exported from here. They consume the framework-agnostic logic in @gridkitjs/core.
export {
  DataGrid,
  type Borders,
  type CellSelectEvent,
  type CellSelectionChangeEvent,
  type ColumnDefinition,
  type ColumnSelectEvent,
  type ColumnSelectionChangeEvent,
  type ColumnsSelectEvent,
  type DataColumn,
  type DataGridApi,
  type DataGridProps,
  type DataMode,
  type EmptyTemplateContext,
  type GroupByBarVisibility,
  type HoverableConfig,
  type InfiniteScrollConfig,
  type PagerConfig,
  type PagerTemplateContext,
  type PaginationUnit,
  type ReactRenderSlots,
  type ResizeMode,
  type ResolvedColumn,
  type SelectedCell,
  type SelectedColumn,
} from "./DataGrid/DataGrid";
// Every core type a prop, a column definition, a callback or a `DataGridApi`
// method names, and the entries those states are built from, so typing a grid,
// its callbacks or a standalone template needs no import from core. The row
// payloads name no node type of their own, so they come straight from core.
export type {
  AggregateFn,
  AggregateResults,
  AggregateSpec,
  AggregateState,
  BuiltInAggregate,
  CellEditCommitEvent,
  CellEditDraft,
  CellEditState,
  CellSelectionMode,
  CellSelectionState,
  CellTemplateContext,
  ChoiceOption,
  ColumnAlignment,
  ColumnFilterMenuOptions,
  ColumnOrderEvent,
  ColumnOrderState,
  ColumnPin,
  ColumnPinningEvent,
  ColumnPinningState,
  ColumnResizeEvent,
  ColumnSizeDefaults,
  ColumnSizingState,
  ColumnSortEntry,
  ColumnSortEvent,
  ColumnSortState,
  ColumnType,
  ColumnVisibilityEvent,
  ColumnVisibilityState,
  ColumnWrapConfig,
  ContextMenuOpenChangeEvent,
  DisplayRow,
  EditTemplateContext,
  ExportScalar,
  FieldDefinition,
  FieldFormat,
  FieldPath,
  FieldType,
  FilterChangeEvent,
  FilterEntry,
  FilterState,
  FooterTemplateContext,
  FormatLocale,
  GridCommand,
  GridCommandEvent,
  GridCommandTarget,
  GridContextMenuOptions,
  GridContextMenuRequest,
  GridContextMenuTarget,
  GridFilterMenuOptions,
  GridFocus,
  GridMessages,
  GridOptions,
  GridState,
  GridToolbarOptions,
  GroupAggregateDisplay,
  GroupByEntry,
  GroupByEvent,
  GroupByState,
  GroupExpansionEvent,
  GroupExpansionState,
  MenuEntry,
  PaginationChangeEvent,
  PaginationState,
  ResolvedGroupRow,
  ResolvedGroupSummaryRow,
  ResolvedRow,
  RowGroupPosition,
  RowPointerEvent,
  RowProps,
  RowSelectEvent,
  RowSelectionChangeEvent,
  RowsSelectEvent,
  SelectableConfig,
  SelectedCellRef,
  SelectionMode,
  SelectionState,
  SerializedGridState,
  SortDirection,
  ToolbarEntry,
  ToolbarItemAttributes,
} from "@gridkitjs/core";

// Re-exported for the same reason: saving `getState()` as JSON goes through it.
export { serializeGridState } from "@gridkitjs/core";

// Reactive hooks for building custom UI outside the grid's own DOM, each
// subscribing to `DataGridApi.subscribe` via `useSyncExternalStore`.
export { default as usePaginationState } from "./DataGrid/hooks/usePaginationState";
export type { PaginationStateApi } from "./DataGrid/hooks/usePaginationState";
export { default as useGroupByState } from "./DataGrid/hooks/useGroupByState";
export type { GroupByStateApi } from "./DataGrid/hooks/useGroupByState";
export { default as useColumnSortState } from "./DataGrid/hooks/useColumnSortState";
export { default as useSelectionState } from "./DataGrid/hooks/useSelectionState";
export type { SelectionStateApi } from "./DataGrid/hooks/useSelectionState";
export { default as useAggregateState } from "./DataGrid/hooks/useAggregateState";
export { default as useColumnSizingState } from "./DataGrid/hooks/useColumnSizingState";
export { default as useColumnOrderState } from "./DataGrid/hooks/useColumnOrderState";
export { default as useColumnVisibilityState } from "./DataGrid/hooks/useColumnVisibilityState";
export { default as useColumnPinningState } from "./DataGrid/hooks/useColumnPinningState";
export { default as useFilterState } from "./DataGrid/hooks/useFilterState";
export type { FilterStateApi } from "./DataGrid/hooks/useFilterState";

// Re-exported so typing an export — its options, a writer of the app's own,
// the file a writer gives — needs no import from core.
export type {
  ExportAbortSignal,
  ExportFile,
  ExportOptions,
  ExportProgress,
  ExportWriter,
  GridExportOptions,
} from "@gridkitjs/core";

// Re-exported so typing the `print` option, or a call to `print`, needs no
// import from core.
export type { PrintOptions } from "@gridkitjs/core";

// The filter popup in its Excel-style form, spread into `DataGrid`:
// `<DataGrid {...excelFilter} />`.
export { excelFilter } from "@gridkitjs/core";
