import {
  addDays,
  compareDates,
  pickedDays,
  rangePickPreview,
  rangePickReducer,
  type DateRange,
  type PickedDays,
  type PlainDate,
  type RangeBounds,
  type RangePick,
  type RangePickAction,
} from "@gridkitjs/forms-core";
import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { dateOf, NO_MARKS, type DayMarks } from "./MonthPanel";
import type { CalendarNavigation } from "./useCalendarNavigation";

const IDLE: RangePick = { kind: "idle" };

/** The last day a stored range covers: the day before a half-open `end`. */
export function lastDayOf(
  range: DateRange,
  bounds: RangeBounds,
): PlainDate | null {
  return range.end === null || bounds === "[]"
    ? range.end
    : addDays(range.end, -1);
}

/** The days a stored range covers, its ends included; an open end shows the other alone. */
export function daysOf(
  range: DateRange,
  bounds: RangeBounds,
): PickedDays | null {
  const last = lastDayOf(range, bounds);
  const first = range.start ?? last;
  return first === null ? null : pickedDays(first, last ?? first);
}

/** How a day in `days` shows; `preview` while the range is still being picked. */
export function marksIn(
  days: PickedDays | null,
  date: PlainDate,
  preview: boolean,
): DayMarks {
  if (
    days === null ||
    compareDates(date, days.first) < 0 ||
    compareDates(date, days.last) > 0
  ) {
    return NO_MARKS;
  }
  const rangeStart = date === days.first;
  const rangeEnd = date === days.last;
  return {
    selected: true,
    rangeStart,
    rangeEnd,
    inRange: !rangeStart && !rangeEnd,
    preview,
  };
}

/** The range a finished pick stores: the day after the last when half-open. */
export function rangeOfDays(
  { first, last }: PickedDays,
  bounds: RangeBounds,
): DateRange {
  return { start: first, end: bounds === "[)" ? addDays(last, 1) : last };
}

/** What `useRangePicking` gives the calendar that picks a range. */
export interface RangePicking {
  readonly pick: RangePick;
  /** The days a pick in progress previews; `null` while none is. */
  readonly preview: PickedDays | null;
  /** Whether Escape has a pick in progress to drop. */
  readonly isPicking: () => boolean;
  /** Drops a pick in progress, as Escape does. */
  readonly cancel: (nativeEvent: Event | null) => void;
  /** For the element around the months: a mouse or pen press dragged across days. */
  readonly pointer: {
    readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
    readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    readonly onPointerUp: (event: PointerEvent<HTMLElement>) => void;
    readonly onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
    readonly onLostPointerCapture: (event: PointerEvent<HTMLElement>) => void;
  };
  /** For `CalendarBody`: clicks, Enter and Space choose, focus moving previews, Escape drops. */
  readonly body: {
    readonly onDayClick: (date: PlainDate, event: MouseEvent) => void;
    readonly onChooseKey: (date: PlainDate, event: KeyboardEvent) => void;
    readonly onFocusMoved: (date: PlainDate) => void;
    readonly onOtherKey: (event: KeyboardEvent) => void;
  };
}

/**
 * Picking a range of days in a calendar: forms-core's `RangePick` held in
 * state (`idle`, `anchored`, `dragging`), driven by clicks, keys and a
 * mouse or pen press dragged across days, which holds the pointer's
 * capture on the element around the months until the press ends or the
 * capture is lost. `onPicked` is told the days of each finished range,
 * with the event that finished it.
 */
export function useRangePicking({
  nav,
  selectable,
  onPicked,
}: {
  readonly nav: CalendarNavigation;
  /** Whether a day can be an end of the range. */
  readonly selectable: (date: PlainDate) => boolean;
  readonly onPicked: (days: PickedDays, nativeEvent: Event | null) => void;
}): RangePicking {
  const [pick, setPick] = useState<RangePick>(IDLE);
  const latestPick = useRef(pick);
  useLayoutEffect(() => {
    latestPick.current = pick;
  });
  // A mouse or pen press picks through its pointer events, so the click that follows it is not a choice.
  const pointerPicked = useRef(false);

  function run(action: RangePickAction, nativeEvent: Event | null) {
    const step = rangePickReducer(latestPick.current, action, selectable);
    if (step.state !== latestPick.current) {
      latestPick.current = step.state;
      setPick(step.state);
    }
    if (step.picked !== null) {
      onPicked(step.picked, nativeEvent);
    }
  }

  /** The day under the pointer: a captured pointer's events all go to the root. */
  function dayAt(event: PointerEvent): PlainDate | null {
    return latestPick.current.kind === "dragging"
      ? dateOf(document.elementFromPoint(event.clientX, event.clientY))
      : dateOf(event.target);
  }

  const lose = (event: PointerEvent<HTMLElement>) => {
    run({ type: "lose" }, event.nativeEvent);
  };

  return {
    pick,
    preview: rangePickPreview(pick),
    isPicking: () => latestPick.current.kind !== "idle",
    cancel: (nativeEvent) => {
      run({ type: "cancel" }, nativeEvent);
    },
    pointer: {
      onPointerDown: (event) => {
        const date = dateOf(event.target);
        pointerPicked.current = false;
        if (
          event.pointerType === "touch" ||
          event.button !== 0 ||
          date === null
        ) {
          return;
        }
        pointerPicked.current = true;
        run({ type: "press", date }, event.nativeEvent);
        if (latestPick.current.kind === "dragging") {
          event.currentTarget.setPointerCapture(event.pointerId);
        }
      },
      onPointerMove: (event) => {
        if (event.pointerType === "touch") {
          return;
        }
        const date = dayAt(event);
        if (date !== null) {
          run({ type: "preview", date }, event.nativeEvent);
        }
      },
      onPointerUp: (event) => {
        if (latestPick.current.kind !== "dragging") {
          return;
        }
        const date = dayAt(event);
        if (date !== null) {
          run({ type: "preview", date }, event.nativeEvent);
        }
        run({ type: "release" }, event.nativeEvent);
        if (date !== null) {
          nav.dispatch({ type: "focus", date });
          nav.focusDay();
        }
      },
      onPointerCancel: lose,
      onLostPointerCapture: lose,
    },
    body: {
      onDayClick: (date, event) => {
        if (pointerPicked.current) {
          pointerPicked.current = false;
          return;
        }
        run({ type: "choose", date }, event.nativeEvent);
      },
      onChooseKey: (date, event) => {
        run({ type: "choose", date }, event.nativeEvent);
      },
      onFocusMoved: (date) => {
        run({ type: "preview", date }, null);
      },
      onOtherKey: (event) => {
        if (event.key === "Escape" && latestPick.current.kind !== "idle") {
          event.preventDefault();
          run({ type: "cancel" }, event.nativeEvent);
        }
      },
    },
  };
}
