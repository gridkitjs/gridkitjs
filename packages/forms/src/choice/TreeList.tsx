import {
  foldText,
  keyText,
  type DisabledOptions,
  type KeyOf,
  type OptionMatch,
  type TickState,
  type TreeOption,
  type VisibleRange,
} from "@gridkitjs/forms-core";
import {
  attachListbox,
  createRowVirtualizer,
  type AttachedListbox,
  type ListboxActivation,
  type ListboxChoice,
  type ListboxExpand,
  type ListboxOptions,
  type ListboxRow,
  type RowVirtualizer,
} from "@gridkitjs/forms-dom";
import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { classNames } from "../field/parts";
import { CheckIcon, ChevronEndIcon, MixedIcon } from "../text/parts";
import { Highlighted, scrollRowIntoView, type OptionState } from "./OptionList";
import type { TreeListRow } from "./treeModel";

/** What `TreeList` reads, on every render. */
export interface TreeListProps<O extends TreeOption> {
  /** The tree's `id`; each row's is `${id}-row-${index}`. */
  readonly id: string;
  readonly rows: readonly TreeListRow<O>[];
  readonly matches: ReadonlyMap<KeyOf<O>, OptionMatch>;
  readonly query: string;
  /** Several values: rows carry `aria-checked`, mixed for a partly ticked parent. */
  readonly multiple: boolean;
  /** A node's tick; with one value, ticked when it is the value. Memoized. */
  readonly tickOf: (option: O) => TickState;
  /** Memoized. */
  readonly isDisabled: (option: O) => boolean;
  /** The active row, as `attachListbox` last reported it. */
  readonly active: number | null;
  readonly renderOption:
    ((option: O, state: OptionState) => ReactNode) | undefined;
  readonly virtualize: boolean;
  readonly locale: Intl.LocalesArgument;
  readonly disabledOptions: DisabledOptions;
  readonly typeahead: boolean;
  /** The source is loading the top-level nodes. */
  readonly busy: boolean;
  readonly loadingText: string;
  readonly retryText: string;
  readonly "aria-label": string | undefined;
  readonly "aria-labelledby": string | undefined;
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
  readonly onExpand: (
    index: number,
    expand: ListboxExpand,
    nativeEvent: Event,
  ) => void;
  readonly onNearEnd: (() => void) | undefined;
}

const ESTIMATED_ROW_HEIGHT = 32;
const OVERSCAN = 5;
const EXPANDER = ".gridkit-forms-tree-item-toggle";

const ALL_ROWS = (count: number): VisibleRange => ({
  startIndex: 0,
  endIndex: count - 1,
  offsetBefore: 0,
  offsetAfter: 0,
});

function rowKey<O extends TreeOption>(row: TreeListRow<O>): string {
  return row.kind === "node"
    ? keyText(row.option.value)
    : `${row.kind}:${keyText(row.parentKey)}`;
}

function listboxOptions<O extends TreeOption>(
  list: HTMLElement,
  latest: RefObject<TreeListProps<O>>,
  virtualizer: RefObject<RowVirtualizer | null>,
): ListboxOptions {
  const { typeahead, locale, disabledOptions } = latest.current;
  return {
    focus: "active-descendant",
    // The tree ticks node by node: no ranges, no Ctrl+A.
    multiple: false,
    tree: true,
    expander: EXPANDER,
    typeahead,
    locale,
    disabledOptions,
    onActiveChange: (index, by) => {
      latest.current.onActiveChange(index, by);
    },
    onChoose: (index, choice, nativeEvent) => {
      latest.current.onChoose(index, choice, nativeEvent);
    },
    onExpand: (index, expand, nativeEvent) => {
      latest.current.onExpand(index, expand, nativeEvent);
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
 * The `role="tree"` of a tree's popup: flat `treeitem` rows with their
 * levels (so a long tree draws only the rows in view with `virtualize`),
 * indented through `--gridkit-forms-tree-level`, each with its expander
 * and, with several values, its tick. forms-dom's `attachListbox` in tree
 * mode drives it, handed to the input through `onListbox`. It holds the
 * listbox and the virtualizer while it is drawn, releasing both as it
 * goes.
 */
export function TreeList<O extends TreeOption>(props: TreeListProps<O>) {
  const { id, rows, multiple, active, virtualize, locale } = props;
  const { tickOf, isDisabled } = props;
  const [list, setList] = useState<HTMLDivElement | null>(null);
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
  const folded = useRef<{
    locale: Intl.LocalesArgument;
    texts: WeakMap<object, string>;
  } | null>(null);

  useLayoutEffect(() => {
    if (list === null) {
      return undefined;
    }
    const windowed = virtualize
      ? createRowVirtualizer(list, {
          estimatedRowHeight: ESTIMATED_ROW_HEIGHT,
          overscan: OVERSCAN,
          onRange: (range) => {
            const measured = virtualizer.current;
            if (measured !== null) {
              setView({ range, rows: measured });
            }
          },
        })
      : null;
    virtualizer.current = windowed;
    const attached = attachListbox(
      list,
      listboxOptions(list, latest, virtualizer),
    );
    listbox.current = attached;
    return () => {
      latest.current.onListbox(null);
      attached.detach();
      listbox.current = null;
      virtualizer.current = null;
      windowed?.destroy();
      setView(null);
    };
  }, [list, virtualize]);

  // The rows first, then the listbox to the input, so what it activates
  // as the popup opens is there.
  const announced = useRef<AttachedListbox | null>(null);
  useLayoutEffect(() => {
    const attached = listbox.current;
    let cache = folded.current;
    if (cache === null || cache.locale !== locale) {
      cache = { locale, texts: new WeakMap() };
      folded.current = cache;
    }
    const { texts } = cache;
    const described = rows.map((row): ListboxRow => {
      if (row.kind !== "node") {
        return {
          kind: row.kind === "retry" ? "action" : "header",
          key: rowKey(row),
          disabled: false,
          typeahead: "",
          level: row.level,
          expanded: null,
          parent: row.parent,
        };
      }
      let typeahead = texts.get(row.option);
      if (typeahead === undefined) {
        typeahead = foldText(row.option.label, locale).text;
        texts.set(row.option, typeahead);
      }
      return {
        kind: "option",
        key: rowKey(row),
        disabled: isDisabled(row.option),
        typeahead,
        level: row.level,
        expanded: row.expanded,
        parent: row.parent,
      };
    });
    virtualizer.current?.setRowCount(described.length);
    attached?.setRows(described);
    if (announced.current !== attached) {
      announced.current = attached;
      if (attached !== null) {
        latest.current.onListbox(attached);
      }
    }
  }, [rows, locale, list, virtualize, isDisabled]);

  const { typeahead, disabledOptions } = props;
  useLayoutEffect(() => {
    if (list !== null) {
      listbox.current?.setOptions(listboxOptions(list, latest, virtualizer));
    }
  }, [typeahead, disabledOptions, locale, list]);

  const measuring = virtualize ? (view?.rows ?? null) : null;
  const shown = virtualize ? (view?.range ?? null) : ALL_ROWS(rows.length);

  function renderNode(index: number, row: TreeListRow<O> & { kind: "node" }) {
    const { option } = row;
    const tick = tickOf(option);
    const match = props.matches.get(option.value) ?? null;
    const state: OptionState = {
      active: index === active,
      selected: tick === "ticked",
      disabled: isDisabled(option),
      match: props.query === "" ? null : match,
      query: props.query,
    };
    const level = { "--gridkit-forms-tree-level": row.level } as CSSProperties;
    return (
      <div
        key={rowKey(row)}
        ref={measuring?.measureRow(index)}
        id={`${id}-row-${String(index)}`}
        role="treeitem"
        className={classNames(
          "gridkit-forms-tree-item",
          state.active && "is-active",
          !multiple && state.selected && "is-selected",
          multiple && tick === "ticked" && "is-checked",
          multiple && tick === "mixed" && "is-mixed",
          row.expanded === true && "is-expanded",
          row.expanded === null && "is-leaf",
          state.disabled && "is-disabled",
          row.loading && "is-loading",
        )}
        style={level}
        data-gridkit-forms-row={index}
        aria-level={row.level}
        aria-setsize={row.size}
        aria-posinset={row.position}
        aria-expanded={row.expanded ?? undefined}
        aria-selected={multiple ? undefined : state.active}
        aria-checked={
          multiple
            ? tick === "mixed"
              ? "mixed"
              : tick === "ticked"
            : undefined
        }
        aria-disabled={state.disabled || undefined}
        aria-busy={row.loading || undefined}
      >
        <span className="gridkit-forms-tree-item-toggle" aria-hidden="true">
          {row.loading ? (
            <span className="gridkit-forms-spinner" />
          ) : (
            row.expanded !== null && <ChevronEndIcon />
          )}
        </span>
        <span className="gridkit-forms-tree-item-check" aria-hidden="true">
          {tick === "ticked" ? (
            <CheckIcon />
          ) : tick === "mixed" ? (
            <MixedIcon />
          ) : null}
        </span>
        <span className="gridkit-forms-tree-item-label">
          {props.renderOption === undefined ? (
            <Highlighted
              text={option.label}
              ranges={state.match?.fields.label}
            />
          ) : (
            props.renderOption(option, state)
          )}
        </span>
      </div>
    );
  }

  function renderRow(index: number): ReactNode {
    const row = rows[index];
    if (row === undefined) {
      return null;
    }
    if (row.kind === "node") {
      return renderNode(index, row);
    }
    const level = { "--gridkit-forms-tree-level": row.level } as CSSProperties;
    const retry = row.kind === "retry";
    return (
      <div
        key={rowKey(row)}
        ref={measuring?.measureRow(index)}
        id={`${id}-row-${String(index)}`}
        role={retry ? "treeitem" : undefined}
        className={classNames(
          "gridkit-forms-tree-item",
          retry ? "is-retry" : "is-pending",
          retry && index === active && "is-active",
        )}
        style={level}
        data-gridkit-forms-row={index}
        aria-hidden={retry ? undefined : "true"}
        aria-level={retry ? row.level : undefined}
        aria-selected={retry && !multiple ? index === active : undefined}
      >
        <span className="gridkit-forms-tree-item-toggle" aria-hidden="true" />
        <span className="gridkit-forms-tree-item-check" aria-hidden="true">
          {!retry && <span className="gridkit-forms-spinner" />}
        </span>
        <span className="gridkit-forms-tree-item-label">
          {retry ? props.retryText : `${props.loadingText}…`}
        </span>
      </div>
    );
  }

  const drawn: ReactNode[] = [];
  if (shown !== null) {
    for (let index = shown.startIndex; index <= shown.endIndex; index++) {
      drawn.push(renderRow(index));
    }
  }

  return (
    <div
      ref={setList}
      id={id}
      className={classNames(
        "gridkit-forms-tree",
        virtualize && "is-virtual",
        multiple && "is-multiple",
      )}
      role="tree"
      aria-multiselectable={multiple || undefined}
      aria-busy={props.busy || undefined}
      aria-label={props["aria-label"]}
      aria-labelledby={props["aria-labelledby"]}
    >
      {shown !== null && virtualize && (
        <div
          className="gridkit-forms-option-spacer"
          role="presentation"
          style={{ height: shown.offsetBefore }}
        />
      )}
      {drawn}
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
