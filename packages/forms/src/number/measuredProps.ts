import type {
  ChoiceOption,
  DisabledOptions,
  FormsMessages,
  Measured,
  NumberValue,
  NumberValueType,
  PopupOpenChange,
} from "@gridkitjs/forms-core";
import type { Ref } from "react";
import type { OptionSource } from "../choice/useOptionSource";
import type { TextInputBaseProps } from "../text/textInputProps";
import type { CodeFormat, CombinedDetails } from "./measuredModel";
import type { NumberInputProps } from "./NumberInput";

/** The props `AmountInput` and `QuantityInput` share. */
export interface MeasuredInputProps<
  M,
  T extends NumberValueType,
  Part extends string,
>
  extends
    Omit<
      TextInputBaseProps<M, HTMLInputElement, CombinedDetails<Part>>,
      "prefix" | "suffix" | "ref" | "parse" | "format" | "controlProps"
    >,
    Pick<
      NumberInputProps<T>,
      | "valueType"
      | "roundingMode"
      | "useGrouping"
      | "negative"
      | "numberingSystem"
      | "min"
      | "max"
      | "step"
      | "largeStep"
      | "stepping"
      | "stepper"
      | "limitFractionDigits"
      | "decimalEntry"
      | "cleanInput"
      | "align"
      | "revertOnEscape"
    > {
  /** The picker's disabled options: skipped by the keys (default) or reachable. */
  readonly disabledOptions?: DisabledOptions | undefined;
  /** The picker's list opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
  /** The number's native control. */
  readonly ref?: Ref<HTMLInputElement> | undefined;
  /** The picker's button. */
  readonly pickerRef?: Ref<HTMLButtonElement> | undefined;
}

/** What makes an amount input an amount input, or a quantity input a quantity input. */
export interface MeasuredVariant<
  M,
  T extends NumberValueType,
  Part extends string,
  O,
> {
  /** The component's name, for warnings. */
  readonly component: string;
  /** The root's own class, beside `gridkit-forms-number-input`. */
  readonly rootClassName: string;
  /** The class of the element around the picker. */
  readonly pickerClassName: string;
  /** The names events and hidden inputs give the number and the code. */
  readonly parts: { readonly number: Part; readonly code: Part };
  /** The value of a number and a code; stable, as `unwrap`. */
  readonly wrap: (measured: Measured<NumberValue<T>>) => M;
  readonly unwrap: (value: M) => Measured<NumberValue<T>>;
  /** Each part's accessible name, and the message for a number with no code. */
  readonly labels: (messages: FormsMessages) => {
    readonly number: string;
    readonly code: string;
    readonly missing: string;
  };
  /** The code every value is in, drawn beside the number; `null` with a picker. */
  readonly fixedCode: string | null;
  /** The picker's choice before any value. */
  readonly defaultCode: string | null;
  /**
   * How the numbers of `code` are written, given its option once known.
   * Memoized: a new function rebuilds how the number reads.
   */
  readonly formatOf: (
    code: string | null,
    option: ChoiceOption<string, O> | null,
  ) => CodeFormat;
  readonly options: readonly ChoiceOption<string, O>[];
  readonly source: OptionSource<ChoiceOption<string, O>> | undefined;
  /** What the picker's button shows for the chosen code. */
  readonly buttonText: (
    code: string,
    option: ChoiceOption<string, O> | null,
  ) => string;
}
