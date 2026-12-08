import { DateInput, DateTimeInput } from "@gridkitjs/forms";
import type { DefinedInput } from "@gridkitjs/forms/renderer";
import {
  controlProps,
  useOperandBox,
  type OperandBoxProps,
} from "./operandBoxParts";
import {
  instantFromText,
  plainDateFromText,
  textFromInstant,
  textFromPlainDate,
} from "./operandText";

/*
 * Loaded on its own, through `loadDateOperandBoxes`: everything here, and
 * the calendar its inputs bring, stays out of the grid's bundle.
 */

/** A day, in a `DateInput` written in the locale's order. */
export function DateOperandBox({
  kind,
  ...props
}: OperandBoxProps & {
  readonly kind: Extract<DefinedInput, { readonly kind: "date" }>;
}) {
  const { type } = props;
  const { handleRef, change } = useOperandBox(props, (text) =>
    plainDateFromText(text, type),
  );
  return (
    <DateInput
      {...controlProps(props)}
      handleRef={handleRef}
      displayFormat={kind.displayFormat}
      value={plainDateFromText(props.text, type)}
      onChange={(event) => {
        change(textFromPlainDate(event.value, type));
      }}
    />
  );
}

/** A moment, in a `DateTimeInput` showing it in the column's time zone. */
export function DateTimeOperandBox({
  kind,
  ...props
}: OperandBoxProps & {
  readonly kind: Extract<DefinedInput, { readonly kind: "dateTime" }>;
}) {
  const { type } = props;
  const { handleRef, change } = useOperandBox(props, (text) =>
    instantFromText(text, type),
  );
  return (
    <DateTimeInput
      {...controlProps(props)}
      handleRef={handleRef}
      valueType="instant"
      timeZone={kind.timeZone}
      displayFormat={kind.displayFormat}
      value={instantFromText(props.text, type)}
      onChange={(event) => {
        change(textFromInstant(event.value, type));
      }}
    />
  );
}
