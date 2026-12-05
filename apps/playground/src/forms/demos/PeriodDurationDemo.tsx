import { useState } from "react";
import {
  DurationInput,
  PeriodInput,
  type DurationInputProps,
  type FieldMessageInput,
  type NumberStepEvent,
  type PeriodDetails,
  type PeriodGranularity,
  type PeriodInputProps,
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

function LoggedPeriodInput<G extends PeriodGranularity = "month">({
  component,
  onChange,
  ...props
}: PeriodInputProps<G> & { readonly component: string }) {
  const handlers = useLoggedHandlers(component);
  const reporter = useEventReporter(component);
  return (
    <PeriodInput<G>
      {...handlers}
      onOpenChange={(change) => {
        reporter("onOpenChange")({ value: change.open, source: change.reason });
      }}
      {...props}
      onChange={(event) => {
        handlers.onChange(event);
        onChange?.(event);
      }}
    />
  );
}

function LoggedDurationInput({
  component,
  ...props
}: DurationInputProps & { readonly component: string }) {
  const reporter = useEventReporter(component);
  return (
    <DurationInput
      {...useLoggedHandlers(component)}
      // The log has no columns for a step's own fields, so its text says them.
      onStep={(event: NumberStepEvent<number>) => {
        reporter("onStep")({
          ...event,
          text: `${event.direction} ${event.size} by ${event.via}`,
          source: "step",
        });
      }}
      {...props}
    />
  );
}

const SEVERITIES: readonly {
  readonly label: string;
  readonly message: FieldMessageInput;
}[] = [
  { label: "Error border", message: "That period is closed" },
  {
    label: "Warning border",
    message: { text: "Still open for adjustments", severity: "warning" },
  },
  {
    label: "Info border",
    message: { text: "Copied from the last report", severity: "info" },
  },
  {
    label: "Success border",
    message: { text: "Signed off", severity: "success" },
  },
];

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

/** The days a period covers, as its last event reported them. */
function rangeText(details: PeriodDetails | null): string {
  const range = details?.range;
  return range === undefined || range === null
    ? "none"
    : `[${range.start ?? "…"}, ${range.end ?? "…"})`;
}

/**
 * `PeriodInput` in every state: each granularity, a fiscal year whose
 * start month and naming are picked here with the days the period covers
 * read back from its events, shortcuts, limits, the picker popup and a
 * field without one, every severity's border
 * and the modes.
 */
export function PeriodInputDemo() {
  const [shortcuts, setShortcuts] = useState(true);
  const [fiscalStart, setFiscalStart] = useState(4);
  const [namedByStart, setNamedByStart] = useState(false);
  const [budget, setBudget] = useState<PeriodDetails | null>(null);
  const fiscal = {
    fiscalYearStart: fiscalStart,
    fiscalYearNamedBy: namedByStart ? ("start" as const) : ("end" as const),
  };
  return (
    <DemoSection
      title="PeriodInput"
      description="A month, quarter, year or fiscal period typed in segments. t is this period, +1 and -1 the next and previous; a pasted Nov 2026, Q3/26 or FY26 P4 is read whole. The calendar button, F4 or Alt+Down opens a grid of the year's periods. Every event carries the days the period covers, half-open."
    >
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center gap-6">
          <Toggle
            label="Shortcuts"
            checked={shortcuts}
            onChange={setShortcuts}
          />
          <label className="flex items-center gap-2 text-sm">
            Fiscal year starts in
            <select
              value={fiscalStart}
              onChange={(event) => {
                setFiscalStart(Number(event.target.value));
              }}
            >
              {MONTHS.map((month) => (
                <option key={month} value={month}>
                  {month}
                </option>
              ))}
            </select>
          </label>
          <Toggle
            label="Named by the year it starts in"
            checked={namedByStart}
            onChange={setNamedByStart}
          />
        </div>
        <DemoGroup title="Calendar periods">
          <DemoField label="Reporting month" description="Try t or Nov 2026">
            <LoggedPeriodInput
              component="PeriodInput: Reporting month"
              shortcuts={shortcuts}
              clearable
              name="month"
            />
          </DemoField>
          <DemoField label="Quarter" description="Try +1 or 3Q2026">
            <LoggedPeriodInput
              component="PeriodInput: Quarter"
              granularity="quarter"
              shortcuts={shortcuts}
            />
          </DemoField>
          <DemoField label="Year" description="Two digits pivot: 26 is 2026">
            <LoggedPeriodInput
              component="PeriodInput: Year"
              granularity="year"
              shortcuts={shortcuts}
            />
          </DemoField>
          <DemoField
            label="Within 2026"
            description="2026-Q2 to 2026-Q3; steps stop there"
          >
            <LoggedPeriodInput
              component="PeriodInput: Within 2026"
              granularity="quarter"
              min="2026-Q2"
              max="2026-Q3"
              shortcuts={shortcuts}
            />
          </DemoField>
          <DemoField label="No picker" description="picker={false}">
            <LoggedPeriodInput
              component="PeriodInput: No picker"
              picker={false}
              shortcuts={shortcuts}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Fiscal periods">
          <DemoField
            label="Budget period"
            description={`Days covered by the last change: ${rangeText(budget)}`}
          >
            <LoggedPeriodInput
              component="PeriodInput: Budget period"
              granularity="fiscalMonth"
              shortcuts={shortcuts}
              defaultValue="FY2026-P04"
              onChange={(event) => {
                setBudget(event);
              }}
              {...fiscal}
            />
          </DemoField>
          <DemoField label="Fiscal quarter">
            <LoggedPeriodInput
              component="PeriodInput: Fiscal quarter"
              granularity="fiscalQuarter"
              shortcuts={shortcuts}
              {...fiscal}
            />
          </DemoField>
          <DemoField label="Fiscal year">
            <LoggedPeriodInput
              component="PeriodInput: Fiscal year"
              granularity="fiscalYear"
              shortcuts={shortcuts}
              {...fiscal}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Severity borders">
          {SEVERITIES.map(({ label, message }) => (
            <DemoField key={label} label={label} message={message}>
              <LoggedPeriodInput
                component={`PeriodInput: ${label}`}
                granularity="quarter"
                defaultValue="2026-Q3"
              />
            </DemoField>
          ))}
        </DemoGroup>
        <DemoGroup title="Modes">
          <DemoField label="Shown as text" mode="display">
            <LoggedPeriodInput
              component="PeriodInput: Shown as text"
              defaultValue="2026-11"
            />
          </DemoField>
          <DemoField label="Locked" readOnly>
            <LoggedPeriodInput
              component="PeriodInput: Locked"
              granularity="fiscalMonth"
              defaultValue="FY2026-P04"
            />
          </DemoField>
          <DemoField label="Switched off" disabled>
            <LoggedPeriodInput
              component="PeriodInput: Switched off"
              granularity="quarter"
              defaultValue="2026-Q3"
            />
          </DemoField>
          <DemoField label="Floating label" labelPosition="floating">
            <LoggedPeriodInput component="PeriodInput: Floating label" />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}

const DURATION_SEVERITIES: readonly {
  readonly label: string;
  readonly message: FieldMessageInput;
}[] = [
  { label: "Error border", message: "Over the day's hours" },
  {
    label: "Warning border",
    message: { text: "Longer than the estimate", severity: "warning" },
  },
  {
    label: "Info border",
    message: { text: "Copied from the timer", severity: "info" },
  },
  {
    label: "Success border",
    message: { text: "Approved", severity: "success" },
  },
];

/**
 * `DurationInput` in every state: the three notations, a bare number as
 * hours or minutes, working days, negatives, limits with steps, seconds,
 * every severity's border and the modes.
 */
export function DurationInputDemo() {
  return (
    <DemoSection
      title="DurationInput"
      description="An amount of time typed as 1h 30m, 1h30, 90m, 1:30 or 1.5 (hours), written back in its notation on Enter or leaving. Arrows step by 15 minutes, PageUp and PageDown by an hour."
    >
      <div className="flex flex-col gap-8">
        <DemoGroup title="Notations">
          <DemoField label="Time spent" description="Units: 1h 30m">
            <LoggedDurationInput
              component="DurationInput: Time spent"
              clearable
              name="spent"
            />
          </DemoField>
          <DemoField label="Clock" description='notation="clock": 1:30'>
            <LoggedDurationInput
              component="DurationInput: Clock"
              notation="clock"
              defaultValue={90}
            />
          </DemoField>
          <DemoField
            label="Decimal hours"
            description='notation="decimal", valueUnit="hour"'
          >
            <LoggedDurationInput
              component="DurationInput: Decimal hours"
              notation="decimal"
              valueUnit="hour"
              step={0.5}
              defaultValue={1.5}
            />
          </DemoField>
          <DemoField label="Lap" description='precision="second": 1:30:15'>
            <LoggedDurationInput
              component="DurationInput: Lap"
              precision="second"
              valueUnit="second"
              notation="clock"
              step={15}
              largeStep={60}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Reading">
          <DemoField
            label="Minutes"
            description='inputUnit="minute": 45 is 45 minutes'
          >
            <LoggedDurationInput
              component="DurationInput: Minutes"
              inputUnit="minute"
            />
          </DemoField>
          <DemoField label="Estimate" description="hoursPerDay={8}: 2d is 16h">
            <LoggedDurationInput
              component="DurationInput: Estimate"
              hoursPerDay={8}
            />
          </DemoField>
          <DemoField label="Adjustment" description="allowNegative: -30m">
            <LoggedDurationInput
              component="DurationInput: Adjustment"
              allowNegative
            />
          </DemoField>
          <DemoField
            label="Shift length"
            description="15 minutes to 12 hours; Home and End go there"
          >
            <LoggedDurationInput
              component="DurationInput: Shift length"
              min={15}
              max={720}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Severity borders">
          {DURATION_SEVERITIES.map(({ label, message }) => (
            <DemoField key={label} label={label} message={message}>
              <LoggedDurationInput
                component={`DurationInput: ${label}`}
                defaultValue={90}
              />
            </DemoField>
          ))}
        </DemoGroup>
        <DemoGroup title="Modes">
          <DemoField label="Shown as text" mode="display">
            <LoggedDurationInput
              component="DurationInput: Shown as text"
              defaultValue={135}
            />
          </DemoField>
          <DemoField label="Locked" readOnly>
            <LoggedDurationInput
              component="DurationInput: Locked"
              defaultValue={90}
            />
          </DemoField>
          <DemoField label="Switched off" disabled>
            <LoggedDurationInput
              component="DurationInput: Switched off"
              defaultValue={90}
            />
          </DemoField>
          <DemoField label="Floating label" labelPosition="floating">
            <LoggedDurationInput component="DurationInput: Floating label" />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
