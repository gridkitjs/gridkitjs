import {
  unitNames,
  type ChoiceOption,
  type FormsMessages,
  type Measured,
  type NumberLike,
  type NumberOptions,
  type NumberValue,
  type NumberValueType,
} from "@gridkitjs/forms-core";
import { useMemo } from "react";
import type { OptionSource } from "../choice/useOptionSource";
import { useFieldContext } from "../field/fieldContext";
import { useFormSettings } from "../settings";
import { InputFrame } from "../text/parts";
import { MeasuredControl } from "./MeasuredControl";
import type { CodeFormat, CombinedDetails } from "./measuredModel";
import type { MeasuredInputProps, MeasuredVariant } from "./measuredProps";
import { intlKnows } from "./numberKind";

/** A quantity: the number, and the code of its unit. */
export interface Quantity<T extends NumberValueType = "number"> {
  readonly quantity: NumberValue<T>;
  readonly unit: string;
}

/** What `QuantityInput` adds to every event: the quantity's number details and which part changed. */
export type QuantityDetails = CombinedDetails<"quantity" | "unit">;

/** A unit of measure: a code, how it is named, and the decimals its quantities keep. */
export interface UnitOption {
  /** The code the value holds. */
  readonly value: string;
  /** Its name: required for an app's own unit ("pallets"), else Intl's ("kg"). */
  readonly label?: string | undefined;
  /** The Intl unit it is, when it is one (`"kilogram"`): Intl writes it. */
  readonly intlUnit?: string | undefined;
  /** Fraction digits always written. */
  readonly minimumFractionDigits?: number | undefined;
  /** Fraction digits kept: 0 for pieces, 3 for kilograms. */
  readonly maximumFractionDigits?: number | undefined;
}

export interface QuantityInputProps<
  T extends NumberValueType = "number",
> extends MeasuredInputProps<Quantity<T>, T, "quantity" | "unit"> {
  /** The one unit every quantity is in, drawn beside the number: an Intl unit (`"kilogram"`) or a `UnitOption`. */
  readonly unit?: string | UnitOption | undefined;
  /** The units to choose from, in a picker inside the box: Intl units or `UnitOption`s. */
  readonly units?: readonly (string | UnitOption)[] | undefined;
  /** Or a source the units load from; an option's `data` gives its Intl unit and decimals. */
  readonly unitSource?:
    OptionSource<ChoiceOption<string, UnitOption>> | undefined;
  /** The picker's unit before any value. */
  readonly defaultUnit?: string | undefined;
  /** How Intl names a unit: `"short"` ("kg", default), `"narrow"` or `"long"` ("kilograms"). */
  readonly unitDisplay?: NumberOptions["unitDisplay"];
  /** Fixed decimals for a unit that gives none, as the minimum and the maximum. */
  readonly fractionDigits?: number | undefined;
  /** Fraction digits always written, for a unit that gives none. */
  readonly minimumFractionDigits?: number | undefined;
  /** Fraction digits kept, for a unit that gives none. */
  readonly maximumFractionDigits?: number | undefined;
}

function wrapQuantity<V extends NumberLike>(
  measured: Measured<V>,
): { readonly quantity: V; readonly unit: string } {
  return { quantity: measured.number, unit: measured.code };
}

function unwrapQuantity<V extends NumberLike>(value: {
  readonly quantity: V;
  readonly unit: string;
}): Measured<V> {
  return { number: value.quantity, code: value.unit };
}

function quantityLabels(messages: FormsMessages) {
  return {
    number: messages.quantityLabel,
    code: messages.unitLabel,
    missing: messages.unitRequired,
  };
}

function unitLabel(
  code: string,
  option: ChoiceOption<string, UnitOption> | null,
): string {
  return option?.label ?? code;
}

/** A string names an Intl unit. */
function toUnitOption(unit: string | UnitOption): UnitOption {
  return typeof unit === "string" ? { value: unit, intlUnit: unit } : unit;
}

/** A unit's name: its own label, else Intl's, in the length `unitDisplay` asks for. */
function nameOf(
  unit: UnitOption,
  locale: Intl.LocalesArgument,
  unitDisplay: NumberOptions["unitDisplay"],
): string {
  if (unit.label !== undefined) {
    return unit.label;
  }
  if (unit.intlUnit === undefined) {
    return unit.value;
  }
  const names = unitNames(unit.intlUnit, locale);
  return unitDisplay === "long" ? names.long : names.short;
}

/** A unit as the picker lists it: its name, with Intl's long name below. */
function unitChoice(
  unit: UnitOption,
  locale: Intl.LocalesArgument,
  unitDisplay: NumberOptions["unitDisplay"],
): ChoiceOption<string, UnitOption> {
  const label = nameOf(unit, locale, unitDisplay);
  const long =
    unit.intlUnit === undefined
      ? undefined
      : unitNames(unit.intlUnit, locale).long;
  return {
    value: unit.value,
    label,
    description: long === label ? undefined : long,
    data: unit,
  };
}

/** The quantity control: the shared control with a unit's formats and options. */
function QuantityControl<T extends NumberValueType>({
  unit,
  units,
  unitSource,
  defaultUnit,
  unitDisplay,
  fractionDigits,
  minimumFractionDigits,
  maximumFractionDigits,
  ...props
}: QuantityInputProps<T>) {
  const field = useFieldContext();
  const formSettings = useFormSettings();
  const locale = props.locale ?? (field?.settings ?? formSettings).locale;
  const fixed = unit === undefined ? null : toUnitOption(unit);
  const fixedValue = fixed?.value;
  const fixedLabel =
    fixed === null ? undefined : nameOf(fixed, locale, unitDisplay);
  const fixedIntl = fixed?.intlUnit;
  const fixedMinimum = fixed?.minimumFractionDigits;
  const fixedMaximum = fixed?.maximumFractionDigits;
  const minimum = fractionDigits ?? minimumFractionDigits;
  const maximum = fractionDigits ?? maximumFractionDigits;
  const formatOf = useMemo(
    () =>
      (
        code: string | null,
        option: ChoiceOption<string, UnitOption> | null,
      ): CodeFormat => {
        const own: UnitOption | null =
          fixedValue !== undefined
            ? {
                value: fixedValue,
                label: fixedLabel,
                intlUnit: fixedIntl,
                minimumFractionDigits: fixedMinimum,
                maximumFractionDigits: fixedMaximum,
              }
            : (option?.data ?? (code === null ? null : { value: code }));
        const digits = {
          minimumFractionDigits: own?.minimumFractionDigits ?? minimum,
          maximumFractionDigits: own?.maximumFractionDigits ?? maximum,
        };
        if (
          own?.intlUnit !== undefined &&
          intlKnows("unit", own.intlUnit, "QuantityInput")
        ) {
          return {
            label: null,
            full: { style: "unit", unit: own.intlUnit, unitDisplay, ...digits },
          };
        }
        return {
          label:
            own === null ? null : (own.label ?? option?.label ?? own.value),
          full: digits,
        };
      },
    [
      fixedValue,
      fixedLabel,
      fixedIntl,
      fixedMinimum,
      fixedMaximum,
      unitDisplay,
      minimum,
      maximum,
    ],
  );
  const options = useMemo(
    () =>
      (units ?? []).map((choice) =>
        unitChoice(toUnitOption(choice), locale, unitDisplay),
      ),
    [units, locale, unitDisplay],
  );
  const variant: MeasuredVariant<
    Quantity<T>,
    T,
    "quantity" | "unit",
    UnitOption
  > = {
    component: "QuantityInput",
    rootClassName: "gridkit-forms-quantity-input",
    pickerClassName: "gridkit-forms-quantity-input-unit",
    parts: { number: "quantity", code: "unit" },
    wrap: wrapQuantity,
    unwrap: unwrapQuantity,
    labels: quantityLabels,
    fixedCode: fixedValue ?? null,
    defaultCode: fixedValue ?? defaultUnit ?? null,
    formatOf,
    options,
    source: unitSource,
    buttonText: unitLabel,
  };
  return <MeasuredControl {...props} variant={variant} />;
}

/**
 * A quantity with its unit of measure: `{ quantity, unit }`, `null` while
 * the quantity is empty. The unit is fixed with `unit`, drawn beside the
 * number, or chosen with `units` or `unitSource` in a compact picker
 * inside the same box. A unit Intl knows (`"kilogram"`) is named and
 * written by Intl ("12.5 kg"); an app's own unit (`{ value: "pallet",
 * label: "pallets" }`) by its label. Each unit can carry its own decimals
 * (pieces 0, kilograms 3), and choosing a unit with fewer rounds the
 * quantity in the same change. The quantity types, pastes and steps as a
 * `NumberInput`'s; the input commits once, as focus leaves it, and every
 * event carries `QuantityDetails`: the quantity's number details and
 * which part changed.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function QuantityInput<T extends NumberValueType = "number">(
  props: QuantityInputProps<T>,
) {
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
      <QuantityControl<T> {...props} />
    </InputFrame>
  );
}
