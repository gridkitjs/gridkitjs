import {
  addKeys,
  keyText,
  moveActive,
  rangeKeys,
  sameKey,
  selectAll,
  toggleKey,
  valueKeys,
  type ChoiceOption,
  type DisabledOptions,
  type FormsMessages,
  type KeyList,
  type MatchMode,
  type OptionKey,
  type OptionMatcher,
  type Severity,
} from "@gridkitjs/forms-core";
import {
  attachDragReorder,
  type AttachedDragReorder,
  type AttachedListbox,
  type DragReorderOptions,
  type DragReorderPlace,
  type ListboxChoice,
} from "@gridkitjs/forms-dom";
import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
  type RefCallback,
  type RefObject,
} from "react";
import { classNames } from "../field/parts";
import type { Density } from "../settings";
import { densityClass } from "../text/parts";
import { ChoiceStatus, choiceStatus } from "./ChoiceStatus";
import { ListBoxSearch } from "./listBoxParts";
import { OptionList, type OptionState } from "./OptionList";
import { chooseRow, useOptionRows, type OptionRows } from "./useOptionRows";

/** One of a transfer list's two lists. */
export type TransferSide = "available" | "chosen";

const NO_LABELS: ReadonlyMap<string, never> = new Map<string, never>();
const NO_ACTION = (): void => undefined;
const NOT_CREATING = { kind: "idle" } as const;

/** What `useTransferPane` reads, on every render. */
export interface TransferPaneProps<K extends OptionKey, T> {
  /** The options the list holds. */
  readonly listed: readonly ChoiceOption<K, T>[];
  readonly query: string;
  /** The keys ticked in the list; keys it no longer holds are dropped. */
  readonly ticked: KeyList<K>;
  readonly match: MatchMode | OptionMatcher<ChoiceOption<K, T>>;
  readonly matchFields: readonly string[];
  readonly locale: Intl.LocalesArgument;
  readonly strings: FormsMessages;
  /** Ticks can change: neither read-only nor disabled. */
  readonly interactive: boolean;
  readonly onTicked: (next: KeyList<K>) => void;
}

/** One list of a transfer list: its rows, and the keys ticked in it. */
export interface TransferPane<K extends OptionKey, T> {
  readonly rows: OptionRows<K, T>;
  /** How many options the list holds, whatever its search shows. */
  readonly total: number;
  /** The ticked keys the list holds, in the order ticked. */
  readonly ticked: readonly K[];
  /** The options the search shows that can move. */
  readonly movable: readonly ChoiceOption<K, T>[];
  readonly choose: (row: number, picked: ListboxChoice, event: Event) => void;
}

/**
 * One list of a transfer list: the rows its search leaves, ticked with
 * Space, a click, Shift for a range and Ctrl+A for all, as a list box
 * with several values; the ticks say what a move takes.
 */
export function useTransferPane<K extends OptionKey, T>({
  listed,
  query,
  ticked,
  match,
  matchFields,
  locale,
  strings,
  interactive,
  onTicked,
}: TransferPaneProps<K, T>): TransferPane<K, T> {
  const held = useMemo(() => {
    const byText = new Map<string, K>();
    for (const option of listed) {
      byText.set(keyText(option.value), option.value);
    }
    return valueKeys(ticked).filter((key) => {
      const found = byText.get(keyText(key));
      return found !== undefined && sameKey(found, key);
    });
  }, [listed, ticked]);
  const rows = useOptionRows<K, T>({
    listed,
    query,
    match,
    matchFields,
    locale,
    sourced: false,
    chosenKeys: held,
    limit: null,
    byLabel: NO_LABELS,
    canCreate: false,
    selectAll: null,
    retry: false,
    strings,
    selectingAll: false,
    creating: false,
  });
  const { shownOptions } = rows;
  const movable = useMemo(
    () => shownOptions.filter((option) => option.disabled !== true),
    [shownOptions],
  );

  return {
    rows,
    total: listed.length,
    ticked: held,
    movable,
    choose: (row, picked, event) => {
      if (!interactive) {
        return;
      }
      chooseRow(rows, row, event, {
        selectAll: NO_ACTION,
        create: NO_ACTION,
        retry: NO_ACTION,
        option: (option) => {
          switch (picked.kind) {
            case "all":
              onTicked(selectAll(held, shownOptions));
              return;
            case "range":
              onTicked(addKeys(held, rangeKeys(rows.rows, picked.anchor, row)));
              return;
            case "one":
            case "toggle":
              if (option.disabled !== true) {
                onTicked(toggleKey(held, option.value));
              }
          }
        },
      });
    },
  };
}

/** What the transfer list asks of a list drawn. */
export interface TransferPaneHandle {
  /** Focuses the active option, else the first; false when the list has none. */
  readonly focus: () => boolean;
}

/** A drag to put the list in order: whether one can start, and its drop. */
export interface PaneReorder {
  readonly enabled: boolean;
  readonly onDrop: DragReorderOptions["onDrop"];
}

/**
 * forms-dom's `attachDragReorder` on `list` while `reorder` is given, in
 * a layout effect that detaches it; the place a drag would drop, or
 * `null`.
 */
function useDragReorder(
  list: HTMLElement | null,
  reorder: PaneReorder | null,
): DragReorderPlace | null {
  const [place, setPlace] = useState<DragReorderPlace | null>(null);
  const latest = useRef(reorder);
  const attached = useRef<AttachedDragReorder | null>(null);
  useLayoutEffect(() => {
    latest.current = reorder;
    attached.current?.setOptions(dragOptions(latest, setPlace));
  }, [reorder]);
  const draggable = reorder !== null;
  useLayoutEffect(() => {
    if (list === null || !draggable) {
      return undefined;
    }
    const drag = attachDragReorder(list, dragOptions(latest, setPlace));
    attached.current = drag;
    return () => {
      attached.current = null;
      drag.detach();
    };
  }, [list, draggable]);
  return place;
}

/** The drag's options from the latest reorder props. */
function dragOptions(
  latest: RefObject<PaneReorder | null>,
  setPlace: (place: DragReorderPlace | null) => void,
): DragReorderOptions {
  return {
    enabled: latest.current?.enabled ?? false,
    onDragChange: setPlace,
    onDrop: (dropped, nativeEvent) => {
      latest.current?.onDrop(dropped, nativeEvent);
    },
  };
}

/** What `TransferPaneView` draws. */
export interface TransferPaneViewProps<K extends OptionKey, T> {
  readonly side: TransferSide;
  /** The list's `id`; the title, search box and rows take ids from it. */
  readonly id: string;
  readonly title: string;
  readonly pane: TransferPane<K, T>;
  readonly query: string;
  readonly onQuery: (query: string) => void;
  readonly searchable: boolean;
  readonly placeholder: string;
  readonly strings: FormsMessages;
  readonly locale: Intl.LocalesArgument;
  readonly density: Density;
  readonly severity: Severity | null;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly virtualize: boolean;
  readonly renderOption:
    ((option: ChoiceOption<K, T>, state: OptionState) => ReactNode) | undefined;
  readonly disabledOptions: DisabledOptions;
  readonly "aria-describedby": string | undefined;
  readonly "aria-required"?: boolean | undefined;
  readonly "aria-invalid"?: boolean | undefined;
  /** The list element, as it mounts and goes. Memoized. */
  readonly listRef?: RefCallback<HTMLElement> | undefined;
  /** The hint under the list once the most options are chosen, or `null`. */
  readonly limitHint: string | null;
  /** Dragging the rows into order, or `null` for a list that is not ordered. */
  readonly reorder: PaneReorder | null;
  /** A key pressed on an option, with the option active. */
  readonly onListKey: (
    event: ReactKeyboardEvent,
    active: ChoiceOption<K, T> | null,
  ) => void;
  /** An option double-clicked. */
  readonly onDoubleClick: (
    option: ChoiceOption<K, T>,
    event: ReactMouseEvent,
  ) => void;
  readonly handle: Ref<TransferPaneHandle>;
  /** Drawn under the list: the buttons that put it in order. */
  readonly children?: ReactNode;
}

/**
 * One list of a transfer list as it is drawn: its title with the count,
 * the search box, a list box with several values (forms-dom's
 * `attachListbox` in `"roving"` mode through `OptionList`), its status
 * line, and, for an ordered list, forms-dom's `attachDragReorder`.
 */
export function TransferPaneView<K extends OptionKey, T>({
  side,
  id,
  title,
  pane,
  query,
  onQuery,
  searchable,
  placeholder,
  strings,
  locale,
  density,
  severity,
  disabled,
  readOnly,
  virtualize,
  renderOption,
  disabledOptions,
  listRef,
  limitHint,
  reorder,
  onListKey,
  onDoubleClick,
  handle,
  children,
  ...aria
}: TransferPaneViewProps<K, T>) {
  const { rows } = pane;
  const [listbox, setListbox] = useState<AttachedListbox | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [list, setListElement] = useState<HTMLElement | null>(null);
  const search = useRef<HTMLInputElement | null>(null);
  const setList = useCallback(
    (element: HTMLElement | null) => {
      setListElement(element);
      listRef?.(element);
    },
    [listRef],
  );
  const setSearchControl = useCallback((element: HTMLElement | null) => {
    search.current = element instanceof HTMLInputElement ? element : null;
  }, []);
  const drag = useDragReorder(list, reorder);
  const titleId = `${id}-title`;

  function firstRow(): number | null {
    return moveActive(
      rows.navigableRows,
      null,
      { kind: "first" },
      disabledOptions,
    );
  }

  useImperativeHandle(handle, () => ({
    focus: () => {
      const target = listbox?.getActive() ?? firstRow();
      if (listbox === null || target === null) {
        return false;
      }
      listbox.activate(target, "keyboard");
      return true;
    },
  }));

  const activeOption = (): ChoiceOption<K, T> | null => {
    const row = active === null ? undefined : rows.rows[active];
    return row?.kind === "option" ? row.option : null;
  };

  /** ↓ in the search box moves into the list. */
  function enterList(event: ReactKeyboardEvent): void {
    if (event.key !== "ArrowDown" || event.altKey || listbox === null) {
      return;
    }
    const target = listbox.getActive() ?? firstRow();
    if (target !== null) {
      event.preventDefault();
      listbox.activate(target, "keyboard");
    }
  }

  function optionClass(index: number): string | false {
    if (drag === null) {
      return false;
    }
    if (index === drag.from) {
      return "is-dragging";
    }
    if (index === drag.before) {
      return "is-drop-before";
    }
    return index === drag.before - 1 && index === rows.rows.length - 1
      ? "is-drop-after"
      : false;
  }

  const empty = rows.shownOptions.length === 0;
  const status =
    empty && side === "chosen" && query === ""
      ? null
      : choiceStatus({
          query,
          source: null,
          minLength: 0,
          creation: NOT_CREATING,
          optionCount: rows.shownOptions.length,
          createRow: false,
          strings,
        });
  const numbers = new Intl.NumberFormat(locale);

  return (
    <div
      className={classNames("gridkit-forms-transfer-list-pane", `is-${side}`)}
    >
      <div className="gridkit-forms-transfer-list-title">
        <span id={titleId}>{title}</span>
        <span className="gridkit-forms-transfer-list-count" aria-hidden="true">
          {pane.ticked.length > 0
            ? `${numbers.format(pane.ticked.length)}/${numbers.format(pane.total)}`
            : numbers.format(pane.total)}
        </span>
      </div>
      <div
        className={classNames(
          "gridkit-forms-list-box",
          "is-multiple",
          searchable && "is-searchable",
          disabled && "is-disabled",
          readOnly && "is-readonly",
          severity !== null && `is-${severity}`,
          densityClass(density),
        )}
        onKeyDown={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest('[role="option"]') !== null
          ) {
            onListKey(event, activeOption());
          }
        }}
        onDoubleClick={(event) => {
          const row =
            event.target instanceof Element
              ? event.target.closest("[data-gridkit-forms-row]")
              : null;
          const shown =
            row === null
              ? undefined
              : rows.rows[Number(row.getAttribute("data-gridkit-forms-row"))];
          if (shown?.kind === "option") {
            onDoubleClick(shown.option, event);
          }
        }}
      >
        {searchable && (
          <ListBoxSearch
            id={`${id}-search`}
            listId={id}
            setControl={setSearchControl}
            query={query}
            placeholder={placeholder}
            clearLabel={strings.clear}
            disabled={disabled}
            loading={false}
            density={density}
            onText={onQuery}
            onClear={() => {
              if (search.current !== null) {
                search.current.value = "";
                search.current.focus();
              }
              onQuery("");
            }}
            onKeyDown={enterList}
            aria-label={undefined}
            aria-labelledby={titleId}
            aria-describedby={undefined}
          />
        )}
        <OptionList
          id={id}
          listRef={setList}
          focus="roving"
          disabled={disabled}
          rows={rows.rows}
          matches={rows.matches}
          query={query}
          isSelected={rows.isSelected}
          isDisabled={rows.isDisabled}
          describeAction={rows.describeAction}
          multiple
          stale={false}
          busy={false}
          setSize={null}
          onNearEnd={undefined}
          active={active}
          columns={undefined}
          renderOption={renderOption}
          optionClass={optionClass}
          virtualize={virtualize}
          locale={locale}
          disabledOptions={disabledOptions}
          typeahead
          aria-label={undefined}
          aria-labelledby={titleId}
          aria-describedby={aria["aria-describedby"]}
          aria-required={aria["aria-required"]}
          aria-invalid={aria["aria-invalid"]}
          aria-readonly={readOnly || undefined}
          onListbox={setListbox}
          onActiveChange={setActive}
          onChoose={pane.choose}
        />
        <ChoiceStatus status={status} limitHint={limitHint} />
      </div>
      {children}
    </div>
  );
}
