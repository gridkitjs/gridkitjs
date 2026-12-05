import { useState } from "react";
import {
  DateInput,
  DateTimeInput,
  TimeInput,
  type FieldMessageInput,
  type Instant,
  type PlainDate,
  type PopupOpenChange,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter, type ReportedEvent } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";
import { Toggle } from "./TextInputDemo";

/** Every handler of a forms input, reporting to the log under `component`. */
function useLoggedHandlers(component: string) {
  const reporter = useEventReporter(component);
  return {
    onFocus: reporter("onFocus"),
    onBeforeInput: reporter("onBeforeInput"),
    onInput: reporter("onInput"),
    onBeforeChange: reporter("onBeforeChange"),
    onChange: reporter("onChange"),
    onValidate: reporter("onValidate"),
    onBeforeCommit: reporter("onBeforeCommit"),
    onCommit: reporter("onCommit"),
    onBlur: reporter("onBlur"),
    onClear: (event: Omit<ReportedEvent, "value" | "text">) => {
      reporter("onClear")({ ...event, value: null, text: "" });
    },
  };
}

function LoggedDateInput({
  component,
  ...props
}: Parameters<typeof DateInput>[0] & { readonly component: string }) {
  const reporter = useEventReporter(component);
  return (
    <DateInput
      {...useLoggedHandlers(component)}
      onOpenChange={(change) => {
        reporter("onOpenChange")({ value: change.open, source: change.reason });
      }}
      {...props}
    />
  );
}

/** An `onOpenChange` that reports to the log under `component`. */
function useLoggedOpenChange(component: string) {
  const reporter = useEventReporter(component);
  return (change: PopupOpenChange) => {
    reporter("onOpenChange")({ value: change.open, source: change.reason });
  };
}

function LoggedTimeInput({
  component,
  ...props
}: Parameters<typeof TimeInput>[0] & { readonly component: string }) {
  return (
    <TimeInput
      {...useLoggedHandlers(component)}
      onOpenChange={useLoggedOpenChange(component)}
      {...props}
    />
  );
}

function LoggedDateTimeInput({
  component,
  ...props
}: Parameters<typeof DateTimeInput>[0] & { readonly component: string }) {
  return (
    <DateTimeInput
      {...useLoggedHandlers(component)}
      onOpenChange={useLoggedOpenChange(component)}
      {...props}
    />
  );
}

function LoggedInstantInput({
  component,
  ...props
}: Parameters<typeof DateTimeInput<"instant">>[0] & {
  readonly component: string;
}) {
  return (
    <DateTimeInput
      {...useLoggedHandlers(component)}
      onOpenChange={useLoggedOpenChange(component)}
      {...props}
    />
  );
}

const SEVERITIES: readonly {
  readonly label: string;
  readonly message: FieldMessageInput;
}[] = [
  { label: "Error border", message: "The office is closed that day" },
  {
    label: "Warning border",
    message: { text: "Later than usual", severity: "warning" },
  },
  {
    label: "Info border",
    message: { text: "Copied from the order", severity: "info" },
  },
  {
    label: "Success border",
    message: { text: "Confirmed by the carrier", severity: "success" },
  },
];

const weekend = (date: PlainDate) =>
  [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());

/**
 * `DateInput` in every state: typed in the page's locale (right to left
 * with the page's direction), with and without shortcuts, limits and
 * disabled days, the calendar popup with week numbers and without a
 * calendar, every severity's border, the modes and a floating label.
 */
export function DateInputDemo() {
  const [shortcuts, setShortcuts] = useState(true);
  return (
    <DemoSection
      title="DateInput"
      description="Typed segment by segment in the page's locale: typing moves on by itself, arrows move and step, separators are optional. A letter or a sign opens a box for shortcuts: t, +3, -1w, +2m, s, e. A pasted date in any common form is read whole. The calendar button, F4 or Alt+Down opens a calendar to choose the day from."
    >
      <div className="flex flex-col gap-8">
        <Toggle label="Shortcuts" checked={shortcuts} onChange={setShortcuts} />
        <DemoGroup title="Dates">
          <DemoField label="Due date" description="Try t, +3 or -1w">
            <LoggedDateInput
              component="DateInput: Due date"
              shortcuts={shortcuts}
              clearable
              name="due"
            />
          </DemoField>
          <DemoField
            label="Delivery"
            description="March 2026 only, no weekends"
          >
            <LoggedDateInput
              component="DateInput: Delivery"
              shortcuts={shortcuts}
              min="2026-03-01"
              max="2026-03-31"
              isDateDisabled={weekend}
            />
          </DemoField>
          <DemoField
            label="Birthday"
            description="A two-digit year before this year's"
            required
          >
            <LoggedDateInput
              component="DateInput: Birthday"
              shortcuts={shortcuts}
              max="2026-12-31"
            />
          </DemoField>
          <DemoField label="Latin digits" description='numberingSystem="latn"'>
            <LoggedDateInput
              component="DateInput: Latin digits"
              shortcuts={shortcuts}
              numberingSystem="latn"
              defaultValue="2026-03-14"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Calendar popup">
          <DemoField
            label="Week numbers"
            description="Weeks from Monday, numbered; F4 or Alt+↓ opens it"
          >
            <LoggedDateInput
              component="DateInput: Week numbers"
              firstDayOfWeek={1}
              weekNumbers
              defaultValue="2026-03-14"
            />
          </DemoField>
          <DemoField label="No calendar" description="calendar={false}">
            <LoggedDateInput
              component="DateInput: No calendar"
              calendar={false}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Severity borders">
          {SEVERITIES.map(({ label, message }) => (
            <DemoField key={label} label={label} message={message}>
              <LoggedDateInput
                component={`DateInput: ${label}`}
                defaultValue="2026-03-14"
              />
            </DemoField>
          ))}
        </DemoGroup>
        <DemoGroup title="Modes">
          <DemoField label="Shown as text" mode="display">
            <LoggedDateInput
              component="DateInput: Shown as text"
              defaultValue="2026-03-14"
              displayFormat={{ dateStyle: "full" }}
            />
          </DemoField>
          <DemoField label="Locked" readOnly>
            <LoggedDateInput
              component="DateInput: Locked"
              defaultValue="2026-03-14"
            />
          </DemoField>
          <DemoField label="Switched off" disabled>
            <LoggedDateInput
              component="DateInput: Switched off"
              defaultValue="2026-03-14"
            />
          </DemoField>
          <DemoField
            label="Floating label"
            description="The segments show once the label rises"
            labelPosition="floating"
          >
            <LoggedDateInput component="DateInput: Floating label" />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}

/** `TimeInput` in every state: the locale's hour cycle and both overrides, seconds, a minute step, limits, without the clock, the modes. */
export function TimeInputDemo() {
  return (
    <DemoSection
      title="TimeInput"
      description="A time of day in the page's locale's hour cycle, or the one hourCycle sets. a and p set the day period; arrows step the minutes by minuteStep. The clock button, F4 or Alt+Down opens columns to choose the time with the mouse alone."
    >
      <div className="flex flex-col gap-8">
        <DemoGroup title="Times">
          <DemoField label="Start" description="The locale's hour cycle">
            <LoggedTimeInput component="TimeInput: Start" clearable />
          </DemoField>
          <DemoField label="12-hour clock" description='hourCycle="h12"'>
            <LoggedTimeInput
              component="TimeInput: 12-hour clock"
              hourCycle="h12"
            />
          </DemoField>
          <DemoField label="24-hour clock" description='hourCycle="h23"'>
            <LoggedTimeInput
              component="TimeInput: 24-hour clock"
              hourCycle="h23"
            />
          </DemoField>
          <DemoField
            label="Office hours"
            description="09:00 to 17:00, arrows by 15 minutes"
          >
            <LoggedTimeInput
              component="TimeInput: Office hours"
              min="09:00"
              max="17:00"
              minuteStep={15}
            />
          </DemoField>
          <DemoField label="Lap time" description='precision="second"'>
            <LoggedTimeInput
              component="TimeInput: Lap time"
              precision="second"
              defaultValue="00:04:37"
            />
          </DemoField>
          <DemoField label="No clock" description="picker={false}">
            <LoggedTimeInput component="TimeInput: No clock" picker={false} />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Severity borders">
          {SEVERITIES.map(({ label, message }) => (
            <DemoField key={label} label={label} message={message}>
              <LoggedTimeInput
                component={`TimeInput: ${label}`}
                defaultValue="15:05"
              />
            </DemoField>
          ))}
        </DemoGroup>
        <DemoGroup title="Modes">
          <DemoField label="Shown as text" mode="display">
            <LoggedTimeInput
              component="TimeInput: Shown as text"
              defaultValue="15:05"
            />
          </DemoField>
          <DemoField label="Locked" readOnly>
            <LoggedTimeInput
              component="TimeInput: Locked"
              defaultValue="15:05"
            />
          </DemoField>
          <DemoField label="Switched off" disabled>
            <LoggedTimeInput
              component="TimeInput: Switched off"
              defaultValue="15:05"
            />
          </DemoField>
          <DemoField label="Floating label" labelPosition="floating">
            <LoggedTimeInput component="TimeInput: Floating label" />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}

const ZONES = ["Europe/Berlin", "America/Los_Angeles", "Asia/Kolkata", "UTC"];

/**
 * `DateTimeInput` in every state: a wall clock with a default time, a
 * shortcut that keeps the time, limits, the popup with week numbers and
 * seconds, a field without one, one instant shown in two zones
 * (the second picked here), the skipped hour of Berlin's spring change,
 * every severity's border and the modes.
 */
export function DateTimeInputDemo() {
  const [meeting, setMeeting] = useState<Instant | null>(
    "2026-03-14T14:05:00.000Z",
  );
  const [zone, setZone] = useState("America/Los_Angeles");
  return (
    <DemoSection
      title="DateTimeInput"
      description="A date and a time as one field: a wall clock (PlainDateTime), or an instant typed in its time zone. A shortcut sets the date and keeps the time typed. An hour the zone skips reads as the hour after, with an info message. The calendar button opens a calendar with time columns beside it."
    >
      <div className="flex flex-col gap-8">
        <DemoGroup title="Wall clocks">
          <DemoField
            label="Appointment"
            description="Without a time, 09:00; try t after typing a time"
          >
            <LoggedDateTimeInput
              component="DateTimeInput: Appointment"
              defaultTime="09:00"
              minuteStep={15}
              clearable
            />
          </DemoField>
          <DemoField
            label="Within March"
            description="2026-03-01 08:00 to 2026-03-31 18:00"
          >
            <LoggedDateTimeInput
              component="DateTimeInput: Within March"
              min="2026-03-01T08:00"
              max="2026-03-31T18:00"
            />
          </DemoField>
          <DemoField
            label="Week numbers"
            description="Weeks from Monday in the popup, seconds in the columns"
          >
            <LoggedDateTimeInput
              component="DateTimeInput: Week numbers"
              firstDayOfWeek={1}
              weekNumbers
              precision="second"
            />
          </DemoField>
          <DemoField label="No calendar" description="calendar={false}">
            <LoggedDateTimeInput
              component="DateTimeInput: No calendar"
              calendar={false}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="One instant in two zones">
          <DemoField label="Meeting in Berlin" description="Europe/Berlin">
            <LoggedInstantInput
              component="DateTimeInput: Meeting in Berlin"
              valueType="instant"
              timeZone="Europe/Berlin"
              value={meeting}
              onChange={(event) => {
                setMeeting(event.value);
              }}
            />
          </DemoField>
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm">
              Second zone
              <select
                value={zone}
                onChange={(event) => {
                  setZone(event.target.value);
                }}
              >
                {ZONES.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <DemoField label="The same meeting" description={zone}>
              <LoggedInstantInput
                component="DateTimeInput: The same meeting"
                valueType="instant"
                timeZone={zone}
                value={meeting}
                onChange={(event) => {
                  setMeeting(event.value);
                }}
                displayFormat={{
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  timeZoneName: "short",
                }}
              />
            </DemoField>
          </div>
          <DemoField
            label="Spring change"
            description="Type 29 March 2026, 02:30: the hour Berlin skips"
          >
            <LoggedInstantInput
              component="DateTimeInput: Spring change"
              valueType="instant"
              timeZone="Europe/Berlin"
            />
          </DemoField>
          <DemoField
            label="Refused"
            description='disambiguation="reject" refuses the skipped hour'
          >
            <LoggedInstantInput
              component="DateTimeInput: Refused"
              valueType="instant"
              timeZone="Europe/Berlin"
              disambiguation="reject"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Severity borders">
          {SEVERITIES.map(({ label, message }) => (
            <DemoField key={label} label={label} message={message}>
              <LoggedDateTimeInput
                component={`DateTimeInput: ${label}`}
                defaultValue="2026-03-14T15:05"
              />
            </DemoField>
          ))}
        </DemoGroup>
        <DemoGroup title="Modes">
          <DemoField label="Shown as text" mode="display">
            <LoggedDateTimeInput
              component="DateTimeInput: Shown as text"
              defaultValue="2026-03-14T15:05"
            />
          </DemoField>
          <DemoField label="Locked" readOnly>
            <LoggedDateTimeInput
              component="DateTimeInput: Locked"
              defaultValue="2026-03-14T15:05"
            />
          </DemoField>
          <DemoField label="Switched off" disabled>
            <LoggedDateTimeInput
              component="DateTimeInput: Switched off"
              defaultValue="2026-03-14T15:05"
            />
          </DemoField>
          <DemoField label="Floating label" labelPosition="floating">
            <LoggedDateTimeInput component="DateTimeInput: Floating label" />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
