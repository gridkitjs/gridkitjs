import {
  Calendar,
  commonDatePresets,
  DateInput,
  DateRangeInput,
  DateTimeInput,
  DateTimeRangeInput,
  DurationInput,
  Field,
  Form,
  FormLayout,
  MessageSummary,
  PeriodInput,
  RangeCalendar,
  TimeInput,
  TimeRangeInput,
  type PlainDate,
  type PopupOpenChange,
} from "@gridkitjs/forms";
import { useEventReporter } from "./eventLog";
import { usePlaygroundSettings } from "./settings";

const COMPONENT = "Date inputs";

const BUTTON_CLASS =
  "rounded border border-gridkit-line px-3 py-1 text-sm hover:border-gridkit-hover-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gridkit-accent";

const weekend = (date: PlainDate) =>
  [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());

/** A submit's form data as an object, for the log. */
function formValues(form: HTMLFormElement): Record<string, string[]> {
  const values: Record<string, string[]> = {};
  for (const [name, value] of new FormData(form).entries()) {
    (values[name] ??= []).push(typeof value === "string" ? value : value.name);
  }
  return values;
}

/**
 * Every date, time, period, duration, calendar and date or time range
 * input, with presets and a rule held as a value, in one `Form` laid out
 * with `FormLayout`, so they can be compared side by side under the page's preset, colour scheme, direction, locale,
 * density, mode, `readOnly` and `disabled`. Each input's events go to the
 * log named with its label, and a submit the form lets through logs its
 * form data.
 */
export function DatesView() {
  const { settings } = usePlaygroundSettings();
  const reporter = useEventReporter(COMPONENT);
  /** The handlers an input reports, each named with its label. */
  const logged = (label: string) => ({
    onFocus: reporter(`onFocus: ${label}`),
    onChange: reporter(`onChange: ${label}`),
    onCommit: reporter(`onCommit: ${label}`),
    onBlur: reporter(`onBlur: ${label}`),
  });
  /** `logged`, with the popup's opening and closing too. */
  const withPopup = (label: string) => ({
    ...logged(label),
    onOpenChange: (change: PopupOpenChange) => {
      reporter(`onOpenChange: ${label}`)({
        value: change.open,
        source: change.reason,
      });
    },
  });

  return (
    <Form
      aria-label="Site visit"
      className="max-w-4xl"
      mode={settings.mode}
      necessityIndicator={settings.necessityIndicator}
      readOnly={settings.readOnly}
      disabled={settings.disabled}
      onSubmit={(event) => {
        event.preventDefault();
        reporter("onSubmit")({
          value: formValues(event.currentTarget),
          nativeEvent: event.nativeEvent,
        });
      }}
    >
      <MessageSummary />
      <FormLayout columns={2}>
        <Field label="Visit date" required>
          <DateInput
            name="visit"
            isDateDisabled={weekend}
            {...withPopup("Visit date")}
          />
        </Field>
        <Field label="Arrival time">
          <TimeInput
            name="arrival"
            minuteStep={15}
            defaultValue="09:00"
            {...withPopup("Arrival time")}
          />
        </Field>
        <Field label="Report due" description="Local time">
          <DateTimeInput name="due" {...withPopup("Report due")} />
        </Field>
        <Field label="Call starts" description="Berlin time">
          <DateTimeInput
            name="call"
            valueType="instant"
            timeZone="Europe/Berlin"
            {...withPopup("Call starts")}
          />
        </Field>
        <Field label="Stay" description="Either end may stay open" span={2}>
          <DateRangeInput
            name="stay"
            showSpan
            maxSpan={{ days: 30 }}
            defaultValue={{ start: "2026-11-02", end: "2026-11-07" }}
            clearable
            {...withPopup("Stay")}
          />
        </Field>
        <Field label="Site access" description="Berlin time" span={2}>
          <DateTimeRangeInput
            name="access"
            valueType="instant"
            timeZone="Europe/Berlin"
            defaultTimes={{ start: "08:00", end: "18:00" }}
            showSpan
            {...withPopup("Site access")}
          />
        </Field>
        <Field label="Working hours" description="22:00 to 06:00 is overnight">
          <TimeRangeInput
            name="hours"
            overnight
            minuteStep={15}
            showSpan
            presets={[
              {
                id: "day",
                label: "Day shift",
                value: { start: "08:00", end: "16:00", overnight: false },
              },
              {
                id: "night",
                label: "Night shift",
                value: { start: "22:00", end: "06:00", overnight: true },
              },
            ]}
            {...withPopup("Working hours")}
          />
        </Field>
        <Field label="Report period" description="Presets beside the calendar">
          <DateRangeInput
            name="report"
            presets={commonDatePresets}
            clearable
            {...withPopup("Report period")}
          />
        </Field>
        <Field
          label="Recent visits"
          description="Holds a rule: this month, whatever today is"
          span={2}
        >
          <DateRangeInput
            name="recent"
            presets={commonDatePresets}
            defaultValue={{
              kind: "relative",
              rule: { kind: "period", unit: "month", offset: 0 },
            }}
            showSpan
            {...withPopup("Recent visits")}
          />
        </Field>
        <Field label="Billing month">
          <PeriodInput name="billing" {...withPopup("Billing month")} />
        </Field>
        <Field label="Time on site">
          <DurationInput
            name="spent"
            min={15}
            max={12 * 60}
            {...logged("Time on site")}
          />
        </Field>
        <Field label="Inspection day">
          <Calendar name="inspection" {...logged("Inspection day")} />
        </Field>
        <Field label="Blocked days">
          <RangeCalendar
            name="blocked"
            visibleMonths={1}
            {...logged("Blocked days")}
          />
        </Field>
      </FormLayout>
      <div className="mt-5 flex gap-3">
        <button type="submit" className={BUTTON_CLASS}>
          Book visit
        </button>
        <button type="reset" className={BUTTON_CLASS}>
          Reset
        </button>
      </div>
    </Form>
  );
}
