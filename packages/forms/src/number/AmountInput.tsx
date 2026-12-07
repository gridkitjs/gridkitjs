import {
  currencyNames,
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

/** An amount of money: the number, and the ISO 4217 code of its currency. */
export interface Amount<T extends NumberValueType = "number"> {
  readonly amount: NumberValue<T>;
  readonly currency: string;
}

/** What `AmountInput` adds to every event: the amount's number details and which part changed. */
export type AmountDetails = CombinedDetails<"amount" | "currency">;

export interface AmountInputProps<
  T extends NumberValueType = "number",
> extends MeasuredInputProps<Amount<T>, T, "amount" | "currency"> {
  /** The one currency every amount is in, drawn beside the number where the locale puts its sign. */
  readonly currency?: string | undefined;
  /** The currencies to choose from, as ISO 4217 codes, in a picker inside the box. */
  readonly currencies?: readonly string[] | undefined;
  /** Or a source the currencies load from, each option's `value` a code. */
  readonly currencySource?: OptionSource<ChoiceOption<string>> | undefined;
  /** The picker's currency before any value. */
  readonly defaultCurrency?: string | undefined;
  /** How display mode and the screen reader write the currency: `"symbol"` by default. */
  readonly currencyDisplay?: NumberOptions["currencyDisplay"];
  /** Overrides the currency's minor units, as the minimum and the maximum. */
  readonly fractionDigits?: number | undefined;
  /** Fraction digits always written; the currency's minor units by default. */
  readonly minimumFractionDigits?: number | undefined;
  /** Fraction digits kept; the currency's minor units by default. */
  readonly maximumFractionDigits?: number | undefined;
}

function wrapAmount<V extends NumberLike>(
  measured: Measured<V>,
): { readonly amount: V; readonly currency: string } {
  return { amount: measured.number, currency: measured.code };
}

function unwrapAmount<V extends NumberLike>(value: {
  readonly amount: V;
  readonly currency: string;
}): Measured<V> {
  return { number: value.amount, code: value.currency };
}

function amountLabels(messages: FormsMessages) {
  return {
    number: messages.amountLabel,
    code: messages.currencyLabel,
    missing: messages.currencyRequired,
  };
}

function currencyCode(code: string): string {
  return code;
}

/** A currency as the picker lists it: its code, with its sign and name below. */
function currencyOption(
  code: string,
  locale: Intl.LocalesArgument,
): ChoiceOption<string> {
  const { symbol, name } = currencyNames(code, locale);
  return {
    value: code,
    label: code,
    description: symbol === code ? name : `${symbol} · ${name}`,
  };
}

/** The amount control: the shared control with a currency's formats and options. */
function AmountControl<T extends NumberValueType>({
  currency,
  currencies,
  currencySource,
  defaultCurrency,
  currencyDisplay,
  fractionDigits,
  minimumFractionDigits,
  maximumFractionDigits,
  ...props
}: AmountInputProps<T>) {
  const field = useFieldContext();
  const formSettings = useFormSettings();
  const locale = props.locale ?? (field?.settings ?? formSettings).locale;
  const minimum = fractionDigits ?? minimumFractionDigits;
  const maximum = fractionDigits ?? maximumFractionDigits;
  const formatOf = useMemo(
    () =>
      (code: string | null): CodeFormat => {
        if (code !== null && intlKnows("currency", code, "AmountInput")) {
          return {
            label: null,
            full: {
              style: "currency",
              currency: code,
              currencyDisplay,
              minimumFractionDigits: minimum,
              maximumFractionDigits: maximum,
            },
          };
        }
        // An unknown currency writes two decimals, as most do.
        const fallback = code === null ? undefined : 2;
        return {
          label: null,
          full: {
            minimumFractionDigits: minimum ?? fallback,
            maximumFractionDigits: maximum ?? fallback,
          },
        };
      },
    [currencyDisplay, minimum, maximum],
  );
  const options = useMemo(
    () => (currencies ?? []).map((code) => currencyOption(code, locale)),
    [currencies, locale],
  );
  const variant: MeasuredVariant<
    Amount<T>,
    T,
    "amount" | "currency",
    unknown
  > = {
    component: "AmountInput",
    rootClassName: "gridkit-forms-amount-input",
    pickerClassName: "gridkit-forms-amount-input-currency",
    parts: { number: "amount", code: "currency" },
    wrap: wrapAmount,
    unwrap: unwrapAmount,
    labels: amountLabels,
    fixedCode: currency ?? null,
    defaultCode: currency ?? defaultCurrency ?? null,
    formatOf,
    options,
    source: currencySource,
    buttonText: currencyCode,
  };
  return <MeasuredControl {...props} variant={variant} />;
}

/**
 * An amount of money with its currency: `{ amount, currency }`, `null`
 * while the amount is empty. The currency is fixed with `currency`, its
 * sign drawn where the locale puts it, or chosen with `currencies` or
 * `currencySource` in a compact picker inside the same box, which keeps
 * its choice while the amount is empty. The amount types, pastes and
 * steps as a `NumberInput`'s, with the currency's minor units as fixed
 * decimals (two for EUR, none for JPY, three for KWD) unless the fraction
 * digit props say otherwise; choosing a currency with fewer rounds the
 * amount in the same change. The input commits once, as focus leaves it,
 * and every event carries `AmountDetails`: the amount's number details and
 * which part changed.
 *
 * Inside a `Field` it takes the field's label, description and messages;
 * outside one, `label` and `description` draw a `Field` around it.
 */
export function AmountInput<T extends NumberValueType = "number">(
  props: AmountInputProps<T>,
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
      <AmountControl<T> {...props} />
    </InputFrame>
  );
}
