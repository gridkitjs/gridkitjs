import type {
  DatePreset,
  DurationLike,
  RangeBounds,
  RangeDetails,
} from "@gridkitjs/forms-core";
import type { Ref } from "react";
import type {
  InputBaseProps,
  TextInputBaseProps,
} from "../text/textInputProps";

/** What a range input typed in segments adds to every event: the range's details and each end's own. */
export type SegmentedRangeDetails<
  T,
  F extends object,
  R,
  E extends object,
> = RangeDetails<T, F, number, R> & {
  readonly startDetails: E;
  readonly endDetails: E;
};

/** How a range input reads two ends: the shape every date and time range input shares. */
export interface RangeShape {
  /** `"[)"` (default): the stored end is not in the range, so a date range stores the day after its last day. `"[]"`: it is. */
  readonly bounds?: RangeBounds | undefined;
  /** An end typed before its start: swapped (default) or an error. */
  readonly reversed?: "swap" | "error" | undefined;
  /** Allows a range whose start is its stored end, which holds nothing. */
  readonly allowEmpty?: boolean | undefined;
  /** The shortest span allowed, a day being 24 hours: `{ days: 2 }`. */
  readonly minSpan?: DurationLike | undefined;
  /** The longest span allowed: `{ days: 31 }`. */
  readonly maxSpan?: DurationLike | undefined;
  /** Writes the span after the end ("14 days"), read with the end. */
  readonly showSpan?: boolean | undefined;
  /** The start's first segment. */
  readonly startRef?: Ref<HTMLInputElement> | undefined;
  /** The end's first segment. */
  readonly endRef?: Ref<HTMLInputElement> | undefined;
}

/**
 * The props every range input typed in segments shares, beyond the shared
 * input props: no `parse` or `format` (two ends are read, and each end
 * reads as its single input does), no `placeholder` (each segment shows
 * its own).
 */
export interface SegmentedRangeProps<V, D extends object>
  extends
    Omit<InputBaseProps<V, HTMLInputElement, D>, "ref">,
    Pick<
      TextInputBaseProps<V, HTMLInputElement, D>,
      | "onBeforeInput"
      | "prefix"
      | "suffix"
      | "clearable"
      | "autoComplete"
      | "enterKeyHint"
    >,
    RangeShape {
  /** How display mode writes the ends: `dateStyle: "medium"` and the like by default. */
  readonly displayFormat?: Intl.DateTimeFormatOptions | undefined;
  /** The digits segments show; the locale's by default (`"latn"` shows 0 to 9 everywhere). */
  readonly numberingSystem?: string | undefined;
  /** Escape puts back the last committed range; on by default. */
  readonly revertOnEscape?: boolean | undefined;
  /**
   * Ranges to choose whole, in a list before the calendar in the popup, or
   * from a presets button where there is no calendar: rules, kept as the
   * rule (`commonDatePresets`, `relativePreset`), or fixed ends. None by
   * default.
   */
  readonly presets?: readonly DatePreset<V>[] | undefined;
}
