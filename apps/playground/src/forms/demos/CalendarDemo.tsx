import { useState } from "react";
import {
  Calendar,
  RangeCalendar,
  type CalendarMonth,
  type PlainDate,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";
import { Toggle } from "./TextInputDemo";

/** The handlers a calendar fires, reporting to the log under `component`. */
function useCalendarHandlers(component: string) {
  const reporter = useEventReporter(component);
  return {
    onFocus: reporter("onFocus"),
    onBeforeChange: reporter("onBeforeChange"),
    onChange: reporter("onChange"),
    onValidate: reporter("onValidate"),
    onBeforeCommit: reporter("onBeforeCommit"),
    onCommit: reporter("onCommit"),
    onBlur: reporter("onBlur"),
  };
}

function LoggedCalendar({
  component,
  ...props
}: Parameters<typeof Calendar>[0] & { readonly component: string }) {
  const reporter = useEventReporter(component);
  return (
    <Calendar
      {...useCalendarHandlers(component)}
      onMonthChange={(month: CalendarMonth) => {
        reporter("onMonthChange")({ value: month, nativeEvent: null });
      }}
      {...props}
    />
  );
}

function LoggedRangeCalendar({
  component,
  ...props
}: Parameters<typeof RangeCalendar>[0] & { readonly component: string }) {
  return <RangeCalendar {...useCalendarHandlers(component)} {...props} />;
}

const weekend = (date: PlainDate) =>
  [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());

/**
 * `Calendar` in every state: the page's locale's first day of week (right
 * to left with the page's direction), week numbers, limits and disabled
 * days, a controlled month, and the modes.
 */
export function CalendarDemo() {
  const [weekNumbers, setWeekNumbers] = useState(false);
  const [month, setMonth] = useState<CalendarMonth>("2026-03");
  return (
    <DemoSection
      title="Calendar"
      description="A month grid to choose a day from. Arrows move by day and week, Home and End to the week's ends, PageUp and PageDown by month (with Shift, by year), Enter or Space chooses. The title opens months and years."
    >
      <div className="flex flex-col gap-8">
        <Toggle
          label="Week numbers"
          checked={weekNumbers}
          onChange={setWeekNumbers}
        />
        <DemoGroup title="Days">
          <DemoField label="Any day" description="Today is ringed">
            <LoggedCalendar
              component="Calendar: Any day"
              weekNumbers={weekNumbers}
              name="day"
            />
          </DemoField>
          <DemoField
            label="Delivery"
            description="March and April 2026, no weekends"
          >
            <LoggedCalendar
              component="Calendar: Delivery"
              weekNumbers={weekNumbers}
              min="2026-03-02"
              max="2026-04-30"
              isDateDisabled={weekend}
              defaultValue="2026-03-17"
            />
          </DemoField>
          <DemoField label="Controlled month" description={`month="${month}"`}>
            <Calendar
              {...useCalendarHandlers("Calendar: Controlled month")}
              weekNumbers={weekNumbers}
              month={month}
              onMonthChange={setMonth}
            />
          </DemoField>
          <DemoField
            label="Weeks from Saturday"
            description="firstDayOfWeek={6}"
          >
            <LoggedCalendar
              component="Calendar: Weeks from Saturday"
              weekNumbers={weekNumbers}
              firstDayOfWeek={6}
              defaultValue="2026-03-14"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Modes">
          <DemoField label="Shown as text" mode="display">
            <LoggedCalendar
              component="Calendar: Shown as text"
              defaultValue="2026-03-14"
            />
          </DemoField>
          <DemoField label="Locked" readOnly>
            <LoggedCalendar
              component="Calendar: Locked"
              defaultValue="2026-03-14"
            />
          </DemoField>
          <DemoField label="Switched off" disabled>
            <LoggedCalendar
              component="Calendar: Switched off"
              defaultValue="2026-03-14"
            />
          </DemoField>
          <DemoField label="Required" required>
            <LoggedCalendar component="Calendar: Required" />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}

/**
 * `RangeCalendar`: two months where they fit, one, three, a closed range,
 * limits and disabled days, and the modes.
 */
export function RangeCalendarDemo() {
  return (
    <DemoSection
      title="RangeCalendar"
      description="Pick a first day, then a last: the pointer or the arrows preview the range, Escape drops it. With a mouse, drag across days. Stored half-open: the value's end is the day after the last day shown."
    >
      <div className="flex flex-col gap-8">
        <DemoField label="Stay" description="Two months where they fit">
          <LoggedRangeCalendar component="RangeCalendar: Stay" name="stay" />
        </DemoField>
        <DemoField
          label="Leave"
          description="Weekdays from 2 March 2026, one month, week numbers"
        >
          <LoggedRangeCalendar
            component="RangeCalendar: Leave"
            visibleMonths={1}
            weekNumbers
            min="2026-03-02"
            isDateDisabled={weekend}
            defaultValue={{ start: "2026-03-09", end: "2026-03-14" }}
          />
        </DemoField>
        <DemoField label="Quarter" description='visibleMonths={3}, bounds="[]"'>
          <LoggedRangeCalendar
            component="RangeCalendar: Quarter"
            visibleMonths={3}
            bounds="[]"
          />
        </DemoField>
        <DemoGroup title="Modes">
          <DemoField label="Shown as text" mode="display">
            <LoggedRangeCalendar
              component="RangeCalendar: Shown as text"
              defaultValue={{ start: "2026-03-09", end: "2026-03-14" }}
            />
          </DemoField>
          <DemoField label="Switched off" disabled>
            <LoggedRangeCalendar
              component="RangeCalendar: Switched off"
              visibleMonths={1}
              defaultValue={{ start: "2026-03-09", end: "2026-03-14" }}
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
