import type {
  TimeColumn,
  TimeColumnOption,
  TimeColumnType,
} from "@gridkitjs/forms-core";
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { isRightToLeft } from "../calendar/useCalendarNavigation";
import { classNames } from "../field/parts";

/** How many options PageUp and PageDown move. */
const PAGE = 5;

const COLUMN_SELECTOR = "[data-gridkit-forms-time-column]";
const ACTIVE_OPTION = '[role="option"][tabindex="0"]';

/** A column's state class: `is-hour`, `is-day-period`. */
function columnClass(type: TimeColumnType): string {
  return type === "dayPeriod" ? "is-day-period" : `is-${type}`;
}

/** Moves focus to `option`, scrolling its column only as far as it takes. */
function focusOption(option: Element | null | undefined): void {
  if (option instanceof HTMLElement) {
    option.focus({ preventScroll: true });
    option.scrollIntoView({ block: "nearest" });
  }
}

/**
 * The option a time picker's focus starts on: in the column of the time
 * segment that had focus as the popup opened, else `null`.
 */
export function segmentTimeOption(panel: HTMLElement): HTMLElement | null {
  const active = panel.ownerDocument.activeElement;
  const type =
    active instanceof HTMLElement
      ? active.dataset.gridkitFormsSegment
      : undefined;
  if (type === undefined) {
    return null;
  }
  return panel.querySelector<HTMLElement>(
    `[data-gridkit-forms-time-column="${type}"] ${ACTIVE_OPTION}`,
  );
}

/** The option of a time picker's first column that takes focus. */
export function firstTimeOption(panel: HTMLElement): HTMLElement | null {
  return panel.querySelector<HTMLElement>(
    `${COLUMN_SELECTOR} ${ACTIVE_OPTION}`,
  );
}

/** Moves focus to the first column in `root`, on its active option. */
export function focusTimeColumns(root: HTMLElement): void {
  focusOption(firstTimeOption(root));
}

/** The option that takes focus when the column has none chosen: the first enabled one. */
function fallbackOf(options: readonly TimeColumnOption[]): number {
  return (options.find((option) => !option.disabled) ?? options[0])?.value ?? 0;
}

/** Where a key moves in a column of `count` options from `index`, or `null` for a key that moves nothing. */
function movedIndex(key: string, index: number, count: number): number | null {
  const moves: Readonly<Record<string, number>> = {
    ArrowDown: index + 1,
    ArrowUp: index - 1,
    PageDown: index + PAGE,
    PageUp: index - PAGE,
    Home: 0,
    End: count - 1,
  };
  const move = moves[key];
  return move === undefined ? null : Math.min(Math.max(move, 0), count - 1);
}

/**
 * One column of a time picker: a listbox of its options, one Tab stop,
 * whose chosen option scrolls into the middle as it appears. The arrows,
 * Home, End, PageUp and PageDown move through it and choose the option
 * they land on unless it is disabled; Space chooses, Enter chooses and
 * calls `onDone`; ArrowLeft and ArrowRight move to the columns either side.
 */
function TimeColumnList({
  id,
  column,
  onSet,
  onDone,
}: {
  readonly id: string;
  readonly column: TimeColumn;
  readonly onSet: (value: number, nativeEvent: Event) => void;
  readonly onDone: (nativeEvent: Event) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  // Where focus moved to without choosing: a disabled option.
  const [moved, setMoved] = useState<number | null>(null);
  const { options, selected } = column;
  const active = moved ?? selected ?? fallbackOf(options);

  useLayoutEffect(() => {
    const list = listRef.current;
    const option = list?.querySelector<HTMLElement>(ACTIVE_OPTION);
    if (list === null || option === null || option === undefined) {
      return;
    }
    const listBox = list.getBoundingClientRect();
    const optionBox = option.getBoundingClientRect();
    list.scrollTop +=
      optionBox.top - listBox.top - (list.clientHeight - optionBox.height) / 2;
  }, []);

  function choose(option: TimeColumnOption, nativeEvent: Event): void {
    setMoved(option.disabled ? option.value : null);
    if (!option.disabled && option.value !== selected) {
      onSet(option.value, nativeEvent);
    }
  }

  function optionElement(value: number): Element | null | undefined {
    return listRef.current?.querySelector(
      `[data-gridkit-forms-time-value="${String(value)}"]`,
    );
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const index = options.findIndex((option) => option.value === active);
    const current = options[index];
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (current !== undefined) {
        choose(current, event.nativeEvent);
      }
      if (event.key === "Enter") {
        onDone(event.nativeEvent);
      }
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const columns = Array.from(
        event.currentTarget
          .closest(".gridkit-forms-time-columns")
          ?.querySelectorAll(COLUMN_SELECTOR) ?? [],
      );
      const forward =
        (event.key === "ArrowRight") !== isRightToLeft(event.currentTarget);
      const next =
        columns[columns.indexOf(event.currentTarget) + (forward ? 1 : -1)];
      if (next !== undefined) {
        event.preventDefault();
        focusOption(next.querySelector(ACTIVE_OPTION));
      }
      return;
    }
    const nextIndex = movedIndex(event.key, index, options.length);
    const next = nextIndex === null ? undefined : options[nextIndex];
    if (next !== undefined) {
      event.preventDefault();
      choose(next, event.nativeEvent);
      focusOption(optionElement(next.value));
    }
  }

  return (
    <div
      ref={listRef}
      className={classNames(
        "gridkit-forms-time-column",
        columnClass(column.type),
      )}
      data-gridkit-forms-time-column={column.type}
      role="listbox"
      aria-label={column.label}
      // Firefox makes a scrolling box a Tab stop of its own; the option is the column's one.
      tabIndex={-1}
      onKeyDown={onKeyDown}
    >
      {options.map((option) => {
        const isSelected = option.value === selected;
        return (
          <div
            key={option.value}
            id={`${id}-${column.type}-${String(option.value)}`}
            className={classNames(
              "gridkit-forms-time-option",
              isSelected && "is-selected",
              option.disabled && "is-disabled",
            )}
            data-gridkit-forms-time-value={option.value}
            role="option"
            tabIndex={option.value === active ? 0 : -1}
            aria-selected={isSelected}
            aria-disabled={option.disabled || undefined}
            onClick={(event) => {
              choose(option, event.nativeEvent);
            }}
          >
            {option.text}
          </div>
        );
      })}
    </div>
  );
}

/**
 * A time picker's columns side by side, in the field's order and
 * direction: each a listbox from forms-core's `timeColumns`. A click or a
 * key that lands on an option calls `onSet` with its column and value at
 * once; Enter calls `onDone`.
 */
export function TimeColumns({
  id,
  columns,
  onSet,
  onDone,
}: {
  /** The prefix of the options' ids. */
  readonly id: string;
  readonly columns: readonly TimeColumn[];
  readonly onSet: (
    type: TimeColumnType,
    value: number,
    nativeEvent: Event,
  ) => void;
  readonly onDone: (nativeEvent: Event) => void;
}) {
  return (
    <div className="gridkit-forms-time-columns">
      {columns.map((column) => (
        <TimeColumnList
          key={column.type}
          id={id}
          column={column}
          onSet={(value, nativeEvent) => {
            onSet(column.type, value, nativeEvent);
          }}
          onDone={onDone}
        />
      ))}
    </div>
  );
}
