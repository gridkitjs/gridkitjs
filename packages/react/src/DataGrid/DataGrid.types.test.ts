import type { ReactNode } from "react";
import { describe, expectTypeOf, it } from "vitest";
import type {
  AggregateFn,
  AggregateResults,
  AggregateSpec,
  AggregateState,
  BuiltInAggregate,
  CellEditCommitEvent,
  CellEditDraft,
  CellEditState,
  ChoiceOption,
  ColumnAlignment,
  ColumnDefinition,
  ColumnFilterMenuOptions,
  ColumnOrderEvent,
  ColumnOrderState,
  ColumnPin,
  ColumnPinningEvent,
  ColumnPinningState,
  ColumnSortEntry,
  ColumnSortEvent,
  ColumnSortState,
  ColumnType,
  ColumnWrapConfig,
  DataGridApi,
  DataGridProps,
  DataMode,
  DisplayRow,
  EditTemplateContext,
  EmptyTemplateContext,
  ExportScalar,
  FieldDefinition,
  FieldFormat,
  FieldPath,
  FieldType,
  FooterTemplateContext,
  FormatLocale,
  GridFilterMenuOptions,
  GroupAggregateDisplay,
  GroupByEntry,
  GroupByEvent,
  GroupByState,
  GroupExpansionEvent,
  GroupExpansionState,
  PaginationChangeEvent,
  PaginationState,
  ResolvedColumn,
  ResolvedGroupRow,
  ResolvedGroupSummaryRow,
  ResolvedRow,
  SelectedCellRef,
  SortDirection,
} from "../index";

interface Row {
  id: string;
  amount: number;
}

type Props = DataGridProps<Row>;
type Api = DataGridApi<Row>;
type Column = ColumnDefinition<Row>;
type ArgumentOf<Callback> =
  NonNullable<Callback> extends (event: infer Event) => void ? Event : never;

// The checks run in `tsc`, not at run time: each pins a type imported from
// the package entry to the prop, column field or method that names it, so a consumer can
// type the grid without importing from `@gridkitjs/core`.
describe("the types DataGrid's props and api name", () => {
  it("are importable from the package entry", () => {
    expectTypeOf<Props["columns"]>().toEqualTypeOf<
      readonly Column[] | undefined
    >();
    expectTypeOf<Column>().toExtend<FieldDefinition<Row>>();
    expectTypeOf<Column["field"]>().toEqualTypeOf<
      FieldPath<Row> | (string & {})
    >();
    expectTypeOf<Column["type"]>().toEqualTypeOf<ColumnType | undefined>();
    expectTypeOf<Column["type"]>().toEqualTypeOf<FieldType | undefined>();
    expectTypeOf<Column["format"]>().toEqualTypeOf<FieldFormat | undefined>();
    expectTypeOf<Column["options"]>().toEqualTypeOf<
      readonly ChoiceOption[] | undefined
    >();
    expectTypeOf<Column["alignment"]>().toEqualTypeOf<
      ColumnAlignment | undefined
    >();
    expectTypeOf<Column["wrap"]>().toEqualTypeOf<
      ColumnWrapConfig | undefined
    >();
    expectTypeOf<Column["filterMenu"]>().toEqualTypeOf<
      ColumnFilterMenuOptions | undefined
    >();
    expectTypeOf<ArgumentOf<Column["footerTemplate"]>>().toEqualTypeOf<
      FooterTemplateContext<Row>
    >();
    expectTypeOf<
      ReturnType<NonNullable<Column["exportValue"]>>
    >().toEqualTypeOf<ExportScalar>();
    expectTypeOf<
      ArgumentOf<Props["emptyTemplate"]>
    >().toEqualTypeOf<EmptyTemplateContext>();

    expectTypeOf<ReturnType<Api["getColumns"]>>().toEqualTypeOf<
      readonly ResolvedColumn<Row>[]
    >();
    expectTypeOf<ResolvedColumn<Row>["header"]>().toEqualTypeOf<ReactNode>();

    expectTypeOf<ArgumentOf<Column["editTemplate"]>>().toEqualTypeOf<
      EditTemplateContext<Row>
    >();
    expectTypeOf<
      EditTemplateContext<Row>["draft"]
    >().toEqualTypeOf<CellEditDraft>();
    expectTypeOf<ArgumentOf<Props["onCellEditCommit"]>>().toEqualTypeOf<
      CellEditCommitEvent<Row>
    >();
    expectTypeOf<
      Extract<CellEditState, { kind: "editing" }>["draft"]
    >().toEqualTypeOf<CellEditDraft>();
    expectTypeOf<
      ReturnType<Api["getCellEdit"]>
    >().toEqualTypeOf<CellEditState>();
    expectTypeOf<
      Parameters<Api["startCellEdit"]>[0]
    >().toEqualTypeOf<SelectedCellRef>();

    expectTypeOf<Props["columnSort"]>().toEqualTypeOf<
      ColumnSortState | undefined
    >();
    expectTypeOf<ColumnSortState[number]>().toEqualTypeOf<ColumnSortEntry>();
    expectTypeOf<ColumnSortEntry["direction"]>().toEqualTypeOf<SortDirection>();
    expectTypeOf<
      ArgumentOf<Props["onColumnSortChange"]>
    >().toEqualTypeOf<ColumnSortEvent>();

    expectTypeOf<Props["columnOrder"]>().toEqualTypeOf<
      ColumnOrderState | undefined
    >();
    expectTypeOf<
      ArgumentOf<Props["onColumnOrderChange"]>
    >().toEqualTypeOf<ColumnOrderEvent>();

    expectTypeOf<Props["columnPinning"]>().toEqualTypeOf<
      ColumnPinningState | undefined
    >();
    expectTypeOf<
      ArgumentOf<Props["onColumnPinningChange"]>
    >().toEqualTypeOf<ColumnPinningEvent>();
    expectTypeOf<
      ReturnType<Api["getColumnPinning"]>
    >().toEqualTypeOf<ColumnPinningState>();
    expectTypeOf<Parameters<Api["pinColumn"]>[1]>().toEqualTypeOf<ColumnPin>();

    expectTypeOf<Props["groupBy"]>().toEqualTypeOf<GroupByState | undefined>();
    expectTypeOf<GroupByState[number]>().toEqualTypeOf<GroupByEntry>();
    expectTypeOf<
      ArgumentOf<Props["onGroupByChange"]>
    >().toEqualTypeOf<GroupByEvent>();

    expectTypeOf<Props["groupExpansion"]>().toEqualTypeOf<
      GroupExpansionState | undefined
    >();
    expectTypeOf<
      ArgumentOf<Props["onGroupExpansionChange"]>
    >().toEqualTypeOf<GroupExpansionEvent>();

    expectTypeOf<Props["dataMode"]>().toEqualTypeOf<DataMode | undefined>();

    expectTypeOf<Props["pagination"]>().toEqualTypeOf<
      PaginationState | undefined
    >();
    expectTypeOf<
      ArgumentOf<Props["onPaginationChange"]>
    >().toEqualTypeOf<PaginationChangeEvent>();

    expectTypeOf<Props["aggregates"]>().toEqualTypeOf<
      AggregateState<Row> | undefined
    >();
    expectTypeOf<AggregateState<Row>[number]>().toEqualTypeOf<
      AggregateSpec<Row>
    >();
    expectTypeOf<AggregateSpec<Row>["fn"]>().toEqualTypeOf<
      BuiltInAggregate | AggregateFn<Row>
    >();
    expectTypeOf<Props["groupAggregateDisplay"]>().toEqualTypeOf<
      GroupAggregateDisplay | undefined
    >();

    expectTypeOf<Props["filterMenu"]>().toEqualTypeOf<
      GridFilterMenuOptions | undefined
    >();
    expectTypeOf<Props["locale"]>().toEqualTypeOf<FormatLocale | undefined>();

    expectTypeOf<
      ReturnType<Api["getAggregates"]>
    >().toEqualTypeOf<AggregateResults>();
    expectTypeOf<ReturnType<Api["getDisplayRows"]>>().toEqualTypeOf<
      readonly DisplayRow<Row>[]
    >();
    expectTypeOf<DisplayRow<Row>>().toEqualTypeOf<
      ResolvedRow<Row> | ResolvedGroupRow | ResolvedGroupSummaryRow
    >();
  });
});
