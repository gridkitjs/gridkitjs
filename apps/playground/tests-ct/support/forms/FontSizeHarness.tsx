import type { CSSProperties } from "react";
import {
  Calendar,
  DateInput,
  DateTimeInput,
  DurationInput,
  Field,
  Form,
  FormSection,
  PeriodInput,
  RangeCalendar,
  TimeInput,
} from "@gridkitjs/forms";
import { FieldTextInput } from "./FieldTextInput";

/** 16px text with a relative `--gridkit-font-size`, as a preset sets one. */
const RELATIVE_SIZE = {
  fontSize: "16px",
  "--gridkit-font-size": "0.75em",
} as CSSProperties;

/**
 * Every forms root that takes `--gridkit-font-size`, nested in a form's
 * fields, beside a "Delivery" section outside any form holding a "City"
 * field, all under 16px text with `--gridkit-font-size` at 0.75em.
 */
export default function FontSizeHarness() {
  return (
    <div style={RELATIVE_SIZE}>
      <Form aria-label="Order">
        <Field label="Due">
          <DateInput />
        </Field>
        <Field label="At">
          <TimeInput />
        </Field>
        <Field label="When">
          <DateTimeInput />
        </Field>
        <Field label="Month">
          <PeriodInput />
        </Field>
        <Field label="Took">
          <DurationInput />
        </Field>
        <Field label="Day">
          <Calendar />
        </Field>
        <Field label="Stay">
          <RangeCalendar />
        </Field>
      </Form>
      <FormSection title="Delivery">
        <Field label="City">
          <FieldTextInput />
        </Field>
      </FormSection>
    </div>
  );
}
