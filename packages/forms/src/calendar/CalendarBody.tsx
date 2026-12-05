import {
  calendarMonth,
  calendarMonthParts,
  type CalendarMonth,
  type PlainDate,
} from "@gridkitjs/forms-core";
import {
  Fragment,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  MonthGridTable,
  MonthHeader,
  monthTitle,
  titleId,
  type CalendarLook,
} from "./MonthPanel";
import { MonthsView } from "./MonthsView";
import {
  calendarKeyMove,
  isRightToLeft,
  type CalendarNavigation,
} from "./useCalendarNavigation";

/** The month `months` after `month`. */
function monthAfter(month: CalendarMonth, months: number): CalendarMonth {
  const parts = calendarMonthParts(month);
  const index = parts.year * 12 + parts.month - 1 + months;
  const year = Math.floor(index / 12);
  return calendarMonth(year, index - year * 12 + 1);
}

/**
 * What a calendar draws inside its root: each month shown with its header
 * and grid (wrapped in its own `gridkit-forms-calendar` in a range
 * calendar), or the month view in their place. It wires the keys, the
 * month buttons and the month view to `nav`; what choosing a day does is
 * the calendar's.
 */
export function CalendarBody({
  nav,
  look,
  visibleMonths,
  onDayClick,
  onChooseKey,
  onFocusMoved,
  onOtherKey,
}: {
  readonly nav: CalendarNavigation;
  readonly look: CalendarLook;
  readonly visibleMonths: number;
  /** A day clicked or tapped; focus is already on it. */
  readonly onDayClick: (date: PlainDate, event: MouseEvent) => void;
  /** Enter or Space on the focused day. */
  readonly onChooseKey: (date: PlainDate, event: KeyboardEvent) => void;
  /** A key moved focus to `date`. */
  readonly onFocusMoved?: ((date: PlainDate) => void) | undefined;
  /** Any other key in a grid. */
  readonly onOtherKey?: ((event: KeyboardEvent) => void) | undefined;
}) {
  const { state } = nav;

  function onKeyDown(event: KeyboardEvent<HTMLTableElement>) {
    const move = calendarKeyMove(event, isRightToLeft(event.currentTarget));
    if (move !== null) {
      event.preventDefault();
      const next = nav.dispatch({ type: "move", move });
      nav.focusDay();
      onFocusMoved?.(next.focused);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onChooseKey(state.focused, event);
      return;
    }
    onOtherKey?.(event);
  }

  function page(months: -1 | 1) {
    const next = nav.dispatch({ type: "page", months });
    // The button disables at the last month it reaches, which would drop focus.
    if (!nav.canPage(months, next)) {
      nav.focusDay();
    }
  }

  const Panel = look.range ? RangePanel : Fragment;

  if (state.view.kind === "months") {
    const { year, panel } = state.view;
    const shown = monthAfter(state.month, panel);
    const parts = calendarMonthParts(shown);
    const close = () => {
      nav.dispatch({ type: "closeMonths" });
      nav.focusDay();
    };
    return (
      <Panel>
        <MonthHeader
          look={look}
          panel={panel}
          title={monthTitle(look, shown)}
          expanded
          previous={null}
          next={null}
          onTitle={close}
        />
        <MonthsView
          year={year}
          shownMonth={parts.month}
          shownYear={parts.year}
          limits={look.limits}
          locale={look.locale}
          strings={look.strings}
          labelId={titleId(look.rootId, panel)}
          onYear={(chosen) => {
            nav.dispatch({ type: "showYear", year: chosen });
          }}
          onMonth={(chosen) => {
            nav.dispatch({ type: "chooseMonth", month: chosen });
            nav.focusDay();
          }}
          onClose={close}
        />
      </Panel>
    );
  }

  return Array.from({ length: visibleMonths }, (_, panel) => {
    const month = monthAfter(state.month, panel);
    return (
      <Panel key={panel}>
        <MonthHeader
          look={look}
          panel={panel}
          title={monthTitle(look, month)}
          expanded={false}
          previous={
            panel === 0
              ? {
                  enabled: nav.canPage(-1),
                  onClick: () => {
                    page(-1);
                  },
                }
              : null
          }
          next={
            panel === visibleMonths - 1
              ? {
                  enabled: nav.canPage(1),
                  onClick: () => {
                    page(1);
                  },
                }
              : null
          }
          onTitle={() => {
            nav.dispatch({ type: "openMonths", panel });
          }}
        />
        <MonthGridTable
          look={look}
          month={month}
          panel={panel}
          onKeyDown={onKeyDown}
          onDayClick={(date, event) => {
            nav.dispatch({ type: "focus", date });
            nav.focusDay();
            onDayClick(date, event);
          }}
        />
      </Panel>
    );
  });
}

function RangePanel({ children }: { readonly children: ReactNode }) {
  return <div className="gridkit-forms-calendar is-range">{children}</div>;
}
