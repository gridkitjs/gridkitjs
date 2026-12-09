import { memo, type Ref } from "react";
import type {
  AggregateResults,
  AggregateState,
  FormatLocale,
  GridMessages,
} from "@gridkitjs/core";
import type { ResolvedColumn } from "../DataGrid";
import { classNames } from "../classNames";
import { pinnedCellClassNames, pinnedCellStyle } from "../pinnedCell";
import { textAlignFor } from "../textAlign";
import { renderAggregate } from "./renderAggregate";

interface GridGroupSummaryRowProps<Row> {
  groupId: string;
  /** Nesting depth, matching the group's own level — indents the row the same amount `GridGroupRow` does. */
  level: number;
  /** This row's position in the full (unsliced) display-rows array — see `ResolvedGroupSummaryRow.rowIndex`. */
  rowIndex: number;
  /** This row's absolute position in the whole dataset, unaffected by which page is showing — see `ResolvedGroupSummaryRow.datasetIndex`. */
  datasetIndex: number;
  /** The group's own computed results — identical to its header's `aggregates`. */
  results: AggregateResults;
  aggregates: AggregateState<Row>;
  columns: readonly ResolvedColumn<Row>[];
  /** The grid's `locale`, which values are formatted for. */
  locale: FormatLocale;
  /** The words for a boolean result, from `messages`, memoised by `GridBody`. */
  cellMessages: Pick<GridMessages, "booleanTrue" | "booleanFalse">;
  ref?: Ref<HTMLTableRowElement> | undefined;
}

/**
 * A group's own aggregate results, one real `<td>` per column rather than
 * text inside the header's single spanning cell — the `groupAggregateDisplay:
 * "row"` alternative to `GridGroupRow`'s own inline rendering. Structurally
 * mirrors `GridFooter`'s grand-total row, scoped to one group's `results`
 * instead of the dataset-wide total, and indented the same amount its own
 * `GridGroupRow` is.
 *
 * Presentational: it occupies a real row slot (counted in `rowCount`/
 * `aria-rowindex`, since it is a genuine `<tr>` inside `<tbody>`) but is
 * never a keyboard tab stop — `DataGrid.tsx`'s `isSkippableRow` steps over
 * it during arrow-key navigation the same way this component itself takes
 * no `tabIndex`, `role="row"`/`"gridcell"` only, no interactive attributes.
 *
 * Each cell's alignment follows the same rule `GridFooter`'s own cells do:
 * the first matching spec's `AggregateSpec.alignment` override, falling
 * back to the column's own `alignment` when neither is set.
 */
function GridGroupSummaryRowComponent<Row>({
  groupId,
  level,
  rowIndex,
  datasetIndex,
  results,
  aggregates,
  columns,
  locale,
  cellMessages,
  ref,
}: GridGroupSummaryRowProps<Row>) {
  return (
    <tr
      ref={ref}
      role="row"
      aria-rowindex={datasetIndex + 2}
      data-gridkit-group-summary={groupId}
      // See `GridRow`'s own `data-gridkit-row-index` for why this reads off
      // the array position rather than the DOM's `sectionRowIndex`.
      data-gridkit-row-index={rowIndex}
      className={classNames(
        "gridkit-grid-group-summary-row",
        `is-group-level-${String(level)}`,
      )}
    >
      {columns.map((entry) => {
        const specs = aggregates.filter(
          (candidate) => candidate.columnId === entry.id,
        );

        return (
          <td
            key={entry.id}
            role="gridcell"
            data-gridkit-column={entry.id}
            className={classNames(
              "gridkit-grid-group-summary-cell",
              pinnedCellClassNames(entry),
            )}
            style={{
              textAlign: textAlignFor(specs[0]?.alignment ?? entry.alignment),
              ...pinnedCellStyle(entry),
            }}
          >
            {entry.id === columns[0]?.id && (
              <span
                className="gridkit-grid-group-summary-indent"
                style={{ width: `${String(level * 1.25 + 0.5)}rem` }}
                aria-hidden="true"
              />
            )}
            {specs
              .map((spec) =>
                renderAggregate(
                  results.get(spec.id ?? spec.columnId),
                  spec,
                  entry.column,
                  [],
                  locale,
                  cellMessages,
                ),
              )
              .flatMap((rendered, index) =>
                index === 0 ? [rendered] : [", ", rendered],
              )}
          </td>
        );
      })}
    </tr>
  );
}

/**
 * `memo()`-wrapped for the same reason `GridGroupRow`/`GridRow` are: every
 * prop here is a scalar or an already-narrowed value.
 */
const GridGroupSummaryRow = memo(
  GridGroupSummaryRowComponent,
) as typeof GridGroupSummaryRowComponent;

export default GridGroupSummaryRow;
