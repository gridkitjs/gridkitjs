import type { FieldType } from "@gridkitjs/forms-core";

import type { ColumnFilterMenuOptions } from "./filterMenu/options";
import type { ExportScalar } from "./export/types";

/**
 * Values a cell shows as-is instead of being drilled into. Arrays and `Date`s
 * are cell values rather than groups of columns, and `null` cannot be
 * introspected, so all three end a path.
 */
type LeafValue =
  | bigint
  | boolean
  | number
  | string
  | symbol
  | null
  | undefined
  | Date
  | readonly unknown[]
  | ((...args: never[]) => unknown);

/** Keys of `T` holding a leaf value — the only ones a path may end on. */
type LeafKey<T> = {
  [K in keyof T & string]: NonNullable<T[K]> extends LeafValue ? K : never;
}[keyof T & string];

/**
 * Every addressable field of `Row`, one level deep: `"Id"` for a flat field,
 * `"Application.Id"` for a leaf inside a nested object. A nested object
 * contributes only its leaf children, never itself and never anything deeper.
 */
export type FieldPath<Row> = {
  [K in keyof Row & string]: NonNullable<Row[K]> extends LeafValue
    ? K
    : `${K}.${LeafKey<NonNullable<Row[K]>>}`;
}[keyof Row & string];

/**
 * The value type of a column's cells: forms-core's `FieldType`, so a column
 * and a form field name a type the same way.
 */
export type ColumnType = FieldType;

export type ColumnAlignment = "left" | "center" | "right";

/**
 * What `cellTemplate` receives. An object rather than positional arguments so
 * that a later addition — a sort state, whether the row is selected — is not a
 * breaking change to every template already written.
 */
export interface CellTemplateContext<Row> {
  /**
   * This cell's value, read off the column's field path. `unknown` because a
   * dotted path's type cannot be recovered here; a template narrows it.
   */
  value: unknown;
  /** The whole row, for a template that needs a sibling field. */
  row: Row;
  /** Position among the rows as rendered — the index within the current page once paging is on. */
  rowIndex: number;
  /** This row's absolute position in the whole filtered/sorted/grouped dataset, unaffected by which page is showing. */
  datasetIndex: number;
  /** This row's id, as `resolveRowId` settled it. */
  rowId: string;
  /** Whether this row is selected, so a template can style itself to match. */
  selected: boolean;
}

/**
 * What a column's `footerTemplate` receives. Mirrors `CellTemplateContext`'s
 * shape where it applies — `value`, `rows` — minus everything scoped to one
 * rendered row (`rowIndex`, `rowId`, `selected`), since a footer addresses
 * every row an aggregate was computed over at once, not a single one.
 */
export interface FooterTemplateContext<Row> {
  /** This column's aggregate result, as `computeAggregates` produced it. */
  value: unknown;
  /** Every row the aggregate was computed over — the grand total's full dataset, or one group's full leaf descendants. */
  rows: readonly Row[];
}

/**
 * What `editTemplate` receives: the cell being edited, the edit's draft and
 * the functions that change and end it. An object for the same reason
 * `CellTemplateContext` is one.
 */
export interface EditTemplateContext<Row> {
  /** The cell's value as `dataSource` holds it now, read off the column's field path. */
  readonly value: unknown;
  readonly row: Row;
  readonly rowId: string;
  readonly columnId: string;
  /** The column's header as text, to name the control by (`aria-label`). */
  readonly label: string;
  /** What the editor holds so far; `{ kind: "current" }` until it changes. */
  readonly draft: CellEditDraft;
  /** Why the last commit was refused, or `null` while none was. */
  readonly error: string | null;
  /** The id of the element showing `error`, for the control's `aria-describedby`. */
  readonly errorId: string;
  /** Makes `value` the draft, committed as it is. */
  readonly setValue: (value: unknown) => void;
  /** Makes `text` the draft, read through the column's parser on commit. */
  readonly setText: (text: string) => void;
  /** Commits the draft, as Enter does. */
  readonly commit: () => void;
  /** Ends the edit without committing, as Escape does. */
  readonly cancel: () => void;
}

/**
 * @typeParam Node - What a header or cell renders to. This package is
 * framework-agnostic so it defaults to `string`; `@gridkitjs/react` binds it to
 * `ReactNode` so a template can return JSX.
 */
export interface ColumnDefinition<Row, Node = string> {
  /**
   * Path to this cell's value: a key of `Row`, or `"Parent.Child"` for a leaf
   * one level inside a nested object. Any string still compiles — the union
   * exists to drive autocomplete, not to lock the grid down.
   */
  field: FieldPath<Row> | (string & {});
  /**
   * Stable identity for state keyed by this column. Defaults to `field`, which
   * is unique in the common case but need not be — two columns may render the
   * same field differently.
   */
  id?: string | undefined;
  /**
   * The column's name as plain text. The header shows it when there is no
   * `headerTemplate`, and anything that needs the name as text rather than
   * markup — a screen-reader announcement, an export — reads it even when
   * there is one, since a template's output need not be text at all.
   */
  header?: string | undefined;
  /** Header content, or a function returning it at render time. */
  headerTemplate?: Node | (() => Node) | undefined;
  /**
   * Renders this column's cells in place of the text `formatCellValue` makes
   * of the value at `field`. The raw value is still resolved and handed over,
   * so a template never repeats the field path.
   */
  cellTemplate?: ((context: CellTemplateContext<Row>) => Node) | undefined;
  /**
   * Renders this column's own aggregate result in a group footer or the
   * grand-total footer, in place of the raw computed value. Absent for a
   * column with no aggregate: nothing is shown, the same way a column
   * missing from `AggregateState` contributes no cell to either footer.
   */
  footerTemplate?: ((context: FooterTemplateContext<Row>) => Node) | undefined;
  /**
   * The value type of this column's cells. Absent, the column has none: it
   * sorts as `compareValues` does without a type, two numbers or two `Date`s
   * by value and any other pair as text.
   */
  type?: ColumnType | undefined;
  /**
   * `Intl` options for how this column's values read as text: number options
   * for a numeric `type`, date options for a date or time one. Passed to
   * `Intl.NumberFormat`/`Intl.DateTimeFormat` with the grid's `locale` — see
   * `formatCellValue` for the defaults each `type` starts from. Setting it,
   * or the grid's `locale`, is what turns that formatting on: without either,
   * numbers print as-is and dates through `toLocaleString()`.
   */
  format?: Intl.NumberFormatOptions | Intl.DateTimeFormatOptions | undefined;
  /**
   * Turns a value into the text shown for it, in place of `format` and
   * `type`. Applies wherever this column's values are shown as text — its
   * cells and its aggregates. `row` is the cell's row, and `undefined` for a
   * value no single row owns: an aggregate result, or a group header's value.
   */
  valueFormatter?:
    ((value: unknown, row: Row | undefined) => string) | undefined;
  /**
   * Alignment of this column's cells. This package is framework-agnostic so it
   * defaults to `left` (`right` for numbers);
   */
  alignment?: ColumnAlignment | undefined;
  /**
   * Width in px this column starts at. A user resize overrides it for as long
   * as that resize lives in the sizing state.
   */
  width?: number | undefined;
  /** Lower bound a resize may not drag below. */
  minWidth?: number | undefined;
  /** Upper bound a resize may not drag above. */
  maxWidth?: number | undefined;
  /** Whether this column can be resized, overriding the grid-level default. */
  resizable?: boolean | undefined;
  /**
   * Whether this column can be dragged to a new position, overriding the
   * grid-level default. A column that cannot move can still be moved past.
   */
  reorderable?: boolean | undefined;
  /** Whether this column can be sorted, overriding the grid-level default. */
  sortable?: boolean | undefined;
  /**
   * Whether this column has a filter menu, overriding the grid-level
   * `filterableColumns`. Like `sortable`, it gates the user's way in and
   * nothing else: a filter on the column set in code still applies.
   */
  filterable?: boolean | undefined;
  /**
   * This column's own filter menu settings — its editor and the operators
   * its conditions offer — over the grid's `filterMenu`.
   */
  filterMenu?: ColumnFilterMenuOptions | undefined;
  /** Whether this column can be grouped by, overriding the grid-level default. */
  groupable?: boolean | undefined;
  /**
   * Whether this column's header shows its group-toggle icon, overriding
   * the grid-level default. Purely a rendering choice — it does not affect
   * whether the column can be grouped by (`groupable`) or the
   * `Alt+ArrowDown` shortcut, which keeps working with the icon hidden, the
   * same way the resize handle stays `aria-hidden` while `Alt+ArrowLeft`/
   * `ArrowRight` still resize.
   */
  groupToggleIcon?: boolean | undefined;
  /**
   * Whether this column's header may be dragged into the group-by bar to
   * add it to the active grouping, overriding the grid-level default.
   * Distinct from `groupable`: a column can be groupable via its header's
   * click/`Alt+ArrowDown` toggle, via this drag, both, or neither.
   */
  groupByDraggable?: boolean | undefined;
  /**
   * Lets this column's header and/or cell text wrap onto multiple lines
   * instead of the grid's default single line with an ellipsis. Off by
   * default: wrapping changes row height, so it stays a column's own choice
   * rather than something a minor release could turn on under an existing
   * grid.
   */
  wrap?: ColumnWrapConfig | undefined;
  /**
   * Extra class names appended to this column's `th`. An escape hatch for a
   * consumer's own CSS — nothing in this package reads them — for anything
   * `wrap` and the rest of this type don't cover.
   */
  headerClassName?: string | undefined;
  /**
   * Extra class names appended to this column's `td`, on every row. Static
   * per column: a per-row condition is already `cellTemplate`'s job (a
   * template returning its own markup with a conditional class), so this
   * stays a plain string rather than taking the row.
   */
  cellClassName?: string | undefined;
  /**
   * Whether this column starts out hidden. A hidden column is not rendered
   * but is still a column of the grid: a sort, filter or grouping on it
   * still applies, and it keeps its place in the column order. The user
   * showing or hiding it lives in `ColumnVisibilityState`, which wins over
   * this for as long as it holds an entry for the column.
   */
  hidden?: boolean | undefined;
  /**
   * Whether the user may hide this column — from its header's menu, or the
   * column chooser. Defaults to `true`. Like `sortable`, it gates the user's
   * ways to do it and nothing else: `hideColumns` still hides the column.
   */
  hideable?: boolean | undefined;
  /**
   * Pins this column to the grid's inline start or end edge, where it stays
   * while the other columns scroll sideways. `"start"` is the left edge in a
   * left-to-right page and the right edge in a right-to-left one. Pinned
   * columns are drawn ahead of, or after, every unpinned one, each group in
   * column order. Pinning or unpinning it later lives in
   * `ColumnPinningState`, which wins over this for as long as it holds an
   * entry for the column.
   */
  pinned?: "start" | "end" | undefined;
  /**
   * Whether this column is written to an export, a clipboard copy or a
   * print. Defaults to `true`. `false` keeps it out of every one of them —
   * even when an export names it by id — for a column whose cells mean
   * nothing off screen, such as one of action buttons.
   */
  exportable?: boolean | undefined;
  /**
   * The typed value an export stores for this column's cells, where the raw
   * value at `field` is not the one to keep — an id to resolve into a name,
   * a string date to turn into a `Date`. Only a format that keeps typed
   * values (a spreadsheet, JSON) reads it; the text every format writes
   * still comes from `formatCellValue`, so what is exported reads as what
   * is shown.
   */
  exportValue?: ((value: unknown, row: Row) => ExportScalar) | undefined;
  /**
   * Whether the user may edit this column's cells: for every row, or for
   * the rows the function accepts. Off by default. The grid never writes
   * the value itself: a commit is reported through `onCellEditCommit`, and
   * the cell shows what `dataSource` holds until the app passes new rows.
   */
  editable?: boolean | ((row: Row) => boolean) | undefined;
  /**
   * Turns the text typed into an editor into the value to commit, the
   * inverse of `valueFormatter`. It cannot refuse: text it cannot read
   * becomes a value `validate` refuses, such as `NaN`. Absent, `type` picks
   * the reading — see `parseCellText`. The grid always passes the cell's
   * row; `undefined` is for a form field built from the same definition,
   * whose record may not exist yet.
   */
  valueParser?: ((text: string, row: Row | undefined) => unknown) | undefined;
  /**
   * Checks a value about to be committed: a message refuses it and keeps
   * the editor open showing that message; `null` accepts it. Not called for
   * a value equal to the cell's own, which closes the editor unreported.
   * `row` is as `valueParser` receives it.
   */
  validate?:
    ((value: unknown, row: Row | undefined) => string | null) | undefined;
  /**
   * Renders this column's editor in place of the built-in one for its
   * `type`. Typing, Backspace and Delete on the cell do not start it.
   */
  editTemplate?: ((context: EditTemplateContext<Row>) => Node) | undefined;
}

/** Which parts of a column opt out of the grid's default single-line text. */
export interface ColumnWrapConfig {
  header?: boolean | undefined;
  cells?: boolean | undefined;
}

/**
 * Widths the user has changed, keyed by column id. Holding only what changed —
 * rather than every width — means a `width` edited in the column definition
 * still takes effect, and resetting is discarding the state.
 */
export type ColumnSizingState = Readonly<Record<string, number>>;

/** The active page, and how many rows/units make one up. */
export interface PaginationState {
  readonly pageIndex: number; // 0-based
  readonly pageSize: number;
}

/**
 * What a grouped grid's `pageSize` counts. `"group"` counts top-level groups,
 * each with everything beneath it, so a page never splits a group. `"row"`
 * counts data rows and collapsed group headers, so every page holds
 * `pageSize` of them however large the groups are; a page continuing a group
 * starts with that group's headers again. An ungrouped grid pages by data
 * rows under either.
 */
export type PaginationUnit = "group" | "row";

/**
 * Who sorts, filters and pages the rows. `"client"`: the grid does, over
 * every row it holds. `"server"`: the app's server already has, so the grid
 * shows the rows it is given in the order given, and counts pages from the
 * total the app supplies. A minor release may add a mode, so a `switch` over
 * it needs a `default`.
 */
export type DataMode = "client" | "server";

/** Reports a user page/page-size change whole — the one to persist from, mirroring ColumnSortEvent. */
export interface PaginationChangeEvent {
  readonly pagination: PaginationState;
  readonly pageCount: number;
}

/** Sizes used for a column that does not specify its own. */
export interface ColumnSizeDefaults {
  width: number;
  minWidth: number;
  maxWidth: number;
}

/** The bounds a column's width is held between, resolved once from both. */
export interface ColumnConstraints {
  minWidth: number;
  maxWidth: number;
}

/**
 * Grid-level defaults a column falls back to when it does not set its own.
 * Sizes are grouped so the rest of the grid's defaults have somewhere to go.
 */
export interface ColumnResolveOptions {
  sizes?: Partial<ColumnSizeDefaults> | undefined;
  /** Whether columns are resizable, unless a column says otherwise. */
  resizable?: boolean | undefined;
  /** Whether columns are reorderable, unless a column says otherwise. */
  reorderable?: boolean | undefined;
  /** Whether columns may be dragged into the group-by bar, unless a column says otherwise. */
  groupByDraggable?: boolean | undefined;
  /** Columns pinned or unpinned over their definitions' `pinned`. */
  pinning?: ColumnPinningState | undefined;
}

/**
 * How a column's width relates to the grid's.
 *
 * `"fit"` keeps the columns filling the grid: the space a column gives up is
 * handed to the others, and the space it takes comes out of them. `"fixed"`
 * lets every column keep its own width, so a resize moves one column and
 * nothing else, and the grid scrolls or leaves a gap accordingly.
 */
export type ResizeMode = "fit" | "fixed";

/**
 * A column as the data stages read it — filtering, sorting, grouping and
 * aggregating need its id and its definition's `field` and `type`, never its
 * width. Kept apart from `ResolvedColumn` so that a resize or a viewport
 * change, which re-resolves every width, leaves these stages' input — and so
 * their output — untouched. `ResolvedColumn` satisfies it structurally.
 */
export interface DataColumn<Row, Node = string> {
  readonly id: string;
  readonly column: ColumnDefinition<Row, Node>;
}

/**
 * A column paired with everything it takes to render it. Each field is a
 * decision made once here rather than in each adapter, so a second framework
 * binding renders identically without repeating the logic.
 */
export interface ResolvedColumn<Row, Node = string> {
  column: ColumnDefinition<Row, Node>;
  id: string;
  width: number;
  /**
   * Whether `width` came from the sizing state rather than the column
   * definition — that is, whether the user set it. Auto-fit leaves these
   * columns alone so that resizing one does not undo itself.
   */
  sized: boolean;
  /**
   * What the header shows: the column's own `headerTemplate`, else its
   * `header`, else a label read off the field path. `string` is in the
   * union because both fallbacks are text whatever `Node` is bound to.
   */
  label: Node | string;
  /** Whether this column can be resized, after the grid-level default. */
  resizable: boolean;
  /** Whether this column can be dragged, after the grid-level default. */
  reorderable: boolean;
  /** Whether this column's header may be dragged into the group-by bar, after the grid-level default. */
  groupByDraggable: boolean;
  /** How this column's cells align, after falling back to its type. */
  alignment: ColumnAlignment;
  /** The edge this column is pinned to, after the pinning state, or `"none"`. */
  pinned: ColumnPin;
  /**
   * How far, in px, a pinned column sits from its edge: the summed widths of
   * the columns pinned to the same edge between it and that edge. `0` for
   * the column nearest the edge, and for an unpinned column.
   */
  pinOffset: number;
  /**
   * Whether this column is the last pinned to the start edge or the first
   * pinned to the end edge — the one beside the scrolling columns, where a
   * divider goes.
   */
  pinEdge: boolean;
}

/**
 * A resize in progress. It captures its constraints up front so that applying
 * a pointer position is arithmetic on numbers alone — no column, no DOM.
 */
export interface ColumnResizeSession {
  readonly columnId: string;
  readonly startWidth: number;
  readonly startPosition: number;
  readonly constraints: ColumnConstraints;
}

/**
 * Reports a user resize. `phase` separates the two audiences: `"move"` fires
 * continuously for live feedback, `"end"` once on release — the one to persist.
 */
export interface ColumnResizeEvent {
  readonly columnId: string;
  readonly width: number;
  readonly sizing: ColumnSizingState;
  readonly phase: "move" | "end";
}

/**
 * Columns shown (`true`) or hidden (`false`) since the grid started, keyed by
 * column id. Holding only what changed, the way `ColumnSizingState` does: a
 * column absent from it follows its definition's `hidden`, so a definition
 * edited later still takes effect for every column the user never touched.
 */
export type ColumnVisibilityState = Readonly<Record<string, boolean>>;

/**
 * Reports columns shown or hidden. `columnIds` lists every column the one
 * change touched — showing three columns at once is one event, not three —
 * and `visibility` is the whole state to persist from.
 */
export interface ColumnVisibilityEvent {
  readonly columnIds: readonly string[];
  readonly visibility: ColumnVisibilityState;
}

/**
 * The edge a column is pinned to: the grid's inline `"start"` or `"end"`, or
 * `"none"` for a column that scrolls with the rest.
 */
export type ColumnPin = "start" | "end" | "none";

/**
 * Columns pinned or unpinned since the grid started, keyed by column id.
 * Holding only what changed, the way `ColumnVisibilityState` does: a column
 * absent from it follows its definition's `pinned`, and `"none"` unpins a
 * column its definition pins.
 */
export type ColumnPinningState = Readonly<Record<string, ColumnPin>>;

/**
 * Reports columns pinned or unpinned. `columnIds` lists every column the one
 * change touched, and `pinning` is the whole state to persist from.
 */
export interface ColumnPinningEvent {
  readonly columnIds: readonly string[];
  readonly pinning: ColumnPinningState;
}

/**
 * Column ids in the order they render. It need not list every column: one
 * absent from it keeps its position among the definitions and follows those
 * that are listed.
 */
export type ColumnOrderState = readonly string[];

/**
 * Which side of a column a drop lands on, normalised away by
 * `resolveDropBefore` so it reaches no state.
 */
export type DropSide = "before" | "after";

/**
 * Reports a user reorder. Unlike a resize there is no `"move"` phase — the
 * order does not change until the drop.
 */
export interface ColumnOrderEvent {
  readonly columnId: string;
  readonly order: ColumnOrderState;
}

/** Which way a column sorts. */
export type SortDirection = "asc" | "desc";

/** One column's place in a stacked sort, and which way it sorts. */
export interface ColumnSortEntry {
  readonly columnId: string;
  readonly direction: SortDirection;
}

/**
 * The active sort, in priority order: index 0 sorts first, ties broken by
 * index 1, and so on down the stack. Empty for an unsorted grid, mirroring
 * `SelectionState`'s empty array for "nothing selected".
 */
export type ColumnSortState = readonly ColumnSortEntry[];

/**
 * Reports a user sort change whole — the stack to persist from. No `phase`:
 * unlike a resize, a sort has no in-progress state, only before and after.
 */
export interface ColumnSortEvent {
  readonly columnId: string;
  readonly sort: ColumnSortState;
}

/** One level of a stacked group-by, outer to inner. Mirrors ColumnSortEntry. */
export interface GroupByEntry {
  readonly columnId: string;
  /** Order of this level's own group values (not row order within a group). Defaults to "asc". */
  readonly direction?: SortDirection;
}

/**
 * The active grouping, outer to inner: index 0 groups first, each
 * subsequent index nests inside it. Empty for an ungrouped grid, mirroring
 * ColumnSortState's empty array for "no sort".
 */
export type GroupByState = readonly GroupByEntry[];

/**
 * Reports a user group-by change whole — the stack to persist from. Mirrors
 * ColumnSortEvent's `{columnId, sort}` shape.
 */
export interface GroupByEvent {
  readonly columnId: string;
  readonly groupBy: GroupByState;
}

/**
 * Which groups are expanded, as a policy with exceptions: under
 * `allExpanded` every group is expanded but those whose `groupId` is in
 * `except`; under `allCollapsed` every group is collapsed but those. The
 * mode covers every group, including one hidden under a collapsed ancestor
 * and one that appears only after the state was set, so `except` holds just
 * the groups toggled against it.
 */
export type GroupExpansionState =
  | { readonly mode: "allExpanded"; readonly except: readonly string[] }
  | { readonly mode: "allCollapsed"; readonly except: readonly string[] };

/**
 * Reports a user expansion change. `groupId` is the group toggled, or `null`
 * for expandAllGroups/collapseAllGroups and setGroupExpansion, which touch
 * every group in one call rather than one at a time.
 */
export interface GroupExpansionEvent {
  readonly groupId: string | null;
  readonly expansion: GroupExpansionState;
}

/**
 * One group header in a grouped result. `path` is every ancestor value
 * down to and including this group's own, outermost first — what a header
 * template needs to render "West / Enterprise", not just "Enterprise".
 *
 * Not parameterized by `Row`: nothing here holds a `Row`-typed value today —
 * `aggregates` holds computed `unknown` results, not rows themselves.
 */
export interface ResolvedGroupRow {
  readonly kind: "group";
  /** Stable id for this node: this plan's join of `path`, used as the React key and in GroupExpansionState's `except`. Opaque — build it with `groupRowId`, never construct one by hand. */
  readonly groupId: string;
  /** Nesting depth, 0 for a top-level group. */
  readonly level: number;
  readonly columnId: string;
  /** This level's own value — the last entry of `path`. */
  readonly value: unknown;
  readonly path: readonly unknown[];
  readonly expanded: boolean;
  /** Leaf row count under this group, regardless of collapse state. */
  readonly count: number;
  /** 1-based place among the groups sharing its parent, for `aria-posinset`: the same on every page. */
  readonly position: number;
  /** How many groups share its parent, itself included, for `aria-setsize`: the same on every page. */
  readonly setSize: number;
  /** Position among the display rows as rendered — same invariant ResolvedRow.rowIndex keeps. */
  readonly rowIndex: number;
  /** This header's absolute position in the whole filtered/sorted/grouped dataset, matching ResolvedRow.datasetIndex. */
  readonly datasetIndex: number;
  /**
   * This group's own aggregate results, computed over its full leaf-row
   * descendants regardless of collapse state — see `withGroupAggregates`.
   * Empty when no `AggregateState` is active.
   */
  readonly aggregates: AggregateResults;
}

/**
 * A group's own aggregate results, rendered as a row of its own rather than
 * inline in its header — see `groupAggregateDisplay: "row"`. Emitted by
 * `withGroupAggregates` immediately after a group's last visible
 * descendant (its last nested group or data row, or immediately after its
 * own header when collapsed), at that same group's `level`, one per group
 * with `AggregateState` active — mirroring `ResolvedGroupRow` closely
 * enough that the two are meant to be read side by side.
 */
export interface ResolvedGroupSummaryRow {
  readonly kind: "group-summary";
  /** The group this summary belongs to — shared with that group's own `ResolvedGroupRow.groupId`, not a new id of its own. */
  readonly groupId: string;
  /** Nesting depth, matching the group's own `level`. */
  readonly level: number;
  /** Position among the display rows as rendered — same invariant every other DisplayRow's `rowIndex` keeps. */
  readonly rowIndex: number;
  /** This row's absolute position in the whole filtered/sorted/grouped dataset, matching ResolvedRow.datasetIndex. */
  readonly datasetIndex: number;
  /** This group's own aggregate results — identical to its `ResolvedGroupRow.aggregates`, computed once and shared rather than recomputed. */
  readonly aggregates: AggregateResults;
}

/**
 * One entry of a grouped result: a data row (`kind: "data"`), a group header
 * (`kind: "group"`), or — only when `groupAggregateDisplay: "row"` is
 * active — that group's own summary row (`kind: "group-summary"`).
 * Discriminate with `entry.kind`.
 */
export type DisplayRow<Row> =
  ResolvedRow<Row> | ResolvedGroupRow | ResolvedGroupSummaryRow;

/** A reducer this package computes without a custom `AggregateFn`. */
export type BuiltInAggregate =
  "sum" | "avg" | "min" | "max" | "count" | "countDistinct";

/**
 * Called with every raw row in scope — always the full leaf set, never a
 * partial reduction combined from child groups, so a non-associative
 * aggregate (median, distinct count) is never computed from
 * already-aggregated values. Mirrors `FilterPredicate`'s shape, minus the
 * per-row `value` since an aggregate reduces across rows rather than
 * testing one.
 */
export type AggregateFn<Row> = (rows: readonly Row[]) => unknown;

/** One aggregate to compute against a column — a built-in reducer, or custom logic via `fn`. */
export interface AggregateSpec<Row> {
  readonly columnId: string;
  readonly fn: BuiltInAggregate | AggregateFn<Row>;
  /** Distinguishes two aggregates on the same column (e.g. both sum and avg of Amount). Defaults to columnId, mirroring ColumnDefinition.id defaulting to field. */
  readonly id?: string;
  /**
   * Overrides this aggregate's own cell alignment, in the grand-total
   * footer and a group's own summary row (`groupAggregateDisplay: "row"`)
   * — inline rendering (`"inline"`) is text, not a cell, so this has no
   * effect there. Falls back to the column's own `alignment` when omitted.
   * When two specs share a column and disagree, the first one in
   * `AggregateState` wins for that shared cell, since one `<td>` can only
   * take one `text-align`.
   */
  readonly alignment?: ColumnAlignment;
}

/**
 * The active aggregates to compute. Empty for a grid with none, mirroring
 * `FilterState`'s empty array for "no filter". A fully controlled prop —
 * unlike `sort`/`filter`/`groupBy`/`pagination`, there is no built-in UI
 * affordance for a user to add or remove an aggregate interactively.
 */
export type AggregateState<Row> = readonly AggregateSpec<Row>[];

/** One computed aggregate result, keyed by `spec.id ?? spec.columnId`. */
export type AggregateResults = ReadonlyMap<string, unknown>;

/**
 * Where a group's own aggregate results render. `"inline"` (the default)
 * keeps them as text in the group header itself, next to its leaf-row
 * count. `"row"` instead emits a `ResolvedGroupSummaryRow` immediately
 * after that group's last visible descendant, with each aggregate's value
 * in the `<td>` for its own column — the same alignment a grand-total
 * footer cell has to its column, just scoped to one group instead of the
 * whole dataset.
 */
export type GroupAggregateDisplay = "inline" | "row";

interface FilterEntryBase<Row> {
  readonly columnId?: FieldPath<Row> | (string & {});
}

/** Matches a column's stringified value against an SQL LIKE-style query. */
export interface TextFilterEntry<Row> extends FilterEntryBase<Row> {
  readonly kind: "text";
  /**
   * A bare query is an exact match; `%text%` is contains; `text%` is
   * starts-with; `%text` is ends-with. Always case-insensitive. Only the
   * first and last characters are read as anchors — a `%` anywhere else is
   * a literal character, not a wildcard.
   */
  readonly query: string;
}

/**
 * Matches a column's actual (non-stringified) value by strict equality —
 * only when the column's resolved `type` agrees: `number`/`decimal`/
 * `currency`/`percent` for a `number` value, `boolean` for a `boolean`
 * value, `date`/`dateTime`/`time` for a `Date` value (compared via
 * `getTime()`). A `value` against a column of the wrong type never matches,
 * rather than silently stringifying and falling through to a text
 * comparison — the whole point of this variant existing separately from
 * `TextFilterEntry` is that it doesn't do that.
 */
export interface ValueFilterEntry<Row> extends FilterEntryBase<Row> {
  readonly kind: "value";
  readonly value: number | boolean | Date;
}

export type FilterPredicate<Row> = (value: unknown, row: Row) => boolean;

/**
 * Matches via caller-supplied logic — a numeric range, a cross-field
 * combination, anything `query`/`value` can't express. Called once per row,
 * not per column: when `columnId` is given, `value` is that column's value,
 * resolved for convenience; when it's omitted, `value` is `undefined` and
 * the predicate is expected to read whatever it needs off `row` itself.
 */
export interface PredicateFilterEntry<Row> extends FilterEntryBase<Row> {
  readonly kind: "predicate";
  readonly predicate: FilterPredicate<Row>;
}

/**
 * A nested group of entries, combined with `combinator` instead of the
 * implicit AND every top-level `FilterState` uses. `entries` is itself a
 * `FilterState<Row>`, so groups nest to any depth — the only entry variant
 * with no `columnId` of its own, since it isn't scoped to one column, only
 * to the entries it composes.
 */
export interface GroupFilterEntry<Row> {
  readonly kind: "group";
  readonly combinator: "and" | "or";
  readonly entries: FilterState<Row>;
}

/**
 * What an `OperatorFilterEntry` asks of a cell. `contains`, `notContains`,
 * `startsWith` and `endsWith` read the value as text; the rest compare it as
 * the column's `type` says.
 */
export type FilterOperator =
  | "eq"
  | "ne"
  | "contains"
  | "notContains"
  | "startsWith"
  | "endsWith"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "between"
  | "in"
  | "isEmpty"
  | "isNotEmpty";

/** A value an `OperatorFilterEntry` compares a cell against. */
export type FilterScalar = string | number | boolean | Date | null;

/**
 * Matches one column's value by a named operator — plain data, unlike a
 * predicate, so a filter built from these can be saved and restored.
 *
 * `value` is one `FilterScalar` for most operators, a list of them for
 * `in`, a `[low, high]` pair for `between` (both ends inclusive), and
 * absent for `isEmpty`/`isNotEmpty`.
 *
 * - An empty cell is `null`, `undefined` or `""`. `isEmpty` matches it,
 *   `isNotEmpty` does not, and so does no other operator — except `ne` and
 *   `notContains`, which match it: a "not" filter must not quietly drop the
 *   blanks. Each of those two is the exact opposite of `eq`/`contains`.
 * - The text operators compare the stringified value, case-insensitively.
 * - `eq`, `ne`, `gt`, `gte`, `lt`, `lte` and `between` compare as
 *   `compareValues` does under the column's `type`: numerically,
 *   chronologically, or as text (case-insensitively, like a query). A cell
 *   of another kind — a string in a number column — is never equal, greater
 *   or less.
 * - `in` matches the values grouping would put in the same group.
 * - A date column reads a string `value` as the date it names: a day
 *   without a time (`"2026-03-01"`) as that day at local midnight, a string
 *   with a time as `new Date(value)` reads it. Pass a `Date`, or a string
 *   with an offset (`"2026-03-01T00:00:00Z"`), for an exact moment.
 * - A `value` of the wrong kind for the column — a string against a number
 *   column, a missing pair for `between` — matches no row at all, as a
 *   `ValueFilterEntry` of the wrong type doesn't.
 */
export interface OperatorFilterEntry<Row> {
  readonly kind: "operator";
  readonly columnId: FieldPath<Row> | (string & {});
  readonly operator: FilterOperator;
  readonly value?: FilterScalar | readonly FilterScalar[];
}

/** One condition of a `FilterState`, its `kind` naming which of the five. */
export type FilterEntry<Row> =
  | TextFilterEntry<Row>
  | ValueFilterEntry<Row>
  | PredicateFilterEntry<Row>
  | OperatorFilterEntry<Row>
  | GroupFilterEntry<Row>;

/**
 * The active filter, every entry ANDed together at the top level — nest a
 * `GroupFilterEntry` for anything that needs OR. Empty for an unfiltered
 * grid, mirroring `ColumnSortState`'s empty array for "no sort".
 */
export type FilterState<Row> = readonly FilterEntry<Row>[];

/**
 * A `ValueFilterEntry` as JSON holds it: a `Date` value becomes its ISO
 * string, which restoring turns back into a `Date`.
 */
export interface SerializedValueFilterEntry<Row> extends FilterEntryBase<Row> {
  readonly kind: "value";
  readonly value: number | boolean | string;
}

/** A `FilterScalar` as JSON holds it: a `Date` becomes its ISO string. */
export type SerializedFilterScalar = string | number | boolean | null;

/**
 * An `OperatorFilterEntry` as JSON holds it: each `Date` becomes its ISO
 * string, which restoring turns back into a `Date` when the column is a
 * date, date-time or time column.
 */
export interface SerializedOperatorFilterEntry<Row> {
  readonly kind: "operator";
  readonly columnId: FieldPath<Row> | (string & {});
  readonly operator: FilterOperator;
  readonly value?: SerializedFilterScalar | readonly SerializedFilterScalar[];
}

/** A `GroupFilterEntry` whose entries are serialised too. */
export interface SerializedGroupFilterEntry<Row> {
  readonly kind: "group";
  readonly combinator: "and" | "or";
  readonly entries: SerializedFilterState<Row>;
}

/**
 * A filter entry that survives `JSON.stringify`: every kind but a predicate,
 * which is a function and cannot be written down.
 */
export type SerializedFilterEntry<Row> =
  | TextFilterEntry<Row>
  | SerializedValueFilterEntry<Row>
  | SerializedOperatorFilterEntry<Row>
  | SerializedGroupFilterEntry<Row>;

export type SerializedFilterState<Row> = readonly SerializedFilterEntry<Row>[];

/** Reports a filter change whole — the filter to persist from. */
export interface FilterChangeEvent<Row> {
  readonly filter: FilterState<Row>;
}

/**
 * Ids selected, in the order they were selected — so the most recent is last,
 * and a consumer wanting only that reads `at(-1)` rather than tracking it
 * alongside.
 *
 * Ordered rather than a keyed record for that reason alone; a render layer
 * that needs lookups builds a `Set` from it. Rows and columns share the type:
 * they are both a list of ids, and the state they live in already names which.
 */
export type SelectionState = readonly string[];

/**
 * How much of a member may be selected at once. `false` rather than an absent
 * key so that turning selection off for one member reads the same as never
 * having enabled it.
 */
export type SelectionMode = false | "single" | "multiple";

/**
 * The modes a cell may take. A cell addresses one value, so it has no
 * `"multiple"` — a range of cells is a different feature, with a rectangle
 * rather than a list behind it.
 */
export type CellSelectionMode = false | "single";

/**
 * Which parts of the grid the user may select, and how many of each.
 *
 * Off by default, unlike `HoverableConfig`: selection claims the click, which
 * a grid that only displays data should not do.
 */
export interface SelectableConfig {
  rows?: SelectionMode | undefined;
  columns?: SelectionMode | undefined;
  cells?: CellSelectionMode | undefined;
  /**
   * Whether a plain click on a row toggles it rather than selecting it
   * alone — a checklist, where picking rows one after another should not
   * need Ctrl held down. Shift still selects a range and Ctrl/Cmd still
   * toggles. Rows only: a column or cell click is unchanged.
   */
  toggleOnClick?: boolean | undefined;
}

/**
 * What an interaction means for the selection, read off its modifiers once at
 * the boundary so that nothing downstream handles a raw event.
 */
export type SelectIntent = "replace" | "toggle" | "range";

/** The address of one cell: which row, and which column within it. */
export interface SelectedCellRef {
  readonly rowId: string;
  readonly columnId: string;
}

/**
 * Which cells are selected: none, or one cell by its address. A minor
 * release may add a member, such as a range of cells, so a `switch` over
 * `kind` needs a `default`.
 */
export type CellSelectionState =
  | { readonly kind: "none" }
  | {
      readonly kind: "cell";
      readonly rowId: string;
      readonly columnId: string;
    };

/**
 * What changed between two selections. Ids rather than resolved members, so
 * that the transform producing it stays free of the data it selects from.
 */
export interface SelectionDiff {
  readonly added: readonly string[];
  readonly removed: readonly string[];
}

/**
 * A row paired with the identity and position it renders under — the row
 * counterpart to `ResolvedColumn`, and resolved once for the same reason: so
 * no part of the grid works out a row's id for itself.
 *
 * It is also what the selection callbacks report, so a handler reads the row
 * itself rather than an id it has to look up.
 */
export interface ResolvedRow<Row> {
  readonly kind: "data";
  readonly rowId: string;
  readonly row: Row;
  /** Position among the rows as rendered, matching `CellTemplateContext`. */
  readonly rowIndex: number;
  /** This row's absolute position in the whole filtered/sorted/grouped dataset, matching `CellTemplateContext`. */
  readonly datasetIndex: number;
  /** Where the row sits in its group. Set by `groupRows`; absent from an ungrouped result. */
  readonly groupPosition?: RowGroupPosition;
}

/**
 * A data row's place inside its group: what a renderer draws as the row's
 * `aria-level`, `aria-posinset` and `aria-setsize` in a treegrid.
 */
export interface RowGroupPosition {
  /** Nesting depth on `ResolvedGroupRow.level`'s scale: one deeper than the group holding the row, so `1` under a top-level group. */
  readonly level: number;
  /** 1-based place among the data rows of its group. */
  readonly position: number;
  /** How many data rows its group holds, its `count`: the same on every page the group spans. */
  readonly setSize: number;
}

/**
 * A selected column. Carries the resolved column rather than the bare
 * definition, so a handler reads the width and label the user actually
 * clicked rather than what the definition asked for.
 */
export interface SelectedColumn<Row, Node = string> {
  readonly columnId: string;
  readonly column: ResolvedColumn<Row, Node>;
  /** Position among the columns as displayed, so after any reorder. */
  readonly columnIndex: number;
}

/** A selected cell, resolved down to the value it shows. */
export interface SelectedCell<Row, Node = string> {
  readonly rowId: string;
  readonly columnId: string;
  readonly row: Row;
  readonly column: ResolvedColumn<Row, Node>;
  readonly rowIndex: number;
  readonly columnIndex: number;
  /** Read off the column's field path — the value a `cellTemplate` receives. */
  readonly value: unknown;
}

/**
 * Reports a click or double-click on a data row. Carries the modifiers and
 * button rather than the browser's own event, so a handler reads the same
 * payload whichever renderer drew the row.
 */
export interface RowPointerEvent<Row> {
  readonly row: ResolvedRow<Row>;
  /** The column of the cell the pointer was on, or `null` when it was on no cell. */
  readonly columnId: string | null;
  readonly native: {
    readonly ctrlKey: boolean;
    readonly metaKey: boolean;
    readonly shiftKey: boolean;
    readonly altKey: boolean;
    /** Which button was pressed, numbered as `MouseEvent.button` numbers them — `0` for the main one. */
    readonly button: number;
  };
}

/** Reports one row selected or deselected. */
export interface RowSelectEvent<Row> {
  readonly row: ResolvedRow<Row>;
  readonly selection: SelectionState;
}

/**
 * Reports every row one interaction selected or deselected. Fires once for a
 * range that `RowSelectEvent` reports one row at a time.
 */
export interface RowsSelectEvent<Row> {
  readonly rows: readonly ResolvedRow<Row>[];
  readonly selection: SelectionState;
}

/**
 * Reports a row selection change whole: what it gained, what it lost, and
 * everything it now holds. The one to persist from.
 */
export interface RowSelectionChangeEvent<Row> {
  readonly added: readonly ResolvedRow<Row>[];
  readonly removed: readonly ResolvedRow<Row>[];
  /** Every selected row, not only what this interaction changed. */
  readonly selected: readonly ResolvedRow<Row>[];
  readonly selection: SelectionState;
}

/** Reports one column selected or deselected. */
export interface ColumnSelectEvent<Row, Node = string> {
  readonly column: SelectedColumn<Row, Node>;
  readonly selection: SelectionState;
}

/** Reports every column one interaction selected or deselected. */
export interface ColumnsSelectEvent<Row, Node = string> {
  readonly columns: readonly SelectedColumn<Row, Node>[];
  readonly selection: SelectionState;
}

/** Reports a column selection change whole. The one to persist from. */
export interface ColumnSelectionChangeEvent<Row, Node = string> {
  readonly added: readonly SelectedColumn<Row, Node>[];
  readonly removed: readonly SelectedColumn<Row, Node>[];
  /** Every selected column, not only what this interaction changed. */
  readonly selected: readonly SelectedColumn<Row, Node>[];
  readonly selection: SelectionState;
}

/** Reports the cell selected or deselected. */
export interface CellSelectEvent<Row, Node = string> {
  readonly cell: SelectedCell<Row, Node>;
  readonly selection: CellSelectionState;
}

/**
 * Reports a cell selection change whole. `selected` and `deselected` are
 * nullable and one interaction can fill both — moving between cells
 * deselects and selects at once.
 */
export interface CellSelectionChangeEvent<Row, Node = string> {
  readonly selected: SelectedCell<Row, Node> | null;
  readonly deselected: SelectedCell<Row, Node> | null;
  readonly selection: CellSelectionState;
}

/**
 * What an open editor holds. `current` is the cell's value as the data holds
 * it now, so an untouched edit follows a value the app changes underneath
 * it and commits nothing. `text` is read through the column's parser on
 * commit; `value` is committed as it is; `unreadable` is input the editor
 * could not read (a half-typed date), which a commit refuses rather than
 * committing as blank. A minor release may add a member, so a `switch`
 * over `kind` needs a `default`.
 */
export type CellEditDraft =
  | { readonly kind: "current" }
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "value"; readonly value: unknown }
  | { readonly kind: "unreadable" };

/**
 * The cell being edited, if any: none (`idle`), one cell and its draft
 * (`editing`), or one whose last commit was refused (`invalid`), which stays
 * open with the reason. Kept by the controller, outside `GridState`: an open
 * editor is not layout to save. A minor release may add a member, so a
 * `switch` over `kind` needs a `default`.
 */
export type CellEditState =
  | { readonly kind: "idle" }
  | {
      readonly kind: "editing";
      readonly rowId: string;
      readonly columnId: string;
      readonly draft: CellEditDraft;
    }
  | {
      readonly kind: "invalid";
      readonly rowId: string;
      readonly columnId: string;
      readonly draft: CellEditDraft;
      /** Why the last commit was refused. */
      readonly message: string;
    };

/**
 * Reports a committed edit: the value the user entered, parsed and
 * validated, for the app to write into its data. `field` is the column's,
 * so one handler can write any column back (`{ ...row, [field]: value }`).
 */
export interface CellEditCommitEvent<Row> {
  readonly rowId: string;
  readonly columnId: string;
  /** The edited column's `field`. */
  readonly field: string;
  /** The row as `dataSource` holds it at commit time. */
  readonly row: Row;
  readonly value: unknown;
  /** The cell's value at commit time, which may differ from when the edit started. */
  readonly previousValue: unknown;
}

/**
 * Everything about a grid the user can change, one slice per feature. Each
 * slice is the same `*State` type its own `default*` prop and change event
 * already use, so state read from here can be fed straight back as a default.
 */
export interface GridState<Row> {
  readonly columnSizing: ColumnSizingState;
  readonly columnOrder: ColumnOrderState;
  readonly columnVisibility: ColumnVisibilityState;
  readonly columnPinning: ColumnPinningState;
  readonly columnSort: ColumnSortState;
  readonly filter: FilterState<Row>;
  readonly groupBy: GroupByState;
  readonly groupExpansion: GroupExpansionState;
  readonly pagination: PaginationState;
  readonly rowSelection: SelectionState;
  readonly columnSelection: SelectionState;
  readonly cellSelection: CellSelectionState;
}

/**
 * `GridState` as `serializeGridState` writes it: safe to pass through
 * `JSON.stringify` and back, and to hand straight to `restoreState`.
 */
export interface SerializedGridState<Row> extends Omit<
  GridState<Row>,
  "filter"
> {
  /**
   * The shape the state was saved in, so `restoreState` can read a layout
   * saved by an earlier release. A saved state without one predates it.
   */
  readonly version: 1;
  readonly filter: SerializedFilterState<Row>;
}

/**
 * The slices the view is derived from: every one but the selections, which
 * change what is highlighted and never what is shown. A whole `GridState`
 * is one.
 */
export type GridViewState<Row> = Omit<
  GridState<Row>,
  "rowSelection" | "columnSelection" | "cellSelection"
>;

/**
 * The settings that shape the view but are not user state: what the grid is
 * configured to do, plus the one measurement — `viewportWidth` — that fitting
 * columns needs from the page. Every field falls back to the same default
 * the React grid's matching prop does.
 */
export interface GridViewOptions<Row> {
  /**
   * Defaults to `"client"`. Under `"server"` the rows are neither filtered
   * nor sorted, and a paginated view shows every row it is given as the
   * page `pagination.pageIndex` names, counting pages from `rowCount`.
   */
  readonly dataMode?: DataMode | undefined;
  /**
   * The total number of rows the server has for the current filter. Read
   * only under `dataMode: "server"`, which falls back to the rows given
   * when it is left out.
   */
  readonly rowCount?: number | undefined;
  /** Whether `pageRows` is one page of `displayRows` rather than all of it. Defaults to `false`. */
  readonly paginated?: boolean | undefined;
  /** What a page's `pageSize` counts once grouped. Defaults to `"group"`; ignored under `dataMode: "server"`. */
  readonly paginationUnit?: PaginationUnit | undefined;
  readonly aggregates?: AggregateState<Row> | undefined;
  /** Defaults to `"inline"`. */
  readonly groupAggregateDisplay?: GroupAggregateDisplay | undefined;
  readonly columnSizeDefaults?: Partial<ColumnSizeDefaults> | undefined;
  readonly resizableColumns?: boolean | undefined;
  readonly reorderableColumns?: boolean | undefined;
  readonly groupByDraggableColumns?: boolean | undefined;
  /** Defaults to `"fit"`, which only takes effect once `viewportWidth` is known. */
  readonly resizeMode?: ResizeMode | undefined;
  /**
   * The width, in px, `"fit"` fills. `null` or absent before it has been
   * measured, or where there is no viewport at all (an export in Node), and
   * then columns keep their resolved widths.
   */
  readonly viewportWidth?: number | null | undefined;
}

/** What `resolveGridView` derives the view from. */
export interface GridViewInput<Row, Node = string> {
  readonly rows: readonly Row[];
  readonly getRowId?: ((row: Row, index: number) => string) | undefined;
  readonly columns: readonly ColumnDefinition<Row, Node>[];
  /**
   * The slices to show, any of them: one left out reads as the grid's
   * starting default — no sizes, order, hidden or pinned columns, sort,
   * filter or grouping, every group expanded, and the first page of 25.
   */
  readonly state: {
    readonly [K in keyof GridViewState<Row>]?:
      GridViewState<Row>[K] | undefined;
  };
  readonly options: GridViewOptions<Row>;
}

/**
 * What the user is looking at, derived once from `GridViewInput` — every
 * list a renderer draws, and the ones an export, a toolbar or a status line
 * reads, so none of them composes the pipeline for itself.
 */
export interface GridView<Row, Node = string> {
  /** Every column, hidden ones included, ordered but not sized — what the data stages read. */
  readonly dataColumns: readonly DataColumn<Row, Node>[];
  /**
   * The columns as rendered: visible, ordered and sized, with the columns
   * pinned to the start first and those pinned to the end last.
   */
  readonly columns: readonly ResolvedColumn<Row, Node>[];
  /** The rows, filtered then sorted; under `dataMode: "server"`, as given. */
  readonly rows: readonly ResolvedRow<Row>[];
  /**
   * `rows` grouped, with each group's aggregates attached — every page of
   * it, or under `dataMode: "server"` the one page given.
   */
  readonly displayRows: readonly DisplayRow<Row>[];
  /**
   * The current page of `displayRows`; all of it when not paginated or under
   * `dataMode: "server"`. Under `"server"`, paginated, each row's
   * `datasetIndex` is offset by the pages before it.
   */
  readonly pageRows: readonly DisplayRow<Row>[];
  /** `pageRows` narrowed to its data rows, in display order — what a range selection spans. */
  readonly displayDataRows: readonly ResolvedRow<Row>[];
  /** `1` when not paginated. Under `dataMode: "server"`, counted from `rowCount`. */
  readonly pageCount: number;
  /** `state.pagination.pageIndex` clamped into range; `0` when not paginated. */
  readonly pageIndex: number;
  /**
   * How many rows the grid has across every page: what `aria-rowcount`
   * counts besides the header and footer rows. That is every entry of
   * `displayRows` — data rows, group headers and summary rows, without the
   * rows a collapsed group hides. Under `dataMode: "server"` it is the
   * `rowCount` option (the rows given, without one), plus the group headers
   * and summary rows among the rows given, less the rows a collapsed group
   * hides there.
   */
  readonly rowCount: number;
  /** Every aggregate over all of `rows`, ungrouped and unpaginated. */
  readonly grandTotal: AggregateResults;
}
