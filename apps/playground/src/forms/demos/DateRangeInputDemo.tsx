import {
  commonDatePresets,
  DateRangeInput,
  DateTimeRangeInput,
  type DateRangeInputProps,
  type DateTimeRangeInputProps,
  type FieldMessageInput,
  type PlainDate,
  type PlainDateTime,
  type PopupOpenChange,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter, type ReportedEvent } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";

type RangeEvent = ReportedEvent & { readonly changedEnd?: string | null };

/** Every handler of a range input, reporting to the log under `component`, the end each event is about after its source. */
export function useLoggedRangeHandlers(component: string) {
  const reporter = useEventReporter(component);
  const report = (name: string) => (event: RangeEvent) => {
    const { changedEnd, source } = event;
    reporter(name)(
      changedEnd === undefined || source === undefined
        ? event
        : { ...event, source: `${source}, end: ${changedEnd ?? "none"}` },
    );
  };
  return {
    onFocus: report("onFocus"),
    onBeforeInput: report("onBeforeInput"),
    onInput: report("onInput"),
    onBeforeChange: report("onBeforeChange"),
    onChange: report("onChange"),
    onValidate: report("onValidate"),
    onBeforeCommit: report("onBeforeCommit"),
    onCommit: report("onCommit"),
    onBlur: report("onBlur"),
    onClear: (event: Omit<ReportedEvent, "value" | "text">) => {
      reporter("onClear")({ ...event, value: null, text: "" });
    },
    onOpenChange: (change: PopupOpenChange) => {
      reporter("onOpenChange")({ value: change.open, source: change.reason });
    },
  };
}

function LoggedDateRangeInput({
  component,
  ...props
}: DateRangeInputProps & { readonly component: string }) {
  return <DateRangeInput {...useLoggedRangeHandlers(component)} {...props} />;
}

function LoggedDateTimeRangeInput({
  component,
  ...props
}: DateTimeRangeInputProps & { readonly component: string }) {
  return (
    <DateTimeRangeInput {...useLoggedRangeHandlers(component)} {...props} />
  );
}

function LoggedInstantRangeInput({
  component,
  ...props
}: DateTimeRangeInputProps<"instant"> & { readonly component: string }) {
  return (
    <DateTimeRangeInput {...useLoggedRangeHandlers(component)} {...props} />
  );
}

export const SEVERITIES: readonly {
  readonly label: string;
  readonly message: FieldMessageInput;
}[] = [
  { label: "Stay error border", message: "The hotel is full those nights" },
  {
    label: "Stay warning border",
    message: { text: "Longer than usual", severity: "warning" },
  },
  {
    label: "Stay info border",
    message: { text: "Copied from the booking", severity: "info" },
  },
  {
    label: "Stay success border",
    message: { text: "Confirmed by the hotel", severity: "success" },
  },
];

const weekend = (date: PlainDate) =>
  [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());

/** 23:59 on the day before an end at midnight; any other end as it is. */
function inclusiveEnd(end: PlainDateTime): PlainDateTime {
  if (!end.endsWith("T00:00")) {
    return end;
  }
  const day = new Date(`${end.slice(0, 10)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return `${day.toISOString().slice(0, 10) as PlainDate}T23:59`;
}

/**
 * `DateRangeInput` in every state: both ends typed in the page's locale
 * (right to left with the page's direction), picked on the range calendar
 * popup, open ends, reversed entry swapped or refused, limits and span
 * limits with the span shown, an inclusive stored end, presets, a rule
 * held as the value and a rule turned into fixed days, every severity's
 * border and the modes. Every input reports to the log, the end each
 * event is about after its source.
 */
export function DateRangeInputDemo() {
  return (
    <DemoSection
      title="DateRangeInput"
      description="Two dates under one label, typed segment by segment or picked on a range calendar (the button, F4 or Alt+Down). Stored half-open: the end shown is the last day, the end stored the day after. Either end may stay empty. Tab moves from the start to the end; the range commits once when focus leaves it, on Enter or on a pick."
    >
      <div className="flex flex-col gap-8">
        <DemoGroup title="Entry">
          <DemoField label="Stay" description="Open ends allowed">
            <LoggedDateRangeInput
              component="DateRangeInput: Stay"
              clearable
              showSpan
            />
          </DemoField>
          <DemoField label="Booked stay" description="2 to 6 November">
            <LoggedDateRangeInput
              component="DateRangeInput: Booked"
              defaultValue={{ start: "2026-11-02", end: "2026-11-07" }}
              showSpan
            />
          </DemoField>
          <DemoField
            label="Leave"
            description='bounds="[]": the last day is stored'
          >
            <LoggedDateRangeInput
              component="DateRangeInput: Leave"
              bounds="[]"
            />
          </DemoField>
          <DemoField label="Typed only" description="No calendar button">
            <LoggedDateRangeInput
              component="DateRangeInput: Typed only"
              picker={false}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Reversed entry">
          <DemoField
            label="Swapped stay"
            description='reversed="swap", the default'
          >
            <LoggedDateRangeInput component="DateRangeInput: Swapped" />
          </DemoField>
          <DemoField label="Refused stay" description='reversed="error"'>
            <LoggedDateRangeInput
              component="DateRangeInput: Refused"
              reversed="error"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Presets and rules">
          <DemoField
            label="Report period"
            description="Presets beside the calendar"
          >
            <LoggedDateRangeInput
              component="DateRangeInput: Report period"
              presets={commonDatePresets}
              clearable
              showSpan
            />
          </DemoField>
          <DemoField
            label="Recent activity"
            description="Holds the rule: the 7 days to today, whatever today is"
          >
            <LoggedDateRangeInput
              component="DateRangeInput: Recent activity"
              presets={commonDatePresets}
              defaultValue={{
                kind: "relative",
                rule: {
                  kind: "last",
                  unit: "day",
                  count: 7,
                  includeToday: true,
                },
              }}
              showSpan
            />
          </DemoField>
          <DemoField
            label="Fixed period"
            description="onBeforeChange stores a chosen rule as its days"
          >
            <LoggedDateRangeInput
              component="DateRangeInput: Fixed period"
              presets={commonDatePresets}
              onBeforeChange={(event) => {
                if (event.rule !== null && event.resolved !== null) {
                  event.setValue(event.resolved);
                }
              }}
            />
          </DemoField>
          <DemoField
            label="Typed period"
            description="No calendar: presets from their own button"
          >
            <LoggedDateRangeInput
              component="DateRangeInput: Typed period"
              picker={false}
              presets={commonDatePresets}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Limits and span">
          <DemoField
            label="Working days"
            description="Weekdays in 2026; 2 to 14 days, shown"
          >
            <LoggedDateRangeInput
              component="DateRangeInput: Working days"
              min="2026-01-01"
              max="2026-12-31"
              isDateDisabled={weekend}
              minSpan={{ days: 2 }}
              maxSpan={{ weeks: 2 }}
              showSpan
            />
          </DemoField>
          <DemoField label="Required stay" required>
            <LoggedDateRangeInput component="DateRangeInput: Required" />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Severity borders">
          {SEVERITIES.map(({ label, message }) => (
            <DemoField key={label} label={label} message={message}>
              <LoggedDateRangeInput
                component={`DateRangeInput: ${label}`}
                defaultValue={{ start: "2026-11-02", end: "2026-11-07" }}
              />
            </DemoField>
          ))}
        </DemoGroup>
        <DemoGroup title="Modes">
          <DemoField label="Stay shown as text" mode="display">
            <LoggedDateRangeInput
              component="DateRangeInput: Shown as text"
              defaultValue={{ start: "2026-11-02", end: "2026-11-07" }}
            />
          </DemoField>
          <DemoField label="Open end, shown as text" mode="display">
            <LoggedDateRangeInput
              component="DateRangeInput: From"
              defaultValue={{ start: "2026-11-02", end: null }}
            />
          </DemoField>
          <DemoField label="Empty stay, shown as text" mode="display">
            <LoggedDateRangeInput component="DateRangeInput: Empty" />
          </DemoField>
          <DemoField label="Locked stay" readOnly>
            <LoggedDateRangeInput
              component="DateRangeInput: Locked"
              defaultValue={{ start: "2026-11-02", end: "2026-11-07" }}
            />
          </DemoField>
          <DemoField label="Switched-off stay" disabled>
            <LoggedDateRangeInput
              component="DateRangeInput: Switched off"
              defaultValue={{ start: "2026-11-02", end: "2026-11-07" }}
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}

/**
 * `DateTimeRangeInput` in every state: wall clocks and moments in a zone,
 * default times for picked days, an inclusive end rewritten in
 * `onBeforeChange`, span limits, presets and a rule held as the value, the spans of the days Berlin's clocks
 * change, every severity's border and the modes.
 */
export function DateTimeRangeInputDemo() {
  return (
    <DemoSection
      title="DateTimeRangeInput"
      description="Two dates with times under one label. Days picked on the calendar take the default times: the first day's start and the day after the last's end, midnight to midnight unless set. The end shown is the end stored. Spans are measured in the range's zone, so the days the clocks change span 23 and 25 hours."
    >
      <div className="flex flex-col gap-8">
        <DemoGroup title="Wall clocks">
          <DemoField label="Shift" description="Local time; span shown">
            <LoggedDateTimeRangeInput
              component="DateTimeRangeInput: Shift"
              clearable
              showSpan
            />
          </DemoField>
          <DemoField
            label="Working hours"
            description="Picked days run 09:00 to 17:00"
          >
            <LoggedDateTimeRangeInput
              component="DateTimeRangeInput: Working hours"
              defaultTimes={{ start: "09:00", end: "17:00" }}
              showSpan
            />
          </DemoField>
          <DemoField
            label="Inclusive leave"
            description="onBeforeChange stores an end at midnight as 23:59 the day before"
          >
            <LoggedDateTimeRangeInput
              component="DateTimeRangeInput: Inclusive"
              onBeforeChange={(event) => {
                const { value } = event;
                if (value !== null && "end" in value && value.end !== null) {
                  event.setValue({
                    start: value.start,
                    end: inclusiveEnd(value.end),
                  });
                }
              }}
            />
          </DemoField>
          <DemoField
            label="Short booking"
            description="15-minute steps; 1 to 8 hours"
          >
            <LoggedDateTimeRangeInput
              component="DateTimeRangeInput: Short booking"
              minuteStep={15}
              minSpan={{ hours: 1 }}
              maxSpan={{ hours: 8 }}
              showSpan
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Presets and rules">
          <DemoField
            label="Log window"
            description="Presets beside the calendar; days start at midnight"
          >
            <LoggedDateTimeRangeInput
              component="DateTimeRangeInput: Log window"
              presets={commonDatePresets}
              showSpan
            />
          </DemoField>
          <DemoField
            label="This week in Berlin"
            description="Holds the rule, as moments in Berlin"
          >
            <LoggedInstantRangeInput
              component="DateTimeRangeInput: This week"
              valueType="instant"
              timeZone="Europe/Berlin"
              presets={commonDatePresets}
              defaultValue={{
                kind: "relative",
                rule: { kind: "period", unit: "week", offset: 0 },
              }}
              showSpan
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Moments in a zone">
          <DemoField
            label="Clocks forward"
            description="29 March in Berlin: 23 hours"
          >
            <LoggedInstantRangeInput
              component="DateTimeRangeInput: Clocks forward"
              valueType="instant"
              timeZone="Europe/Berlin"
              defaultValue={{
                start: "2026-03-28T23:00:00.000Z",
                end: "2026-03-29T22:00:00.000Z",
              }}
              showSpan
            />
          </DemoField>
          <DemoField
            label="Clocks back"
            description="25 October in Berlin: 25 hours"
          >
            <LoggedInstantRangeInput
              component="DateTimeRangeInput: Clocks back"
              valueType="instant"
              timeZone="Europe/Berlin"
              defaultValue={{
                start: "2026-10-24T22:00:00.000Z",
                end: "2026-10-25T23:00:00.000Z",
              }}
              showSpan
            />
          </DemoField>
          <DemoField label="Outage" description="Tokyo time" required>
            <LoggedInstantRangeInput
              component="DateTimeRangeInput: Outage"
              valueType="instant"
              timeZone="Asia/Tokyo"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Severity borders">
          {SEVERITIES.map(({ label, message }) => (
            <DemoField key={label} label={label} message={message}>
              <LoggedDateTimeRangeInput
                component={`DateTimeRangeInput: ${label}`}
                defaultValue={{
                  start: "2026-11-02T09:00",
                  end: "2026-11-02T17:00",
                }}
              />
            </DemoField>
          ))}
        </DemoGroup>
        <DemoGroup title="Modes">
          <DemoField label="Shift shown as text" mode="display">
            <LoggedDateTimeRangeInput
              component="DateTimeRangeInput: Shown as text"
              defaultValue={{
                start: "2026-11-02T09:00",
                end: "2026-11-02T17:00",
              }}
            />
          </DemoField>
          <DemoField label="Locked shift" readOnly>
            <LoggedDateTimeRangeInput
              component="DateTimeRangeInput: Locked"
              defaultValue={{
                start: "2026-11-02T09:00",
                end: "2026-11-02T17:00",
              }}
            />
          </DemoField>
          <DemoField label="Switched-off shift" disabled>
            <LoggedDateTimeRangeInput
              component="DateTimeRangeInput: Switched off"
              defaultValue={{
                start: "2026-11-02T09:00",
                end: "2026-11-02T17:00",
              }}
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
