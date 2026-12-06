import {
  foldText,
  keyText,
  type ChoiceOption,
  type DisabledOptions,
  type OptionAction,
  type OptionMatch,
  type OptionRow,
  type TextRange,
  type VisibleRange,
} from "@gridkitjs/forms-core";
import {
  attachListbox,
  createRowVirtualizer,
  type AttachedListbox,
  type ListboxActivation,
  type ListboxAlign,
  type ListboxChoice,
  type ListboxFocus,
  type ListboxOptions,
  type ListboxRow,
  type RowVirtualizer,
} from "@gridkitjs/forms-dom";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefCallback,
  type RefObject,
} from "react";
import { classNames } from "../field/parts";
import { CheckIcon, MixedIcon } from "../text/parts";

/** A column of a multi-column option list. */
export interface OptionColumn {
  /** `"label"`, `"description"`, or a key of the options' `columns`. */
  readonly id: string;
  /** Drawn above the column; screen readers read each option's cells instead. */
  readonly header: string;
  /** A CSS grid track: `"6rem"`, `"2fr"`; `minmax(0, 1fr)` by default. */
  readonly width?: string | undefined;
  readonly align?: "start" | "end" | undefined;
}

/** What `renderOption` is told about the option it draws. */
export interface OptionState {
  /** The keys or the pointer are on it. */
  readonly active: boolean;
  /** It is in the value. */
  readonly selected: boolean;
  readonly disabled: boolean;
  /** Where the search text matched it; `null` with no search text. */
  readonly match: OptionMatch | null;
  /** The search text; `""` without one. */
  readonly query: string;
}

/** How an action row ("Select all", "Create", "Try again") is drawn. */
export interface ActionState {
  readonly label: string;
  /** A "Select all" row's tick: every option, some or none; `null` for no tick. */
  readonly checked: boolean | "mixed" | null;
  /** Waiting on the app: drawn with a spinner. */
  readonly busy: boolean;
  readonly disabled: boolean;
}

/** What `OptionList` reads, on every render. */
export interface OptionListProps<O extends ChoiceOption> {
  /** The listbox's `id`; each row's is `${id}-row-${index}`. */
  readonly id: string;
  readonly rows: readonly OptionRow<O>[];
  /** Where the search text matched each option shown. */
  readonly matches: ReadonlyMap<O, OptionMatch>;
  readonly query: string;
  readonly isSelected: (option: O) => boolean;
  /**
   * Whether an option can be chosen: a disabled one, or an unchosen one
   * once the most allowed are chosen. Memoized, as the rows are.
   */
  readonly isDisabled: (option: O) => boolean;
  /** How each action row is drawn. Memoized, as the rows are. */
  readonly describeAction: (action: OptionAction) => ActionState;
  /** Several values: options carry `aria-checked`, Space and clicks toggle. */
  readonly multiple: boolean;
  /** The options shown are an earlier query's, while a newer one loads. */
  readonly stale: boolean;
  /** A source is loading the options. */
  readonly busy: boolean;
  /**
   * How many options there are in all, when not all are in the list (a
   * source's pages): `-1` when unknown. `null` for the options shown.
   */
  readonly setSize: number | null;
  /** One of the last rows mounted or became active: a source's next page. */
  readonly onNearEnd: (() => void) | undefined;
  /** The active row, as `attachListbox` last reported it. */
  readonly active: number | null;
  readonly columns: readonly OptionColumn[] | undefined;
  readonly renderOption:
    ((option: O, state: OptionState) => ReactNode) | undefined;
  /** State classes an option's row takes beside the list's own: a row being dragged. */
  readonly optionClass?: ((index: number) => string | false) | undefined;
  /** Only the rows in view are drawn. */
  readonly virtualize: boolean;
  readonly locale: Intl.LocalesArgument;
  readonly disabledOptions: DisabledOptions;
  /** Printable keys find an option by its label: off for a search box. */
  readonly typeahead: boolean;
  /**
   * Where focus is while the keys move the active row: on a combobox
   * (`"active-descendant"`, the default, for a popup), or on the row
   * itself (`"roving"`, for a list always in view).
   */
  readonly focus?: ListboxFocus | undefined;
  /** With one value, a key that moves the active row also chooses it. */
  readonly selectionFollowsFocus?: boolean | undefined;
  /** Nothing can be reached or chosen: no listbox is attached. */
  readonly disabled?: boolean | undefined;
  readonly "aria-label": string | undefined;
  readonly "aria-labelledby": string | undefined;
  readonly "aria-describedby"?: string | undefined;
  readonly "aria-required"?: boolean | undefined;
  readonly "aria-invalid"?: boolean | undefined;
  readonly "aria-readonly"?: boolean | undefined;
  /** The list element, as it mounts and goes. Memoized. */
  readonly listRef?: RefCallback<HTMLElement> | undefined;
  /** The listbox attached as the list mounted, then `null` as it goes. */
  readonly onListbox: (listbox: AttachedListbox | null) => void;
  readonly onActiveChange: (
    index: number | null,
    by: ListboxActivation,
  ) => void;
  readonly onChoose: (
    index: number,
    choice: ListboxChoice,
    nativeEvent: Event,
  ) => void;
}

/** The state class of each kind of action row. */
const ACTION_CLASSES: Readonly<Record<OptionAction["kind"], string>> = {
  selectAll: "select-all",
  create: "create",
  retry: "retry",
};

/** The height a row is taken to have until one is measured. */
const ESTIMATED_ROW_HEIGHT = 32;
const OVERSCAN = 5;

const ALL_ROWS = (count: number): VisibleRange => ({
  startIndex: 0,
  endIndex: count - 1,
  offsetBefore: 0,
  offsetAfter: 0,
});

/** The listbox's key for a row: an option's key as text, a header's label. */
function rowKey<O extends ChoiceOption>(row: OptionRow<O>): string {
  switch (row.kind) {
    case "option":
      return keyText(row.option.value);
    case "header":
      return `header:${row.label}`;
    case "action":
      return `action:${row.action.kind}`;
  }
}

function rowLabel<O extends ChoiceOption>(row: OptionRow<O>): string {
  switch (row.kind) {
    case "option":
      return row.option.label;
    case "header":
      return row.label;
    case "action":
      return "";
  }
}

/** `text` with the parts in `ranges` drawn as matches. */
export function Highlighted({
  text,
  ranges,
}: {
  readonly text: string;
  readonly ranges: readonly TextRange[] | undefined;
}): ReactNode {
  if (ranges === undefined || ranges.length === 0) {
    return text;
  }
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (start > at) {
      parts.push(text.slice(at, start));
    }
    parts.push(
      <mark key={start} className="gridkit-forms-match">
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  }
  if (at < text.length) {
    parts.push(text.slice(at));
  }
  return parts;
}

/** The grid tracks of a multi-column row: the tick, then each column. */
function columnTracks(columns: readonly OptionColumn[]): string {
  return [
    "auto",
    ...columns.map((column) => column.width ?? "minmax(0, 1fr)"),
  ].join(" ");
}

/** The text of `option` in `column`. */
function cellText(option: ChoiceOption, column: OptionColumn): string {
  switch (column.id) {
    case "label":
      return option.label;
    case "description":
      return option.description ?? "";
    default:
      return option.columns?.[column.id] ?? "";
  }
}

/**
 * Brings row `index` of a list drawn whole into view, scrolling the list
 * alone: `scrollIntoView` would scroll the page too, which closes a popup.
 */
export function scrollRowIntoView(
  list: HTMLElement,
  index: number,
  align: ListboxAlign,
): void {
  const row = list.querySelector<HTMLElement>(
    `[data-gridkit-forms-row="${String(index)}"]`,
  );
  if (row === null) {
    return;
  }
  const top =
    row.getBoundingClientRect().top -
    list.getBoundingClientRect().top -
    list.clientTop +
    list.scrollTop;
  const height = row.offsetHeight;
  if (align === "center") {
    list.scrollTop = top - (list.clientHeight - height) / 2;
  } else if (top < list.scrollTop) {
    list.scrollTop = top;
  } else if (top + height > list.scrollTop + list.clientHeight) {
    list.scrollTop = top + height - list.clientHeight;
  }
}

/** The listbox's options from the latest props. */
function listboxOptions<O extends ChoiceOption>(
  list: HTMLElement,
  latest: RefObject<OptionListProps<O>>,
  virtualizer: RefObject<RowVirtualizer | null>,
): ListboxOptions {
  const { typeahead, locale, disabledOptions, multiple } = latest.current;
  return {
    focus: latest.current.focus ?? "active-descendant",
    multiple,
    selectionFollowsFocus: latest.current.selectionFollowsFocus,
    typeahead,
    locale,
    disabledOptions,
    onActiveChange: (index, by) => {
      latest.current.onActiveChange(index, by);
    },
    onChoose: (index, choice, nativeEvent) => {
      latest.current.onChoose(index, choice, nativeEvent);
    },
    onNearEnd: () => {
      latest.current.onNearEnd?.();
    },
    scrollToIndex: (index, align) => {
      const windowed = virtualizer.current;
      if (windowed === null) {
        scrollRowIntoView(list, index, align);
      } else {
        windowed.scrollToIndex(index, { block: align });
      }
    },
  };
}

/**
 * The `role="listbox"` of a choice list: its rows (groups under their
 * headers, multi-column options under a header row, the rows that act
 * such as "Select all" and "Create"), only those in view with
 * `virtualize`, ticked with `aria-checked` when `multiple`, and
 * forms-dom's `attachListbox` on it, handed to the input through
 * `onListbox`: in `"active-descendant"` mode for a popup, where
 * `aria-selected` follows the active row, or in `"roving"` mode for a
 * list always in view, where it marks the chosen option. It holds the
 * listbox and the virtualizer while it is drawn, releasing both as it
 * goes.
 */
export function OptionList<O extends ChoiceOption>(props: OptionListProps<O>) {
  const {
    id,
    rows,
    matches,
    query,
    isSelected,
    active,
    columns,
    renderOption,
    virtualize,
    locale,
    isDisabled,
    describeAction,
    multiple,
    focus = "active-descendant",
    disabled = false,
  } = props;
  const roving = focus === "roving";
  const [list, setListElement] = useState<HTMLDivElement | null>(null);
  const { listRef } = props;
  const setList = useCallback(
    (element: HTMLDivElement | null) => {
      setListElement(element);
      listRef?.(element);
    },
    [listRef],
  );
  // The window to draw, with the virtualizer that measures its rows.
  const [view, setView] = useState<{
    readonly range: VisibleRange;
    readonly rows: RowVirtualizer;
  } | null>(null);
  const latest = useRef(props);
  const listbox = useRef<AttachedListbox | null>(null);
  const virtualizer = useRef<RowVirtualizer | null>(null);
  useLayoutEffect(() => {
    latest.current = props;
  });

  // Folded once per option and locale: a search shows the same options
  // again and again.
  const folded = useRef<{
    locale: Intl.LocalesArgument;
    texts: WeakMap<object, string>;
  } | null>(null);

  useLayoutEffect(() => {
    if (list === null) {
      return undefined;
    }
    // The first window, reported as the virtualizer is made, is of no rows:
    // the rows' count, set below, reports the one to draw.
    const windowed = virtualize
      ? createRowVirtualizer(list, {
          estimatedRowHeight: ESTIMATED_ROW_HEIGHT,
          overscan: OVERSCAN,
          onRange: (range) => {
            const rows = virtualizer.current;
            if (rows !== null) {
              setView({ range, rows });
            }
          },
        })
      : null;
    virtualizer.current = windowed;
    const attached = disabled
      ? null
      : attachListbox(list, listboxOptions(list, latest, virtualizer));
    listbox.current = attached;
    return () => {
      if (attached !== null) {
        latest.current.onListbox(null);
        attached.detach();
        // The rows keep the tab stops the listbox gave them.
        for (const row of list.querySelectorAll(
          "[data-gridkit-forms-row][tabindex]",
        )) {
          row.removeAttribute("tabindex");
        }
      }
      listbox.current = null;
      virtualizer.current = null;
      windowed?.destroy();
      setView(null);
    };
  }, [list, virtualize, disabled]);

  // The rows first, then the listbox to the input, so what it activates
  // as the popup opens is there. Heights measured for other rows say
  // nothing about these.
  const announced = useRef<AttachedListbox | null>(null);
  const measuredRows = useRef<readonly OptionRow<O>[] | null>(null);
  useLayoutEffect(() => {
    const attached = listbox.current;
    let cache = folded.current;
    if (cache === null || cache.locale !== locale) {
      cache = { locale, texts: new WeakMap() };
      folded.current = cache;
    }
    const { texts } = cache;
    const described = rows.map((row): ListboxRow => {
      const source = row.kind === "option" ? row.option : row;
      let typeahead = texts.get(source);
      if (typeahead === undefined) {
        typeahead = foldText(rowLabel(row), locale).text;
        texts.set(source, typeahead);
      }
      return {
        kind: row.kind,
        key: rowKey(row),
        disabled:
          row.kind === "option"
            ? isDisabled(row.option)
            : row.kind === "action" && describeAction(row.action).disabled,
        typeahead,
        selected: row.kind === "option" && isSelected(row.option),
      };
    });
    const windowed = virtualizer.current;
    if (measuredRows.current !== null && measuredRows.current !== rows) {
      windowed?.resetHeights();
    }
    measuredRows.current = rows;
    windowed?.setRowCount(described.length);
    attached?.setRows(described);
    if (announced.current !== attached) {
      announced.current = attached;
      if (attached !== null) {
        latest.current.onListbox(attached);
      }
    }
  }, [
    rows,
    locale,
    list,
    virtualize,
    disabled,
    isDisabled,
    isSelected,
    describeAction,
  ]);

  const { typeahead, disabledOptions, selectionFollowsFocus } = props;
  useLayoutEffect(() => {
    if (list !== null) {
      listbox.current?.setOptions(listboxOptions(list, latest, virtualizer));
    }
  }, [
    typeahead,
    disabledOptions,
    locale,
    multiple,
    focus,
    selectionFollowsFocus,
    list,
  ]);

  const measuring = virtualize ? (view?.rows ?? null) : null;
  const shown = virtualize ? (view?.range ?? null) : ALL_ROWS(rows.length);
  const optionCount = rows.filter((row) => row.kind === "option").length;
  const positioned = virtualize || props.setSize !== null;
  const setSize = props.setSize ?? optionCount;
  const tracks: CSSProperties | undefined =
    columns === undefined
      ? undefined
      : { gridTemplateColumns: columnTracks(columns) };

  function renderRow(index: number, row: OptionRow<O>): ReactNode {
    const measure = measuring?.measureRow(index);
    const rowId = `${id}-row-${String(index)}`;
    if (row.kind === "header") {
      return (
        <div
          key={rowKey(row)}
          ref={measure}
          id={rowId}
          className="gridkit-forms-option-group-label"
          data-gridkit-forms-row={index}
          aria-hidden="true"
        >
          {row.label}
        </div>
      );
    }
    if (row.kind === "action") {
      const action = describeAction(row.action);
      return (
        <div
          key={rowKey(row)}
          ref={measure}
          id={rowId}
          role="option"
          className={classNames(
            "gridkit-forms-option",
            "is-action",
            `is-${ACTION_CLASSES[row.action.kind]}`,
            index === active && "is-active",
            action.disabled && "is-disabled",
          )}
          data-gridkit-forms-row={index}
          aria-selected={multiple || roving ? undefined : index === active}
          aria-checked={action.checked ?? undefined}
          aria-disabled={action.disabled || undefined}
          aria-busy={action.busy || undefined}
        >
          <span className="gridkit-forms-option-check" aria-hidden="true">
            {action.busy ? (
              <span className="gridkit-forms-spinner" />
            ) : action.checked === true ? (
              <CheckIcon />
            ) : action.checked === "mixed" ? (
              <MixedIcon />
            ) : null}
          </span>
          <span className="gridkit-forms-option-label">{action.label}</span>
        </div>
      );
    }
    const { option } = row;
    const match = matches.get(option) ?? null;
    const state: OptionState = {
      active: index === active,
      selected: isSelected(option),
      disabled: isDisabled(option),
      match: query === "" ? null : match,
      query,
    };
    const ranges = state.match?.fields;
    let content: ReactNode;
    if (renderOption !== undefined) {
      content = (
        <span className="gridkit-forms-option-label">
          {renderOption(option, state)}
        </span>
      );
    } else if (columns !== undefined) {
      content = columns.map((column) => (
        <span
          key={column.id}
          className={classNames(
            "gridkit-forms-option-cell",
            column.align === "end" && "is-end",
          )}
        >
          <Highlighted
            text={cellText(option, column)}
            ranges={ranges?.[column.id]}
          />
        </span>
      ));
    } else {
      content = (
        <>
          <span className="gridkit-forms-option-label">
            <Highlighted text={option.label} ranges={ranges?.label} />
          </span>
          {option.description !== undefined && (
            <span className="gridkit-forms-option-description">
              <Highlighted
                text={option.description}
                ranges={ranges?.description}
              />
            </span>
          )}
        </>
      );
    }
    return (
      <div
        key={rowKey(row)}
        ref={measure}
        id={rowId}
        role="option"
        className={classNames(
          "gridkit-forms-option",
          state.active && "is-active",
          state.selected && "is-selected",
          state.disabled && "is-disabled",
          props.optionClass?.(index),
        )}
        style={tracks}
        data-gridkit-forms-row={index}
        aria-selected={
          multiple ? undefined : roving ? state.selected : state.active
        }
        aria-checked={multiple ? state.selected : undefined}
        aria-disabled={state.disabled || undefined}
        aria-setsize={positioned ? setSize : undefined}
        aria-posinset={positioned ? row.position + 1 : undefined}
      >
        <span className="gridkit-forms-option-check" aria-hidden="true">
          {state.selected && <CheckIcon />}
        </span>
        {content}
      </div>
    );
  }

  /** The rows in view, each run of one group inside its labelled group. */
  function renderWindow(window: VisibleRange): ReactNode[] {
    const runs: { group: string | null; indexes: number[] }[] = [];
    for (let index = window.startIndex; index <= window.endIndex; index++) {
      const row = rows[index];
      if (row === undefined) {
        continue;
      }
      const group =
        row.kind === "header"
          ? row.label
          : row.kind === "option"
            ? row.group
            : null;
      const last = runs.at(-1);
      if (last !== undefined && last.group === group) {
        last.indexes.push(index);
      } else {
        runs.push({ group, indexes: [index] });
      }
    }
    return runs.flatMap((run): ReactNode[] => {
      const drawn = run.indexes.map((index) => {
        const row = rows[index];
        return row === undefined ? null : renderRow(index, row);
      });
      return run.group === null
        ? drawn
        : [
            <div
              key={`group:${run.group}:${String(run.indexes[0])}`}
              className="gridkit-forms-option-group"
              role="group"
              aria-label={run.group}
            >
              {drawn}
            </div>,
          ];
    });
  }

  return (
    <div
      ref={setList}
      id={id}
      className={classNames(
        "gridkit-forms-option-list",
        columns !== undefined && "is-columns",
        virtualize && "is-virtual",
        multiple && "is-multiple",
        props.stale && "is-stale",
      )}
      role="listbox"
      aria-multiselectable={multiple || undefined}
      aria-busy={props.busy || undefined}
      aria-disabled={disabled || undefined}
      aria-describedby={props["aria-describedby"]}
      aria-required={props["aria-required"]}
      aria-invalid={props["aria-invalid"]}
      aria-readonly={props["aria-readonly"]}
      aria-label={props["aria-label"]}
      aria-labelledby={props["aria-labelledby"]}
    >
      {columns !== undefined && rows.length > 0 && (
        <div
          className="gridkit-forms-option-columns"
          style={tracks}
          aria-hidden="true"
        >
          <span className="gridkit-forms-option-check" />
          {columns.map((column) => (
            <span
              key={column.id}
              className={classNames(
                "gridkit-forms-option-column-header",
                column.align === "end" && "is-end",
              )}
            >
              {column.header}
            </span>
          ))}
        </div>
      )}
      {shown !== null && virtualize && (
        <div
          className="gridkit-forms-option-spacer"
          role="presentation"
          style={{ height: shown.offsetBefore }}
        />
      )}
      {shown !== null && renderWindow(shown)}
      {shown !== null && virtualize && (
        <div
          className="gridkit-forms-option-spacer"
          role="presentation"
          style={{ height: shown.offsetAfter }}
        />
      )}
    </div>
  );
}
