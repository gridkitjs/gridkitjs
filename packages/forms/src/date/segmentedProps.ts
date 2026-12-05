import type { PlainDate } from "@gridkitjs/forms-core";
import type { Ref } from "react";
import type {
  InputBaseProps,
  TextInputBaseProps,
} from "../text/textInputProps";
import type { FieldInputProps } from "../useFieldInput";

/**
 * The props every segmented input shares, beyond the shared input props.
 * There is no `placeholder` (each segment shows its own) and no
 * `controlProps` (there are several controls).
 */
export interface SegmentedInputProps<V, D extends object>
  extends
    InputBaseProps<V, HTMLInputElement, D>,
    Pick<
      FieldInputProps<V, HTMLInputElement, D>,
      "parse" | "format" | "onBeforeInput"
    >,
    Pick<
      TextInputBaseProps<V, HTMLInputElement, D>,
      "prefix" | "suffix" | "clearable" | "autoComplete" | "enterKeyHint"
    > {
  /** How display mode writes the value: `dateStyle: "medium"`, `timeStyle: "short"` or both by default. */
  readonly displayFormat?: Intl.DateTimeFormatOptions | undefined;
  /** The digits segments show; the locale's by default (`"latn"` shows 0 to 9 everywhere). */
  readonly numberingSystem?: string | undefined;
  /** Escape puts back the last committed value; on by default. */
  readonly revertOnEscape?: boolean | undefined;
  /** The first segment's native control. */
  readonly ref?: Ref<HTMLInputElement> | undefined;
}

/** The days a date input takes, and where its "today" is. */
export interface DayLimits {
  /** The first day allowed, inclusive. */
  readonly min?: PlainDate | undefined;
  /** The last day allowed, inclusive. */
  readonly max?: PlainDate | undefined;
  /** Marks days that cannot be chosen: "This date isn't available". */
  readonly isDateDisabled?: ((date: PlainDate) => boolean) | undefined;
  /** Typing `t`, `+3`, `-1w`, `s`, `e`; on by default. */
  readonly shortcuts?: boolean | undefined;
  /** The zone "today" is in, for shortcuts and the two-digit year: the runtime's by default. */
  readonly timeZone?: string | undefined;
}

/** How a time is typed. */
export interface TimeSettings {
  /** The locale's by default. */
  readonly hourCycle?: "h12" | "h23" | undefined;
  /** `"second"` adds a seconds segment; `"minute"` by default. */
  readonly precision?: "minute" | "second" | undefined;
  /** What ArrowUp and ArrowDown add to the minutes, snapping to it; 1 by default. */
  readonly minuteStep?: number | undefined;
}
