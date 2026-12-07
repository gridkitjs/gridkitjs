import {
  TimeRangeInput,
  type DatePreset,
  type TimeRange,
  type TimeRangeInputProps,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { DemoField, DemoGroup } from "./DemoField";
import { SEVERITIES, useLoggedRangeHandlers } from "./DateRangeInputDemo";

function LoggedTimeRangeInput({
  component,
  ...props
}: TimeRangeInputProps & { readonly component: string }) {
  return <TimeRangeInput {...useLoggedRangeHandlers(component)} {...props} />;
}

const SHIFTS: readonly DatePreset<TimeRange>[] = [
  {
    id: "early",
    label: "Early shift",
    value: { start: "06:00", end: "14:00", overnight: false },
  },
  {
    id: "late",
    label: "Late shift",
    value: { start: "14:00", end: "22:00", overnight: false },
  },
  {
    id: "night",
    label: "Night shift",
    value: { start: "22:00", end: "06:00", overnight: true },
  },
];

const BUSINESS_HOURS: TimeRange = {
  start: "09:00",
  end: "17:00",
  overnight: false,
};

/**
 * `TimeRangeInput` in every state: ends typed in the page's locale, a
 * range over midnight with its "+1", reversed entry swapped or refused, a
 * window of the day and minute steps, both hour cycles, shifts as
 * presets, every severity's border and the modes. Every input reports to
 * the log, the end each event is about after its source.
 */
export function TimeRangeInputDemo() {
  return (
    <DemoSection
      title="TimeRangeInput"
      description="Two times of day under one label, typed segment by segment. With overnight, an end before its start is on the next day and shows +1. Tab moves from the start to the end; the range commits once when focus leaves it or on Enter. Presets open from their own button (F4 or Alt+Down)."
    >
      <div className="flex flex-col gap-8">
        <DemoGroup title="Entry">
          <DemoField label="Opening hours" description="Span shown">
            <LoggedTimeRangeInput
              component="TimeRangeInput: Opening hours"
              clearable
              showSpan
            />
          </DemoField>
          <DemoField
            label="Night watch"
            description="overnight: 22:00 to 06:00 the next day"
          >
            <LoggedTimeRangeInput
              component="TimeRangeInput: Night watch"
              overnight
              defaultValue={{ start: "22:00", end: "06:00", overnight: true }}
              showSpan
            />
          </DemoField>
          <DemoField label="Swapped hours" description='reversed="swap"'>
            <LoggedTimeRangeInput component="TimeRangeInput: Swapped" />
          </DemoField>
          <DemoField label="Refused hours" description='reversed="error"'>
            <LoggedTimeRangeInput
              component="TimeRangeInput: Refused"
              reversed="error"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Limits and steps">
          <DemoField
            label="Delivery slot"
            description="08:00 to 20:00, 15-minute steps; 1 to 4 hours"
          >
            <LoggedTimeRangeInput
              component="TimeRangeInput: Delivery slot"
              min="08:00"
              max="20:00"
              minuteStep={15}
              minSpan={{ hours: 1 }}
              maxSpan={{ hours: 4 }}
              showSpan
            />
          </DemoField>
          <DemoField label="12-hour clock" description='hourCycle="h12"'>
            <LoggedTimeRangeInput
              component="TimeRangeInput: 12-hour"
              hourCycle="h12"
              defaultValue={BUSINESS_HOURS}
            />
          </DemoField>
          <DemoField label="24-hour clock" description='hourCycle="h23"'>
            <LoggedTimeRangeInput
              component="TimeRangeInput: 24-hour"
              hourCycle="h23"
              defaultValue={BUSINESS_HOURS}
            />
          </DemoField>
          <DemoField label="Required hours" required>
            <LoggedTimeRangeInput component="TimeRangeInput: Required" />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Presets">
          <DemoField label="Shift" description="Early, late and night shifts">
            <LoggedTimeRangeInput
              component="TimeRangeInput: Shift"
              overnight
              presets={SHIFTS}
              clearable
              showSpan
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Severity borders">
          {SEVERITIES.map(({ label, message }) => (
            <DemoField
              key={label}
              label={label.replace("Stay", "Hours")}
              message={message}
            >
              <LoggedTimeRangeInput
                component={`TimeRangeInput: ${label}`}
                defaultValue={BUSINESS_HOURS}
              />
            </DemoField>
          ))}
        </DemoGroup>
        <DemoGroup title="Modes">
          <DemoField label="Hours shown as text" mode="display">
            <LoggedTimeRangeInput
              component="TimeRangeInput: Shown as text"
              overnight
              defaultValue={{ start: "22:00", end: "06:00", overnight: true }}
            />
          </DemoField>
          <DemoField label="Empty hours, shown as text" mode="display">
            <LoggedTimeRangeInput component="TimeRangeInput: Empty" />
          </DemoField>
          <DemoField label="Locked hours" readOnly>
            <LoggedTimeRangeInput
              component="TimeRangeInput: Locked"
              defaultValue={BUSINESS_HOURS}
            />
          </DemoField>
          <DemoField label="Switched-off hours" disabled>
            <LoggedTimeRangeInput
              component="TimeRangeInput: Switched off"
              defaultValue={BUSINESS_HOURS}
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
