import {
  maxRule,
  minRule,
  numberCaret,
  numberFractionDigits,
  numberSymbols,
  readMeasured,
  requiredRule,
  type NumberValue,
  type NumberValueType,
} from "@gridkitjs/forms-core";
import { useMemo, useState } from "react";
import { DisplayValue } from "../DisplayValue";
import { NO_OPTIONS } from "../choice/selectModel";
import { useChoiceOptions } from "../choice/useChoiceOptions";
import { useFieldContext } from "../field/fieldContext";
import { classNames } from "../field/parts";
import { useFormSettings } from "../settings";
import {
  ControlBox,
  densityClass,
  joinIds,
  OwnMessages,
  useOwnMessagesId,
} from "../text/parts";
import {
  useCompositeInput,
  type CompositeInputSpec,
} from "../useCompositeInput";
import { isFocused, validatorsOf } from "../useFieldInput";
import { CodePicker } from "./CodePicker";
import {
  MeasuredNumber,
  MeasuredStepperButton,
  type NumberStepping,
} from "./MeasuredNumber";
import {
  CODE_PART,
  codeAffixes,
  editOptions,
  FOLLOW_NUMBER,
  fullText,
  NO_AFFIXES,
  onNumber,
  useCodeFormat,
  wrapReading,
  type CombinedDetails,
} from "./measuredModel";
import type { MeasuredInputProps, MeasuredVariant } from "./measuredProps";
import {
  numberKind,
  sameNumber,
  takesNegatives,
  toDecimal,
  useLimitsWarning,
} from "./numberKind";

/**
 * The control behind `AmountInput` and `QuantityInput`: one field of two
 * parts, a number typed and stepped as a `NumberInput`'s and a code (a
 * currency or a unit) drawn beside it or chosen in a `CodePicker` inside
 * the same box. The number's decimals follow the code, and a new code
 * rounds the number in the same change.
 */
export function MeasuredControl<
  M,
  T extends NumberValueType,
  Part extends string,
  O,
>({
  variant,
  valueType,
  roundingMode,
  useGrouping,
  negative,
  numberingSystem,
  min,
  max,
  step,
  largeStep,
  stepping = "keys",
  stepper = "none",
  limitFractionDigits,
  decimalEntry,
  cleanInput = true,
  align = "end",
  revertOnEscape = true,
  disabledOptions = "skip",
  onOpenChange,
  ref,
  pickerRef,
  required,
  validate,
  loading = false,
  density,
  autoFocus,
  placeholder,
  clearable = false,
  selectOnFocus = true,
  inputMode,
  enterKeyHint,
  autoComplete = "off",
  className,
  style,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: MeasuredInputProps<M, T, Part> & {
  readonly variant: MeasuredVariant<M, T, Part, O>;
}) {
  type V = NumberValue<T>;
  const { wrap, unwrap, fixedCode, formatOf, labels } = variant;
  const field = useFieldContext();
  const formSettings = useFormSettings();
  const settings = field?.settings ?? formSettings;
  const locale = props.locale ?? settings.locale;
  useLimitsWarning(variant.component, min, max);

  const catalog = useChoiceOptions<string, O, undefined>({
    options: variant.options,
    valueOptions: NO_OPTIONS,
    source: variant.source,
    filters: undefined,
    cache: undefined,
    match: "contains",
    matchFields: ["label"],
    locale,
    onLoadError: undefined,
    resolves: fixedCode === null,
  });
  const { optionOf } = catalog;

  // The code the number is typed in, as of this render: the number part
  // reads and writes by it, and is handed its options before the
  // composite's state can be read, so a new code is adopted below.
  const [code, setCode] = useState<string | null>(() => {
    const start = props.value ?? props.defaultValue ?? null;
    return (
      fixedCode ??
      (start === null ? null : unwrap(start).code) ??
      variant.defaultCode
    );
  });
  const { format, formatFor } = useCodeFormat(formatOf, optionOf, code, {
    locale,
    roundingMode,
    useGrouping,
    negative,
    numberingSystem,
  });
  const numberOptions = useMemo(() => editOptions(format), [format]);
  const symbols = numberSymbols(locale, numberOptions);
  const negatives = takesNegatives(min);
  const kind = useMemo(
    () =>
      numberKind<T>(numberOptions, {
        valueType,
        cleanInput,
        negatives,
        limitFractionDigits,
        decimalEntry,
      }),
    [
      numberOptions,
      valueType,
      cleanInput,
      negatives,
      limitFractionDigits,
      decimalEntry,
    ],
  );
  const mapCaret = useMemo(() => numberCaret(numberOptions), [numberOptions]);
  const needsValue = required === true || field?.required === true;
  const validators = useMemo(
    () => [
      ...(needsValue ? [requiredRule<M>()] : []),
      ...(min === undefined
        ? []
        : [onNumber(minRule<V>(min, format.full), unwrap)]),
      ...(max === undefined
        ? []
        : [onNumber(maxRule<V>(max, format.full), unwrap)]),
      ...validatorsOf(validate),
    ],
    [needsValue, min, max, format, unwrap, validate],
  );

  const [numberElement, setNumberElement] = useState<HTMLInputElement | null>(
    null,
  );
  const spec: CompositeInputSpec<
    M,
    { number: V; code: string },
    CombinedDetails<Part>
  > = {
    parts: {
      number: {
        defaultParse: kind.defaultParse,
        defaultFormat: kind.defaultFormat,
        equals: kind.equals,
        filterInput: kind.filterInput,
      },
      code: CODE_PART,
    },
    assemble: ({ number, code: chosen }, { messages }) =>
      wrapReading(
        readMeasured<V>(number, fixedCode ?? chosen, {
          fractionDigits: (shown) =>
            numberFractionDigits(formatFor(shown).full).maximum,
          roundingMode,
          missingCode: labels(messages).missing,
        }),
        wrap,
      ),
    // An empty value keeps the code chosen, for the next number.
    split: (value) => {
      if (value === null) {
        return { number: null, code };
      }
      const measured = unwrap(value);
      return { number: measured.number, code: fixedCode ?? measured.code };
    },
    join: (texts) =>
      [texts.number, texts.code].filter((text) => text !== "").join(" "),
    equals: (a, b) => {
      const left = unwrap(a);
      const right = unwrap(b);
      return left.code === right.code && sameNumber(left.number, right.number);
    },
    followValue: FOLLOW_NUMBER,
    details: (current, _previous, { changed, parts }) => {
      const measured = current.value === null ? null : unwrap(current.value);
      return {
        ...kind.details(parts.number),
        decimal: measured === null ? null : toDecimal(measured.number),
        formatted:
          measured === null
            ? ""
            : fullText(measured.number, formatFor(measured.code)),
        changedPart:
          changed === "number"
            ? variant.parts.number
            : changed === "code"
              ? variant.parts.code
              : changed,
      };
    },
  };
  const input = useCompositeInput(
    { ...props, required, validate: validators },
    spec,
    numberElement,
  );
  const {
    composite,
    state,
    strings,
    severity,
    invalid,
    readOnly,
    disabled,
    setRoot,
  } = input;
  const shownCode = fixedCode ?? state.parts.code.value;
  if (shownCode !== code) {
    setCode(shownCode);
  }

  const resolvedDensity = density ?? settings.density;
  const id = input.controlId;
  const editable = !readOnly && !disabled;
  const value = state.field.value;
  const measured = value === null ? null : unwrap(value);
  const ownMessagesId = useOwnMessagesId(id);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const root = classNames(
    "gridkit-forms-number-input",
    variant.rootClassName,
    align === "start" && "is-align-start",
    stepper === "end" && "is-stepper-end",
    stepper === "split" && "is-stepper-split",
    densityClass(resolvedDensity),
    className,
  );

  const { name } = props;
  const hiddenInputs = name !== undefined && (
    <>
      <input
        type="hidden"
        name={`${name}.${variant.parts.number}`}
        form={props.form}
        disabled={disabled}
        value={measured === null ? "" : toDecimal(measured.number)}
      />
      <input
        type="hidden"
        name={`${name}.${variant.parts.code}`}
        form={props.form}
        disabled={disabled}
        value={measured?.code ?? shownCode ?? ""}
      />
    </>
  );

  if (input.mode === "display") {
    return (
      <div className={root} style={style}>
        <DisplayValue
          text={
            measured === null
              ? ""
              : fullText(measured.number, formatFor(measured.code))
          }
          emptyText={strings.emptyValue}
        />
        {hiddenInputs}
      </div>
    );
  }

  const spinbutton = stepping === "keys";
  const numberStepping: NumberStepping<T> = {
    options: numberOptions,
    valueType,
    min,
    max,
    step,
    largeStep,
  };
  const wholeNumbers = numberOptions.maximumFractionDigits === 0;
  const names = labels(strings);
  // A message that a number has no code marks the picker; any other, the number.
  const { draft } = state.field;
  const codeMissing =
    draft.kind === "text" &&
    draft.reading.kind === "unreadable" &&
    draft.reading.message === names.missing;
  const nameId = `${id}-name`;
  const labelIds = joinIds(
    field !== null && `${id}-label`,
    ariaLabelledBy,
    ariaLabel !== undefined && nameId,
  );
  // A fixed code's sign or unit: hidden from a spinbutton, whose value
  // text says it, and a description of a plain text box.
  const affixes = fixedCode === null ? NO_AFFIXES : codeAffixes(format);
  const affixId = (side: "start" | "end") => `${id}-affix-${side}`;
  const affix = (side: "start" | "end") => {
    const text = side === "start" ? affixes.prefix : affixes.suffix;
    return text === "" ? null : (
      <span
        className={`gridkit-forms-number-input-affix is-${side}`}
        id={spinbutton ? undefined : affixId(side)}
        aria-hidden={spinbutton || undefined}
      >
        {text}
      </span>
    );
  };
  const focused = isFocused(state.field.phase);
  const stepperButton = (direction: "up" | "down") => (
    <MeasuredStepperButton<T>
      direction={direction}
      part={composite.parts.number}
      element={numberElement}
      stepping={numberStepping}
      label={direction === "up" ? strings.increase : strings.decrease}
      controlId={id}
      readOnly={readOnly}
      disabled={disabled}
      focused={focused}
    />
  );
  const numberText = composite.parts.number.getText();

  return (
    <div
      ref={setRoot}
      className={root}
      style={style}
      role="group"
      aria-labelledby={labelIds}
    >
      <ControlBox
        boxRef={setBox}
        severity={severity}
        disabled={disabled}
        readOnly={readOnly}
        loading={loading}
        density={resolvedDensity}
        start={stepper === "split" ? stepperButton("down") : undefined}
        prefix={undefined}
        prefixId={`${id}-prefix`}
        suffix={undefined}
        suffixId={`${id}-suffix`}
        clear={
          clearable && editable && numberText !== ""
            ? {
                label: strings.clear,
                onClear: (event) => {
                  input.clear(event.nativeEvent);
                },
              }
            : null
        }
        end={
          <>
            {stepper === "end" ? (
              <span className="gridkit-forms-stepper">
                {stepperButton("up")}
                {stepperButton("down")}
              </span>
            ) : stepper === "split" ? (
              stepperButton("up")
            ) : null}
            {fixedCode === null && (
              <CodePicker<O>
                part={composite.parts.code}
                code={shownCode}
                catalog={catalog}
                buttonText={variant.buttonText}
                anchor={box}
                id={`${id}-code`}
                className={variant.pickerClassName}
                labelledBy={joinIds(labelIds, `${id}-code-label`)}
                describedBy={joinIds(input.describedBy, ownMessagesId)}
                invalid={invalid && codeMissing}
                interactive={editable}
                disabled={disabled}
                readOnly={readOnly}
                density={resolvedDensity}
                locale={locale}
                strings={strings}
                disabledOptions={disabledOptions}
                onOpenChange={onOpenChange}
                pickerRef={pickerRef}
              />
            )}
          </>
        }
      >
        {affix("start")}
        <MeasuredNumber<T>
          part={composite.parts.number}
          controlRef={ref}
          onElement={setNumberElement}
          id={id}
          labelledBy={joinIds(labelIds, `${id}-number-label`)}
          describedBy={joinIds(
            !spinbutton && affixes.prefix !== "" && affixId("start"),
            !spinbutton && affixes.suffix !== "" && affixId("end"),
            input.describedBy,
            ownMessagesId,
            ariaDescribedBy,
          )}
          invalid={invalid && !codeMissing}
          required={input.required}
          placeholder={placeholder}
          autoFocus={autoFocus}
          text={{
            selectOnFocus,
            escape: revertOnEscape ? "revert" : "none",
            mapCaret,
            decimalKey: wholeNumbers ? undefined : symbols.decimal,
          }}
          spinbutton={spinbutton}
          editable={editable}
          readOnly={readOnly}
          disabled={disabled}
          ltr={symbols.numbersLeftToRight}
          busy={loading}
          attributes={{
            inputMode: inputMode ?? (wholeNumbers ? "numeric" : "decimal"),
            enterKeyHint,
            autoComplete,
          }}
          stepping={numberStepping}
          valueText={(shown) => fullText(shown, format)}
        />
        {affix("end")}
      </ControlBox>
      {ariaLabel !== undefined && (
        <span className="gridkit-forms-sr-only" id={nameId}>
          {ariaLabel}
        </span>
      )}
      <span className="gridkit-forms-sr-only" id={`${id}-number-label`}>
        {names.number}
      </span>
      {fixedCode === null && (
        <span className="gridkit-forms-sr-only" id={`${id}-code-label`}>
          {names.code}
        </span>
      )}
      {hiddenInputs}
      {input.validityCarrier}
      <OwnMessages
        id={`${id}-messages`}
        messages={input.messages}
        strings={strings}
        named={ariaLabel !== undefined || ariaLabelledBy !== undefined}
      />
    </div>
  );
}
