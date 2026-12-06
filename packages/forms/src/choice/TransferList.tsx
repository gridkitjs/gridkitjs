import {
  addKeys,
  canAddKey,
  DEFAULT_MATCH_FIELDS,
  keyChanges,
  placeKeys,
  removeKeys,
  reorderKeys,
  type ChoiceOption,
  type KeyList,
  type OptionKey,
} from "@gridkitjs/forms-core";
import type { DragReorderPlace } from "@gridkitjs/forms-dom";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { DisplayValue } from "../DisplayValue";
import { classNames } from "../field/parts";
import { setRef } from "../refs";
import { useFormSettings } from "../settings";
import { TransferMoveActions, TransferOrderActions } from "./TransferActions";
import {
  densityClass,
  InputFrame,
  joinIds,
  OwnMessages,
  useOwnMessagesId,
} from "../text/parts";
import { useRootFocus } from "../useRootFocus";
import { useGroupHandle } from "./groupField";
import { NO_OPTIONS, VIRTUALIZE_ABOVE } from "./selectModel";
import {
  TransferPaneView,
  useTransferPane,
  type TransferPaneHandle,
  type TransferSide,
} from "./TransferPane";
import type { TransferListProps } from "./transferListProps";
import { useChoiceAnnouncer } from "./useCombobox";
import { useTransferField } from "./useTransferField";
import { ValidityCarrier } from "./ValidityCarrier";

export type { TransferListProps } from "./transferListProps";

const OTHER: Readonly<Record<TransferSide, TransferSide>> = {
  available: "chosen",
  chosen: "available",
};

/** The list focus goes to after a move, and whether only when it was lost. */
interface PendingFocus {
  readonly side: TransferSide;
  readonly ifLost: boolean;
}

/** The available list's search box, else the tab stop of a list: where `focus` goes. */
function transferFocusTarget(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>(
    [
      ".is-available .gridkit-forms-list-box-search-control",
      '.is-available [data-gridkit-forms-row][tabindex="0"]',
      '.is-chosen [data-gridkit-forms-row][tabindex="0"]',
    ].join(", "),
  );
}

/** Whether focus is still on something in `root` that takes keys. */
function focusKept(root: HTMLElement): boolean {
  const focused = root.ownerDocument.activeElement;
  return (
    focused !== null &&
    root.contains(focused) &&
    !(focused instanceof HTMLButtonElement && focused.disabled)
  );
}

function TransferListControl<K extends OptionKey, T>({
  options,
  valueOptions = NO_OPTIONS,
  renderOption,
  match = "contains",
  matchFields = DEFAULT_MATCH_FIELDS,
  virtualize,
  disabledOptions = "skip",
  searchable = false,
  placeholder,
  orderable = false,
  availableLabel,
  chosenLabel,
  maxCount,
  minCount,
  height,
  ref,
  handleRef,
  validate,
  density,
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: TransferListProps<K, T>) {
  const settings = useFormSettings();
  const transfer = useTransferField<K, T>({
    field: props,
    options,
    valueOptions,
    maxCount,
    minCount,
    validate,
  });
  const { choice, chosenKeys, optionOf } = transfer;
  const { controller, controlId, strings, locale } = choice;
  const display = choice.mode === "display";
  const interactive = !choice.readOnly && !choice.disabled;
  const resolvedDensity = density ?? settings.density;
  const ownMessagesId = useOwnMessagesId(controlId);
  const titles: Readonly<Record<TransferSide, string>> = {
    available: availableLabel ?? strings.available,
    chosen: chosenLabel ?? strings.chosen,
  };
  const limit = maxCount ?? null;

  const [root, setRootElement] = useState<HTMLDivElement | null>(null);
  const setRoot = useCallback(
    (element: HTMLDivElement | null) => {
      setRootElement(element);
      const release = setRef(ref, element);
      return () => {
        setRootElement(null);
        release?.();
      };
    },
    [ref],
  );
  useRootFocus(root, controller);
  useGroupHandle(handleRef, controller, root, transferFocusTarget);
  const announcer = useChoiceAnnouncer(root, strings, null);

  const [ticks, setTicks] = useState<Record<TransferSide, KeyList<K>>>({
    available: null,
    chosen: null,
  });
  const [queries, setQueries] = useState<Record<TransferSide, string>>({
    available: "",
    chosen: "",
  });
  const paneProps = (side: TransferSide) => ({
    query: queries[side],
    ticked: ticks[side],
    match,
    matchFields,
    locale,
    strings,
    interactive,
    onTicked: (next: KeyList<K>) => {
      setTicks((current) => ({ ...current, [side]: next }));
    },
  });
  const panes = {
    available: useTransferPane<K, T>({
      listed: transfer.available,
      ...paneProps("available"),
    }),
    chosen: useTransferPane<K, T>({
      listed: transfer.chosen,
      ...paneProps("chosen"),
    }),
  };
  const availableHandle = useRef<TransferPaneHandle>(null);
  const chosenHandle = useRef<TransferPaneHandle>(null);

  // After a move the rows are drawn again; focus goes back to a list once
  // the list has its new rows.
  const pendingFocus = useRef<PendingFocus | null>(null);
  useLayoutEffect(() => {
    const wanted = pendingFocus.current;
    pendingFocus.current = null;
    if (wanted === null || root === null) {
      return;
    }
    if (wanted.ifLost && focusKept(root)) {
      return;
    }
    const [first, second] =
      wanted.side === "available"
        ? [availableHandle, chosenHandle]
        : [chosenHandle, availableHandle];
    if (first.current?.focus() !== true) {
      second.current?.focus();
    }
  });

  const canMove = (key: K): boolean => optionOf(key)?.disabled !== true;

  /** Moves `keys` out of the list `from` into the other one, committing at once. */
  function move(
    from: TransferSide,
    keys: readonly K[],
    byButton: boolean,
    nativeEvent: Event,
  ): void {
    if (!interactive) {
      return;
    }
    const movable = keys.filter(canMove);
    const next =
      from === "available"
        ? addKeys(chosenKeys, movable, limit)
        : removeKeys(chosenKeys, movable);
    const { added, removed } = keyChanges(chosenKeys, next);
    const moved = from === "available" ? added : removed;
    if (
      moved.length === 0 ||
      !transfer.pick(next, queries[from], nativeEvent)
    ) {
      return;
    }
    const to = OTHER[from];
    setTicks((current) =>
      from === "available"
        ? { available: removeKeys(current.available, moved), chosen: moved }
        : { available: moved, chosen: removeKeys(current.chosen, moved) },
    );
    announcer()?.announce(strings.itemsMoved(moved.length, titles[to]));
    pendingFocus.current = { side: from, ifLost: byButton };
  }

  /** Puts the chosen list in a new order, committing at once. */
  function reorder(
    next: KeyList<K>,
    byButton: boolean,
    nativeEvent: Event,
  ): void {
    if (
      interactive &&
      next !== chosenKeys &&
      transfer.pick(next, queries.chosen, nativeEvent)
    ) {
      pendingFocus.current = { side: "chosen", ifLost: byButton };
    }
  }

  /** The ticked options of a list, else its active one: what Enter moves. */
  function keyed(
    side: TransferSide,
    active: ChoiceOption<K, T> | null,
  ): readonly K[] {
    const { ticked } = panes[side];
    return ticked.length > 0 || active === null ? ticked : [active.value];
  }

  function onListKey(
    side: TransferSide,
    event: ReactKeyboardEvent,
    active: ChoiceOption<K, T> | null,
  ): void {
    const plain = !event.ctrlKey && !event.metaKey && !event.shiftKey;
    if (event.key === "Enter" && plain && !event.altKey) {
      event.preventDefault();
      move(side, keyed(side, active), false, event.nativeEvent);
    } else if (
      orderable &&
      side === "chosen" &&
      plain &&
      event.altKey &&
      (event.key === "ArrowUp" || event.key === "ArrowDown")
    ) {
      event.preventDefault();
      const direction = event.key === "ArrowUp" ? "up" : "down";
      reorder(
        reorderKeys(chosenKeys, keyed(side, active), direction),
        false,
        event.nativeEvent,
      );
    }
  }

  function onDrop({ from, before }: DragReorderPlace, nativeEvent: Event) {
    const { rows } = panes.chosen.rows;
    const dragged = rows[from];
    if (dragged?.kind !== "option") {
      return;
    }
    const target = rows[before];
    const { ticked } = panes.chosen;
    const keys = ticked.some((key) => Object.is(key, dragged.option.value))
      ? ticked
      : [dragged.option.value];
    reorder(
      placeKeys(
        chosenKeys,
        keys,
        target?.kind === "option" ? target.option.value : null,
      ),
      false,
      nativeEvent,
    );
  }

  const rootClass = classNames(
    "gridkit-forms-transfer-list",
    orderable && "is-orderable",
    searchable && "is-searchable",
    choice.disabled && "is-disabled",
    choice.readOnly && "is-readonly",
    display && "is-display",
    choice.severity !== null && `is-${choice.severity}`,
    densityClass(resolvedDensity),
    className,
  );

  if (display) {
    return (
      <div className={rootClass} style={style}>
        <DisplayValue text={choice.text} emptyText={strings.emptyValue} />
        {choice.hiddenInputs}
      </div>
    );
  }

  const describedBy = joinIds(
    choice.describedBy,
    ownMessagesId,
    ariaDescribedBy,
  );
  const room = canAddKey(chosenKeys, limit);
  const chosenTicked = panes.chosen.ticked.filter(canMove);
  const moveSource = (side: TransferSide) => ({
    ticked: panes[side].ticked.filter(canMove),
    all: panes[side].movable.map((option) => option.value),
  });
  const paneView = (side: TransferSide) => ({
    side,
    id: `${controlId}-${side}`,
    title: titles[side],
    pane: panes[side],
    query: queries[side],
    onQuery: (query: string) => {
      setQueries((current) => ({ ...current, [side]: query }));
    },
    searchable,
    placeholder: placeholder ?? strings.searchPlaceholder,
    strings,
    locale,
    density: resolvedDensity,
    severity: choice.severity,
    disabled: choice.disabled,
    readOnly: choice.readOnly,
    virtualize: virtualize ?? options.length > VIRTUALIZE_ABOVE,
    renderOption,
    disabledOptions,
    "aria-describedby": describedBy,
  });

  return (
    <div
      ref={setRoot}
      id={controlId}
      className={rootClass}
      role="group"
      aria-label={ariaLabel}
      aria-labelledby={
        ariaLabelledBy ??
        (ariaLabel === undefined ? choice.fieldLabelId : undefined)
      }
      style={
        height === undefined
          ? style
          : ({
              ...style,
              "--gridkit-forms-list-box-height": height,
            } as CSSProperties)
      }
    >
      <div className="gridkit-forms-transfer-list-body">
        <TransferPaneView<K, T>
          {...paneView("available")}
          handle={availableHandle}
          onListKey={(event, active) => {
            onListKey("available", event, active);
          }}
          onDoubleClick={(option, event) => {
            move("available", [option.value], false, event.nativeEvent);
          }}
          listRef={choice.setControl}
          limitHint={null}
          reorder={null}
        />
        <TransferMoveActions<K>
          strings={strings}
          titles={titles}
          interactive={interactive}
          room={room}
          available={moveSource("available")}
          chosen={moveSource("chosen")}
          onMove={(from, keys, event) => {
            move(from, keys, true, event);
          }}
        />
        <TransferPaneView<K, T>
          {...paneView("chosen")}
          handle={chosenHandle}
          onListKey={(event, active) => {
            onListKey("chosen", event, active);
          }}
          onDoubleClick={(option, event) => {
            move("chosen", [option.value], false, event.nativeEvent);
          }}
          aria-required={choice.required || undefined}
          aria-invalid={choice.invalid || undefined}
          limitHint={
            limit !== null && !room ? strings.maxChoicesReached(limit) : null
          }
          reorder={orderable ? { enabled: interactive, onDrop } : null}
        >
          {orderable && (
            <TransferOrderActions<K>
              strings={strings}
              interactive={interactive}
              current={chosenKeys}
              up={reorderKeys(chosenKeys, chosenTicked, "up")}
              down={reorderKeys(chosenKeys, chosenTicked, "down")}
              onReorder={(next, event) => {
                reorder(next, true, event);
              }}
            />
          )}
        </TransferPaneView>
      </div>
      <ValidityCarrier
        carrierRef={choice.setCarrier}
        disabled={choice.disabled}
        readOnly={choice.readOnly}
      />
      {choice.hiddenInputs}
      <OwnMessages
        id={`${controlId}-messages`}
        messages={choice.messages}
        strings={strings}
        named={ariaLabel !== undefined || ariaLabelledBy !== undefined}
      />
    </div>
  );
}

/**
 * Two lists side by side, the options not chosen and the chosen ones,
 * with buttons between them that move the ticked options across, or all
 * the options a list's search shows: for assigning roles, permissions or
 * columns. Each list is a list box with several values (Space, a click,
 * Shift for a range and Ctrl+A tick), and Enter or a double click moves
 * the ticked options, or the focused one. The value is the chosen keys in
 * the chosen list's order, `null` when none is chosen; `orderable` puts
 * that order in the user's hands with "Move up" and "Move down", Alt with
 * ↑ or ↓, and a drag. `searchable` adds a search box above each list.
 * Every move commits at once (`source` and `trigger` `"picker"`), and its
 * details carry `moved`. On a narrow container the lists stack. It takes
 * every shared input prop: display mode, `readOnly` (the lists can be
 * browsed, nothing moves), `disabled`, messages with their severity,
 * density and the events of `@gridkitjs/forms`.
 *
 * Inside a `Field` the field's label names it; outside one, `label` and
 * `description` draw a `Field` around it.
 */
export function TransferList<K extends OptionKey, T = unknown>(
  props: TransferListProps<K, T>,
) {
  return (
    <InputFrame
      label={props.label}
      description={props.description}
      id={props.id}
      mode={props.mode}
      density={props.density}
      readOnly={props.readOnly}
      disabled={props.disabled}
    >
      <TransferListControl {...props} />
    </InputFrame>
  );
}
