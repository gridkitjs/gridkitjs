import {
  compareDecimals,
  stepNumberValue,
  type NumberOptions,
  type NumberValue,
  type NumberValueType,
  type PartController,
  type StepDirection,
  type StepSize,
} from "@gridkitjs/forms-core";
import type { TextInputOptions } from "@gridkitjs/forms-dom";
import { useLayoutEffect, type HTMLAttributes, type Ref } from "react";
import { usePartControl } from "../useCompositeInput";
import { StepperButton } from "./NumberInput";
import { sameNumber, stepSizes, toDecimal, useStepKeys } from "./numberKind";

/** How the number part steps: its limits and step sizes, in value units. */
export interface NumberStepping<T extends NumberValueType> {
  readonly options: NumberOptions;
  readonly valueType: T | undefined;
  readonly min: number | string | undefined;
  readonly max: number | string | undefined;
  readonly step: number | string | undefined;
  readonly largeStep: number | string | undefined;
}

/** The value a step from `previous` takes the number to, or `null` when it takes it nowhere. */
export function stepTarget<T extends NumberValueType>(
  previous: NumberValue<T> | null,
  direction: StepDirection,
  size: StepSize,
  { options, valueType, min, max, step, largeStep }: NumberStepping<T>,
): NumberValue<T> | null {
  const next = stepNumberValue<T>(
    previous,
    {
      direction,
      size,
      ...stepSizes(step, largeStep, undefined),
      min: min ?? null,
      max: max ?? null,
    },
    { ...options, valueType },
  );
  return next === null || (previous !== null && sameNumber(previous, next))
    ? null
    : next;
}

/** What the number part's control draws from. */
export interface MeasuredNumberProps<T extends NumberValueType> {
  readonly part: PartController<NumberValue<T>, Event>;
  readonly controlRef: Ref<HTMLInputElement> | undefined;
  /** Told the control once it is in the page, and `null` when it goes. */
  readonly onElement: (element: HTMLInputElement | null) => void;
  readonly id: string;
  readonly labelledBy: string | undefined;
  readonly describedBy: string | undefined;
  readonly invalid: boolean;
  readonly required: boolean;
  readonly placeholder: string | undefined;
  readonly autoFocus: boolean | undefined;
  readonly text: TextInputOptions;
  readonly spinbutton: boolean;
  readonly editable: boolean;
  readonly readOnly: boolean;
  readonly disabled: boolean;
  readonly ltr: boolean;
  readonly busy: boolean;
  readonly attributes: Pick<
    HTMLAttributes<HTMLInputElement>,
    "inputMode" | "enterKeyHint"
  > & { readonly autoComplete: string | undefined };
  readonly stepping: NumberStepping<T>;
  /** The value as a screen reader says it, with its currency or unit. */
  readonly valueText: (value: NumberValue<T>) => string;
}

/**
 * The number part of an amount or quantity input: a number box typed and
 * stepped as a `NumberInput`'s, whose edits are the part's, and so the
 * whole input's.
 */
export function MeasuredNumber<T extends NumberValueType>({
  part,
  controlRef,
  onElement,
  id,
  labelledBy,
  describedBy,
  invalid,
  required,
  placeholder,
  autoFocus,
  text,
  spinbutton,
  editable,
  readOnly,
  disabled,
  ltr,
  busy,
  attributes,
  stepping,
  valueText,
}: MeasuredNumberProps<T>) {
  const [element, ref] = usePartControl(part, controlRef, text);
  useLayoutEffect(() => {
    onElement(element);
  }, [onElement, element]);
  const { min, max } = stepping;
  useStepKeys(element, spinbutton && editable, {
    onStep: (direction, size, nativeEvent) => {
      const next = stepTarget(part.getState().value, direction, size, stepping);
      if (next === null) {
        return;
      }
      part.change(next, { source: "step", nativeEvent, input: null });
      if (element !== null && element.ownerDocument.activeElement === element) {
        const caret = element.value.length;
        element.setSelectionRange(caret, caret);
      }
    },
    edges: { min: min !== undefined, max: max !== undefined },
  });
  const { value } = part.getState();
  return (
    <input
      {...attributes}
      ref={ref}
      id={id}
      className="gridkit-forms-number-input-control"
      type="text"
      role={spinbutton ? "spinbutton" : undefined}
      dir={ltr ? "ltr" : undefined}
      defaultValue={part.getText()}
      readOnly={readOnly}
      disabled={disabled}
      placeholder={placeholder}
      autoFocus={autoFocus}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      aria-required={required || undefined}
      aria-busy={busy || undefined}
      aria-valuenow={spinbutton && value !== null ? Number(value) : undefined}
      aria-valuemin={spinbutton && min !== undefined ? Number(min) : undefined}
      aria-valuemax={spinbutton && max !== undefined ? Number(max) : undefined}
      aria-valuetext={
        spinbutton && value !== null ? valueText(value) : undefined
      }
    />
  );
}

/** A stepper button of the number part, drawn disabled at its limit. */
export function MeasuredStepperButton<T extends NumberValueType>({
  direction,
  part,
  element,
  stepping,
  label,
  controlId,
  readOnly,
  disabled,
  focused,
}: {
  readonly direction: StepDirection;
  readonly part: PartController<NumberValue<T>, Event>;
  readonly element: HTMLInputElement | null;
  readonly stepping: NumberStepping<T>;
  readonly label: string;
  readonly controlId: string;
  readonly readOnly: boolean;
  readonly disabled: boolean;
  readonly focused: boolean;
}) {
  const { value } = part.getState();
  const limit = direction === "up" ? stepping.max : stepping.min;
  const atLimit =
    limit !== undefined &&
    value !== null &&
    compareDecimals(toDecimal(value), toDecimal(limit)) *
      (direction === "up" ? 1 : -1) >=
      0;
  return (
    <StepperButton
      direction={direction}
      label={label}
      controlId={controlId}
      inactive={atLimit || readOnly}
      disabled={disabled}
      focused={focused}
      onRepeat={(nativeEvent) => {
        if (element === null || readOnly || disabled) {
          return false;
        }
        if (element.ownerDocument.activeElement !== element) {
          element.focus();
        }
        const previous = part.getState().value;
        const next = stepTarget(previous, direction, "step", stepping);
        if (next === null) {
          return false;
        }
        part.change(next, { source: "step", nativeEvent, input: null });
        const caret = element.value.length;
        element.setSelectionRange(caret, caret);
        return true;
      }}
    />
  );
}
