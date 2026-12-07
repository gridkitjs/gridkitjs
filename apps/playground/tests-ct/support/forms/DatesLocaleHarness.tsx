import {
  Calendar,
  DateInput,
  DateRangeInput,
  DateTimeInput,
  DateTimeRangeInput,
  DurationInput,
  Field,
  FormsProvider,
  PeriodInput,
  RangeCalendar,
  TimeInput,
  TimeRangeInput,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder } from "./EventLog";

export interface DatesLocaleHarnessProps {
  readonly locale: string;
  readonly dir?: "ltr" | "rtl";
  /** The zone the instant inputs type and show their moments in. */
  readonly timeZone: string;
}

/**
 * Every date and time input in one locale and direction, each in a
 * `Field` named after it: "Day", "Time", "Meeting" (a local date-time),
 * "Call" (an instant in `timeZone`), "Stay", "Shift" (overnight),
 * "Visit" (a local date-time range), "Billing" (a month), "Spent",
 * "Inspection" and "Blocked". Each input's `onChange` and `onCommit` are
 * logged in the "Events" list under `<label> onChange` and
 * `<label> onCommit`.
 */
export default function DatesLocaleHarness({
  locale,
  dir = "ltr",
  timeZone,
}: DatesLocaleHarnessProps) {
  const { events, record } = useEventRecorder();
  const logged = (label: string) => ({
    onChange: record(`${label} onChange`),
    onCommit: record(`${label} onCommit`),
  });

  return (
    <div dir={dir} lang={locale}>
      <FormsProvider locale={locale}>
        <Field label="Day">
          <DateInput {...logged("Day")} />
        </Field>
        <Field label="Time">
          <TimeInput {...logged("Time")} />
        </Field>
        <Field label="Meeting">
          <DateTimeInput {...logged("Meeting")} />
        </Field>
        <Field label="Call">
          <DateTimeInput
            valueType="instant"
            timeZone={timeZone}
            {...logged("Call")}
          />
        </Field>
        <Field label="Stay">
          <DateRangeInput {...logged("Stay")} />
        </Field>
        <Field label="Shift">
          <TimeRangeInput overnight {...logged("Shift")} />
        </Field>
        <Field label="Visit">
          <DateTimeRangeInput {...logged("Visit")} />
        </Field>
        <Field label="Billing">
          <PeriodInput {...logged("Billing")} />
        </Field>
        <Field label="Spent">
          <DurationInput {...logged("Spent")} />
        </Field>
        <Field label="Inspection">
          <Calendar {...logged("Inspection")} />
        </Field>
        <Field label="Blocked">
          <RangeCalendar visibleMonths={1} {...logged("Blocked")} />
        </Field>
      </FormsProvider>
      <EventList events={events} />
    </div>
  );
}
