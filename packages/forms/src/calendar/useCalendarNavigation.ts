import {
  calendarReducer,
  calendarStart,
  runtimeTimeZone,
  todayIn,
  type CalendarAction,
  type CalendarContext,
  type CalendarMonth,
  type CalendarMove,
  type CalendarState,
  type PlainDate,
} from "@gridkitjs/forms-core";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";

/** The key's move in a calendar's grid, ArrowLeft and ArrowRight mirrored right to left; `null` for any other key. */
export function calendarKeyMove(
  event: KeyboardEvent,
  rtl: boolean,
): CalendarMove | null {
  if (event.altKey || event.ctrlKey || event.metaKey) {
    return null;
  }
  switch (event.key) {
    case "ArrowLeft":
      return rtl ? "nextDay" : "previousDay";
    case "ArrowRight":
      return rtl ? "previousDay" : "nextDay";
    case "ArrowUp":
      return "previousWeek";
    case "ArrowDown":
      return "nextWeek";
    case "Home":
      return "startOfWeek";
    case "End":
      return "endOfWeek";
    case "PageUp":
      return event.shiftKey ? "previousYear" : "previousMonth";
    case "PageDown":
      return event.shiftKey ? "nextYear" : "nextMonth";
    default:
      return null;
  }
}

/** Whether `element` lays out right to left. */
export function isRightToLeft(element: Element): boolean {
  return getComputedStyle(element).direction === "rtl";
}

const noSubscription = () => () => undefined;

/**
 * Today in `timeZone`, or the runtime's zone; `null` on the server and
 * while hydrating, so the page the server sent never marks another day.
 */
export function useToday(timeZone: string | undefined): PlainDate | null {
  return useSyncExternalStore(
    noSubscription,
    () => todayIn(timeZone ?? runtimeTimeZone(), Date.now()),
    () => null,
  );
}

/** The selector of the grid cell holding `date` in its own month. */
export function dayCellSelector(date: PlainDate): string {
  return `[data-gridkit-forms-date="${date}"]:not(.is-outside)`;
}

/** What `useCalendarNavigation` reads. */
export interface CalendarNavigationOptions {
  /** The day focus starts on: the value's, else today. */
  readonly focus: PlainDate;
  /** The app's first month shown; present means controlled. */
  readonly month?: CalendarMonth | undefined;
  readonly defaultMonth?: CalendarMonth | undefined;
  readonly onMonthChange?: ((month: CalendarMonth) => void) | undefined;
  readonly context: CalendarContext;
}

/** What `useCalendarNavigation` gives the calendar that calls it. */
export interface CalendarNavigation {
  readonly state: CalendarState;
  /** Applies `action`, telling `onMonthChange` when the first month shown changes, and returns the new state. */
  readonly dispatch: (action: CalendarAction) => CalendarState;
  /** Moves focus to the focused day once the calendar has drawn. */
  readonly focusDay: () => void;
  /** Whether the previous (`-1`) or next (`1`) month button would move the months shown, from `from` or now. */
  readonly canPage: (months: -1 | 1, from?: CalendarState) => boolean;
  /** Points at the calendar's root, which the focused day is looked for in; the same function on every render. */
  readonly setRoot: (root: HTMLElement | null) => void;
}

function sameState(a: CalendarState, b: CalendarState): boolean {
  return a.month === b.month && a.focused === b.focused && a.view === b.view;
}

/**
 * Holds where a calendar is (forms-core's `calendarReducer`): the months
 * shown, the focused day and the month view. A controlled `month` is
 * followed on every render, and the state is fitted to the latest limits
 * and number of months. `focusDay` asks for focus on the focused day after
 * the next draw, for a key or a click that moved it.
 */
export function useCalendarNavigation({
  focus,
  month,
  defaultMonth,
  onMonthChange,
  context,
}: CalendarNavigationOptions): CalendarNavigation {
  const [stored, setStored] = useState(() =>
    calendarStart(focus, month ?? defaultMonth, context),
  );
  let state = stored;
  const fitted = calendarReducer(
    stored,
    { type: "show", month: month ?? stored.month },
    context,
  );
  if (!sameState(fitted, stored)) {
    state = fitted;
    setStored(fitted);
  }
  const latest = useRef(state);
  const root = useRef<HTMLElement | null>(null);
  const setRoot = useCallback((element: HTMLElement | null) => {
    root.current = element;
  }, []);
  const focusPending = useRef(false);
  useLayoutEffect(() => {
    latest.current = state;
    if (!focusPending.current) {
      return;
    }
    focusPending.current = false;
    root.current
      ?.querySelector<HTMLElement>(dayCellSelector(state.focused))
      ?.focus();
  });

  return {
    state,
    dispatch: (action) => {
      const current = latest.current;
      const next = calendarReducer(current, action, context);
      if (next === current) {
        return current;
      }
      latest.current = next;
      setStored(next);
      if (next.month !== current.month) {
        onMonthChange?.(next.month);
      }
      return next;
    },
    focusDay: () => {
      focusPending.current = true;
    },
    canPage: (months, from = state) =>
      calendarReducer(from, { type: "page", months }, context).month !==
      from.month,
    setRoot,
  };
}
