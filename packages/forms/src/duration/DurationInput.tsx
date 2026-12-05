import {
  convertDuration,
  durationDetails,
  durationFormatter,
  durationParser,
  formatDuration,
  maxDurationRule,
  minDurationRule,
  requiredRule,
  stepNumberValue,
  type ChangeCause,
  type DurationDetails,
  type DurationNotation,
  type DurationOptions,
  type DurationUnit,
  type StepDirection,
  type StepSize,
} from "@gridkitjs/forms-core";
import { useMemo, type Ref } from "react";
import { useFieldContext } from "../field/fieldContext";
import { classNames } from "../field/parts";
import type { NumberStepEvent } from "../number/NumberInput";
import { useStepKeys } from "../number/numberKind";
import { useFormSettings } from "../settings";
import {
  ControlBox,
  densityClass,
  hasNode,
  InputFrame,
  joinIds,
  OwnMessages,
  useControlElement,
  useOwnMessagesId,
} from "../text/parts";
import type { TextInputBaseProps } from "../text/textInputProps";
import {
  useFieldInput,
  validatorsOf,
  type FieldInputKind,
} from "../useFieldInput";

export interface DurationInputProps extends TextInputBaseProps<
  number,
  HTMLInputElement,
  DurationDetails
> {
  /** The unit the value is held in; `"minute"` by default, so timesheet values stay whole. */
  readonly valueUnit?: DurationUnit | undefined;
  /** What a bare number means: `"hour"` by default, so "1.5" is an hour and a half. */
  readonly inputUnit?: "minute" | "hour" | undefined;
  /** The smallest part that can be typed; finer parts round half up to it. `"minute"` by default. */
  readonly precision?: "minute" | "second" | undefined;
  /** How the value is written: `"units"` ("1h 30m", default), `"clock"` ("1:30") or `"decimal"` hours ("1.5"). */
  readonly notation?: DurationNotation | undefined;
  /** How many hours `d` is: 24 by default, 8 for a working day. */
  readonly hoursPerDay?: number | undefined;
  /** Whether a duration may be negative; off by default. */
  readonly allowNegative?: boolean | undefined;
  /** The shortest duration allowed, in `valueUnit`, inclusive. */
  readonly min?: number | undefined;
  /** The longest duration allowed, in `valueUnit`, inclusive. */
  readonly max?: number | undefined;
  /** What ArrowUp and ArrowDown add, in `valueUnit`: 15 minutes by default. */
  readonly step?: number | undefined;
  /** What PageUp and PageDown add, in `valueUnit`: an hour by default. */
  readonly largeStep?: number | undefined;
  /** Escape puts back the last committed value; on by default. */
  readonly revertOnEscape?: boolean | undefined;
  readonly onStep?: ((event: NumberStepEvent<number>) => void) | undefined;
  readonly ref?: Ref<HTMLInputElement> | undefined;
}

/** A duration field's `kind`: forms-core's duration parser, formatter and details. */
function durationKind(
  options: DurationOptions,
): FieldInputKind<number, DurationDetails> {
  return {
    defaultParse: durationParser(options),
    defaultFormat: durationFormatter(options),
    serialize: (value) => String(value),
    details: (current) => durationDetails(current, options),
  };
}

function DurationInputControl({
  valueUnit = "minute",
  inputUnit,
  precision,
  notation,
  hoursPerDay,
  allowNegative = false,
  min,
  max,
  step,
  largeStep,
  revertOnEscape = true,
  onStep,
  required,
  validate,
  loading = false,
  density,
  autoFocus,
  placeholder,
  prefix,
  suffix,
  clearable = false,
  selectOnFocus = true,
  inputMode = "text",
  enterKeyHint,
  autoComplete = "off",
  controlProps: extraControlProps,
  className,
  style,
  ref,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: DurationInputProps) {
  const field = useFieldContext();
  const formSettings = useFormSettings();
  const settings = field?.settings ?? formSettings;
  const locale = props.locale ?? settings.locale;
  const needsValue = required === true || field?.required === true;

  const options = useMemo<DurationOptions>(
    () => ({
      locale,
      valueUnit,
      inputUnit,
      precision,
      notation,
      hoursPerDay,
      allowNegative,
    }),
    [
      locale,
      valueUnit,
      inputUnit,
      precision,
      notation,
      hoursPerDay,
      allowNegative,
    ],
  );
  const kind = useMemo(() => durationKind(options), [options]);
  const validators = useMemo(
    () => [
      ...(needsValue ? [requiredRule<number>()] : []),
      ...(min === undefined ? [] : [minDurationRule(min, options)]),
      ...(max === undefined ? [] : [maxDurationRule(max, options)]),
      ...validatorsOf(validate),
    ],
    [needsValue, min, max, options, validate],
  );

  const [element, controlRef] = useControlElement(ref);
  const input = useFieldInput(
    { ...props, required, validate: validators, ref: controlRef },
    kind,
    {
      startAdornment: hasNode(prefix),
      selectOnFocus,
      escape: revertOnEscape ? "revert" : "none",
    },
  );
  const { controlProps, state } = input;
  const strings = settings.messages;
  const resolvedDensity = density ?? settings.density;
  const controlId = controlProps.id;
  const prefixId = `${controlId}-prefix`;
  const suffixId = `${controlId}-suffix`;
  const ownMessagesId = useOwnMessagesId(controlId);
  const editable = !controlProps.readOnly && !controlProps.disabled;
  const display = input.mode === "display";

  const limits = {
    step: step ?? convertDuration(15, "minute", valueUnit),
    largeStep: largeStep ?? convertDuration(60, "minute", valueUnit),
    // A step never goes below zero in a field that takes no negatives.
    min: allowNegative ? (min ?? null) : Math.max(min ?? 0, 0),
    max: max ?? null,
  };

  function takeStep(
    direction: StepDirection,
    size: StepSize,
    nativeEvent: KeyboardEvent | WheelEvent,
  ): void {
    const previous = input.getValue();
    const next = stepNumberValue(previous, { direction, size, ...limits });
    if (next === null || next === previous) {
      return;
    }
    onStep?.({
      direction,
      size,
      via: nativeEvent instanceof WheelEvent ? "wheel" : "key",
      value: next,
      previousValue: previous,
      nativeEvent,
    });
    const cause: ChangeCause<Event> = {
      source: "step",
      nativeEvent,
      input: null,
    };
    input.change(next, cause);
    if (element !== null && element.ownerDocument.activeElement === element) {
      const end = element.value.length;
      element.setSelectionRange(end, end);
    }
  }

  useStepKeys(element, editable && !display, {
    onStep: takeStep,
    edges: { min: min !== undefined, max: max !== undefined },
  });

  const root = classNames(
    "gridkit-forms-duration-input",
    densityClass(resolvedDensity),
    className,
  );

  if (display) {
    return (
      <div className={root} style={style}>
        {input.displayValue}
        {input.hiddenInput}
      </div>
    );
  }

  const { value } = state;
  return (
    <div className={root} style={style}>
      <ControlBox
        severity={input.severity}
        disabled={controlProps.disabled === true}
        readOnly={controlProps.readOnly === true}
        loading={loading}
        density={resolvedDensity}
        prefix={prefix}
        prefixId={prefixId}
        suffix={suffix}
        suffixId={suffixId}
        clear={
          clearable && editable && input.text !== ""
            ? {
                label: strings.clear,
                onClear: (event) => {
                  input.clear(event.nativeEvent);
                },
              }
            : null
        }
      >
        <input
          autoCorrect="off"
          spellCheck={false}
          {...extraControlProps}
          {...controlProps}
          className="gridkit-forms-duration-input-control"
          type="text"
          role="spinbutton"
          placeholder={placeholder}
          autoFocus={autoFocus}
          inputMode={inputMode}
          enterKeyHint={enterKeyHint}
          autoComplete={autoComplete}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={joinIds(
            hasNode(prefix) && prefixId,
            hasNode(suffix) && suffixId,
            controlProps["aria-describedby"],
            ownMessagesId,
            ariaDescribedBy,
          )}
          aria-busy={loading || undefined}
          aria-valuenow={value ?? undefined}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={
            value === null ? undefined : formatDuration(value, options)
          }
        />
      </ControlBox>
      {input.hiddenInput}
      <OwnMessages
        id={`${controlId}-messages`}
        messages={input.messages}
        strings={strings}
        named={ariaLabel !== undefined || ariaLabelledBy !== undefined}
      />
    </div>
  );
}

/**
 * An amount of time typed freely, for timesheets and estimates: `1h 30m`,
 * `1h30`, `90m`, `1:30` or a bare `1.5` (hours, unless `inputUnit` says
 * minutes) all read as 90 minutes, unit words in the locale or English,
 * and a commit rewrites the text in `notation` ("1h 30m", "1:30" or
 * "1.5"). Its value is a number in `valueUnit` (minutes by default),
 * `null` when empty; text that is no duration keeps the last value and
 * says why. It is a spinbutton the arrow keys step by `step` (15
 * minutes) and PageUp and PageDown by `largeStep` (an hour), reporting
 * `onStep` as `NumberInput` does. `min` and `max` add their messages and
 * bound the steps. It takes every shared input prop: display mode,
 * `readOnly`, `disabled`, messages with their severity, density, prefix
 * and suffix, and the events of `@gridkitjs/forms` with `DurationDetails`.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function DurationInput(props: DurationInputProps) {
  return (
    <InputFrame
      label={props.label}
      description={props.description}
      id={props.id}
      mode={props.mode}
      density={props.density}
      readOnly={props.readOnly}
      disabled={props.disabled}
    >
      <DurationInputControl {...props} />
    </InputFrame>
  );
}
